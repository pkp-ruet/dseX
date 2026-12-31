"""The money funnel on the admin page (2026-12-11): how free readers move from
a Premium lock to paying, and where the payers came from.

Pure: the service (``money_funnel_service``) reads Mongo and hands plain rows
here, so the rules are tested on fixtures (tests/test_money_funnel.py).

Steps, each the number of distinct readers in the window who reached it (a
reader can open the plans page from the menu without tapping a lock, so the
steps are not strictly nested; each shows its share of the first step):

    active    free readers active in the window (not paying at its start)
    saw       saw a Premium lock or card (``premium_lock_view``)
    tapped    tapped one (``premium_lock_tap``, ``premium_sheet_open``)
    plans     opened /premium (from the page views the ping stores)
    pay_open  opened the pay sheet (``premium_pay_open``)
    sent      sent a payment (any status, admins' hand-made ones left out)
    paid      the payment stands (not revoked)

The lock steps exist only from the day the hook started recording them, so the
window starts on the later of 30 days ago and that day (``window_start``).
"""
from __future__ import annotations

import re
from datetime import datetime, timedelta
from typing import Iterable, Optional

WINDOW_DAYS = 30

# The browser's GA event names this server keeps, and the step each counts for.
EVENT_STEPS = {
    "premium_lock_view": "saw",
    "premium_lock_tap": "tapped",
    "premium_sheet_open": "tapped",
    "premium_pay_open": "pay_open",
    "premium_pay_sent": "pay_sent",
    "free_week_start": "free_week",
}

STEPS = [
    ("active", "Free readers active"),
    ("saw", "Saw a Premium lock"),
    ("tapped", "Tapped a lock"),
    ("plans", "Opened the plans page"),
    ("pay_open", "Opened the pay sheet"),
    ("sent", "Sent a payment"),
    ("paid", "Paid (not revoked)"),
]

# Where a payer came from, in words: the area a lock carries, the `src` a
# Premium button puts on /premium, or the area of the page before /premium.
SOURCE_LABELS = {
    "stock": "Stock page",
    "portfolio": "Portfolio",
    "buylist": "Buy List",
    "home": "Home page",
    "dividend-calendar": "Dividend calendar",
    "ranking": "Company ranking",
    "compare": "Compare",
    "lists": "Lists",
    "for-you": "For you (retired)",
    "research": "Research",
    "updates": "Updates",
    "watchlist": "Watchlist",
    "learn": "Lessons",
    "limit": "A free limit",
    "free-week": "After the free week",
    "renew": "Renewal reminder",
    "results": "Results",
    "market": "Market pages",
    "sectors": "Sectors",
    "all-companies": "All companies",
    "portfolio-builder": "Portfolio builder",
    "sample": "Sample portfolios",
    "account": "Profile",
    "watch-rules": "Watch rules",
    "direct": "Straight to the plans page",
}

# Other spellings the frontend uses for the same place (lock areas, `src`s).
ALIASES = {"stock-analysis": "stock", "buy-list": "buylist", "calendar": "dividend-calendar",
           "dividends": "dividend-calendar", "rankings": "ranking", "compare-stocks": "compare",
           "screener": "lists", "notifications": "updates", "my": "watchlist"}

# usage_analytics.AREAS keys (the page before /premium) -> SOURCE_LABELS keys.
PAGE_AREA_SOURCE = {
    "home": "home", "places": "market", "stock": "stock", "statement": "portfolio",
    "portfolio": "portfolio", "watchlist": "watchlist", "notifications": "updates",
    "alerts": "watch-rules", "ranking": "ranking", "screener": "lists", "compare": "compare",
    "lists": "research", "dividends": "dividend-calendar", "results": "results",
    "market": "market", "sectors": "sectors", "stocks": "all-companies", "buylist": "buylist",
    "builder": "portfolio-builder", "discover": "for-you", "samples": "sample",
    "learn": "learn", "account": "account",
}

_SLUG = re.compile(r"[^a-z0-9-]+")


def clean(v: Optional[str], n: int = 40) -> str:
    """A lower-case slug of at most `n` characters ("" for nothing)."""
    return _SLUG.sub("-", (v or "").strip().lower()).strip("-")[:n]


def source_key(src: str) -> str:
    """A payment's or tap's source → a SOURCE_LABELS key: the longest known
    key it starts with ("stock-promo" → "stock", "home-promo" → "home"),
    "limit-*" → "limit", else the slug itself."""
    s = clean(src)
    if not s:
        return ""
    if s.startswith("limit"):
        return "limit"
    if s.startswith("renew") or s.startswith("home-renew"):
        return "renew"
    for k in sorted(set(SOURCE_LABELS) | set(ALIASES), key=len, reverse=True):
        if s == k or s.startswith(k + "-"):
            return ALIASES.get(k, k)
    return s


def source_label(key: str) -> str:
    return SOURCE_LABELS.get(key) or (key.replace("-", " ").capitalize() if key else "Not known")


def window_start(now: datetime, first_event: Optional[datetime], days: int = WINDOW_DAYS) -> datetime:
    """The later of `days` ago and the first recorded lock event."""
    start = now - timedelta(days=days)
    return max(start, first_event) if first_event else start


def _pct(part: int, whole: int) -> Optional[float]:
    return round(part / whole * 100, 1) if whole else None


def build(*, active: Iterable[str], excluded: Iterable[str], events: list[dict],
          plan_views: dict[str, datetime], payments: list[dict],
          before_plans: dict[str, str], free_week_starts: dict[str, datetime],
          start: datetime, now: datetime, recording: bool) -> dict:
    """The funnel for one window.

    active        readers with a page view in the window
    excluded      readers paying at the window's start, and admins
    events        [{u, step, area, ts}] — first time each reader hit each
                  (step, area) in the window
    plan_views    {u: first /premium page view in the window}
    payments      [{u, created_at, status, src, manual}] made in the window
    before_plans  {u: usage_analytics area of the page just before /premium},
                  for payers whose payment carries no `src`
    free_week_starts {u: when their free week started}
    recording     whether the lock steps have been recorded for this window
    """
    out_users = set(excluded)
    cohort = {u for u in active if u not in out_users}
    by_step: dict[str, set[str]] = {k: set() for k, _ in STEPS}
    by_step["active"] = set(cohort)
    first_tap: dict[str, dict[str, datetime]] = {}   # area -> {u: first tap}
    saw_area: dict[str, set[str]] = {}
    for e in events:
        u = e.get("u")
        if u not in cohort:
            continue
        step, area = e.get("step"), source_key(e.get("area") or "") or "other"
        if step in by_step:
            by_step[step].add(u)
        if step == "saw":
            saw_area.setdefault(area, set()).add(u)
        elif step == "tapped":
            t = first_tap.setdefault(area, {})
            if u not in t or e["ts"] < t[u]:
                t[u] = e["ts"]
    by_step["plans"] = {u for u in plan_views if u in cohort}

    pays = sorted((p for p in payments if p.get("u") in cohort and not p.get("manual")),
                  key=lambda p: p["created_at"])
    first_pay: dict[str, dict] = {}   # each reader's first payment that stands
    for p in pays:
        by_step["sent"].add(p["u"])
        if p.get("status") != "revoked":
            by_step["paid"].add(p["u"])
            first_pay.setdefault(p["u"], p)

    first = len(by_step["active"])
    steps, prev = [], None
    for key, label in STEPS:
        n = len(by_step[key])
        lock_step = key in ("saw", "tapped", "pay_open")
        row = {"key": key, "label": label,
               "n": n if (recording or not lock_step) else None,
               "of_first": _pct(n, first) if (recording or not lock_step) and key != "active" else None,
               "of_prev": _pct(n, prev) if (recording or not lock_step) and prev else None}
        steps.append(row)
        if row["n"] is not None:
            prev = n

    # Where each lock area leads: who saw, who tapped, who paid after a tap there.
    areas = []
    for area in sorted(set(saw_area) | set(first_tap)):
        taps = first_tap.get(area, {})
        paid = sum(1 for u, t in taps.items() if u in first_pay and first_pay[u]["created_at"] >= t)
        areas.append({"key": area, "label": source_label(area),
                      "saw": len(saw_area.get(area, ())), "tapped": len(taps), "paid": paid,
                      "tap_pct": _pct(len(taps), len(saw_area.get(area, ()))),
                      "paid_pct": _pct(paid, len(taps))})
    areas.sort(key=lambda r: (-r["tapped"], -r["saw"], r["label"]))

    # Where each payer came from: the payment's own `src`, else the free week
    # when one started before the payment, else the page before /premium.
    sources: dict[str, int] = {}
    for u, p in first_pay.items():
        key = source_key(p.get("src") or "")
        if not key:
            fw = free_week_starts.get(u)
            if fw and fw <= p["created_at"]:
                key = "free-week"
        if not key:
            key = PAGE_AREA_SOURCE.get(before_plans.get(u) or "", "direct")
        sources[key] = sources.get(key, 0) + 1
    payers = [{"key": k, "label": source_label(k), "n": n}
              for k, n in sorted(sources.items(), key=lambda kv: (-kv[1], source_label(kv[0])))]

    return {
        "from": start.isoformat(), "to": now.isoformat(), "recording": recording,
        "steps": steps, "areas": areas, "payers": payers,
        "payers_total": sum(sources.values()),
    }
