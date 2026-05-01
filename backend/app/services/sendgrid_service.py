import sendgrid
from sendgrid.helpers.mail import Mail, TrackingSettings, ClickTracking, OpenTracking, CustomArg
from app.config import settings
from app.database import get_db


def get_user_sender(user_id: str) -> tuple:
    """Returns (sender_email, sender_name) for a user, falls back to env defaults."""
    db = get_db()
    result = db.table("user_settings").select("sender_email, sender_name").eq("user_id", user_id).execute()
    if result.data:
        return result.data[0]["sender_email"], result.data[0]["sender_name"]
    return settings.sendgrid_from_email, settings.sendgrid_from_name


def send_email(
    email_id: str,
    campaign_id: str,
    to_email: str,
    to_name: str,
    subject: str,
    body: str,
    user_id: str,
) -> str:
    sg = sendgrid.SendGridAPIClient(api_key=settings.sendgrid_api_key)
    from_email, from_name = get_user_sender(user_id)

    message = Mail(
        from_email=(from_email, from_name),
        to_emails=[(to_email, to_name)],
        subject=subject,
        plain_text_content=body,
    )

    tracking = TrackingSettings()
    tracking.click_tracking = ClickTracking(enable=True, enable_text=True)
    tracking.open_tracking = OpenTracking(enable=True)
    message.tracking_settings = tracking

    message.custom_arg = [
        CustomArg(key="email_id", value=email_id),
        CustomArg(key="campaign_id", value=campaign_id),
    ]

    response = sg.send(message)
    sg_message_id = response.headers.get("X-Message-Id", "")

    db = get_db()
    from datetime import datetime
    db.table("emails").update({
        "status": "sent",
        "sendgrid_message_id": sg_message_id,
        "sent_at": datetime.utcnow().isoformat(),
    }).eq("id", email_id).execute()

    return sg_message_id
