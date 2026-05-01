from typing import Optional, List
from urllib.parse import urlparse
from app.services import apollo, hunter
from app.database import get_db


def _extract_domain(website: Optional[str]) -> Optional[str]:
    if not website:
        return None
    parsed = urlparse(website if "://" in website else f"https://{website}")
    return parsed.netloc.lstrip("www.") or None


def find_contacts_for_company(company_db_id: str, company_record: dict, user_id: str) -> List[dict]:
    db = get_db()
    domain = _extract_domain(company_record.get("website"))
    apollo_id = company_record.get("apollo_id")
    raw_contacts: List[dict] = []

    try:
        people = apollo.search_people_at_company(domain or "", apollo_id)
        for p in people:
            raw_contacts.append({
                "first_name": p.get("first_name", ""),
                "last_name": p.get("last_name", ""),
                "email": p.get("email"),
                "title": p.get("title"),
                "linkedin_url": p.get("linkedin_url"),
                "seniority": p.get("seniority"),
                "department": p.get("departments", [None])[0] if p.get("departments") else None,
                "source": "apollo",
            })
    except Exception as e:
        print(f"Apollo error for {company_record.get('name')}: {e}")

    if domain:
        for c in [c for c in raw_contacts if not c.get("email")]:
            try:
                email = hunter.find_email_for_person(domain, c["first_name"], c.get("last_name", ""))
                if email:
                    c["email"] = email
                    c["source"] = "hunter"
            except Exception:
                pass

        if not raw_contacts:
            try:
                for h in hunter.find_emails_by_domain(domain):
                    raw_contacts.append({
                        "first_name": h.get("first_name", ""),
                        "last_name": h.get("last_name", ""),
                        "email": h.get("value"),
                        "title": h.get("position"),
                        "linkedin_url": h.get("linkedin"),
                        "seniority": None,
                        "department": h.get("department"),
                        "source": "hunter",
                    })
            except Exception as e:
                print(f"Hunter domain search error: {e}")

    seen: set = set()
    deduped: List[dict] = []
    for c in raw_contacts:
        key = (c.get("email") or "").lower() or f"{c['first_name']}{c.get('last_name','')}".lower()
        if key and key not in seen:
            seen.add(key)
            deduped.append(c)

    stored = []
    campaign_id = company_record.get("campaign_id")
    for contact in deduped[:20]:
        result = db.table("contacts").insert({
            **contact,
            "company_id": company_db_id,
            "campaign_id": campaign_id,
            "user_id": user_id,
            "status": "pending",
        }).execute()
        stored.append(result.data[0])

    return stored
