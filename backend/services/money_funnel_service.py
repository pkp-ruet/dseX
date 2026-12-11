"""The money funnel's storage and read (2026-12-11). Rules: ``money_funnel``.

``funnel_events``: one row per reader, Dhaka day, GA event name, area and lock
({user_id, day, name, step, area, lock, first_ts, ts, count}); the browser's
``trackEvent`` copies the Premium events here for signed-in readers. 180-day
TTL on ``ts``. Admins are never recorded.
"""
from __future__ import annotations

import logging
import re
from datetime import datetime, timedelta, timezone
from typing import Optional

from backend.services import money_funnel as mf
from backend.services import usage_analytics as ua

log = logging.getLogger(__name__)

COLLECTION = "funnel_events"
TTL_SECONDS = 180 * 86400
# How far back the page before /premium is looked for (a payer's last page).
BEFORE_PLANS_MINUTES = 60
PLANS_RX = re.compile(r"^/premium")
SKIP_RX = re.compile(r"^/(premium|login|register)")


def _db():
    from backend.services.db_service import get_db

    return get_db()


def ensure_indexes() -> None:
    col = _db()[COLLECTION]
    col.create_index([("user_id", 1), ("day", 1), ("name", 1), ("area", 1), ("lock", 1)],
                     unique=True, name="one_row_a_day")
    col.create_index("ts", expireAfterSeconds=TTL_SECONDS, name="ts_ttl_180d")
    col.create_index([("first_ts", 1)], name="first_ts")


def record(user: dict, name: str, area: str = "", lock: str = "") -> bool:
    """Keep one Premium step for a signed-in reader. False when the name isn't
    one we keep, or the reader is an admin."""
    from backend.services.entitlements import is_admin

    step = mf.EVENT_STEPS.get(name or "")
    if not step or is_admin(user):
        return False
    now = datetime.now(timezone.utc)
    day = now.astimezone(ua.DHAKA).date().isoformat()
    _db()[COLLECTION].update_one(
        {"user_id": user["user_id"], "day": day, "name": name, "area": mf.clean(area), "lock": mf.clean(lock, 60)},
        {"$setOnInsert": {"first_ts": now, "step": step}, "$set": {"ts": now}, "$inc": {"count": 1}},
        upsert=True,
    )
    return True


def _first_event(db) -> Optional[datetime]:
    doc = db[COLLECTION].find_one({}, {"_id": 0, "first_ts": 1}, sort=[("first_ts", 1)])
    return ua.as_utc(doc.get("first_ts")) if doc else None


def build(now: Optional[datetime] = None, admins: Optional[list[str]] = None) -> dict:
    """The funnel for the last 30 days (or since recording began)."""
    db = _db()
    now = now or datetime.now(timezone.utc)
    admins = admins or []
    first = _first_event(db)
    start = mf.window_start(now, first)
    recording = first is not None

    active = [u for u in db["user_events"].distinct("user_id", {"ts": {"$gte": start}}) if u]

    # Paying at the window's start: a standing payment whose days reach past it.
    paying = set()
    for p in db["payments"].find(
            {"status": {"$in": ["accepted", "pending"]}, "granted": True, "created_at": {"$lt": start}},
            {"_id": 0, "user_id": 1, "premium_until_after": 1}):
        end = ua.as_utc(p.get("premium_until_after"))
        if end and end > start:
            paying.add(p["user_id"])

    events = [{"u": r["_id"]["u"], "step": r["_id"]["s"], "area": r["_id"]["a"], "ts": ua.as_utc(r["t"])}
              for r in db[COLLECTION].aggregate([
                  {"$match": {"first_ts": {"$gte": start}}},
                  {"$group": {"_id": {"u": "$user_id", "s": "$step", "a": "$area"}, "t": {"$min": "$first_ts"}}},
              ])]

    plan_views = {r["_id"]: ua.as_utc(r["t"]) for r in db["user_events"].aggregate([
        {"$match": {"ts": {"$gte": start}, "path": {"$regex": "^/premium"}}},
        {"$group": {"_id": "$user_id", "t": {"$min": "$ts"}}},
    ]) if r["_id"]}

    payments = [{"u": p["user_id"], "created_at": ua.as_utc(p["created_at"]), "status": p.get("status"),
                 "src": p.get("src") or "", "manual": bool(p.get("manual"))}
                for p in db["payments"].find(
                    {"created_at": {"$gte": start}},
                    {"_id": 0, "user_id": 1, "created_at": 1, "status": 1, "src": 1, "manual": 1})]

    free_weeks = {u["user_id"]: ua.as_utc(u["free_week_started_at"]) for u in db["users"].find(
        {"free_week_started_at": {"$ne": None}}, {"_id": 0, "user_id": 1, "free_week_started_at": 1})}

    before = _pages_before_plans(db, payments, start)

    return mf.build(active=active, excluded=paying | set(admins), events=events,
                    plan_views=plan_views, payments=payments, before_plans=before,
                    free_week_starts=free_weeks, start=start, now=now, recording=recording)


def _pages_before_plans(db, payments: list[dict], start: datetime) -> dict[str, str]:
    """{payer: the area of the last page they opened before the /premium visit
    that led to their first payment} ("" when none within the hour), for
    payers whose payment carries no `src`. One read for every payer."""
    standing: dict[str, dict] = {}   # each payer's first payment that stands (as money_funnel reads it)
    for p in sorted(payments, key=lambda p: p["created_at"]):
        if p["status"] != "revoked" and not p["manual"]:
            standing.setdefault(p["u"], p)
    first = {u: p["created_at"] for u, p in standing.items() if not p["src"]}
    if not first:
        return {}
    rows: dict[str, list[tuple[datetime, str]]] = {}
    for e in db["user_events"].find(
            {"user_id": {"$in": list(first)}, "ts": {"$gte": start - timedelta(days=1), "$lte": max(first.values())}},
            {"_id": 0, "user_id": 1, "ts": 1, "path": 1}).sort("ts", 1):
        rows.setdefault(e["user_id"], []).append((ua.as_utc(e["ts"]), e.get("path") or ""))
    out = {}
    for u, paid_at in first.items():
        seen = [r for r in rows.get(u, []) if r[0] <= paid_at]
        plans = next((i for i in range(len(seen) - 1, -1, -1) if PLANS_RX.match(seen[i][1])), None)
        out[u] = ""
        if plans is None:
            continue
        t = seen[plans][0]
        for ts, path in reversed(seen[:plans]):
            if t - ts > timedelta(minutes=BEFORE_PLANS_MINUTES):
                break
            if not SKIP_RX.match(path):
                out[u] = ua.area_of(path)
                break
    return out
