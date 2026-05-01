import re
from app.services.apollo import search_people_for_campaign
from app.database import get_db


def _extract_keywords(campaign: dict) -> list:
    keywords = list(campaign.get("target_industries") or [])
    ask = campaign.get("ask_description", "")
    tech_terms = re.findall(
        r'\b(AI|ML|SaaS|machine learning|data science|artificial intelligence|'
        r'software|fintech|healthtech|edtech|blockchain|cloud|cybersecurity|'
        r'analytics|automation|startup|Series [A-C])\b',
        ask, re.IGNORECASE
    )
    for term in tech_terms:
        if term.lower() not in [k.lower() for k in keywords]:
            keywords.append(term)
    if not keywords:
        keywords = ask.split()[:3]
    return keywords[:5]


def discover_companies_for_campaign(campaign_id: str, user_id: str) -> list:
    db = get_db()
    campaign = db.table("campaigns").select("*").eq("id", campaign_id).single().execute().data
    if not campaign:
        return []

    keywords = _extract_keywords(campaign)
    size = campaign.get("target_company_size") or ""
    max_companies = campaign.get("max_companies") or 20
    print(f"Discovery keywords: {keywords}, max_companies: {max_companies}")

    try:
        people = search_people_for_campaign(keywords=keywords, company_size=size, per_page=100)
    except Exception as e:
        db.table("campaigns").update({
            "discovery_status": "error",
            "discovery_progress": {"error": str(e)},
        }).eq("id", campaign_id).execute()
        return []

    if not people:
        db.table("campaigns").update({
            "discovery_status": "complete",
            "discovery_progress": {"stage": "complete", "companies_found": 0, "contacts_found": 0}
        }).eq("id", campaign_id).execute()
        return []

    # Log a sample person to see what Apollo actually returns
    sample = people[0]
    print(f"Sample person keys: {list(sample.keys())}")
    print(f"Sample org_id from person: {sample.get('organization_id')}")
    print(f"Sample org object keys: {list((sample.get('organization') or {}).keys())}")

    # Group people by company — use organization_id from the person object (most reliable)
    companies_map: dict = {}
    for person in people:
        # Apollo stores the org ID directly on the person
        org_id = (
            person.get("organization_id")
            or (person.get("organization") or {}).get("id")
            or (person.get("organization") or {}).get("name")
        )
        if not org_id:
            continue

        org = person.get("organization") or {}
        org_name = org.get("name") or person.get("organization_name") or ""
        if not org_name:
            continue

        if org_id not in companies_map:
            companies_map[org_id] = {
                "org": org,
                "apollo_id": person.get("organization_id") or org.get("id"),
                "name": org_name,
                "website": org.get("website_url") or org.get("primary_domain") or "",
                "people": [],
            }
        companies_map[org_id]["people"].append(person)

    # Load already-discovered company names and apollo_ids to avoid duplicates
    existing = db.table("companies").select("name, apollo_id").eq("campaign_id", campaign_id).execute().data
    existing_names = {r["name"].lower() for r in existing if r.get("name")}
    existing_apollo_ids = {r["apollo_id"] for r in existing if r.get("apollo_id")}

    stored_companies = []
    total_contacts = 0

    for org_id, data in list(companies_map.items()):
        org = data["org"]
        emp = org.get("estimated_num_employees") or 0
        try:
            emp = int(emp)
        except (TypeError, ValueError):
            emp = 0

        # Skip if already discovered in this campaign
        company_name = data["name"]
        apollo_id_val = data["apollo_id"]
        if company_name.lower() in existing_names:
            continue
        if apollo_id_val and apollo_id_val in existing_apollo_ids:
            continue
        if len(stored_companies) + len(existing) >= max_companies:
            break

        result = db.table("companies").insert({
            "campaign_id": campaign_id,
            "user_id": user_id,
            "name": data["name"],
            "website": data["website"],
            "industry": org.get("industry"),
            "size": str(emp) if emp else "",
            "location": f"{org.get('city', '')}, {org.get('state', '')}".strip(", "),
            "description": org.get("short_description"),
            "funding_stage": org.get("latest_funding_stage"),
            "relevance_score": min(len(data["people"]) / 3.0, 1.0),
            "apollo_id": data["apollo_id"],
            "status": "discovered",
        }).execute()

        if not result.data:
            continue

        company_db = result.data[0]
        stored_companies.append(company_db)

        # Store the people we already have as contacts immediately — no second API call needed
        for person in data["people"][:20]:
            if not person.get("first_name"):
                continue
            db.table("contacts").insert({
                "company_id": company_db["id"],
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
            total_contacts += 1

        # Update live counter
        db.table("campaigns").update({
            "discovery_status": "running",
            "discovery_progress": {
                "stage": "discovering",
                "companies_found": len(stored_companies),
                "contacts_found": total_contacts,
            }
        }).eq("id", campaign_id).execute()

    # Mark complete
    db.table("campaigns").update({
        "discovery_status": "complete",
        "discovery_progress": {
            "stage": "complete",
            "companies_found": len(stored_companies),
            "contacts_found": total_contacts,
        }
    }).eq("id", campaign_id).execute()

    print(f"Discovery complete: {len(stored_companies)} companies, {total_contacts} contacts")
    return stored_companies
