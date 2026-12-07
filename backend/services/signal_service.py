"""
Canonical per-stock Buy / Sell signal (neutral = none, never Hold) — the single
source of truth for action advice across the app (rankings, stock page, picks,
portfolio, push).

Tiers (services/tiers.py) describe fundamental strength; this module says what
to DO about it. The signal is only ever Buy or Sell — anything neutral is left
empty (none) so the UI shows no chip. Rule order — fundamentals decide the
verb, valuation decides buy-vs-nothing, momentum only caps/dampens (a 7-day
streak never flips advice):

    1. unrated                        -> none
    2. tier weak                      -> sell  (momentum never rescues a weak company)
    3. tier average                   -> none  (no strong reason either way)
    4. good/excellent + Z category    -> none  (hard cap — never Buy a Z share)
    5. good/excellent + stale report  -> none  (cap)
    6. good/excellent + thin trading  -> none  (cap, < Tk 1mn avg 7d turnover)
    6b. good/excellent + latest EPS down >=25% YoY -> none (value-trap cap:
        "cheap for a reason"; backtested worse returns + fatter downside).
        "Latest" = this year's interim year-to-date when a quarterly report is
        newer than the audited year, else the last audited year.
    6c. good/excellent + DSE total loan > market cap -> none (heavy debt)
    6d. good/excellent + a serious red flag in its stock report (qualified
        audit, closed factory, a DSE query during a run, owners under 30% …)
        -> none (2026-10-30: the stock page's "anything wrong" light must
        never be red beside a Buy; read from the daily report snapshot)
    7. cheap (p4 >= 7): near 52w high -> none dampener, else -> buy
       (deeply cheap p4>=8 AND low in 52w range -> strength "strong")
    8. expensive (p4 < 4)             -> none  ("strong company, expensive price")
    9. mid/unknown valuation: excellent -> buy (near-high dampener applies),
       good -> none ("wait for a cheaper price")

The personalized per-holding overlay (holding_signal) layers the owner's entry
picture on top: Buy More, Sell, or empty (none) — never Hold. Its sell set is
identical to the pre-refactor rules, so deploying this never triggers spurious
"changed to Sell" pushes.

Every signal carries a one-sentence reason in English and Bengali (simple
everyday language; Western digits in Bengali per project convention).
"""
import math
from typing import Optional

from backend.services.db_service import _ttl_cache
from backend.services.tiers import tier_key

BUY, SELL, NONE = "buy", "sell", "none"

SIGNAL_WORDS = {"buy": "Buy", "sell": "Sell", "none": "Not rated"}
SIGNAL_WORDS_BN = {"buy": "কেনা যায়", "sell": "বিক্রি করুন", "none": "রেটিং নেই"}

# Per-holding overlay states — Buy More / Sell, or none (never Hold).
HOLDING_BUY_MORE, HOLDING_SELL = "buy_more", "sell"
# Weight-aware holding advice (user decision 2026-11-05, audit PR7).
HOLDING_TRIM, HOLDING_REVIEW = "trim", "review"
TRIM_WEIGHT_PCT = 25.0         # one share over this share of the money …
BUY_MORE_MAX_WEIGHT_PCT = 20.0  # … and "Buy more" only under this
# Release lines (2026-11-05, portfolio review): a share already marked Buy
# more keeps it until it passes 23%, one marked Trim keeps it until it is back
# under 22%, so a share sitting on a line doesn't flip every other day.
BUY_MORE_RELEASE_PCT = 23.0
TRIM_RELEASE_PCT = 22.0
# "Buy more" never on a share whose business already holds this much of the
# money (banks + finance + insurers count as one at FIN_HEAVY_PCT) — the same
# lines the recommendation engine leaves out (recommend.HEAVY_PCT /
# FIN_HEAVY_PCT, frontend lib/portfolio-limits.ts). +3 to release.
HEAVY_SECTOR_PCT = 40.0
FIN_HEAVY_PCT = 50.0
HEAVY_RELEASE_PTS = 3.0
_FINANCIAL_CLASSES = {"BANK", "NBFI", "INSURANCE"}
# A strong company kept off Buy by one of these gets "review" for its holders.
REVIEW_REASONS = {"red_flag", "heavy_debt", "thin_trading", "earnings_dropped",
                  "stale_financials", "z_category", "profit_slipping", "far_under"}
HOLDING_SIGNAL_WORDS = {"buy_more": "Buy more", "sell": "Sell"}

CHEAP_P4 = 7.0        # p4_val >= 7 -> a low price (under the fair range)
EXPENSIVE_P4 = 4.0    # p4_val < 4  -> a high price (over the fair range)
NEAR_HIGH_PCT = 85.0  # >= 85% of the 52w range -> buy dampener
EARNINGS_DROP_PCT = -25.0  # latest EPS fell >=25% YoY -> block buy (value trap)

# The Buy rule on the fair range (2026-11-22, phase 2 of the price plan; set
# from scripts/fair_value_calibration.py, internal, 31 dates Aug 2025 - Oct
# 2026). Since phase 1 p4_val is where the close sits in the fair range: 5.5
# at its centre, 7 at its low edge, 4 at its high edge, +1.5 per range width.
#  * BUY_P4: a strong company (either group) is a Buy from the CENTRE down.
#    Strong companies under the centre beat the market (lower half +2.0% /
#    +6.5% over 63 / 126 trading days, under the range +3.4% / +5.2%); over
#    it they lagged. A strong-all-round company used to be a Buy anywhere
#    under the high edge (its upper half lagged by 4.3% at 126 days) and a
#    mostly strong one only under the low edge (its lower half was the best
#    group of all, +9.8%).
#  * FAR_UNDER_P4: 2+ range widths under the centre is cheap for a reason
#    unless profit is rising (far under, profit falling: -9.6% / -20.7%
#    against the market; profit rising: +1.9% / +2.1%).
#  * PROFIT_BUY_PCT / QUARTER_BUY_PCT: under the centre, a profit down 10-25%
#    lagged by 4-7%; one check, the Buy List's old lines, for every Buy.
#  * The near-the-top block stays: under the centre but near its yearly top
#    lagged by 7.8% at 126 days (not near it: +3.8%).
BUY_P4 = 5.5
BUY_LEAVE_P4 = 5.0
FAR_UNDER_P4 = 8.5
PROFIT_BUY_PCT = -10.0
PROFIT_LEAVE_PCT = -15.0
QUARTER_BUY_PCT = -20.0
QUARTER_LEAVE_PCT = -30.0
# Last year's quarter must be this big (৳ a share) for the % to mean anything.
QUARTER_MIN_BASE = 0.10

# Conviction: a cheap Buy is upgraded to "strong" when the stock is DEEPLY cheap
# AND still low in its 52-week range (value + room to run). Backtest-validated
# (2026-07): strong buys returned ~2x the rest at 3 months (+6.3% vs +2.9%
# size-adjusted) with far fewer >15% drawdowns (1% vs 8%). Structural, not
# momentum-based, so the label doesn't vanish in a flat market.
# Leave lines (2026-11-04, audit PR5): a share joins the Buy list at CHEAP_P4
# but leaves only under CHEAP_LEAVE_P4 (a strong-all-round one at the
# expensive line, EXPENSIVE_P4 / EXPENSIVE_LEAVE_P4), and the near-the-top
# block, once on, lifts only under NEAR_HIGH_RELEASE_PCT. Without them
# PRAGATIINS went in and out of Buy 7 times in 30 days on price scores of
# 7.02 against 6.98. "Was" = the newest stored day before today.
CHEAP_LEAVE_P4 = 6.5   # unused by the Buy rule since 2026-11-22 (BUY_LEAVE_P4)
EXPENSIVE_LEAVE_P4 = 3.5
NEAR_HIGH_RELEASE_PCT = 80.0
# A scored company missing from a computed momentum map traded nothing in its
# 30-day window (top20_service keeps a row for any trade in it).
_NO_TRADE = {"momentum_grade": "no_trade"}
STRONG_CHEAP_P4 = 8.0
STRONG_RANGE_PCT = 50.0
STRENGTH_STRONG, STRENGTH_NORMAL = "strong", "normal"

# reason_key -> (reason_en, reason_bn) — calm, plain full sentences (docs/voice.md).
REASONS: dict[str, tuple[str, str]] = {
    # --- stock-level ---
    "not_rated": (
        "We do not yet have enough information to rate this share.",
        "শেয়ারটি মূল্যায়নের মতো যথেষ্ট তথ্য এখনো পাওয়া যায়নি।",
    ),
    "weak_fundamentals": (
        "The company's business is weak. It is safer to stay out for now.",
        "কোম্পানির ব্যবসা দুর্বল। আপাতত বিনিয়োগ না করাই নিরাপদ।",
    ),
    "average_fundamentals": (
        "Its results on our checks are mixed. There is no strong reason to buy or sell it now.",
        "আমাদের মূল্যায়নে কোম্পানির অবস্থা মিশ্র। এখন কেনা বা বিক্রির জোরালো কোনো কারণ নেই।",
    ),
    "z_category": (
        "The figures are good, but it is a Z-category share. That carries too much risk to buy.",
        "আর্থিক হিসাব ভালো, তবে শেয়ারটি Z ক্যাটাগরির। কেনার ঝুঁকি অনেক বেশি।",
    ),
    "stale_financials": (
        "The company has not published new yearly accounts for several years. Please be careful.",
        "কোম্পানিটি কয়েক বছর ধরে নতুন বার্ষিক হিসাব প্রকাশ করেনি। সতর্ক থাকা উচিত।",
    ),
    "thin_trading": (
        "A good company, but very few of its shares are traded each day. Selling later may be difficult.",
        "কোম্পানিটি ভালো, তবে শেয়ারের দৈনিক লেনদেন খুব কম। পরে বিক্রি করা কঠিন হতে পারে।",
    ),
    "earnings_dropped": (
        "The price is low, but profit fell sharply in the latest results. Waiting until profit starts to recover is the safer choice.",
        "দাম কম, তবে সর্বশেষ আর্থিক ফলে মুনাফা অনেক কমেছে। মুনাফা আবার বাড়তে শুরু না করা পর্যন্ত অপেক্ষা করাই নিরাপদ।",
    ),
    "heavy_debt": (
        "The figures are good, but its loans are larger than the value of the whole company. That carries too much risk to buy.",
        "আর্থিক হিসাব ভালো, তবে ঋণ কোম্পানির পুরো বাজার মূলধনের চেয়েও বেশি। কেনার ঝুঁকি অনেক বেশি।",
    ),
    "red_flag": (
        "The figures are good, but we found a serious warning in its notices. Check it before buying.",
        "আর্থিক হিসাব ভালো, তবে কোম্পানির নোটিশে একটি গুরুতর সতর্কতা পাওয়া গেছে। কেনার আগে সেটি দেখে নিন।",
    ),
    "quality_cheap": (
        "A strong company, and its price is low right now.",
        "কোম্পানিটি শক্তিশালী, দামও এখন কম।",
    ),
    "near_52w_high": (
        "A strong company, but the price is close to its highest level this year. A lower price would be a better time to buy.",
        "কোম্পানিটি ভালো, তবে দাম এখন এ বছরের সর্বোচ্চের কাছাকাছি। দাম কিছুটা কমলে কেনা ভালো হবে।",
    ),
    "quality_expensive": (
        "A strong company, but its price is high right now.",
        "কোম্পানিটি শক্তিশালী, তবে দাম এখন বেশি।",
    ),
    "excellent_fair_price": (
        "A company strong all round, at a fair price.",
        "সব দিকে শক্তিশালী কোম্পানি, দামও ন্যায্য।",
    ),
    "fair_price_buy": (
        "A strong company, and its price is under the middle of what we work out it is worth.",
        "কোম্পানিটি শক্তিশালী, দামও আমাদের হিসাবের ন্যায্য দামের মাঝামাঝির নিচে।",
    ),
    "good_wait_price": (
        "A strong company. It is fine to keep, but its price is not yet under the middle of what we work out it is worth.",
        "কোম্পানিটি শক্তিশালী। ধরে রাখা যায়, তবে দাম এখনো আমাদের হিসাবের ন্যায্য দামের মাঝামাঝির নিচে নামেনি।",
    ),
    "profit_slipping": (
        "The price is good, but profit fell in the latest results. A Buy waits until profit holds up.",
        "দাম ভালো, তবে সর্বশেষ আর্থিক ফলে মুনাফা কমেছে। মুনাফা স্থিতিশীল না হওয়া পর্যন্ত কেনার পরামর্শ দেওয়া হচ্ছে না।",
    ),
    "far_under": (
        "The price is far under what we work out it is worth, while profit is not growing. A gap that big usually means something the figures don't show. We wait for profit to turn up.",
        "দাম আমাদের হিসাবের ন্যায্য দামের চেয়ে অনেক কম, অথচ মুনাফা বাড়ছে না। এত বড় ব্যবধান সাধারণত এমন কোনো সমস্যার ইঙ্গিত দেয়, যা আর্থিক হিসাবে ধরা পড়ে না। মুনাফা বাড়তে শুরু না করা পর্যন্ত অপেক্ষা করা হচ্ছে।",
    ),
    # --- holding-level (personalized overlay) ---
    "bought_high_still_expensive": (
        "You bought at a high price and the price is still high. Limiting the loss is the sensible choice.",
        "আপনি বেশি দামে কিনেছিলেন, দাম এখনো বেশি। লোকসান সীমিত রাখাই বিবেচনার কাজ।",
    ),
    "still_attractive_add": (
        "The company still looks good value at today's price. Adding a few more shares is reasonable.",
        "আজকের দামেও কোম্পানিটি ভালো মূল্যে পাওয়া যাচ্ছে। আরও কিছু শেয়ার কেনা যুক্তিসংগত।",
    ),
    "hold_steady": (
        "Nothing on this share needs you right now.",
        "এই শেয়ার নিয়ে এখন আপনার কিছু করার নেই।",
    ),
    "heavy_sector_hold": (
        "On its own it is worth buying, but this business already holds a large part of your money. Your next buy is best made in a different business.",
        "শেয়ারটি কেনার মতো, তবে এই ব্যবসায় আপনার বিনিয়োগের বড় অংশ এরই মধ্যে আছে। পরের শেয়ারটি অন্য ব্যবসা থেকে কেনাই ভালো।",
    ),
    # 2026-11-29: Buy more follows the Buy List (quality first, price as a label).
    "list_add_now": (
        "It is on our Buy List, and its price looks good today. Adding a few more shares is reasonable.",
        "শেয়ারটি আমাদের কেনার তালিকায় আছে, আজকের দামও ভালো। আরও কিছু শেয়ার কেনা যুক্তিসংগত।",
    ),
    "list_add_parts": (
        "It is on our Buy List at about a fair price. If you add more, spread it over a few months.",
        "শেয়ারটি আমাদের কেনার তালিকায় আছে, দাম মোটামুটি ন্যায্য। আরও কিনতে চাইলে কয়েক মাসে ভাগ করে কিনুন।",
    ),
    "list_wait": (
        "A company we would own, but its price is stretched today. Keep what you have; wait for a better price to add.",
        "রাখার মতো কোম্পানি, তবে আজ দাম চড়া। যা আছে রেখে দিন, আরও কিনতে ভালো দামের অপেক্ষা করুন।",
    ),
    "trim_big_share": (
        "It is a large part of your money and its price is high or near its top this year. Selling some lowers the risk.",
        "শেয়ারটি আপনার বিনিয়োগের বড় অংশ, আর দাম এখন বেশি বা এ বছরের সর্বোচ্চের কাছাকাছি। কিছুটা বিক্রি করলে ঝুঁকি কমে।",
    ),
    "big_share_hold": (
        "A strong company at a good price, but it is already a large part of your money. Adding more would put too much in one share.",
        "কোম্পানিটি শক্তিশালী, দামও ভালো, তবে শেয়ারটি এরই মধ্যে আপনার বিনিয়োগের বড় অংশ। আরও কিনলে এক শেয়ারে বেশি টাকা আটকে যাবে।",
    ),
}

# Fields exposed on the wire (models.StockSignal); the internal object also
# carries score/p4_val for the holding overlay and debugging.
WIRE_FIELDS = ("signal", "reason_key", "reason_en", "reason_bn", "tier", "momentum_grade", "strength")


def _f(v) -> Optional[float]:
    """NaN/Inf-safe float (pandas rows leak NaN — NaN comparisons are all False,
    which would misclassify a NaN score as tier weak -> false Sell)."""
    if v is None:
        return None
    try:
        fv = float(v)
    except (TypeError, ValueError):
        return None
    if math.isnan(fv) or math.isinf(fv):
        return None
    return fv


def _mk(signal: str, key: str, tier: str, grade: str,
        score: Optional[float], p4: Optional[float],
        strength: str = STRENGTH_NORMAL) -> dict:
    en, bn = REASONS[key]
    return {
        "signal": signal, "reason_key": key, "reason_en": en, "reason_bn": bn,
        "tier": tier, "momentum_grade": grade, "score": score, "p4_val": p4,
        # Conviction, only meaningful when signal == "buy": "strong" | "normal".
        "strength": strength,
    }


def none_signal() -> dict:
    """Canonical 'not rated' object, for codes missing from the snapshot."""
    return _mk(NONE, "not_rated", "unknown", "unknown", None, None)


def wire_fields(sig: Optional[dict]) -> Optional[dict]:
    """Filter an internal signal object down to the wire model's fields."""
    if not sig:
        return None
    return {k: sig.get(k) for k in WIRE_FIELDS}


# Red-flag keys from the stock report that the rules above already cover
# (Z category, old accounts, loans over market value) — they keep their own
# reason instead of the generic "red_flag".
_COVERED_RED_KEYS = {"category", "stale", "loans"}


def _signal_for_row(row: dict, momentum: Optional[dict],
                    red_keys: Optional[list] = None, prev: Optional[dict] = None) -> dict:
    score = _f(row.get("score"))
    tier = tier_key(score)
    grade = (momentum or {}).get("momentum_grade") or "unknown"
    p4 = _f(row.get("p4_val"))
    # This year's interim (year-to-date vs the same months last year) beats the
    # last audited year — it is the newer news (JAMUNAOIL: FY25 +47%, 9M FY26 -27%).
    eps_yoy = _f(row.get("interim_eps_yoy_pct"))
    if eps_yoy is None:
        eps_yoy = _f(row.get("eps_yoy_pct"))
    heavy_debt = str(row.get("debt_level") or "") == "over_mcap"
    pct52 = _f((momentum or {}).get("pct_in_52w_range"))
    zcat = str(row.get("market_cat") or "").strip().upper() == "Z"
    stale = row.get("stale_data")
    stale = bool(stale) and not (isinstance(stale, float) and math.isnan(stale))

    def mk(signal, key, strength=STRENGTH_NORMAL):
        return _mk(signal, key, tier, grade, score, p4, strength)

    was_buy = (prev or {}).get("signal") == BUY
    was_near_top = (prev or {}).get("reason_key") == "near_52w_high"
    near_top = pct52 is not None and (pct52 >= NEAR_HIGH_PCT
                                      or (was_near_top and pct52 >= NEAR_HIGH_RELEASE_PCT))

    # 1. No rating
    if tier == "unknown":
        return mk(NONE, "not_rated")
    # 2. Weak fundamentals -> sell, unconditionally
    if tier == "weak":
        return mk(SELL, "weak_fundamentals")
    # 3. Average fundamentals -> no signal (no strong reason either way)
    if tier == "average":
        return mk(NONE, "average_fundamentals")

    # ---- tier is good/excellent from here; caps run before any buy ----
    # 4. Z category hard-caps at no-buy (the category multiplier already dented
    #    the score, but a great business stuck in Z still must not get a Buy).
    if zcat:
        return mk(NONE, "z_category")
    # 5. Stale financials block buy (staleness multiplier may not have pushed
    #    the score below the Good boundary).
    if stale:
        return mk(NONE, "stale_financials")
    # 6. Illiquidity blocks a buy. Grade "unknown" (data gap) does NOT trigger
    #    this — a good company with a momentum gap still forks on valuation.
    #    "no_trade" = no trade inside the 30-day momentum window (audit DT5): a
    #    good company that went quiet lost its momentum row, which skipped this
    #    check and the near-top one, so it could turn Buy on a stale price.
    if grade in ("weak_liquidity", "no_trade"):
        return mk(NONE, "thin_trading")
    # 6b. Earnings collapse blocks a buy — a still-highly-rated company whose
    #     most recent annual profit cratered is "cheap for a reason" (classic
    #     value trap). Backtested: buys with EPS down >=25% YoY returned worse
    #     with a fatter downside tail. Absence of the figure never blocks.
    if eps_yoy is not None and eps_yoy < EARNINGS_DROP_PCT:
        return mk(NONE, "earnings_dropped")
    # 6c. Loans bigger than the whole market value block a buy — the shareholders'
    #     stake is the thin slice on top of the lenders' (ACMELAB: loans 2,481 Cr
    #     vs market cap ~1,650 Cr). Loans > reserves alone already cap the
    #     Financial Health pillar in scoring; this is the harder line.
    if heavy_debt:
        return mk(NONE, "heavy_debt")
    # 6d. A serious red flag in the stock report blocks a buy.
    if any(k not in _COVERED_RED_KEYS for k in (red_keys or [])):
        return mk(NONE, "red_flag")

    # 7. The price, on the fair range (phase 2, see BUY_P4 above).
    if p4 is None:
        # No fair price and no ratio score: only a strong-all-round company
        # keeps a Buy, as before.
        if tier == "excellent" and not near_top:
            return mk(BUY, "excellent_fair_price")
        return mk(NONE, "near_52w_high" if near_top else "good_wait_price")
    if p4 < EXPENSIVE_P4:
        return mk(NONE, "quality_expensive")
    if p4 < (BUY_LEAVE_P4 if was_buy else BUY_P4):
        return mk(NONE, "good_wait_price")
    # Far under its fair price: a bargain only while profit is rising.
    if p4 > FAR_UNDER_P4 and (eps_yoy is None or eps_yoy < 0):
        return mk(NONE, "far_under")
    if near_top:
        return mk(NONE, "near_52w_high")
    # One profit check for every Buy (the Buy List no longer adds its own).
    if profit_slipping(row, was_buy):
        return mk(NONE, "profit_slipping")
    if p4 >= CHEAP_P4:
        # Under the fair range, and low in its year: a very low price.
        strong = (STRONG_CHEAP_P4 <= p4 <= FAR_UNDER_P4
                  and pct52 is not None and pct52 <= STRONG_RANGE_PCT)
        return mk(BUY, "quality_cheap", STRENGTH_STRONG if strong else STRENGTH_NORMAL)
    return mk(BUY, "fair_price_buy")


def profit_slipping(row: dict, was_buy: bool = False) -> bool:
    """The latest results down past PROFIT_BUY_PCT on the same months last
    year (the year so far when a quarter is out, else the last audited year),
    or the latest quarter alone past QUARTER_BUY_PCT; a Buy already on keeps
    it to the leave lines. No figure is not a fall."""
    yoy = _f(row.get("interim_eps_yoy_pct"))
    if yoy is None:
        yoy = _f(row.get("eps_yoy_pct"))
    if yoy is not None and yoy < (PROFIT_LEAVE_PCT if was_buy else PROFIT_BUY_PCT):
        return True
    q, base = _f(row.get("interim_q_yoy_pct")), _f(row.get("interim_eps_q_prev"))
    if q is not None and base is not None and base >= QUARTER_MIN_BASE:
        return q < (QUARTER_LEAVE_PCT if was_buy else QUARTER_BUY_PCT)
    return False


def _latest_red_keys() -> dict[str, list]:
    """{code: [red flag keys]} from the newest stock-report snapshot day
    (stock_report_service.store_snapshots, written by compute-scores). Empty
    when the collection is missing — the rule then simply doesn't fire."""
    try:
        from backend.services.db_service import get_db
        col = get_db()["stock_report_snapshots"]
        top = col.find_one({}, {"date": 1}, sort=[("date", -1)])
        if not top:
            return {}
        return {
            str(d["trading_code"]).upper(): list(d.get("red_keys") or [])
            for d in col.find({"date": top["date"]}, {"trading_code": 1, "red_keys": 1})
            if d.get("trading_code")
        }
    except Exception:  # noqa: BLE001 — a modifier, never a blocker
        return {}


def _previous_signals(before: Optional[str]) -> dict[str, dict]:
    """{code: {"signal", "reason_key"}} from the newest `signal_snapshots` day
    before `before` (today's trading day) — what the leave lines compare with.
    Empty on any failure: the join lines then apply alone, as before."""
    if not before:
        return {}
    try:
        from backend.services.db_service import get_db

        col = get_db()[_SNAPSHOT_COLLECTION]
        top = col.find_one({"date": {"$lt": str(before)[:10]}}, {"date": 1}, sort=[("date", -1)])
        if not top:
            return {}
        return {
            str(d["trading_code"]).upper(): {"signal": d.get("signal"), "reason_key": d.get("reason_key")}
            for d in col.find({"date": top["date"]}, {"trading_code": 1, "signal": 1, "reason_key": 1})
            if d.get("trading_code")
        }
    except Exception:  # noqa: BLE001 — a modifier, never a blocker
        return {}


def _trading_day() -> Optional[str]:
    try:
        from backend.services.top20_service import _market_window_raw
        return str(_market_window_raw().get("as_of_date") or "")[:10] or None
    except Exception:  # noqa: BLE001
        return None


@_ttl_cache(300)
def build_signals() -> dict[str, dict]:
    """{trading_code: signal_obj} for every scored company (bulk, cached).

    Composes the scores snapshot with the shared bulk momentum window; both
    upstreams carry their own 300s caches, so this is one cheap dict pass.
    """
    # Lazy imports — scoring_service's invalidation hook imports this module.
    from backend.services.scoring_service import build_scores_df
    from backend.services.top20_service import compute_momentum_all

    df = build_scores_df()
    out: dict[str, dict] = {}
    if df.empty:
        return out
    try:
        momentum = compute_momentum_all()
    except Exception:  # noqa: BLE001 — momentum is a modifier, never a blocker
        momentum = {}
    red = _latest_red_keys()
    prev = _previous_signals(_trading_day())
    for row in df.to_dict("records"):
        code = row.get("trading_code")
        if not code:
            continue
        c = str(code).upper()
        mom = momentum.get(code) or (_NO_TRADE if momentum else None)
        out[c] = _signal_for_row(row, mom, red.get(c), prev.get(c))
        out[c]["pct52"] = (mom or {}).get("pct_in_52w_range")
    return out


def get_signal(code: str) -> dict:
    """Signal for one code — never None (falls back to the 'not rated' object)."""
    if not code:
        return none_signal()
    return build_signals().get(str(code).upper()) or none_signal()


def invalidate_signal_cache() -> None:
    build_signals.cache_clear()


# ---------------------------------------------------------------------------
# Personalized per-holding overlay
# ---------------------------------------------------------------------------

def _mk_holding(signal: str, key: str) -> dict:
    en, bn = REASONS[key]
    return {"signal": signal, "reason_key": key, "reason_en": en, "reason_bn": bn}


def holding_signal(stock_sig: Optional[dict],
                   pnl_pct: Optional[float],
                   p4: Optional[float],
                   weight_pct: Optional[float] = None,
                   pct52: Optional[float] = None,
                   sector_pct: Optional[float] = None,
                   fin_pct: Optional[float] = None,
                   prev: Optional[str] = None,
                   listed: Optional[str] = None) -> dict:
    """The advice for one owned share (user decision 2026-11-05, audit PR7).
    Never from what the reader paid — the same share held at a loss and at
    break-even gets the same advice:

      - the share is marked Sell                     -> sell (its own reason)
      - over TRIM_WEIGHT_PCT of the money, and the
        price is high or near its yearly top         -> trim
      - the share is a Buy and under
        BUY_MORE_MAX_WEIGHT_PCT of the money         -> buy_more
      - a strong company kept off Buy by a warning   -> review (its reason)
      - everything else                              -> none

    `pnl_pct` is kept for callers but no longer decides anything (it used to
    mark a holding down 5% at a high price Sell, so a holder at break-even
    got nothing and the reason named the company, not the rule).

    `sector_pct` = the share of the money in this share's business, `fin_pct`
    = banks + finance + insurers together (pass it only for a financial
    share): over HEAVY_SECTOR_PCT / FIN_HEAVY_PCT there is no Buy more, the
    same lines the recommendation engine uses (2026-11-05). `prev` = the
    holding's stored advice, for the release lines.

    `listed` (2026-11-29, user: the portfolio on the Buy List's rule) = the
    share's label on today's Buy List — "now" / "parts" / "wait" — or "" when
    it isn't on the list. When given, Buy more follows the list instead of the
    Buy signal: a share on it labelled now or parts can be added to (same
    weight and business lines), a "wait" one says so, and a share off the list
    is never a Buy more. None = the list couldn't be read: the Buy signal
    decides, as before.
    """
    sig = stock_sig or none_signal()
    base = sig.get("signal", NONE)
    reason = sig.get("reason_key")
    if base == SELL:
        return _mk_holding(HOLDING_SELL, reason or "weak_fundamentals")
    if listed is not None:
        return _listed_holding(sig, listed, weight_pct, pct52, p4, sector_pct, fin_pct, prev)
    w = _f(weight_pct)
    pct52 = _f(pct52 if pct52 is not None else sig.get("pct52"))
    p4 = _f(p4)
    high_or_top = ((p4 is not None and p4 < EXPENSIVE_P4) or reason in ("near_52w_high", "quality_expensive")
                   or (pct52 is not None and pct52 >= NEAR_HIGH_PCT))
    trim_line = TRIM_RELEASE_PCT if prev == HOLDING_TRIM else TRIM_WEIGHT_PCT
    if w is not None and w > trim_line and high_or_top:
        return _mk_holding(HOLDING_TRIM, "trim_big_share")
    if base == BUY:
        cap = BUY_MORE_RELEASE_PCT if prev == HOLDING_BUY_MORE else BUY_MORE_MAX_WEIGHT_PCT
        if w is not None and w >= cap:
            return _mk_holding(NONE, "big_share_hold")
        slack = HEAVY_RELEASE_PTS if prev == HOLDING_BUY_MORE else 0.0
        sec, fin = _f(sector_pct), _f(fin_pct)
        if (sec is not None and sec > HEAVY_SECTOR_PCT + slack) or (fin is not None and fin > FIN_HEAVY_PCT + slack):
            return _mk_holding(NONE, "heavy_sector_hold")
        return _mk_holding(HOLDING_BUY_MORE, "still_attractive_add")
    if reason in REVIEW_REASONS and sig.get("tier") in ("good", "excellent"):
        out = _mk_holding(HOLDING_REVIEW, reason)
        if sig.get("reason_en"):
            out["reason_en"], out["reason_bn"] = sig["reason_en"], sig.get("reason_bn") or sig["reason_en"]
        return out
    return _mk_holding(NONE, "hold_steady")


def _listed_holding(sig: dict, listed: str, weight_pct, pct52, p4, sector_pct, fin_pct,
                    prev: Optional[str]) -> dict:
    """``holding_signal`` once the Buy List is known (not a Sell)."""
    reason = sig.get("reason_key")
    w = _f(weight_pct)
    pct52 = _f(pct52 if pct52 is not None else sig.get("pct52"))
    p4 = _f(p4)
    high_or_top = ((p4 is not None and p4 < EXPENSIVE_P4) or reason in ("near_52w_high", "quality_expensive")
                   or listed == "wait" or (pct52 is not None and pct52 >= NEAR_HIGH_PCT))
    trim_line = TRIM_RELEASE_PCT if prev == HOLDING_TRIM else TRIM_WEIGHT_PCT
    if w is not None and w > trim_line and high_or_top:
        return _mk_holding(HOLDING_TRIM, "trim_big_share")
    if listed in ("now", "parts"):
        cap = BUY_MORE_RELEASE_PCT if prev == HOLDING_BUY_MORE else BUY_MORE_MAX_WEIGHT_PCT
        if w is not None and w >= cap:
            return _mk_holding(NONE, "big_share_hold")
        slack = HEAVY_RELEASE_PTS if prev == HOLDING_BUY_MORE else 0.0
        sec, fin = _f(sector_pct), _f(fin_pct)
        if (sec is not None and sec > HEAVY_SECTOR_PCT + slack) or (fin is not None and fin > FIN_HEAVY_PCT + slack):
            return _mk_holding(NONE, "heavy_sector_hold")
        return _mk_holding(HOLDING_BUY_MORE, "list_add_now" if listed == "now" else "list_add_parts")
    if listed == "wait":
        return _mk_holding(NONE, "list_wait")
    if reason in REVIEW_REASONS and sig.get("tier") in ("good", "excellent") and reason not in _PRICE_ONLY:
        out = _mk_holding(HOLDING_REVIEW, reason)
        if sig.get("reason_en"):
            out["reason_en"], out["reason_bn"] = sig["reason_en"], sig.get("reason_bn") or sig["reason_en"]
        return out
    return _mk_holding(NONE, "hold_steady")


# Reasons that are only about today's price: with the Buy List deciding, they
# no longer ask the holder to review anything.
_PRICE_ONLY = frozenset({"near_52w_high", "quality_expensive", "good_wait_price", "far_under"})


def holding_weights(holdings: list[dict], prices: dict) -> dict[str, float]:
    """{code: % of the money in it} at today's prices (cost when no price)."""
    vals: dict[str, float] = {}
    for h in holdings or []:
        code = (h.get("trading_code") or "").upper()
        qty = _f(h.get("qty") or h.get("quantity")) or 0.0
        px = _f((prices.get(code) or {}).get("ltp")) or _f(h.get("buy_price")) or 0.0
        if code and qty > 0 and px > 0:
            vals[code] = vals.get(code, 0.0) + qty * px
    total = sum(vals.values())
    return {c: v / total * 100.0 for c, v in vals.items()} if total > 0 else {}


def holding_mix(weights: dict[str, float], sectors: dict[str, tuple]) -> dict[str, dict]:
    """{code: {sector_pct, fin_pct}} from the weights and {code: (sector,
    sector_class)}. Only for a portfolio of 2+ shares (one share is already
    "too big" on its own). `fin_pct` is set only for a financial share."""
    if len(weights) < 2:
        return {}
    by_sector: dict[str, float] = {}
    fin = 0.0
    for code, w in weights.items():
        sec, cls = sectors.get(code) or (None, None)
        if sec:
            by_sector[sec] = by_sector.get(sec, 0.0) + w
        if (cls or "").upper() in _FINANCIAL_CLASSES:
            fin += w
    out = {}
    for code in weights:
        sec, cls = sectors.get(code) or (None, None)
        out[code] = {
            "sector_pct": by_sector.get(sec) if sec else None,
            "fin_pct": fin if (cls or "").upper() in _FINANCIAL_CLASSES else None,
        }
    return out


@_ttl_cache(300)
def _sector_map() -> dict[str, tuple]:
    from backend.services.scoring_service import build_scores_df
    from utils.sector import normalize_sector

    df = build_scores_df()
    if df.empty or "sector" not in df.columns:
        return {}
    out = {}
    for row in df[["trading_code", "sector"]].to_dict("records"):
        code = str(row.get("trading_code") or "").upper()
        sec = row.get("sector") if isinstance(row.get("sector"), str) else None
        if code:
            out[code] = (sec, normalize_sector(sec) if sec else None)
    return out


def holding_signals_for(holdings: list[dict], prices: dict, signals: dict,
                        prev: Optional[dict[str, str]] = None,
                        listed: Optional[dict[str, str]] = None) -> dict[str, dict]:
    """{code: holding advice} for one portfolio — THE one way to compute it
    (GET portfolio, buy-next, the daily flip recorder). Weight-, sector- and
    release-line aware; `prev` = {code: stored advice}."""
    weights = holding_weights(holdings, prices)
    try:
        sectors = _sector_map()
    except Exception:  # noqa: BLE001 — sector lines are a refinement, never a blocker
        sectors = {}
    mix = holding_mix(weights, sectors)
    # Buy more follows today's Buy List (2026-11-29). An unreadable list
    # (empty dict) leaves the Buy signal in charge.
    if listed is None:
        try:
            from backend.services.buy_list_service import labels as list_labels
            listed = list_labels()
        except Exception:  # noqa: BLE001
            listed = {}
    out: dict[str, dict] = {}
    for h in holdings or []:
        code = (h.get("trading_code") or "").upper()
        if not code or code in out:
            continue
        ltp = _f((prices.get(code) or {}).get("ltp"))
        buy = _f(h.get("buy_price"))
        pnl = (ltp - buy) / buy * 100.0 if ltp and buy else None
        sig = signals.get(code)
        out[code] = holding_signal(sig, pnl, (sig or {}).get("p4_val"), weights.get(code),
                                   **(mix.get(code) or {}), prev=(prev or {}).get(code),
                                   listed=(listed.get(code) or "") if listed else None)
    return out


# ---------------------------------------------------------------------------
# Daily signal snapshot (Phase 3)
# ---------------------------------------------------------------------------
#
# Persist one row per scored company per trading day so the signal's forward
# performance can be measured on a *growing, exact* history — no as-of
# reconstruction, no look-ahead. Written by the daily close job
# (`python main.py snapshot-signals`, also fired at the end of `scrape-all`);
# read later by scripts/signal_backtest.py once enough days accumulate.
#
# The live signal already composes last-computed fundamentals with FRESH
# momentum, so a snapshot taken right after the close scrape captures exactly
# what users saw that day.

_SNAPSHOT_COLLECTION = "signal_snapshots"


def snapshot_signals_today(date: Optional[str] = None) -> dict:
    """Compute today's signal for every scored company and upsert it into
    `signal_snapshots`, keyed by (date, trading_code).

    Idempotent per day — re-running overwrites the day's rows, so it is safe on
    cron re-runs and captures the final end-of-day state. Best-effort and
    read-mostly (only writes its own collection). Returns a summary dict.
    """
    from datetime import datetime, timezone
    from pymongo import ASCENDING, ReplaceOne
    from backend.services.db_service import get_db, load_latest_prices
    from backend.services.scoring_service import build_scores_df
    from backend.services.top20_service import compute_momentum_all, _market_window_raw

    invalidate_signal_cache()  # fresh compose of scores snapshot + live momentum
    df = build_scores_df()
    if df is None or df.empty:
        return {"date": None, "stored": 0, "reason": "no scores"}

    snap_date = str(date or _market_window_raw().get("as_of_date") or "")[:10]
    if not snap_date:
        return {"date": None, "stored": 0, "reason": "no trading date"}

    try:
        momentum = compute_momentum_all()
    except Exception:  # noqa: BLE001 — momentum is a modifier, never a blocker
        momentum = {}
    prices = load_latest_prices()  # true close on snap_date = the entry price
    red = _latest_red_keys()
    prev = _previous_signals(snap_date)

    db = get_db()
    col = db[_SNAPSHOT_COLLECTION]
    existing = {ix["name"] for ix in col.list_indexes()}
    if "date_1_trading_code_1" not in existing:
        col.create_index([("date", ASCENDING), ("trading_code", ASCENDING)],
                         unique=True, name="date_1_trading_code_1")
    if "trading_code_1_date_1" not in existing:  # one company's score history
        col.create_index([("trading_code", ASCENDING), ("date", ASCENDING)],
                         name="trading_code_1_date_1")

    now = datetime.now(timezone.utc)
    ops, counts = [], {"buy": 0, "sell": 0, "none": 0}
    for row in df.to_dict("records"):
        code = row.get("trading_code")
        if not code:
            continue
        code = str(code).upper()
        mom = momentum.get(code) or (_NO_TRADE if momentum else None)
        sig = _signal_for_row(row, mom, red.get(code), prev.get(code))
        stale = row.get("stale_data")
        if stale is None:
            stale_val = None
        elif isinstance(stale, float) and math.isnan(stale):
            stale_val = False
        else:
            stale_val = bool(stale)
        rec = {
            "date": snap_date,
            "trading_code": code,
            "signal": sig.get("signal"),
            "strength": sig.get("strength"),
            "reason_key": sig.get("reason_key"),
            "tier": sig.get("tier"),
            "momentum_grade": sig.get("momentum_grade"),
            "score": _f(row.get("score")),
            "p4_val": _f(row.get("p4_val")),
            # The other pillars (since 2026-10-25) — score_history explains a
            # grade change by the pillar that moved it.
            "p1_biz": _f(row.get("p1_biz")),
            "p2_health": _f(row.get("p2_health")),
            "p3_moat": _f(row.get("p3_moat")),
            "p5_div": _f(row.get("p5_div")),
            # The group was settled by the rules (grade_rules) — readers take
            # the score's band as it is (score_history.settle).
            "settled": isinstance(row.get("grade_checks"), dict),
            "pct_in_52w_range": (mom or {}).get("pct_in_52w_range"),
            "market_cat": (str(row.get("market_cat")).strip().upper()
                           if row.get("market_cat") is not None else None),
            "stale_data": stale_val,
            "mcap_mn": _f(row.get("mcap_mn")),
            "sector": row.get("sector"),
            "ltp": _f((prices.get(code) or {}).get("ltp")) or _f(row.get("ltp")),
            "computed_at": now,
        }
        counts[rec["signal"]] = counts.get(rec["signal"], 0) + 1
        ops.append(ReplaceOne({"date": snap_date, "trading_code": code}, rec, upsert=True))

    if ops:
        col.bulk_write(ops, ordered=False)
    return {"date": snap_date, "stored": len(ops), **counts}
