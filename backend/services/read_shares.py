"""Shares a reader has read (2026-11-30, the stock analysis plan, steps 2 and 4).

From the page views the ping already stores (``user_events``: {path, ts}):

* ``last_before_today`` — the newest Dhaka day before today on which a
  reader opened a share's page: "2 things changed since you last looked at
  it on 12 Nov" on the stock page.
* ``reads`` / ``pick`` — the shares a reader keeps coming back to, for My
  shares' "Shares you read" and the read-share note (a Premium reader hears
  when our view changes on a share they opened on 2+ days).

Pure: no database.
"""
from __future__ import annotations

import re
from datetime import date, datetime, timedelta, timezone
from typing import Optional

DHAKA = timezone(timedelta(hours=6))
WINDOW_DAYS = 60          # how far back "Shares you read" looks
RECENT_DAYS = 14          # one look this recent is enough
MIN_DAYS = 2              # else opened on this many days in the window
MAX_SHARES = 12
NOTE_MIN_DAYS = 2         # the read-share note needs this many days of reading

_STOCK_PATH = re.compile(r"^/stock/([A-Za-z0-9&.\-]+)/?(?:[?#].*)?$")


def dhaka_day(ts: datetime) -> date:
    """The Dhaka calendar day of a stored time (Mongo hands back naive UTC)."""
    if ts.tzinfo is None:
        ts = ts.replace(tzinfo=timezone.utc)
    return ts.astimezone(DHAKA).date()


def today_dhaka(now: Optional[datetime] = None) -> date:
    return dhaka_day(now or datetime.now(timezone.utc))


def start_of_today_utc(now: Optional[datetime] = None) -> datetime:
    """Midnight in Dhaka today, as naive UTC (what ``user_events.ts`` holds)."""
    d = today_dhaka(now)
    return datetime(d.year, d.month, d.day, tzinfo=DHAKA).astimezone(timezone.utc).replace(tzinfo=None)


def code_of(path: str) -> Optional[str]:
    m = _STOCK_PATH.match(path or "")
    return m.group(1).upper() if m else None


def reads(events: list[dict], now: Optional[datetime] = None) -> dict[str, dict]:
    """``events`` ({path, ts}) -> {code: {days, last, before}}: the distinct
    Dhaka days it was opened, the newest day, and the newest day before today
    (None when today is the only one)."""
    today = today_dhaka(now)
    days: dict[str, set] = {}
    for e in events or []:
        code = code_of(e.get("path") or "")
        ts = e.get("ts")
        if not code or not isinstance(ts, datetime):
            continue
        days.setdefault(code, set()).add(dhaka_day(ts))
    out = {}
    for code, ds in days.items():
        before = [d for d in ds if d < today]
        out[code] = {"days": len(ds), "last": max(ds).isoformat(),
                     "before": max(before).isoformat() if before else None}
    return out


def pick(seen: dict[str, dict], known: set[str], now: Optional[datetime] = None,
         limit: int = MAX_SHARES) -> list[str]:
    """The shares worth listing: opened on ``MIN_DAYS``+ days, or once in the
    last ``RECENT_DAYS``; known codes only; newest look first."""
    recent = (today_dhaka(now) - timedelta(days=RECENT_DAYS)).isoformat()
    rows = [(c, v) for c, v in seen.items() if c in known and (v["days"] >= MIN_DAYS or v["last"] >= recent)]
    rows.sort(key=lambda t: (t[1]["last"], t[1]["days"], t[0]), reverse=True)
    return [c for c, _ in rows[:limit]]


def note_codes(seen: dict[str, dict]) -> set[str]:
    """Shares read on ``NOTE_MIN_DAYS``+ days: the read-share note covers them."""
    return {c for c, v in seen.items() if v["days"] >= NOTE_MIN_DAYS}
