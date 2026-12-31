"""
Read-only look at the recommendation engine on live data — run it before
deploying a change to ``backend/services/recommend.py``.

    py scripts/recommend_preview.py                     # funnels + Buy List ties for sample readers
    py scripts/recommend_preview.py --codes GP,BATBC    # a reader who follows these
    py scripts/recommend_preview.py --held SQURPHARMA:100 --codes GP
    py scripts/recommend_preview.py --portfolio EBL:500,CITYBANK:400

Writes nothing. Checks to eyeball: every tie names a real share of the reader's
in the same business, and the starter shares are familiar strong names.
"""
from __future__ import annotations

import argparse
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.stdout.reconfigure(encoding="utf-8")  # Bengali in the --bn view

from backend.services import recommend_service as rs  # noqa: E402
from backend.services import share_ties as st  # noqa: E402
from backend.services.signal_service import build_signals, holding_signal  # noqa: E402
from backend.services.tiers import tier_key  # noqa: E402


def _holdings(spec: str) -> list[dict]:
    """"CODE:QTY,…" -> portfolio-GET-shaped rows bought at today's price."""
    facts = rs.pool()["facts"]
    sigs = build_signals()
    out = []
    for part in [p for p in (spec or "").split(",") if p.strip()]:
        code, _, qty = part.strip().upper().partition(":")
        price = (facts.get(code) or {}).get("ltp") or 0.0
        sig = sigs.get(code)
        out.append({"trading_code": code, "qty": int(qty or 100), "buy_price": price,
                    "signal": holding_signal(sig, 0.0, (sig or {}).get("p4_val"))})
    return out


def _print_ties(title: str, held: list[dict], watched: list[str], bn: bool) -> None:
    L = "bn" if bn else "en"
    p = rs.explore_pool()
    codes = [i["code"] for i in rs._buy_list()]
    got = st.ties(rs._mine(held, watched, p["facts"]), codes, p["facts"], p["levels"])
    print(f"\n=== {title}: {len(got)} of {len(codes)} Buy List companies tied")
    for code, t in got.items():
        print(f"      {code:<11} [{t['kind']}] {t[L]}")


def _print_plan(res: dict, bn: bool) -> None:
    L = "bn" if bn else "en"
    print("\n=== Portfolio — what to buy next")
    for g in res["gaps"]:
        print("  gap:", g[L])
    for p in res["picks"]:
        print(f"  {p['kind']:<10} {p['code']:<11} {p.get('replaces') or '':<10} {p['why_' + L]}  {p['suggest']}")
    if res.get("none_reason"):
        print("  none:", res["none_reason"][L])


def _samples() -> dict[str, tuple[str, list[str]]]:
    """Synthetic readers picked from today's data."""
    facts = rs.pool()["facts"]
    weak = sorted([f for f in facts.values() if tier_key(f.get("score")) == "weak" and f.get("sector")
                   in {"Pharmaceuticals & Chemicals", "Insurance", "Bank", "Textile"}],
                  key=lambda f: f.get("mcap_mn") or 0, reverse=True)
    payers = sorted([f for f in facts.values() if tier_key(f.get("score")) in ("good", "excellent")
                     and (f.get("div_yield_pct") or 0) >= 5], key=lambda f: -(f.get("div_yield_pct") or 0))
    return {
        "Bank-heavy portfolio": ("EBL:2000,CITYBANK:1500,BRACBANK:800", ["DUTCHBANGL"]),
        "Weak-stock watchlist": ("", [f["code"] for f in weak[:4]]),
        "Dividend lover": ("", [f["code"] for f in payers[:5]]),
        "One-stock beginner": ("SQURPHARMA:50", []),
    }


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--codes", default="", help="followed codes, comma-separated")
    ap.add_argument("--held", default="", help="owned CODE:QTY, comma-separated")
    ap.add_argument("--portfolio", default="", help="CODE:QTY holdings for 'what to buy next'")
    ap.add_argument("--bn", action="store_true", help="print the Bengali words")
    a = ap.parse_args()

    p = rs.pool()
    f = p["funnel"]
    print(f"BUY gate (Buy List, what to buy next) as of {p['as_of']}: "
          f"{f['rated']} rated · {f['buys']} Buy signals · {f['passed']} pass every check")
    for c in f["checks"]:
        print(f"    {c['left']:>3} left after: {c['en']}")
    e = rs.explore_pool()["funnel"]
    print(f"EXPLORE gate (Buy List pool, starter shares): {e['rated']} rated · {e['passed']} pass every check")
    for c in e["checks"]:
        print(f"    {c['left']:>3} left after: {c['en']}")

    user = {"user_id": None}
    if a.codes or a.held:
        _print_ties("Your reader", _holdings(a.held), [c.strip().upper() for c in a.codes.split(",") if c.strip()], a.bn)
    elif not a.portfolio:
        on = {i["code"] for i in rs._buy_list()}
        ep = rs.explore_pool()
        print("\n=== Starter shares:", [i["code"] for i in st.starter([c for c in ep["cands"] if c["code"] not in on], ep["levels"])])
        for title, (held, watched) in _samples().items():
            _print_ties(f"{title} (held {held or '-'}, follows {','.join(watched) or '-'})", _holdings(held), watched, a.bn)
            if held:
                _print_plan(rs.for_portfolio(user, _holdings(held), watched), a.bn)
    if a.portfolio:
        _print_plan(rs.for_portfolio(user, _holdings(a.portfolio), []), a.bn)


if __name__ == "__main__":
    main()
