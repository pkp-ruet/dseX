"""The free company list (/stocks): every DSE company with public facts only.

2026-12-06, the Premium ranking plan: our grade (rank, score, group word) is
Premium on every list, so the free list carries no score at all — only what
DSE publishes (price, size, years of profit you pay for, cash yield, category)
and at most one warning built from public facts, so a new investor can spot a
junk share without seeing our grade. A warning never says a company is good.

Pure: ``company_directory_service`` feeds it. Tests:
backend/tests/test_company_directory.py.
"""
from __future__ import annotations

import math
from typing import Iterable, Optional

# Worst first; a row shows only the first that applies.
WARN_ORDER = ("z_category", "going_concern", "loss", "no_dividend")

WARN_WORDS = {
    "z_category": ("Z category", "জেড ক্যাটাগরি"),
    "going_concern": ("Auditor doubts it can keep running",
                      "ব্যবসা চালু থাকা নিয়ে নিরীক্ষকের সংশয়"),
    "loss": ("Made a loss in its latest results", "সর্বশেষ আর্থিক ফলে লোকসান"),
    "no_dividend": ("No cash dividend in 3 years", "3 বছর নগদ ডিভিডেন্ড নেই"),
}

# What each warning means, said once on the page.
WARN_LINES = {
    "z_category": ("DSE puts a company in Z when it skips its AGM, pays no dividend or stops running normally.",
                   "এজিএম না করলে, ডিভিডেন্ড না দিলে বা ব্যবসা স্বাভাবিকভাবে না চললে ডিএসই কোম্পানিকে জেড ক্যাটাগরিতে নামিয়ে দেয়।"),
    "going_concern": ("Its auditor wrote that the business may not be able to keep running.",
                      "ব্যবসা চালু রাখা সম্ভব কি না, তা নিয়ে নিরীক্ষক সংশয় প্রকাশ করেছেন।"),
    "loss": ("Its latest results, a quarter or a full year, show a loss.",
             "সর্বশেষ আর্থিক ফলে (প্রান্তিক বা পুরো বছর) কোম্পানি লোকসান করেছে।"),
    "no_dividend": ("It paid no cash dividend in any of its last 3 years of accounts.",
                    "শেষ 3 বছরের হিসাবে একবারও নগদ ডিভিডেন্ড দেয়নি।"),
}

NO_DIVIDEND_YEARS = 3


def _num(v) -> Optional[float]:
    try:
        f = float(v)
    except (TypeError, ValueError):
        return None
    return None if math.isnan(f) or math.isinf(f) else f


def _year(v) -> Optional[int]:
    f = _num(v)
    return int(f) if f is not None else None


def no_cash_dividend(years: Optional[dict], last_year: Optional[int],
                     n: int = NO_DIVIDEND_YEARS) -> bool:
    """True only when each of the last ``n`` years of accounts is on record and
    paid no cash. A year missing from the record is not evidence: no warning."""
    if not years:
        return False
    recorded = sorted(int(y) for y in years)
    # The latest accounts, but no later than the record goes: a year whose
    # dividend isn't in DSE's table yet (results day) reads as the year before.
    end = min(last_year, recorded[-1]) if last_year is not None else recorded[-1]
    want = range(end - n + 1, end + 1)
    for y in want:
        row = years.get(y) if y in years else years.get(str(y))
        if row is None:
            return False
        if (_num(row.get("cash_pct")) or 0) > 0:
            return False
    return True


def warning(category: Optional[str], problems: Iterable[str] = (),
            no_dividend: bool = False) -> Optional[str]:
    """The one warning a row shows, worst first; None when nothing applies."""
    found = set(problems or ())
    if (category or "").strip().upper() == "Z":
        found.add("z_category")
    if no_dividend:
        found.add("no_dividend")
    for k in WARN_ORDER:
        if k in found:
            return k
    return None


def _round(v: Optional[float], nd: int) -> Optional[float]:
    return None if v is None else round(v, nd)


def directory_row(row: dict, comp: dict, price: Optional[dict],
                  div_years: Optional[dict]) -> Optional[dict]:
    """One company's public facts + warning. ``row`` is the scoring frame's row
    (read only for public facts: never the score, group or checks)."""
    code = row.get("trading_code")
    if not code:
        return None
    price = price or {}
    ltp = _num(price.get("ltp"))
    if ltp is None:
        ltp = _num(row.get("ltp"))
    row_ltp = _num(row.get("ltp"))
    mcap_mn = _num(row.get("mcap_mn"))
    if mcap_mn is not None and ltp and row_ltp:
        mcap_mn = mcap_mn * ltp / row_ltp
    eps = _num(row.get("eps"))
    pe = ltp / eps if (ltp and eps and eps > 0) else None
    problems = row.get("grade_problems") or []
    if not isinstance(problems, (list, tuple)):
        problems = []
    cat = comp.get("market_category") or row.get("market_category")
    warn = warning(cat, [p for p in problems if p in ("going_concern", "loss")],
                   no_cash_dividend(div_years, _year(row.get("last_reported_year"))))
    return {
        "code": code,
        "name": comp.get("company_name") or code,
        "sector": row.get("sector") or comp.get("sector"),
        "cat": cat,
        "ltp": _round(ltp, 2),
        "chg": _round(_num(price.get("change_pct")), 2),
        "mcap": _round(mcap_mn / 10 if mcap_mn is not None else None, 1),   # ৳ million -> crore
        "pe": _round(pe, 1),
        "yld": _round(_num(row.get("div_yield_pct")), 2),
        "warn": warn,
    }


def build(rows: Iterable[dict], companies: dict, prices: dict,
          div_years: dict, as_of: Optional[str]) -> dict:
    """The whole list, biggest companies first (the page's default order)."""
    items = []
    for r in rows:
        comp = companies.get(r.get("trading_code")) or {}
        if not comp:
            continue
        item = directory_row(r, comp, prices.get(r.get("trading_code")),
                             (div_years or {}).get(r.get("trading_code")))
        if item:
            items.append(item)
    items.sort(key=lambda i: (-(i["mcap"] or -1), i["code"]))
    counts = {k: 0 for k in WARN_ORDER}
    for i in items:
        if i["warn"]:
            counts[i["warn"]] += 1
    return {
        "as_of": as_of,
        "count": len(items),
        "warn_counts": counts,
        "warnings": [{"key": k, "en": WARN_WORDS[k][0], "bn": WARN_WORDS[k][1],
                      "line_en": WARN_LINES[k][0], "line_bn": WARN_LINES[k][1]} for k in WARN_ORDER],
        "items": items,
    }
