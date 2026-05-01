from typing import List
import re


def _clean(s: str) -> str:
    """Lowercase, remove accents/punctuation, strip whitespace."""
    s = s.lower().strip()
    s = re.sub(r"[^a-z0-9]", "", s)
    return s


def generate_guesses(first_name: str, last_name: str, domain: str) -> List[str]:
    """
    Generate the most common corporate email patterns in rough order
    of real-world frequency. Returns deduplicated list.
    """
    if not domain or not first_name:
        return []

    f = _clean(first_name)
    l = _clean(last_name) if last_name else ""

    patterns = []

    if l:
        patterns = [
            f"{f}.{l}@{domain}",        # john.smith@
            f"{f}{l}@{domain}",         # johnsmith@
            f"{f[0]}{l}@{domain}",      # jsmith@
            f"{f}@{domain}",            # john@
            f"{f}_{l}@{domain}",        # john_smith@
            f"{f[0]}.{l}@{domain}",     # j.smith@
            f"{l}.{f}@{domain}",        # smith.john@
            f"{l}{f[0]}@{domain}",      # smithj@
            f"{l}@{domain}",            # smith@
        ]
    else:
        patterns = [f"{f}@{domain}"]

    # Deduplicate while preserving order
    seen = set()
    result = []
    for p in patterns:
        if p not in seen and len(p.split("@")[0]) >= 2:
            seen.add(p)
            result.append(p)

    return result
