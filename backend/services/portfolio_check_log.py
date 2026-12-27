"""What the five checks said, day by day (2026-12-28), so the Check tab can say
"It was 4 of 5 on 14 Dec. What changed:". Pure rules; reads and writes in
`portfolio_pages_service.py`.

The checks are worked out in the reader's browser, so the page sends the result
and this module decides what is worth keeping: known words only, one row a
portfolio a day. It grows from the day it shipped; nothing is filled in.
"""
from __future__ import annotations

import re
from datetime import date, timedelta
from typing import Any, Optional

TOTAL = 5
COMPANY = frozenset({"excellent", "good", "average", "weak", "none"})
PRICE = frozenset({"low", "fair", "high", "none"})
DIVIDEND = frozenset({"safe", "watch", "risk", "none"})
MAX_SHARES = 100
_CODE = re.compile(r"^[A-Z0-9&()\-]{1,20}$")

# "Last week" = the row nearest 7 days back, at least 5 and at most 35 days old.
LOOK_BACK = 7
MIN_AGE, MAX_AGE = 5, 35


def clean(fine: Any, shares: Any) -> Optional[dict]:
    """{fine, total, shares {code: [company, price, dividend]}}, or None when it
    isn't a check."""
    if not isinstance(fine, int) or isinstance(fine, bool) or not 0 <= fine <= TOTAL:
        return None
    if not isinstance(shares, dict):
        return None
    out: dict[str, list[str]] = {}
    for code, words in list(shares.items())[:MAX_SHARES]:
        code = str(code).strip().upper()
        if not _CODE.match(code) or not isinstance(words, (list, tuple)) or len(words) != 3:
            continue
        if words[0] in COMPANY and words[1] in PRICE and words[2] in DIVIDEND:
            out[code] = list(words)
    if not out:
        return None
    return {"fine": fine, "total": TOTAL, "shares": out}


def pick_earlier(rows: list[dict], today: date) -> Optional[dict]:
    """The stored row to compare today with, or None."""
    best = None
    for r in rows or []:
        try:
            age = (today - date.fromisoformat(str(r.get("date"))[:10])).days
        except ValueError:
            continue
        if not MIN_AGE <= age <= MAX_AGE:
            continue
        gap = abs(age - LOOK_BACK)
        if best is None or gap < best[0]:
            best = (gap, r)
    if best is None:
        return None
    r = best[1]
    return {"date": str(r["date"])[:10], "fine": r.get("fine"), "total": r.get("total") or TOTAL,
            "shares": r.get("shares") or {}}


def window(today: date) -> tuple[str, str]:
    return (today - timedelta(days=MAX_AGE)).isoformat(), (today - timedelta(days=MIN_AGE)).isoformat()
