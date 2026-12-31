from typing import Annotated, Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field, field_validator

from backend.routers.auth import get_current_user
from backend.services import entitlements
from backend.services import portfolio_ledger as ledger
from backend.services import portfolio_store as store

router = APIRouter(prefix="/api/user/portfolio", tags=["portfolio"])

# Every endpoint takes `?pid=` — the main portfolio when absent. Extra
# portfolios are Premium: anyone can read their own, only a premium account can
# create one or change one (a lapsed trial keeps its numbers, read-only).


# --------------------------------------------------------------------------- #
# Request bodies
# --------------------------------------------------------------------------- #


def _positive(v, name):
    if v is not None and v <= 0:
        raise ValueError(f"{name} must be positive")
    return v


# Finite, bounded numbers: JSON accepts NaN / Infinity, and one stored NaN made
# that reader's portfolio and home bundle 500 (JSON can't encode it).
Price = Annotated[float, Field(allow_inf_nan=False, le=10_000_000)]
Qty = Annotated[int, Field(le=1_000_000_000)]


class AddHoldingBody(BaseModel):
    trading_code: str = Field(..., max_length=20)
    buy_price: Price
    qty: Qty

    @field_validator("trading_code")
    @classmethod
    def upper_code(cls, v: str) -> str:
        return v.strip().upper()

    @field_validator("buy_price")
    @classmethod
    def positive_price(cls, v: float) -> float:
        return _positive(v, "buy_price")

    @field_validator("qty")
    @classmethod
    def positive_qty(cls, v: int) -> int:
        return _positive(v, "qty")


class AddHoldingsBody(BaseModel):
    """Many shares in one go (2027-01-01)."""
    items: list[AddHoldingBody] = Field(..., min_length=1, max_length=100)


class UpdateHoldingBody(BaseModel):
    buy_price: Optional[Price] = None
    qty: Optional[Qty] = None

    @field_validator("buy_price")
    @classmethod
    def positive_price(cls, v: Optional[float]) -> Optional[float]:
        return _positive(v, "buy_price")

    @field_validator("qty")
    @classmethod
    def positive_qty(cls, v: Optional[int]) -> Optional[int]:
        return _positive(v, "qty")


class SellBody(BaseModel):
    qty: Qty
    price: Price

    @field_validator("qty")
    @classmethod
    def positive_qty(cls, v: int) -> int:
        return _positive(v, "qty")

    @field_validator("price")
    @classmethod
    def positive_price(cls, v: float) -> float:
        return _positive(v, "price")


class SettingsBody(BaseModel):
    fee_pct: Optional[float] = None
    div_tax_pct: Optional[float] = None


class PortfolioNameBody(BaseModel):
    name: str


class CheckBody(BaseModel):
    """What the page's five checks say today (worked out in the browser):
    ``shares`` = {code: [company, price, dividend]} in the check's own words."""
    fine: int = Field(..., ge=0, le=5)
    shares: dict[str, list[str]] = Field(..., max_length=200)


# --------------------------------------------------------------------------- #
# Helpers
# --------------------------------------------------------------------------- #


def _pid(pid: Optional[str]) -> str:
    return (pid or ledger.MAIN_PID).strip() or ledger.MAIN_PID


def _load(user: dict, pid: str) -> dict:
    try:
        return store.load(user["user_id"], pid)
    except KeyError:
        raise HTTPException(status_code=404, detail="Portfolio not found")


def _writable(user: dict, pid: str) -> None:
    if pid != ledger.MAIN_PID and not entitlements.is_premium(user):
        raise HTTPException(status_code=403, detail=store.LIMIT_PORTFOLIOS)


def _save(user: dict, pid: str, **kw) -> dict:
    try:
        return store.save(user["user_id"], pid, **kw)
    except KeyError:
        raise HTTPException(status_code=404, detail="Portfolio not found")


def _matches(h: dict, holding_id: str) -> bool:
    """True when a stored holding is addressed by `holding_id`.

    Holdings written by this router use id == trading_code, but rows created by
    the original router carry a uuid id, which `normalize_holding` preserves and
    users' cached frontends still send. Accept the exact id or the trading code —
    codes never look like uuids, so the two can't collide."""
    hid = holding_id.strip()
    return h.get("id") == hid or (h.get("trading_code") or "").upper() == hid.upper()


def _actions() -> dict:
    from backend.services.db_service import load_corporate_actions

    try:
        return load_corporate_actions()
    except Exception:  # noqa: BLE001 — corrections are an enrichment, never a blocker
        return {}


def _last_trade() -> dict:
    """{code: date of its latest trade}. A bonus / dividend waits for the first
    trade after its record date; with no prices nothing is applied."""
    from backend.services.db_service import load_latest_prices

    try:
        return {c: str(p.get("date") or "")[:10] for c, p in load_latest_prices().items()}
    except Exception:  # noqa: BLE001
        return {}


def _with_signals(holdings: list[dict], user_id: Optional[str] = None) -> list[dict]:
    """Holdings enriched with the personalized advice (signal_service.
    holding_signals_for: weight-, sector- and release-line aware).

    Signals come from the canonical signal service — the frontend renders them
    and never re-derives buy/sell advice. `user_id` reads the advice stored by
    the daily flip recorder, so the release lines hold here too."""
    from backend.services.db_service import load_latest_prices
    from backend.services.portfolio_signal_service import stored_signals
    from backend.services.signal_service import build_signals, holding_signals_for

    try:
        prices = load_latest_prices()
        signals = build_signals()
    except Exception:  # noqa: BLE001 — signals are an enrichment, never a blocker
        prices, signals = {}, {}
    try:
        prev = stored_signals(user_id) if user_id else {}
    except Exception:  # noqa: BLE001
        prev = {}
    advice = holding_signals_for(holdings, prices, signals, prev)
    return [{**h, "signal": advice.get((h.get("trading_code") or "").upper())} for h in holdings]


def _state(user: dict, pid: str) -> dict:
    """The holdings + log for one portfolio, after applying any corporate action
    the daily job hasn't reached yet (same rule, so the page is never a day behind)."""
    state = _load(user, pid)
    acts, traded = _actions(), _last_trade()
    holdings, log, applied = ledger.apply_auto(state["holdings"], state["log"], acts, traded)
    if applied:
        state = _save(user, pid, holdings=holdings, log=log)
    suggestions = [a for a in ledger.pending_actions(state["holdings"], state["log"], acts, traded)
                   if not a["auto"]]
    return {**state, "suggestions": suggestions}


def _response(user: dict, pid: str, state: Optional[dict] = None) -> dict:
    state = state or _state(user, pid)
    if "suggestions" not in state:
        state = {**state, "suggestions": [
            a for a in ledger.pending_actions(state["holdings"], state["log"], _actions(), _last_trade())
            if not a["auto"]
        ]}
    return {
        "pid": state["pid"],
        "name": state["name"],
        "holdings": _with_signals(state["holdings"], user["user_id"]),
        "log": state["log"],
        "suggestions": state["suggestions"],
        "settings": store.load_settings(user["user_id"]),
        "portfolios": store.list_portfolios(user["user_id"]),
    }


# --------------------------------------------------------------------------- #
# Read
# --------------------------------------------------------------------------- #


@router.get("")
def get_portfolio(current_user: dict = Depends(get_current_user), pid: Optional[str] = None):
    """Holdings (with signals), the trade/dividend/bonus log, older corporate
    actions waiting for the reader's OK, cost settings and the portfolio list."""
    return _response(current_user, _pid(pid))


@router.get("/history")
def get_history(current_user: dict = Depends(get_current_user), pid: Optional[str] = None):
    """Daily value snapshots + DSEX over the same days, and a replay of today's
    shares over the last few months for readers with few snapshots."""
    from backend.services.portfolio_daily import history

    p = _pid(pid)
    state = _load(current_user, p)
    return history(current_user["user_id"], p, state["holdings"])


@router.get("/dividend-year")
def get_dividend_year(current_user: dict = Depends(get_current_user), pid: Optional[str] = None):
    """Cash likely to reach this portfolio over the next 12 months, by month and
    share. The total is free; which months and shares is Premium (screen-only)."""
    from backend.services.portfolio_pages_service import dividend_year

    return dividend_year(_load(current_user, _pid(pid))["holdings"])


@router.get("/month")
def get_month(current_user: dict = Depends(get_current_user), pid: Optional[str] = None,
              month: Optional[str] = None):
    """One finished month on one page (`month` = YYYY-MM, the newest by default)."""
    from backend.services.portfolio_pages_service import month_page

    p = _pid(pid)
    return month_page(current_user["user_id"], p, _load(current_user, p), month)


@router.post("/check")
def post_check(body: CheckBody, current_user: dict = Depends(get_current_user), pid: Optional[str] = None):
    """Keep what the five checks say today; returns the check from about a week
    ago (None until one is stored), so the page can say what changed."""
    from backend.services.portfolio_pages_service import save_check

    p = _pid(pid)
    _load(current_user, p)  # 404 for a portfolio that isn't theirs
    try:
        return save_check(current_user["user_id"], p, body.fine, body.shares)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.get("/watch-events")
def get_watch_events(current_user: dict = Depends(get_current_user)):
    """What the watcher spotted on the reader's stocks in the last 30 days.
    Shipped to every reader (the page shows a free reader the count and the
    week's `free` event, the rest behind the lock); premium readers get the
    full push, free readers a capped teaser."""
    from backend.services.portfolio_daily import recent_events

    return {"events": recent_events(current_user["user_id"])}


# --------------------------------------------------------------------------- #
# Holdings
# --------------------------------------------------------------------------- #


@router.post("/holdings", status_code=201)
def add_holding(body: AddHoldingBody, current_user: dict = Depends(get_current_user),
                pid: Optional[str] = None):
    p = _pid(pid)
    _writable(current_user, p)
    # After any bonus / dividend that is due, so a new buy never joins its count.
    state = _state(current_user, p)
    holdings = [dict(h) for h in state["holdings"]]
    holding = _add_to(holdings, body, current_user)
    log = ledger.append(state["log"], ledger.buy_entry(body.trading_code, body.qty, body.buy_price))
    saved = _save(current_user, p, holdings=holdings, log=log)
    return {"holding": holding, "holdings": saved["holdings"], "log": saved["log"]}


@router.post("/holdings/bulk", status_code=201)
def add_holdings(body: AddHoldingsBody, current_user: dict = Depends(get_current_user),
                 pid: Optional[str] = None):
    """Every share of a pasted list, written in one save: all of them or none."""
    p = _pid(pid)
    _writable(current_user, p)
    state = _state(current_user, p)
    holdings = [dict(h) for h in state["holdings"]]
    for item in body.items:
        _add_to(holdings, item, current_user)
    log = ledger.append(
        state["log"], *(ledger.buy_entry(i.trading_code, i.qty, i.buy_price) for i in body.items)
    )
    saved = _save(current_user, p, holdings=holdings, log=log)
    return {"holdings": saved["holdings"], "log": saved["log"]}


def _add_to(holdings: list[dict], body: AddHoldingBody, current_user: dict) -> dict:
    """Put one buy into ``holdings`` (changed in place); returns the holding."""
    code = body.trading_code
    existing = next((h for h in holdings if h["trading_code"] == code), None)
    if entitlements.holdings_add_blocked(
        len(holdings), existing is None, entitlements.limits_for(current_user)["holdings"]
    ):
        raise HTTPException(status_code=403, detail=entitlements.LIMIT_HOLDINGS)
    if not existing and len(holdings) >= entitlements.HARD_LIMITS["holdings"]:
        raise HTTPException(
            status_code=400,
            detail=f"A portfolio can hold up to {entitlements.HARD_LIMITS['holdings']} shares.",
        )
    if existing:
        # Merge: weighted-average cost across the combined quantity.
        new_qty = existing["qty"] + body.qty
        total_cost = existing["qty"] * existing["buy_price"] + body.qty * body.buy_price
        existing["buy_price"] = round(total_cost / new_qty, 4) if new_qty else 0
        existing["qty"] = new_qty
        holding = existing
    else:
        holding = {
            "id": code,
            "trading_code": code,
            "buy_price": round(body.buy_price, 4),
            "qty": body.qty,
            "added_at": ledger._today_iso(),
        }
        holdings.append(holding)
    return holding


@router.put("/holdings/{holding_id}")
def update_holding(
    holding_id: str,
    body: UpdateHoldingBody,
    current_user: dict = Depends(get_current_user),
    pid: Optional[str] = None,
):
    """Correct a holding's quantity or average price. A correction, not a
    trade — nothing is written to the log."""
    p = _pid(pid)
    _writable(current_user, p)
    holdings = [dict(h) for h in _load(current_user, p)["holdings"]]
    holding = next((h for h in holdings if _matches(h, holding_id)), None)
    if holding is None:
        raise HTTPException(status_code=404, detail="Holding not found")
    if body.buy_price is not None:
        holding["buy_price"] = round(body.buy_price, 4)
    if body.qty is not None:
        holding["qty"] = body.qty
    saved = _save(current_user, p, holdings=holdings)
    return {"holding": holding, "holdings": saved["holdings"]}


@router.delete("/holdings/{holding_id}")
def delete_holding(holding_id: str, current_user: dict = Depends(get_current_user),
                   pid: Optional[str] = None):
    """Remove a holding that was added by mistake. A sale goes through /sell."""
    p = _pid(pid)
    _writable(current_user, p)
    holdings = _load(current_user, p)["holdings"]
    updated = [h for h in holdings if not _matches(h, holding_id)]
    if len(updated) == len(holdings):
        raise HTTPException(status_code=404, detail="Holding not found")
    saved = _save(current_user, p, holdings=updated)
    return {"holdings": saved["holdings"]}


@router.post("/holdings/{holding_id}/sell")
def sell_holding(holding_id: str, body: SellBody, current_user: dict = Depends(get_current_user),
                 pid: Optional[str] = None):
    """Sell some or all shares. The profit (sale price − average cost) is kept
    in the log; selling everything removes the holding."""
    p = _pid(pid)
    _writable(current_user, p)
    # After any bonus / dividend that is due, so the sale is on today's count.
    state = _state(current_user, p)
    held = next((h for h in state["holdings"] if _matches(h, holding_id)), None)
    if held is None:
        raise HTTPException(status_code=404, detail="Holding not found")
    try:
        holdings, entry = ledger.sell(state["holdings"], held["trading_code"], body.qty, body.price)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    saved = _save(current_user, p, holdings=holdings, log=ledger.append(state["log"], entry))
    return {"holdings": saved["holdings"], "log": saved["log"], "entry": entry}


# --------------------------------------------------------------------------- #
# Log + corporate actions
# --------------------------------------------------------------------------- #


@router.delete("/log/{entry_id}")
def delete_log_entry(entry_id: str, current_user: dict = Depends(get_current_user),
                     pid: Optional[str] = None):
    """Drop a buy/sell row from the history. Holdings are not touched."""
    p = _pid(pid)
    _writable(current_user, p)
    state = _load(current_user, p)
    try:
        log = ledger.remove_trade(state["log"], entry_id)
    except KeyError:
        raise HTTPException(status_code=404, detail="Entry not found")
    return _response(current_user, p, _save(current_user, p, log=log))


def _find_pending(state: dict, action_id: str) -> dict:
    action = next((a for a in ledger.pending_actions(state["holdings"], state["log"], _actions(),
                                                     _last_trade())
                   if a["id"] == action_id), None)
    if action is None:
        raise HTTPException(status_code=404, detail="Nothing to apply")
    return action


@router.post("/actions/{action_id}/apply")
def apply_action(action_id: str, current_user: dict = Depends(get_current_user),
                 pid: Optional[str] = None):
    """Confirm an older bonus issue / cash dividend the reader was owed."""
    p = _pid(pid)
    _writable(current_user, p)
    state = _load(current_user, p)
    holdings, log, _ = ledger.apply_action(state["holdings"], state["log"], _find_pending(state, action_id))
    return _response(current_user, p, _save(current_user, p, holdings=holdings, log=log))


@router.post("/actions/{action_id}/dismiss")
def dismiss_action(action_id: str, current_user: dict = Depends(get_current_user),
                   pid: Optional[str] = None):
    """"Not mine / already counted" — the action is never offered again."""
    p = _pid(pid)
    _writable(current_user, p)
    state = _load(current_user, p)
    log = ledger.dismiss_action(state["log"], _find_pending(state, action_id))
    return _response(current_user, p, _save(current_user, p, log=log))


@router.post("/actions/{entry_id}/undo")
def undo_action(entry_id: str, current_user: dict = Depends(get_current_user),
                pid: Optional[str] = None):
    """Reverse an applied bonus / dividend (bought too late, already counted)."""
    p = _pid(pid)
    _writable(current_user, p)
    state = _load(current_user, p)
    try:
        holdings, log = ledger.undo_action(state["holdings"], state["log"], entry_id)
    except KeyError:
        raise HTTPException(status_code=404, detail="Entry not found")
    except ValueError as e:  # a later trade or a smaller holding: not exactly undoable
        raise HTTPException(status_code=400, detail=str(e))
    return _response(current_user, p, _save(current_user, p, holdings=holdings, log=log))


@router.put("/settings")
def put_settings(body: SettingsBody, current_user: dict = Depends(get_current_user)):
    """The reader's own brokerage fee % and dividend tax % (for net figures)."""
    return {"settings": store.save_settings(current_user["user_id"], body.model_dump())}


# --------------------------------------------------------------------------- #
# Portfolios (Premium: more than one)
# --------------------------------------------------------------------------- #


@router.get("/portfolios")
def get_portfolios(current_user: dict = Depends(get_current_user)):
    return {"portfolios": store.list_portfolios(current_user["user_id"])}


@router.post("/portfolios", status_code=201)
def create_portfolio(body: PortfolioNameBody, current_user: dict = Depends(get_current_user)):
    if not entitlements.is_premium(current_user):
        raise HTTPException(status_code=403, detail=store.LIMIT_PORTFOLIOS)
    try:
        created = store.create(current_user["user_id"], body.name)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    return {"portfolio": created, "portfolios": store.list_portfolios(current_user["user_id"])}


@router.patch("/portfolios/{pid}")
def rename_portfolio(pid: str, body: PortfolioNameBody, current_user: dict = Depends(get_current_user)):
    _writable(current_user, pid)
    try:
        store.rename(current_user["user_id"], pid, body.name)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except KeyError:
        raise HTTPException(status_code=404, detail="Portfolio not found")
    return {"portfolios": store.list_portfolios(current_user["user_id"])}


@router.delete("/portfolios/{pid}")
def delete_portfolio(pid: str, current_user: dict = Depends(get_current_user)):
    """Deleting is always allowed — a lapsed trial can still clear its data."""
    try:
        store.delete(current_user["user_id"], pid)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except KeyError:
        raise HTTPException(status_code=404, detail="Portfolio not found")
    return {"portfolios": store.list_portfolios(current_user["user_id"])}
