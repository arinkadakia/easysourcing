from typing import Optional, List
from fastapi import APIRouter, HTTPException, Query, Depends
from app.database import get_db
from app.models.schemas import EmailUpdate, EmailOut
from app.auth import get_current_user

router = APIRouter()


@router.get("/stats/queue-summary")
def queue_summary(campaign_id: Optional[str] = Query(None), current_user: dict = Depends(get_current_user)):
    db = get_db()
    q = db.table("emails").select("status").eq("user_id", current_user["id"])
    if campaign_id:
        q = q.eq("campaign_id", campaign_id)
    result = q.execute()
    from collections import Counter
    counts = Counter(e["status"] for e in result.data)
    from datetime import date
    today_q = db.table("emails").select("id").eq("user_id", current_user["id"]).eq("status", "sent")
    if campaign_id:
        today_q = today_q.eq("campaign_id", campaign_id)
    today_sent = today_q.gte("sent_at", str(date.today())).execute()
    return {
        "drafts": counts.get("draft", 0),
        "approved": counts.get("approved", 0),
        "sent_today": len(today_sent.data),
    }


@router.get("/queue")
def email_queue(campaign_id: Optional[str] = Query(None), current_user: dict = Depends(get_current_user)):
    db = get_db()
    q = db.table("emails").select(
        "*, contacts(first_name, last_name, title, email), companies(name)"
    ).eq("user_id", current_user["id"]).in_("status", ["draft", "approved"])
    if campaign_id:
        q = q.eq("campaign_id", campaign_id)
    result = q.order("created_at").execute()
    return result.data


@router.post("/approve-all")
def approve_all(campaign_id: str = Query(...), current_user: dict = Depends(get_current_user)):
    db = get_db()
    result = db.table("emails").update({"status": "approved"}).eq("campaign_id", campaign_id).eq("user_id", current_user["id"]).eq("status", "draft").execute()
    return {"approved": len(result.data)}


@router.get("", response_model=List[EmailOut])
def list_emails(
    campaign_id: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    company_id: Optional[str] = Query(None),
    is_followup: Optional[bool] = Query(None),
    current_user: dict = Depends(get_current_user),
):
    db = get_db()
    q = db.table("emails").select("*").eq("user_id", current_user["id"])
    if campaign_id:
        q = q.eq("campaign_id", campaign_id)
    if status:
        q = q.eq("status", status)
    if company_id:
        q = q.eq("company_id", company_id)
    if is_followup is not None:
        q = q.eq("is_followup", is_followup)
    result = q.order("created_at", desc=True).execute()
    return result.data


@router.get("/{email_id}", response_model=EmailOut)
def get_email(email_id: str, current_user: dict = Depends(get_current_user)):
    db = get_db()
    result = db.table("emails").select("*").eq("id", email_id).eq("user_id", current_user["id"]).single().execute()
    if not result.data:
        raise HTTPException(404, "Email not found")
    return result.data


@router.patch("/{email_id}", response_model=EmailOut)
def update_email(email_id: str, payload: EmailUpdate, current_user: dict = Depends(get_current_user)):
    db = get_db()
    updates = {k: v for k, v in payload.model_dump().items() if v is not None}
    result = db.table("emails").update(updates).eq("id", email_id).eq("user_id", current_user["id"]).execute()
    if not result.data:
        raise HTTPException(404, "Email not found")
    return result.data[0]


@router.post("/{email_id}/approve")
def approve_email(email_id: str, current_user: dict = Depends(get_current_user)):
    db = get_db()
    result = db.table("emails").update({"status": "approved"}).eq("id", email_id).eq("user_id", current_user["id"]).execute()
    if not result.data:
        raise HTTPException(404, "Email not found")
    return result.data[0]


@router.post("/{email_id}/discard")
def discard_email(email_id: str, current_user: dict = Depends(get_current_user)):
    db = get_db()
    db.table("emails").delete().eq("id", email_id).eq("user_id", current_user["id"]).execute()
    return {"message": "Discarded"}
