from typing import Optional, List
import httpx
from app.config import settings

BASE = "https://api.hunter.io/v2"


def find_emails_by_domain(domain: str, limit: int = 10) -> List[dict]:
    with httpx.Client(timeout=20) as client:
        resp = client.get(f"{BASE}/domain-search", params={
            "domain": domain,
            "api_key": settings.hunter_api_key,
            "limit": limit,
        })
        resp.raise_for_status()
        data = resp.json()
    return data.get("data", {}).get("emails", [])


def find_emails_by_company(company_name: str, limit: int = 10) -> List[dict]:
    """Search by company name — Hunter figures out the domain automatically."""
    with httpx.Client(timeout=20) as client:
        resp = client.get(f"{BASE}/domain-search", params={
            "company": company_name,
            "api_key": settings.hunter_api_key,
            "limit": limit,
        })
        if resp.status_code in (400, 404):
            return [], ""
        resp.raise_for_status()
        data = resp.json()
    emails = data.get("data", {}).get("emails", [])
    domain = data.get("data", {}).get("domain", "")
    return emails, domain


def find_email_for_person(domain: str, first_name: str, last_name: str) -> Optional[str]:
    with httpx.Client(timeout=20) as client:
        resp = client.get(f"{BASE}/email-finder", params={
            "domain": domain,
            "first_name": first_name,
            "last_name": last_name,
            "api_key": settings.hunter_api_key,
        })
        if resp.status_code == 404:
            return None
        resp.raise_for_status()
        data = resp.json()
    email = data.get("data", {}).get("email")
    confidence = data.get("data", {}).get("score", 0)
    return email if confidence >= 50 else None
