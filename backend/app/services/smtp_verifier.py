import smtplib
import socket
import random
import string
from typing import Optional, List

import dns.resolver


PROBE_FROM = "verify@easysourcing.io"
SMTP_TIMEOUT = 8


def _get_mx(domain: str) -> Optional[str]:
    try:
        records = dns.resolver.resolve(domain, "MX", lifetime=5)
        best = sorted(records, key=lambda r: r.preference)[0]
        return str(best.exchange).rstrip(".")
    except Exception:
        return None


def _is_catch_all(mx: str, domain: str) -> bool:
    """
    Send RCPT TO with a random fake address.
    If the server accepts it, it's a catch-all — SMTP probing is unreliable.
    """
    fake = "".join(random.choices(string.ascii_lowercase, k=16)) + f"@{domain}"
    try:
        with smtplib.SMTP(mx, 25, timeout=SMTP_TIMEOUT) as smtp:
            smtp.helo("easysourcing.io")
            smtp.mail(PROBE_FROM)
            code, _ = smtp.rcpt(fake)
            smtp.quit()
        return code == 250
    except Exception:
        return False


def _smtp_check(mx: str, email: str) -> bool:
    try:
        with smtplib.SMTP(mx, 25, timeout=SMTP_TIMEOUT) as smtp:
            smtp.helo("easysourcing.io")
            smtp.mail(PROBE_FROM)
            code, _ = smtp.rcpt(email)
            smtp.quit()
        return code == 250
    except Exception:
        return False


def verify_email_guesses(guesses: List[str]) -> Optional[str]:
    """
    Try each guess via SMTP and return the first one that verifies.
    Returns None if none verify or the server blocks probing.
    """
    if not guesses:
        return None

    domain = guesses[0].split("@")[1]
    mx = _get_mx(domain)
    if not mx:
        return None

    # If catch-all, skip SMTP and return the most likely pattern (first guess)
    if _is_catch_all(mx, domain):
        print(f"  {domain} is catch-all — using best-guess pattern: {guesses[0]}")
        return guesses[0]

    for email in guesses:
        if _smtp_check(mx, email):
            print(f"  SMTP verified: {email}")
            return email

    return None
