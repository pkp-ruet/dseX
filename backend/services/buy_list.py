"""
Buy List — the rules, kept pure (no database) so they can be tested. The data
side is ``buy_list_service.py``.

Quality first, price as a label (2026-11-29, user: "we can rely on our fair
price only because it can be wrong. it can be a data point only … our
platform's main focus is helping long term investment … even if a stock like
square pharma is slightly overpriced that time, it will be wise to buy it
rather than a less good stock with fair price"; then "Any Mostly strong",
5 financials, "Wait" shares as their own group, changes after every close, the
portfolio on the same rule). Supersedes the 2026-11-08 → 11-27 list, where a
share joined only when the Buy signal said its price was under the middle of
our fair price.

**Whether a share is on the list is about the company**, judged on years, not
one day. Three questions, every one a yes (``quality_misses``):

1. A strong company, and for a while: mostly strong or better today, and on
   every stored day of the last ``GROUP_DAYS`` trading days (~8 weeks) when
   it joins, so one good report doesn't bring it in.
2. A long record: a profit in at least ``PROFIT_YEARS_MIN`` of its last 10
   years (every year when we have fewer than 10; at least 5 years needed),
   the profit came in as real cash (not "mostly on paper" or "no cash came
   in" in the "Is the profit real?" report; banks, finance companies and
   insurers are not measured there), and cash dividends in at least 4 of its
   last 5 years (a bank or finance company: every year).
3. Nothing seriously wrong: a profit in the latest results, loans under the
   profit it has saved, not in category Z and no serious red flag in the stock
   report (``BLOCK_RED``), in DSE category A, and at least ৳30 lakh traded on a
   normal day (a member stays to ৳20 lakh).

Every company that passes is on the list (2026-12-06, user: "this are also
worth buying company but we are leaving this just because our own sector
cap"; the caps held out 20 of 38 on 3 Dec, 6 of them at a good price, while
three capped-in banks were "Wait" or "in parts"). No cap and no fixed size:
the page groups the shares by business and shows the best
``SHOW_PER_BUSINESS`` of each first, the rest one tap away, and says once
that banks, finance companies and insurers together belong under half of a
portfolio. Order: the label (now · parts · wait), then the most price
checks that say cheap, then the most durable (``durability``). Changes after
every close. A member that only trades too little one day (``SOFT_MISSES``)
stays one more close "on grace"; anything else takes it off at once.

**How to buy it today is about the price**, read three ways because any one
of them can be wrong (``price_label``):

* our fair range (only when we are fairly sure of it: confidence high or
  medium): under it cheap, over it dear;
* its own usual price for its profit: years of profit now against its usual
  (3+ year-ends): ``PE_CHEAP`` (0.85×) or less cheap, ``PE_DEAR`` (1.25×) or
  more dear;
* the cash it pays: the yield after 10% tax, ``NET_YIELD_CHEAP`` (6%) or more
  cheap, under ``NET_YIELD_DEAR`` (2%) dear.

"Buy now" = two cheap, or one cheap and none dear. "Wait" = two dear, or the
price in the top ``TOP_OF_YEAR`` (90%) of its year unless two say cheap
(a range that still holds a pre-bonus price must not overrule two rulers).
Everything else: "Buy in parts" (spread the buy over a few months). A "Wait"
share stays on the list with the price that ends the wait.

Data behind it (read-only dry run, 29 Nov 2026 data, internal): 37 companies
pass, 18 on the list (8 Buy now, 6 Buy in parts, 4 Wait), 19 strong banks and
insurers held out by the financials cap. Internal tests (Aug 2025 – Oct 2026)
had found strong companies over the middle of their fair range lagging over
6 months; this list is a choice for a longer holding than that history can
test, not a finding.

No performance claims: never add "since it joined" returns.
Bengali sentences use Western digits.
"""
from __future__ import annotations

from datetime import date, timedelta
from typing import Iterable, Optional

from backend.services import research_lists as rl
from backend.services.dividend_safety import dividend_safety
from backend.services.fair_context import FDR_RATE_PCT, FDR_TAX_PCT
from backend.services.tiers import tier_key

_n = rl._n
_r = rl._r

# ---- question 1: a strong company, for a while
GROUP_DAYS = 40            # ~8 weeks of trading days
GROUP_DAYS_SHARE = 0.9     # it must have a stored row on 90% of them
# ---- question 2: a long record
PROFIT_YEARS_WINDOW = 10
PROFIT_YEARS_MIN = 8       # of the last 10 (every year when fewer are stored)
PROFIT_YEARS_FLOOR = 5     # fewer stored years than this: not enough record
CASH_YEARS = 5             # dividend record window
CASH_MISSES = 1            # years without cash allowed in it (lenders: 0)
CASH_YEARS_FLOOR = 3       # fewer recorded years than this: not enough record
PAPER_PROFIT = frozenset({"paper", "none", "loss"})
# ---- question 3: nothing seriously wrong
TRADE_JOIN_MN = 3.0        # ৳30 lakh on a normal day (the middle day of 30) to join ...
TRADE_LEAVE_MN = 2.0       # ... ৳20 lakh to stay
BLOCK_RED = frozenset({"audit", "factory", "losses", "loans", "category", "stale", "late"})
# ---- the list
SHOW_PER_BUSINESS = 3      # the page shows this many of a business, the rest on a tap
NEXT_DAYS = 14             # results and dividend dates shown on a share's case
ALMOST_ROWS = 8
# ---- the price label
PE_CHEAP, PE_DEAR = 0.85, 1.25
NET_YIELD_CHEAP, NET_YIELD_DEAR = 6.0, 2.0
DIV_TAX_PCT = 10.0
TOP_OF_YEAR = 90.0
OWN_PE_MIN_YEARS = 3

_STRONG = ("good", "excellent")
_FINANCIAL = {"BANK", "NBFI", "INSURANCE"}
_LENDERS = {"BANK", "NBFI"}

# Which question each miss belongs to (the page's "Close, not yet" tags).
MISS_QUESTION = {"group": 1, "weeks": 1, "profit_years": 2, "cash": 2, "dividends": 2,
                 "loss": 3, "loans": 3, "serious": 3, "category": 3, "trading": 3}
# A member gets one more close for these (a day's trading can swing back).
SOFT_MISSES = frozenset({"trading"})
# Shown under "Close, not yet": a strong company that misses only one of these.
ALMOST_KEYS = frozenset({"weeks", "trading", "dividends", "cash", "profit_years", "category", "loans"})

LABELS = ("now", "parts", "wait")


def _bi(en: str, bn: str) -> dict:
    return {"en": en, "bn": bn}


def _money(v: Optional[float]) -> str:
    """The site's ``money()``: ৳1,234 from 100, ৳45.6 below."""
    if v is None:
        return ""
    return f"৳{round(v):,}" if abs(v) >= 100 else f"৳{v:.1f}"


def _lakh(mn: float) -> str:
    """৳ million → "৳22 lakh" / "৳1.2 crore"."""
    if mn >= 10:
        return f"৳{mn / 10:.1f} crore"
    return f"৳{round(mn * 10)} lakh"


def _lakh_bn(mn: float) -> str:
    if mn >= 10:
        return f"{mn / 10:.1f} কোটি টাকা"
    return f"{round(mn * 10)} লাখ টাকা"


def round_price(x: Optional[float]) -> Optional[float]:
    """The fair-value estimate's rounding: whole taka from ৳100, one decimal from ৳10."""
    if x is None:
        return None
    if x >= 100:
        return float(round(x))
    if x >= 10:
        return round(x, 1)
    return round(x, 2)


def is_financial(c: dict) -> bool:
    return (c.get("sector_class") or "GENERAL") in _FINANCIAL


def is_lender(c: dict) -> bool:
    return (c.get("sector_class") or "GENERAL") in _LENDERS


def trading_mn(c: dict) -> Optional[float]:
    """৳ million on a normal day: the middle day of the last 30 (the 7-day
    average when the window has no median)."""
    med = _n(c.get("turnover_med30_mn"))
    return med if med is not None else _n(c.get("turnover_mn"))


# ---------------------------------------------------------------------------
# The quality questions
# ---------------------------------------------------------------------------

def strong(c: dict) -> bool:
    return tier_key(_n(c.get("score"))) in _STRONG


def strong_for_weeks(c: dict) -> bool:
    """Question 1, for a newcomer: mostly strong or better on every stored day
    of the last ``GROUP_DAYS`` (``group_days`` = the tiers, ``group_window`` =
    how many days the window has). No history: not yet."""
    days = c.get("group_days")
    window = int(c.get("group_window") or GROUP_DAYS)
    if not days:
        return False
    if len(days) < GROUP_DAYS_SHARE * window:
        return False
    return all(t in _STRONG for t in days)


def profit_years_ok(c: dict) -> bool:
    """Question 2: ``profit_years`` = [years with a profit, years stored] over
    the last ``PROFIT_YEARS_WINDOW``."""
    pos, tot = (c.get("profit_years") or (0, 0))
    if tot < PROFIT_YEARS_FLOOR:
        return False
    need = PROFIT_YEARS_MIN if tot >= PROFIT_YEARS_WINDOW else tot
    return pos >= need


def cash_backed(c: dict) -> bool:
    """Question 2: the profit came in as cash. Banks, finance companies and
    insurers are not measured, and no label is not a miss."""
    if is_financial(c):
        return True
    return (c.get("cash_label") or None) not in PAPER_PROFIT


def cash_record(c: dict) -> tuple[int, int]:
    """(years with a cash dividend, years recorded) in the last ``CASH_YEARS``;
    ``cash_years`` = [[year, cash %], …] (the service fills it)."""
    years = c.get("cash_years") or []
    paid = sum(1 for _y, v in years if (_n(v) or 0) > 0)
    return paid, len(years)


def dividends_ok(c: dict) -> bool:
    paid, recorded = cash_record(c)
    if recorded < CASH_YEARS_FLOOR:
        return False
    allowed = 0 if is_lender(c) else CASH_MISSES
    return recorded - paid <= allowed


def serious(c: dict) -> bool:
    cat = (c.get("cat") or c.get("market_cat") or "").strip().upper()
    return cat == "Z" or bool(set(c.get("red_keys") or []) & BLOCK_RED)


def category_a(c: dict) -> bool:
    return (c.get("cat") or c.get("market_cat") or "").strip().upper() == "A"


def trading_ok(c: dict, member: bool = False) -> bool:
    t = trading_mn(c)
    return t is not None and t >= (TRADE_LEAVE_MN if member else TRADE_JOIN_MN)


def quality_misses(c: dict, member: bool = False) -> list[str]:
    """Every quality part a company fails today, in question order. A member
    no longer needs the 8 weeks (only today's group)."""
    out = []
    if not strong(c):
        out.append("group")
    elif not member and not strong_for_weeks(c):
        out.append("weeks")
    if not profit_years_ok(c):
        out.append("profit_years")
    if not cash_backed(c):
        out.append("cash")
    if not dividends_ok(c):
        out.append("dividends")
    if (_n(c.get("eps")) or 0) <= 0:
        out.append("loss")
    if c.get("debt_level") in ("over_reserve", "over_mcap"):
        out.append("loans")
    if serious(c):
        out.append("serious")
    if not category_a(c):
        out.append("category")
    if not trading_ok(c, member):
        out.append("trading")
    return out


# ---------------------------------------------------------------------------
# Durability: the order
# ---------------------------------------------------------------------------

_DURABILITY = (("p1_biz", 0.30), ("p2_health", 0.15), ("p3_moat", 0.20), ("p5_div", 0.20))


def durability(c: dict) -> float:
    """0–10: how steady the business has been — profit, finances, business
    strength and dividend record (the grade's four checks), plus how steady
    its profit has been year to year (``eps_stability``). A check with no
    figures (an insurer's business strength) is left out, the rest rescaled."""
    parts = [(_n(c.get(k)), w) for k, w in _DURABILITY]
    stab = _n(c.get("eps_stability"))
    parts.append((stab * 10 if stab is not None else None, 0.15))
    have = [(v, w) for v, w in parts if v is not None]
    if not have:
        return 0.0
    total = sum(w for _v, w in have)
    return round(sum(v * w for v, w in have) / total, 2)


def _order(c: dict) -> tuple:
    return (-durability(c), -(_n(c.get("score")) or 0.0), c["code"])


# ---------------------------------------------------------------------------
# The price label
# ---------------------------------------------------------------------------

def fair_price(c: dict) -> Optional[dict]:
    """``{mid, low, high}`` - our fair price (the stock page's, worked out at
    today's price by ``fair_value.estimate_fair_value``), or None without one
    or when it rests on one way of working it out."""
    fv = c.get("fair_value") or {}
    mid = _n(fv.get("center"))
    if not mid or mid <= 0 or fv.get("estimates_disagree"):
        return None
    low, high = _n(fv.get("low")), _n(fv.get("high"))
    return {"mid": mid, "low": low if low else mid, "high": high if high else mid}


def fair_confidence(c: dict) -> Optional[str]:
    return (c.get("fair_value") or {}).get("confidence") or c.get("fair_conf")


def _deposit_after_tax() -> float:
    return FDR_RATE_PCT * (1 - FDR_TAX_PCT / 100)


def rulers(c: dict) -> list[dict]:
    """The three price readings: ``{key, vote, wait_at, label, value, word}``.
    ``vote`` cheap / fair / dear, or None when the ruler can't read this
    share; ``wait_at`` = the price under which a "dear" reading turns fair."""
    px = _n(c.get("ltp"))
    out = []

    # 1 our fair range
    f, conf = fair_price(c), fair_confidence(c)
    label = _bi("Our fair range", "আমাদের ন্যায্য দাম")
    if f and px and conf in ("high", "medium") and f["high"] > 0:
        vote = "cheap" if px < f["low"] else "dear" if px > f["high"] else "fair"
        word = {"cheap": _bi("Under it", "এর নিচে"), "fair": _bi("Inside it", "এর মধ্যে"),
                "dear": _bi("Above it", "এর ওপরে")}[vote]
        out.append({"key": "fair", "vote": vote, "wait_at": round_price(f["high"]), "label": label,
                    "value": _bi(f"{_money(f['low'])} to {_money(f['high'])}", f"{_money(f['low'])} থেকে {_money(f['high'])}"),
                    "word": word})
    else:
        out.append({"key": "fair", "vote": None, "wait_at": None, "label": label,
                    "value": _bi("We are not sure enough of it", "যথেষ্ট নিশ্চিত হওয়া যায়নি"),
                    "word": _bi("Not used", "বিবেচনায় নেওয়া হয়নি")})

    # 2 its own usual price for its profit
    pe, own = _n(c.get("current_pe")), _n(c.get("own_avg_pe"))
    yrs = _n(c.get("own_avg_pe_years")) or 0
    label = _bi("Against its own usual price", "নিজের স্বাভাবিক দামের তুলনায়")
    if px and pe and pe > 0 and own and own > 0 and yrs >= OWN_PE_MIN_YEARS:
        ratio = pe / own
        # Strictly over the line is dear, so the wait price ends the wait.
        vote = "cheap" if ratio <= PE_CHEAP else "dear" if ratio > PE_DEAR + 1e-9 else "fair"
        word = {"cheap": _bi("Cheaper than usual", "স্বাভাবিকের চেয়ে সস্তা"),
                "fair": _bi("About usual", "প্রায় স্বাভাবিক"),
                "dear": _bi("Dearer than usual", "স্বাভাবিকের চেয়ে দামি")}[vote]
        out.append({"key": "own", "vote": vote, "wait_at": round_price(px / ratio * PE_DEAR), "label": label,
                    "value": _bi(f"{_r(pe)} years of profit now, usually {_r(own)}",
                                 f"পিই এখন {_r(pe)}, স্বাভাবিক পিই {_r(own)}"),
                    "word": word})
    else:
        out.append({"key": "own", "vote": None, "wait_at": None, "label": label,
                    "value": _bi("Not enough years of its own prices", "নিজের পিইর যথেষ্ট বছরের হিসাব নেই"),
                    "word": _bi("Not used", "বিবেচনায় নেওয়া হয়নি")})

    # 3 the cash it pays, after tax, against a bank deposit
    y, dps = _n(c.get("div_yield_pct")), _n(c.get("div_latest_dps"))
    label = _bi("The cash it pays you", "নগদ ডিভিডেন্ড")
    dep = _deposit_after_tax()
    if y is not None and px:
        net = y * (1 - DIV_TAX_PCT / 100)
        vote = "cheap" if net >= NET_YIELD_CHEAP else "dear" if net < NET_YIELD_DEAR else "fair"
        word = {"cheap": _bi("A good yield", "ভালো ইল্ড"), "fair": _bi("A fair yield", "মাঝারি ইল্ড"),
                "dear": _bi("A low yield", "কম ইল্ড")}[vote]
        wait_at = round_price(dps * (1 - DIV_TAX_PCT / 100) / (NET_YIELD_DEAR / 100)) if dps and dps > 0 else None
        out.append({"key": "yield", "vote": vote, "wait_at": wait_at, "label": label,
                    "value": _bi(f"{_r(net)}% a year after tax; a bank deposit pays {_r(dep)}%",
                                 f"কর বাদে বছরে {_r(net)}%, ব্যাংকের মেয়াদি আমানতে {_r(dep)}%"),
                    "word": word})
    else:
        out.append({"key": "yield", "vote": None, "wait_at": None, "label": label,
                    "value": _bi("No dividend figure", "ডিভিডেন্ডের তথ্য নেই"),
                    "word": _bi("Not used", "বিবেচনায় নেওয়া হয়নি")})
    return out


def top_of_year_line(c: dict) -> Optional[float]:
    hi, lo = _n(c.get("hi52")), _n(c.get("lo52"))
    if hi is None or lo is None or hi <= lo:
        return None
    return lo + TOP_OF_YEAR / 100 * (hi - lo)


def price_label(c: dict) -> dict:
    """``{key, word, line, wait_for, top, cheap, dear, counted}`` — how to buy
    it today. ``key``: now · parts · wait."""
    rs = rulers(c)
    votes = [r["vote"] for r in rs if r["vote"]]
    cheap, dear = votes.count("cheap"), votes.count("dear")
    pos = _n(c.get("pct_in_range"))
    top = pos is not None and pos >= TOP_OF_YEAR and cheap < 2
    wait_for = None
    if dear >= 2 or top:
        key = "wait"
        lines = []
        if dear >= 2:
            # Removing all but one "dear" reading: the (dear - 1)th highest line.
            ats = sorted((r["wait_at"] for r in rs if r["vote"] == "dear" and r["wait_at"]), reverse=True)
            if len(ats) >= dear - 1 and ats:
                lines.append(ats[dear - 2])
        if top:
            t = top_of_year_line(c)
            if t:
                lines.append(t)
        wait_for = round_price(min(lines)) if lines else None
    elif cheap >= 2 or (dear == 0 and cheap >= 1):
        key = "now"
    else:
        key = "parts"
    return {"key": key, "word": LABEL_WORDS[key], "line": label_line(key, cheap, dear, len(votes), top, wait_for),
            "wait_for": wait_for, "top": top, "cheap": cheap, "dear": dear, "counted": len(votes),
            "rulers": rs}


# --------------------------------------------------------------------------- #
# A watched share turned "Buy now" (2026-12-05, the four-jobs plan)
# --------------------------------------------------------------------------- #

# Many shares turning Buy now on the same day is our rules (or the whole
# market) moving, not news about one share: this many, and at least this share
# of today's Buy now rows, sends nothing.
BUY_NOW_QUIET_MIN = 6
BUY_NOW_QUIET_SHARE = 0.5


def settled_buy_now(days: list[dict]) -> list[str]:
    """Pure: `days` = the stored list's newest days first, each {"date",
    "labels": {code: now | parts | wait}}. The codes labelled "now" on the
    newest two days and not "now" on the day before them (another label, or
    not on the list) — settled for two closes, so a price wobble across the
    line is not news. Needs three days that carry labels (days stored before
    the 29 Nov rules have none) and that hold every share that passed
    (``uncapped``: before 6 Dec the caps left some out, so a capped share
    showing up would read as "turned Buy now"); quiet when many turn at once."""
    if len(days) < 3 or any(not isinstance(d.get("labels"), dict) or not d.get("uncapped")
                            for d in days[:3]):
        return []
    a, b, c = (d["labels"] for d in days[:3])
    out = sorted(k for k, v in a.items() if v == "now" and b.get(k) == "now" and c.get(k) != "now")
    now_n = sum(1 for v in a.values() if v == "now")
    if len(out) >= BUY_NOW_QUIET_MIN and len(out) >= BUY_NOW_QUIET_SHARE * max(now_n, 1):
        return []
    return out


LABEL_WORDS = {
    "now": _bi("Buy now", "এখন কেনা যায়"),
    "parts": _bi("Buy in parts", "ধাপে ধাপে কিনুন"),
    "wait": _bi("Wait", "অপেক্ষা করুন"),
}

LABEL_GROUPS = {
    "now": _bi("Buy now", "এখন কেনা যায়"),
    "parts": _bi("Buy in parts", "ধাপে ধাপে কিনুন"),
    "wait": _bi("Good companies, wait for a better price", "ভালো কোম্পানি, ভালো দামের অপেক্ষা"),
}

LABEL_GROUP_LINES = {
    "now": _bi("The price looks good on our price checks today.",
               "আজ দামের মানদণ্ডে দাম ভালো দেখাচ্ছে।"),
    "parts": _bi("The price is about fair. Buying a part now and the rest over a few months is safer than buying all at once.",
                 "দাম মোটামুটি ন্যায্য। একবারে সব না কিনে এখন কিছুটা আর বাকিটা কয়েক মাসে কেনাই বেশি নিরাপদ।"),
    "wait": _bi("Companies worth owning, but the price is stretched today. Each says the price that ends the wait.",
                "দীর্ঘ মেয়াদে রাখার মতো কোম্পানি, তবে আজ দাম চড়া। প্রতিটির পাশে কেনার উপযোগী দাম দেওয়া আছে।"),
}


def label_line(key: str, cheap: int, dear: int, counted: int, top: bool,
               wait_for: Optional[float]) -> dict:
    """One sentence under the label, from the counts only."""
    if key == "wait":
        if top and dear < 2:
            en = "Its price is near the top of its year."
            bn = "দাম এ বছরের সর্বোচ্চের কাছাকাছি।"
        else:
            en = f"Its price looks high on {dear} of our {counted} price checks."
            bn = f"দামের {counted}টি মানদণ্ডের {dear}টিতে দাম বেশি দেখাচ্ছে।"
        if wait_for:
            en += f" A better time to buy is at {_money(wait_for)} or lower."
            bn += f" {_money(wait_for)} বা তার কম দামে কেনাই ভালো।"
        return _bi(en, bn)
    if key == "now":
        return _bi(f"Its price looks good on {cheap} of our {counted} price checks, and high on none.",
                   f"দামের {counted}টি মানদণ্ডের {cheap}টিতে দাম ভালো, কোনোটিতেই বেশি নয়।")
    if dear:
        return _bi(f"Its price is about fair; it looks high on {dear} of our {counted} price checks. "
                   "Spreading the buy over a few months is safer.",
                   f"দাম মোটামুটি ন্যায্য, তবে দামের {counted}টি মানদণ্ডের {dear}টিতে বেশি দেখাচ্ছে। "
                   "কয়েক মাসে ভাগ করে কেনাই বেশি নিরাপদ।")
    return _bi("Its price is about fair on our price checks. Spreading the buy over a few months is safer.",
               "দামের মানদণ্ডে দাম মোটামুটি ন্যায্য। কয়েক মাসে ভাগ করে কেনাই বেশি নিরাপদ।")


# ---------------------------------------------------------------------------
# The list
# ---------------------------------------------------------------------------

def choose(cands: list[dict], prev_members: Iterable[str], prev_grace: Iterable[str] = ()) -> dict:
    """``cands`` = strong companies with their quality fields (the explore
    pool, plus yesterday's members that left it). Returns ``{members, also,
    passed, grace}``: the list (each member dict gets ``label`` = its price
    label), ``also`` (always empty since the caps went, 2026-12-06; kept so
    stored readers don't break), every code that passed, and the members
    kept one more close on grace."""
    was = {str(c).upper() for c in prev_members or ()}
    graced_before = {str(c).upper() for c in prev_grace or ()}

    passed, graced = [], []
    for c in cands:
        member = c["code"] in was
        keys = quality_misses(c, member)
        if not keys:
            passed.append(c)
        elif member and c["code"] not in graced_before and all(k in SOFT_MISSES for k in keys):
            graced.append({**c, "grace": keys[0]})

    members = [{**c, "label": price_label(c)} for c in passed + graced]
    members.sort(key=list_order)
    return {"members": members, "also": [],
            "passed": [c["code"] for c in passed],
            "grace": [c["code"] for c in members if c.get("grace")]}


def list_order(c: dict) -> tuple:
    """The list's order: the label (now · parts · wait), then the most price
    checks that say cheap, then the most durable company. ``c`` carries its
    ``label``. Not a forecast of which will do best."""
    lab = c["label"]
    return (LABELS.index(lab["key"]), -(lab.get("cheap") or 0)) + _order(c)


def since_map(members: list[str], prev_members: Iterable[str], prev_since: Optional[dict], today: str) -> dict:
    """{code: the day it joined}: carried from the previous day for a share
    that stays, today for one that joins."""
    was = {str(c).upper() for c in prev_members or ()}
    prev_since = prev_since or {}
    return {c: (prev_since.get(c) or today) if c in was else today for c in members}


def free_pick(members: list[str], day: Optional[str]) -> Optional[str]:
    """The free reader's one open share: a different one from the list each
    day (by the date), the same one all day."""
    if not members:
        return None
    try:
        n = date.fromisoformat(str(day)[:10]).toordinal()
    except (TypeError, ValueError):
        n = 0
    return members[n % len(members)]


def week_start(day: str) -> str:
    """The Sunday that starts DSE's trading week."""
    d = date.fromisoformat(str(day)[:10])
    return (d - timedelta(days=(d.weekday() + 1) % 7)).isoformat()


def mix(items: list[dict]) -> dict:
    """``{financial, total}``: banks, finance companies and insurers on the list."""
    return {"financial": sum(1 for c in items if is_financial(c)), "total": len(items)}


def counts(members: list[dict]) -> dict:
    """{now, parts, wait}: how many shares carry each label."""
    out = {k: 0 for k in LABELS}
    for c in members:
        out[c["label"]["key"]] += 1
    return out


# ---------------------------------------------------------------------------
# Where the price sits in our fair range (2026-11-27; the case shows it)
# ---------------------------------------------------------------------------

_PLACE = {
    "under": ("Under our fair range", "আমাদের ন্যায্য দামের নিচে"),
    "bottom": ("At the bottom of our fair range", "আমাদের ন্যায্য দামের নিচের প্রান্তে"),
    "lower": ("In the lower half of our fair range", "আমাদের ন্যায্য দামের নিচের অর্ধেকে"),
    "middle": ("About the middle of our fair range", "আমাদের ন্যায্য দামের মাঝামাঝি"),
    "upper": ("Above the middle of our fair range", "আমাদের ন্যায্য দামের মাঝামাঝির ওপরে"),
    "over": ("Over our fair range", "আমাদের ন্যায্য দামের ওপরে"),
}


def price_place(c: dict) -> Optional[dict]:
    """``{key, en, bn, pct}``: where today's price sits in our fair range;
    ``pct`` only under or over the whole range."""
    f, px = fair_price(c), _n(c.get("ltp"))
    if not f or not px or px <= 0:
        return None
    low, mid, high = f["low"], f["mid"], f["high"]
    pct = None
    if low and px < low * 0.995:
        key, pct = "under", max(1, round((1 - px / low) * 100))
    elif high and px > high * 1.005:
        key, pct = "over", max(1, round((px / high - 1) * 100))
    elif low and high > low and (px - low) / (high - low) <= 0.1:
        key = "bottom"
    elif px < mid * 0.99:
        key = "lower"
    elif px <= mid * 1.01:
        key = "middle"
    else:
        key = "upper"
    en, bn = _PLACE[key]
    return {"key": key, "en": en, "bn": bn, "pct": pct}


def caveat(c: dict) -> Optional[dict]:
    """What we can't be sure of about this share, said quietly on its row."""
    if (c.get("sector_class") or "") == "INSURANCE":
        return _bi("We can't measure an insurer's business strength, so it is graded on three checks, not four.",
                   "বিমা কোম্পানির ব্যবসার শক্তি মাপা যায় না, তাই চারটির বদলে তিনটি মানদণ্ডে গ্রেড দেওয়া হয়।")
    return None


# ---------------------------------------------------------------------------
# Words
# ---------------------------------------------------------------------------

def _steady_dividend(c: dict) -> bool:
    s = dividend_safety(c, c.get("sector_class") or "GENERAL")
    return bool(s and s.get("level") == "safe")


def dividend_watch(c: dict) -> Optional[dict]:
    """The dividend calendar's own word when it isn't "Looks steady", for a
    share that pays cash: ``{en, bn, level}``."""
    y = _n(c.get("div_yield_pct"))
    if not y or y <= 0:
        return None
    s = dividend_safety(c, c.get("sector_class") or "GENERAL")
    if not s or s.get("level") not in ("risk", "watch"):
        return None
    return {"en": f"Its dividend: {s['word_en'].lower()}. {s['line_en']}",
            "bn": f"ডিভিডেন্ড: {s['word_bn']}। {s['line_bn']}",
            "level": "red" if s["level"] == "risk" else "amber", "key": "dividend"}


# The row's tag: the thing to watch in two to four words (2026-11-22). The
# stock report's red-flag keys, plus "dividend" from ``dividend_watch``.
WATCH_LABELS: dict[str, tuple[str, str]] = {
    "audit": ("Auditor's note", "নিরীক্ষকের নোট"),
    "cash": ("Less cash came in", "নগদ কম এসেছে"),
    "category": ("Category B", "B ক্যাটাগরি"),
    "core": ("Profit not from its business", "মুনাফা মূল ব্যবসার বাইরের"),
    "dse_query": ("DSE asked about its price", "দাম নিয়ে ডিএসইর প্রশ্ন"),
    "factory": ("Factory found closed", "কারখানা বন্ধ পাওয়া গেছে"),
    "investors": ("Big investors sold", "বড় বিনিয়োগকারীরা বিক্রি করেছেন"),
    "late": ("Results overdue", "আর্থিক ফল দেরিতে"),
    "loans": ("Large loans", "ঋণ বেশি"),
    "loss": ("Made a loss", "লোকসান হয়েছে"),
    "losses": ("Large past losses", "পুঞ্জীভূত লোকসান বেশি"),
    "meetings": ("Meeting postponed", "সভা স্থগিত"),
    "owner_selling": ("Insider selling", "উদ্যোক্তার শেয়ার বিক্রি"),
    "owners_30": ("Owners hold under 30%", "উদ্যোক্তাদের অংশ 30%-এর কম"),
    "payout": ("Paid more than it earned", "আয়ের চেয়ে বেশি ডিভিডেন্ড"),
    "rally": ("Price ran up without news", "খবর ছাড়াই দাম বেড়েছে"),
    "rating": ("Weak credit rating", "দুর্বল ক্রেডিট রেটিং"),
    "regulator": ("Regulator stepped in", "নিয়ন্ত্রকের পদক্ষেপ"),
    "stale": ("Old accounts", "পুরোনো হিসাব"),
    "trading": ("Thin trading", "লেনদেন কম"),
}
_DIVIDEND_LABELS = {"red": ("Dividend at risk", "ডিভিডেন্ড ঝুঁকিতে"),
                    "amber": ("Dividend worth a check", "ডিভিডেন্ড যাচাই করুন")}


def watch_label(key: Optional[str], level: Optional[str]) -> Optional[dict]:
    """``{en, bn, level}`` for the row's tag, or None for a key we have no
    name for. ``level``: ``red`` · ``amber`` · ``note`` (a smaller auditor
    note, shown quiet)."""
    if key == "dividend":
        w = _DIVIDEND_LABELS.get(level or "amber")
        return {**_bi(*w), "level": level or "amber"} if w else None
    w = WATCH_LABELS.get(key or "")
    if not w:
        return None
    lv = "note" if key == "audit" and level != "red" else (level or "amber")
    return {**_bi(*w), "level": lv}


def record_words(c: dict) -> tuple[str, str]:
    """"made a profit in each of its last 6 years and paid cash in 5 of 5"."""
    pos, tot = (c.get("profit_years") or (0, 0))
    paid, rec = cash_record(c)
    if pos == tot:
        p_en, p_bn = f"made a profit in each of its last {tot} years", f"গত {tot} বছরের প্রতিটিতে মুনাফা করেছে"
    else:
        p_en, p_bn = f"made a profit in {pos} of its last {tot} years", f"গত {tot} বছরের মধ্যে {pos} বছর মুনাফা করেছে"
    if rec and paid == rec:
        return (f"{p_en}, and paid a cash dividend in each of them" if rec == tot
                else f"{p_en}, and paid a cash dividend in each of its last {rec}",
                f"{p_bn}, আর গত {rec} বছরের প্রতিটিতে নগদ ডিভিডেন্ড দিয়েছে")
    if rec:
        return (f"{p_en}, and paid a cash dividend in {paid} of its last {rec}",
                f"{p_bn}, আর গত {rec} বছরের মধ্যে {paid} বছর নগদ ডিভিডেন্ড দিয়েছে")
    return p_en, p_bn


def why_line(c: dict) -> dict:
    """One sentence on why it is on the list: the company and its record."""
    strong_all = tier_key(_n(c.get("score"))) == "excellent"
    lead_en = "A company strong all round that has" if strong_all else "A mostly strong company that has"
    lead_bn = "সব দিকে শক্তিশালী কোম্পানি," if strong_all else "বেশিরভাগ দিকে শক্তিশালী কোম্পানি,"
    r_en, r_bn = record_words(c)
    return _bi(f"{lead_en} {r_en}.", f"{lead_bn} {r_bn}।")


def why_short(c: dict) -> Optional[dict]:
    """The row's one short reason: the figure that stands out."""
    y = _n(c.get("div_yield_pct"))
    trend, _t_en, _t_bn = rl.profit_trend(c)
    pos, tot = (c.get("profit_years") or (0, 0))
    if y is not None and y >= 4 and _steady_dividend(c):
        return _bi(f"Pays {_r(y)}% a year in cash", f"বছরে {_r(y)}% নগদ ডিভিডেন্ড দেয়")
    if trend is not None and trend >= 15:
        return _bi(f"Profit up {_r(trend, 0)}%", f"মুনাফা {_r(trend, 0)}% বেড়েছে")
    if tot and pos == tot:
        return _bi(f"A profit every year for {tot} years", f"টানা {tot} বছর মুনাফা")
    if trend is not None and trend >= 3:
        return _bi(f"Profit up {_r(trend, 0)}%", f"মুনাফা {_r(trend, 0)}% বেড়েছে")
    if y is not None and y > 0:
        return _bi(f"Pays {_r(y)}% a year in cash", f"বছরে {_r(y)}% নগদ ডিভিডেন্ড দেয়")
    return None


def why_now(c: dict) -> Optional[dict]:
    """A "Buy now" share's one line: what makes today's price good, from the
    price checks that say cheap (the cash it pays, then its own usual price,
    then our fair range), two at most. None for any other label."""
    lab = c.get("label") or price_label(c)
    if lab["key"] != "now":
        return None
    cheap = {r["key"] for r in lab["rulers"] if r["vote"] == "cheap"}
    clauses: list[tuple[str, str, int]] = []  # (en, bn, numbers in it)
    if "yield" in cheap:
        net = (_n(c.get("div_yield_pct")) or 0) * (1 - DIV_TAX_PCT / 100)
        clauses.append((f"pays {_r(net)}% a year in cash after tax",
                        f"কর বাদে বছরে {_r(net)}% নগদ দেয়", 1))
    if "own" in cheap:
        pe, own = _n(c.get("current_pe")), _n(c.get("own_avg_pe"))
        clauses.append((f"costs {_r(pe)} years of profit, where it usually costs {_r(own)}",
                        f"পিই এখন {_r(pe)}, যেখানে স্বাভাবিক পিই {_r(own)}", 2))
    if "fair" in cheap:
        f = fair_price(c)
        if f and len(clauses) == 0:
            clauses.append((f"is priced under our fair range of {_money(f['low'])} to {_money(f['high'])}",
                            f"দাম আমাদের হিসাবের ন্যায্য দাম {_money(f['low'])}–{_money(f['high'])}-এর নিচে", 2))
        else:
            clauses.append(("is priced under our fair range", "দাম আমাদের ন্যায্য দামের নিচে", 0))
    clauses = clauses[:2]
    if not clauses:
        return None
    en = ", and ".join(e for e, _b, _k in clauses)
    bn = ", আর ".join(b for _e, b, _k in clauses)
    return _bi(f"It {en}.", f"{bn}।")


def check_words(c: dict) -> dict[str, str]:
    """The four business checks' words, {p1_biz: "strong" | "fair" | "weak", …}
    (the grade's own lines; a check with no figures is left out). The page
    draws them as the ranking's dots (2026-12-06)."""
    from backend.services import grade_rules as gr
    return gr.check_words(gr.check_values(c))


def _profit_record(c: dict) -> tuple[str, str, str, str]:
    """(row words en, bn, fact en, bn) for its profit record."""
    pos, tot = (c.get("profit_years") or (0, 0))
    if tot and pos == tot:
        return (f"A profit every year for {tot} years", f"টানা {tot} বছর মুনাফা",
                f"A profit in each of its last {tot} years", f"গত {tot} বছরের প্রতিটিতে মুনাফা")
    return (f"A profit in {pos} of the last {tot} years", f"গত {tot} বছরের মধ্যে {pos} বছর মুনাফা",
            f"A profit in {pos} of its last {tot} years", f"গত {tot} বছরের মধ্যে {pos} বছর মুনাফা")


def company_line(c: dict) -> Optional[dict]:
    """The row's line about the business (2026-12-06, user: the explanation
    "is mainly about fair price. need to tell more about the company"): its
    profit record, then what stands out — a steady cash yield of 4%+, profit up
    15%+ in its latest results, cash every year, profit up 3%+. Never the price."""
    pos, tot = (c.get("profit_years") or (0, 0))
    parts: list[tuple[str, str]] = []
    if tot:
        r_en, r_bn, _f, _fb = _profit_record(c)
        parts.append((r_en, r_bn))
    y = _n(c.get("div_yield_pct"))
    trend = rl.profit_trend(c)[0]
    paid, rec = cash_record(c)
    if y is not None and y >= 4 and _steady_dividend(c):
        parts.append((f"Pays {_r(y)}% a year in cash", f"বছরে {_r(y)}% নগদ ডিভিডেন্ড দেয়"))
    elif trend is not None and trend >= 15:
        parts.append((f"Profit up {_r(trend, 0)}% in its latest results", f"সর্বশেষ আর্থিক ফলে মুনাফা বেড়েছে {_r(trend, 0)}%"))
    elif rec and paid == rec:
        parts.append((f"Cash dividend every year for {rec} years", f"টানা {rec} বছর নগদ ডিভিডেন্ড"))
    elif trend is not None and trend >= 3:
        parts.append((f"Profit up {_r(trend, 0)}% in its latest results", f"সর্বশেষ আর্থিক ফলে মুনাফা বেড়েছে {_r(trend, 0)}%"))
    if not parts:
        return None
    return _bi(". ".join(e for e, _b in parts) + ".", "। ".join(b for _e, b in parts) + "।")


def company_facts(c: dict) -> list[dict]:
    """Up to three short facts for an opened share's "The company" block: its
    profit record, its cash dividend record (with the cash on ৳10,000), and its
    latest profit move with the months it covers. Plain words, at most three
    numbers each."""
    out: list[dict] = []
    pos, tot = (c.get("profit_years") or (0, 0))
    if tot:
        _e, _b, f_en, f_bn = _profit_record(c)
        out.append(_bi(f_en, f_bn))
    paid, rec = cash_record(c)
    if rec:
        if paid == rec:
            en, bn = f"A cash dividend in each of its last {rec} years", f"গত {rec} বছরের প্রতিটিতে নগদ ডিভিডেন্ড"
        else:
            en, bn = f"A cash dividend in {paid} of its last {rec} years", f"গত {rec} বছরের মধ্যে {paid} বছর নগদ ডিভিডেন্ড"
        per = c.get("cash_per_10k")
        y = _n(c.get("div_yield_pct"))
        if per and y and y > 0:
            en += f", about ৳{per:,} a year on every ৳10,000 before tax"
            bn += f", ৳10,000 বিনিয়োগে বছরে প্রায় ৳{per:,} (করের আগে)"
        out.append(_bi(en, bn))
    t = _n(c.get("interim_eps_yoy_pct"))
    if t is not None and c.get("interim_label_en"):
        when_en, when_bn = f"in the {c['interim_label_en']}", c.get("interim_label_bn") or "এ বছর এ পর্যন্ত"
    elif t is not None:
        when_en, when_bn = "so far this year", "এ বছর এ পর্যন্ত"
    else:
        t = _n(c.get("eps_yoy_pct"))
        when_en, when_bn = "in its last full year", "গত পুরো বছরে"
    if t is not None:
        if t >= 3:
            out.append(_bi(f"Profit up {_r(t, 0)}% {when_en}, against a year before",
                           f"{when_bn} মুনাফা আগের বছরের চেয়ে {_r(t, 0)}% বেড়েছে"))
        elif t <= -3:
            out.append(_bi(f"Profit down {_r(abs(t), 0)}% {when_en}, against a year before",
                           f"{when_bn} মুনাফা আগের বছরের চেয়ে {_r(abs(t), 0)}% কমেছে"))
        else:
            out.append(_bi(f"Profit about the same {when_en} as a year before",
                           f"{when_bn} মুনাফা আগের বছরের প্রায় সমান রয়েছে"))
    return out


def profit_chip(c: dict) -> dict:
    """The row's profit word: "Profit up 16%" / "Profit down 7%" / "Profit about the same"."""
    t = rl.profit_trend(c)[0]
    if t is None:
        return {**_bi("No new profit figure", "নতুন মুনাফার হিসাব নেই"), "tone": "neutral"}
    if t >= 3:
        return {**_bi(f"Profit up {_r(t, 0)}%", f"মুনাফা {_r(t, 0)}% বেড়েছে"), "tone": "good"}
    if t <= -3:
        return {**_bi(f"Profit down {_r(abs(t), 0)}%", f"মুনাফা {_r(abs(t), 0)}% কমেছে"), "tone": "watch"}
    return {**_bi("Profit about the same", "মুনাফা প্রায় একই"), "tone": "neutral"}


def almost_row(c: dict, key: str) -> Optional[dict]:
    """A strong company that misses one quality question: what is missing and
    what would bring it in, with its own figures."""
    q = MISS_QUESTION.get(key)
    if key == "weeks":
        return {"question": q,
                "miss": _bi("It became mostly strong only recently. We want it to stay there for about 8 weeks, "
                            "so one good report isn't enough.",
                            "কোম্পানিটি সম্প্রতি বেশিরভাগ দিকে শক্তিশালী গ্রুপে উঠেছে। একটি ভালো আর্থিক ফল যথেষ্ট নয়, তাই প্রায় 8 সপ্তাহ সেখানে টিকে থাকা দরকার।"),
                "fix": _bi("It comes in once it has stayed mostly strong for 8 weeks.",
                           "টানা 8 সপ্তাহ বেশিরভাগ দিকে শক্তিশালী থাকলে তালিকায় যুক্ত হবে।")}
    if key == "trading":
        t = trading_mn(c)
        if t is None:
            return None
        return {"question": q,
                "miss": _bi(f"About {_lakh(t)} of it changes hands on a normal day. We want at least "
                            f"{_lakh(TRADE_JOIN_MN)}, so readers can buy and sell it easily.",
                            f"সাধারণ একটি দিনে প্রায় {_lakh_bn(t)}র লেনদেন হয়। বিনিয়োগকারীরা যাতে সহজে কেনাবেচা "
                            f"করতে পারেন, সে জন্য অন্তত {_lakh_bn(TRADE_JOIN_MN)}র লেনদেন দরকার।"),
                "fix": _bi("It comes in once more of it trades on a normal day.",
                           "সাধারণ দিনে লেনদেন বাড়লে তালিকায় যুক্ত হবে।")}
    if key == "dividends":
        paid, rec = cash_record(c)
        if not rec:
            return None
        need = rec if is_lender(c) else max(rec - CASH_MISSES, 0)
        return {"question": q,
                "miss": _bi(f"It paid a cash dividend in {paid} of its last {rec} years. We want {need} of {rec}.",
                            f"গত {rec} বছরের মধ্যে {paid} বছর নগদ ডিভিডেন্ড দিয়েছে। দরকার {rec} বছরের মধ্যে অন্তত {need} বছর।"),
                "fix": _bi("It comes in once its cash dividends are regular again.",
                           "নগদ ডিভিডেন্ড আবার নিয়মিত হলে তালিকায় যুক্ত হবে।")}
    if key == "cash":
        return {"question": q,
                "miss": _bi("Too little of its profit has come in as real cash over the last few years.",
                            "গত কয়েক বছরে মুনাফার খুব কম অংশ নগদে এসেছে।"),
                "fix": _bi("It comes in once its cash catches up with its profit.",
                           "নগদ আয় মুনাফার কাছাকাছি এলে তালিকায় যুক্ত হবে।")}
    if key == "profit_years":
        pos, tot = (c.get("profit_years") or (0, 0))
        if not tot:
            return None
        if tot < PROFIT_YEARS_FLOOR:
            miss = _bi(f"We have only {tot} years of its results, too few to judge its record.",
                       f"মাত্র {tot} বছরের আর্থিক ফল পাওয়া গেছে, রেকর্ড বিচারের জন্য যা যথেষ্ট নয়।")
        else:
            miss = _bi(f"It made a loss in {tot - pos} of its last {tot} years.",
                       f"গত {tot} বছরের মধ্যে {tot - pos} বছর লোকসান করেছে।")
        return {"question": q, "miss": miss,
                "fix": _bi("It comes in once its record shows steady profit.",
                           "রেকর্ডে নিয়মিত মুনাফা দেখা গেলে তালিকায় যুক্ত হবে।")}
    if key == "category":
        cat = (c.get("cat") or c.get("market_cat") or "").strip().upper() or "-"
        return {"question": q,
                "miss": _bi(f"It is in DSE category {cat}. We take only category A, the companies that hold their AGM "
                            "and pay at least a 10% dividend.",
                            f"কোম্পানিটি ডিএসইর {cat} ক্যাটাগরিতে। তালিকায় শুধু A ক্যাটাগরির কোম্পানি নেওয়া হয়, যারা নিয়মিত এজিএম করে ও অন্তত 10% ডিভিডেন্ড দেয়।"),
                "fix": _bi("It comes in once DSE moves it to category A.",
                           "ডিএসই A ক্যাটাগরিতে উন্নীত করলে তালিকায় যুক্ত হবে।")}
    if key == "loans":
        return {"question": q,
                "miss": _bi("Its loans are larger than the profit it has saved over the years.",
                            "ঋণ এখন রিজার্ভের চেয়ে বেশি।"),
                "fix": _bi("It comes in once its loans come down.", "ঋণ কমলে তালিকায় যুক্ত হবে।")}
    return None


# What each miss means when a share leaves the list.
_LEFT = {
    "group": ("We no longer grade the company mostly strong.", "গ্রেড নেমে যাওয়ায় কোম্পানিটি আর বেশিরভাগ দিকে শক্তিশালী নয়।"),
    "profit_years": ("Its record no longer shows steady profit.", "রেকর্ডে আর নিয়মিত মুনাফা দেখা যাচ্ছে না।"),
    "cash": ("Too little of its profit came in as cash.", "মুনাফার খুব কম অংশ নগদে এসেছে।"),
    "dividends": ("It skipped a cash dividend.", "এক বছর নগদ ডিভিডেন্ড দেয়নি।"),
    "loss": ("Its latest results showed a loss.", "সর্বশেষ আর্থিক ফলে লোকসান হয়েছে।"),
    "loans": ("Its loans grew larger than the profit it has saved.", "ঋণ রিজার্ভের চেয়ে বেশি হয়ে গেছে।"),
    "serious": ("A serious problem came up in our checks.", "আমাদের মূল্যায়নে একটি গুরুতর সমস্যা ধরা পড়েছে।"),
    "category": ("DSE moved it out of category A.", "ডিএসই A ক্যাটাগরি থেকে নামিয়ে দিয়েছে।"),
    "trading": ("Too little of it has traded on a normal day lately.", "সম্প্রতি সাধারণ দিনে লেনদেন খুব কম হচ্ছে।"),
}
_GATE_LEFT = {
    "strong": _LEFT["group"],
    "profitable": _LEFT["loss"],
    "no_governance": ("An auditor, regulator or meeting warning came out.",
                      "নিরীক্ষক, নিয়ন্ত্রক সংস্থা বা সভা নিয়ে একটি সতর্কতা এসেছে।"),
    "debt_ok": _LEFT["loans"],
    "traded": _LEFT["trading"],
    "enough_data": ("We no longer have enough of its figures to trust the grade.",
                    "গ্রেডের ওপর আস্থা রাখার মতো যথেষ্ট তথ্য আর নেই।"),
}

NEW_RULES_LINE = _bi("From 29 Nov the list picks companies on their long record first; this one doesn't pass all of it.",
                     "29 নভেম্বর থেকে তালিকায় আগে কোম্পানির দীর্ঘ রেকর্ড দেখা হয়। এই কোম্পানি সব মানদণ্ডে টেকেনি।")

GRACE_LINE = _bi("At the last close too little of it traded. It stays on the list for now, "
                 "and leaves if that happens again at the next close.",
                 "শেষ কার্যদিবসে লেনদেন খুব কম হয়েছে। আপাতত তালিকায় থাকছে, পরের দিনও এমন হলে বাদ পড়বে।")


def left_reason(key: Optional[str], gate_failed: Optional[list[str]] = None, second: bool = False,
                capped: bool = False) -> dict:
    """Why a share left the list since the last close, in one short line."""
    out = None
    if key in _LEFT:
        out = _bi(*_LEFT[key])
    elif capped:
        out = _bi("A company with a steadier record took its place.", "আরও স্থিতিশীল রেকর্ডের একটি কোম্পানি জায়গা নিয়েছে।")
    else:
        gate = next((k for k in (gate_failed or []) if k in _GATE_LEFT), None)
        out = _bi(*_GATE_LEFT[gate]) if gate else _bi("It no longer passes one of our checks.",
                                                     "আমাদের একটি মানদণ্ডে আর টিকছে না।")
    if second:
        out = _bi(out["en"] + " It happened at two closes in a row.", out["bn"] + " টানা দুই কার্যদিবস এমন হয়েছে।")
    return out
