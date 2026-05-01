from typing import Optional
import time
import random
from datetime import date
from app.database import get_db
from app.services.gmail_service import send_email


def send_approved_emails(campaign_id: Optional[str] = None) -> dict:
    db = get_db()

    q = db.table("emails").select(
        "id, campaign_id, contact_id, subject, body, user_id, contacts(first_name, last_name, email), campaigns(emails_per_day)"
    ).eq("status", "approved")
    if campaign_id:
        q = q.eq("campaign_id", campaign_id)
    approved = q.execute().data

    sent_count = 0
    errors = 0

    by_campaign: dict = {}
    for e in approved:
        cid = e["campaign_id"]
        by_campaign.setdefault(cid, []).append(e)

    for cid, emails in by_campaign.items():
        today = str(date.today())
        today_sent = db.table("emails").select("id").eq("campaign_id", cid).eq("status", "sent").gte("sent_at", today).execute()
        daily_limit = (emails[0].get("campaigns") or {}).get("emails_per_day", 20)
        remaining = daily_limit - len(today_sent.data)

        for email in emails[:remaining]:
            contact = email.get("contacts") or {}
            to_email = contact.get("email")
            if not to_email:
                continue

            to_name = f"{contact.get('first_name','')} {contact.get('last_name','')}".strip()

            try:
                send_email(
                    email_id=email["id"],
                    campaign_id=cid,
                    to_email=to_email,
                    to_name=to_name,
                    subject=email["subject"] or "(no subject)",
                    body=email["body"] or "",
                    user_id=email["user_id"],
                )
                db.table("contacts").update({"status": "sent"}).eq("id", email["contact_id"]).execute()
                db.table("analytics_events").insert({
                    "event_type": "send",
                    "campaign_id": cid,
                    "email_id": email["id"],
                    "user_id": email["user_id"],
                    "metadata": {},
                }).execute()
                sent_count += 1
                time.sleep(random.uniform(180, 300))
            except Exception as exc:
                print(f"SendGrid error for email {email['id']}: {exc}")
                errors += 1
                db.table("emails").update({"status": "draft"}).eq("id", email["id"]).execute()

    return {"sent": sent_count, "errors": errors}
