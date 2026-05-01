from typing import Optional
from celery_app.celery import celery_app
from app.database import get_db
from app.services.email_sender import send_approved_emails
from app.services.claude_service import generate_initial_email, generate_followup_email
from datetime import date, timedelta


@celery_app.task(name="app.tasks.sending.send_approved_emails_task")
def send_approved_emails_task():
    return send_approved_emails()


@celery_app.task(name="app.tasks.sending.nightly_draft_generation_task")
def nightly_draft_generation_task():
    """
    Runs every night at the configured hour. Fills the queue with fresh drafts
    up to each campaign's daily capacity. User wakes up, reviews, clicks
    Approve All, and the drip sender handles sending throughout the day.
    """
    db = get_db()
    campaigns = db.table("campaigns").select("*").eq("status", "active").execute().data

    profile_res = db.table("club_profile").select("*").limit(1).execute()
    if not profile_res.data:
        return {"error": "No club profile configured"}
    profile = profile_res.data[0]
    projects = db.table("past_projects").select("*").eq("profile_id", profile["id"]).execute().data

    total_generated = 0

    for campaign in campaigns:
        daily_limit = campaign.get("emails_per_day", 20)

        # Don't overfill — count drafts already sitting in queue
        existing_drafts = db.table("emails").select("id").eq("campaign_id", campaign["id"]).in_(
            "status", ["draft", "approved"]
        ).execute().data
        slots_available = daily_limit - len(existing_drafts)

        if slots_available <= 0:
            continue

        # Find contacts with no email drafted yet
        pending_contacts = db.table("contacts").select(
            "*, companies(*)"
        ).eq("campaign_id", campaign["id"]).eq("status", "pending").limit(slots_available).execute().data

        for contact in pending_contacts:
            if not contact.get("email"):
                continue
            company = contact.get("companies") or {}
            try:
                email_data = generate_initial_email(profile, projects, campaign, company, contact)
                db.table("emails").insert({
                    "contact_id": contact["id"],
                    "company_id": contact["company_id"],
                    "campaign_id": campaign["id"],
                    "subject": email_data.get("subject"),
                    "body": email_data.get("body"),
                    "status": "draft",
                    "is_followup": False,
                    "followup_number": 0,
                }).execute()
                total_generated += 1
            except Exception as e:
                print(f"Nightly generation failed for contact {contact['id']}: {e}")

    return {"generated": total_generated}


@celery_app.task(name="app.tasks.sending.followup_task")
def followup_task():
    db = get_db()
    campaigns = db.table("campaigns").select("*").eq("status", "active").execute().data

    for campaign in campaigns:
        delay_days = campaign.get("followup_delay_days", 5)
        cutoff = (date.today() - timedelta(days=delay_days)).isoformat()

        sent_emails = db.table("emails").select(
            "id, contact_id, company_id, campaign_id, subject, followup_number"
        ).eq("campaign_id", campaign["id"]).eq("status", "sent").eq("is_followup", False).lte(
            "sent_at", cutoff
        ).execute().data

        profile_res = db.table("club_profile").select("*").limit(1).execute()
        if not profile_res.data:
            continue
        profile = profile_res.data[0]
        projects = db.table("past_projects").select("*").eq("profile_id", profile["id"]).execute().data

        for email in sent_emails:
            thread = db.table("email_threads").select("reply_received").eq(
                "contact_id", email["contact_id"]
            ).eq("campaign_id", campaign["id"]).execute().data
            if thread and thread[0].get("reply_received"):
                continue
            existing = db.table("emails").select("id").eq("contact_id", email["contact_id"]).eq(
                "campaign_id", campaign["id"]
            ).eq("is_followup", True).execute().data
            if existing:
                continue

            try:
                contact = db.table("contacts").select("*").eq("id", email["contact_id"]).single().execute().data
                company = db.table("companies").select("*").eq("id", email["company_id"]).single().execute().data
                followup_number = email.get("followup_number", 0) + 1

                followup_data = generate_followup_email(
                    profile, projects, campaign, company, contact,
                    email["subject"], followup_number
                )
                auto_followup = campaign.get("auto_followup", False)
                db.table("emails").insert({
                    "contact_id": email["contact_id"],
                    "company_id": email["company_id"],
                    "campaign_id": campaign["id"],
                    "subject": followup_data.get("subject"),
                    "body": followup_data.get("body"),
                    "status": "approved" if auto_followup else "draft",
                    "is_followup": True,
                    "followup_number": followup_number,
                }).execute()
            except Exception as e:
                print(f"Followup generation failed for email {email['id']}: {e}")
