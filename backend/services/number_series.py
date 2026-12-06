"""
The series the stock page's Numbers charts need beyond the yearly tables
(2026-12-07, user: "concept of number section should be like this not texts"
on a screenshot of tiles and bar charts, then "Yes, build it").

Pure: no DB. The company route feeds it what it already loads.

* ``quarter_series`` — profit for each share quarter by quarter, from DSE's
  quarterly posts (each post gives this year's figure and last year's for the
  same quarter, so a year of posts gives two years of quarters) and the
  yearly notice (Q4 = the year less its first nine months).
* ``owner_series`` — who owns the company, one point a monthly report.
"""
from __future__ import annotations

from datetime import date, datetime
from typing import Optional

MAX_FISCAL_YEARS = 3
MAX_OWNER_POINTS = 24
OWNER_KEYS = ("sponsor_director_pct", "govt_pct", "institute_pct", "foreign_pct", "public_pct")


def _d(v) -> Optional[date]:
    if isinstance(v, datetime):
        return v.date()
    if isinstance(v, date):
        return v
    if isinstance(v, str) and len(v) >= 10:
        try:
            return date.fromisoformat(v[:10])
        except ValueError:
            return None
    return None


def _num(v) -> Optional[float]:
    try:
        x = float(v)
    except (TypeError, ValueError):
        return None
    return x if x == x else None


def fiscal_year(period_start) -> Optional[int]:
    """The calendar year a fiscal year ends in, from its first day
    (1 Jul 2025 -> 2026, 1 Jan 2026 -> 2026)."""
    s = _d(period_start)
    if s is None:
        return None
    return s.year if s.month == 1 else s.year + 1


def fy_label(fy: int, start_month: int) -> str:
    """How the fiscal year is said: "2026" for a calendar year, "2025-26"
    for one that starts in another month (July to June)."""
    return str(fy) if start_month == 1 else f"{fy - 1}-{str(fy)[2:]}"


def quarter_series(interims: list[dict], annual: list[dict]) -> list[dict]:
    """[{fy, label, q, eps}] oldest first, the newest ``MAX_FISCAL_YEARS`` fiscal
    years. A quarter read straight from its own year's post beats the "a year
    earlier" figure in the next year's post."""
    got: dict[tuple[int, int], tuple[int, float]] = {}   # (fy, q) -> (rank, eps)
    nine: dict[int, float] = {}                            # fy -> 9-month cumulative
    start_month = 1

    def put(fy: int, q: int, eps, rank: int) -> None:
        v = _num(eps)
        if v is None or not 1 <= q <= 4:
            return
        have = got.get((fy, q))
        if have is None or rank > have[0]:
            got[(fy, q)] = (rank, round(v, 2))

    for it in interims or []:
        fy = fiscal_year(it.get("period_start"))
        q = it.get("quarter")
        if fy is None or not isinstance(q, int):
            continue
        start_month = _d(it.get("period_start")).month
        put(fy, q, it.get("eps_q"), 2)
        put(fy - 1, q, it.get("eps_q_prev"), 1)
        if it.get("months") == 9:
            if _num(it.get("eps_cum")) is not None:
                nine[fy] = float(it["eps_cum"])
            if _num(it.get("eps_cum_prev")) is not None:
                nine.setdefault(fy - 1, float(it["eps_cum_prev"]))

    years: dict[int, float] = {}
    for a in annual or []:
        fy = a.get("fy")
        if isinstance(fy, int) and _num(a.get("eps")) is not None:
            years.setdefault(fy, float(a["eps"]))
            if _num(a.get("eps_prev")) is not None:
                years.setdefault(fy - 1, float(a["eps_prev"]))
    for fy, cum in nine.items():
        if fy in years:
            put(fy, 4, years[fy] - cum, 0)

    fys = sorted({fy for fy, _ in got})[-MAX_FISCAL_YEARS:]
    return [
        {"fy": fy, "label": fy_label(fy, start_month), "q": q, "eps": got[(fy, q)][1]}
        for fy in fys for q in (1, 2, 3, 4) if (fy, q) in got
    ]


def owner_series(holdings: list[dict]) -> list[dict]:
    """One point a shareholding report, oldest first: {date, sponsor, govt,
    institute, foreign, public} in percent. Reports where every group reads 0
    (DSE's missing figure) are left out."""
    out = []
    seen = set()
    for h in holdings or []:
        day = _d(h.get("as_of_date"))
        if day is None or day in seen:
            continue
        vals = {k: _num(h.get(k)) or 0.0 for k in OWNER_KEYS}
        if sum(vals.values()) < 50:
            continue
        seen.add(day)
        out.append({
            "date": day.isoformat(),
            "sponsor": round(vals["sponsor_director_pct"], 2),
            "govt": round(vals["govt_pct"], 2),
            "institute": round(vals["institute_pct"], 2),
            "foreign": round(vals["foreign_pct"], 2),
            "public": round(vals["public_pct"], 2),
        })
    out.sort(key=lambda r: r["date"])
    return out[-MAX_OWNER_POINTS:]


def build(interims: list[dict], annual: list[dict], holdings: list[dict]) -> dict:
    return {"quarters": quarter_series(interims, annual), "owners": owner_series(holdings)}
