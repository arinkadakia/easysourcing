import smtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from app.config import settings
from app.database import get_db
from datetime import datetime


def send_email(
    email_id: str,
    campaign_id: str,
    to_email: str,
    to_name: str,
    subject: str,
    body: str,
    user_id: str,
) -> None:
    db = get_db()

    # Get user's sender info, fall back to env defaults
    settings_res = db.table("user_settings").select("sender_email, sender_name").eq("user_id", user_id).execute()
    if settings_res.data:
        from_email = settings_res.data[0]["sender_email"]
        from_name = settings_res.data[0]["sender_name"]
    else:
        from_email = settings.gmail_user
        from_name = settings.sendgrid_from_name

    msg = MIMEMultipart("alternative")
    msg["Subject"] = subject
    msg["From"] = f"{from_name} <{from_email}>"
    msg["To"] = f"{to_name} <{to_email}>" if to_name else to_email
    msg["Reply-To"] = from_email
    msg.attach(MIMEText(body, "plain"))

    with smtplib.SMTP("smtp.gmail.com", 587) as smtp:
        smtp.ehlo()
        smtp.starttls()
        smtp.login(settings.gmail_user, settings.gmail_app_password)
        smtp.sendmail(from_email, to_email, msg.as_string())

    db.table("emails").update({
        "status": "sent",
        "sent_at": datetime.utcnow().isoformat(),
    }).eq("id", email_id).execute()
