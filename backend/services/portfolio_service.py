"""Portfolio derivation: turn a transaction ledger into holdings + realized P&L.

The user document stores a `transactions` array (the source of truth) and a
derived `portfolio` array (a cache of current holdings, kept in the exact shape
the frontend has always consumed). Everything here is pure — no DB access — so
it can be unit-tested and reused by the router and any future endpoint.

Transaction shape:
    {id, trading_code, side: "buy"|"sell", price, qty, fee, date, created_at}

Cost basis uses FIFO: sells consume the oldest open buy lots first. Fees are
folded into per-share cost on buys and netted off proceeds on sells, so realized
P&L is net of round-trip charges.
"""
from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import Optional

_EPS = 1e-9


def _sort_key(t: dict) -> tuple:
    return (str(t.get("date") or ""), str(t.get("created_at") or ""))


def sort_transactions(transactions: list[dict]) -> list[dict]:
    """Chronological order: by trade date, then insertion time as a tiebreak."""
    return sorted(transactions, key=_sort_key)


def _by_code(transactions: list[dict]) -> dict[str, list[dict]]:
    out: dict[str, list[dict]] = {}
    for t in sort_transactions(transactions):
        code = (t.get("trading_code") or "").upper()
        out.setdefault(code, []).append(t)
    return out


def _date_part(value) -> Optional[str]:
    """Return the YYYY-MM-DD portion of an ISO date/datetime string."""
    if not value:
        return None
    s = str(value)
    return s[:10] if len(s) >= 10 else s


def derive_holdings(transactions: list[dict]) -> list[dict]:
    """Reduce the ledger to current open positions (FIFO).

    Returns holdings in the legacy shape {id, trading_code, buy_price, qty,
    added_at}: buy_price is the weighted-average cost of the still-open lots,
    added_at is the date of the oldest open lot. Codes with zero net qty are
    dropped. id == trading_code (stable — used for React keys and legacy shims).
    """
    holdings: list[dict] = []
    for code, txns in _by_code(transactions).items():
        lots: list[dict] = []  # FIFO queue of {qty, cost_per_share, date}
        for t in txns:
            qty = float(t.get("qty") or 0)
            price = float(t.get("price") or 0)
            fee = float(t.get("fee") or 0)
            if qty <= 0:
                continue
            if t.get("side") == "sell":
                remaining = qty
                while remaining > _EPS and lots:
                    lot = lots[0]
                    take = min(lot["qty"], remaining)
                    lot["qty"] -= take
                    remaining -= take
                    if lot["qty"] <= _EPS:
                        lots.pop(0)
                # oversell beyond holdings is rejected at write time
            else:
                cost_per_share = price + (fee / qty if qty else 0)
                lots.append(
                    {"qty": qty, "cost_per_share": cost_per_share, "date": _date_part(t.get("date"))}
                )
        net_qty = sum(l["qty"] for l in lots)
        if net_qty <= _EPS:
            continue
        total_cost = sum(l["qty"] * l["cost_per_share"] for l in lots)
        avg_price = total_cost / net_qty if net_qty else 0
        holdings.append(
            {
                "id": code,
                "trading_code": code,
                "buy_price": round(avg_price, 4),
                "qty": int(round(net_qty)),
                "added_at": lots[0]["date"] if lots else None,
            }
        )
    holdings.sort(key=lambda h: (h.get("added_at") or "", h["trading_code"]))
    return holdings


