from typing import Optional, List
from fastapi import APIRouter, HTTPException, Depends
from app.database import get_db
from app.models.schemas import ClubProfileCreate, ClubProfileOut
from app.services.claude_service import generate_preview_email
from app.auth import get_current_user

router = APIRouter()


@router.get("", response_model=Optional[ClubProfileOut])
def get_profile(current_user: dict = Depends(get_current_user)):
    db = get_db()
    result = db.table("club_profile").select("*").eq("user_id", current_user["id"]).limit(1).execute()
    if not result.data:
        return None
    profile = result.data[0]
    projects = db.table("past_projects").select("*").eq("profile_id", profile["id"]).execute()
    profile["past_projects"] = projects.data
    return profile


@router.post("", response_model=ClubProfileOut)
def create_or_update_profile(payload: ClubProfileCreate, current_user: dict = Depends(get_current_user)):
    db = get_db()
    existing = db.table("club_profile").select("id").eq("user_id", current_user["id"]).limit(1).execute()

    profile_data = payload.model_dump(exclude={"past_projects"})
    profile_data["user_id"] = current_user["id"]

    if existing.data:
        profile_id = existing.data[0]["id"]
        db.table("club_profile").update(profile_data).eq("id", profile_id).execute()
    else:
        result = db.table("club_profile").insert(profile_data).execute()
        profile_id = result.data[0]["id"]

    if payload.past_projects is not None:
        db.table("past_projects").delete().eq("profile_id", profile_id).execute()
        if payload.past_projects:
            projects = [{"profile_id": profile_id, "user_id": current_user["id"], **p.model_dump()} for p in payload.past_projects]
            db.table("past_projects").insert(projects).execute()

    result = db.table("club_profile").select("*").eq("id", profile_id).single().execute()
    profile = result.data
    projects = db.table("past_projects").select("*").eq("profile_id", profile_id).execute()
    profile["past_projects"] = projects.data
    return profile


@router.post("/preview")
def preview_email(payload: ClubProfileCreate, current_user: dict = Depends(get_current_user)):
    past_projects = [p.model_dump() for p in (payload.past_projects or [])]
    profile_data = payload.model_dump(exclude={"past_projects"})
    return generate_preview_email(profile_data, past_projects)
