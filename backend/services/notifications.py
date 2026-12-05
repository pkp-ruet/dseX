"""Notifications — pure builders (2026-11-06, replaced the Desk).

One list, newest first, of everything we noticed for the reader in the last
30 days, built from what the jobs already store (no new writes):

- the watcher's events on their shares (`portfolio_watch_events`: results, a
  grade change, a red flag, a record date, a category change, a big fall, a
  yearly low, back to their price) — since THE Premium line step 3
  (2026-11-22) a free reader sees these counted by kind, plus the week's
  one event marked `free` in full; the page hides the rest (screen-only);
- price alerts that hit (`price_alerts.triggered_at`);
- the 9 AM brief (`morning_briefs`, Premium readers only — the job builds it
  for nobody else), one row with its items;
- the Friday letter (`weekly_letters`), one row with its parts;
- changes on the reader's saved screens (`users.screen_log`, Premium readers
  only — the daily check runs for nobody else), one row per screen per day
  with each share that joined or left and why.

A row is `new` when it came after the reader last opened the page
(`users.notifications_seen_at`). Pushes open this page (several things at
once) or the right stock card (one thing), so it doubles as the push history.
"""
from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Optional

WINDOW_DAYS = 30
MAX_ROWS = 80
# Buy / Sell news stays off every list but the stock report and the portfolio
# (2026-11-01, user decision) — the watcher still stores these two kinds.
SKIP_KINDS = {"answer", "buylist"}
# Where a watcher event opens on its stock page (the anchors the pushes use).
STOCK_ANCHOR = {"results": "results", "grade": "ch-analysis", "red_flag": "an-safety",
                "breakeven": "ch-conclusion", "record": "dividends", "category": "an-safety",
                "drop": "", "low52": "", "price_view": "an-price"}
# A fired watch rule opens where its news is (THE Premium line, step 4).
RULE_ANCHOR = {"results": "results", "profit_drop": "results", "grade_down": "ch-analysis",
               "grade_up": "ch-analysis", "red_flag": "an-safety", "z_category": "an-safety",
               "dividend": "dividends", "dividend_cut": "dividends", "last_day": "dividends",
               "breakeven": "ch-conclusion", "day_drop": "", "owners_selling": "news", "price_view": "an-price"}


def _iso(v: Any) -> Optional[str]:
    if isinstance(v, datetime):
        if v.tzinfo is None:
            v = v.replace(tzinfo=timezone.utc)
        return v.isoformat()
    return v if isinstance(v, str) and v else None


def _ts(iso: Optional[str]) -> float:
    if not iso:
        return 0.0
    try:
        dt = datetime.fromisoformat(iso.replace("Z", "+00:00"))
    except ValueError:
        return 0.0
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.timestamp()


def event_row(e: dict) -> Optional[dict]:
    """A watcher event as a row; None for kinds that stay off the list."""
    kind = e.get("kind")
    if not kind or kind in SKIP_KINDS:
        return None
    code = (e.get("code") or "").upper() or None
    anchor = RULE_ANCHOR.get(e.get("rule"), "") if kind == "rule" else STOCK_ANCHOR.get(kind, "")
    url = (f"/stock/{code}" + (f"#{anchor}" if anchor else "")) if code else "/portfolio"
    if kind == "sell" and code:
        # A sell alert opens the share on the reader's portfolio (2026-12-05).
        url = f"/portfolio?share={code}"
    if kind == "buy_now" and code:
        # A watched share turned Buy now: its row on the Buy List.
        url = f"/buy-list#bl-{code}"
    if kind == "plan" and e.get("url"):
        # The portfolio builder's plan watch (2026-11-23) carries its own link.
        url = e["url"]
    return {
        "id": f"ev-{e.get('id')}",
        "kind": kind,
        "code": code,
        "level": e.get("level") or "neutral",
        "at": _iso(e.get("created_at")),
        "title_en": e.get("title_en") or "",
        "title_bn": e.get("title_bn") or e.get("title_en") or "",
        "body_en": e.get("body_en") or None,
        "body_bn": e.get("body_bn") or e.get("body_en") or None,
        "url": url,
        # The week's one event a free reader sees in full (THE Premium line,
        # step 3: the rest are counted by kind; screen-only lock).
        "free": bool(e.get("free")),
        # A watch rule: which one, and whether it was past the reader's cap
        # (then the page says only that it fired).
        "rule": e.get("rule") if kind == "rule" else None,
        "paused": bool(e.get("paused")),
        # Which sell alert: worse | price | size.
        "sell_kind": e.get("sell_kind") if kind == "sell" else None,
    }


def _price(v: Any) -> str:
    try:
        f = float(v)
    except (TypeError, ValueError):
        return ""
    return f"৳{f:,.0f}" if f >= 100 else f"৳{f:,.1f}"


def alert_row(a: dict) -> Optional[dict]:
    """A price alert that hit (`price_alert_service._normalize` shape)."""
    at = a.get("triggered_at")
    code = (a.get("trading_code") or "").upper()
    if not at or not code:
        return None
    target, hit = _price(a.get("target_price")), _price(a.get("triggered_price"))
    up = a.get("direction") != "below"
    return {
        "id": f"alert-{a.get('id')}",
        "kind": "alert",
        "code": code,
        "level": "watch",
        "at": _iso(at),
        "title_en": f"{code} reached your price of {target}",
        "title_bn": f"{code} আপনার ঠিক করা দাম {target} {'ছুঁয়েছে' if up else 'নেমে ছুঁয়েছে'}",
        "body_en": f"It closed at {hit}." if hit else None,
        "body_bn": f"দিন শেষে দাম ছিল {hit}।" if hit else None,
        "url": f"/stock/{code}",
    }


def brief_row(doc: dict) -> Optional[dict]:
    """One stored morning brief: "Before the bell" + its items."""
    items = [i for i in (doc.get("items") or []) if i.get("title_en")]
    if not items:
        return None
    n = len(items)
    return {
        "id": f"brief-{doc.get('day')}",
        "kind": "brief",
        "code": None,
        "level": "neutral",
        "at": _iso(doc.get("created_at")),
        "title_en": "Before the bell: " + (items[0]["title_en"] if n == 1 else f"{n} things on your shares today"),
        "title_bn": "বাজার খোলার আগে: " + ((items[0].get("title_bn") or items[0]["title_en"]) if n == 1
                                           else f"আজ আপনার শেয়ারে {n}টি বিষয়"),
        "body_en": None,
        "body_bn": None,
        "url": items[0].get("url") or "/",
        "items": [{"title_en": i["title_en"], "title_bn": i.get("title_bn") or i["title_en"],
                   "url": i.get("url") or "/", "level": i.get("level") or "neutral"} for i in items] if n > 1 else [],
    }


def letter_row(doc: dict) -> Optional[dict]:
    """One Friday letter: the first line of the reader's own part as the
    preview, the parts to read in place."""
    parts = doc.get("parts") or []
    if not parts:
        return None
    shares = next((p for p in parts if p.get("key") == "shares"), None)
    first = (shares or {}).get("lines") or []
    week = doc.get("week")
    return {
        "id": f"letter-{week}",
        "kind": "letter",
        "code": None,
        "level": "neutral",
        "at": _iso(doc.get("created_at")),
        "week": week,
        "title_en": "Your weekly letter",
        "title_bn": "আপনার সাপ্তাহিক চিঠি",
        "body_en": first[0].get("en") if first else None,
        "body_bn": (first[0].get("bn") or first[0].get("en")) if first else None,
        "url": f"/notifications#letter-{week}",
        "parts": parts,
    }


def screen_row(entry: dict) -> Optional[dict]:
    """One saved screen's change at one daily check (`users.screen_log`)."""
    joined = [j for j in entry.get("joined") or [] if j.get("code")]
    left = [x for x in entry.get("left") or [] if x.get("code")]
    if not (joined or left) or not entry.get("id"):
        return None
    name = entry.get("name") or "your screen"
    n = len(joined)
    if n:
        title_en = f"{n} new {'share' if n == 1 else 'shares'} on your screen “{name}”"
        title_bn = f"আপনার “{name}” স্ক্রিনে নতুন {n}টি শেয়ার"
    else:
        m = len(left)
        title_en = f"{m} {'share' if m == 1 else 'shares'} left your screen “{name}”"
        title_bn = f"আপনার “{name}” স্ক্রিন থেকে {m}টি শেয়ার বাদ পড়েছে"
    url = f"/lists?tab=saved&list={entry['id']}"
    items = []
    for x, level in [(j, "good") for j in joined] + [(x, "watch") for x in left]:
        en = x.get("en") or x["code"]
        items.append({"title_en": en, "title_bn": x.get("bn") or en, "url": f"/stock/{x['code']}", "level": level})
    return {
        "id": f"screen-{entry['id']}-{entry.get('day')}",
        "kind": "screen",
        "code": None,
        "level": "good" if n else "watch",
        "at": _iso(entry.get("at")),
        "title_en": title_en,
        "title_bn": title_bn,
        "body_en": None,
        "body_bn": None,
        "url": url,
        "items": items,
    }


def build_feed(events: list[dict], alerts: list[dict], briefs: list[dict],
               letters: list[dict], seen_at: Optional[str], screens: Optional[list[dict]] = None) -> dict:
    """{items (newest first, ≤ MAX_ROWS, each with `new`), unread}. Pure."""
    rows: list[dict] = []
    for fn, docs in ((event_row, events), (alert_row, alerts), (brief_row, briefs), (letter_row, letters),
                     (screen_row, screens or [])):
        for d in docs:
            r = fn(d)
            if r and r.get("at"):
                rows.append(r)
    rows.sort(key=lambda r: _ts(r["at"]), reverse=True)
    rows = rows[:MAX_ROWS]
    seen = _ts(seen_at)
    for r in rows:
        r["new"] = _ts(r["at"]) > seen
    return {"items": rows, "unread": sum(1 for r in rows if r["new"])}
