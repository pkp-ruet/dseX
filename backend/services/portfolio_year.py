"""The dividend year (2026-12-28): when cash is likely to reach a portfolio over
the next 12 months, and from which share. Pure rules; loaders in
`portfolio_pages_service.py`.

Every figure is a declared dividend, never a forecast of our own: a dividend
the company has already announced for a record date ahead, else what it paid at
the same time last year. A share whose dividend is at risk keeps last year's
amount and carries ``cut: True`` — the page says "may be cut" beside it.

The month is the record date's: the cash itself usually arrives some weeks
later, and the page says so.
"""
from __future__ import annotations

import math
from datetime import date, datetime, timedelta
from typing import Any, Iterable, Optional

MONTHS = 12
# A dividend due this many days ago and not declared yet still counts, in the
# current month (boards slip); later than that it is no longer expected.
LATE_DAYS = 60
# Two period ends this far apart are the same dividend one year on.
YEAR_ON = (330, 400)


def _d(v: Any) -> Optional[date]:
    if isinstance(v, datetime):
        return v.date()
    if isinstance(v, date):
        return v
    try:
        return date.fromisoformat(str(v)[:10])
    except ValueError:
        return None


def _pct(row: dict) -> float:
    """What was paid on that record date (a final "including interim" is stored
    as the remainder), so never the year's total."""
    for k in ("cash_pct", "dividend_pct"):
        try:
            v = float(row.get(k))
        except (TypeError, ValueError):
            continue
        return v if math.isfinite(v) and v > 0 else 0.0
    return 0.0


def _interim(row: dict) -> bool:
    return str(row.get("dividend_type") or "").strip().lower().startswith("interim")


def one_year_on(d: date) -> date:
    try:
        return d.replace(year=d.year + 1)
    except ValueError:  # 29 Feb
        return d + timedelta(days=365)


def month_keys(today: date) -> list[str]:
    y, m = today.year, today.month
    out = []
    for _ in range(MONTHS):
        out.append(f"{y:04d}-{m:02d}")
        y, m = (y + 1, 1) if m == 12 else (y, m + 1)
    return out


def _follows(newer: dict, older: dict) -> bool:
    """True when `newer` is `older`'s dividend one year on."""
    if newer is older or _interim(newer) != _interim(older):
        return False
    a, b = _d(newer.get("period_end")), _d(older.get("period_end"))
    if a is not None and b is not None:
        return YEAR_ON[0] <= (a - b).days <= YEAR_ON[1]
    a, b = _d(newer.get("record_date")), _d(older.get("record_date"))
    return a is not None and b is not None and YEAR_ON[0] - 60 <= (a - b).days <= YEAR_ON[1] + 60


def share_dividends(decls: Iterable[dict], face_value: float, today: date) -> list[dict]:
    """[{date, cash_ps, announced}] for one company over the next 12 months."""
    rows = [r for r in decls or [] if isinstance(r, dict)]
    last_key = month_keys(today)[-1]
    found: dict[date, dict] = {}

    def add(day: date, pct: float, announced: bool) -> None:
        if pct <= 0 or day.isoformat()[:7] > last_key:
            return
        cash = round(pct / 100.0 * face_value, 4)
        have = found.get(day)
        # Two ledger rows on one record date never pay twice.
        if have is None or cash > have["cash_ps"]:
            found[day] = {"date": day, "cash_ps": cash, "announced": announced}

    for r in rows:
        rec = _d(r.get("record_date"))
        if rec is not None and rec >= today:
            add(rec, _pct(r), True)

    for r in rows:
        rec = _d(r.get("record_date"))
        if rec is None or rec >= today or _pct(r) <= 0:
            continue
        due = one_year_on(rec)
        if due < today - timedelta(days=LATE_DAYS):
            continue
        newer = next((n for n in rows if _follows(n, r)), None)
        if newer is None:
            add(max(due, today), _pct(r), False)
        elif _d(newer.get("record_date")) is None:
            # Declared, the record date not posted yet: its own amount, last year's date.
            add(max(due, today), _pct(newer), True)
        # Else this year's is already declared: counted above, or already paid.
    return sorted(found.values(), key=lambda x: x["date"])


def dividend_year(holdings: list[dict], decls_by_code: dict[str, list[dict]],
                  faces: dict[str, float], names: dict[str, str],
                  at_risk: set[str], today: date) -> dict:
    """{today, months[{month, amount, items}], total, paying, silent, cut}."""
    qty: dict[str, int] = {}
    for h in holdings or []:
        code = str(h.get("trading_code") or "").upper()
        n = int(h.get("qty") or 0)
        if code and n > 0:
            qty[code] = qty.get(code, 0) + n

    months: dict[str, list[dict]] = {k: [] for k in month_keys(today)}
    silent = []
    for code, n in sorted(qty.items()):
        got = share_dividends(decls_by_code.get(code) or [], faces.get(code) or 10.0, today)
        if not got:
            silent.append(code)
        for x in got:
            key = x["date"].isoformat()[:7]
            if key not in months:
                continue
            months[key].append({
                "code": code, "name": names.get(code) or code, "date": x["date"].isoformat(),
                "cash_ps": x["cash_ps"], "qty": n, "amount": round(n * x["cash_ps"], 2),
                "announced": x["announced"],
                # Declared cash is owed; only an undeclared one can still be cut.
                "cut": code in at_risk and not x["announced"],
            })
    out = []
    for key, items in months.items():
        items.sort(key=lambda i: (-i["amount"], i["code"]))
        out.append({"month": key, "amount": round(sum(i["amount"] for i in items), 2), "items": items})
    every = [i for m in out for i in m["items"]]
    return {
        "today": today.isoformat(),
        "months": out,
        "total": round(sum(i["amount"] for i in every), 2),
        "paying": len({i["code"] for i in every}),
        "silent": silent,
        "cut": sorted({i["code"] for i in every if i["cut"]}),
    }
