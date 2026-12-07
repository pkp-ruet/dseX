"""The portfolio watcher — what changed on the stocks a reader owns today.

Six things, each an *event* with English + Bengali copy:

    record    a record date 1–3 days away (with the cash it pays on their shares)
    results   a quarterly or yearly result posted in the last 3 days, explained
              (``results_explainer``: profit, cash, price, what it means)
    grade     our grade for the stock changed (``score_history``: the pillar
              that moved it)
    category  the stock moved to a different DSE category (to Z is the alarm)
    drop      the price fell 5% or more today
    low52     the price closed at its lowest in a year
    breakeven a share they hold closed back at or above what they paid, after a
              month under it (held all that time) and a fall of 10% or more in
              the past year (2026-11-04, the stuck-shares chapter)
    red_flag  a serious red flag appeared in the stock report (DSE found the
              factory closed, a qualified audit opinion, Z, the 30% rule …),
              from ``stock_report_service.red_flag_changes``
    answer    our answer on the stock page changed (Buy → Not yet …) and held
              two days, from ``stock_report_service.answer_changes``
    buylist   the share joined or left today's buy list, or came within 3% of
              the price where it stops being a Buy (2026-10-31, the buy list
              redesign), from ``signal_today_service.signals_today``
    buy_now   a share they watch (not own) turned "Buy now" on the Buy List
              and held it two closes (Premium, 2026-12-05)
    sell      a sell alert on a share they own (the company got worse, the
              price went high, or one share grew past a quarter of a
              portfolio), built by ``sell_alerts``, Premium (2026-12-05)

``results``, ``grade``, ``red_flag``, ``answer`` and ``buylist`` also cover the
stocks a reader only follows (watchlist); the other four are about shares they hold.

Events are built for every reader who holds the stock and stored in
``portfolio_watch_events`` (so a free reader's portfolio can say how many
things Premium spotted for them). **Premium** readers get the full push. A free
reader gets the first event of each trading week in full (``free: True`` on the
stored event — the pages show it open) and a **teaser** push (``teaser_payload``:
that free event, or how many things of what kind on which stocks), at most
``TEASER_WEEKLY_CAP`` in 7 days.
The builders here are pure; ``portfolio_daily`` does the reads and writes.

Event ids are day- or date-scoped (``record-GP-2026-11-02``), so a re-run of
the job is a no-op and the 180-day TTL on the collection is safe.
"""
from __future__ import annotations

from typing import Optional

DROP_PCT = -5.0
RECORD_DAYS = (1, 3)
RESULTS_FRESH_DAYS = 3
# Back to your price: the trading days it must have closed under the reader's
# price first (so a share hovering at its cost raises one event a month at
# most) and how deep it must have fallen in the year. The break-even line
# counts the reader's own fee a side (`portfolio_settings.fee_pct`), else the
# portfolio's default estimate.
BACK_PRIOR_DAYS = 20
BACK_DEPTH = 0.9
FEE_SIDE = 0.004


def _money(v: float) -> str:
    return f"৳{v:,.0f}" if abs(v) >= 100 else f"৳{v:,.1f}"


_MONTHS_EN = ("Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec")
_MONTHS_BN = ("জানুয়ারি", "ফেব্রুয়ারি", "মার্চ", "এপ্রিল", "মে", "জুন", "জুলাই", "আগস্ট",
              "সেপ্টেম্বর", "অক্টোবর", "নভেম্বর", "ডিসেম্বর")


def _day(iso: str, lang: str) -> str:
    """"28 Oct 2026" / "28 অক্টোবর 2026" for an ISO date; the raw text otherwise."""
    try:
        y, m, d = (int(x) for x in str(iso)[:10].split("-"))
        months = _MONTHS_BN if lang == "bn" else _MONTHS_EN
        return f"{d} {months[m - 1]} {y}"
    except (ValueError, IndexError):
        return str(iso)


def _record_event(code: str, qty: int, row: dict) -> Optional[dict]:
    days = row.get("record_days_left")
    rd = row.get("record_date")
    if days is None or not rd or not (RECORD_DAYS[0] <= days <= RECORD_DAYS[1]):
        return None
    cps = row.get("cash_per_share") or 0
    stock = row.get("stock_pct") or 0
    when_en = "tomorrow" if days == 1 else f"in {days} days"
    when_bn = "আগামীকাল" if days == 1 else f"{days} দিন পর"
    parts_en, parts_bn = [], []
    if cps and qty:
        parts_en.append(f"{_money(qty * cps)} cash before tax on your {qty:,} shares")
        parts_bn.append(f"আপনার {qty:,}টি শেয়ারে করের আগে {_money(qty * cps)} নগদ ডিভিডেন্ড")
    if stock and qty:
        extra = int(qty * stock / 100)
        if extra > 0:
            parts_en.append(f"about {extra:,} bonus shares")
            parts_bn.append(f"প্রায় {extra:,}টি বোনাস শেয়ার")
    if not parts_en:
        return None
    return {
        "id": f"record-{code}-{rd}", "kind": "record", "code": code, "level": "good",
        "title_en": f"{code} record date {when_en}",
        "title_bn": f"{code}-এর রেকর্ড ডেট {when_bn}",
        "body_en": f"If you still hold the shares on {_day(rd, 'en')}, you will receive {' and '.join(parts_en)}.",
        "body_bn": f"{_day(rd, 'bn')} তারিখে শেয়ারগুলো আপনার পোর্টফোলিওতে থাকলে পাবেন {' ও '.join(parts_bn)}।",
    }


def _results_event(code: str, interim: dict, row: Optional[dict] = None,
                   score_before: Optional[float] = None, sector_class: str = "GENERAL") -> Optional[dict]:
    from backend.services.results_explainer import explain

    end = interim.get("period_end")
    end_s = end.isoformat() if hasattr(end, "isoformat") else str(end or "")[:10]
    months = interim.get("months") or 3
    if not end_s or not interim.get("eps_cum_prev"):
        return None
    ex = explain(interim, row, score_before, sector_class)
    if not ex:
        return None
    return {
        "id": f"results-{code}-{end_s}-{months}", "kind": "results", "code": code,
        "level": "watch" if ex["level"] == "neutral" else ex["level"],
        "title_en": f"{code} {ex['headline_en']}",
        "title_bn": f"{code} {ex['headline_bn']}",
        "body_en": ex["meaning_en"],
        "body_bn": ex["meaning_bn"],
    }


def _category_event(code: str, old: str, new: str, day: str) -> Optional[dict]:
    if not old or not new or old == new:
        return None
    to_z = new == "Z"
    return {
        "id": f"category-{code}-{day}", "kind": "category", "code": code,
        "level": "bad" if to_z or (old == "A" and new == "B") else "good" if new == "A" else "watch",
        "title_en": f"{code} moved from {old} to {new} category",
        "title_bn": f"{code} {old} থেকে {new} ক্যাটাগরিতে স্থানান্তরিত",
        "body_en": ("DSE moves a company to Z when it skips a dividend or an AGM. "
                    "These shares carry the most risk on the DSE."
                    if to_z else "DSE changed its category after the latest dividend or AGM."),
        "body_bn": ("ডিভিডেন্ড না দিলে বা এজিএম না করলে ডিএসই কোম্পানিকে Z ক্যাটাগরিতে নামিয়ে দেয়। "
                    "ডিএসইতে এ ক্যাটাগরির শেয়ারেই ঝুঁকি সবচেয়ে বেশি।"
                    if to_z else "সর্বশেষ ডিভিডেন্ড বা এজিএমের পর ডিএসই ক্যাটাগরি বদলেছে।"),
    }


def _drop_event(code: str, qty: int, change_pct: float, ltp: Optional[float], day: str) -> dict:
    # The taka off their shares from the move the event fires on (ex-day
    # adjusted when present), not DSE's raw change: a dividend leaving the
    # price is not money lost.
    lost = None
    if ltp and change_pct > -100:
        prev = float(ltp) / (1 + change_pct / 100.0)
        lost = qty * (prev - float(ltp))
    lost_en = f", about {_money(lost)} off the value of your shares" if lost else ""
    lost_bn = f"; আপনার শেয়ারের মূল্য কমেছে প্রায় {_money(lost)}" if lost else ""
    return {
        "id": f"drop-{code}-{day}", "kind": "drop", "code": code, "level": "bad",
        "title_en": f"{code} fell {abs(change_pct):.1f}% today",
        "title_bn": f"{code} আজ {abs(change_pct):.1f}% কমেছে",
        "body_en": f"A big fall in one day{lost_en}. It is worth checking the news before you act.",
        "body_bn": f"এক দিনে বড় দরপতন হয়েছে{lost_bn}। সিদ্ধান্ত নেওয়ার আগে খবর দেখে নিন।",
    }


def _low_event(code: str, ltp: float, day: str) -> dict:
    return {
        "id": f"low52-{code}-{day}", "kind": "low52", "code": code, "level": "watch",
        "title_en": f"{code} is at its lowest price in a year",
        "title_bn": f"{code} এক বছরের সর্বনিম্ন দরে",
        "body_en": f"It closed at ৳{ltp:,.1f}. A low price is a reason to look again, not a reason to buy on its own.",
        "body_bn": f"আজ সমাপনী দর ৳{ltp:,.1f}। দাম কম হওয়া নিজে কেনার কারণ নয়, তবে শেয়ারটি নতুন করে মূল্যায়নের কারণ।",
    }


def _back_event(code: str, qty: int, cost: float, ltp: float, prior: dict,
                held_since: Optional[str], fee_pct: Optional[float], day: str) -> Optional[dict]:
    """The share closed at or above the reader's average price today, after
    closing under it on each of the last `BACK_PRIOR_DAYS` trading days while
    they held it (`held_since` on or before the window's first day), and it
    fell `BACK_DEPTH` or further below that price within the year. `prior`
    closes are on a bonus-only footing, like the average price; the year's low
    is named only when it came while they held the share."""
    if not (cost and cost > 0 and ltp and qty):
        return None
    top, n, start = prior.get("max"), prior.get("n") or 0, prior.get("start")
    if top is None or n < BACK_PRIOR_DAYS or float(top) >= cost or float(ltp) < cost:
        return None
    if not held_since or not start or str(held_since)[:10] > str(start)[:10]:
        return None
    lo52, lo_day = prior.get("lo"), str(prior.get("lo_date") or "")[:10]
    if lo52 is None or float(lo52) > cost * BACK_DEPTH:
        return None
    f = FEE_SIDE if fee_pct is None else float(fee_pct) / 100.0
    even = cost * (1 + f) / (1 - f)
    above = float(ltp) >= even
    held_at_low = bool(lo_day) and lo_day >= str(held_since)[:10]
    low_en = f", and in the past year it fell as low as {_money(lo52)}" if held_at_low else ""
    low_bn = f"; গত এক বছরে দর নেমেছিল {_money(lo52)} পর্যন্ত" if held_at_low else ""
    return {
        "id": f"breakeven-{code}-{day}", "kind": "breakeven", "code": code, "level": "good",
        "title_en": f"{code} is back to the price you paid",
        "title_bn": f"{code} আপনার কেনা দামে ফিরেছে",
        "body_en": (f"It closed at {_money(ltp)}, at or above your {_money(cost)}. It had been under your price "
                    f"for over a month{low_en}. "
                    + (f"Above {_money(even)} you come out even after fees, and today's price is above that."
                       if above else f"To come out even after fees, it needs to sell above {_money(even)}.")),
        "body_bn": (f"আজ সমাপনী দর {_money(ltp)}, যা আপনার ক্রয়মূল্য {_money(cost)}-এর সমান বা বেশি। "
                    f"এক মাসের বেশি সময় দর আপনার ক্রয়মূল্যের নিচে ছিল{low_bn}। "
                    + (f"{_money(even)}-এর ওপরে বিক্রি করলে ফি বাদেও লোকসান হয় না; আজকের দর তার ওপরে।"
                       if above else f"ফি বাদে লোকসান এড়াতে {_money(even)}-এর ওপরে বিক্রি করতে হবে।")),
    }


def _red_flag_event(code: str, change: dict) -> Optional[dict]:
    items = [i for i in change.get("items") or [] if i.get("key")]
    if not items:
        return None
    first = items[0]
    more_en = f" {len(items) - 1} more on its report." if len(items) > 1 else ""
    more_bn = f" রিপোর্টে আরও {len(items) - 1}টি সতর্কতা রয়েছে।" if len(items) > 1 else ""
    keys = "-".join(sorted(i["key"] for i in items))
    return {
        "id": f"redflag-{code}-{keys}-{change.get('day') or ''}", "kind": "red_flag", "code": code,
        "level": "bad",
        "title_en": f"A new red flag on {code}",
        "title_bn": f"{code}-এ নতুন বড় সতর্কতা",
        "body_en": (first.get("en") or "Our checks found a serious problem.") + more_en,
        "body_bn": (first.get("bn") or "একটি গুরুতর সমস্যা ধরা পড়েছে।") + more_bn,
    }


_DECISION_LEVEL = {"buy": "good", "wait": "watch", "no_reason": "watch", "avoid": "bad", "unrated": "watch"}


def _answer_event(code: str, change: dict) -> Optional[dict]:
    to, frm, line = change.get("to") or {}, change.get("from") or {}, change.get("line") or {}
    if not to.get("en") or not frm.get("en"):
        return None
    return {
        "id": f"answer-{code}-{change.get('decision')}-{change.get('day') or ''}", "kind": "answer", "code": code,
        "level": _DECISION_LEVEL.get(change.get("decision") or "", "watch"),
        "title_en": f"Our answer on {code} changed: {to['en']}",
        "title_bn": f"{code} নিয়ে আমাদের মূল্যায়ন বদলেছে: {to.get('bn') or to['en']}",
        "body_en": f"It was {frm['en']}. {line.get('en') or ''}".strip(),
        "body_bn": f"আগে ছিল {frm.get('bn') or frm['en']}। {line.get('bn') or ''}".strip(),
    }


_PRICE_LEVEL = {"Low": "good", "Fair": "watch", "High": "watch"}


def _price_view_event(code: str, change: dict) -> Optional[dict]:
    """Our view of the price changed (2026-11-24, in place of the answer push)."""
    to, frm, line = change.get("to") or {}, change.get("from") or {}, change.get("line") or {}
    if not to.get("en") or not frm.get("en"):
        return None
    return {
        "id": f"price_view-{code}-{to['en']}-{change.get('day') or ''}", "kind": "price_view", "code": code,
        "level": _PRICE_LEVEL.get(to["en"], "watch"),
        "title_en": f"Our view of {code}'s price changed: now {to['en']}",
        "title_bn": f"{code}-এর দাম নিয়ে আমাদের মূল্যায়ন বদলেছে: এখন {to.get('bn') or to['en']}",
        "body_en": f"It was {frm['en']}. {line.get('en') or ''}".strip(),
        "body_bn": f"আগে ছিল {frm.get('bn') or frm['en']}। {line.get('bn') or ''}".strip(),
    }


# A Buy within this share of its stop line (the near-the-yearly-high price
# where it stops being a Buy) counts as "near its limit".
NEAR_STOP_PCT = 3.0


def _buylist_event(code: str, change: dict, day: str) -> Optional[dict]:
    """`change` = {kind: joined | left | near, reason?: {en, bn}, stop?: price}."""
    kind = change.get("kind")
    if kind == "joined":
        word = change.get("word") or {}
        return {
            "id": f"buylist-{code}-joined-{day}", "kind": "buylist", "code": code, "level": "good",
            "title_en": f"{code} joined today's buy list",
            "title_bn": f"{code} আজ কেনার তালিকায় যুক্ত হয়েছে",
            "body_en": (f"It now passes every check, at a {word['en'].lower()}." if word.get("en")
                        else "It now passes every check."),
            "body_bn": (f"সব মানদণ্ডে উত্তীর্ণ হয়েছে; দাম এখন {word['bn']}।" if word.get("bn")
                        else "সব মানদণ্ডে উত্তীর্ণ হয়েছে।"),
        }
    if kind == "left":
        r = change.get("reason") or {}
        return {
            "id": f"buylist-{code}-left-{day}", "kind": "buylist", "code": code, "level": "watch",
            "title_en": f"{code} left the buy list",
            "title_bn": f"{code} কেনার তালিকা থেকে বাদ পড়েছে",
            "body_en": (f"The reason: {r['en'][0].lower() + r['en'][1:]}." if r.get("en")
                        else "It no longer passes every check."),
            "body_bn": f"কারণ: {r['bn']}।" if r.get("bn") else "সব মানদণ্ডে আর উত্তীর্ণ হচ্ছে না।",
        }
    if kind == "near" and change.get("stop"):
        stop = float(change["stop"])
        return {
            "id": f"buylist-{code}-near-{day}", "kind": "buylist", "code": code, "level": "watch",
            "title_en": f"{code} is close to its limit",
            "title_bn": f"{code} সীমার কাছাকাছি পৌঁছেছে",
            "body_en": f"Past {_money(stop)} it stops being a Buy, because the price would be near its top for the year.",
            "body_bn": f"দর {_money(stop)} ছাড়ালে কেনার সংকেত আর থাকবে না, কারণ তখন দাম বছরের সর্বোচ্চের কাছাকাছি পৌঁছাবে।",
        }
    return None


def _buy_now_event(code: str, change: dict) -> Optional[dict]:
    """A share the reader watches (and doesn't own) turned "Buy now" on the
    Buy List and held it two closes (2026-12-05, the four-jobs plan). Premium."""
    word, line = change.get("word") or {}, change.get("line") or {}
    w_en, w_bn = word.get("en") or "Buy now", word.get("bn") or word.get("en") or "এখন কেনা যায়"
    return {
        "id": f"buy_now-{code}-{change.get('day') or ''}", "kind": "buy_now", "code": code, "level": "good",
        "title_en": f"{code}, a share you watch, is now “{w_en}” on our Buy List",
        "title_bn": f"আপনার ওয়াচলিস্টের {code} এখন কেনার তালিকায় “{w_bn}”",
        "body_en": " ".join(x for x in (line.get("en") or "",
                                        "Read our analysis before you decide.") if x),
        "body_bn": " ".join(x for x in (line.get("bn") or line.get("en") or "",
                                        "সিদ্ধান্তের আগে আমাদের বিশ্লেষণ পড়ুন।") if x),
    }


def buylist_changes(today: dict, prices: dict, codes) -> dict[str, dict]:
    """{code: change} for the given codes from the page's bundle
    (`signal_today_service.signals_today()`): joined / left since the last
    trading day (none on a rule-change day), else `near` — today's close
    crossed into the last 3% under the stop line (yesterday's close was below
    it, so it fires once, not every day it stays there)."""
    from backend.services.signal_today import PRICE_WORDS

    codes = {c.upper() for c in codes or ()}
    out: dict[str, dict] = {}
    ch = today.get("changes") or {}
    if ch and not ch.get("rebuilt"):
        buys = today.get("buys") or {}
        for c in ch.get("joined") or []:
            if c in codes:
                pw = (buys.get(c) or {}).get("price_word")
                out[c] = {"kind": "joined",
                          "word": {"en": PRICE_WORDS[pw][0], "bn": PRICE_WORDS[pw][1]} if pw in PRICE_WORDS else None}
        for l in ch.get("left") or []:
            if l.get("code") in codes:
                out[l["code"]] = {"kind": "left", "reason": l.get("reason")}
    days = [str(p.get("date"))[:10] for p in prices.values() if p.get("date")]
    newest = max(days) if days else None
    for c, b in (today.get("buys") or {}).items():
        if c not in codes or c in out:
            continue
        stop = b.get("stop_above")
        p = prices.get(c) or {}
        # A share with no trade today still shows its last day's move.
        if newest and str(p.get("date") or "")[:10] != newest:
            continue
        ltp, chg = p.get("ltp"), p.get("change")
        if not stop or not isinstance(ltp, (int, float)) or not isinstance(chg, (int, float)):
            continue
        line = float(stop) * (1 - NEAR_STOP_PCT / 100)
        if line <= float(ltp) < float(stop) and float(ltp) - float(chg) < line:
            out[c] = {"kind": "near", "stop": stop}
    return out


def build_events(held: dict[str, int], facts: dict, day: str,
                 watched: Optional[set[str]] = None,
                 costs: Optional[dict[str, float]] = None,
                 since: Optional[dict[str, str]] = None,
                 fee_pct: Optional[float] = None) -> list[dict]:
    """Events for one reader. `held` = {code: qty} across all their portfolios;
    `watched` = codes they follow without holding (results + grade only);
    `costs` = {code: the highest average price paid} across their portfolios,
    `since` = {code: the day every holding of it was in the app by} and
    `fee_pct` = their fee a side (back to your price; `prior` = {code: {max,
    n, start, lo, lo_date}} over the trading days before today).
    Events on today's move (drop, low52, breakeven) need the share's price row
    to be from `facts["trade_day"]` (else `day`): a share with no trade today
    still shows its last day's move.
    `facts` = {record: {code: calendar row}, results: {code: interim},
    rows: {code: score row}, score_before: {code: score}, sector_class: {code: …},
    grades: {code: score_history.explain()}, category: {code: (old, new)},
    prices: {code: price row}, lows: {code: 52w low},
    red_flags: {code: stock_report_service.red_flag_changes() entry},
    answers: {code: stock_report_service.answer_changes() entry},
    buylist: {code: buylist_changes() entry},
    buy_now: {code: buy_list_service.buy_now_changes() entry} — watched only}."""
    from backend.services.score_history import grade_event

    out: list[dict] = []
    prices = facts.get("prices") or {}
    trade_day = str(facts.get("trade_day") or day)[:10]
    for code in sorted(set(held) | set(watched or ())):
        qty = held.get(code) or 0
        row = (facts.get("record") or {}).get(code)
        if row and qty:
            e = _record_event(code, qty, row)
            if e:
                out.append(e)
        interim = (facts.get("results") or {}).get(code)
        if interim:
            e = _results_event(code, interim, (facts.get("rows") or {}).get(code),
                               (facts.get("score_before") or {}).get(code),
                               (facts.get("sector_class") or {}).get(code) or "GENERAL")
            if e:
                out.append(e)
        ch = (facts.get("grades") or {}).get(code)
        if ch:
            out.append(grade_event(code, ch, day))
        rf = (facts.get("red_flags") or {}).get(code)
        if rf:
            e = _red_flag_event(code, rf)
            if e:
                out.append(e)
        ac = (facts.get("answers") or {}).get(code)
        if ac:
            e = _answer_event(code, ac)
            if e:
                out.append(e)
        pv = (facts.get("price_views") or {}).get(code)
        if pv:
            e = _price_view_event(code, pv)
            if e:
                out.append(e)
        bl = (facts.get("buylist") or {}).get(code)
        if bl:
            e = _buylist_event(code, bl, day)
            if e:
                out.append(e)
        if not qty:
            bn_ch = (facts.get("buy_now") or {}).get(code)
            if bn_ch:
                e = _buy_now_event(code, bn_ch)
                if e:
                    out.append(e)
            continue
        cat = (facts.get("category") or {}).get(code)
        if cat:
            e = _category_event(code, cat[0], cat[1], day)
            if e:
                out.append(e)
        p = prices.get(code) or {}
        # No trade today (record date, suspension): its row is an older day's
        # move, which would be told again as "today" every day.
        if str(p.get("date") or "")[:10] != trade_day:
            continue
        cp = p.get("change_pct")
        # The first trade after a record date: the dividend / bonus leaving the
        # price is not a fall (audit EL3).
        ex = (facts.get("ex_moves") or {}).get(code)
        if ex and isinstance(ex.get("change_pct"), (int, float)):
            cp = ex["change_pct"]
        if isinstance(cp, (int, float)) and cp <= DROP_PCT:
            out.append(_drop_event(code, qty, float(cp), p.get("ltp"), day))
        lo = (facts.get("lows") or {}).get(code)
        ltp = p.get("ltp")
        # Only a fall *to* the low: a flat stock (suspended, or stuck at a floor
        # price) sits at its yearly low every day and would raise one daily.
        fell = isinstance(cp, (int, float)) and cp < 0
        if lo and ltp and fell and float(ltp) <= float(lo) + 1e-9:
            out.append(_low_event(code, float(ltp), day))
        cost = (costs or {}).get(code)
        prior = (facts.get("prior") or {}).get(code)
        if cost and ltp and prior:
            e = _back_event(code, qty, float(cost), float(ltp), prior,
                            (since or {}).get(code), fee_pct, day)
            if e:
                out.append(e)
    for e in out:
        e["day"] = day
    return out


_LEVEL_ORDER = {"bad": 0, "watch": 1, "good": 2}


# Where a single event of each kind opens on the stock page.
_STOCK_ANCHOR = {"results": "results", "grade": "score-history", "red_flag": "red-flags", "answer": "ch-answer",
                 "price_view": "an-price",
                 "buylist": "ch-answer", "breakeven": "ch-answer"}


def push_payload(events: list[dict], lang: str = "bn", url: str = "/portfolio?src=watch") -> Optional[dict]:
    """One notification for the day's events, the most serious first. A lone
    result or grade change opens its explainer on the stock page."""
    if not events:
        return None
    bn = lang != "en"
    ranked = sorted(events, key=lambda e: _LEVEL_ORDER.get(e.get("level"), 3))
    top = ranked[0]
    if len(ranked) == 1:
        title = top["title_bn"] if bn else top["title_en"]
        body = top["body_bn"] if bn else top["body_en"]
        anchor = _STOCK_ANCHOR.get(top.get("kind"))
        if top.get("kind") == "sell" and top.get("code"):
            # A sell alert opens the share on the reader's own portfolio.
            url = f"/portfolio?share={top['code']}&src=sell"
        elif top.get("kind") == "buy_now" and top.get("code"):
            url = f"/buy-list?src=buy-now#bl-{top['code']}"
        elif anchor and top.get("code"):
            url = f"/stock/{top['code']}?src=watch#{anchor}"
    else:
        title = (f"আজ আপনার শেয়ারে {len(ranked)}টি আপডেট" if bn
                 else f"{len(ranked)} updates on your shares today")
        body = " · ".join((e["title_bn"] if bn else e["title_en"]) for e in ranked[:3])
    return {"title": title, "body": body, "url": url, "tag": "pwatch"}


# --------------------------------------------------------------------------- #
# Free readers — one event a week in full, and a daily teaser push
# --------------------------------------------------------------------------- #

# Teaser pushes a free reader gets in any 7 days, however busy their stocks are.
# THE Premium line's "pushes" area: since step 3 (2026-11-22) a free reader's
# one push a week is the Friday letter, so the daily teaser takes what is
# left of it (0 at 1 a week). Their events are still stored, and the week's
# free one still marked, for Updates.
from backend.services.premium_line import free_n as _line_free_n  # noqa: E402

TEASER_WEEKLY_CAP = max(0, (_line_free_n("pushes") or 0) - 1)


def week_start(day: str) -> str:
    """The Sunday on or before `day` — DSE trades Sunday to Thursday."""
    from datetime import date, timedelta

    d = date.fromisoformat(day[:10])
    return (d - timedelta(days=(d.weekday() + 1) % 7)).isoformat()


# Kinds that carry our answer on a share (Buy / Not yet / Avoid) or the buy
# list — Premium only, never a free reader's open event (2026-11-04, audit EL2:
# an Avoid ranks worst, so "Our answer on X changed: Avoid. It was Buy …" went
# out in full in free teaser pushes). The notifications list leaves them out too.
PREMIUM_ONLY_KINDS = {"answer", "buylist", "price_view"}
# A sell alert (`sell_alerts`, 2026-12-05) is shown in Updates but is Premium
# like the three above: never a free reader's open event (counted for them).
NEVER_FREE_KINDS = PREMIUM_ONLY_KINDS | {"sell", "buy_now"}


def pick_free(events: list[dict]) -> Optional[dict]:
    """The event a free reader gets in full this week: the most serious of the
    first day anything happened (worst level first, then the order built)."""
    open_ = [e for e in events or [] if e.get("kind") not in NEVER_FREE_KINDS]
    if not open_:
        return None
    return min(enumerate(open_), key=lambda ie: (_LEVEL_ORDER.get(ie[1].get("level"), 3), ie[0]))[1]


def _kinds_of(events: list[dict]) -> list[dict]:
    by_kind: dict[str, int] = {}
    for e in events:
        if e.get("kind") in KIND_WORDS:
            by_kind[e["kind"]] = by_kind.get(e["kind"], 0) + 1
    return [{"kind": k, "count": by_kind[k]} for k in _KIND_ORDER if k in by_kind]


def teaser_payload(events: list[dict], free: Optional[dict], lang: str = "bn",
                   url: str = "/portfolio?src=watch-teaser#pf-premium") -> Optional[dict]:
    """A free reader's push for the day's events on their own stocks. When this
    week's free event is among them it is told in full (and the rest counted);
    otherwise the push says how many things, of what kind, on which stocks —
    what they were is in Premium."""
    if not events:
        return None
    bn = lang != "en"
    others = [e for e in events if free is None or e.get("id") != free.get("id")]
    if free is not None:
        title = free["title_bn"] if bn else free["title_en"]
        body = free["body_bn"] if bn else free["body_en"]
        if others:
            n = len(others)
            body += (f" আজ আপনার শেয়ারে আরও {n}টি আপডেট আছে; সেগুলো প্রিমিয়ামে দেখা যাবে।" if bn
                     else f" {n} more {'update' if n == 1 else 'updates'} on your shares today, which you can see with Premium.")
        else:
            anchor = _STOCK_ANCHOR.get(free.get("kind"))
            if anchor and free.get("code"):
                url = f"/stock/{free['code']}?src=watch-teaser#{anchor}"
        return {"title": title, "body": body, "url": url, "tag": "pwatch"}

    n = len(events)
    codes = sorted({e["code"] for e in events if e.get("code")})
    shown = ", ".join(codes[:3]) + ("…" if len(codes) > 3 else "")
    phrase = kinds_phrase(_kinds_of(events), "bn" if bn else "en")
    if bn:
        title = f"আজ {codes[0]}-এ একটি আপডেট" if n == 1 and codes else f"আজ আপনার শেয়ারে {n}টি আপডেট"
        body = f"{shown}-এ {phrase}। কী ঘটেছে এবং তার তাৎপর্য কী, প্রিমিয়ামে দেখুন।"
    else:
        title = (f"One update on {codes[0]} today" if n == 1 and codes
                 else f"{n} updates on your shares today")
        body = f"{phrase[:1].upper()}{phrase[1:]} on {shown}. See what happened and what it means with Premium."
    return {"title": title, "body": body, "url": url, "tag": "pwatch"}


def trial_recap_payload(caught: int, days_left: int, lang: str = "bn") -> dict:
    bn = lang != "en"
    if caught > 0:
        title = (f"এই মাসে প্রিমিয়াম আপনার শেয়ারে {caught}টি আপডেট পেয়েছে" if bn
                 else f"This month Premium found {caught} updates on your shares")
    else:
        title = "আপনার ফ্রি প্রিমিয়াম মাস" if bn else "Your free month of Premium"
    body = (f"ফ্রি মাস শেষ হবে {days_left} দিন পর। এ পর্যন্ত কী কী পেয়েছেন, দেখে নিন।" if bn
            else f"Your free month ends in {days_left} days. See what it found for you.")
    return {"title": title, "body": body, "url": "/portfolio?src=trial-recap", "tag": "trialrecap"}


# --------------------------------------------------------------------------- #
# Summaries — the dashboard's "this week on your stocks" and the renewal recap
# --------------------------------------------------------------------------- #

# Plain words per kind: (English one, English many, Bengali).
KIND_WORDS = {
    "sell": ("sell alert", "sell alerts", "বিক্রির সতর্কতা"),
    "buy_now": ("watched share now at a good price", "watched shares now at a good price", "ওয়াচলিস্টের শেয়ার এখন ভালো দামে"),
    "red_flag": ("red flag", "red flags", "বড় সতর্কতা"),
    "answer": ("change in our answer", "changes in our answer", "আমাদের মূল্যায়নে বদল"),
    "price_view": ("change in our view of the price", "changes in our view of the price", "দাম নিয়ে আমাদের মূল্যায়নে বদল"),
    "buylist": ("change on the buy list", "changes on the buy list", "কেনার তালিকায় বদল"),
    # A quarter or a full year (results_explainer.load_latest_results).
    "results": ("results report", "results reports", "আর্থিক ফল"),
    "grade": ("grade change", "grade changes", "গ্রেড বদল"),
    "record": ("record date", "record dates", "রেকর্ড ডেট"),
    "category": ("category change", "category changes", "ক্যাটাগরি বদল"),
    "drop": ("big one-day fall", "big one-day falls", "একদিনে বড় দরপতন"),
    "low52": ("fall to a yearly low", "falls to a yearly low", "বছরের সর্বনিম্ন দরে পতন"),
    "breakeven": ("share back to your price", "shares back to your price", "ক্রয়মূল্যে ফেরা শেয়ার"),
}
_KIND_ORDER = list(KIND_WORDS)
DIGEST_ITEMS = 8


def digest(events: list[dict]) -> dict:
    """Counts by kind (most serious kinds first), the codes involved and the
    events themselves, worst first. Every reader gets all of it — the page
    shows a free reader only the counts (screen-only lock, like every lock)."""
    by_kind: dict[str, int] = {}
    for e in events:
        k = e.get("kind")
        if k in KIND_WORDS:
            by_kind[k] = by_kind.get(k, 0) + 1
    kinds = [{"kind": k, "count": by_kind[k]} for k in _KIND_ORDER if k in by_kind]
    ranked = sorted(
        (e for e in events if e.get("kind") in KIND_WORDS),
        key=lambda e: (_LEVEL_ORDER.get(e.get("level"), 3), str(e.get("created_at") or "")),
    )
    return {
        "total": sum(by_kind.values()),
        "kinds": kinds,
        "codes": sorted({e["code"] for e in ranked if e.get("code")}),
        "bad": sum(1 for e in ranked if e.get("level") == "bad"),
        "items": ranked[:DIGEST_ITEMS],
        # The week's free event(s) — open to a free reader whatever the cut above.
        "free_items": [e for e in ranked if e.get("free")],
    }


def _join(parts: list[str], last: str) -> str:
    if len(parts) < 2:
        return "".join(parts)
    return ", ".join(parts[:-1]) + last + parts[-1]


def kinds_phrase(kinds: list[dict], lang: str = "bn", limit: int = 3) -> str:
    """"2 results reports, 1 grade change and 1 record date" — the biggest
    counts first, at most `limit` kinds."""
    top = sorted(kinds, key=lambda k: -k["count"])[:limit]
    if lang != "en":
        return _join([f"{k['count']}টি {KIND_WORDS[k['kind']][2]}" for k in top], " ও ")
    return _join([f"{k['count']} {KIND_WORDS[k['kind']][0 if k['count'] == 1 else 1]}" for k in top], " and ")
