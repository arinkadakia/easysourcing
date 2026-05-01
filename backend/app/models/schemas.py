from pydantic import BaseModel, EmailStr
from typing import Optional, List
from datetime import datetime


# ── Club Profile ──────────────────────────────────────────────
class PastProjectCreate(BaseModel):
    company_name: str
    what_we_did: str
    outcome: Optional[str] = None


class PastProjectOut(PastProjectCreate):
    id: str
    profile_id: str
    created_at: datetime


class ClubProfileCreate(BaseModel):
    name: str
    university: str
    founding_year: Optional[int] = None
    description: Optional[str] = None
    team_size: Optional[int] = None
    team_composition: Optional[str] = None
    achievements: Optional[str] = None
    past_partnerships: Optional[str] = None
    voice_sample: Optional[str] = None
    tone_preferences: Optional[List[str]] = None
    phrases_to_avoid: Optional[List[str]] = None
    social_proof_snippets: Optional[List[str]] = None
    past_projects: Optional[List[PastProjectCreate]] = None


class ClubProfileOut(BaseModel):
    id: str
    name: str
    university: str
    founding_year: Optional[int]
    description: Optional[str]
    team_size: Optional[int]
    team_composition: Optional[str]
    achievements: Optional[str]
    past_partnerships: Optional[str]
    voice_sample: Optional[str]
    tone_preferences: Optional[List[str]]
    phrases_to_avoid: Optional[List[str]]
    social_proof_snippets: Optional[List[str]]
    past_projects: Optional[List[PastProjectOut]] = None
    created_at: datetime
    updated_at: datetime


# ── Campaign ──────────────────────────────────────────────────
class CampaignCreate(BaseModel):
    name: str
    ask_description: Optional[str] = None
    target_industries: Optional[List[str]] = None
    target_company_size: Optional[str] = None
    what_we_offer: Optional[str] = None
    timeline: Optional[str] = None
    deliverables: Optional[str] = None
    auto_send: bool = False
    auto_followup: bool = False
    followup_delay_days: int = 5
    emails_per_day: int = 20
    max_companies: int = 20


class CampaignUpdate(CampaignCreate):
    name: Optional[str] = None
    status: Optional[str] = None


class CampaignOut(BaseModel):
    id: str
    name: str
    status: str
    ask_description: Optional[str]
    target_industries: Optional[List[str]]
    target_company_size: Optional[str]
    what_we_offer: Optional[str]
    timeline: Optional[str]
    deliverables: Optional[str]
    auto_send: bool
    auto_followup: bool
    followup_delay_days: int
    emails_per_day: int
    max_companies: int
    discovery_status: Optional[str]
    discovery_progress: Optional[dict]
    created_at: datetime
    updated_at: datetime


# ── Company ───────────────────────────────────────────────────
class CompanyCreate(BaseModel):
    campaign_id: str
    name: str
    website: Optional[str] = None
    industry: Optional[str] = None
    size: Optional[str] = None
    location: Optional[str] = None
    description: Optional[str] = None
    recent_news: Optional[str] = None
    funding_stage: Optional[str] = None
    relevance_score: float = 0


class CompanyOut(BaseModel):
    id: str
    campaign_id: str
    name: str
    website: Optional[str]
    industry: Optional[str]
    size: Optional[str]
    location: Optional[str]
    description: Optional[str]
    recent_news: Optional[str]
    funding_stage: Optional[str]
    relevance_score: float
    status: str
    apollo_id: Optional[str]
    created_at: datetime
    updated_at: datetime


# ── Contact ───────────────────────────────────────────────────
class ContactCreate(BaseModel):
    company_id: str
    campaign_id: str
    first_name: str
    last_name: Optional[str] = None
    email: Optional[str] = None
    title: Optional[str] = None
    linkedin_url: Optional[str] = None
    seniority: Optional[str] = None
    department: Optional[str] = None
    source: Optional[str] = "manual"


class ContactOut(BaseModel):
    id: str
    company_id: str
    campaign_id: str
    first_name: str
    last_name: Optional[str]
    email: Optional[str]
    title: Optional[str]
    linkedin_url: Optional[str]
    seniority: Optional[str]
    department: Optional[str]
    source: Optional[str]
    status: str
    created_at: datetime
    updated_at: datetime


# ── Email ─────────────────────────────────────────────────────
class EmailUpdate(BaseModel):
    subject: Optional[str] = None
    body: Optional[str] = None
    status: Optional[str] = None
    scheduled_at: Optional[datetime] = None


class EmailOut(BaseModel):
    id: str
    contact_id: str
    company_id: str
    campaign_id: str
    subject: Optional[str]
    body: Optional[str]
    status: str
    is_followup: bool
    followup_number: int
    sendgrid_message_id: Optional[str]
    scheduled_at: Optional[datetime]
    sent_at: Optional[datetime]
    opened_at: Optional[datetime]
    replied_at: Optional[datetime]
    created_at: datetime
    updated_at: datetime


# ── Analytics ─────────────────────────────────────────────────
class AnalyticsEventOut(BaseModel):
    id: str
    event_type: str
    campaign_id: Optional[str]
    email_id: Optional[str]
    metadata: Optional[dict]
    occurred_at: datetime
