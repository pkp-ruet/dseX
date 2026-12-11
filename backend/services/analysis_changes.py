"""What changed in our analysis of one share (2026-11-30, the stock analysis
plan https://claude.ai/artifact/XjLWLBvQjiuqTJbKiUGcMf, step 2).

A dated list, newest first, built only from what we already store:

* our view of the price (Low / Fair / High / Can't judge) from the daily
  ``stock_report_snapshots`` — a change counts once it holds on two snapshot
  days in a row, like the watcher's ``price_view`` push;
* a serious problem found, or one that went away (the snapshots' red keys);
* the company's group (the grade history, rule-change days left out);
* results posted (DSE's quarterly posts and yearly notices);
* dividends declared (the declaration ledger).

The stock page shows the list to a reader with the analysis, and counts what
changed since the reader last looked ("2 things changed since 12 Nov") for
everyone else. Never a Buy or Sell word. Pure: no database.
"""
from __future__ import annotations

import math
from datetime import date, datetime, timedelta
from typing import Optional

WINDOW_DAYS = 120
MAX_CHANGES = 12
# Results levels, the /results page's lines (results_explainer.explain).
BETTER_PCT = 10.0
WEAKER_PCT = -25.0

_MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
_MON_LONG = ["January", "February", "March", "April", "May", "June", "July", "August",
             "September", "October", "November", "December"]
_MON_BN = ["জানুয়ারি", "ফেব্রুয়ারি", "মার্চ", "এপ্রিল", "মে", "জুন", "জুলাই", "আগস্ট",
           "সেপ্টেম্বর", "অক্টোবর", "নভেম্বর", "ডিসেম্বর"]

_GROUP = {
    "excellent": ("Strong all round", "সব দিকে শক্তিশালী"),
    "good": ("Mostly strong", "বেশিরভাগ দিকে শক্তিশালী"),
    "average": ("Mixed", "মিশ্র"),
    "weak": ("Mostly weak", "বেশিরভাগ দিকে দুর্বল"),
}
_ORDER = ["weak", "average", "good", "excellent"]
# Why kinds sort the way they do on one day: what moved our view first.
_KIND_RANK = {"problem": 0, "group": 1, "price": 2, "problem_gone": 3, "results": 4, "dividend": 5}
_PRICE_TONE = {"Low": "good", "Fair": "neutral", "High": "bad"}


def bi(en: str, bn: str) -> dict:
    return {"en": en, "bn": bn}


def _f(v) -> Optional[float]:
    try:
        f = float(v)
    except (TypeError, ValueError):
        return None
    return None if math.isnan(f) else f


def _day(v) -> Optional[str]:
    """An ISO day from a date, datetime or string."""
    if v is None:
        return None
    if isinstance(v, datetime):
        return v.date().isoformat()
    if isinstance(v, date):
        return v.isoformat()
    s = str(v)[:10]
    return s if len(s) == 10 and s[4] == "-" else None


def _lc(s: str) -> str:
    """Lower-case the first letter for use after a colon (keeps codes / names)."""
    if not s:
        return s
    first = s.split()[0]
    if first.isupper() or (len(first) > 1 and first[1].isupper()):
        return s
    return s[0].lower() + s[1:]


def _tk(v: float) -> str:
    """৳ a share, two decimals; a loss as "a loss of ৳0.50"."""
    return f"৳{abs(v):,.2f}"


# ---------------------------------------------------------------- price view

def price_changes(snaps: list[dict]) -> list[dict]:
    """``snaps`` oldest first ({date, price_word {en, bn}}). A change holds on
    two snapshot days before it counts; "Not rated" is never one side."""
    out = []
    # Each close's own reading (`price_raw`, 2026-12-11), else the stored word.
    rows = [{**r, "price_word": r.get("price_raw") or r.get("price_word")} for r in snaps]
    rows = [r for r in rows if ((r.get("price_word") or {}).get("en") or "") not in ("", "Not rated")]
    settled = None
    for i, r in enumerate(rows):
        w = r["price_word"]
        if settled is None:
            settled = w
            continue
        if w["en"] == settled["en"]:
            continue
        if i + 1 < len(rows) and rows[i + 1]["price_word"]["en"] == w["en"]:
            out.append({
                "date": _day(r["date"]), "kind": "price", "tone": _PRICE_TONE.get(w["en"], "fair"),
                "text": bi(f"Our view of its price moved from “{settled['en']}” to “{w['en']}”.",
                           f"দাম নিয়ে আমাদের মূল্যায়ন “{settled['bn']}” থেকে বদলে “{w['bn']}” হয়েছে।"),
            })
            settled = w
    return out


# ---------------------------------------------------------------- serious problems

def problem_changes(snaps: list[dict]) -> list[dict]:
    """``snaps`` oldest first ({date, red_keys, red_lines}). A problem settles
    as found once it shows on two snapshot days in a row (or on the newest
    day), and as gone once it is missing two days in a row (or on the newest
    day) — a key that came and went in one day is neither."""
    out = []
    rows = [r for r in snaps if r.get("red_keys") is not None]
    if not rows:
        return out
    settled = set(rows[0].get("red_keys") or [])
    lines: dict = dict(rows[0].get("red_lines") or {})
    for i in range(1, len(rows)):
        cur = rows[i]
        nxt = rows[i + 1] if i + 1 < len(rows) else None
        now = set(cur.get("red_keys") or [])
        nxt_keys = set(nxt.get("red_keys") or []) if nxt is not None else None
        lines.update(cur.get("red_lines") or {})
        for k in sorted(now - settled):
            if nxt_keys is not None and k not in nxt_keys:
                continue
            settled.add(k)
            line = lines.get(k) or {}
            if line.get("en"):
                out.append({"date": _day(cur["date"]), "kind": "problem", "tone": "bad",
                            "text": bi(f"A new serious problem: {_lc(line['en'].rstrip('.'))}.",
                                       f"নতুন একটি গুরুতর সমস্যা: {line.get('bn', '').rstrip('।')}।")})
        for k in sorted(settled - now):
            if nxt_keys is not None and k in nxt_keys:
                continue
            settled.discard(k)
            line = lines.get(k) or {}
            if line.get("en"):
                out.append({"date": _day(cur["date"]), "kind": "problem_gone", "tone": "good",
                            "text": bi(f"No longer a serious problem: {_lc(line['en'].rstrip('.'))}.",
                                       f"আর গুরুতর সমস্যা নয়: {line.get('bn', '').rstrip('।')}।")})
    return out


# ---------------------------------------------------------------- the group

def group_changes(history: Optional[dict]) -> list[dict]:
    """The grade history's changes (``score_history.timeline``), rule-change
    days left out, in the group words."""
    out = []
    for ch in (history or {}).get("changes") or []:
        if ch.get("method"):
            continue
        a, b = ch.get("from_tier"), ch.get("to_tier")
        if a not in _GROUP or b not in _GROUP:
            continue
        up = _ORDER.index(b) > _ORDER.index(a)
        out.append({
            "date": _day(ch.get("date")), "kind": "group", "tone": "good" if up else "bad",
            "text": bi(f"Its group moved {'up' if up else 'down'} from “{_GROUP[a][0]}” to “{_GROUP[b][0]}”.",
                       f"গ্রুপ “{_GROUP[a][1]}” থেকে “{_GROUP[b][1]}”-তে {'উঠেছে' if up else 'নেমেছে'}।"),
        })
    return out


# ---------------------------------------------------------------- results

def result_level(eps: Optional[float], prev: Optional[float]) -> Optional[str]:
    """better / same / weaker / little_weaker, on the /results page's lines."""
    if eps is None or prev is None:
        return None
    if eps < 0 <= prev:
        return "weaker"
    if prev <= 0:
        return "better" if eps > prev else "weaker" if eps < prev else "same"
    pct = (eps - prev) / abs(prev) * 100
    if pct >= BETTER_PCT:
        return "better"
    if pct <= WEAKER_PCT:
        return "weaker"
    if pct <= -BETTER_PCT:
        return "little_weaker"
    return "same"


_LEVEL_TONE = {"better": "good", "same": "neutral", "little_weaker": "fair", "weaker": "bad"}


def profit_words(eps: float, bare: bool = False) -> tuple[str, str]:
    """"profit ৳2.10 a share" (bare, after it in a sentence: "৳2.10"), or "a loss of ৳0.50 a share"."""
    if eps < 0:
        return (f"a loss of {_tk(eps)}" if bare else f"a loss of {_tk(eps)} a share"), f"শেয়ারপ্রতি {_tk(eps)} লোকসান"
    if bare:
        return _tk(eps), _tk(eps)
    return f"profit {_tk(eps)} a share", f"শেয়ারপ্রতি মুনাফা {_tk(eps)}"


def result_title(months: Optional[int], period_end: Optional[str], yearly: bool) -> dict:
    """"Results for the 9 months to September" / "Results for the year to June"."""
    m = None
    if period_end:
        try:
            m = int(period_end[5:7]) - 1
        except ValueError:
            m = None
    if yearly or months == 12:
        if m is None:
            return bi("Results for the year", "বছরের ফল")
        return bi(f"Results for the year to {_MON_LONG[m]}", f"{_MON_BN[m]} পর্যন্ত বছরের ফল")
    if m is None or not months:
        return bi("Quarterly results", "প্রান্তিকের ফল")
    return bi(f"Results for the {months} months to {_MON_LONG[m]}", f"{_MON_BN[m]} পর্যন্ত {months} মাসের ফল")


def result_records(notices: Optional[dict]) -> list[dict]:
    """Every results post we can read, newest posting first: {posted,
    period_end, months, yearly, eps, eps_prev}."""
    out = []
    for it in (notices or {}).get("interims") or []:
        posted = _day(it.get("post_date"))
        if not posted:
            continue
        out.append({"posted": posted, "period_end": _day(it.get("period_end")), "months": it.get("months"),
                    "yearly": False, "eps": _f(it.get("eps_cum")), "eps_prev": _f(it.get("eps_cum_prev"))})
    for a in (notices or {}).get("annual") or []:
        posted = _day(a.get("post_date"))
        if not posted:
            continue
        out.append({"posted": posted, "period_end": _day(a.get("fy_end")), "months": 12, "yearly": True,
                    "eps": _f(a.get("eps")), "eps_prev": _f(a.get("eps_prev"))})
    out.sort(key=lambda r: r["posted"], reverse=True)
    return out


def record_from_result(rec: Optional[dict]) -> Optional[dict]:
    """A ``results_explainer`` record (newest quarter or year) in
    ``result_records``' shape, for readers that only have the latest one."""
    if not rec:
        return None
    posted = _day(rec.get("post_date"))
    if not posted:
        return None
    return {"posted": posted, "period_end": _day(rec.get("period_end")), "months": rec.get("months"),
            "yearly": bool(rec.get("full_year")), "eps": _f(rec.get("eps_cum")), "eps_prev": _f(rec.get("eps_cum_prev"))}


def results_changes(notices: Optional[dict], records: Optional[list[dict]] = None) -> list[dict]:
    """One change per results post (``records`` in place of the notices when
    the caller already has them)."""
    out = []
    for r in records if records is not None else result_records(notices):
        title = result_title(r["months"], r["period_end"], r["yearly"])
        eps, prev = r["eps"], r["eps_prev"]
        if eps is None:
            continue
        p_en, p_bn = profit_words(eps)
        if prev is not None:
            q_en, q_bn = profit_words(prev, bare=True)
            when_en = "the year before" if r["yearly"] else "a year earlier"
            when_bn = "আগের বছর" if r["yearly"] else "এক বছর আগে একই সময়ে"
            text = bi(f"{title['en']} posted: {p_en}, against {q_en} {when_en}.",
                      f"{title['bn']} প্রকাশ হয়েছে: {p_bn}, {when_bn} ছিল {q_bn}।")
        else:
            text = bi(f"{title['en']} posted: {p_en}.", f"{title['bn']} প্রকাশ হয়েছে: {p_bn}।")
        out.append({"date": r["posted"], "kind": "results",
                    "tone": _LEVEL_TONE.get(result_level(eps, prev) or "", "neutral"), "text": text})
    return out


# ---------------------------------------------------------------- dividends

def dividend_changes(ledger: list[dict], face_value: Optional[float]) -> list[dict]:
    """Declarations in the ledger: "Declared a final cash dividend of ৳13.00 a share"."""
    out = []
    fv = _f(face_value) or 10.0
    for d in ledger or []:
        day = _day(d.get("declaration_date"))
        if not day:
            continue
        cash, stock = _f(d.get("cash_pct")) or 0.0, _f(d.get("stock_pct")) or 0.0
        kind_en = "an interim" if "interim" in str(d.get("dividend_type") or "").lower() else "a final"
        kind_bn = "অন্তর্বর্তী" if kind_en == "an interim" else "চূড়ান্ত"
        if cash > 0:
            ps = cash / 100 * fv
            en = f"Declared {kind_en} cash dividend of ৳{ps:,.2f} a share"
            bn = f"শেয়ারপ্রতি ৳{ps:,.2f} {kind_bn} নগদ ডিভিডেন্ড ঘোষণা করেছে"
            if stock > 0:
                en += f", and {stock:g}% bonus shares"
                bn += f", সঙ্গে {stock:g}% বোনাস শেয়ার"
            tone = "good"
        elif stock > 0:
            en = f"Declared {stock:g}% bonus shares and no cash"
            bn = f"{stock:g}% বোনাস শেয়ার ঘোষণা করেছে, কোনো নগদ ডিভিডেন্ড নেই"
            tone = "neutral"
        else:
            en = "Declared no dividend for the year"
            bn = "বছরের জন্য কোনো ডিভিডেন্ড ঘোষণা করেনি"
            tone = "fair"
        out.append({"date": day, "kind": "dividend", "tone": tone, "text": bi(f"{en}.", f"{bn}।")})
    return out


# ---------------------------------------------------------------- together

def build(snaps: list[dict], history: Optional[dict], notices: Optional[dict], ledger: list[dict],
          face_value: Optional[float], today: date, records: Optional[list[dict]] = None) -> list[dict]:
    """Every change inside ``WINDOW_DAYS``, newest first, at most ``MAX_CHANGES``.
    ``snaps`` may come in any order; ``records`` stands in for the notices."""
    since = (today - timedelta(days=WINDOW_DAYS)).isoformat()
    ordered = sorted((s for s in snaps or [] if s.get("date")), key=lambda s: str(s["date"]))
    items = (price_changes(ordered) + problem_changes(ordered) + group_changes(history)
             + results_changes(notices, records) + dividend_changes(ledger, face_value))
    seen, out = set(), []
    for c in items:
        if not c.get("date") or c["date"] < since or c["date"] > today.isoformat():
            continue
        key = (c["date"], c["kind"], c["text"]["en"])
        if key in seen:
            continue
        seen.add(key)
        out.append(c)
    out.sort(key=lambda c: (c["date"], -_KIND_RANK.get(c["kind"], 9)), reverse=True)
    return out[:MAX_CHANGES]


def since(changes: list[dict], last: Optional[str]) -> list[dict]:
    """The changes dated after ``last`` (an ISO day); none without one."""
    if not last:
        return []
    return [c for c in changes or [] if c["date"] > last]
