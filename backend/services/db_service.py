"""
MongoDB query helpers — cached loaders for FastAPI routes.
All functions return plain Python dicts/lists (JSON-serialisable).
"""
import logging
import threading
import time
from collections import OrderedDict
from datetime import datetime, timedelta
from typing import Optional
from pymongo import MongoClient
from backend.config import MONGODB_URI, MONGODB_DB_NAME
from utils.dividend_years import OTHER_COMPANY_TITLE_RE

# Ledger rows that are another group company's dividend ("Dividend declaration of
# a Subsidiary") are not this company's — every ledger read leaves them out.
OWN_DIVIDENDS = {"title": {"$not": OTHER_COMPANY_TITLE_RE}}

# ---------------------------------------------------------------------------
# Connection singleton
# ---------------------------------------------------------------------------

_client: Optional[MongoClient] = None
_db = None

# Conservative pool for Render Starter (512 MB / 0.5 vCPU) + Atlas M0's small
# connection cap: keep sockets few, let idle ones drop, and fail fast rather
# than pile up waiting connections during a DB blip.
_POOL_KWARGS = dict(
    maxPoolSize=10,
    minPoolSize=0,
    maxIdleTimeMS=60_000,
    serverSelectionTimeoutMS=5_000,
    connectTimeoutMS=5_000,
    # Without these a hung Atlas node blocks request threads forever and ten
    # stuck operations exhaust the pool.
    socketTimeoutMS=20_000,
    waitQueueTimeoutMS=5_000,
    # Idle check on each Atlas server once a minute instead of every 10 s.
    # Render bills what the backend sends ("Service-Initiated" bandwidth) and
    # the 10 s default sent ~6x more idle traffic (measured 2026-11-23). Not
    # slower to notice a failover: the driver streams server changes as they
    # happen, and a network error re-checks the server at once.
    # (Wire compression was tried the same day: this Atlas tier offers none.)
    heartbeatFrequencyMS=60_000,
)


# Delivery logs (push_sends / email_sends) auto-expire after this long. Every
# campaign id is day-scoped (daily-YYYYMMDD, psig-<user>-<day>, pa-<alert>-<day>,
# evt-…-<day>), so dropping old rows can never re-open a send.
DELIVERY_LOG_TTL_SECONDS = 180 * 86_400


def drop_index_if_exists(col, name: str) -> None:
    """Remove an index an earlier version created; no-op when already gone."""
    from pymongo.errors import OperationFailure
    try:
        col.drop_index(name)
    except OperationFailure:
        pass


def get_db():
    global _client, _db
    if _db is None:
        _client = MongoClient(MONGODB_URI, **_POOL_KWARGS)
        _db = _client[MONGODB_DB_NAME]
    return _db


def close_db() -> None:
    """Close the shared client and reset the singleton (FastAPI shutdown)."""
    global _client, _db
    if _client is not None:
        _client.close()
    _client = None
    _db = None


# ---------------------------------------------------------------------------
# Simple TTL cache decorator
# ---------------------------------------------------------------------------

_ALL_CACHES: list = []
# The caches that hold today's prices (marked `prices=True`). A market-hours
# price scrape clears only these (`clear_price_caches`): the scores snapshot,
# financials, news, research and the recommendation pool didn't change, and
# rebuilding all of them every 10-20 minutes spiked the 512 MB worker.
_PRICE_CACHES: list = []

# ---------------------------------------------------------------------------
# Keep a cache until its data changes (2026-11-23, Render bandwidth).
#
# Market data changes only when a job writes it, and every such job clears the
# caches when it finishes (scrape-all / scrape-quick / the morning brief call
# `POST /api/scores/refresh`; an admin recompute clears in-process). Between
# those clears the 5-15 minute timers only re-read the same rows: a full round
# of the site-wide caches is ~58 MB from Atlas, and after the close nothing
# changes until the next day. So an entry past its timer is still served while:
#   - no clear has happened since it was built (the generation counters below:
#     a full clear moves both, a price clear moves `prices`),
#   - it was built on the same Dhaka day (dates, "days left", "this week"), and
#   - it is younger than KEEP_UNCHANGED_SECONDS (a safety net for a lost clear
#     call or a manual script that writes without clearing).
# Inside its timer an entry is served exactly as before. Off by default for
# per-key caches with many entries (a crawl would keep hundreds of per-stock
# payloads resident on the 512 MB worker) and for caches over data readers
# write (`keep=False`: visit counts, reviews, a reader's own history).
# ---------------------------------------------------------------------------
KEEP_UNCHANGED_SECONDS = 6 * 3600
_DHAKA_OFFSET_S = 6 * 3600
_gen_lock = threading.Lock()
_GEN = {"all": 0, "prices": 0}


def cache_stamp(now: Optional[float] = None) -> tuple:
    """What an entry is built against: (full-clear gen, price-clear gen, Dhaka day)."""
    now = time.time() if now is None else now
    return (_GEN["all"], _GEN["prices"], int((now + _DHAKA_OFFSET_S) // 86_400))


def entry_current(at: float, stamp: tuple, ttl_seconds: float, keep: bool,
                  now: Optional[float] = None, prices: bool = False,
                  reads_prices: bool = True) -> bool:
    """True while an entry built at `at` under `stamp` may still be served.

    `prices`: a price cache (a price clear drops it at once).
    `reads_prices=False`: data no price scrape touches (the scores snapshot),
    so a price clear doesn't end its keep-while-unchanged grace either."""
    now = time.time() if now is None else now
    current = cache_stamp(now)
    if stamp[2] != current[2]:          # a new Dhaka day: rebuild
        return False
    # Built before a clear that covers it (a read still running when the clear
    # landed): stale at once, never served for a whole timer.
    if stamp[0] != current[0] or (prices and stamp[1] != current[1]):
        return False
    age = now - at
    if age < ttl_seconds:
        return True
    unchanged = stamp[1] == current[1] or not reads_prices
    return keep and unchanged and age < max(ttl_seconds, KEEP_UNCHANGED_SECONDS)


# Caches kept outside `_ttl_cache` that a clear must drop too (the stock
# report's own cache registers here when it is first imported).
_AFTER_CLEAR: list = []


def after_clear(fn) -> None:
    """Run `fn()` after every clear, full or prices only."""
    if fn not in _AFTER_CLEAR:
        _AFTER_CLEAR.append(fn)


def _run_after_clear() -> None:
    for fn in list(_AFTER_CLEAR):
        try:
            fn()
        except Exception:  # noqa: BLE001 — a clear must never fail half-way
            logging.getLogger(__name__).exception("cache clear hook failed")


def clear_all_caches() -> None:
    """Drop every `_ttl_cache` entry in the process (post-scrape refresh)."""
    with _gen_lock:
        _GEN["all"] += 1
        _GEN["prices"] += 1
    for clear in _ALL_CACHES:
        clear()
    _run_after_clear()


def clear_price_caches() -> None:
    """Drop only the caches marked `prices=True` (market-hours price scrape).
    Moving the price generation also ends the keep-while-unchanged grace of
    every other cache, so one that reads today's prices still picks them up on
    its own timer, as before."""
    with _gen_lock:
        _GEN["prices"] += 1
    for clear in _PRICE_CACHES:
        clear()
    _run_after_clear()


# ---------------------------------------------------------------------------
# The data mark (2026-11-24). Every job that writes market data bumps a small
# row in Mongo (`app_settings` `_id: "data_version"`, counters `all` and
# `prices`, written by main.py `_mark_data_changed`) before it calls
# `POST /api/scores/refresh`. The web process looks at that row at most once a
# minute and makes any clear it missed, so a refresh call that never arrives
# (a wrong key, a network error, a second worker) costs a minute, not hours.
# On 2026-11-24 no refresh call reached the backend all day: with the caches
# kept until a clear, the site showed the 11:12 AM prices until the 6-hour
# limit; under the old 60-second timers the same failure had gone unseen.
# Only the web process looks (`watch_data_mark()` at startup): jobs and tests
# never read the row.
# ---------------------------------------------------------------------------
DATA_MARK_ID = "data_version"
MARK_CHECK_SECONDS = 60
_mark = {"on": False, "checked": 0.0, "seen": None}
_mark_lock = threading.Lock()


def watch_data_mark() -> None:
    """Turn the minute-by-minute look at the data mark on (FastAPI startup)."""
    _mark["on"] = True


def _read_mark() -> Optional[tuple]:
    """(all, prices) counters, (0, 0) before any job wrote them, None on error."""
    try:
        doc = get_db().app_settings.find_one(
            {"_id": DATA_MARK_ID}, {"_id": 0, "all": 1, "prices": 1})
    except Exception:  # noqa: BLE001 — look again next minute
        return None
    doc = doc or {}
    return (int(doc.get("all") or 0), int(doc.get("prices") or 0))


def mark_moved(seen: Optional[tuple], mark: Optional[tuple]) -> Optional[str]:
    """The clear a moved mark asks for: "all", "prices" or None.
    Nothing on the first look (`seen` None): every cache was built after start."""
    if seen is None or mark is None:
        return None
    if mark[0] != seen[0]:
        return "all"
    if mark[1] != seen[1]:
        return "prices"
    return None


def sync_data_mark(now: Optional[float] = None, read=None) -> Optional[str]:
    """Make a clear this process missed (see the data mark above). Called at the
    start of every cached read: a clock check, and one tiny read a minute by
    whichever thread gets there first (the others don't wait for it)."""
    if not _mark["on"]:
        return None
    now = time.time() if now is None else now
    if now - _mark["checked"] < MARK_CHECK_SECONDS:
        return None
    if not _mark_lock.acquire(blocking=False):
        return None
    try:
        if now - _mark["checked"] < MARK_CHECK_SECONDS:
            return None
        _mark["checked"] = now
        mark = (read or _read_mark)()
        if mark is None:
            return None
        moved = mark_moved(_mark["seen"], mark)
        _mark["seen"] = mark
    finally:
        _mark_lock.release()
    if moved == "all":
        clear_all_caches()
    elif moved == "prices":
        clear_price_caches()
    if moved:
        logging.getLogger(__name__).warning(
            "Data mark moved (%s): cleared caches the refresh call did not reach.", moved)
    return moved


def adopt_data_mark(read=None) -> None:
    """After the refresh call cleared the caches: take the job's mark as seen,
    so the next look doesn't clear the same change a second time."""
    mark = (read or _read_mark)()
    if mark is None:
        return
    with _mark_lock:
        _mark["seen"] = mark
        _mark["checked"] = time.time()


def _ttl_cache(ttl_seconds: int = 300, max_entries: int = 50, prices: bool = False,
               keep: Optional[bool] = None):
    """Module-level TTL cache keyed by function + args.

    Bounded LRU: when the store exceeds ``max_entries``, the least-recently-used
    key is evicted on the next write. Single-arg loaders (e.g. per-company)
    would otherwise accumulate one entry per distinct argument across the full
    TTL window — on Render free tier this is the difference between a steady
    ~5 MB cache and unbounded growth toward OOM.

    Thread-safe and single-flight: endpoints run on a 40-thread pool, so the
    store is guarded by a lock (an unguarded evict could race a read into a
    KeyError), and when a key is missing or expired only ONE thread computes it —
    concurrent callers wait for that result instead of all hitting Mongo at once.

    Keys are the exact call args: ``f()`` and ``f(None)`` are different entries.

    ``prices=True`` marks a cache that holds today's prices, so the market-hours
    refresh (`clear_price_caches`) drops it too.

    ``keep`` serves an entry past its timer while its data hasn't changed (see
    KEEP_UNCHANGED_SECONDS). Default: on for argument-free calls of caches of
    up to 50 entries; ``keep=True`` keeps keyed calls too, ``False`` none.
    """
    # Default: only calls without arguments (the site-wide loaders). A call per
    # reader's codes or per share would hold many entries for hours for little gain.
    keep_unchanged = (max_entries <= 50) if keep is None else keep
    keep_keyed = keep is True

    def decorator(fn):
        _store: "OrderedDict[tuple, dict]" = OrderedDict()
        _lock = threading.Lock()
        _inflight: dict = {}

        def _ok(entry, now=None):
            kept = keep_unchanged and (keep_keyed or not entry["keyed"])
            return entry_current(entry["at"], entry["stamp"], ttl_seconds, kept, now, prices)

        def _fresh(key):
            cached = _store.get(key)
            if cached and _ok(cached):
                _store.move_to_end(key)
                return True, cached["val"]
            return False, None

        def wrapper(*args, **kwargs):
            sync_data_mark()      # outside `_lock`: a missed clear takes every cache's lock
            key = (args, tuple(sorted(kwargs.items())))
            with _lock:
                hit, val = _fresh(key)
                if hit:
                    return val
                key_lock = _inflight.setdefault(key, threading.RLock())
            with key_lock:
                with _lock:
                    hit, val = _fresh(key)
                    if hit:
                        return val
                # Stamped BEFORE the read: a clear that lands while it runs makes
                # this result stale at once instead of keeping pre-clear data.
                stamp = cache_stamp()
                try:
                    val = fn(*args, **kwargs)
                except BaseException:
                    with _lock:
                        _inflight.pop(key, None)
                    raise
                with _lock:
                    _inflight.pop(key, None)
                    now = time.time()
                    # Expired entries were only ever dropped by LRU overflow, so
                    # a crawl over every stock page kept ~360 dead per-code
                    # payloads resident until the next one pushed them out.
                    for k in [k for k, v in _store.items() if not _ok(v, now)]:
                        del _store[k]
                    _store[key] = {"val": val, "at": now, "stamp": stamp,
                                   "keyed": bool(args or kwargs)}
                    _store.move_to_end(key)
                    while len(_store) > max_entries:
                        _store.popitem(last=False)
                return val

        def cache_clear():
            with _lock:
                _store.clear()

        wrapper.cache_clear = cache_clear
        wrapper.keep_unchanged = keep_unchanged
        wrapper.__wrapped__ = fn
        _ALL_CACHES.append(cache_clear)
        if prices:
            _PRICE_CACHES.append(cache_clear)
        return wrapper
    return decorator


# ---------------------------------------------------------------------------
# Query helpers
# ---------------------------------------------------------------------------

@_ttl_cache(300)
def load_companies() -> list[dict]:
    db = get_db()
    return list(db.companies.find({"excluded": {"$ne": True}}, {"_id": 0}))


# ---------------------------------------------------------------------------
# Official close
# ---------------------------------------------------------------------------
# DSE publishes two prices per stock per day:
#   ltp         — the last executed trade of the session
#   close_price — DSE's CLOSEP, the official close: the weighted average of
#                 trades in the final 30 minutes (or the LTP if nothing traded
#                 in that window)
# CLOSEP is the official one. DSE carries it forward as the next day's YCP and
# prices the +/-10% circuit limit off it (verified: ycp matches the prior day's
# close_price for 100% of stocks, vs ~88% for ltp). The two differ for roughly
# 14% of stocks on a normal day — worst observed gap 5.3% — and the gap is
# widest in thinly traded small caps, where one final tick is least
# representative. Prices are scraped once a day at 2 PM Dhaka (market close),
# so the close is always final by the time we read it.
#
# Every read path therefore runs raw `stock_prices` docs through
# `use_official_close()`. The `ltp` key name is kept so no consumer downstream
# has to change; `close_price` stays on the doc untouched.

def use_official_close(doc: dict) -> dict:
    """Overwrite `ltp` with DSE's official close, re-deriving change from it.

    Mutates and returns `doc`. Idempotent. A no-op when `close_price` is absent
    (some backfilled rows) — the LTP is then the best price available.
    """
    close = doc.get("close_price")
    if close is None or close <= 0:
        return doc
    doc["ltp"] = close
    ycp = doc.get("ycp")
    if ycp:
        doc["change"] = round(close - ycp, 2)
        doc["change_pct"] = round((close - ycp) / ycp * 100, 2)
    return doc


# The official close, for use inside an aggregation pipeline (`$max`, `$min`,
# `$first`) where there is no Python doc to normalise.
CLOSE_EXPR = {"$ifNull": ["$close_price", "$ltp"]}


_LATEST_WINDOW_DAYS = 30
_LATEST_FIELDS = ("date", "ltp", "close_price", "change", "change_pct", "high", "low",
                  "volume", "value_mn", "trade_count", "ycp")


@_ttl_cache(60, prices=True)
def load_latest_prices() -> dict[str, dict]:
    """Returns {trading_code: {ltp, change, change_pct, date, high, low, volume, ycp, ...}}

    `ltp` carries DSE's official close — see `use_official_close`.
    """
    db = get_db()
    # Group only the recent window (the whole collection is ~130k rows and grows
    # ~8k a month); codes that haven't traded inside it are filled one by one below.
    latest = db.stock_prices.find_one({}, {"date": 1}, sort=[("date", -1)])
    if not latest:
        return {}
    since = (datetime.fromisoformat(str(latest["date"])[:10]) - timedelta(days=_LATEST_WINDOW_DAYS)).strftime("%Y-%m-%d")
    pipeline = [
        # Skip suspended / no-trade days (DSE reports 0 on dividend record dates)
        # so the latest snapshot is the most recent day with a real price.
        {"$match": {"date": {"$gte": since}, "ltp": {"$gt": 0}}},
        {"$sort": {"date": -1}},
        {"$group": {
            "_id": "$trading_code",
            "date":       {"$first": "$date"},
            "ltp":        {"$first": "$ltp"},
            "close_price":{"$first": "$close_price"},
            "change":     {"$first": "$change"},
            "change_pct": {"$first": "$change_pct"},
            "high":       {"$first": "$high"},
            "low":        {"$first": "$low"},
            "volume":     {"$first": "$volume"},
            "value_mn":   {"$first": "$value_mn"},
            "trade_count":{"$first": "$trade_count"},
            "ycp":        {"$first": "$ycp"},
        }},
    ]
    out = {doc["_id"]: use_official_close(doc) for doc in db.stock_prices.aggregate(pipeline)}
    # Long-suspended codes: their last real price is older than the window.
    for code in set(db.stock_prices.distinct("trading_code")) - out.keys():
        doc = db.stock_prices.find_one(
            {"trading_code": code, "ltp": {"$gt": 0}},
            {"_id": 0, **{f: 1 for f in _LATEST_FIELDS}},
            sort=[("date", -1)],
        )
        if doc:
            # Same shape as a `$group` row: `_id` = code, absent fields = None.
            row = {"_id": code, **{f: doc.get(f) for f in _LATEST_FIELDS}}
            out[code] = use_official_close(row)
    return out


@_ttl_cache(900)
def load_52w_ranges() -> dict[str, dict]:
    """{code: {"hi", "lo"}} — official-close high/low over the last 365 calendar
    days (ltp > 0 skips no-trade days).

    ONE cached copy for near-extremes, stock lists, market state and daily tips.
    Each used to run this same ~95k-row aggregation behind its own cache."""
    one_year_ago = (datetime.utcnow() - timedelta(days=365)).strftime("%Y-%m-%d")
    agg = get_db().stock_prices.aggregate([
        {"$match": {"date": {"$gte": one_year_ago}, "ltp": {"$gt": 0}}},
        {"$group": {"_id": "$trading_code", "hi": {"$max": CLOSE_EXPR}, "lo": {"$min": CLOSE_EXPR}}},
    ])
    out = {d["_id"]: {"hi": d.get("hi"), "lo": d.get("lo")} for d in agg}
    # A dividend / bonus record date inside the year knocks the price down by
    # design; re-derive those codes' range on adjusted prices.
    out.update(adjusted_52w_ranges(one_year_ago))
    return out


# ---------------------------------------------------------------------------
# Corporate-action price adjustment (dividends + bonus shares on record dates)
# ---------------------------------------------------------------------------
#
# After a record date the share trades without the cash dividend and with more
# shares outstanding, so the price drops mechanically: WALTONHIL ৳392 -> ~৳340
# on 180% cash + 10% bonus, ((392 - 18) / 1.1). Read raw, that drop looked like
# "market mood against it" and moved the 52-week range. Every price on or before
# a record date is put on today's footing:  (P - cash per share) / (1 + bonus%).

def adjustment_factor_fn(actions: list[dict]):
    """f(date_str, price) -> adjusted price, applying every action whose record
    date is on/after that date (newest last, so they compound correctly)."""
    acts = sorted(actions or [], key=lambda a: a["record_date"])

    def f(date_str: str, price):
        if price is None:
            return None
        p = float(price)
        for a in acts:
            if date_str[:10] <= a["record_date"]:
                cash = a.get("cash_ps") or 0.0
                bonus = a.get("stock_pct") or 0.0
                if cash >= p * 0.9:  # a figure that would wipe out the price is bad data
                    continue
                p = (p - cash) / (1.0 + bonus / 100.0)
        return p
    return f


def ex_day_move(ltp, ycp, prev_day: str, actions: list[dict]) -> Optional[float]:
    """Today's change %, with the previous close (`ycp`, from `prev_day`) put on
    today's footing for record dates on or after `prev_day` — or None when no
    record date fell in between. Pure. DSE's own change is close − ycp, so the
    first trade after a record date shows the dividend / bonus leaving the price
    as a fall: WALTONHIL's 10% bonus + ৳18 cash read −12.0% on 21 Sep 2026."""
    rel = [a for a in actions or [] if a.get("record_date") and a["record_date"] >= prev_day[:10]]
    if not rel or not ltp or not ycp:
        return None
    adj = adjustment_factor_fn(rel)(prev_day, ycp)
    if not adj or adj <= 0:
        return None
    return round((float(ltp) - adj) / adj * 100.0, 2)


@_ttl_cache(900)
def load_ex_day_moves() -> dict[str, dict]:
    """{code: {"change_pct": the adjusted move, "raw_pct": DSE's, "record_date"}}
    for stocks whose latest trade is their first after a record date (audit EL3,
    2026-11-04). Personal alerts read this instead of the raw change, so a
    dividend or bonus leaving the price is not "fell 12% today"."""
    prices = load_latest_prices()
    acts = load_corporate_actions(days=30)
    db = get_db()
    out: dict[str, dict] = {}
    for code, rows in acts.items():
        p = prices.get(code) or {}
        day = str(p.get("date") or "")[:10]
        if not day:
            continue
        recent = [a for a in rows if a.get("record_date") and a["record_date"] < day]
        if not recent:
            continue
        prev = db.stock_prices.find_one({"trading_code": code, "date": {"$lt": day}},
                                        {"_id": 0, "date": 1}, sort=[("date", -1)])
        if not prev:
            continue
        pday = str(prev.get("date"))[:10]
        move = ex_day_move(p.get("ltp"), p.get("ycp"), pday, recent)
        if move is None:
            continue
        rel = [a for a in recent if a["record_date"] >= pday]
        out[code] = {"change_pct": move, "raw_pct": p.get("change_pct"),
                     "record_date": max(a["record_date"] for a in rel)}
    return out


def adjust_price_rows(rows: list[dict], actions: list[dict]) -> list[dict]:
    """Copies of price-history rows with ltp/high/low/close/ycp adjusted for the
    record dates in `actions`; rows changed carry ``adjusted: True``."""
    if not actions:
        return rows
    f = adjustment_factor_fn(actions)
    out = []
    for r in rows:
        d = str(r.get("date") or "")[:10]
        if not any(d <= a["record_date"] for a in actions):
            out.append(r)
            continue
        nr = dict(r)
        for k in ("ltp", "high", "low", "close_price", "ycp"):
            if nr.get(k) is not None:
                nr[k] = round(f(d, nr[k]), 2)
        nr["adjusted"] = True
        out.append(nr)
    return out


MONTH_LINE_DAYS = 31


@_ttl_cache(900, prices=True)
def load_month_lines() -> dict[str, list[float]]:
    """{code: official closes of the last month, oldest first, on today's
    footing} for the small lines on the home's share rows. One aggregation for
    every company (~400 codes x ~22 days); codes under two closes are left out."""
    db = get_db()
    latest = db.stock_prices.find_one({}, {"date": 1}, sort=[("date", -1)])
    if not latest:
        return {}
    since = (datetime.fromisoformat(str(latest["date"])[:10]) - timedelta(days=MONTH_LINE_DAYS)).strftime("%Y-%m-%d")
    acts = load_settled_actions()
    out: dict[str, list[float]] = {}
    for g in db.stock_prices.aggregate([
        {"$match": {"date": {"$gte": since}, "ltp": {"$gt": 0}}},
        {"$group": {"_id": "$trading_code", "rows": {"$push": {"date": "$date", "ltp": CLOSE_EXPR}}}},
    ]).batch_size(100):
        rows = sorted((r for r in g["rows"] if r.get("ltp")), key=lambda r: str(r["date"]))
        if len(rows) >= 2:
            out[g["_id"]] = [r["ltp"] for r in adjust_price_rows(rows, acts.get(g["_id"]) or [])]
    return out


@_ttl_cache(900)
def load_corporate_actions(days: int = 400) -> dict[str, list[dict]]:
    """{code: [{record_date 'YYYY-MM-DD', cash_pct, stock_pct, cash_ps}]} for
    record dates in the last `days` days that have already passed. Cash per
    share = cash % of face value (Tk 10 unless stated)."""
    today = datetime.utcnow().strftime("%Y-%m-%d")
    since = datetime.utcnow() - timedelta(days=days)
    faces = {c["trading_code"]: c.get("face_value") for c in load_companies()}
    out: dict[str, list[dict]] = {}
    for d in get_db().dividend_declarations.find(
        {"record_date": {"$gte": since}, **OWN_DIVIDENDS},
        {"_id": 0, "trading_code": 1, "record_date": 1, "cash_pct": 1, "stock_pct": 1, "dividend_pct": 1},
    ):
        rd = d.get("record_date")
        rd = rd.strftime("%Y-%m-%d") if hasattr(rd, "strftime") else str(rd or "")[:10]
        if not rd or rd > today:
            continue
        cash = d.get("cash_pct")
        if cash is None:
            cash = d.get("dividend_pct")
        cash = float(cash or 0.0)
        stock = float(d.get("stock_pct") or 0.0)
        if cash <= 0 and stock <= 0:
            continue
        face = faces.get(d["trading_code"])
        face = float(face) if isinstance(face, (int, float)) and face > 0 else 10.0
        # One action per record date — a duplicated ledger row would take the
        # cash off the old prices twice.
        if any(a["record_date"] == rd for a in out.get(d["trading_code"], [])):
            continue
        out.setdefault(d["trading_code"], []).append({
            "record_date": rd, "cash_pct": cash, "stock_pct": stock,
            "cash_ps": round(cash * face / 100.0, 4),
        })
    return out


@_ttl_cache(900, prices=True)
def load_settled_actions(days: int = 400) -> dict[str, list[dict]]:
    """``load_corporate_actions`` without the record dates the share hasn't
    traded after yet — what price ranges, charts and returns adjust with. The
    portfolio keeps the raw list (it shows an action as waiting for its trade)."""
    acts = load_corporate_actions(days)
    return _only_traded_since(acts, _last_trades(acts, datetime.utcnow().strftime("%Y-%m-%d")))


# How far back a record date is checked for a trade after it. Older ones are
# kept as they are (a share suspended for months keeps its old adjustment).
ACTION_TRADE_CHECK_DAYS = 60


def _last_trades(actions: dict[str, list[dict]], today: str) -> dict[str, str]:
    """{code: its newest day with a trade} for codes with a record date in the
    last ACTION_TRADE_CHECK_DAYS days — one small aggregation."""
    since = (datetime.strptime(today, "%Y-%m-%d") - timedelta(days=ACTION_TRADE_CHECK_DAYS)).strftime("%Y-%m-%d")
    recent = [c for c, acts in actions.items() if any(a["record_date"] >= since for a in acts)]
    if not recent:
        return {}
    try:
        agg = get_db().stock_prices.aggregate([
            {"$match": {"trading_code": {"$in": recent}, "date": {"$gte": since}, "ltp": {"$gt": 0}}},
            {"$group": {"_id": "$trading_code", "last": {"$max": "$date"}}},
        ])
        return {d["_id"]: str(d.get("last") or "")[:10] for d in agg}
    except Exception:  # noqa: BLE001 — the actions then apply as before
        logging.getLogger(__name__).exception("corporate actions: last trades failed")
        return {}


def _only_traded_since(actions: dict[str, list[dict]], last_trade: dict[str, str],
                       today: Optional[str] = None) -> dict[str, list[dict]]:
    """Drop a record date the share hasn't traded after yet. DSE halts trading
    on the record date, so until the next trade the last price still carries
    the dividend and bonus: adjusting the year's prices on that day moved the
    yearly high under the price (SQURPHARMA read 102% of its range on its
    16 Nov 2026 record date, lost its Buy and left the Buy List for a day).
    Only codes in ``last_trade`` are checked (the recent record dates). Pure."""
    out: dict[str, list[dict]] = {}
    for code, acts in actions.items():
        last = last_trade.get(code)
        kept = [a for a in acts if last is None or a["record_date"] < last]
        if kept:
            out[code] = kept
    return out


def adjusted_52w_ranges(since: str, until: Optional[str] = None) -> dict[str, dict]:
    """{code: {"hi", "lo"}} on adjusted official closes, only for codes with a
    record date between `since` and `until` (the codes whose raw range is wrong)."""
    acts = load_settled_actions()
    codes = [c for c, a in acts.items()
             if any(x["record_date"] >= since and (until is None or x["record_date"] <= until) for x in a)]
    if not codes:
        return {}
    q: dict = {"trading_code": {"$in": codes}, "ltp": {"$gt": 0}, "date": {"$gte": since}}
    if until:
        q["date"]["$lte"] = until
    # Streamed in small batches: a running hi/lo per code. Collecting the year
    # of rows first (~60k dicts) peaked at ~34 MB per rebuild, twice over with
    # the momentum window's copy; with the default batches pymongo decodes
    # ~16 MB of rows at once anyway, so the batch size is what cuts it (~1 MB).
    cursor = get_db().stock_prices.find(
        q, {"_id": 0, "trading_code": 1, "date": 1, "ltp": 1, "close_price": 1}).batch_size(1000)
    return _stream_adjusted_ranges(cursor, acts)


def _stream_adjusted_ranges(rows, acts: dict[str, list[dict]]) -> dict[str, dict]:
    """{code: {"hi", "lo"}} over price rows, each adjusted exactly as
    `adjust_price_rows` would (rounded, only on/before a record date)."""
    fns: dict[str, tuple] = {}
    out: dict[str, dict] = {}
    for d in rows:
        code = d["trading_code"]
        if code not in fns:
            a = acts.get(code, [])
            fns[code] = (a, adjustment_factor_fn(a) if a else None)
        a, f = fns[code]
        close = d.get("close_price")
        p = close if close is not None and close > 0 else d.get("ltp")
        day = str(d.get("date") or "")[:10]
        if f and p is not None and any(day <= x["record_date"] for x in a):
            p = round(f(day, p), 2)
        if not p:
            continue
        r = out.get(code)
        if r is None:
            out[code] = {"hi": p, "lo": p}
        elif p > r["hi"]:
            r["hi"] = p
        elif p < r["lo"]:
            r["lo"] = p
    return out


@_ttl_cache(300, prices=True)
def load_price_history(trading_code: str) -> list[dict]:
    db = get_db()
    docs = list(
        db.stock_prices.find(
            # ltp > 0 drops suspended / no-trade days so the chart never dips to 0
            {"trading_code": trading_code, "ltp": {"$gt": 0}},
            {"_id": 0, "date": 1, "ltp": 1, "volume": 1, "change_pct": 1,
             "high": 1, "low": 1, "close_price": 1, "ycp": 1}
        ).sort("date", 1)
    )
    # Convert date objects to ISO strings for JSON serialisation
    for d in docs:
        use_official_close(d)
        if "date" in d and hasattr(d["date"], "isoformat"):
            d["date"] = d["date"].isoformat()
    return docs


@_ttl_cache(300, max_entries=500)
def load_financials(trading_code: str) -> list[dict]:
    db = get_db()
    docs = list(
        db.financials.find({"trading_code": trading_code}, {"_id": 0}).sort("year", 1)
    )
    # Normalise EPS column
    for d in docs:
        if "eps_cont_basic" in d and d["eps_cont_basic"] is not None:
            d["eps"] = d["eps_cont_basic"]
        elif "eps_basic" in d and d["eps_basic"] is not None:
            d["eps"] = d["eps_basic"]
        else:
            d["eps"] = None
    # A year the company has reported in its dividend notice but DSE's audited
    # table doesn't carry yet: one provisional row (`provisional: True`,
    # `source: "notice"`), so the page shows the new year on results day.
    try:
        from backend.services.notices import provisional_row_for
        extra = provisional_row_for(trading_code, docs)
    except Exception:  # noqa: BLE001 — the audited table stands on its own
        extra = None
    if extra:
        docs.append({"trading_code": trading_code, **extra})
    return docs


@_ttl_cache(300, max_entries=500)
def load_extended_financials(trading_code: str) -> list[dict]:
    db = get_db()
    return list(
        db.company_financials_ext.find(
            {"trading_code": trading_code}, {"_id": 0}
        ).sort("year", 1)
    )


def order_shareholdings(docs: list[dict]) -> list[dict]:
    """Newest first, one row per date, `as_of_date` as ISO.

    The collection still holds rows from before the scraper normalized its
    dates ("Mar 31, 2026" beside "2026-03-31" for the same report). Sorted as
    text, letters land after digits, so a March row outranked September's and
    the stock page compared the wrong two reports. Same date twice → the ISO
    row wins (it is the scraper's current write)."""
    from utils.parser_helpers import normalize_as_of_date

    best: dict[str, tuple[bool, dict]] = {}
    undated: list[dict] = []
    for d in docs:
        raw = d.get("as_of_date")
        if hasattr(raw, "isoformat"):
            raw = raw.isoformat()[:10]
        iso = normalize_as_of_date(str(raw)) if raw else None
        if not iso:
            undated.append(d)
            continue
        is_iso = str(raw)[:10] == iso
        if iso not in best or (is_iso and not best[iso][0]):
            best[iso] = (is_iso, {**d, "as_of_date": iso})
    return [best[k][1] for k in sorted(best, reverse=True)] + undated


@_ttl_cache(300, max_entries=500)
def load_shareholdings(trading_code: str) -> list[dict]:
    db = get_db()
    docs = list(db.shareholdings.find({"trading_code": trading_code}, {"_id": 0}))
    return order_shareholdings(docs)


@_ttl_cache(300, max_entries=500)
def load_company_news(trading_code: str, limit: int = 20) -> list[dict]:
    db = get_db()
    docs = list(
        db.company_news.find(
            {"trading_code": trading_code},
            {"_id": 0, "title": 1, "body": 1, "post_date": 1},
        ).sort("post_date", -1).limit(limit)
    )
    for d in docs:
        if "post_date" in d and hasattr(d["post_date"], "isoformat"):
            d["post_date"] = d["post_date"].isoformat()
    return docs


@_ttl_cache(300)
def load_news_for_codes(codes: tuple, days: int = 30) -> list[dict]:
    db = get_db()
    cutoff = datetime.utcnow() - timedelta(days=days)
    docs = list(
        db.company_news.find(
            {"trading_code": {"$in": list(codes)}, "post_date": {"$gte": cutoff}},
            {"_id": 0, "trading_code": 1, "title": 1, "body": 1, "post_date": 1},
        ).sort("post_date", -1).limit(100)
    )
    for d in docs:
        if "post_date" in d and hasattr(d["post_date"], "isoformat"):
            d["post_date"] = d["post_date"].isoformat()
    return docs


_DECLARATION_DATE_FIELDS = (
    "declaration_date", "record_date", "agm_date", "period_end", "amended_at",
)


def _isoformat_declaration(doc: dict) -> dict:
    for k in _DECLARATION_DATE_FIELDS:
        if k in doc and hasattr(doc[k], "isoformat"):
            doc[k] = doc[k].isoformat()
    # Legacy docs (written before the cash/stock split) only carry dividend_pct.
    doc.setdefault("cash_pct", doc.get("dividend_pct"))
    doc.setdefault("stock_pct", None)
    return doc


@_ttl_cache(300)
def load_dividend_history() -> list[dict]:
    """Every stored declaration, newest first — interim + final, all years."""
    db = get_db()
    docs = list(
        db.dividend_declarations.find(OWN_DIVIDENDS, {"_id": 0}).sort("declaration_date", -1)
    )
    return [_isoformat_declaration(d) for d in docs]


@_ttl_cache(300)
def load_dividend_declarations() -> list[dict]:
    """Latest declaration per company.

    The collection keeps full history now, but every existing caller (company
    detail, daily tips, email + push campaigns, market state) means "the current
    dividend" — so this stays one row per code. Use `load_dividend_history()` for
    the whole ledger.
    """
    latest: dict[str, dict] = {}
    for d in load_dividend_history():   # already sorted newest-first
        latest.setdefault(d.get("trading_code"), d)
    return list(latest.values())


@_ttl_cache(300, prices=True)
def load_dse_today_table() -> list[dict]:
    """Flat per-stock list for the latest trading day: code, name, sector, ltp, chg%, vol, val."""
    prices = load_latest_prices()
    companies_idx = {c["trading_code"]: c for c in load_companies()}
    rows: list[dict] = []
    for code, p in prices.items():
        if p.get("ltp") is None:
            continue
        comp = companies_idx.get(code, {})
        rows.append({
            "trading_code": code,
            "company_name": comp.get("company_name"),
            "sector": comp.get("sector"),
            "ltp": p.get("ltp"),
            "change_pct": p.get("change_pct"),
            "volume": p.get("volume"),
            "value_mn": p.get("value_mn"),
        })
    return rows


_MARKET_NEWS_MAX = 300


def load_market_news(limit: int = 50) -> list[dict]:
    """Latest market-wide news. Anchors to the newest post_date in company_news; falls back to last 7 days.

    One cached feed serves every caller: limits of 12 / 50 / 300 used to be three
    separate cache entries, three queries and three copies of the news bodies."""
    return _market_news_feed()[:limit]


@_ttl_cache(300)
def _market_news_feed() -> list[dict]:
    limit = _MARKET_NEWS_MAX
    db = get_db()
    latest = db.company_news.find_one({}, {"post_date": 1}, sort=[("post_date", -1)])
    if not latest or not latest.get("post_date"):
        return []

    latest_dt = latest["post_date"]
    # Floor to start of that day (UTC)
    if hasattr(latest_dt, "year"):
        start = datetime(latest_dt.year, latest_dt.month, latest_dt.day)
    else:
        try:
            parsed = datetime.fromisoformat(str(latest_dt))
            start = datetime(parsed.year, parsed.month, parsed.day)
        except Exception:
            start = datetime.utcnow() - timedelta(days=1)

    def _fetch(start_dt: datetime) -> list[dict]:
        return list(
            db.company_news.find(
                {"post_date": {"$gte": start_dt}},
                {"_id": 0, "trading_code": 1, "title": 1, "body": 1, "post_date": 1},
            ).sort("post_date", -1).limit(limit)
        )

    docs = _fetch(start)
    if not docs:
        docs = _fetch(datetime.utcnow() - timedelta(days=7))

    companies_idx = {c["trading_code"]: c.get("company_name") for c in load_companies()}
    for d in docs:
        d["company_name"] = companies_idx.get(d.get("trading_code"))
        if "post_date" in d and hasattr(d["post_date"], "isoformat"):
            d["post_date"] = d["post_date"].isoformat()
    return docs


@_ttl_cache(300, prices=True)
def load_market_movers() -> dict:
    """Top 5 gainers, losers, and most-traded for the latest trading day."""
    db = get_db()
    latest = db.stock_prices.find_one(sort=[("date", -1)])
    if not latest:
        return {"date": None, "gainers": [], "losers": [], "most_traded": []}

    latest_date = latest["date"]
    docs = list(db.stock_prices.find(
        {"date": latest_date},
        {"_id": 0, "trading_code": 1, "ltp": 1, "change": 1,
         "change_pct": 1, "volume": 1, "value_mn": 1,
         "close_price": 1, "ycp": 1},
    ))

    # Join company names
    companies = {c["trading_code"]: c.get("company_name") for c in load_companies()}
    for d in docs:
        use_official_close(d)
        d["company_name"] = companies.get(d["trading_code"])

    # Filter out entries with missing change_pct / value_mn, and suspended /
    # no-trade days (ltp 0) so they can't masquerade as a -100% loser.
    with_change = [d for d in docs if d.get("change_pct") is not None and (d.get("ltp") or 0) > 0]
    with_value = [d for d in docs if d.get("value_mn") is not None and (d.get("ltp") or 0) > 0]

    gainers = sorted(with_change, key=lambda x: x["change_pct"], reverse=True)[:5]
    losers = sorted(with_change, key=lambda x: x["change_pct"])[:5]
    most_traded = sorted(with_value, key=lambda x: x["value_mn"], reverse=True)[:5]

    date_str = latest_date.isoformat() if hasattr(latest_date, "isoformat") else str(latest_date)

    return {
        "date": date_str,
        "gainers": gainers,
        "losers": losers,
        "most_traded": most_traded,
    }


@_ttl_cache(60, prices=True)
def load_market_index() -> dict:
    """
    Returns the latest DSE index snapshot (DSEX/DSES/DS30 + market totals).
    Falls back to stock_prices aggregation for volume/value if not in the scraped doc.
    Skips docs with zero/null DSEX (transient pre-market scrapes show 0.00 on the DSE homepage).
    """
    db = get_db()
    doc = db.dse_market_summary.find_one(
        {"dsex": {"$nin": [None, 0, 0.0]}},
        sort=[("date", -1)],
    )
    if not doc:
        # No valid index data anywhere — fall back to the latest doc, if any
        doc = db.dse_market_summary.find_one(sort=[("date", -1)])

    if not doc:
        return {
            "date": None,
            "dsex": None, "dsex_change": None, "dsex_change_pct": None,
            "dses": None, "dses_change": None,
            "ds30": None, "ds30_change": None,
            "total_volume": None, "total_value_mn": None, "total_trades": None,
        }

    date_str = doc["date"].isoformat() if hasattr(doc["date"], "isoformat") else str(doc["date"])

    total_volume = doc.get("total_volume")
    total_value_mn = doc.get("total_value_mn")

    # Fallback: aggregate volume/value from stock_prices if not scraped
    if total_volume is None or total_value_mn is None:
        agg = list(db.stock_prices.aggregate([
            {"$match": {"date": doc["date"]}},
            {"$group": {
                "_id": None,
                "vol": {"$sum": "$volume"},
                "val": {"$sum": "$value_mn"},
            }},
        ]))
        if agg:
            if total_volume is None:
                total_volume = agg[0].get("vol")
            if total_value_mn is None:
                total_value_mn = agg[0].get("val")

    # Previous day for change % calculation — skip docs with zero/null indices
    prev_doc = db.dse_market_summary.find_one(
        {"date": {"$lt": doc["date"]}, "dsex": {"$nin": [None, 0, 0.0]}},
        sort=[("date", -1)],
    )
    prev_volume = prev_doc.get("total_volume") if prev_doc else None
    prev_value_mn = prev_doc.get("total_value_mn") if prev_doc else None

    if prev_doc and (prev_volume is None or prev_value_mn is None):
        prev_agg = list(db.stock_prices.aggregate([
            {"$match": {"date": prev_doc["date"]}},
            {"$group": {"_id": None, "vol": {"$sum": "$volume"}, "val": {"$sum": "$value_mn"}}},
        ]))
        if prev_agg:
            if prev_volume is None:
                prev_volume = prev_agg[0].get("vol")
            if prev_value_mn is None:
                prev_value_mn = prev_agg[0].get("val")

    def safe_pct(curr, prev):
        if curr and prev and prev != 0:
            return round((curr - prev) / prev * 100, 2)
        return None

    volume_change_pct = safe_pct(total_volume, prev_volume)
    turnover_change_pct = safe_pct(total_value_mn, prev_value_mn)

    # Index changes: scraped doc sometimes lacks *_change (e.g. non-trading-day
    # snapshots). Fall back to computing the delta vs the previous valid day.
    def index_change(curr, stored_change, prev_key):
        if stored_change is not None:
            return stored_change
        prev = prev_doc.get(prev_key) if prev_doc else None
        if curr is not None and prev:
            return round(curr - prev, 2)
        return None

    dsex_val = doc.get("dsex")
    dsex_change = index_change(dsex_val, doc.get("dsex_change"), "dsex")
    dsex_change_pct = doc.get("dsex_change_pct")
    if dsex_change_pct is None and dsex_change is not None:
        prev_dsex = prev_doc.get("dsex") if prev_doc else None
        if prev_dsex:
            dsex_change_pct = round(dsex_change / prev_dsex * 100, 2)
    dses_change = index_change(doc.get("dses"), doc.get("dses_change"), "dses")
    ds30_change = index_change(doc.get("ds30"), doc.get("ds30_change"), "ds30")

    # Up / down / unchanged counts for the latest date, over the shares that
    # traded. A suspended or untraded row (no price) used to count as
    # "unchanged", which pulled the rise share down on quiet days.
    price_changes = [
        use_official_close(p)
        for p in db.stock_prices.find(
            {"date": doc["date"]},
            {"_id": 0, "change_pct": 1, "ltp": 1, "close_price": 1, "ycp": 1},
        )
    ]
    price_changes = [p for p in price_changes if (p.get("ltp") or 0) > 0]
    up_count = sum(1 for p in price_changes if (p.get("change_pct") or 0) > 0)
    down_count = sum(1 for p in price_changes if (p.get("change_pct") or 0) < 0)
    neutral_count = len(price_changes) - up_count - down_count

    # When the latest snapshot was scraped (the quick-scrape run time). Stored as
    # naive UTC via datetime.utcnow() — emit with a 'Z' so the browser parses it as UTC.
    scraped_at = doc.get("scraped_at")
    scraped_at_iso = None
    if scraped_at is not None:
        if hasattr(scraped_at, "isoformat"):
            scraped_at_iso = scraped_at.isoformat()
            if "Z" not in scraped_at_iso and "+" not in scraped_at_iso:
                scraped_at_iso += "Z"
        else:
            scraped_at_iso = str(scraped_at)

    return {
        "date": date_str,
        "scraped_at": scraped_at_iso,
        "dsex": dsex_val,
        "dsex_change": dsex_change,
        "dsex_change_pct": dsex_change_pct,
        "dses": doc.get("dses"),
        "dses_change": dses_change,
        "ds30": doc.get("ds30"),
        "ds30_change": ds30_change,
        "total_volume": total_volume,
        "total_value_mn": total_value_mn,
        "total_trades": doc.get("total_trades"),
        "volume_change_pct": volume_change_pct,
        "turnover_change_pct": turnover_change_pct,
        "up_count": up_count,
        "down_count": down_count,
        "neutral_count": neutral_count,
    }


@_ttl_cache(300, prices=True)
def compute_market_intelligence() -> dict:
    """
    Auto-detect market condition and compute intelligence signals.
    Returns signals tailored to falling / rising / sideways market state.
    """
    import math
    from datetime import datetime

    db = get_db()

    # --- Latest trading date ---
    latest_doc = db.stock_prices.find_one(sort=[("date", -1)])
    if not latest_doc:
        return {"market_condition": "unknown", "market_summary": {}, "signals": {}}

    latest_date = latest_doc["date"]
    latest_date_str = latest_date.isoformat() if hasattr(latest_date, "isoformat") else str(latest_date)

    # --- Last 10 distinct trading dates ---
    all_dates = sorted(
        db.stock_prices.distinct("date"),
        key=lambda d: d.isoformat() if hasattr(d, "isoformat") else str(d),
        reverse=True,
    )
    recent_dates = all_dates[:10]

    # --- Today's prices ---
    today_docs = [
        use_official_close(d)
        for d in db.stock_prices.find(
            {"date": latest_date},
            {"_id": 0, "trading_code": 1, "ltp": 1, "change_pct": 1,
             "volume": 1, "value_mn": 1, "close_price": 1, "ycp": 1}
        )
    ]

    # --- Historical (last 7 trading days, excluding today) for volume avg ---
    hist_dates = recent_dates[1:8]
    hist_docs = list(db.stock_prices.find(
        {"date": {"$in": hist_dates}},
        {"_id": 0, "trading_code": 1, "volume": 1}
    )) if hist_dates else []

    vol_sums: dict = {}
    vol_counts: dict = {}
    for d in hist_docs:
        code = d["trading_code"]
        if d.get("volume") and d["volume"] > 0:
            vol_sums[code] = vol_sums.get(code, 0) + d["volume"]
            vol_counts[code] = vol_counts.get(code, 0) + 1

    avg_volumes = {
        code: vol_sums[code] / vol_counts[code]
        for code in vol_sums
        if vol_counts[code] >= 2
    }

    # --- Company metadata ---
    companies = {c["trading_code"]: c for c in load_companies()}

    # --- DSEF scores ---
    scores: dict = {}
    try:
        from backend.services.scoring_service import build_scores_df
        df = build_scores_df()
        if not df.empty:
            for _, row in df.iterrows():
                v = row.get("score")
                if v is not None and not (isinstance(v, float) and math.isnan(v)):
                    scores[row["trading_code"]] = float(v)
    except Exception:
        pass

    # --- Upcoming dividend record dates within 14 days ---
    today = datetime.now().date()
    upcoming_record_codes: set = set()
    try:
        for d in load_dividend_declarations():
            rd = d.get("record_date")
            if rd:
                try:
                    record_date = datetime.fromisoformat(str(rd)).date()
                    if 0 <= (record_date - today).days <= 14:
                        upcoming_record_codes.add(d["trading_code"])
                except Exception:
                    pass
    except Exception:
        pass

    # --- Market condition ---
    valid_today = [
        d for d in today_docs
        if d.get("change_pct") is not None and (d.get("ltp") or 0) > 0
    ]
    if not valid_today:
        # Data exists but no change_pct values — return date info without signals
        return {
            "market_condition": "unknown",
            "market_summary": {
                "date": latest_date_str,
                "avg_change_pct": None,
                "gainers": 0,
                "losers": 0,
                "flat": len(today_docs),
                "total": len(today_docs),
            },
            "signals": {},
        }

    avg_change = sum(d["change_pct"] for d in valid_today) / len(valid_today)
    gainers = sum(1 for d in valid_today if d["change_pct"] > 0)
    losers = sum(1 for d in valid_today if d["change_pct"] < 0)
    flat_count = len(valid_today) - gainers - losers
    total = len(valid_today)
    gainer_ratio = gainers / total if total > 0 else 0
    loser_ratio = losers / total if total > 0 else 0

    if avg_change < -0.3 or loser_ratio > 0.60:
        condition = "falling"
    elif avg_change > 0.3 or gainer_ratio > 0.60:
        condition = "rising"
    else:
        condition = "sideways"

    # --- Enrich today's docs ---
    def enrich(d: dict) -> dict:
        code = d["trading_code"]
        comp = companies.get(code, {})
        avg_vol = avg_volumes.get(code)
        vol = d.get("volume")
        vol_ratio = None
        if vol and avg_vol and avg_vol > 0:
            vol_ratio = round(vol / avg_vol, 2)
        score = scores.get(code)
        return {
            "trading_code": code,
            "company_name": comp.get("company_name"),
            "sector": comp.get("sector"),
            "ltp": d.get("ltp"),
            "change_pct": d.get("change_pct"),
            "volume": vol,
            "value_mn": d.get("value_mn"),
            "avg_volume_7d": round(avg_vol) if avg_vol else None,
            "volume_ratio": vol_ratio,
            "score": score if score is not None and not (isinstance(score, float) and math.isnan(score)) else None,
        }

    enriched = [
        enrich(d) for d in today_docs
        if d.get("change_pct") is not None and d.get("volume")
    ]

    def _sk(x, field, default=0):
        v = x.get(field)
        if v is None or (isinstance(v, float) and math.isnan(v)):
            return default
        return v

    signals: dict = {}

    if condition == "falling":
        accum = [
            e for e in enriched
            if e["change_pct"] > avg_change and (e.get("volume_ratio") or 0) >= 1.5
        ]
        accum.sort(key=lambda x: _sk(x, "volume_ratio"), reverse=True)
        signals["accumulation_radar"] = accum[:15]

        signals["resilience_leaders"] = sorted(
            enriched, key=lambda x: _sk(x, "change_pct", -999), reverse=True
        )[:10]

        floor_watch = [
            e for e in enriched
            if e["change_pct"] < 0 and (e.get("volume_ratio") or 0) >= 1.3
        ]
        floor_watch.sort(key=lambda x: _sk(x, "volume_ratio"), reverse=True)
        signals["floor_watch"] = floor_watch[:10]

    elif condition == "rising":
        breakouts = [
            e for e in enriched
            if e["change_pct"] > avg_change and (e.get("volume_ratio") or 0) >= 2.0
        ]
        breakouts.sort(key=lambda x: _sk(x, "volume_ratio"), reverse=True)
        signals["volume_breakouts"] = breakouts[:15]

        signals["momentum_leaders"] = sorted(
            [e for e in enriched if e["change_pct"] > 0],
            key=lambda x: _sk(x, "change_pct", -999),
            reverse=True
        )[:10]

        quality_laggards = [
            e for e in enriched
            if _sk(e, "score", 0) >= 60 and e["change_pct"] <= 0.2
        ]
        quality_laggards.sort(key=lambda x: _sk(x, "score", 0), reverse=True)
        signals["quality_laggards"] = quality_laggards[:10]

    else:  # sideways
        vol_div = [
            e for e in enriched
            if abs(e["change_pct"]) <= 0.5 and (e.get("volume_ratio") or 0) >= 1.5
        ]
        vol_div.sort(key=lambda x: _sk(x, "volume_ratio"), reverse=True)
        signals["volume_divergence"] = vol_div[:15]

        div_capture = [e for e in enriched if e["trading_code"] in upcoming_record_codes]
        div_capture.sort(key=lambda x: _sk(x, "score", 0), reverse=True)
        signals["dividend_capture"] = div_capture[:10]

        hidden_gems = [
            e for e in enriched
            if _sk(e, "score", 0) >= 60 and abs(e["change_pct"]) <= 0.3
        ]
        hidden_gems.sort(key=lambda x: _sk(x, "score", 0), reverse=True)
        signals["hidden_gems"] = hidden_gems[:10]

    # --- Sector strength (all conditions) ---
    sector_data: dict = {}
    for e in enriched:
        sec = e.get("sector") or "Other"
        sector_data.setdefault(sec, []).append(e["change_pct"])

    signals["sector_strength"] = sorted(
        [
            {"sector": sec, "avg_change_pct": round(sum(v) / len(v), 2), "count": len(v)}
            for sec, v in sector_data.items()
            if len(v) >= 2
        ],
        key=lambda x: x["avg_change_pct"],
        reverse=True,
    )

    return {
        "market_condition": condition,
        "market_summary": {
            "date": latest_date_str,
            "avg_change_pct": round(avg_change, 2),
            "gainers": gainers,
            "losers": losers,
            "flat": flat_count,
            "total": total,
        },
        "signals": signals,
    }


def get_company(trading_code: str) -> Optional[dict]:
    db = get_db()
    return db.companies.find_one(
        {"trading_code": trading_code, "excluded": {"$ne": True}},
        {"_id": 0}
    )


@_ttl_cache(300)
def load_all_company_codes() -> list[str]:
    db = get_db()
    return [
        d["trading_code"]
        for d in db.companies.find(
            {"excluded": {"$ne": True}}, {"trading_code": 1, "_id": 0}
        )
    ]


# ---------------------------------------------------------------------------
# Compute 52-week high/low from price history
# ---------------------------------------------------------------------------

def compute_52w_range(price_history: list[dict]) -> tuple[Optional[float], Optional[float]]:
    cutoff = (datetime.now() - timedelta(days=365)).isoformat()
    vals = [
        d["ltp"]
        for d in price_history
        if "ltp" in d and d.get("date", "") >= cutoff and d["ltp"] is not None and d["ltp"] > 0
    ]
    if not vals:
        return None, None
    return float(max(vals)), float(min(vals))


def compute_52w_traded(price_history: list[dict]) -> tuple[Optional[float], Optional[float]]:
    """(high, low) of the last 365 days as DSE's own page shows it: the day's
    highest and lowest trades, never adjusted for dividends or bonus shares.

    Only the stock page's year bar shows this (user decision 2026-11-22: it
    should match DSE). Every check of ours (near the top, the Buy rule, alerts)
    keeps the adjusted `compute_52w_range` — after UTTARABANK's 25% bonus on
    20 May 2026 the as-traded low (৳20.3) put a share at its yearly low that is
    ৳16.6 on today's footing. Falls back to the day's price when a row has no
    high / low. Pure."""
    cutoff = (datetime.now() - timedelta(days=365)).isoformat()
    highs: list[float] = []
    lows: list[float] = []
    for d in price_history:
        if str(d.get("date") or "") < cutoff:
            continue
        p = d.get("ltp")
        if p is None or p <= 0:
            continue
        hi, lo = d.get("high"), d.get("low")
        highs.append(float(hi) if isinstance(hi, (int, float)) and hi > 0 else float(p))
        lows.append(float(lo) if isinstance(lo, (int, float)) and lo > 0 else float(p))
    if not highs:
        return None, None
    return max(highs), min(lows)


# ---------------------------------------------------------------------------
# Signal flags (extracted from views/detail.py:247-297)
# ---------------------------------------------------------------------------

def compute_signal_flags(
    score_row: Optional[dict],
    holdings: list[dict],
    financials: list[dict],
    company: dict,
    news: Optional[list[dict]] = None,
) -> dict:
    """Good signs / Watch-outs for the stock page — see services/stock_facts.py.

    Returns {"green": [en], "red": [en], "items": [{key, tone, en, bn}]}; the
    English lists stay for older readers (OG card, dump_facts)."""
    from backend.services.stock_facts import build_flags
    from utils.sector import normalize_sector

    return build_flags(score_row, holdings, financials, company or {}, news,
                       normalize_sector((company or {}).get("sector") or ""))


# ---------------------------------------------------------------------------
# Popular stocks — top 20 by /stock/[code] visits in the last 7 days
# with FIFA-style rank-change vs the prior 7 days.
# ---------------------------------------------------------------------------

def _tier_for_score(score: Optional[float]) -> Optional[str]:
    if score is None:
        return None
    from backend.services.tiers import tier_key
    return tier_key(score)


@_ttl_cache(300, keep=False)  # visit counts change with every reader
def load_popular_stocks(limit: int = 20) -> dict:
    """All-time visit ranking — top N by `stock_visits.count` (one row per company)."""
    import math
    from datetime import datetime

    db = get_db()

    all_visits = list(db.stock_visits.find(
        {},
        {"trading_code": 1, "count": 1, "_id": 0},
    ).sort("count", -1).limit(limit))

    companies = {c["trading_code"]: c for c in load_companies()}
    prices = load_latest_prices()

    score_map: dict = {}
    try:
        from backend.services.scoring_service import build_scores_df
        df = build_scores_df()
        if not df.empty:
            for _, row in df.iterrows():
                v = row.get("score")
                if v is not None and not (isinstance(v, float) and math.isnan(v)):
                    score_map[row["trading_code"]] = float(v)
    except Exception:
        pass

    items: list[dict] = []
    for i, row in enumerate(all_visits):
        code = row["trading_code"]
        comp = companies.get(code, {})
        p = prices.get(code, {})
        score = score_map.get(code)

        items.append({
            "rank": i + 1,
            "trading_code": code,
            "company_name": comp.get("company_name"),
            "sector": comp.get("sector"),
            "visits_total": int(row["count"]),
            "ltp": p.get("ltp"),
            "change_pct": p.get("change_pct"),
            "score": round(score, 1) if score is not None else None,
            "tier": _tier_for_score(score),
        })

    return {
        "as_of": datetime.utcnow().isoformat() + "Z",
        "items": items,
    }


def increment_stock_visit(trading_code: str) -> None:
    """One row per company — all-time counter. Caller must validate trading_code first."""
    from datetime import datetime, timezone
    db = get_db()
    db.stock_visits.update_one(
        {"trading_code": trading_code},
        {
            "$inc": {"count": 1},
            "$set": {"last_visited_at": datetime.now(timezone.utc)},
        },
        upsert=True,
    )


@_ttl_cache(300, keep=False)  # visit counts change with every reader
def load_stock_visit_counts() -> dict:
    """Global all-time visit count per trading_code: {code: count}. Powers the
    popularity boost in daily personalized picks."""
    db = get_db()
    out: dict = {}
    for row in db.stock_visits.find({}, {"trading_code": 1, "count": 1, "_id": 0}):
        code = row.get("trading_code")
        if code:
            out[code] = int(row.get("count") or 0)
    return out
