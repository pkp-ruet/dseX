"""
Portfolio Buy More / Sell signal tracking (neutral holdings carry `none`).

Per-holding signals come from the canonical signal service
(`signal_service.holding_signal` — stock signal + the owner's entry picture).
This end-of-day job spots holdings whose signal *changed* — most importantly
a flip to Sell — and notifies the owner. The backend is the single source of
truth; the frontend renders signals from the portfolio API response.

State lives in its own `portfolio_signals` collection (one doc per
user+holding) rather than on the user doc: the checker sweeps all users at
once, and the portfolio router's `_normalize` would strip foreign keys from
holding subdocs on the next edit.

`changed_at` is the single source of truth for both channels — the in-app bell
reads recent flips via the API regardless of push state; web push (pref key
`portfolio_signals`) is best-effort on top, deduped per Dhaka day. The first
sweep for a holding only records a baseline and never notifies.
"""
import logging
from datetime import datetime, timezone, timedelta
from typing import Optional

from backend.services.db_service import get_db, load_latest_prices

log = logging.getLogger("portfolio-signals")

# Flips older than this are dropped from the API response (in-app bell window).
_EVENT_RETENTION_DAYS = 7

# Sell is currently hidden from the product UX (we surface only Buy / Strong Buy),
# so the "changed to Sell" web push is muted. Flip detection + persistence below
# run unchanged (the API / in-app bell still record every flip, and the backtest
# still sees sells), so re-enabling the push is just flipping this to True.
SELL_PUSH_ENABLED = False


def _signals():
    return get_db()["portfolio_signals"]


def _users():
    return get_db()["users"]


def ensure_portfolio_signal_indexes() -> None:
    col = _signals()
    col.create_index("user_id", name="psig_user")
    col.create_index(
        [("user_id", 1), ("trading_code", 1)], unique=True, name="psig_user_code"
    )


# ---------------------------------------------------------------------------
# API read — recent flips for the in-app bell
# ---------------------------------------------------------------------------

def _iso(v) -> Optional[str]:
    if v is None:
        return None
    if isinstance(v, datetime):
        return v.isoformat()
    return str(v)


def stored_signals(user_id: str) -> dict[str, str]:
    """{code: the advice the daily recorder last stored} — the `prev` the
    release lines read (signal_service.holding_signals_for)."""
    return {
        (d.get("trading_code") or "").upper(): d.get("signal") or "none"
        for d in _signals().find({"user_id": user_id}, {"_id": 0, "trading_code": 1, "signal": 1})
    }


def list_recent_events(user_id: str) -> list[dict]:
    """Signal flips within the retention window, newest first."""
    cutoff = datetime.now(timezone.utc) - timedelta(days=_EVENT_RETENTION_DAYS)
    docs = list(_signals().find(
        {"user_id": user_id, "changed_at": {"$gte": cutoff}},
        {"_id": 0, "trading_code": 1, "signal": 1, "prev_signal": 1, "changed_at": 1},
    ))
    docs.sort(key=lambda d: d.get("changed_at") or datetime.min.replace(tzinfo=timezone.utc), reverse=True)
    return [
        {
            "trading_code": (d.get("trading_code") or "").upper(),
            "signal": d.get("signal") or "none",
            "prev_signal": d.get("prev_signal"),
            "changed_at": _iso(d.get("changed_at")),
        }
        for d in docs
    ]


# ---------------------------------------------------------------------------
# Checker (CLI / cron entrypoint)
# ---------------------------------------------------------------------------

def check_and_notify(not_before_dhaka_hour: Optional[int] = None) -> dict:
    """Recompute every holding's signal against the latest snapshot. On a change:
    persist it (`changed_at` powers the in-app bell / API). The "changed to Sell"
    web push is currently MUTED (`SELL_PUSH_ENABLED=False`) because Sell is hidden
    from the UX; flip detection + persistence still run so nothing is lost.

    Gated to market close like the price alerts — intraday quick-scrape runs
    return `gated` without touching the DB. Pass None to disable the gate."""
    from backend.services import push_service
    from backend.services.auth_service import _dhaka_day, _DHAKA_TZ

    now = datetime.now(timezone.utc)
    if not_before_dhaka_hour is not None:
        dhaka_hour = now.astimezone(_DHAKA_TZ).hour
        if dhaka_hour < not_before_dhaka_hour:
            log.info("portfolio signals gated — %02d:00 Dhaka is before close %02d:00; skipping",
                     dhaka_hour, not_before_dhaka_hour)
            return {"users": 0, "holdings": 0, "changed": 0, "pushed": 0, "failed": 0, "gated": True}

    ensure_portfolio_signal_indexes()
    push_service.ensure_push_indexes()
    day = _dhaka_day(now)

    users = list(_users().find(
        {"portfolio.0": {"$exists": True}},
        {"_id": 0, "user_id": 1, "portfolio": 1, "push_enabled": 1, "notification_prefs": 1},
    ))
    if not users:
        return {"users": 0, "holdings": 0, "changed": 0, "pushed": 0, "failed": 0}

    from backend.services.signal_service import build_signals, holding_signals_for

    signals = build_signals()
    prices = load_latest_prices()
    db = get_db()
    sends = db["push_sends"]
    push_ok = push_service.is_configured()

    holdings_seen = changed = pushed = failed = 0

    for user in users:
        uid = user.get("user_id")
        holdings = user.get("portfolio") or []
        if not uid or not holdings:
            continue

        held_codes: list[str] = []
        prev_state = {
            (d.get("trading_code") or "").upper(): d
            for d in _signals().find({"user_id": uid}, {"_id": 0, "trading_code": 1, "signal": 1})
        }
        sell_flips: list[str] = []
        advice = holding_signals_for(
            holdings, prices, signals,
            {c: d.get("signal") for c, d in prev_state.items()},
        )

        for h in holdings:
            code = (h.get("trading_code") or "").upper()
            if not code:
                continue
            held_codes.append(code)
            holdings_seen += 1

            signal = (advice.get(code) or {}).get("signal") or "none"

            prev = prev_state.get(code)
            if prev is None:
                # First sight of this holding — baseline only, never notify.
                _signals().update_one(
                    {"user_id": uid, "trading_code": code},
                    {"$set": {"signal": signal, "updated_at": now},
                     "$setOnInsert": {"prev_signal": None, "changed_at": None}},
                    upsert=True,
                )
                continue

            if (prev.get("signal") or "none") == signal:
                _signals().update_one(
                    {"user_id": uid, "trading_code": code},
                    {"$set": {"updated_at": now}},
                )
                continue

            changed += 1
            _signals().update_one(
                {"user_id": uid, "trading_code": code},
                {"$set": {
                    "signal": signal,
                    "prev_signal": prev.get("signal"),
                    "changed_at": now,
                    "updated_at": now,
                }},
            )
            if signal == "sell":
                sell_flips.append(code)

        # Drop state for codes no longer held so a re-add starts from baseline.
        if held_codes:
            _signals().delete_many({"user_id": uid, "trading_code": {"$nin": held_codes}})

        # Best-effort push — one notification per user per day covering all flips.
        # Currently muted (SELL_PUSH_ENABLED): Sell is hidden from the UX, so we
        # record the flip above but don't push. Flip to True to restore.
        if not (SELL_PUSH_ENABLED and sell_flips and push_ok):
            continue
        prefs = {**push_service.DEFAULT_PREFS, **(user.get("notification_prefs") or {})}
        if not (user.get("push_enabled") and prefs.get("portfolio_signals", True)):
            continue
        campaign_id = f"psig-{uid}-{day}"
        if sends.find_one({"campaign_id": campaign_id, "user_id": uid}, {"_id": 1}):
            continue
        names = ", ".join(sell_flips[:3])
        if prefs.get("language", "bn") == "en":
            title = "A signal on your portfolio has changed"
            body = (f"{names} is now marked Sell. Please read the reason on its page before you decide."
                    if len(sell_flips) == 1 else
                    f"{names} are now marked Sell. Please read the reasons on their pages before you decide.")
        else:
            title = "আপনার পোর্টফোলিওর একটি সংকেত বদলেছে"
            body = f"{names}-এ এখন বিক্রির সংকেত। সিদ্ধান্ত নেওয়ার আগে শেয়ারের পেজে কারণটি পড়ে নিন।"
        payload = {
            "title": title,
            "body": body,
            "url": "/portfolio",
            "tag": "psig",
        }
        result = push_service.send_to_user(uid, payload)
        status = "sent" if result["sent"] > 0 else ("expired" if result["expired"] else "failed")
        if result["sent"] > 0:
            pushed += 1
        elif status == "failed":
            failed += 1
        sends.update_one(
            {"campaign_id": campaign_id, "user_id": uid},
            {"$set": {
                "campaign_id": campaign_id, "user_id": uid,
                "status": status, "result": result,
                "sent_at": datetime.now(timezone.utc),
            }},
            upsert=True,
        )

    counts = {"users": len(users), "holdings": holdings_seen,
              "changed": changed, "pushed": pushed, "failed": failed}
    log.info("portfolio signals done: %s", counts)
    return counts
