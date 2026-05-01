import re
import httpx
import dns.resolver
from typing import Optional


def _domain_resolves(domain: str) -> bool:
    """Check if a domain actually has DNS records."""
    try:
        dns.resolver.resolve(domain, "A", lifetime=3)
        return True
    except Exception:
        try:
            dns.resolver.resolve(domain, "MX", lifetime=3)
            return True
        except Exception:
            return False


def _guess_from_name(company_name: str) -> Optional[str]:
    """
    Turn a company name into a likely domain guess.
    e.g. 'Stripe, Inc.' → stripe.com
         'Big Data at Berkeley' → bigdataatberkeley.com
    """
    name = company_name.lower()
    # Remove common legal suffixes
    name = re.sub(r"\b(inc|llc|ltd|corp|co|gmbh|plc|sa|sas|bv|ag)\b\.?", "", name)
    # Remove punctuation except hyphens
    name = re.sub(r"[^a-z0-9\s-]", "", name).strip()
    # Replace spaces with nothing (most companies don't hyphenate their domain)
    slug = name.replace(" ", "").replace("-", "")
    if not slug:
        return None
    candidate = f"{slug}.com"
    if _domain_resolves(candidate):
        return candidate
    # Try hyphenated version
    slug_hyphen = name.replace(" ", "-")
    candidate2 = f"{slug_hyphen}.com"
    if _domain_resolves(candidate2):
        return candidate2
    return None


def find_company_domain(company: dict) -> Optional[str]:
    """
    Find the email domain for a company.
    Priority:
    1. Website already stored from Apollo
    2. Guess from company name + DNS verify
    """
    # 1. Extract from stored website
    website = company.get("website") or ""
    if website:
        from urllib.parse import urlparse
        parsed = urlparse(website if "://" in website else f"https://{website}")
        domain = parsed.netloc.lstrip("www.").split(":")[0]
        if domain and _domain_resolves(domain):
            return domain

    # 2. Guess from name
    name = company.get("name") or ""
    if name:
        guessed = _guess_from_name(name)
        if guessed:
            print(f"  Domain guessed for {name}: {guessed}")
            return guessed

    return None
