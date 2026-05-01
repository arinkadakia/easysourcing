from typing import Optional, List
from fastapi import APIRouter, HTTPException, Depends
from app.database import get_db
from app.models.schemas import CampaignCreate, CampaignUpdate, CampaignOut
from app.auth import get_current_user

router = APIRouter()


@router.get("", response_model=List[CampaignOut])
def list_campaigns(current_user: dict = Depends(get_current_user)):
    db = get_db()
    result = db.table("campaigns").select("*").eq("user_id", current_user["id"]).order("created_at", desc=True).execute()
    return result.data


@router.get("/{campaign_id}", response_model=CampaignOut)
def get_campaign(campaign_id: str, current_user: dict = Depends(get_current_user)):
    db = get_db()
    result = db.table("campaigns").select("*").eq("id", campaign_id).eq("user_id", current_user["id"]).single().execute()
    if not result.data:
        raise HTTPException(404, "Campaign not found")
    return result.data


@router.post("", response_model=CampaignOut)
def create_campaign(payload: CampaignCreate, current_user: dict = Depends(get_current_user)):
    db = get_db()
    data = payload.model_dump()
    data["user_id"] = current_user["id"]
    result = db.table("campaigns").insert(data).execute()
    return result.data[0]


@router.patch("/{campaign_id}", response_model=CampaignOut)
def update_campaign(campaign_id: str, payload: CampaignUpdate, current_user: dict = Depends(get_current_user)):
    db = get_db()
    updates = {k: v for k, v in payload.model_dump().items() if v is not None}
    result = db.table("campaigns").update(updates).eq("id", campaign_id).eq("user_id", current_user["id"]).execute()
    if not result.data:
        raise HTTPException(404, "Campaign not found")
    return result.data[0]


@router.post("/{campaign_id}/launch")
def launch_campaign(campaign_id: str, current_user: dict = Depends(get_current_user)):
    from app.tasks.discovery import discover_companies_task
    db = get_db()
    result = db.table("campaigns").select("*").eq("id", campaign_id).eq("user_id", current_user["id"]).single().execute()
    if not result.data:
        raise HTTPException(404, "Campaign not found")
    # Preserve existing counts so the counter shows cumulative progress
    existing_progress = db.table("campaigns").select("discovery_progress").eq("id", campaign_id).single().execute().data
    prev = (existing_progress or {}).get("discovery_progress") or {}
    db.table("campaigns").update({
        "status": "active",
        "discovery_status": "running",
        "discovery_progress": {
            "stage": "starting",
            "companies_found": prev.get("companies_found", 0),
            "contacts_found": prev.get("contacts_found", 0),
        }
    }).eq("id", campaign_id).execute()
    discover_companies_task.delay(campaign_id, current_user["id"])
    return {"message": "Discovery pipeline launched", "campaign_id": campaign_id}


@router.post("/{campaign_id}/stop-discovery")
def stop_discovery(campaign_id: str, current_user: dict = Depends(get_current_user)):
    db = get_db()
    # Verify ownership
    campaign = db.table("campaigns").select("id").eq("id", campaign_id).eq("user_id", current_user["id"]).execute()
    if not campaign.data:
        raise HTTPException(404, "Campaign not found")

    # Delete all discovered data — cascades to contacts and emails via FK
    db.table("companies").delete().eq("campaign_id", campaign_id).execute()

    # Reset campaign back to draft with clean discovery state
    db.table("campaigns").update({
        "status": "draft",
        "discovery_status": "idle",
        "discovery_progress": {},
    }).eq("id", campaign_id).execute()

    return {"message": "Discovery stopped and data cleared"}


@router.delete("/{campaign_id}")
def delete_campaign(campaign_id: str, current_user: dict = Depends(get_current_user)):
    db = get_db()
    db.table("campaigns").delete().eq("id", campaign_id).eq("user_id", current_user["id"]).execute()
    return {"message": "Deleted"}
