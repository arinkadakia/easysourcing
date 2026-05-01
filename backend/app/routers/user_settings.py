from typing import Optional
from fastapi import APIRouter, Depends
from pydantic import BaseModel
from app.database import get_db
from app.auth import get_current_user

router = APIRouter()


class UserSettingsCreate(BaseModel):
    sender_email: str
    sender_name: str


class UserSettingsOut(BaseModel):
    id: str
    user_id: str
    sender_email: str
    sender_name: str


@router.get("", response_model=Optional[UserSettingsOut])
def get_settings(current_user: dict = Depends(get_current_user)):
    db = get_db()
    result = db.table("user_settings").select("*").eq("user_id", current_user["id"]).execute()
    return result.data[0] if result.data else None


@router.post("", response_model=UserSettingsOut)
def save_settings(payload: UserSettingsCreate, current_user: dict = Depends(get_current_user)):
    db = get_db()
    existing = db.table("user_settings").select("id").eq("user_id", current_user["id"]).execute()
    if existing.data:
        result = db.table("user_settings").update({
            "sender_email": payload.sender_email,
            "sender_name": payload.sender_name,
        }).eq("user_id", current_user["id"]).execute()
    else:
        result = db.table("user_settings").insert({
            "user_id": current_user["id"],
            "sender_email": payload.sender_email,
            "sender_name": payload.sender_name,
        }).execute()
    return result.data[0]
