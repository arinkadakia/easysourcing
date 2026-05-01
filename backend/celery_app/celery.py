from celery import Celery
from celery.schedules import crontab
from app.config import settings

celery_app = Celery(
    "easysourcing",
    broker=settings.redis_url,
    backend=settings.redis_url,
    include=["app.tasks.discovery", "app.tasks.sending"],
)

celery_app.conf.update(
    task_serializer="json",
    result_serializer="json",
    accept_content=["json"],
    timezone=settings.timezone,
    enable_utc=True,
    beat_schedule={
        # Every 10 min: drip out approved emails respecting daily limit
        "send-approved-emails": {
            "task": "app.tasks.sending.send_approved_emails_task",
            "schedule": crontab(minute="*/10"),
        },
        # Every night at configured hour: fill queue with fresh drafts for morning review
        "nightly-draft-generation": {
            "task": "app.tasks.sending.nightly_draft_generation_task",
            "schedule": crontab(hour=settings.nightly_generation_hour, minute=0),
        },
        # Every morning at configured hour: generate followup drafts for no-reply contacts
        "followup-task": {
            "task": "app.tasks.sending.followup_task",
            "schedule": crontab(hour=settings.followup_check_hour, minute=0),
        },
    },
)
