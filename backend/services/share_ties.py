"""
How a Buy List company is tied to a share the reader owns or watches — pure
rules; the data side is ``recommend_service.buy_list_ties`` / ``starter_for``.

2027-01-01: the "For you" page was retired (it left out the Buy List, so only
7 of the 50 strong companies were left for it to name) and its one good idea
moved here: one line in the Buy List's "See why" sheet.

- ``stronger``: the same sector as a share of theirs we grade mixed or weak
  (or Z, or Sell), and 10+ points stronger, said in the four checks;
- ``like``: the same sector as a good share of theirs, with what they share.

Owned shares come before watched ones, a ``stronger`` tie before a ``like``,
then the share with the most money in it. The groups are the peer groups
(``sub_industry``), never DSE's catch-all sector; the words say "sector", since
one sector can hold electronics beside copper pipes. No tie, no line.
It describes; it never says to buy, sell or swap. Western digits in Bengali.
"""
from __future__ import annotations

from typing import Optional

from backend.services import grade_rules as gr
from backend.services import recommend as rc
from backend.services.sub_industry import MIXED_SECTORS, peer_group_key
from backend.services.tiers import TIER_WORDS, TIER_WORDS_BN, tier_key

_n = rc._n

STARTER_N = 5
STARTER_FINANCIALS = 2
_FINANCIAL = {"BANK", "NBFI", "INSURANCE"}
MAX_SHARED = 3

REL = {
    "own": ("which you own", "আপনার পোর্টফোলিওর"),
    "watch": ("which you watch", "আপনার ওয়াচলিস্টের"),
}

# The four business checks: (English, Bengali, Bengali locative).
_CHECK = {
    "p1_biz": ("profit", "মুনাফা", "মুনাফায়"),
    "p2_health": ("finances", "আর্থিক অবস্থা", "আর্থিক অবস্থায়"),
    "p3_moat": ("business strength", "ব্যবসার শক্তি", "ব্যবসার শক্তিতে"),
    "p5_div": ("dividends", "ডিভিডেন্ড", "ডিভিডেন্ডে"),
}

# Strengths two companies can share, from the screener's six questions
# (custom_lists.best_levels), best first: (key, question, level, en, bn).
_TRAITS = [
    ("big", "trading", 2, "big company", "বড় কোম্পানি"),
    ("high_cash", "dividends", 2, "4% or more in cash a year", "বছরে 4% বা বেশি নগদ ডিভিডেন্ড"),
    ("every_year", "dividends", 1, "a cash dividend every year", "প্রতি বছর নগদ ডিভিডেন্ড"),
    ("no_loans", "safety", 2, "almost no loans", "প্রায় ঋণমুক্ত"),
    ("growing", "growth", 2, "rising profit", "মুনাফা বাড়ছে"),
]


def _join(words: list[str], bn: bool = False) -> str:
    if len(words) <= 1:
        return "".join(words)
    return ", ".join(words[:-1]) + (" আর " if bn else " and ") + words[-1]


def _join_loc(keys: list[str]) -> str:
    """Bengali: the case ending goes on the last name only ("মুনাফা আর আর্থিক অবস্থায়")."""
    return _join([_CHECK[k][1] for k in keys[:-1]] + [_CHECK[k][2] for k in keys[-1:]], True)


def _checks(c: dict) -> tuple[list[str], list[str]]:
    """(strong checks, weak checks) in the stock report's order."""
    vals = gr.check_values(c)
    return ([k for k in gr.CHECKS if k in vals and vals[k] >= gr.STRONG_AT],
            [k for k in gr.CHECKS if k in vals and vals[k] < gr.WEAK_BELOW])


def shared_traits(a: Optional[dict], b: Optional[dict]) -> list[tuple[str, str]]:
    """[(en, bn)] strengths both have. One paying 4%+ and one paying every
    year still share "a cash dividend every year"."""
    def have(lv: Optional[dict]) -> set[str]:
        return {k for k, q, lvl, *_ in _TRAITS if ((lv or {}).get(q) or 0) >= lvl}
    both = have(a) & have(b)
    if "high_cash" in both:
        both.discard("every_year")
    return [(en, bn) for k, _q, _l, en, bn in _TRAITS if k in both][:MAX_SHARED]


def business(c: dict) -> Optional[str]:
    """The group a tie is made in; None when the sector says nothing."""
    key = peer_group_key(c.get("code") or "", c.get("sector"))
    return key if key and key.strip().lower() not in MIXED_SECTORS else None


def anchors(mine: list[dict], facts: dict[str, dict]) -> list[dict]:
    """The reader's graded shares: owned (most money first), then watched."""
    known = [m for m in mine if tier_key(_n((facts.get(m["code"]) or {}).get("score"))) != "unknown"]
    owned = sorted([m for m in known if m.get("held")], key=lambda m: (-(_n(m.get("value")) or 0.0), m["code"]))
    watched = sorted([m for m in known if m.get("watched") and not m.get("held")], key=lambda m: m["code"])
    return ([{"code": m["code"], "rel": "own", "holding_signal": m.get("holding_signal")} for m in owned]
            + [{"code": m["code"], "rel": "watch", "holding_signal": None} for m in watched])


def _kind(anchor: dict, a: dict, c: dict) -> Optional[str]:
    biz = business(a)
    if not biz or biz != business(c):
        return None
    if not rc._poor(a, anchor["holding_signal"]):
        return "like"
    ahead = (_n(c.get("score")) or 0.0) >= (_n(a.get("score")) or 0.0) + rc.UPGRADE_GAP
    return "stronger" if ahead else None


def _words(kind: str, anchor: dict, a: dict, c: dict, levels: dict[str, dict]) -> tuple[str, str]:
    ac, cc = a["code"], c["code"]
    rel_en, rel_bn = REL[anchor["rel"]]
    if kind == "like":
        en, bn = f"In the same sector as {ac}, {rel_en}.", f"{rel_bn} {ac}-এর একই সেক্টরের কোম্পানি।"
        shared = shared_traits(levels.get(ac), levels.get(cc))
        if shared:
            en += f" In common: {', '.join(s[0] for s in shared)}."
            bn += f" দুটির মিল: {', '.join(s[1] for s in shared)}।"
        return en, bn

    en = f"In the same sector as {ac}, {rel_en}, and stronger."
    bn = f"{rel_bn} {ac}-এর একই সেক্টরের কোম্পানি, তবে আরও শক্তিশালী।"
    weak = _checks(a)[1]
    better = [k for k in weak if k in _checks(c)[0]]
    if better:
        if len(better) == len(weak) > 1:
            on_en = {2: "both", 3: "all three", 4: "all four"}[len(weak)]
            on_bn = {2: "দুটিতেই", 3: "তিনটিতেই", 4: "চারটিতেই"}[len(weak)]
        else:
            on_en = _join([_CHECK[k][0] for k in better])
            on_bn = _join_loc(better)
        en += f" {ac} is weak on {_join([_CHECK[k][0] for k in weak])}; {cc} is strong on {on_en}."
        bn += f" {ac} {_join_loc(weak)} দুর্বল; {cc} {on_bn} শক্তিশালী।"
    else:
        ta, tc = tier_key(_n(a.get("score"))), tier_key(_n(c.get("score")))
        if ta != tc:
            en += f" We grade {ac} {TIER_WORDS[ta].lower()} and {cc} {TIER_WORDS[tc].lower()}."
            bn += f" গ্রেড অনুযায়ী {ac} {TIER_WORDS_BN[ta]}, আর {cc} {TIER_WORDS_BN[tc]}।"
    return en, bn


def ties(mine: list[dict], codes: list[str], facts: dict[str, dict], levels: dict[str, dict]) -> dict[str, dict]:
    """{Buy List code: {kind, anchor, rel, en, bn}} for the companies tied to a
    share of the reader's. A share they already own or watch gets none."""
    own = {m["code"] for m in mine}
    line = anchors(mine, facts)
    out: dict[str, dict] = {}
    for code in codes:
        c = facts.get(code)
        if not c or code in own:
            continue
        found = [(a, k) for a in line if (k := _kind(a, facts[a["code"]], c))]
        if not found:
            continue
        # min keeps the first of equals: the anchors' own order (most money).
        a, kind = min(found, key=lambda f: (f[0]["rel"] != "own", f[1] != "stronger"))
        en, bn = _words(kind, a, facts[a["code"]], c, levels)
        out[code] = {"kind": kind, "anchor": a["code"], "rel": a["rel"], "en": en, "bn": bn}
    return out


def starter(cands: list[dict], levels: dict[str, dict], n: int = STARTER_N) -> list[dict]:
    """Strong, well-known companies for an empty watchlist: big ones first, one
    a sector, at most two banks / finance / insurers. Free for every reader."""
    ranked = sorted(cands, key=lambda c: (-((levels.get(c["code"]) or {}).get("trading") or 0),
                                          -(_n(c.get("conviction")) or 0.0), c["code"]))
    out, sectors, fin = [], set(), 0
    for c in ranked:
        if len(out) >= n:
            break
        sec = c.get("sector") or ""
        is_fin = (c.get("sector_class") or "GENERAL") in _FINANCIAL
        if sec in sectors or (is_fin and fin >= STARTER_FINANCIALS):
            continue
        en, bn, _said = rc._top_why(c, levels.get(c["code"]), explore=True)
        out.append({"code": c["code"], "name": c.get("name"), "price": _n(c.get("ltp")),
                    "change_pct": _n(c.get("change_pct")), "why_en": en, "why_bn": bn})
        sectors.add(sec)
        fin += 1 if is_fin else 0
    return out
