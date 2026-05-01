from typing import Optional
from fastapi import APIRouter, Query, Depends
from app.database import get_db
from app.auth import get_current_user
from datetime import date, timedelta
from collections import defaultdict

router = APIRouter()


@router.get("/overview")
def overview(campaign_id: Optional[str] = Query(None), current_user: dict = Depends(get_current_user)):
    db = get_db()
    uid = current_user["id"]

    companies_q = db.table("companies").select("id").eq("user_id", uid)
    if campaign_id:
        companies_q = companies_q.eq("campaign_id", campaign_id)

    contacts_q = db.table("contacts").select("id").eq("user_id", uid)
    if campaign_id:
        contacts_q = contacts_q.eq("campaign_id", campaign_id)

    emails_q = db.table("emails").select("id, status, opened_at, replied_at").eq("user_id", uid)
    if campaign_id:
        emails_q = emails_q.eq("campaign_id", campaign_id)
    emails = emails_q.execute().data

    sent = [e for e in emails if e["status"] not in ("draft", "approved", "queued")]
    opened = [e for e in sent if e.get("opened_at")]
    replied = [e for e in sent if e.get("replied_at")]

    threads_q = db.table("email_threads").select("meeting_booked").eq("user_id", uid)
    if campaign_id:
        threads_q = threads_q.eq("campaign_id", campaign_id)
    threads = threads_q.execute().data
    meetings = sum(1 for t in threads if t["meeting_booked"])

    return {
        "companies_discovered": len(companies_q.execute().data),
        "contacts_found": len(contacts_q.execute().data),
        "emails_sent": len(sent),
        "open_rate": round(len(opened) / len(sent) * 100, 1) if sent else 0,
        "reply_rate": round(len(replied) / len(sent) * 100, 1) if sent else 0,
        "meetings_booked": meetings,
    }


@router.get("/events")
def recent_events(limit: int = Query(20), campaign_id: Optional[str] = Query(None), current_user: dict = Depends(get_current_user)):
    db = get_db()
    q = db.table("analytics_events").select("*, emails(subject, contacts(first_name, last_name, companies(name)))").eq("user_id", current_user["id"])
    if campaign_id:
        q = q.eq("campaign_id", campaign_id)
    result = q.order("occurred_at", desc=True).limit(limit).execute()
    return result.data


@router.get("/emails-per-day")
def emails_per_day(campaign_id: Optional[str] = Query(None), days: int = Query(30), current_user: dict = Depends(get_current_user)):
    db = get_db()
    since = (date.today() - timedelta(days=days)).isoformat()
    q = db.table("emails").select("sent_at").eq("user_id", current_user["id"]).neq("sent_at", "null").gte("sent_at", since)
    if campaign_id:
        q = q.eq("campaign_id", campaign_id)
    result = q.execute()
    counts: dict = defaultdict(int)
    for e in result.data:
        day = e["sent_at"][:10]
        counts[day] += 1
    return [{"date": k, "count": v} for k, v in sorted(counts.items())]


@router.get("/rates-over-time")
def rates_over_time(campaign_id: Optional[str] = Query(None), days: int = Query(30), current_user: dict = Depends(get_current_user)):
    db = get_db()
    since = (date.today() - timedelta(days=days)).isoformat()
    q = db.table("emails").select("sent_at, opened_at, replied_at").eq("user_id", current_user["id"]).neq("sent_at", "null").gte("sent_at", since)
    if campaign_id:
        q = q.eq("campaign_id", campaign_id)
    result = q.execute()
    daily: dict = defaultdict(lambda: {"sent": 0, "opened": 0, "replied": 0})
    for e in result.data:
        day = e["sent_at"][:10]
        daily[day]["sent"] += 1
        if e.get("opened_at"):
            daily[day]["opened"] += 1
        if e.get("replied_at"):
            daily[day]["replied"] += 1
    return [
        {"date": k, "open_rate": round(v["opened"] / v["sent"] * 100, 1) if v["sent"] else 0,
         "reply_rate": round(v["replied"] / v["sent"] * 100, 1) if v["sent"] else 0}
        for k, v in sorted(daily.items())
    ]


@router.get("/by-industry")
def by_industry(campaign_id: Optional[str] = Query(None), current_user: dict = Depends(get_current_user)):
    db = get_db()
    q = db.table("emails").select("replied_at, companies(industry)").eq("user_id", current_user["id"])
    if campaign_id:
        q = q.eq("campaign_id", campaign_id)
    result = q.execute()
    counts: dict = defaultdict(lambda: {"sent": 0, "replied": 0})
    for e in result.data:
        industry = (e.get("companies") or {}).get("industry") or "Unknown"
        counts[industry]["sent"] += 1
        if e.get("replied_at"):
            counts[industry]["replied"] += 1
    return [{"industry": k, **v} for k, v in counts.items()]


@router.get("/by-title")
def by_title(campaign_id: Optional[str] = Query(None), current_user: dict = Depends(get_current_user)):
    db = get_db()
    q = db.table("emails").select("replied_at, contacts(title)").eq("user_id", current_user["id"])
    if campaign_id:
        q = q.eq("campaign_id", campaign_id)
    result = q.execute()
    counts: dict = defaultdict(lambda: {"sent": 0, "replied": 0})
    for e in result.data:
        title = (e.get("contacts") or {}).get("title") or "Unknown"
        counts[title]["sent"] += 1
        if e.get("replied_at"):
            counts[title]["replied"] += 1
    return [{"title": k, **v} for k, v in sorted(counts.items(), key=lambda x: -x[1]["sent"])[:10]]


@router.get("/emails-table")
def emails_table(campaign_id: Optional[str] = Query(None), current_user: dict = Depends(get_current_user)):
    db = get_db()
    q = db.table("emails").select(
        "id, subject, status, sent_at, opened_at, replied_at, contacts(first_name, last_name, title), companies(name, industry)"
    ).eq("user_id", current_user["id"]).neq("status", "draft")
    if campaign_id:
        q = q.eq("campaign_id", campaign_id)
    result = q.order("sent_at", desc=True).execute()
    return result.data
