"""
DSEF 5-pillar scoring algorithm.
Uses module-level TTL caches for query memoization.
"""
import logging
import math
import threading
import time
from datetime import datetime, timezone
import numpy as np
import pandas as pd
from pymongo import ASCENDING, ReplaceOne
from typing import Optional

from backend.services.db_service import (
    get_db, load_latest_prices, load_all_company_codes,
)
from backend.services.interim_service import load_interims, interim_facts
from backend.services import grade_rules
from backend.services.tiers import tier_key
from utils.sector import normalize_sector
from utils.dividend_years import group_by_code, ledger_years, own_rows, year_end_month

logger = logging.getLogger(__name__)



# ---------------------------------------------------------------------------
# Scoring helper — absolute 1–10 scale with linear interpolation
# ---------------------------------------------------------------------------

def _is_nanish(value) -> bool:
    if value is None:
        return True
    if isinstance(value, float) and math.isnan(value):
        return True
    return False


def _score(value, anchors) -> float:
    """Linear interpolation between anchors. Returns 0.0 (not None) for missing data —
    NaN returns previously crashed downstream when multiplied by a weight."""
    if _is_nanish(value):
        return 0.0
    value = float(value)
    if value <= anchors[0][0]:
        return float(anchors[0][1])
    if value >= anchors[-1][0]:
        return float(anchors[-1][1])
    for i in range(len(anchors) - 1):
        v0, s0 = anchors[i]
        v1, s1 = anchors[i + 1]
        if v0 <= value <= v1:
            t = (value - v0) / (v1 - v0)
            return s0 + t * (s1 - s0)
    return float(anchors[-1][1])


def _median(vals: list[float]) -> float:
    """True median (averaging the two middle values for even-length input)."""
    return float(np.median(vals))


# ---------------------------------------------------------------------------
# Missing-data policy — per-pillar weight renormalization with a floor
# ---------------------------------------------------------------------------
#
# A sub-metric is None only when its INPUT DATA is absent (never scraped /
# disclosed). Present-but-bad data still scores 0.0 — negative equity, burning
# cash and a lost sector rank are signals, not gaps. The missing metric's
# weight is redistributed across the present ones, but only down to a floor:
# the weighted sum is divided by max(present_weight, 0.60), so a pillar backed
# by less than 60% of its designed weight keeps a proportional penalty (the
# renormalization boost is capped at 1/0.60 ≈ 1.67x). Without this, sparse-
# disclosure sectors (insurance, NBFIs, fresh listings) score as "worst
# possible" on metrics they never report — 0-fill made the largest DSE sector
# (insurance) look debt-distressed with no moat.

_RENORM_FLOOR = 0.60

# DSE market-category multiplier, applied to the final score like the
# staleness multiplier. Z (failed AGM / no dividend / operational distress) is
# the canonical value trap; B is mildly penalized. A multiplier rather than a
# hard gate: Z is ~a third of the universe and a genuinely recovering Z name
# should climb the watch list, not vanish. N (newly listed) is not a distress
# marker — no penalty. Unknown/blank categories get a mild haircut.
_CATEGORY_MULT = {"A": 1.00, "N": 1.00, "B": 0.90, "Z": 0.65}
_CATEGORY_MULT_DEFAULT = 0.95

# Cash-from-profit (p2_cfo) ceiling when this year's interim operating cash flow
# per share is negative — the 3-year history can't vouch for cash the company is
# not generating right now (LHB H1 2026 NOCFPS -2.59, JAMUNAOIL 9M -134.34).
NEG_INTERIM_CFO_CAP = 3.0

# Loan-load ceilings on the Financial Health pillar, from DSE's own company-page
# "total loan" vs "reserve & surplus" and market cap. Amarstock's borrowings line
# often misses short-term loans (ACMELAB: 7.1bn vs DSE's 24.8bn), so a balance
# sheet could read "low debt" while the loans exceeded both the company's
# retained savings and its whole market value. Not applied to banks / NBFIs
# (their "loans" are the business) or insurers.
DEBT_OVER_RESERVE_P2_CAP = 6.9   # never "Strong money health"
DEBT_OVER_MCAP_P2_CAP = 3.9      # "Weak money health"


# A bank / NBFI's own money (equity) above this share of its assets is bad
# data, not a strong lender (Amarstock: equity = assets for 23 NBFIs).
LENDER_CUSHION_MAX_PCT = 40.0

def lender_equity(eq, ta, nav_ps, shares) -> Optional[float]:
    """A bank / NBFI's own money for the capital cushion. Amarstock stores
    "total equity and liabilities" as equity for 23 NBFIs (equity = assets, a
    100% cushion): then DSE's own NAV per share × shares stands in — IDLC
    ৳49.96 × 458m = ৳22.9bn against ৳148.9bn of assets, 15%. None when neither
    gives a believable figure (audit RP2, 2026-11-04)."""
    try:
        eq_f, ta_f = float(eq), float(ta)
    except (TypeError, ValueError):
        return None
    if _is_nanish(eq_f) or _is_nanish(ta_f) or ta_f <= 0:
        return None
    if eq_f / ta_f * 100 <= LENDER_CUSHION_MAX_PCT:
        return eq_f
    try:
        alt = float(nav_ps) * float(shares)
    except (TypeError, ValueError):
        return None
    if _is_nanish(alt) or alt / ta_f * 100 > LENDER_CUSHION_MAX_PCT:
        return None
    return alt


# ---------------------------------------------------------------------------
# Round 3 of the 2026-11-04 audit (user decisions 2026-11-05)
# ---------------------------------------------------------------------------

# The grade is the business only (GR9): profit 0.30, finances 0.20, business
# strength 0.20, dividend record 0.15 — rescaled by 0.85. Price (p4_val) and
# the dividend yield still drive the price light and the Buy rule; they no
# longer move the grade, so a falling price can't lift a company's group.
GRADE_WEIGHTS = {"p1": 0.30, "p2": 0.20, "p3": 0.20, "p5": 0.15}
# What a finances / business-strength part with no figures at all counts as.
EMPTY_PART_SCORE = 5.0
# Below this share of the data, "strong" can't be said: a serious problem
# (thin_data) in grade_rules, so the group is Mixed at best.
THIN_DATA_COMPLETENESS = 0.5

# The group itself (checks, serious problems, settling, the score held in its
# band) is decided by backend/services/grade_rules.py since 2026-11-05.
# A share with no trade for this long isn't graded (merged banks, suspended).
NO_TRADE_DAYS = 60

_EPS_KEYS = ("eps", "eps_basic", "eps_cont_basic", "eps_diluted", "eps_cont_diluted")
_PER_SHARE_KEYS = _EPS_KEYS + ("nav_per_share", "dps", "cash_dividend_pct")


def bonus_adjust_rows(rows: list[dict], total_shares: Optional[float] = None) -> list[dict]:
    """Audited rows restated onto today's share count (GR3). DSE's table isn't
    restated after a bonus issue, so the growth score read bonus shares as
    falling profit (EBL's EPS growth 2.6 against 9.7 restated) and, once the
    bonus went ex, the P/E came out too low (APEXFOOT 19.95, ~28.7 restated).

    1. Bonus shares declared for year k (the row's stock_dividend_pct) enlarge
       the share count from year k+1: every earlier year's per-share figures
       are divided by the bonuses since.
    2. If the company now has more shares than the latest year's profit / EPS
       implies (a bonus or rights issue already credited), everything is put on
       today's count — P/E is then exactly market value / profit.
    P/E history (pe_ratio_basic) and profit in taka are left alone."""
    if not rows:
        return rows
    years = [int(r["year"]) for r in rows if r.get("year") is not None and not _is_nanish(r.get("year"))]
    if not years:
        return rows
    last = max(years)
    bonus = {}
    for r in rows:
        b = r.get("stock_dividend_pct")
        if r.get("year") is not None and not _is_nanish(b) and float(b) > 0:
            bonus[int(r["year"])] = float(b)

    def scaled(r: dict, f: float) -> dict:
        out = dict(r)
        for k in _PER_SHARE_KEYS:
            v = out.get(k)
            if v is not None and not _is_nanish(v):
                out[k] = float(v) / f
        out["share_factor"] = round(float(r.get("share_factor") or 1.0) * f, 6)
        return out

    out = []
    for r in rows:
        y = int(r["year"]) if r.get("year") is not None and not _is_nanish(r.get("year")) else last
        f = 1.0
        for k, b in bonus.items():
            if y <= k < last:
                f *= 1.0 + b / 100.0
        out.append(scaled(r, f) if f > 1.0001 else dict(r))

    ts = _num(total_shares)
    if ts and ts > 0:
        ref = next((r for r in reversed(out)
                    if _num(r.get("profit_mn")) and _num(r.get("eps")) and _num(r.get("eps")) > 0
                    and _num(r.get("profit_mn")) > 0), None)
        if ref:
            implied = _num(ref["profit_mn"]) * 1e6 / _num(ref["eps"])
            ratio = ts / implied if implied > 0 else None
            if ratio and 1.02 < ratio < 2.5:
                out = [scaled(r, ratio) for r in out]
    return out


def grade_caps(db, codes: set[str]) -> dict[str, list[str]]:
    """{code: [reason keys]} for serious warnings that cap the grade at Mixed
    (GR8, user decision 2026-11-05 — clear-cut cases only): going-concern doubt
    (the auditor's PDF, or a DSE post titled so in a year), a factory DSE found
    closed (the stock report's newest red flags), and a qualified audit
    opinion whose PDF shows a serious reason (auditor_opinions). Loans over
    market value are added per row by the caller."""
    from datetime import timedelta as _td
    out: dict[str, list[str]] = {}

    def add(code, key):
        if code in codes and key not in out.setdefault(code, []):
            out[code].append(key)

    now = datetime.now(timezone.utc)
    try:
        for d in db.auditor_opinions.find(
                {"posted": {"$gte": now - _td(days=400)}},
                {"_id": 0, "trading_code": 1, "severity": 1, "going_concern": 1}):
            if d.get("going_concern"):
                add(d["trading_code"], "going_concern")
            elif d.get("severity") == "serious":
                add(d["trading_code"], "audit_serious")
    except Exception as e:  # noqa: BLE001
        logger.warning("auditor opinions unavailable for grade caps: %s", e)
    try:
        cut = (now - _td(days=365)).replace(tzinfo=None)
        for d in db.company_news.find(
                {"title": {"$regex": "going\\s+concern", "$options": "i"}, "post_date": {"$gte": cut}},
                {"_id": 0, "trading_code": 1}):
            add(d["trading_code"], "going_concern")
    except Exception as e:  # noqa: BLE001
        logger.warning("going-concern news unavailable for grade caps: %s", e)
    try:
        top = db.stock_report_snapshots.find_one({}, {"date": 1}, sort=[("date", -1)])
        if top:
            for d in db.stock_report_snapshots.find({"date": top["date"], "red_keys": "factory"},
                                                    {"_id": 0, "trading_code": 1}):
                add(d["trading_code"], "factory")
    except Exception as e:  # noqa: BLE001
        logger.warning("report snapshots unavailable for grade caps: %s", e)
    return out


# Year-ends set while DSE's floor price held prices up (Jul 2022 - Jan 2024):
# a P/E from them flatters "cheap against its own past" (GR5: the market's
# median year-end P/E was 26.8 for FY2023 against 17.2 for FY2025).
_FLOOR_FROM, _FLOOR_TO = (2022, 7), (2024, 1)
# Own history needs this many year-end P/Es (2 made the "median" a plain mean).
MIN_OWN_YEARS = 3
# Absolute ceiling (GR5): whatever its past, a P/E this high isn't cheap.
PE_CEILINGS = ((40.0, 1.0), (25.0, 4.0))


def _in_floor(year: int, ye_month: Optional[int]) -> bool:
    m = ye_month or 6
    return _FLOOR_FROM <= (year, m) <= _FLOOR_TO


# Sector-median valuation needs this many OTHER profitable, non-Z companies in
# the sector; fewer, and the whole market's median stands in (audit GR4).
SECTOR_MIN_PEERS = 5
# DSE groups with no common business — never a peer group.
NO_PEER_SECTORS = {"Miscellaneous"}


def peer_median(pairs: list[tuple[str, float]], exclude_code: str,
                market: list[tuple[str, float]]) -> Optional[float]:
    """Median of the sector's other companies' ratios; with fewer than
    SECTOR_MIN_PEERS of them, the market's (also excluding the company)."""
    vals = [v for c, v in pairs if c != exclude_code]
    if len(vals) >= SECTOR_MIN_PEERS:
        return _median(vals)
    everyone = [v for c, v in market if c != exclude_code]
    return _median(everyone) if everyone else None


# A company's loans (2026-12-11, user: "larger of the two"): DSE's company page
# shows ৳0 or nothing for some companies whose own accounts show borrowings
# (BATASHOE ৳173 crore, HEIDELBCEM ৳119 crore, BATBC ৳67 crore). Every place
# that shows or judges loans reads the score row's ``loan_mn``: the larger of
# DSE's figure and the accounts' borrowings, the accounts only when they are at
# most LOAN_ACCOUNTS_MAX_AGE years older than the reference year. Ordinary
# companies only — lenders' and insurers' loans are read another way.
LOAN_ACCOUNTS_MAX_AGE = 2


def effective_loan_mn(dse_loan_mn, ext_rows: list[dict], reference_year: Optional[int],
                      applies: bool = True) -> tuple[Optional[float], Optional[str]]:
    """(loans in ৳ million, "dse" | "accounts" | None). ``ext_rows`` are the
    company's Amarstock rows (``total_debt`` in taka), any order."""
    dse = None if _is_nanish(dse_loan_mn) else float(dse_loan_mn)
    if not applies:
        return dse, ("dse" if dse is not None else None)
    acct, acct_year = None, None
    for er in ext_rows or []:
        y, d = er.get("year"), er.get("total_debt")
        if _is_nanish(y) or _is_nanish(d) or float(d) < 0:
            continue
        if acct_year is None or int(y) > acct_year:
            acct, acct_year = float(d) / 1e6, int(y)
    if acct is not None and reference_year is not None and acct_year < reference_year - LOAN_ACCOUNTS_MAX_AGE:
        acct = None
    if acct is not None and (dse is None or acct > dse):
        return round(acct, 1), "accounts"
    return dse, ("dse" if dse is not None else None)


def debt_load(loan_mn, reserve_mn, mcap_mn) -> dict:
    """Ratios of DSE's total loan to reserve & surplus and to market cap, plus
    the level they imply: "over_mcap" > "over_reserve" > "ok" (None when the
    loan line is missing)."""
    def num(v):
        return None if _is_nanish(v) else float(v)
    loan, res, mcap = num(loan_mn), num(reserve_mn), num(mcap_mn)
    out = {"loan_to_reserve": None, "loan_to_mcap": None, "debt_level": None}
    if loan is None:
        return out
    if res is not None and res > 0:
        out["loan_to_reserve"] = round(loan / res, 2)
    if mcap is not None and mcap > 0:
        out["loan_to_mcap"] = round(loan / mcap, 2)
    if out["loan_to_mcap"] is not None and out["loan_to_mcap"] > 1.0:
        out["debt_level"] = "over_mcap"
    elif out["loan_to_reserve"] is not None and out["loan_to_reserve"] > 1.0:
        out["debt_level"] = "over_reserve"
    else:
        out["debt_level"] = "ok"
    return out


def _weighted_pillar(metrics: list[tuple[Optional[float], float]]) -> tuple[float, float]:
    """Combine (score, weight) sub-metrics into a 0-10 pillar score.

    `metrics` must exclude not-applicable entries entirely (e.g. cash/assets
    for banks) — N/A neither penalizes nor counts toward coverage. Entries
    whose score is None (inputs missing) have their weight renormalized away,
    subject to the 0.60 floor above.

    Returns (pillar_score, coverage) where coverage in [0, 1] is the fraction
    of the applicable weight backed by present data.
    """
    applicable_w = sum(w for _, w in metrics)
    present = [(s, w) for s, w in metrics if s is not None]
    if not present or applicable_w <= 0:
        return 0.0, 0.0
    wsum = sum(w for _, w in present)
    raw = sum(s * w for s, w in present)
    return raw / max(wsum, _RENORM_FLOOR), wsum / applicable_w


# ---------------------------------------------------------------------------
# Algorithm 2 — DSE Fundamental Stock Scoring (5-pillar)
# ---------------------------------------------------------------------------

# Growth-curve anchors (annualized % change -> 0..10 score), consumed by the
# trajectory engine. Note: 0% growth maps to a low score by design — these reward
# growth, not mere survival (steady profitability is rewarded by the
# consistency/ROE metrics instead). A shrinking series scores BELOW the 0% mark.
_EPS_GROWTH_ANCHORS = [(-5, 0), (0, 2), (3, 4), (7, 6), (10, 8), (15, 10)]
_DPS_GROWTH_ANCHORS = [(-5, 0), (0, 3), (5, 6), (10, 8), (15, 10)]


def _a2_roe_score(roe_pct: float) -> float:
    return _score(roe_pct, [(0, 0), (5, 3), (10, 6), (15, 8), (20, 10)])


def _a2_de_score(de: float) -> float:
    """Industrial debt-to-equity (borrowings / equity). Banks and NBFIs never come
    here — their leverage is scored as a capital cushion by _a2_capital_score."""
    return _score(de, [(0, 10), (0.3, 10), (0.6, 8), (1.0, 6), (1.5, 3), (2.0, 0)])


def _a2_capital_score(equity_to_assets_pct: float) -> float:
    """Capital cushion for banks / NBFIs: equity as a % of total assets.

    The scraper's `total_debt` for a bank is borrowings only (deposits are not
    labelled as debt), so borrowings/equity sits near 1.0 for almost every bank
    and cannot separate a well-capitalised lender from a hollowed-out one. Equity
    over assets can: Basel's leverage floor is 3%, DSE's strong banks run 8-10%,
    and the distressed names sit at or below 2% (or negative)."""
    return _score(equity_to_assets_pct, [(2, 0), (5, 5), (7, 8), (9, 10)])


def _a2_ic_score(ic: float) -> float:
    return _score(ic, [(0, 0), (1.5, 2), (3, 5), (5, 8), (10, 10)])


def _a2_cash_assets_score(pct: float) -> float:
    return _score(pct, [(0, 2), (5, 5), (10, 7), (15, 10)])


# Gross margin level (avg %, over the years we have) -> score, before the trend
# nudge. Pinned near the old step ladder's centres (30%+ steady = 8, 15-30% = 5)
# so the scale didn't move — only the cliff went (2026-11-04, audit GR1): a
# 49.8% margin that slipped 1.3 points fell through every branch to 2.0, the
# same as a 5% trader (BATBC, RECKITTBEN, RENATA, IBNSINA … 69 companies).
_GM_LEVEL_ANCHORS = [(0, 1.0), (10, 2.5), (15, 4.5), (30, 7.5), (50, 9.0)]
# Net margin runs at roughly half the gross figure (the insurer fallback).
_NPM_LEVEL_ANCHORS = [(0, 1.0), (4, 2.5), (8, 4.5), (15, 7.5), (25, 9.0)]


def _margin_score(avg: float, trend: float, anchors, move: float) -> float:
    """Continuous level + a ±1 nudge when the margin moved more than `move`
    percentage points (last two years against the first two)."""
    level = _score(avg, anchors)
    if trend > move:
        level += 1.0
    elif trend < -move:
        level -= 1.0
    return max(0.0, min(10.0, level))


def _a2_gm_score(avg_gm: float, trend: float) -> float:
    return _margin_score(avg_gm, trend, _GM_LEVEL_ANCHORS, 2.0)


def _a2_nim_score(avg_nim: float, trend: float) -> float:
    """Score Net Interest Margin (NII / earning assets, %) for banks and NBFIs.

    Continuous level curve plus a ±1 trend nudge. Calibrated to what the
    scraper actually produces (2026-09: bank median 1.6%, p90 3.1%) rather
    than to textbook 2.5-5% bands, which put half of all banks on a flat 2.0.
    A negative NII (distressed lender) lands on 0.
    """
    level = _score(avg_nim, [(0, 0), (1, 2), (2, 5), (3, 8), (4, 10)])
    if trend > 0.2:
        level += 1.0
    elif trend < -0.2:
        level -= 1.0
    return max(0.0, min(10.0, level))


def _a2_npm_score(avg_npm: float, trend: float) -> float:
    """Score net-profit margin level+trend — the insurer fallback when no
    gross-profit line exists. Thresholds sit at roughly half the gross-margin
    ones because net margin runs well below gross."""
    return _margin_score(avg_npm, trend, _NPM_LEVEL_ANCHORS, 1.0)


# ---------------------------------------------------------------------------
# Lenders' business strength (banks + NBFIs, 2026-11-05)
# ---------------------------------------------------------------------------
# A DSE bank's "net interest income" leaves out its investment income — the
# interest on treasury bills and bonds, booked on a line of its own. Since 2023
# banks have moved money into government securities while paying 10%+ on
# deposits, so net interest income fell for many banks while everything they
# earn rose (CITYBANK 2025: net interest income ৳2.9bn, down from ৳14.9bn;
# gross interest income ৳54.8bn, up 21%; operating profit ৳27.3bn, up 16%).
# Across 31 banks net interest income ran from 3% to 150% of operating profit,
# so it could not size, steady or margin one bank against another (its sales
# steadiness read 0 for CITYBANK, MIDLANDBNK, MERCANBANK, IFIC). The check now
# reads a lender on lines that hold the whole business:
#   * size        — total assets (``_lender_size``);
#   * steadiness  — gross interest income, what borrowers pay it before it pays
#                   depositors: its sales (``_lender_top_line``);
#   * margin      — a bank's operating profit (before bad-loan provisions and
#                   tax) per ৳100 of assets (``_bank_earning_power``); NIM only
#                   where there is no operating-profit line (every NBFI today);
#   * capex       — not applicable: "5-15% of sales" is a factory's reinvestment
#                   test, a bank's spending on branches and IT is not a strength.
# Operating profit per ৳100 of assets on 2026-11-05 data: median ৳1.96 over 31
# banks, the best ৳2.7-2.9, distressed banks under ৳1 or below zero — the same
# scale the NIM curve was set on, so it keeps that curve.
_BANK_EARNING_ANCHORS = [(0, 0), (1, 2), (2, 5), (3, 8), (4, 10)]


def _lender_size(er: dict) -> Optional[float]:
    """A lender's size for the sector rank: its total assets."""
    ta = er.get("total_assets")
    if _is_nanish(ta) or float(ta) <= 0:
        return None
    return float(ta)


def _lender_top_line(rows: list[dict]) -> list[tuple[int, float]]:
    """(year, value) pairs of a lender's sales, year-ascending: gross interest
    income. Net interest income only for a lender that has no gross line at all
    — never mixed into one series (the gross line is 2-20x the net, so a
    switch would read as a jump). A year at or below zero is a gap."""
    for key in ("interest_income", "net_interest_income"):
        if not any(not _is_nanish(er.get(key)) for er in rows):
            continue
        return [
            (int(er["year"]), float(er[key]))
            for er in rows
            if not _is_nanish(er.get("year")) and not _is_nanish(er.get(key)) and float(er[key]) > 0
        ]
    return []


def _bank_earning_power(rows: list[dict]) -> list[float]:
    """Operating profit per ৳100 of total assets, one value per year that has
    both (Amarstock's "Operating profit" line, stored as ``ebit``: a bank's
    whole income — interest, investments, fees — less its running costs, before
    bad-loan provisions and tax). Empty when the line was never scraped."""
    out = []
    for er in rows:
        op, ta = er.get("ebit"), er.get("total_assets")
        if not _is_nanish(op) and not _is_nanish(ta) and float(ta) > 0:
            out.append(float(op) / float(ta) * 100)
    return out


def _a2_bank_earning_score(avg_pct: float, trend: float) -> float:
    """Operating profit per ৳100 of assets -> 0-10, plus a ±1 nudge when it
    moved more than 0.2 points (last two years against the first two)."""
    level = _score(avg_pct, _BANK_EARNING_ANCHORS)
    if trend > 0.2:
        level += 1.0
    elif trend < -0.2:
        level -= 1.0
    return max(0.0, min(10.0, level))


def _sector_rank_scores(size_by_sector: dict[str, list[tuple[str, float, int]]]) -> dict[str, float]:
    """Sector standing = size percentile within the DSE sector, mapped linearly
    onto 2..10 (largest = 10, smallest = 2). ``size_by_sector`` = {sector:
    [(code, size, year of that size)]} — revenue for most companies, total
    assets for lenders (``_lender_size``).
      * a company whose latest size is 3+ years older than the sector's
        freshest is left out (no score -> renormalize): ranking a 2019 figure
        against 2025 peers is noise, and the staleness multiplier already
        charges for the age;
      * a solo company, and every member of DSE's catch-all "Miscellaneous"
        sector (unrelated businesses), gets the neutral 5.0 — there are no real
        peers to rank against.
    The old four-step ladder gave the entire bottom half of every sector a flat
    2.0 — 124 of 243 industrials were told they had weak "sector standing"."""
    out: dict[str, float] = {}
    for sector, items in size_by_sector.items():
        if sector.lower() == "miscellaneous":
            for code, _, _ in items:
                out[code] = 5.0
            continue
        freshest = max(y for _, _, y in items)
        ranked = [it for it in items if it[2] >= freshest - 2]
        ranked.sort(key=lambda x: x[1], reverse=True)
        n = len(ranked)
        for rank_idx, (code, _, _) in enumerate(ranked):
            if n == 1:
                out[code] = 5.0
            else:
                out[code] = round(2.0 + 8.0 * (1.0 - rank_idx / (n - 1)), 4)
    return out


def _effective_revenue(er: dict, is_financial: bool = False) -> Optional[float]:
    """Return usable revenue for a year-record.

    For banks/NBFIs, net_interest_income is the revenue equivalent when the
    standard 'revenue' line is absent from the income statement.
    """
    rev = er.get("revenue")
    np_v = er.get("net_profit")
    # Revenue below the year's net profit is not revenue (insurers' "revenue"
    # line is a ৳0.1-12m item: margins of 1,000-83,000%; audit DT6). A gap.
    if (rev is not None and not _is_nanish(rev) and np_v is not None and not _is_nanish(np_v)
            and float(np_v) > 0 and float(rev) < float(np_v) and not is_financial):
        return None
    if rev is not None and float(rev) > 0:
        return float(rev)
    if is_financial:
        nii = er.get("net_interest_income")
        if nii is not None and float(nii) > 0:
            return float(nii)
    return None


def _a2_rev_vol_score(growth_rates: list[float]) -> float:
    """Revenue steadiness from year-over-year growth rates (annualized %, one per
    consecutive pair of reported years).

    Two separate questions, so a shrinking business and an erratic one are no
    longer folded onto the same 1.0 floor:
      * mean growth < 0  -> scored on how fast sales are shrinking (max 3.0);
      * otherwise        -> scored on how bumpy the growth is (std of the rates),
                            with bands wide enough for a ~9-10% inflation economy
                            where nominal growth swings of 10-20 points are normal.
    """
    n = len(growth_rates)
    mean_g = sum(growth_rates) / n
    if mean_g < 0:
        return _score(mean_g, [(-10, 0), (0, 3)])
    std_g = (sum((g - mean_g) ** 2 for g in growth_rates) / n) ** 0.5
    return _score(std_g, [(5, 10), (10, 8), (20, 5), (35, 2), (50, 1)])


def _a2_capex_score(capex_rev_pct: float) -> float:
    """Score CapEx/Revenue ratio — sweet spot is 5-15% reinvestment."""
    if 5 <= capex_rev_pct <= 15:   return 10.0
    if 3 <= capex_rev_pct < 5:     return 7.0
    if 15 < capex_rev_pct <= 25:   return 6.0
    if capex_rev_pct < 3:          return 3.0
    return 2.0  # >25% — very capital intensive


def _a2_pe_pb_ratio_score(ratio: float) -> float:
    return _score(ratio, [(0.5, 10), (0.70, 10), (0.85, 8), (1.00, 6), (1.20, 4), (1.50, 1)])


def _ratio_part(cur: Optional[float], own: Optional[float], sect: Optional[float]) -> float:
    """One half of the valuation pillar (P/E or P/B) from today's ratio, the
    company's own usual one and its sector's — the same mix _a2_pillar4 uses."""
    if cur is None or cur <= 0:
        return 0.0
    has_own = own is not None and own > 0
    has_sect = sect is not None and sect > 0
    own_s = _a2_pe_pb_ratio_score(cur / own) if has_own else 0.0
    sect_s = _a2_pe_pb_ratio_score(cur / sect) if has_sect else 0.0
    if has_own and has_sect:
        return own_s * 0.6 + sect_s * 0.4
    return own_s if has_own else sect_s if has_sect else 0.0


def _num(v) -> Optional[float]:
    try:
        f = float(v)
    except (TypeError, ValueError):
        return None
    return None if math.isnan(f) else f


def p4_at_price(row: dict, price: float) -> Optional[float]:
    """The valuation score (p4_val) the row would have at `price` — every ratio
    scales with the price, so this is exact up to the stored rounding. Anchored
    on the stored p4_val at today's price so it never disagrees with it.
    A score worked out from the fair price (``p4_basis`` "fair") is read off
    the same range at that price."""
    ltp, p4 = _num(row.get("ltp")), _num(row.get("p4_val"))
    if not ltp or ltp <= 0 or p4 is None or not price or price <= 0:
        return None
    if row.get("p4_basis") == "fair":
        from backend.services import fair_context as fc
        at, _cap = fc.p4_on_fair(price, row.get("fair_center"), row.get("fair_half_width"),
                                 row.get("eps"), row.get("fair_eps_used"),
                                 row.get("div_latest_dps"), row.get("p1_eps_cagr"))
        return at
    vd = _num(row.get("p4_vol_damp"))
    vd = 1.0 if vd is None else vd

    def raw(k: float) -> float:
        pe = _num(row.get("current_pe"))
        pb = _num(row.get("current_pb"))
        pe_s = _ratio_part(pe * k if pe else None, _num(row.get("own_avg_pe")), _num(row.get("sector_median_pe")))
        pb_s = _ratio_part(pb * k if pb else None, _num(row.get("own_avg_pb")), _num(row.get("sector_median_pb")))
        return (pe_s * 0.6 + pb_s * 0.4) * vd

    return max(0.0, min(10.0, raw(price / ltp) + (p4 - raw(1.0))))


def price_for_p4(row: dict, target: float) -> Optional[float]:
    """The highest price at which the valuation score is still `target` or more
    (the score only falls as the price rises), or None when no price gets it
    there — a loss-maker with no book value, or earnings so unsteady that the
    damping caps the score below the line (2026-11-04, audit PR1 / PR3). The
    report's buy price and the buy list's "comes back under" price both come
    from here, so they are the price where the Buy rule itself turns."""
    ltp = _num(row.get("ltp"))
    if not ltp or ltp <= 0:
        return None
    lo, hi = ltp * 0.02, ltp * 20.0
    at_lo = p4_at_price(row, lo)
    if at_lo is None or at_lo < target:
        return None
    if (p4_at_price(row, hi) or 0.0) >= target:
        return hi
    for _ in range(60):
        mid = (lo + hi) / 2
        if (p4_at_price(row, mid) or 0.0) >= target:
            lo = mid
        else:
            hi = mid
    return lo


def _a2_div_yield_score(yield_pct: float) -> float:
    return _score(yield_pct, [(0, 1), (1, 4), (3, 7), (5, 10)])


def _a2_payout_score(payout_pct: float) -> float:
    """Dividend affordability: cash DPS as a % of EPS (median of the last 3 paying
    years). Anything up to 60% of profit is comfortably covered; above 100% the
    company is paying out of reserves; a dividend declared on a loss-making year
    arrives here as a very large number and scores 0."""
    return _score(payout_pct, [(60, 10), (80, 7), (100, 4), (150, 0)])


# ---------------------------------------------------------------------------
# Trajectory quality — distinguish genuine *sustained* growth from a volatile
# "round-trip" (fell hard, then recovered to roughly the old level). Endpoint-to-
# endpoint CAGR rewarded both equally; this does not. See _trajectory_score.
# ---------------------------------------------------------------------------

def _earnings_stability(values: list, is_financial: bool = False) -> float:
    """Path smoothness of a metric series in [0, 1] (1.0 = steady, 0.0 = violent).

    Driven by the worst peak-to-trough drawdown — the 'big downfall' signal.
    Peak-to-trough (running peak, not consecutive years) so a slow slide such as
    10, 9, 8, 7, 6 registers as the 40% fall it is instead of four "normal" 10-15%
    dips. Drawdown (not a coefficient of variation) is used deliberately: it flags
    a fall-and-recover round-trip while leaving a healthy one-time *step up* alone
    (a step up has no drawdown). Banks/NBFIs get a wider tolerance band — their
    earnings swing on loan-loss provisioning, so a moderate dip is normal rather
    than alarming.
    """
    vals = [float(v) for v in values if not _is_nanish(v)]
    if len(vals) < 3:
        return 1.0  # too short to judge volatility — don't penalize
    max_dd = 0.0
    peak: Optional[float] = None
    for v in vals:
        if peak is None or v > peak:
            peak = v
        elif peak > 0 and v < peak:
            max_dd = max(max_dd, (peak - v) / peak)
    dd_tol  = 0.40 if is_financial else 0.25   # drawdown still considered "normal"
    dd_span = 0.40 if is_financial else 0.35   # extra drawdown beyond tol => fully unstable
    instability = min(max(0.0, max_dd - dd_tol) / dd_span, 1.0)
    return max(0.0, 1.0 - instability)


def _trajectory_score(pairs: list, anchors: list,
                      is_financial: bool = False,
                      turnaround_ok: bool = True,
                      penalize_volatility: bool = True) -> tuple:
    """Growth score that rewards a *sustained* rise, scores a shrinking series below
    flat, and penalizes a volatile path. Returns (score 0..10, stability 0..1).

    Growth rate = Theil-Sen slope of ln(value) against the fiscal year (the median of
    all pairwise log-slopes), annualized. Year-aware, so a missing year does not
    stretch or compress the rate, and robust to one freak year in five: a single
    spike or dip moves 4 of the 10 pairwise slopes and leaves the median alone,
    whereas endpoint CAGR or an OLS fit swing with it. A negative slope scores
    below the 0% anchor — a steady 10, 9, 8, 7, 6 is a decline, not "flat".

    Gate: a positive rate earns growth credit only when the current level is *held
    above where the series started* (the first value, or the median of the first two
    when there are 4+ points, whichever is higher). A fall-and-recover round-trip
    (10, 2, 10, 10, 10) ends where it began, so it gets no growth credit and the
    volatility penalty then pushes it below flat; a clean step-up (10, 10, 20, 20, 20)
    has no drawdown and keeps its full credit.

    Short histories are damped toward the neutral mark (2 points: half credit,
    3 points: three-quarters) — two data points cannot prove a trend either way.

    A series whose latest value is <= 0 earns nothing. One that *started* at or below
    zero and is profitable now gets a modest 5.0 (turnaround) rather than a CAGR
    fabricated off a non-positive base.

    penalize_volatility=False skips the instability scaling (used for dividends, where a
    lumpy-but-generous payout is a feature, not a risk — see the DPS call site).
    """
    pts = sorted(
        ((int(y), float(v)) for (y, v) in pairs
         if y is not None and not _is_nanish(y) and not _is_nanish(v)),
        key=lambda p: p[0],
    )
    vals = [v for _, v in pts]
    stability = _earnings_stability(vals, is_financial)
    n = len(pts)
    if n < 2:
        return 0.0, stability

    neutral = _score(0.0, anchors)  # the "no growth" mark for this metric

    if vals[-1] <= 0:
        level = 0.0  # loss-making now — no growth credit whatever the path
    elif vals[0] <= 0:
        level = 5.0 if turnaround_ok else neutral
    else:
        pos = [(y, v) for y, v in pts if v > 0]
        slopes = [
            (math.log(v1) - math.log(v0)) / (y1 - y0)
            for i, (y0, v0) in enumerate(pos)
            for (y1, v1) in pos[i + 1:]
            if y1 != y0
        ]
        if not slopes:
            level = neutral
        else:
            growth_pct = (math.exp(_median(slopes)) - 1.0) * 100.0
            if growth_pct > 0:
                early = vals[:2] if n >= 4 else vals[:1]
                start = max(vals[0], _median(early))
                current = sum(vals[-2:]) / 2 if n >= 4 else vals[-1]
                level = _score(growth_pct, anchors) if current > start else neutral
            else:
                level = _score(growth_pct, anchors)
            # Damp short histories toward neutral — 2-3 points can't prove a trend.
            if len(pos) == 2:
                level = neutral + (level - neutral) * 0.5
            elif len(pos) == 3:
                level = neutral + (level - neutral) * 0.75

    # Volatility penalty pushes a round-trip below flat. When exempt (dividends), only the
    # sustainability gate applies — lumpiness isn't punished, just denied growth credit.
    score = level * (0.4 + 0.6 * stability) if penalize_volatility else level
    return round(score, 4), round(stability, 4)


def _roe_series(fin_rows: list[dict]) -> tuple[list[float], bool]:
    """Year-ascending ROE % (EPS / NAV per share) from the audited table, plus
    whether any year had both inputs (a non-positive NAV is distress, not a gap)."""
    vals: list[float] = []
    seen = False
    for r in fin_rows:
        eps, nav = r.get("eps"), r.get("nav_per_share")
        if _is_nanish(eps) or _is_nanish(nav):
            continue
        seen = True
        if float(nav) > 0:
            vals.append(float(eps) / float(nav) * 100)
    return vals, seen


# Lenders' margin trend reads profit per ৳100 of assets, not per ৳100 of net
# interest income (2026-12-11). Net interest income collapsed for banks that
# moved into treasury bills (their bond income sits on another line), so
# profit / NII "rose" 100+ points a year at CITYBANK and MIDLANDBNK while their
# profit on assets was flat or falling, and the check sat at 2 or 10 for 39 of
# 41 lenders. Profit on assets runs ~0.3-2.5%, a tenth of a company's net
# margin, so the slope lines are a tenth too.
_MARGIN_TREND_LINES = (2.0, 0.5, -0.5)        # points a year: 10 / 7 / 5 / else 2
_LENDER_MARGIN_TREND_LINES = (0.2, 0.05, -0.05)


def _margin_pairs(ext_rows: list[dict], is_financial: bool = False) -> list[tuple[float, float]]:
    """(year, margin %) pairs, year-ascending order as given. Companies: net
    profit / sales. Lenders: net profit / total assets (a year without total
    assets is a gap, never filled from another line)."""
    out = []
    for er in ext_rows:
        np_v, yr = er.get("net_profit"), er.get("year")
        if yr is None or _is_nanish(yr) or _is_nanish(np_v):
            continue
        if is_financial:
            base = er.get("total_assets")
            base = float(base) if not _is_nanish(base) and float(base) > 0 else None
        else:
            base = _effective_revenue(er, is_financial)
        if base is not None:
            out.append((float(yr), float(np_v) / base * 100))
    return out


def _margin_trend_score(pairs: list[tuple[float, float]], is_financial: bool = False) -> Optional[float]:
    """Slope of the margin over the years -> 2 / 5 / 7 / 10; None under 2 years
    (renormalised, not a penalty)."""
    if len(pairs) < 2:
        return None
    x = np.array([p[0] for p in pairs], dtype=float)
    y = np.array([p[1] for p in pairs], dtype=float)
    slope = float(np.polyfit(x, y, 1)[0])
    up, gain, flat = _LENDER_MARGIN_TREND_LINES if is_financial else _MARGIN_TREND_LINES
    if slope > up:
        return 10.0
    if slope > gain:
        return 7.0
    if slope >= flat:
        return 5.0
    return 2.0


def _a2_pillar1(fin_last5: list[dict], ext_last5: list[dict],
                is_financial: bool = False) -> tuple[float, dict]:
    # Pair (year, eps) so CAGR and trend computations use real time, not list position
    eps_pairs = [
        (r["year"], r["eps"])
        for r in fin_last5
        if r.get("year") is not None and not _is_nanish(r.get("eps"))
    ]

    # m1: EPS consistency as a ratio of profitable years to reported years.
    # Scaled so a company with full history is rewarded more than one with short history,
    # but a perfect-record-with-3-years company isn't punished as harshly as before.
    consistent = sum(1 for _, e in eps_pairs if e > 0)
    total_years = len(eps_pairs)
    if total_years == 0:
        m1 = 0.0
    else:
        ratio = consistent / total_years
        if ratio == 1.0 and total_years >= 5:
            m1 = 10.0
        elif ratio == 1.0 and total_years >= 3:
            m1 = 8.0
        elif ratio >= 0.8:
            m1 = 7.0
        elif ratio >= 0.6:
            m1 = 5.0
        elif ratio >= 0.4:
            m1 = 3.0
        else:
            m1 = 0.0

    # m2: EPS trajectory — rewards a *sustained* rise, penalizes a volatile "round-trip".
    # Replaces endpoint-to-endpoint CAGR, which rewarded "fell then recovered to the old
    # level" identically to genuine growth. eps_stability is reused for the valuation pillar.
    m2, eps_stability = _trajectory_score(eps_pairs, _EPS_GROWTH_ANCHORS, is_financial)

    # m3: ROE averaged over the reported years in the 5-year window (up to 5), with a
    # first-half vs last-half trend bonus/penalty and a light volatility haircut.
    # ROE = EPS / NAV per share from DSE's own audited table (same source, same
    # share count, same consolidation). Amarstock's net_profit / total_equity is
    # only the fallback: for banks its lines don't match DSE's (EBL 2024: 12.1bn
    # "net profit" vs 8.0bn implied by EPS, so ROE read 28% instead of ~16%).
    roe_vals, roe_inputs_seen = _roe_series(fin_last5)
    if not roe_inputs_seen:
        for er in ext_last5:
            np_v = er.get("net_profit")
            eq_v = er.get("total_equity")
            if not _is_nanish(np_v) and not _is_nanish(eq_v):
                roe_inputs_seen = True
                if float(eq_v) > 0:
                    roe_vals.append(float(np_v) / float(eq_v) * 100)
    if roe_vals:
        m3 = _a2_roe_score(sum(roe_vals) / len(roe_vals))
        if len(roe_vals) >= 4:
            half = len(roe_vals) // 2
            first_half = sum(roe_vals[:half]) / half
            last_half  = sum(roe_vals[-half:]) / half
            if last_half > first_half:
                m3 = min(m3 + 1.0, 10.0)
            elif last_half < first_half:
                m3 = max(m3 - 1.0, 0.0)
        # Gentle volatility haircut: erratic ROE shouldn't earn full marks even when its
        # average is high. ROE is a level/quality metric (and lumpy for high-payout names
        # where equity swings), so the penalty is light — capped at 25%.
        m3 = round(m3 * (0.75 + 0.25 * _earnings_stability(roe_vals, is_financial)), 4)
    elif roe_inputs_seen:
        m3 = 0.0   # reported, but equity non-positive — genuine distress, not a gap
    else:
        m3 = None  # extended financials never scraped — renormalize

    # m4: margin trend — slope with the actual year on the x-axis (so year gaps
    # don't distort it). Companies: net profit per ৳100 of sales. Lenders:
    # net profit per ৳100 of assets (``_margin_pairs``).
    m4 = _margin_trend_score(_margin_pairs(ext_last5, is_financial), is_financial)

    # Reported eps_yoy uses the two most recent actual reports (handles year gaps correctly)
    eps_yoy = None
    if len(eps_pairs) >= 2:
        prev, curr = eps_pairs[-2][1], eps_pairs[-1][1]
        if prev and prev != 0:
            eps_yoy = round((curr - prev) / abs(prev) * 100, 1)

    # m1/m2 come from the DSE audited table (near-universal) — their absence is
    # itself damning, so they stay 0-filled and always count as present.
    score, coverage = _weighted_pillar(
        [(m1, 0.20), (m2, 0.30), (m3, 0.30), (m4, 0.20)]
    )
    return score, {"p1_eps_consist": m1, "p1_eps_cagr": m2, "p1_roe": m3, "p1_npm_trend": m4,
                   "p1_coverage": round(coverage, 3),
                   "eps_yoy_pct": eps_yoy, "eps_stability": round(eps_stability, 4)}


def _a2_pillar2(ext_last5: list[dict], is_financial: bool = False,
                is_insurance: bool = False,
                interim_nocfps: Optional[float] = None,
                lender_nav: Optional[tuple] = None,
                dse_loan_mn: Optional[float] = None) -> tuple[float, dict]:
    """`interim_nocfps` is this year's year-to-date operating cash per share from
    the latest quarterly report; when it is negative the company is burning cash
    NOW, so the multi-year cash-from-profit metric is capped (industrials only)."""
    latest = ext_last5[-1] if ext_last5 else {}

    debt = latest.get("total_debt")
    eq   = latest.get("total_equity")
    ta   = latest.get("total_assets")
    # DSE's own loan figure when it is larger (GR7): for 51 industrials it was
    # more than twice Amarstock's, which missed short-term loans (DESCO ৳2.3m
    # against ৳42bn scored 10 on both debt and interest cover).
    dse_loan = _num(dse_loan_mn)
    if dse_loan is not None and dse_loan > 0 and not is_financial:
        dse_debt = dse_loan * 1e6
        if _is_nanish(debt) or float(debt) < dse_debt:
            debt = dse_debt
    m1_capital: Optional[float] = None
    if is_financial:
        # Banks / NBFIs: leverage is a capital cushion (equity / assets), not
        # borrowings / equity — see _a2_capital_score for why.
        m1 = None
        nav_ps, shares = lender_nav or (None, None)
        own = lender_equity(eq, ta, nav_ps, shares)
        if own is not None:
            m1_capital = _a2_capital_score(own / float(ta) * 100)
        # else: balance-sheet totals never scraped, or impossible — renormalize
    elif not _is_nanish(debt) and not _is_nanish(eq):
        # Negative equity is distress (0), not a data gap.
        m1 = _a2_de_score(float(debt) / float(eq)) if float(eq) > 0 else 0.0
    else:
        # No borrowings/equity lines scraped — common for insurers (typically
        # unlevered), so renormalize instead of scoring worst-leverage.
        m1 = None

    ebit    = latest.get("ebit")
    int_exp = latest.get("interest_expense")
    # Amarstock books expenses with a NEGATIVE sign for many issuers (ACI 2025:
    # interest -8.65bn against EBIT 10.1bn). A `> 0` test read that as "no
    # interest" and scored real 1.2x coverage as a debt-free 10 — use magnitude.
    ie = None if _is_nanish(int_exp) else abs(float(int_exp))
    debt_known = not _is_nanish(debt)
    has_debt = debt_known and float(debt) > 0
    if is_financial:
        # Interest is a lender's cost of goods, so EBIT / interest says nothing
        # about solvency. Not-applicable — excluded from the pillar entirely.
        m2 = None
    elif _is_nanish(ebit):
        m2 = None  # income-statement detail never scraped — renormalize
    elif ie is not None and ie > 0 and not debt_known and float(ebit) > 0 and ie < 0.01 * float(ebit):
        # Debt unknown and a stray tiny interest line: not 100x cover (AMBEEPHA,
        # ARAMIT, BEACHHATCH scored 10). A gap.
        m2 = None
    elif ie is not None and ie > 0:
        if has_debt and ie < 0.005 * float(debt):
            # Interest under 0.5% of borrowings is not the real interest line
            # (a stray "finance cost" sub-item) — a gap, not 400x coverage.
            m2 = None
        else:
            m2 = _a2_ic_score(float(ebit) / ie)
    elif (ie == 0 and not has_debt) or (debt_known and not has_debt):
        # An explicit zero interest line with no borrowings on the books, or a
        # zero-borrowings balance sheet: genuinely debt-free if operating-profitable.
        m2 = 10.0 if float(ebit) > 0 else 0.0
    else:
        # Interest line missing (or a zero that contradicts real borrowings) — the
        # scraper simply didn't find the line. A data gap, never "debt-free":
        # this branch used to hand a free 10 to 88 companies, one of them with
        # borrowings at 73x equity. Renormalize.
        m2 = None

    ext_m3   = ext_last5[-4:]
    np_vals  = [er.get("net_profit") for er in ext_m3]
    cfo_vals = [er.get("operating_cf") for er in ext_m3]
    # Pair valid CFO/NP for ratio calculation
    cfo_np_ratios = []
    for cfo, np_v in zip(cfo_vals, np_vals):
        if not _is_nanish(cfo) and not _is_nanish(np_v) and float(np_v) > 0:
            cfo_np_ratios.append(float(cfo) / float(np_v))
    valid_cfos = [float(c) for c in cfo_vals if not _is_nanish(c)]
    if not valid_cfos:
        m3 = None  # no cash-flow statement scraped — renormalize
    elif is_financial:
        # For banks/NBFIs: CFO/NP ratio is structurally low (growing loan book
        # consumes operating cash). Score on positivity + trend instead.
        pos_count = sum(1 for c in valid_cfos if c > 0)
        pos_frac = pos_count / len(valid_cfos)
        cfo_growth = (
            valid_cfos[-1] > valid_cfos[0] if len(valid_cfos) >= 2 else False
        )
        if pos_frac == 1.0 and cfo_growth:
            m3 = 8.0
        elif pos_frac == 1.0:
            m3 = 6.0
        elif pos_frac >= 0.75:
            m3 = 4.0
        else:
            m3 = 1.0
    elif cfo_np_ratios:
        # True median (averages middle two for even-length input — avoids upper-bias)
        median_ratio = _median(cfo_np_ratios)
        pos_count = sum(1 for c in valid_cfos if c > 0)
        if median_ratio > 1.2:     m3 = 10.0
        elif median_ratio >= 1.0:  m3 = 8.0
        elif median_ratio >= 0.7:  m3 = 5.0
        elif median_ratio >= 0.3:  m3 = 3.0
        else:                      m3 = 0.0
        if pos_count < len(valid_cfos) * 0.5:
            m3 = min(m3, 2.0)
    else:
        # Have CFO data but no valid NP to compute ratio — fallback to positivity
        pos_count = sum(1 for c in valid_cfos if c > 0)
        if pos_count == len(valid_cfos):
            m3 = 6.0
        elif pos_count >= len(valid_cfos) * 0.75:
            m3 = 4.0
        else:
            m3 = 0.0

    # Not for lenders (cash swings with the loan book) or insurers (claims and
    # premium timing; their pillar is almost all this one metric, so one
    # negative half-year took NORTHRNINS from 10 to 3). Both still get the
    # watch-out on the stock page.
    if not (is_financial or is_insurance) and interim_nocfps is not None and interim_nocfps < 0:
        m3 = min(m3, NEG_INTERIM_CFO_CAP) if m3 is not None else NEG_INTERIM_CFO_CAP

    # Cash/Assets: not meaningful for banks (most assets are loans by design)
    # or insurers (assets are the investment float). Not-applicable — excluded
    # from the pillar entirely, so its weight redistributes without touching
    # the coverage measure.
    if is_financial:
        m4 = None
        # Capital cushion carries the weight the D/E + interest-cover pair had.
        metrics = [(m1_capital, 0.60), (m3, 0.40)]
    elif is_insurance:
        m4 = None
        # Insurers are unlevered by nature: only 4 of 59 report a borrowings line
        # and none report interest, so an absent D/E or interest cover is
        # not-applicable, not a gap. Score on whatever applies, weights rescaled so
        # the 0.60 renormalization floor does not punish the missing lines (until
        # 2026-09 the free "debt-free" 10 masked this; removing it alone cost
        # every insurer ~8 points).
        parts = [(s, w) for s, w in ((m1, 0.3125), (m2, 0.25), (m3, 0.3125)) if s is not None]
        tot = sum(w for _, w in parts)
        metrics = [(s, w / tot) for s, w in parts] if tot else [(None, 1.0)]
    else:
        cash = latest.get("cash_and_equivalents")
        if not _is_nanish(cash) and not _is_nanish(ta) and float(ta) > 0:
            m4 = _a2_cash_assets_score(float(cash) / float(ta) * 100)
        else:
            m4 = None  # balance-sheet detail missing — renormalize
        metrics = [(m1, 0.3125), (m2, 0.25), (m3, 0.3125), (m4, 0.125)]

    score, coverage = _weighted_pillar(metrics)
    # An insurer's finances resting on one figure (48 of 60: the cash-vs-profit
    # check alone) is pulled halfway to the middle and its coverage says so —
    # one number swung the grade 20 points (audit GR6).
    if is_insurance:
        present = [m for m, _ in metrics if m is not None]
        if len(present) == 1:
            score = 5.0 + (score - 5.0) * 0.5
            coverage = min(coverage, 0.5)
    # p2_de is None for banks/NBFIs and p2_capital is None for everyone else, so
    # the stock page shows exactly one leverage bar per company.
    return score, {"p2_de": m1, "p2_capital": m1_capital, "p2_ic": m2, "p2_cfo": m3,
                   "p2_cash": m4, "p2_coverage": round(coverage, 3)}


def _a2_pillar3(code: str, ext_last5: list[dict],
                sector_rank_score: dict[str, float],
                is_financial: bool = False,
                is_insurance: bool = False) -> tuple[float, dict]:
    def _trend(vals: list[float]) -> float:
        if len(vals) >= 4:
            return (vals[-2] + vals[-1]) / 2 - (vals[0] + vals[1]) / 2
        if len(vals) >= 2:
            return vals[-1] - vals[0]
        return 0.0

    if is_financial:
        # Banks: operating profit per ৳100 of assets — it holds all of a bank's
        # income, where net interest income leaves out its treasury-bill and
        # bond income (see "Lenders' business strength" above). NBFIs (no
        # operating-profit line) keep Net Interest Margin (NII / earning assets).
        margin_vals = _bank_earning_power(ext_last5)
        if margin_vals:
            m1 = _a2_bank_earning_score(sum(margin_vals) / len(margin_vals), _trend(margin_vals))
        else:
            for er in ext_last5:
                nii = er.get("net_interest_income")
                ea  = er.get("earning_assets")
                if not _is_nanish(nii) and not _is_nanish(ea) and float(ea) > 0:
                    margin_vals.append(float(nii) / float(ea) * 100)
            m1 = _a2_nim_score(sum(margin_vals) / len(margin_vals), _trend(margin_vals)) if margin_vals else None
    else:
        margin_vals = []
        for er in ext_last5:
            gp  = er.get("gross_profit")
            rev = er.get("revenue")
            if not _is_nanish(gp) and not _is_nanish(rev) and float(rev) > 0:
                margin_vals.append(float(gp) / float(rev) * 100)
        if margin_vals:
            m1 = _a2_gm_score(sum(margin_vals) / len(margin_vals), _trend(margin_vals))
        elif is_insurance:
            # Insurers rarely report a gross-profit line — fall back to net margin.
            for er in ext_last5:
                np_v = er.get("net_profit")
                rev  = _effective_revenue(er)
                if not _is_nanish(np_v) and rev is not None:
                    margin_vals.append(float(np_v) / float(rev) * 100)
            m1 = _a2_npm_score(sum(margin_vals) / len(margin_vals), _trend(margin_vals)) if margin_vals else None
        else:
            m1 = None  # margin lines never scraped — renormalize
    # Gentle volatility haircut so a violently swinging margin can't max out on its average.
    if margin_vals and m1 is not None:
        m1 = round(m1 * (0.75 + 0.25 * _earnings_stability(margin_vals, is_financial)), 4)

    # Year-aware revenue growth rates: each consecutive pair of *reported* years,
    # annualized over the gap between them, so a missing year doesn't show up as
    # one huge jump. ext_last5 is year-ascending. A lender's sales = its gross
    # interest income (``_lender_top_line``).
    if is_financial:
        rev_pairs = _lender_top_line(ext_last5)
    else:
        rev_pairs = [
            (int(er["year"]), rv)
            for er in ext_last5
            for rv in [_effective_revenue(er, is_financial)]
            if rv is not None and er.get("year") is not None and not _is_nanish(er.get("year"))
        ]
    if len(rev_pairs) >= 4:
        growth_rates = []
        for (y0, r0), (y1, r1) in zip(rev_pairs[:-1], rev_pairs[1:]):
            span = max(y1 - y0, 1)
            growth_rates.append(((r1 / r0) ** (1.0 / span) - 1.0) * 100.0)
        m2 = _a2_rev_vol_score(growth_rates) if len(growth_rates) >= 3 else None
    else:
        m2 = None  # under 4 revenue years — stability unjudgeable, renormalize

    # Rank absence means no usable (or hopelessly old) revenue — a data gap, not
    # last place. See the sector-rank block in _compute_scores_df.
    m3 = sector_rank_score.get(code)

    # CapEx reinvestment intensity (avg CapEx / avg Revenue). Only ~a third of
    # industrials have a capex line scraped — missing renormalizes, not zeroes.
    # Not applicable to lenders: the 5-15% sweet spot is a factory's test (it
    # was read against net interest income, so a bank's capex looked like 91%
    # of its sales the year that line collapsed). Left out of the pillar, so it
    # neither counts against them nor toward coverage.
    m4 = None
    metrics = [(m1, 0.35), (m2, 0.30), (m3, 0.20)]
    if not is_financial:
        capex_vals = []
        for er in ext_last5:
            cx = er.get("capex")
            rv = _effective_revenue(er, is_financial)
            if not _is_nanish(cx) and rv is not None and rv > 0:
                capex_vals.append(abs(float(cx)) / rv * 100)
        m4 = _a2_capex_score(sum(capex_vals) / len(capex_vals)) if capex_vals else None
        metrics.append((m4, 0.15))

    score, coverage = _weighted_pillar(metrics)
    return score, {"p3_margin": m1, "p3_rev_vol": m2, "p3_sector_rank": m3, "p3_capex": m4,
                   "p3_coverage": round(coverage, 3)}


def _a2_pillar4(fin_last5: list[dict], ltp: Optional[float],
                sector_median_pe: Optional[float] = None,
                sector_median_pb: Optional[float] = None,
                vol_damp: float = 1.0,
                eps_override: Optional[float] = None,
                nav_override: Optional[float] = None,
                ye_month: Optional[int] = None) -> tuple[float, dict]:
    """Valuation pillar. Sector medians passed in are already self-excluded by the caller.
    When self-historical data is missing, sector-relative is used at full weight (no 0.4 cap).

    vol_damp (<=1.0) mildly discounts the cheapness reward when earnings are volatile —
    a stock that's cheap *because* its earnings are erratic shouldn't get full credit for
    looking cheap ('cheap for a reason'). Derived from EPS stability by the caller.

    eps_override / nav_override carry the trailing-twelve-month EPS and the latest
    interim NAV (interim_service) when a quarterly report is newer than the audited
    year — the price is today's, so the earnings and book value should be too.

    Own-history P/E and P/B are the MEDIAN of the years present, not the mean: one
    low-EPS year (ENVOYTEX FY23 EPS 1.95 -> P/E 22.5, FY21 52.0) dragged the mean to
    20.8 while the typical year sat near 15, so the stock looked cheaper than it was."""
    if ltp is None or ltp <= 0:
        return 0.0, {"p4_pe": 0.0, "p4_pb": 0.0}

    # The LATEST reported EPS, whatever its sign. A company that has fallen into
    # losses has no P/E — it must not borrow a positive EPS from an earlier year
    # and come out looking "cheap" (68 loss-makers did exactly that, one of them
    # with a 9.96/10 P/E-value score on a negative EPS).
    curr_eps = next((float(r["eps"]) for r in reversed(fin_last5)
                     if not _is_nanish(r.get("eps"))), None)
    if eps_override is not None:
        curr_eps = float(eps_override)
    has_sector_pe = sector_median_pe is not None and sector_median_pe > 0

    # Raw ratios surfaced for the stock-detail valuation panel (not used in scoring).
    current_pe: Optional[float] = None
    own_avg_pe: Optional[float] = None
    current_pb: Optional[float] = None
    own_avg_pb: Optional[float] = None

    if curr_eps is None or curr_eps <= 0:
        pe_score = 0.0  # no earnings -> P/E undefined -> nothing to call cheap
    else:
        current_pe = ltp / curr_eps
        # DSE's audited table carries a year-end P/E per fiscal year (verified
        # 2026-09: implied year-end prices vary across years, so it is NOT the
        # live price / old EPS). Only `pe_ratio_basic` is scraped.
        hist_pes = _own_history(fin_last5, ye_month)
        has_self_pe = len(hist_pes) >= MIN_OWN_YEARS
        if has_self_pe:
            avg_hist_pe = _median(hist_pes)
            own_avg_pe = avg_hist_pe
            self_pe = _a2_pe_pb_ratio_score(current_pe / avg_hist_pe) if avg_hist_pe > 0 else 0.0
        else:
            self_pe = 0.0
        sect_pe = (
            _a2_pe_pb_ratio_score(current_pe / sector_median_pe)
            if has_sector_pe else 0.0
        )
        if has_self_pe and has_sector_pe:
            pe_score = self_pe * 0.6 + sect_pe * 0.4
        elif has_self_pe:
            pe_score = self_pe
        elif has_sector_pe:
            # No self history available — give sector-relative the full weight rather than capping at 0.4×
            pe_score = sect_pe
        else:
            pe_score = 0.0
        # An absolute ceiling (GR5): HAKKANIPUL at P/E 612 scored 6.4 against
        # its own median of 868; 16 of 64 shares above P/E 30 scored 6+.
        for line, cap in PE_CEILINGS:
            if current_pe > line:
                pe_score = min(pe_score, cap)
                break

    # The LATEST NAV whatever its sign — the same rule as EPS above. A company
    # whose losses have wiped out its equity has no P/B; it used to borrow an
    # older positive NAV and score "cheap on book value" (GIB, UNIONBANK,
    # PHOENIXFIN … 12 companies at 6-10; 2026-11-04, audit GR2).
    curr_nav = next((float(r["nav_per_share"]) for r in reversed(fin_last5)
                     if not _is_nanish(r.get("nav_per_share"))), None)
    if nav_override is not None and not _is_nanish(nav_override):
        curr_nav = float(nav_override)
    has_sector_pb = sector_median_pb is not None and sector_median_pb > 0

    if curr_nav is None or curr_nav <= 0:
        pb_score = 0.0
    else:
        current_pb = ltp / curr_nav
        hist_pbs = []
        for r in fin_last5:
            # Year-end price = P/E x EPS. `eps` is the only EPS the scraper fills
            # (its `eps_basic` column is None on every row — see company_details.py),
            # and pe_ratio_basic x eps reproduces the year-end price (GP 2020:
            # 12.6 x 27.54 = 347), so the two are on the same basis.
            pe  = r.get("pe_ratio_basic")
            eps = r.get("eps")
            nav = r.get("nav_per_share")
            if pe and float(pe) > 0 and eps and float(eps) > 0 and nav and float(nav) > 0:
                year_end_price = float(pe) * float(eps)
                hist_pbs.append(year_end_price / float(nav))
        has_self_pb = len(hist_pbs) >= MIN_OWN_YEARS
        if has_self_pb:
            avg_hist_pb = _median(hist_pbs)
            own_avg_pb = avg_hist_pb
            self_pb = _a2_pe_pb_ratio_score(current_pb / avg_hist_pb) if avg_hist_pb > 0 else 0.0
        else:
            self_pb = 0.0
        sect_pb = (
            _a2_pe_pb_ratio_score(current_pb / sector_median_pb)
            if has_sector_pb else 0.0
        )
        if has_self_pb and has_sector_pb:
            pb_score = self_pb * 0.6 + sect_pb * 0.4
        elif has_self_pb:
            pb_score = self_pb
        elif has_sector_pb:
            pb_score = sect_pb
        else:
            pb_score = 0.0

    score = (pe_score * 0.6 + pb_score * 0.4) * vol_damp
    return score, {
        "p4_pe": round(pe_score, 2), "p4_pb": round(pb_score, 2),
        "p4_vol_damp": round(vol_damp, 4),
        "current_pe": round(current_pe, 2) if current_pe is not None else None,
        "current_pb": round(current_pb, 2) if current_pb is not None else None,
        "own_avg_pe": round(own_avg_pe, 2) if own_avg_pe is not None else None,
        "own_avg_pb": round(own_avg_pb, 2) if own_avg_pb is not None else None,
        # How many years back the own-history P/E median, so the page can say
        # "3-year" rather than a fixed "5-year" for a 2022 listing.
        "own_avg_pe_years": (len(_own_history(fin_last5, ye_month)) if own_avg_pe is not None else None),
    }


def _own_history(fin_last5: list[dict], ye_month: Optional[int]) -> list[float]:
    """Year-end P/Es for "against its own past": positive ones, the floor-price
    year-ends left out when enough others remain (GR5)."""
    return [pe for _, pe in own_points(fin_last5, ye_month)]


def own_points(fin_last5: list[dict], ye_month: Optional[int], kind: str = "pe") -> list[tuple[int, float]]:
    """(year, ratio) for each year-end in the window — ``kind`` "pe" (DSE's
    year-end P/E) or "pb" (year-end price = P/E x EPS, over NAV) — positive
    ones only, the floor-price year-ends left out when MIN_OWN_YEARS others
    remain. The fair-value estimate reads the years too (fair_context)."""
    pts: list[tuple[int, float]] = []
    for r in fin_last5:
        if r.get("year") is None or _is_nanish(r.get("year")):
            continue
        pe = _num(r.get("pe_ratio_basic"))
        if not pe or pe <= 0:
            continue
        if kind == "pe":
            pts.append((int(r["year"]), pe))
            continue
        eps, nav = _num(r.get("eps")), _num(r.get("nav_per_share"))
        if eps and eps > 0 and nav and nav > 0:
            pts.append((int(r["year"]), pe * eps / nav))
    clean = [(y, v) for y, v in pts if not _in_floor(y, ye_month)]
    return clean if len(clean) >= MIN_OWN_YEARS else pts


def _a2_pillar5(fin_last5: list[dict], ltp: Optional[float],
                face: Optional[float], is_financial: bool = False,
                ledger_cash_pct: Optional[dict[int, float]] = None,
                ledger_complete: Optional[set[int]] = None) -> tuple[float, dict]:
    """Dividend pillar: consistency 0.35 · payout affordability 0.30 · yield 0.20 ·
    growth 0.15.

    Growth used to carry half the pillar, but two-thirds of the market sat on its
    neutral constant, so a steady generous payer could never beat 6.5/10 and the
    pillar never measured what its name promised (sustainability). Payout ratio —
    cash DPS as a share of EPS — is now the second-largest component.

    Nothing in this pillar renormalizes: for dividends, absence IS the signal.

    `ledger_cash_pct` maps fiscal year -> cash % declared per the news ledger
    (dividend_declarations); it only fills a year whose audited-table dividend
    cell was blank. When the ledger has nothing for that year either, the blank
    means what DSE shows: no dividend. `ledger_complete` names the years whose
    final is declared; only those can stand in as "the latest year" for the
    yield (None = every ledger year, the old behaviour).
    """
    empty = {"p5_dps_cagr": 0.0, "p5_consist": 0.0, "p5_yield": 0.0, "p5_payout": 0.0,
             "div_yield_pct": None, "payout_pct": None, "payout_latest_pct": None,
             "div_latest_fy": None, "div_latest_dps": None}
    # Face value is required to convert "cash_dividend_pct" (% of face) into actual DPS.
    # Default of 10 silently understates DPS by 10× for face-100 stocks — bail out instead.
    if _is_nanish(face) or float(face) <= 0:
        return 0.0, empty
    face_val = float(face)
    ledger = ledger_cash_pct or {}

    # (year, cash DPS in Tk, EPS or None) — year-aware so growth uses real time spans.
    years: list[tuple[int, float, Optional[float]]] = []
    for r in fin_last5:
        y = r.get("year")
        if y is None or _is_nanish(y):
            continue
        y = int(y)
        pct = r.get("cash_dividend_pct")
        if _is_nanish(pct):
            pct = ledger.get(y, 0.0)
        eps = r.get("eps")
        years.append((y, float(pct) * face_val / 100.0,
                      None if _is_nanish(eps) else float(eps)))
    dps_vals = [d for _, d, _ in years]

    # m1: DPS trajectory — same sustained-growth gate as EPS, but volatility is NOT
    # penalized: lumpy-but-generous payouts (big special dividends some years) are a feature,
    # rewarded via yield/consistency, not a risk. Operates on non-zero years so a skipped
    # year doesn't distort the trend (consistency below already charges for the skip).
    nonzero_pairs = [(y, d) for y, d, _ in years if d > 0]
    if len(nonzero_pairs) >= 2:
        m1, _ = _trajectory_score(nonzero_pairs, _DPS_GROWTH_ANCHORS, is_financial,
                                  penalize_volatility=False)
    else:
        m1 = 0.0

    # m2: consistency — paying years out of the 5-year window.
    paid = sum(1 for d in dps_vals if d > 0)
    if paid >= 5:   m2 = 10.0
    elif paid == 4: m2 = 7.0
    elif paid == 3: m2 = 4.0
    else:           m2 = 0.0

    # m3: yield on the latest year's cash dividend at today's official close.
    # A fiscal year already declared in the ledger (interim + final summed) but not
    # yet in the audited table is the latest year — its total is what an investor
    # is being paid now.
    latest_dps = dps_vals[-1] if dps_vals else 0.0
    table_max_year = max((y for y, _, _ in years), default=None)
    newer = {y: v for y, v in ledger.items()
             if table_max_year is not None and y > table_max_year and v and v > 0
             and (ledger_complete is None or y in ledger_complete)}
    if newer:
        latest_dps = newer[max(newer)] * face_val / 100.0
    div_yield_pct = None
    if ltp and ltp > 0 and latest_dps > 0:
        div_yield_pct = round(latest_dps / ltp * 100, 1)
        m3 = _a2_div_yield_score(latest_dps / ltp * 100)
    else:
        m3 = 0.0

    # m4: payout affordability — median DPS/EPS over the last three paying years.
    # A dividend declared on a loss year is paid out of reserves: sentinel 999%.
    payouts = [
        (d / eps * 100.0) if eps > 0 else 999.0
        for _, d, eps in years
        if d > 0 and eps is not None
    ][-3:]
    payout_pct = _median(payouts) if payouts else None
    m4 = _a2_payout_score(payout_pct) if payout_pct is not None else 0.0

    # Latest single year's payout (cash DPS / EPS of that same year) — the
    # watch-out "paid more than it earned" reads this, not the 3-year median.
    payout_latest_pct = None
    if years and years[-1][1] > 0 and years[-1][2] is not None and years[-1][2] > 0:
        payout_latest_pct = round(years[-1][1] / years[-1][2] * 100.0, 1)
    div_latest_fy = max(newer) if newer else (years[-1][0] if years and years[-1][1] > 0 else None)

    # The grade's dividend part is the record only (GR9): paying years, payout
    # and growth. The yield moves with the price, so it stays out (p5_yield is
    # still reported for the lists and the price read).
    score = (m2 * 0.35 + m4 * 0.30 + m1 * 0.15) / 0.80
    return score, {"p5_dps_cagr": m1, "p5_consist": m2, "p5_yield": m3, "p5_payout": m4,
                   "div_yield_pct": div_yield_pct,
                   "payout_latest_pct": payout_latest_pct,
                   "div_latest_fy": div_latest_fy,
                   "div_latest_dps": round(latest_dps, 2) if latest_dps else None,
                   # None when unknown OR when the sentinel fired (a % of a loss is not a number)
                   "payout_pct": round(payout_pct, 1) if payout_pct is not None and payout_pct < 999 else None}


# ---------------------------------------------------------------------------
# Scores: precomputed snapshot in MongoDB, read behind a locked in-process cache
# ---------------------------------------------------------------------------
#
# The five-pillar score for ~600 companies is expensive to compute (full table
# scans + per-company pandas). It is now computed once by a daily job
# (`python main.py compute-scores`, hooked into `scrape-all`) and persisted to
# the `scores_snapshot` collection. API requests only READ that snapshot.
#
# `build_scores_df()` keeps a short in-process cache of the loaded snapshot and
# guards the (re)load with a lock so a burst of concurrent requests after TTL
# expiry triggers exactly ONE reload instead of N simultaneous rebuilds — the
# original cause of the stepwise memory climb to OOM.

_SNAPSHOT_COLLECTION = "scores_snapshot"
_scores_cache: dict = {"df": None, "at": 0.0}
_SCORES_TTL = 300  # seconds — in-process cache of the snapshot read
_scores_lock = threading.RLock()


def _records_for_storage(df: pd.DataFrame) -> list[dict]:
    """Convert a scores DataFrame to BSON-safe dicts (numpy -> native, NaN -> None)."""
    out: list[dict] = []
    for raw in df.to_dict("records"):
        rec: dict = {}
        for k, v in raw.items():
            if isinstance(v, np.generic):
                v = v.item()
            if isinstance(v, float) and math.isnan(v):
                v = None
            rec[k] = v
        out.append(rec)
    return out


def _store_snapshot(df: pd.DataFrame) -> None:
    """Persist scored rows to MongoDB so API requests only READ them."""
    if df.empty:
        return
    col = get_db()[_SNAPSHOT_COLLECTION]
    existing = {ix["name"] for ix in col.list_indexes()}
    if "trading_code_1" not in existing:
        col.create_index([("trading_code", ASCENDING)], unique=True, name="trading_code_1")

    now = datetime.now(timezone.utc)
    records = _records_for_storage(df)
    # ReplaceOne (not $set) so the stored doc mirrors the computed row exactly —
    # a renamed/removed sub-metric would otherwise linger in old docs forever
    # and resurface as a stale DataFrame column on reload.
    ops = [
        ReplaceOne(
            {"trading_code": r["trading_code"]},
            {**r, "computed_at": now},
            upsert=True,
        )
        for r in records if r.get("trading_code")
    ]
    if ops:
        col.bulk_write(ops, ordered=False)
    # Drop any company that is no longer in the scored universe.
    live_codes = [r["trading_code"] for r in records if r.get("trading_code")]
    col.delete_many({"trading_code": {"$nin": live_codes}})


def _load_snapshot_df() -> pd.DataFrame:
    """Read the precomputed scores snapshot back into a DataFrame."""
    docs = list(get_db()[_SNAPSHOT_COLLECTION].find({}, {"_id": 0, "computed_at": 0}))
    return pd.DataFrame(docs) if docs else pd.DataFrame()


def compute_and_store_scores() -> pd.DataFrame:
    """Run the full pipeline from raw collections and persist to scores_snapshot.

    The ONLY place the heavy pandas computation runs: the daily `compute-scores`
    CLI job and the self-healing fallback below. Returns the computed frame."""
    # The previous published scores: their band is yesterday's group, which
    # grade_rules.group_for settles today's against.
    try:
        prev_df = _load_snapshot_df()
        prev = ({r["trading_code"]: r.get("score") for r in prev_df.to_dict("records")}
                if prev_df is not None and not prev_df.empty else None)
    except Exception:  # noqa: BLE001 — settling refines, never blocks
        prev = None
    df = _compute_scores_df(prev_scores=prev)
    try:
        _store_snapshot(df)
    except Exception as e:  # storing is best-effort; never break the caller
        logger.warning("scores snapshot store failed: %s", e)
    return df


def invalidate_scores_cache() -> None:
    """Recompute scores so a DB change (admin adjustment / manual refresh) is
    immediately visible, then refresh the in-process cache. Single-flighted."""
    global _scores_cache
    from backend.services.db_service import cache_stamp, clear_all_caches
    with _scores_lock:
        df = compute_and_store_scores()
        # Everything built on the old scores (signals, the recommendation pool,
        # research …) is kept while its data is unchanged, so a recompute must
        # say it changed: clear first, then stamp the new frame as current.
        clear_all_caches()
        _scores_cache = {"df": df, "at": time.time(), "stamp": cache_stamp()}
    # Signals derive from scores — drop their cache too (lazy import: the
    # signal service imports build_scores_df from this module).
    try:
        from backend.services.signal_service import invalidate_signal_cache
        invalidate_signal_cache()
    except Exception:  # noqa: BLE001 — cache hygiene must never break a refresh
        pass


def reload_after_scrape() -> None:
    """Make a fresh scrape visible without recomputing in the web process.

    `scrape-all` already computed and stored the snapshot; this drops every
    in-process cache (scores frame, signals, prices, market state, …) so the next
    request reads the new data instead of a pre-scrape copy that the frontend's
    tag purge would otherwise re-cache for a day."""
    global _scores_cache
    from backend.services.db_service import clear_all_caches

    with _scores_lock:
        _scores_cache = {"df": None, "at": 0.0}
    clear_all_caches()


def build_scores_df() -> pd.DataFrame:
    """Return the scored DataFrame for all companies (reads the precomputed snapshot).

    Cheap snapshot read behind a short in-process TTL cache; the reload is
    single-flighted with a lock so concurrent post-expiry requests cause one
    reload, not N. Self-heals by computing + persisting once if no snapshot
    exists yet (fresh deploy or before the first daily job)."""
    global _scores_cache
    from backend.services.db_service import cache_stamp, entry_current, sync_data_mark

    sync_data_mark()   # a recompute whose refresh call never arrived

    def _current(entry) -> bool:
        # The snapshot changes only when scores are recomputed, and every
        # recompute clears the caches: keep it until then (or a new Dhaka day /
        # the safety limit), not just for its 5-minute timer — each re-read is
        # ~10 MB from Atlas (db_service.KEEP_UNCHANGED_SECONDS).
        return (entry["df"] is not None and "stamp" in entry
                and entry_current(entry["at"], entry["stamp"], _SCORES_TTL, True,
                                  reads_prices=False))

    if _current(_scores_cache):
        return _scores_cache["df"]
    with _scores_lock:
        if _current(_scores_cache):
            return _scores_cache["df"]
        stamp = cache_stamp()
        df = _load_snapshot_df()
        if df.empty:
            df = compute_and_store_scores()
        _scores_cache = {"df": df, "at": time.time(), "stamp": stamp}
        return df


def _reference_year(data_max_year: Optional[int], fin_max_year: Optional[int],
                    today: Optional[datetime] = None) -> Optional[int]:
    """The fiscal year every company is expected to have reported by now — the
    anchor the staleness multiplier measures `data_age_years` against.

    Calendar-driven: from July onward the reference is the current year (the
    June-FY crowd has filed, and December-FY companies filed the previous year
    by April); January–June it is the previous year. Companies whose latest
    report is one year behind the reference are within tolerance; two or more
    behind are stale.

    Why not simply the freshest year seen in the data (the old rule): that hung
    the multiplier for 49 companies on whether a couple of March-FY names had
    filed yet — one early or mis-parsed row moved a ×0.8 on or off for everyone.
    The data maximum is only used (a) in backtests, where `fin_max_year` defines
    "now", and (b) as a guard when the scrape itself has fallen two or more
    years behind the calendar, so our own stale data never penalizes the market.
    """
    if data_max_year is None:
        return None
    if fin_max_year is not None:
        return data_max_year
    today = today or datetime.now(timezone.utc)
    calendar_ref = today.year if today.month >= 7 else today.year - 1
    return calendar_ref if data_max_year >= calendar_ref - 1 else data_max_year


def _compute_scores_df(
    prices_override: Optional[dict] = None,
    fin_max_year: Optional[int] = None,
    prev_scores: Optional[dict] = None,
) -> pd.DataFrame:
    """Pure scoring compute over the current DB snapshot.

    Backtest hooks (both default None -> production behaviour is unchanged):
      * ``prices_override`` — a {code: {"ltp": float}} map to score against
        instead of today's latest prices (used to value the universe as-of a
        past date).
      * ``fin_max_year`` — drop every financial/extended-financial row for a
        fiscal ``year`` greater than this, so scores reflect only the reports
        knowable at a past date (removes fundamental look-ahead). Staleness is
        derived from the freshest *surviving* report, so it auto-adjusts.
    """
    db = get_db()

    # Build set of codes to exclude from DSEF scoring: hard-excluded (bonds/debentures/etc.)
    # plus mutual funds (they report NAV, not EPS/ROE, so the formula doesn't apply).
    excluded_codes = {
        d["trading_code"]
        for d in db.companies.find(
            {"$or": [{"excluded": True}, {"is_mutual_fund": True}]},
            {"trading_code": 1, "_id": 0},
        )
    }

    companies = {
        d["trading_code"]: d
        for d in db.companies.find(
            {"excluded": {"$ne": True}, "is_mutual_fund": {"$ne": True}},
            {
                "trading_code": 1, "total_shares": 1, "face_value": 1,
                "market_category": 1, "sector": 1, "_id": 0,
                "listing_year": 1, "total_loan_mn": 1, "reserve_surplus_mn": 1,
                "stock_dividends": 1,
            },
        )
    }

    fin_docs = list(db.financials.find(
        {"trading_code": {"$nin": list(excluded_codes)}}, {"_id": 0}
    ))
    if not fin_docs:
        return pd.DataFrame()

    # A full year the company has reported in its dividend notice but DSE's
    # audited table doesn't carry yet becomes a provisional row (notices.py), so
    # the score moves on results day rather than weeks later. Skipped in
    # backtests: news posts carry no fiscal-year filter.
    if fin_max_year is None:
        try:
            from backend.services.notices import load_annual_results, load_ledger_cash, provisional_fin_row
            audited_by_code: dict[str, list[dict]] = {}
            for d in fin_docs:
                audited_by_code.setdefault(d["trading_code"], []).append(d)
            ledger_cash = load_ledger_cash()
            for code, annual in load_annual_results().items():
                if code in excluded_codes or code not in companies:
                    continue
                prow = provisional_fin_row(annual, audited_by_code.get(code, []),
                                           (ledger_cash.get(code) or {}).get(annual["fy"]))
                if prow:
                    fin_docs.append({"trading_code": code, **prow})
        except Exception as e:  # noqa: BLE001 — the notice refines, never blocks
            logger.warning("provisional yearly figures unavailable for scoring: %s", e)

    fin_df = pd.DataFrame(fin_docs).sort_values(["trading_code", "year"])
    if fin_max_year is not None and "year" in fin_df.columns:
        fin_df = fin_df[fin_df["year"] <= fin_max_year]
        if fin_df.empty:
            return pd.DataFrame()
    if "eps_cont_basic" in fin_df.columns:
        fin_df["eps"] = fin_df["eps_cont_basic"].combine_first(fin_df.get("eps_basic"))
    elif "eps_basic" in fin_df.columns:
        fin_df["eps"] = fin_df["eps_basic"]
    else:
        fin_df["eps"] = float("nan")

    # Group financials by code once. fin_df is already sorted by
    # [trading_code, year], so each group is year-ascending and tail(5) is the
    # last 5 years — identical to the old per-company filter+sort, but O(n)
    # total instead of an O(n) boolean scan repeated for each of ~600 companies.
    fin_by_code: dict[str, list[dict]] = {
        code: bonus_adjust_rows(g.tail(5).to_dict("records"),
                                (companies.get(code) or {}).get("total_shares"))
        for code, g in fin_df.groupby("trading_code", sort=False)
    }
    # Every year as stored (not bonus-adjusted): the fair price reads them as
    # the stock page does (fair_value.estimate_fair_value adjusts them itself).
    fin_raw_by_code: dict[str, list[dict]] = {
        code: g.to_dict("records") for code, g in fin_df.groupby("trading_code", sort=False)
    }

    ext_docs = list(db.company_financials_ext.find(
        {"trading_code": {"$nin": list(excluded_codes)}}, {"_id": 0}
    ))
    if fin_max_year is not None:
        ext_docs = [d for d in ext_docs
                    if d.get("year") is not None and d["year"] <= fin_max_year]
    ext_by_code: dict[str, list] = {}
    for doc in ext_docs:
        ext_by_code.setdefault(doc["trading_code"], []).append(doc)
    for code in ext_by_code:
        ext_by_code[code].sort(key=lambda x: x["year"])

    # Reference year = freshest report across all companies. Companies whose
    # latest report lags this by 2+ years get a staleness multiplier on score.
    _candidate_years: list[int] = []
    try:
        if "year" in fin_df.columns:
            _yser = fin_df["year"].dropna()
            if not _yser.empty:
                _candidate_years.append(int(_yser.max()))
    except Exception:
        pass
    for _rows in ext_by_code.values():
        if _rows:
            _y = _rows[-1].get("year")
            if _y is not None:
                try:
                    _candidate_years.append(int(_y))
                except Exception:
                    pass
    data_max_year: Optional[int] = max(_candidate_years) if _candidate_years else None
    latest_market_year: Optional[int] = _reference_year(data_max_year, fin_max_year)

    # Group each company's latest size by sector for within-sector ranking:
    # revenue, and for banks / NBFIs total assets (net interest income, used
    # until 2026-11-05, leaves out a bank's treasury-bill income — CITYBANK
    # ranked 22nd of 28 banks on it and 4th of 31 on assets).
    size_by_sector: dict[str, list[tuple[str, float, int]]] = {}
    for code, rows in ext_by_code.items():
        sector = (companies.get(code, {}).get("sector") or "").strip()
        is_fin = normalize_sector(sector) in ("BANK", "NBFI")
        for row in reversed(rows):
            rv = _lender_size(row) if is_fin else _effective_revenue(row)
            if rv:
                yr = row.get("year")
                size_by_sector.setdefault(sector, []).append(
                    (code, rv, int(yr) if yr is not None else 0))
                break
    sector_rank_score = _sector_rank_scores(size_by_sector)

    prices = load_latest_prices() if prices_override is None else prices_override
    # The market's latest trading day: a share with no trade in NO_TRADE_DAYS
    # isn't graded (DT5: the five merged Islamic banks kept a 2025 price).
    market_day = max((str(p.get("date"))[:10] for p in prices.values() if p.get("date")), default=None)
    caps_by_code = grade_caps(db, set(companies)) if fin_max_year is None else {}

    # Admin manual score adjustments (percentage). Loaded once per scoring rebuild;
    # cache is invalidated by score_adjustments_service on every write.
    try:
        adjustments_map = {
            d["trading_code"]: float(d.get("pct", 0))
            for d in db.score_adjustments.find({}, {"trading_code": 1, "pct": 1, "_id": 0})
        }
    except Exception:
        adjustments_map = {}

    # Cash dividend % per fiscal year from the news ledger, used by pillar 5 only
    # to fill a blank dividend cell in the audited table. Interim + final for the
    # same period-end year are summed (DSE's table shows the year's total).
    # The fiscal year comes from the company's own year-end month (an interim for
    # the quarter to Sep 2025 is MARICO's FY2026), and a year counts as complete
    # only once its final is declared (utils/dividend_years.py) — so GP's FY2026
    # interim no longer stands in for a whole year's dividend.
    ledger_by_code: dict[str, dict[int, float]] = {}
    ledger_complete_by_code: dict[str, set[int]] = {}
    ye_month_by_code: dict[str, Optional[int]] = {}
    try:
        rows = list(db.dividend_declarations.find(
            {"cash_pct": {"$ne": None}, "period_end": {"$ne": None}},
            {"trading_code": 1, "period_end": 1, "cash_pct": 1, "dividend_type": 1,
             "title": 1, "_id": 0},
        ))
        for lcode, lrows in group_by_code(rows).items():
            ye_month_by_code[lcode] = year_end_month(own_rows(lrows))
            for fy, slot in ledger_years(lrows).items():
                if fin_max_year is not None and fy > fin_max_year:
                    continue  # backtest: a declaration not yet knowable
                ledger_by_code.setdefault(lcode, {})[fy] = slot["cash_pct"]
                if slot["complete"]:
                    ledger_complete_by_code.setdefault(lcode, set()).add(fy)
    except Exception as e:  # noqa: BLE001 — the ledger is a fill-in, never a blocker
        logger.warning("dividend ledger unavailable for scoring: %s", e)
        ledger_by_code, ledger_complete_by_code = {}, {}

    # Latest quarterly report per company (TTM EPS, latest NAV, this-year trend).
    # Skipped in backtests: news posts carry no fiscal-year filter, so they would
    # leak results that were not yet public.
    interim_by_code: dict[str, dict] = {}
    if fin_max_year is None:
        try:
            raw_interims = load_interims()
            for code, raw in raw_interims.items():
                f = interim_facts(raw, fin_by_code.get(code, []))
                if f:
                    interim_by_code[code] = f
        except Exception as e:  # noqa: BLE001 — interim data refines, never blocks
            logger.warning("interim results unavailable for scoring: %s", e)

    def _effective_eps_nav(code: str) -> tuple[Optional[float], Optional[float], str]:
        """(EPS, NAV, basis) the price is judged against: TTM + latest interim NAV
        when a quarterly report is newer than the audited year, else the latest
        audited year, whatever its sign."""
        rows = fin_by_code.get(code, [])
        eps_v = next((float(r["eps"]) for r in reversed(rows)
                      if not _is_nanish(r.get("eps"))), None)
        nav_v = next((float(r["nav_per_share"]) for r in reversed(rows)
                      if not _is_nanish(r.get("nav_per_share"))), None)
        basis = "fy"
        f = interim_by_code.get(code)
        if f:
            if f.get("ttm_eps") is not None:
                eps_v, basis = float(f["ttm_eps"]), "ttm"
            if f.get("nav") is not None:
                nav_v = float(f["nav"])   # latest, whatever its sign
        return eps_v, nav_v, basis

    # Pre-compute sector P/E and P/B values keyed by code so the per-company median
    # can exclude the company itself (otherwise a small sector's median is biased toward self).
    #
    # Peers (2026-11-04, audit GR4): Z shares stay out (a near-zero EPS gives a
    # P/E in the hundreds), DSE's "Miscellaneous" is not a sector, and a sector
    # needs SECTOR_MIN_PEERS others to have a median at all — else the market's
    # median stands in. Miscellaneous's median P/E was 120.6 and Ceramics had one
    # profitable peer (136), so BSC and BERGERPBL scored a full 10 on "cheap
    # against its industry".
    sector_pes: dict[str, list[tuple[str, float]]] = {}
    sector_pbs: dict[str, list[tuple[str, float]]] = {}
    market_pes: list[tuple[str, float]] = []
    market_pbs: list[tuple[str, float]] = []
    for code, comp in companies.items():
        sector = comp.get("sector", "") or ""
        p = (prices.get(code) or {}).get("ltp")
        if not p or p <= 0:
            continue
        if (comp.get("market_category") or "").strip().upper() == "Z":
            continue
        # Same EPS / NAV the company itself is judged on — a loss-maker has no P/E
        # and must not enter the sector median on a stale positive figure.
        eps_v, nav_v, _ = _effective_eps_nav(code)
        own_sector = sector if sector and sector not in NO_PEER_SECTORS else None
        if eps_v is not None and eps_v > 0:
            market_pes.append((code, p / eps_v))
            if own_sector:
                sector_pes.setdefault(own_sector, []).append((code, p / eps_v))
        if nav_v is not None and nav_v > 0:
            market_pbs.append((code, p / nav_v))
            if own_sector:
                sector_pbs.setdefault(own_sector, []).append((code, p / nav_v))

    def _sector_median_excluding(pairs: list[tuple[str, float]], exclude_code: str,
                                 market: list[tuple[str, float]]) -> Optional[float]:
        return peer_median(pairs, exclude_code, market)

    rows = []
    for code, comp in companies.items():
        pday = str((prices.get(code) or {}).get("date") or "")[:10]
        if market_day and pday:
            try:
                gap = (datetime.fromisoformat(market_day) - datetime.fromisoformat(pday)).days
            except ValueError:
                gap = 0
            if gap > NO_TRADE_DAYS:
                logger.info("%s: no trade since %s — not graded", code, pday)
                continue
        ltp    = (prices.get(code) or {}).get("ltp")
        shares = comp.get("total_shares")
        face   = comp.get("face_value")
        cat    = (comp.get("market_category") or "").strip().upper()
        sector = comp.get("sector", "") or ""
        mcap_mn = (ltp * shares / 1e6) if ltp and shares and shares > 0 else None

        fin_rows = fin_by_code.get(code, [])
        ext_rows_all = ext_by_code.get(code, [])
        ext_last5    = ext_rows_all[-5:]

        sector_class = normalize_sector(sector)
        is_financial = sector_class in ("BANK", "NBFI")
        is_insurance = sector_class == "INSURANCE"
        # Sector medians computed *excluding the current company* so its own valuation
        # doesn't pull the comparison toward itself in small sectors.
        sect_pe_for_self = _sector_median_excluding(sector_pes.get(sector, []), code, market_pes)
        sect_pb_for_self = _sector_median_excluding(sector_pbs.get(sector, []), code, market_pbs)

        ifacts = interim_by_code.get(code)
        eff_eps, eff_nav, eps_basis = _effective_eps_nav(code)

        p1, sub1 = _a2_pillar1(fin_rows, ext_last5, is_financial)
        # This year's operating cash per share: the latest quarter's, else the
        # full year in a notice newer than the audited table (FEKDIL FY2026
        # NOCFPS -3.40) — the same "burning cash now" cap either way.
        latest_fin = fin_rows[-1] if fin_rows else {}
        now_nocfps = (ifacts or {}).get("nocfps_cum")
        if ifacts is None and latest_fin.get("provisional") is True and not _is_nanish(latest_fin.get("nocfps")):
            now_nocfps = float(latest_fin["nocfps"])
        p2, sub2 = _a2_pillar2(ext_last5, is_financial, is_insurance, interim_nocfps=now_nocfps,
                               lender_nav=(eff_nav, comp.get("total_shares")),
                               dse_loan_mn=comp.get("total_loan_mn"))
        # Loan load from DSE's company page caps Financial Health for industrials
        # (see DEBT_OVER_* above) so "Strong money health" can't sit beside loans
        # bigger than the company's savings or its market value.
        loan_mn, loan_from = effective_loan_mn(comp.get("total_loan_mn"), ext_last5, latest_market_year,
                                               applies=not (is_financial or is_insurance))
        debt = debt_load(loan_mn, comp.get("reserve_surplus_mn"), mcap_mn)
        if is_financial or is_insurance:
            debt["debt_level"] = None
        elif debt["debt_level"] == "over_mcap":
            p2 = min(p2, DEBT_OVER_MCAP_P2_CAP)
        elif debt["debt_level"] == "over_reserve":
            p2 = min(p2, DEBT_OVER_RESERVE_P2_CAP)
        p3, sub3 = _a2_pillar3(code, ext_last5, sector_rank_score, is_financial, is_insurance)
        # Cheap-for-a-reason: mildly discount the valuation reward when EPS is volatile.
        eps_stability = sub1.get("eps_stability", 1.0)
        p4_vol_damp = 1.0 - 0.5 * (1.0 - eps_stability)
        p4, sub4 = _a2_pillar4(fin_rows, ltp, sect_pe_for_self, sect_pb_for_self, vol_damp=p4_vol_damp,
                               eps_override=eff_eps if eps_basis == "ttm" else None,
                               nav_override=(ifacts or {}).get("nav"),
                               ye_month=ye_month_by_code.get(code) or (12 if (is_financial or is_insurance) else 6))
        p5, sub5 = _a2_pillar5(fin_rows, ltp, face, is_financial,
                               ledger_cash_pct=ledger_by_code.get(code),
                               ledger_complete=ledger_complete_by_code.get(code))

        # A part with no figures at all counts as the middle (EMPTY_PART_SCORE),
        # neither 0 nor left out: insurers' only "revenue" line is junk (DT6),
        # so their business strength can't be measured — 0 dropped them 12-20
        # points, leaving it out lifted them to the top of the market on
        # profit and dividends alone. Profit and dividend stay as scored:
        # absence there is the signal.
        p2_g = p2 if sub2.get("p2_coverage", 0.0) > 0 else EMPTY_PART_SCORE
        p3_g = p3 if sub3.get("p3_coverage", 0.0) > 0 else EMPTY_PART_SCORE
        final = (p1 * GRADE_WEIGHTS["p1"] + p2_g * GRADE_WEIGHTS["p2"] + p3_g * GRADE_WEIGHTS["p3"]
                 + p5 * GRADE_WEIGHTS["p5"]) / sum(GRADE_WEIGHTS.values())

        # Staleness — penalize companies that haven't filed financials in 2+ years.
        # Year source: max(financials.year, ext_financials.year). Reference year is
        # the freshest report seen across the whole market (latest_market_year).
        fin_last_year = fin_rows[-1].get("year") if fin_rows else None
        ext_last_year = ext_last5[-1].get("year") if ext_last5 else None
        _years_for_self: list[int] = []
        for _y in (fin_last_year, ext_last_year):
            if _y is None:
                continue
            if isinstance(_y, float) and math.isnan(_y):
                continue
            try:
                _years_for_self.append(int(_y))
            except (TypeError, ValueError):
                pass
        last_reported_year: Optional[int] = max(_years_for_self) if _years_for_self else None
        data_age_years: Optional[int] = (
            (latest_market_year - last_reported_year)
            if (latest_market_year is not None and last_reported_year is not None)
            else None
        )
        if data_age_years is None or data_age_years <= 1:
            stale_mult = 1.0
        elif data_age_years == 2:
            stale_mult = 0.80
        elif data_age_years == 3:
            stale_mult = 0.50
        else:
            stale_mult = 0.25
        stale_data = stale_mult < 1.0

        # Market-category multiplier — Z-category is the canonical DSE value trap
        # (see _CATEGORY_MULT). Applied like the staleness multiplier, so tier
        # ordering within a category is preserved.
        cat_mult = _CATEGORY_MULT.get(cat, _CATEGORY_MULT_DEFAULT)

        base_score_100 = final * 10
        adj_pct = adjustments_map.get(code, 0.0)
        adjusted_score_100 = base_score_100 * (1 + adj_pct / 100.0) * stale_mult * cat_mult
        # Clamp to [0, 100] — UI and tier thresholds assume this range.
        adjusted_score_100 = max(0.0, min(100.0, adjusted_score_100))
        raw_score_100 = adjusted_score_100
        # The group by rule (grade_rules, user decision 2026-11-05): the four
        # checks decide it, serious problems override (one → Mixed at best,
        # two → Mostly weak), settled against yesterday's group. The 75/60/45
        # lines no longer decide anything: the score is held inside its
        # group's band and only orders companies within a group (the
        # category / staleness multipliers above still order them — a Z
        # company sits below a clean one in the same group).
        cap_keys = list(caps_by_code.get(code) or [])
        if debt["debt_level"] == "over_mcap":
            cap_keys.append("loans")
        # A grade needs figures: under THIN_DATA_COMPLETENESS of the finances
        # and business data, "strong" can't be said (BNIPLC, ASIATICLAB at 34%).
        # Insurers have no usable sales line (DT6), so business strength is
        # not-applicable for them here, not missing — else every insurer was held.
        if is_insurance:
            completeness_now = ((0.30 * sub1.get("p1_coverage", 0.0) + 0.20 * sub2.get("p2_coverage", 0.0)) / 0.50)
        else:
            completeness_now = ((0.30 * sub1.get("p1_coverage", 0.0) + 0.20 * sub2.get("p2_coverage", 0.0)
                                 + 0.20 * sub3.get("p3_coverage", 0.0)) / 0.70)
        loss_now = eff_eps is not None and not _is_nanish(eff_eps) and float(eff_eps) <= 0
        problems = grade_rules.problem_keys(
            cap_keys, loss_now=loss_now, old_accounts=stale_data,
            z_category=(cat == "Z"), thin_data=completeness_now < THIN_DATA_COMPLETENESS)
        check_vals = grade_rules.check_values({
            "p1_biz": p1, "p2_health": p2, "p3_moat": p3, "p5_div": p5,
            "p2_coverage": sub2.get("p2_coverage"), "p3_coverage": sub3.get("p3_coverage")})
        prev_group = None
        if prev_scores and prev_scores.get(code) is not None and not _is_nanish(prev_scores.get(code)):
            prev_group = tier_key(float(prev_scores[code]))
        group = grade_rules.group_for(check_vals, problems, prev_group)
        adjusted_score_100 = grade_rules.held_score(adjusted_score_100, group)

        # Fraction of the renormalizable pillar weight (P1-P3) backed by data —
        # surfaced so downstream views can qualify claims about thin-data names.
        data_completeness = round(
            (0.30 * sub1.get("p1_coverage", 0.0)
             + 0.20 * sub2.get("p2_coverage", 0.0)
             + 0.20 * sub3.get("p3_coverage", 0.0)) / 0.70,
            3,
        )

        fy_eps = next((float(r["eps"]) for r in reversed(fin_rows)
                       if not _is_nanish(r.get("eps"))), None)
        fy_eps_year = next((int(r["year"]) for r in reversed(fin_rows)
                            if not _is_nanish(r.get("eps")) and r.get("year") is not None), None)
        curr_eps = eff_eps

        # Point-in-time ROE (%) for the peer table: latest audited EPS / NAV per
        # share (the same basis as P1's ROE), Amarstock only as the fallback.
        roe_pct: Optional[float] = None
        _roe_vals, _ = _roe_series(fin_rows[-1:])
        if _roe_vals:
            roe_pct = round(_roe_vals[-1], 1)
        elif ext_last5:
            _np = ext_last5[-1].get("net_profit")
            _eq = ext_last5[-1].get("total_equity")
            if _np is not None and _eq and not _is_nanish(_np) and not _is_nanish(_eq) and float(_eq) > 0:
                roe_pct = round(float(_np) / float(_eq) * 100, 1)

        # Data freshness: a dividend declared for a fiscal year the audited table
        # does not have yet (WALTONHIL: FY2026 dividend, EPS still FY2025).
        # Only a year whose final is out: an interim says nothing about the
        # audited table being behind (GP's FY2026 is still running).
        done_years = [y for y in (ledger_complete_by_code.get(code) or ()) if y]
        newer_dividend_fy = max(done_years) if done_years else None
        if newer_dividend_fy is not None and (fy_eps_year is None or newer_dividend_fy <= fy_eps_year):
            newer_dividend_fy = None
        if newer_dividend_fy is not None:
            logger.info("%s: FY%s dividend declared but audited EPS ends at FY%s",
                        code, newer_dividend_fy, fy_eps_year)

        row = {
            "trading_code": code,
            "sector":       sector,
            "market_cat":   cat,
            "ltp":          ltp,
            "mcap_mn":      mcap_mn,
            "score":          adjusted_score_100,   # held_score: 1 decimal, 2 when held at an edge
            "raw_score":      round(raw_score_100, 1),
            # Serious problems that held the group below what its checks say
            # (kept under the old name for readers of the cap).
            "grade_cap":      grade_rules.held_back_by(check_vals, problems, group) or None,
            # The rules behind the group: each check's word, every serious
            # problem, and the group the checks alone give.
            "grade_checks":   grade_rules.check_words(check_vals),
            "grade_problems": problems or None,
            "checks_group":   grade_rules.checks_group(check_vals),
            "base_score":     round(base_score_100, 1),
            "adjustment_pct": adj_pct if adj_pct else 0.0,
            "category_mult":  cat_mult,
            "data_completeness": data_completeness,
            # `eps` is what the price is judged on (TTM when a newer quarterly
            # report exists — see eps_basis); fy_eps is the latest audited year.
            "eps":          curr_eps,
            "eps_basis":    eps_basis,
            "fy_eps":       fy_eps,
            "fy_eps_year":  fy_eps_year,
            "nav_ps":       eff_nav,
            "roe_pct":      roe_pct,
            "listing_year": comp.get("listing_year"),
            # Latest quarterly report (None when there is none newer than the audited year)
            "interim_label_en":     (ifacts or {}).get("label_en"),
            "interim_label_bn":     (ifacts or {}).get("label_bn"),
            "interim_period_end":   (ifacts or {}).get("period_end"),
            "interim_months":       (ifacts or {}).get("months"),
            "interim_eps_cum":      (ifacts or {}).get("eps_cum"),
            "interim_eps_cum_prev": (ifacts or {}).get("eps_cum_prev"),
            "interim_eps_yoy_pct":  (ifacts or {}).get("eps_cum_yoy_pct"),
            "interim_q_yoy_pct":    (ifacts or {}).get("eps_q_yoy_pct"),
            # The latest quarter alone, this year and last (the Buy List reads the
            # change only when last year's quarter was big enough to compare).
            "interim_eps_q":        (ifacts or {}).get("eps_q"),
            "interim_eps_q_prev":   (ifacts or {}).get("eps_q_prev"),
            "interim_nocfps":       (ifacts or {}).get("nocfps_cum"),
            "interim_nocfps_prev":  (ifacts or {}).get("nocfps_cum_prev"),
            "interim_nav":          (ifacts or {}).get("nav"),
            "interim_nav_date":     (ifacts or {}).get("nav_date"),
            "loan_mn":              loan_mn,
            "loan_from":            loan_from,
            "loan_to_reserve":      debt["loan_to_reserve"],
            "loan_to_mcap":         debt["loan_to_mcap"],
            "debt_level":           debt["debt_level"],
            "newer_dividend_fy":    newer_dividend_fy,
            # Its year-end month (6 = June): the fair-value estimate matches its
            # year-end P/Es with the market's at the same month (fair_context).
            "ye_month":             ye_month_by_code.get(code) or (12 if (is_financial or is_insurance) else 6),
            "sector_median_pe": round(sect_pe_for_self, 2) if sect_pe_for_self is not None else None,
            "sector_median_pb": round(sect_pb_for_self, 2) if sect_pb_for_self is not None else None,
            "p1_biz":       round(p1, 2),
            "p2_health":    round(p2, 2),
            "p3_moat":      round(p3, 2),
            "p4_val":       round(p4, 2),
            "p5_div":       round(p5, 2),
            "last_reported_year": last_reported_year,
            "data_age_years":     data_age_years,
            "stale_data":         stale_data,
        }
        row.update(sub1)
        row.update(sub2)
        row.update(sub3)
        row.update(sub4)
        row.update(sub5)
        rows.append(row)

    _fair_price_pass(rows, fin_raw_by_code, companies,
                     backtest=prices_override is not None or fin_max_year is not None)
    df = pd.DataFrame(rows)
    return df


def _fair_price_pass(rows: list[dict], fin_by_code: dict[str, list[dict]],
                     companies: dict[str, dict], backtest: bool = False) -> None:
    """The valuation score (p4_val) from the fair price (2026-11-22, phase 1).

    It used to be its own reading of the ratios (``_a2_pillar4``: the plain
    own-history medians and sector medians that counted thinly traded shares)
    while the fair price, the "usual price" and the Buy List read the cleaner
    inputs (fair_context) — two price rulers that often disagreed (CITYBANK
    had a Buy beside a price 9% over its usual one). Now the score is where
    today's close sits in the fair price's range (fair_context.p4_on_fair):
    7.0 at the range's low edge, 4.0 at its high edge, and the range is as
    wide as our confidence in it. The ratio score stays as ``p4_ratio`` and is
    the score when there is no fair price, or only one way of working it out
    (``p4_basis`` says which). Runs after every row is scored because the
    market context is read from those rows."""
    from backend.services import fair_context as fc
    from backend.services.fair_value import estimate_fair_value
    from backend.services.fair_value_service import context_for_scoring

    ctx = context_for_scoring(rows, fin_by_code, backtest)
    for row in rows:
        row["p4_ratio"] = row.get("p4_val")
        row["p4_basis"] = "ratios"
        row["p4_cap"] = None
        code = row.get("trading_code")
        ltp = _num(row.get("ltp"))
        try:
            fv = estimate_fair_value({**row, "p4_val": None}, fin_by_code.get(code) or [],
                                     companies.get(code) or {}, ltp,
                                     normalize_sector(row.get("sector") or ""), ctx=ctx)
        except Exception as e:  # noqa: BLE001 — the ratio score stands
            logger.warning("%s: fair price failed: %s", code, e)
            fv = None
        if not fv:
            continue
        centre, half = _num(fv.get("center")), _num(fv.get("half_width"))
        row.update({
            "fair_center": fv.get("center"), "fair_low": fv.get("low"), "fair_high": fv.get("high"),
            "fair_half_width": fv.get("half_width"), "fair_conf": fv.get("confidence"),
            "fair_conf_why": fv.get("confidence_why"), "fair_eps_used": fv.get("eps_used"),
            "fair_methods_n": len(fv.get("methods") or []),
            "fair_thin": bool(fv.get("estimates_disagree")),
            "value_gap_pct": round((1 - ltp / centre) * 100, 1) if ltp and centre else None,
        })
        if fv.get("estimates_disagree") or not ltp or not centre or not half:
            continue  # one way of working it out is not enough to price on
        p4, cap = fc.p4_on_fair(ltp, centre, half, row.get("eps"), fv.get("eps_used"),
                                row.get("div_latest_dps"), row.get("p1_eps_cagr"))
        if p4 is None:
            continue
        row["p4_val"] = round(p4, 2)
        row["p4_basis"] = "fair"
        row["p4_cap"] = cap


def get_company_score_row(trading_code: str) -> Optional[dict]:
    mdf = build_scores_df()
    if mdf.empty:
        return None
    row = mdf[mdf["trading_code"] == trading_code]
    if row.empty:
        return None
    # Ties broken by code, like the ranking page (rank_history) — an unstable
    # sort put 62 tied companies one place off it (audit GR13).
    scored = (mdf[mdf["score"].notna()]
              .sort_values(["score", "trading_code"], ascending=[False, True], kind="mergesort")
              .reset_index(drop=True))
    rank_pos = scored[scored["trading_code"] == trading_code].index
    d = row.iloc[0].to_dict()
    # Convert NaN to None for JSON serialisation
    for k, v in d.items():
        if isinstance(v, float) and math.isnan(v):
            d[k] = None
    d["overall_rank"] = int(rank_pos[0]) + 1 if len(rank_pos) else None
    d["total_scored"] = len(scored)
    # "Only N companies score higher" counts strictly higher scores, not ties.
    own = d.get("score")
    d["higher_count"] = int((scored["score"] > own).sum()) if own is not None else None
    return d
