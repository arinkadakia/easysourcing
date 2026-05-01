from fastapi import APIRouter, Request, HTTPException
from app.database import get_db
from datetime import datetime

router = APIRouter()

STATUS_MAP = {
    "open": "opened",
    "click": "clicked",
    "delivered": "sent",
    "bounce": "bounced",
    "unsubscribe": None,
    "spamreport": None,
}


@router.post("/sendgrid")
async def sendgrid_webhook(request: Request):
    db = get_db()
    events = await request.json()
    if not isinstance(events, list):
        events = [events]

    for event in events:
        event_type = event.get("event", "")
        sg_message_id = event.get("sg_message_id", "").split(".")[0]
        email_id = event.get("email_id") or event.get("unique_args", {}).get("email_id")
        campaign_id = event.get("campaign_id") or event.get("unique_args", {}).get("campaign_id")
        timestamp = datetime.utcfromtimestamp(event.get("timestamp", 0)).isoformat()

        # Find email by sendgrid message id if email_id not provided
        if not email_id and sg_message_id:
            res = db.table("emails").select("id").eq("sendgrid_message_id", sg_message_id).execute()
            if res.data:
                email_id = res.data[0]["id"]

        if not email_id:
            continue

        email_status = STATUS_MAP.get(event_type)
        updates: dict = {}

        if event_type == "open":
            updates = {"status": "opened", "opened_at": timestamp}
        elif event_type == "click":
            updates = {"status": "clicked"}
        elif event_type == "delivered":
            updates = {"status": "sent", "sent_at": timestamp}
        elif event_type == "bounce":
            updates = {"status": "bounced"}
            # update contact status too
            email_res = db.table("emails").select("contact_id").eq("id", email_id).execute()
            if email_res.data:
                db.table("contacts").update({"status": "bounced"}).eq("id", email_res.data[0]["contact_id"]).execute()

        if updates:
            db.table("emails").update(updates).eq("id", email_id).execute()

        # Handle reply: mark thread and contact
        if event_type in ("reply",):
            db.table("email_threads").upsert({
                "contact_id": event.get("contact_id"),
                "campaign_id": campaign_id,
                "reply_received": True,
            }).execute()
            email_res = db.table("emails").select("contact_id").eq("id", email_id).execute()
            if email_res.data:
                db.table("contacts").update({"status": "replied"}).eq("id", email_res.data[0]["contact_id"]).execute()
                db.table("emails").update({"status": "replied", "replied_at": timestamp}).eq("id", email_id).execute()

        # Log raw analytics event
        if event_type in ("open", "click", "bounce", "unsubscribe", "delivered"):
            mapped = {"open": "open", "click": "click", "bounce": "bounce",
                      "unsubscribe": "unsubscribe", "delivered": "send"}.get(event_type)
            if mapped:
                db.table("analytics_events").insert({
                    "event_type": mapped,
                    "campaign_id": campaign_id,
                    "email_id": email_id,
                    "metadata": event,
                    "occurred_at": timestamp,
                }).execute()

    return {"received": len(events)}
