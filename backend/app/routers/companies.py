from typing import Optional, List
from fastapi import APIRouter, HTTPException, Query, Depends
from app.database import get_db
from app.models.schemas import CompanyCreate, CompanyOut
from app.auth import get_current_user

router = APIRouter()


@router.get("", response_model=List[CompanyOut])
def list_companies(
    campaign_id: str = Query(...),
    status: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    current_user: dict = Depends(get_current_user),
):
    db = get_db()
    q = db.table("companies").select("*").eq("campaign_id", campaign_id).eq("user_id", current_user["id"])
    if status:
        q = q.eq("status", status)
    if search:
        q = q.ilike("name", f"%{search}%")
    result = q.order("relevance_score", desc=True).execute()
    return result.data


@router.get("/{company_id}", response_model=CompanyOut)
def get_company(company_id: str, current_user: dict = Depends(get_current_user)):
    db = get_db()
    result = db.table("companies").select("*").eq("id", company_id).eq("user_id", current_user["id"]).single().execute()
    if not result.data:
        raise HTTPException(404, "Company not found")
    return result.data


@router.post("", response_model=CompanyOut)
def create_company(payload: CompanyCreate, current_user: dict = Depends(get_current_user)):
    db = get_db()
    data = payload.model_dump()
    data["user_id"] = current_user["id"]
    result = db.table("companies").insert(data).execute()
    return result.data[0]


@router.patch("/{company_id}")
def update_company(company_id: str, payload: dict, current_user: dict = Depends(get_current_user)):
    db = get_db()
    result = db.table("companies").update(payload).eq("id", company_id).eq("user_id", current_user["id"]).execute()
    if not result.data:
        raise HTTPException(404, "Company not found")
    return result.data[0]


@router.get("/{company_id}/stats")
def company_stats(company_id: str, current_user: dict = Depends(get_current_user)):
    db = get_db()
    contacts = db.table("contacts").select("id, status").eq("company_id", company_id).eq("user_id", current_user["id"]).execute()
    emails = db.table("emails").select("id, status").eq("company_id", company_id).eq("user_id", current_user["id"]).execute()
    return {
        "contacts_found": len(contacts.data),
        "emails_sent": sum(1 for e in emails.data if e["status"] not in ("draft", "approved", "queued")),
    }
