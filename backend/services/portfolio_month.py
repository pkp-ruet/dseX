"""Your month, on one page (2026-12-28). Pure rules; loaders in
`portfolio_pages_service.py`.

One reader's portfolio over one finished calendar month, from their own log and
the official closes. A share's move is money in minus money out:

    (shares at the end × last close) − (shares at the start × the close before)
    − bought in the month + sold in the month

Raw closes, so a bonus issue nets out by itself (more shares, a lower price).
Cash dividends are listed on their own, never inside a share's move.
"""
from __future__ import annotations

import re
from datetime import date, timedelta
from typing import Optional

MONTH_RE = re.compile(r"^\d{4}-(0[1-9]|1[0-2])$")
MAX_MONTHS = 24
# A logged price this far outside the month's own closes is an older purchase
# being entered now: it counts from the close on the day it was entered, or a
# year of profit would land in one month.
PRICE_SLACK = 0.10


def month_bounds(month: str) -> tuple[str, str]:
    """(first day, last day) of "YYYY-MM"."""
    y, m = int(month[:4]), int(month[5:7])
    first = date(y, m, 1)
    nxt = date(y + 1, 1, 1) if m == 12 else date(y, m + 1, 1)
    return first.isoformat(), (nxt - timedelta(days=1)).isoformat()


def prev_month(day: date) -> str:
    return (day.replace(day=1) - timedelta(days=1)).isoformat()[:7]


def _iso(v) -> str:
    return str(v or "")[:10]


def _num(v) -> float:
    try:
        f = float(v)
    except (TypeError, ValueError):
        return 0.0
    return f if f == f and abs(f) != float("inf") else 0.0


def _code(e: dict) -> str:
    return str(e.get("code") or "").upper()


def _bonus(e: dict) -> bool:
    return e.get("kind") == "bonus" and e.get("status") == "applied" and _num(e.get("shares_added")) > 0


def _paid(e: dict) -> bool:
    return e.get("kind") == "dividend" and e.get("status") == "applied" and _num(e.get("amount")) > 0


def _when(e: dict) -> str:
    """The day a row changed the holding: a bonus from its record date."""
    return _iso(e.get("record_date") if e.get("kind") in ("bonus", "dividend") else e.get("date"))


def finished_months(holdings: list[dict], log: list[dict], today: date) -> list[str]:
    """Every finished month this portfolio existed in, newest first."""
    starts = [_iso(h.get("added_at")) for h in holdings or []]
    starts += [_iso(e.get("date")) for e in log or [] if e.get("kind") in ("buy", "sell")]
    starts = [s for s in starts if len(s) == 10 and MONTH_RE.match(s[:7])]
    if not starts:
        return []
    first, key, out = min(starts)[:7], prev_month(today), []
    while key >= first and len(out) < MAX_MONTHS:
        out.append(key)
        key = prev_month(date(int(key[:4]), int(key[5:7]), 1))
    return out


def codes_of(holdings: list[dict], log: list[dict]) -> list[str]:
    """Every share held now, or traded at any time (it may have been held then)."""
    out = {str(h.get("trading_code") or "").upper() for h in holdings or []}
    out |= {_code(e) for e in log or [] if e.get("kind") in ("buy", "sell")}
    return sorted(c for c in out if c)


def _position(code: str, holding: Optional[dict], log: list[dict], first: str, last: str) -> dict:
    """{start, end, buys[(day, qty, price)], sells[(qty, price)]} for one share,
    walked back from what is held today."""
    qty = int(_num((holding or {}).get("qty")))
    rows = [e for e in log if _code(e) == code and (e.get("kind") in ("buy", "sell") or _bonus(e))]

    def held_after(day: str) -> int:
        n = qty
        for e in rows:
            if _when(e) <= day:
                continue
            if e["kind"] == "buy":
                n -= int(_num(e.get("qty")))
            elif e["kind"] == "sell":
                n += int(_num(e.get("qty")))
            else:
                n -= int(_num(e.get("shares_added")))
        return max(0, n)

    before = (date.fromisoformat(first) - timedelta(days=1)).isoformat()
    start, end = held_after(before), held_after(last)
    buys = [(_when(e), int(_num(e.get("qty"))), _num(e.get("price")))
            for e in rows if e["kind"] == "buy" and first <= _when(e) <= last]
    sells = [(int(_num(e.get("qty"))), _num(e.get("price")))
             for e in rows if e["kind"] == "sell" and first <= _when(e) <= last]

    # Shares no logged buy explains were entered on `added_at` (accounts from
    # before the log): not held before that day.
    added = _iso((holding or {}).get("added_at"))
    if added and start > 0 and added >= first:
        if added > last:
            return {"start": 0, "end": 0, "buys": [], "sells": []}
        buys.append((added, start, _num((holding or {}).get("buy_price"))))
        start = 0
    return {"start": start, "end": end, "buys": buys, "sells": sells}


def _share_move(pos: dict, closes: list[tuple[str, float]], first: str, last: str) -> Optional[tuple[float, float]]:
    """(move, worth at the end), or None when the share had no price to read."""
    inside = [(d, c) for d, c in closes if first <= d <= last]
    before = [c for d, c in closes if d < first]
    if not inside and not before:
        return None
    end_close = inside[-1][1] if inside else before[-1]
    start_close = before[-1] if before else inside[0][1]
    span = [c for _d, c in inside] + [start_close]
    lo, hi = min(span) * (1 - PRICE_SLACK), max(span) * (1 + PRICE_SLACK)
    move = pos["end"] * end_close - pos["start"] * start_close
    for day, n, price in pos["buys"]:
        if not lo <= price <= hi:
            price = next((c for d, c in inside if d >= day), end_close)
        move -= n * price
    for n, price in pos["sells"]:
        move += n * price
    return round(move, 2), round(pos["end"] * end_close, 2)


def build_month(month: str, holdings: list[dict], log: list[dict],
                closes: dict[str, list[tuple[str, float]]], names: dict[str, str],
                snapshot: Optional[dict] = None, check: Optional[dict] = None) -> dict:
    """The page for one finished month. `closes` = {code: [(ISO day, close)]}
    sorted, from about two weeks before the month to its end."""
    first, last = month_bounds(month)
    log = [e for e in log or [] if isinstance(e, dict)]
    held = {str(h.get("trading_code") or "").upper(): h for h in holdings or []}
    shares, worth, unpriced = [], 0.0, []
    for code in codes_of(holdings, log):
        pos = _position(code, held.get(code), log, first, last)
        if not (pos["start"] or pos["end"] or pos["buys"] or pos["sells"]):
            continue
        got = _share_move(pos, closes.get(code) or [], first, last)
        if got is None:
            unpriced.append(code)
            continue
        move, value = got
        worth += value
        shares.append({"code": code, "name": names.get(code) or code, "move": move, "value": value})
    shares.sort(key=lambda s: (-abs(s["move"]), s["code"]))

    events = []
    for e in log:
        day = _when(e)
        if not first <= day <= last:
            continue
        base = {"kind": e.get("kind"), "code": _code(e), "name": names.get(_code(e)) or _code(e), "date": day}
        if e.get("kind") in ("buy", "sell"):
            n, price = int(_num(e.get("qty"))), _num(e.get("price"))
            events.append({**base, "qty": n, "amount": round(n * price, 2)})
        elif _paid(e):
            events.append({**base, "qty": int(_num(e.get("qty"))), "amount": round(_num(e.get("amount")), 2)})
        elif _bonus(e):
            events.append({**base, "qty": int(_num(e.get("shares_added"))), "amount": None})
    events.sort(key=lambda e: (e["date"], e["code"]))

    snap = _num((snapshot or {}).get("value"))
    traded = [d for rows in closes.values() for d, _c in rows if first <= d <= last]
    return {
        "month": month,
        "as_of": max(traded) if traded else last,
        "value": round(snap or worth, 2) if (snap or worth) else None,
        "change": round(sum(s["move"] for s in shares), 2) if shares else None,
        "dividends": round(sum(e["amount"] for e in events if e["kind"] == "dividend"), 2),
        "shares": shares,
        "unpriced": unpriced,
        "events": events,
        "check": {"fine": check["fine"], "total": check["total"]} if check else None,
    }
