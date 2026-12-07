"""
"Why did the price move?" on the stock page (2026-12-07, the stock page in
plain words, https://claude.ai/artifact/3DsWF7nvRPXSge7H34vRDL).

``build_moves(prices, dsex, news)`` → the report's ``moves`` field: the share
against the whole market (DSEX) today, over a week, a month and a year, each
with one plain sentence on why: the company's news in that time, or none.

Pure. ``prices``: the share's price rows (date, ltp), already put on today's
footing for bonus shares and dividends. ``dsex``: DSE's index by day.
``news``: the share's DSE posts (title, post_date). JSON shape:
``frontend/lib/stock-report.ts`` ``PriceMoves``.
"""
from __future__ import annotations

import re
from datetime import date, timedelta
from typing import Optional

from backend.services.stock_report import bi, _f

# Trading days back for each period; the year is by date.
PERIODS = (("d", 1), ("w", 5), ("m", 21), ("y", None))
# The share moved "with the market" when within this many points of it.
SAME_AS_MARKET = 3.0
# Today: a move under this is "a normal day".
QUIET_DAY = 1.0

_MON_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
_MON_BN = ["জানুয়ারি", "ফেব্রুয়ারি", "মার্চ", "এপ্রিল", "মে", "জুন", "জুলাই", "আগস্ট",
           "সেপ্টেম্বর", "অক্টোবর", "নভেম্বর", "ডিসেম্বর"]

_DIVIDEND = re.compile(r"dividend declaration|recommended .*dividend|declared .*dividend", re.I)
_RESULTS = re.compile(r"\bq[1-3]\b|financials|half[- ]yearly|un-?audited|quarter", re.I)
_SKIP = re.compile(r"\bnav\b|net asset value", re.I)


def _iso(v) -> Optional[str]:
    if v is None:
        return None
    s = v.isoformat() if hasattr(v, "isoformat") else str(v)
    return s[:10] if len(s) >= 10 else None


def _day(iso: str) -> tuple[str, str]:
    d = date.fromisoformat(iso)
    return f"{d.day} {_MON_EN[d.month - 1]}", f"{d.day} {_MON_BN[d.month - 1]}"


def _kind(title: str) -> Optional[str]:
    if _SKIP.search(title or ""):
        return None
    if _DIVIDEND.search(title or ""):
        return "dividend"
    if _RESULTS.search(title or ""):
        return "results"
    return "news"


_KIND_WORDS = {
    "dividend": ("its dividend news", "ডিভিডেন্ডের খবরের"),
    "results": ("its results", "আর্থিক ফলের"),
    "news": ("company news", "কোম্পানির খবরের"),
}


def _value_on(series: list[tuple[str, float]], day: str) -> Optional[float]:
    """The last value on or before ``day`` (series oldest first)."""
    out = None
    for d, v in series:
        if d > day:
            break
        out = v
    return out


def _pct(now: Optional[float], then: Optional[float]) -> Optional[float]:
    if now is None or not then:
        return None
    return round((now - then) / then * 100.0, 1)


def _line(key: str, share: float, market: Optional[float], news: Optional[tuple[str, str]]) -> dict:
    """One plain sentence on why the price moved."""
    if key == "d" and abs(share) < QUIET_DAY and (market is None or abs(share - market) < SAME_AS_MARKET):
        return bi("A normal day for this share.", "শেয়ারটির জন্য দিনটি ছিল স্বাভাবিক।")
    if abs(share) < 0.5 and (market is None or abs(market) < SAME_AS_MARKET):
        return bi("The price hardly moved.", "দাম প্রায় একই আছে।")
    if market is None:
        up = share >= 0
        base = bi("It went up." if up else "It went down.", "দাম বেড়েছে।" if up else "দাম কমেছে।")
        if key == "y":
            base = bi("Over the year the price went up." if up else "Over the year the price went down.",
                      "এক বছরে দাম বেড়েছে।" if up else "এক বছরে দাম কমেছে।")
        if news:
            kind, d = news
            e, b = _KIND_WORDS[kind]
            de, db_ = _day(d)
            return bi(f"{base['en'][:-1]} after {e} on {de}.", f"{db_}-এর {b} পর {base['bn']}")
        return base
    diff = share - market
    tail_en = tail_bn = ""
    if news:
        kind, d = news
        e, b = _KIND_WORDS[kind]
        de, db_ = _day(d)
        tail_en, tail_bn = f", after {e} on {de}", f" {db_}-এর {b} পর"
    if abs(diff) < SAME_AS_MARKET:
        return bi("It moved about like the whole market.", "দাম ওঠানামা করেছে পুরো বাজারের মতোই।")
    if diff > 0:
        if share >= 0 and market >= 0:
            core_en, core_bn = "It went up more than the market", "বাজারের চেয়ে বেশি বেড়েছে"
        elif share >= 0:
            core_en, core_bn = "The market went down, but this share went up", "বাজার কমেছে, কিন্তু এই শেয়ার বেড়েছে"
        else:
            core_en, core_bn = "It went down less than the market", "বাজারের তুলনায় কম কমেছে"
    else:
        if share < 0 and market < 0:
            core_en, core_bn = "It went down more than the market", "বাজারের চেয়ে বেশি কমেছে"
        elif share < 0:
            core_en, core_bn = "The market went up, but this share went down", "বাজার বেড়েছে, কিন্তু এই শেয়ার কমেছে"
        else:
            core_en, core_bn = "It went up less than the market", "বাজারের তুলনায় কম বেড়েছে"
    if news:
        return bi(f"{core_en}{tail_en}.", f"{tail_bn.strip()} {core_bn}।")
    if abs(diff) >= SAME_AS_MARKET * 3:
        return bi(f"{core_en}, with no company news.", f"কোম্পানির কোনো খবর ছাড়াই {core_bn}।")
    return bi(f"{core_en}.", f"{core_bn}।")


def build_moves(prices: list[dict], dsex: list[dict], news: list[dict]) -> Optional[dict]:
    rows = sorted(((_iso(r.get("date")), _f(r.get("ltp"))) for r in prices or []), key=lambda t: t[0] or "")
    rows = [(d, v) for d, v in rows if d and v and v > 0]
    if len(rows) < 2:
        return None
    idx = sorted(((_iso(r.get("date")), _f(r.get("dsex"))) for r in dsex or []), key=lambda t: t[0] or "")
    idx = [(d, v) for d, v in idx if d and v and v > 0]
    last_day, last = rows[-1]
    posts = []
    for n in news or []:
        d, k = _iso(n.get("post_date")), _kind(n.get("title") or "")
        if d and k:
            posts.append((d, k))
    posts.sort(reverse=True)
    out = []
    for key, back in PERIODS:
        if back is None:
            cut = (date.fromisoformat(last_day) - timedelta(days=365)).isoformat()
            older = [r for r in rows if r[0] <= cut]
            if not older:
                continue
            base_day, base = older[-1]
        else:
            if len(rows) <= back:
                continue
            base_day, base = rows[-1 - back]
        share = _pct(last, base)
        market = _pct(_value_on(idx, last_day), _value_on(idx, base_day)) if idx else None
        # The newest company news inside the period; a dividend or results
        # post wins over other news in the same window.
        # The year is too long to pin on one notice: news only names the
        # cause for a day, a week or a month.
        inside = [p for p in posts if base_day < p[0] <= last_day] if key != "y" else []
        pick = next((p for p in inside if p[1] in ("dividend", "results")), None) or (inside[0] if inside else None)
        news_ = (pick[1], pick[0]) if pick else None
        if share is None:
            continue
        out.append({"key": key, "from": base_day, "share": share, "market": market,
                    "line": _line(key, share, market, news_)})
    if not out:
        return None
    return {"as_of": last_day, "periods": out}
