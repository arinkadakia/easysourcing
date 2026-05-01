from celery_app.celery import celery_app
from app.database import get_db
from app.services.company_discovery import discover_companies_for_campaign
from app.services.apollo import search_people_at_company
from app.services.claude_service import generate_initial_email


@celery_app.task(name="app.tasks.discovery.discover_companies_task", bind=True, max_retries=3)
def discover_companies_task(self, campaign_id: str, user_id: str):
    db = get_db()
    try:
        companies = discover_companies_for_campaign(campaign_id, user_id)
        # Contacts are stored during discovery — go straight to email generation
        for company in companies:
            contacts = db.table("contacts").select("id").eq("company_id", company["id"]).execute().data
            if contacts:
                generate_emails_task.delay(campaign_id, company["id"], [c["id"] for c in contacts], user_id)

    except Exception as exc:
        db.table("campaigns").update({
            "discovery_status": "error",
            "discovery_progress": {"error": str(exc)},
        }).eq("id", campaign_id).execute()
        raise self.retry(exc=exc, countdown=60)


@celery_app.task(name="app.tasks.discovery.discover_contacts_task", bind=True, max_retries=2)
def discover_contacts_task(self, campaign_id: str, company_id: str, user_id: str):
    db = get_db()
    try:
        company = db.table("companies").select("*").eq("id", company_id).single().execute().data
        if not company:
            return

        apollo_id = company.get("apollo_id")
        website = company.get("website") or ""
        domain = ""
        if website:
            from urllib.parse import urlparse
            parsed = urlparse(website if "://" in website else f"https://{website}")
            domain = parsed.netloc.lstrip("www.").split(":")[0]  # strip port if any

        print(f"Finding contacts for {company['name']} | apollo_id={apollo_id} | website={website} | domain={domain}")
        people = search_people_at_company(domain=domain, company_id=apollo_id)
        print(f"  → {len(people)} people found at {company['name']}")

        contacts_stored = 0
        for person in people[:20]:
            if not person.get("first_name"):
                continue
            db.table("contacts").insert({
                "company_id": company_id,
                "campaign_id": campaign_id,
                "user_id": user_id,
                "first_name": person.get("first_name", ""),
                "last_name": person.get("last_name", ""),
                "email": person.get("email"),
                "title": person.get("title"),
                "linkedin_url": person.get("linkedin_url"),
                "seniority": person.get("seniority"),
                "department": (person.get("departments") or [None])[0],
                "source": "apollo",
                "status": "pending",
            }).execute()
            contacts_stored += 1

        # Update progress counter
        progress_res = db.table("campaigns").select("discovery_progress").eq("id", campaign_id).single().execute()
        progress = (progress_res.data or {}).get("discovery_progress") or {}
        progress["contacts_found"] = progress.get("contacts_found", 0) + contacts_stored
        db.table("campaigns").update({"discovery_progress": progress}).eq("id", campaign_id).execute()

        # Queue email generation for contacts that have emails
        contacts = db.table("contacts").select("id").eq("company_id", company_id).execute().data
        contact_ids = [c["id"] for c in contacts]
        if contact_ids:
            generate_emails_task.delay(campaign_id, company_id, contact_ids, user_id)

    except Exception as exc:
        print(f"discover_contacts_task error for {company_id}: {exc}")
        raise self.retry(exc=exc, countdown=30)


@celery_app.task(name="app.tasks.discovery.generate_emails_task", bind=True, max_retries=2)
def generate_emails_task(self, campaign_id: str, company_id: str, contact_ids: list, user_id: str):
    db = get_db()
    try:
        profile_res = db.table("club_profile").select("*").eq("user_id", user_id).limit(1).execute()
        if not profile_res.data:
            return
        profile = profile_res.data[0]
        projects = db.table("past_projects").select("*").eq("profile_id", profile["id"]).execute().data
        campaign = db.table("campaigns").select("*").eq("id", campaign_id).single().execute().data
        company = db.table("companies").select("*").eq("id", company_id).single().execute().data

        # Find company domain — from stored data or by guessing from company name
        from app.services.domain_finder import find_company_domain
        company_domain = find_company_domain(company)
        if company_domain and not company.get("website"):
            db.table("companies").update({"website": company_domain}).eq("id", company_id).execute()

        generated = 0
        for contact_id in contact_ids:
            contact = db.table("contacts").select("*").eq("id", contact_id).single().execute().data
            if not contact:
                continue

            # If no email, guess pattern + SMTP verify (free)
            if not contact.get("email") and company_domain and contact.get("first_name"):
                try:
                    from app.services.email_guesser import generate_guesses
                    from app.services.smtp_verifier import verify_email_guesses
                    guesses = generate_guesses(
                        contact["first_name"],
                        contact.get("last_name") or "",
                        company_domain,
                    )
                    found_email = verify_email_guesses(guesses)
                    if found_email:
                        db.table("contacts").update({"email": found_email}).eq("id", contact_id).execute()
                        contact["email"] = found_email
                        print(f"  Email found: {contact['first_name']} {contact.get('last_name','')} → {found_email}")
                except Exception as e:
                    print(f"  Email guess failed for {contact.get('first_name')} at {company.get('name')}: {e}")

            if not contact.get("email"):
                continue
            try:
                email_data = generate_initial_email(profile, projects, campaign, company, contact)
                auto_send = campaign.get("auto_send", False)
                db.table("emails").insert({
                    "contact_id": contact_id,
                    "company_id": company_id,
                    "campaign_id": campaign_id,
                    "user_id": user_id,
                    "subject": email_data.get("subject"),
                    "body": email_data.get("body"),
                    "status": "approved" if auto_send else "draft",
                    "is_followup": False,
                    "followup_number": 0,
                }).execute()
                generated += 1
            except Exception as e:
                print(f"Email generation failed for contact {contact_id}: {e}")

        print(f"Generated {generated} emails for company {company_id}")

        # Mark discovery complete once all companies have been processed
        all_companies = db.table("companies").select("id").eq("campaign_id", campaign_id).execute().data
        all_contacts = db.table("contacts").select("id").eq("campaign_id", campaign_id).execute().data
        db.table("campaigns").update({
            "discovery_status": "complete",
            "discovery_progress": {
                "stage": "complete",
                "companies_found": len(all_companies),
                "contacts_found": len(all_contacts),
            }
        }).eq("id", campaign_id).execute()

    except Exception as exc:
        raise self.retry(exc=exc, countdown=60)
