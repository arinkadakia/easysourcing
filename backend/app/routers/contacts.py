from typing import Optional, List
from fastapi import APIRouter, HTTPException, Query, Depends
from app.database import get_db
from app.models.schemas import ContactCreate, ContactOut
from app.auth import get_current_user

router = APIRouter()


@router.get("", response_model=List[ContactOut])
def list_contacts(
    campaign_id: Optional[str] = Query(None),
    company_id: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    current_user: dict = Depends(get_current_user),
):
    db = get_db()
    q = db.table("contacts").select("*").eq("user_id", current_user["id"])
    if campaign_id:
        q = q.eq("campaign_id", campaign_id)
    if company_id:
        q = q.eq("company_id", company_id)
    if status:
        q = q.eq("status", status)
    result = q.order("created_at", desc=True).execute()
    return result.data


@router.get("/{contact_id}", response_model=ContactOut)
def get_contact(contact_id: str, current_user: dict = Depends(get_current_user)):
    db = get_db()
    result = db.table("contacts").select("*").eq("id", contact_id).eq("user_id", current_user["id"]).single().execute()
    if not result.data:
        raise HTTPException(404, "Contact not found")
    return result.data


@router.post("", response_model=ContactOut)
def create_contact(payload: ContactCreate, current_user: dict = Depends(get_current_user)):
    db = get_db()
    data = payload.model_dump()
    data["user_id"] = current_user["id"]
    result = db.table("contacts").insert(data).execute()
    return result.data[0]


@router.patch("/{contact_id}")
def update_contact(contact_id: str, payload: dict, current_user: dict = Depends(get_current_user)):
    db = get_db()
    result = db.table("contacts").update(payload).eq("id", contact_id).eq("user_id", current_user["id"]).execute()
    if not result.data:
        raise HTTPException(404, "Contact not found")
    return result.data[0]


@router.get("/{contact_id}/emails")
def contact_emails(contact_id: str, current_user: dict = Depends(get_current_user)):
    db = get_db()
    result = db.table("emails").select("*").eq("contact_id", contact_id).eq("user_id", current_user["id"]).order("created_at").execute()
    return result.data
