from typing import Optional, List
import httpx
from app.config import settings

BASE = "https://api.apollo.io/v1"
TARGET_TITLES = [
    "Director of Strategy",
    "Director of Business Development",
    "Director of Operations",
    "Director of Partnerships",
    "Director of Growth",
    "VP Operations",
    "VP of Operations",
    "VP Business Development",
    "VP of Business Development",
    "VP Partnerships",
    "VP of Strategy",
    "Head of Business Development",
    "Head of Strategy",
    "Head of Growth",
    "Head of Partnerships",
    "Strategy Manager",
    "Business Development Manager",
    "Business Development Director",
    "Operations Manager",
    "General Manager",
    "Partnerships Manager",
]


def _headers():
    return {
        "Content-Type": "application/json",
        "Cache-Control": "no-cache",
        "X-Api-Key": settings.apollo_api_key,
    }


def search_people_for_campaign(
    keywords: List[str],
    company_size: Optional[str] = None,
    per_page: int = 100,
) -> List[dict]:
    """
    Search for decision-makers matching the keywords.
    Each person result includes their company info, so we get
    companies and contacts in one shot.
    """
    size_ranges = {
        "1-10": [1, 10], "11-50": [11, 50], "51-200": [51, 200],
        "201-500": [201, 500], "501-1000": [501, 1000], "1001+": [1001, 10000],
    }

    # Try minimal payload first to confirm the account can return any results
    payload: dict = {"per_page": per_page}

    with httpx.Client(timeout=30) as client:
        print(f"Apollo people search payload: {payload}")
        resp = client.post(f"{BASE}/mixed_people/api_search", json=payload, headers=_headers())
        if not resp.is_success:
            print(f"Apollo people search failed {resp.status_code}: {resp.text}")
            resp.raise_for_status()
        data = resp.json()

    people = data.get("people", [])
    pagination = data.get("pagination", {})
    print(f"Apollo returned {len(people)} people, total in DB: {pagination.get('total_entries', '?')}")
    if people:
        print(f"Sample person: {people[0].get('name')} at {(people[0].get('organization') or {}).get('name')}")
    return people


def search_people_at_company(domain: str, company_id: Optional[str] = None) -> List[dict]:
    """Find up to 20 contacts at a specific company by Apollo org ID or domain."""
    payload: dict = {
        "per_page": 20,
        "person_titles": TARGET_TITLES,
    }

    if company_id:
        payload["organization_ids"] = [company_id]
    elif domain:
        payload["organization_domains"] = [domain]

    if not company_id and not domain:
        return []

    with httpx.Client(timeout=30) as client:
        resp = client.post(f"{BASE}/mixed_people/api_search", json=payload, headers=_headers())
        if not resp.is_success:
            print(f"Apollo people search failed {resp.status_code}: {resp.text}")
            resp.raise_for_status()
        data = resp.json()

    people = data.get("people", [])
    print(f"Apollo people search returned {len(people)} people for domain={domain}")
    return people
