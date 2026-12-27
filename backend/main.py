import os
from fastapi import FastAPI, Response
from fastapi.middleware.cors import CORSMiddleware

from backend.services.rate_limit import RateLimitMiddleware
from backend.services.etag import ETagMiddleware
from backend.services.error_capture import ErrorCaptureMiddleware

from backend.routers import scores, companies, dividends, audit, prices, market_movers, market_intelligence, market_index, auth, user, portfolio, dse_today, admin, market_analysis, market_state, stock_visits, top20, daily_tips, recommendations, feedback, campaigns, email, notifications, price_alerts, trust, corporate_actions, sectors, home, premium, watchlist_glance, custom_lists, results
from backend.routers import rankings
from backend.routers import dividend_reminders
from backend.routers import notifications_feed
from backend.routers import research
from backend.routers import buy_list
from backend.routers import compare
from backend.routers import watch_rules
from backend.routers import portfolio_builder
from backend.routers import survey
from backend.routers import company_list
from backend.routers import home_today
from backend.routers import stock_reads
from backend.routers import errors

# API docs (/docs, /redoc, /openapi.json) only off Render: in production they
# handed anyone a full map of every endpoint (2026-12-18, after a scripted probe).
# Render sets RENDER=true on its own; API_DOCS=1 turns them back on there.
_SHOW_DOCS = not os.getenv("RENDER") or os.getenv("API_DOCS") == "1"
app = FastAPI(
    title="dseX API",
    version="1.0.0",
    docs_url="/docs" if _SHOW_DOCS else None,
    redoc_url="/redoc" if _SHOW_DOCS else None,
    openapi_url="/openapi.json" if _SHOW_DOCS else None,
)

# ---------------------------------------------------------------------------
# Unhandled exceptions (backend/services/error_capture.py): stored in
# `app_errors`, a new kind alerts the admins, the browser gets a plain 500.
# Added first so it sits innermost, inside CORS.
# ---------------------------------------------------------------------------
app.add_middleware(ErrorCaptureMiddleware)

# ---------------------------------------------------------------------------
# ETag / 304 for GET replies (backend/services/etag.py): a browser that already
# holds the same body gets an empty "not changed" instead of the whole reply.
# Added first so it sits innermost: CORS still adds its headers to the 304.
# ---------------------------------------------------------------------------
app.add_middleware(ETagMiddleware)

# ---------------------------------------------------------------------------
# Request limits + body-size cap (backend/services/rate_limit.py). Added BEFORE
# CORS on purpose: Starlette wraps the last-added middleware outermost, so CORS
# stays outside and a 429 / 413 still carries the CORS headers.
# ---------------------------------------------------------------------------
app.add_middleware(RateLimitMiddleware)

# ---------------------------------------------------------------------------
# CORS — allow Next.js frontend origins
# ---------------------------------------------------------------------------
ALLOWED_ORIGINS = os.getenv(
    "ALLOWED_ORIGINS",
    "http://localhost:3000,http://localhost:3001,http://127.0.0.1:3000,http://127.0.0.1:3001,https://dsex.vercel.app,https://dsex.app,https://topstockbd.com,https://www.topstockbd.com"
).split(",")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in ALLOWED_ORIGINS],
    allow_origin_regex=r"https://.*\.vercel\.app",
    allow_methods=["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["*"],
)

# ---------------------------------------------------------------------------
# Routers
# ---------------------------------------------------------------------------
app.include_router(scores.router)
app.include_router(companies.router)
app.include_router(dividends.router)
app.include_router(corporate_actions.router)
app.include_router(sectors.router)
app.include_router(audit.router)
app.include_router(prices.router)
app.include_router(market_movers.router)
app.include_router(market_intelligence.router)
app.include_router(market_index.router)
app.include_router(auth.router)
app.include_router(user.router)
app.include_router(portfolio.router)
app.include_router(dse_today.router)
app.include_router(admin.router)
app.include_router(market_analysis.router)
app.include_router(market_state.router)
app.include_router(stock_visits.router)
app.include_router(top20.router)
app.include_router(daily_tips.router)
app.include_router(recommendations.router)
app.include_router(feedback.router)
app.include_router(campaigns.router)
app.include_router(email.router)
app.include_router(notifications.router)
app.include_router(price_alerts.router)
app.include_router(trust.router)
app.include_router(home.router)
app.include_router(premium.router)
app.include_router(premium.public_router)
app.include_router(watchlist_glance.router)
app.include_router(custom_lists.router)
app.include_router(results.router)
app.include_router(notifications_feed.router)
app.include_router(rankings.router)
app.include_router(dividend_reminders.router)
app.include_router(research.router)
app.include_router(buy_list.router)
app.include_router(compare.router)
app.include_router(watch_rules.router)
app.include_router(portfolio_builder.router)
app.include_router(portfolio_builder.public_router)
app.include_router(survey.router)
app.include_router(home_today.router)
app.include_router(stock_reads.router)
app.include_router(company_list.router)
app.include_router(errors.router)


def _startup_step(name, fn) -> None:
    """Run one startup task; a failure is logged, never fatal. Unguarded, a slow
    or briefly unreachable Atlas raised out of startup and Render crash-looped
    the whole API over what are all idempotent index builds."""
    import logging
    try:
        fn()
    except Exception:  # noqa: BLE001
        logging.getLogger("startup").exception("startup step %s failed", name)


def _ensure_stock_visits():
    from backend.services.db_service import get_db
    from pymongo import ASCENDING
    db = get_db()
    _migrate_stock_visits_to_single_row(db)
    db.stock_visits.create_index([("trading_code", ASCENDING)], unique=True)
    db.stock_visits.create_index([("count", -1)])


@app.on_event("startup")
def startup():
    from backend.services.auth_service import ensure_users_indexes
    from backend.services.feedback_service import ensure_feedback_indexes
    from backend.services.daily_tips_service import ensure_daily_tips_indexes
    from backend.services.score_adjustments_service import ensure_indexes as ensure_score_adj_indexes
    from backend.services.email_service import ensure_email_indexes
    from backend.services.push_service import ensure_push_indexes
    from backend.services.price_alert_service import ensure_price_alert_indexes
    from backend.services.portfolio_daily import ensure_indexes as ensure_portfolio_daily_indexes
    from backend.services.portfolio_pages_service import ensure_indexes as ensure_portfolio_pages_indexes
    from backend.services.payments import ensure_payment_indexes
    from backend.services.survey_service import ensure_indexes as ensure_survey_indexes
    from backend.services.money_funnel_service import ensure_indexes as ensure_funnel_indexes
    from backend.services.db_service import get_db as _get_db, watch_data_mark

    for name, fn in (
        ("users", ensure_users_indexes),
        ("feedback", ensure_feedback_indexes),
        ("daily_tips", ensure_daily_tips_indexes),
        ("score_adjustments", ensure_score_adj_indexes),
        ("email", ensure_email_indexes),
        ("push", ensure_push_indexes),
        ("price_alerts", ensure_price_alert_indexes),
        ("portfolio_daily", ensure_portfolio_daily_indexes),
        ("portfolio_pages", ensure_portfolio_pages_indexes),
        ("payments", ensure_payment_indexes),
        ("survey", ensure_survey_indexes),
        ("funnel_events", ensure_funnel_indexes),
        ("stock_visits", _ensure_stock_visits),
        # Pick up a job's data change even when its refresh call never arrives
        # (db_service "The data mark").
        ("data_mark", watch_data_mark),
    ):
        _startup_step(name, fn)


@app.on_event("startup")
async def limit_threadpool():
    """Sync endpoints run on anyio's pool, 40 threads by default. On a 512 MB
    instance that lets 40 heavy rebuilds overlap right after a cache clear, and
    every thread can grow its own malloc arena. 20 still covers Mongo waits."""
    from anyio import to_thread
    to_thread.current_default_thread_limiter().total_tokens = int(os.getenv("THREADPOOL_SIZE", "20"))


@app.on_event("shutdown")
def shutdown():
    from backend.services.db_service import close_db
    close_db()


def _migrate_stock_visits_to_single_row(db) -> None:
    """One-shot: collapse daily-bucketed stock_visits rows into one row per company.
    Idempotent — safe to run on every startup."""
    from datetime import datetime, timezone

    existing = {ix["name"]: ix for ix in db.stock_visits.list_indexes()}
    if "trading_code_1_date_1" in existing:
        db.stock_visits.drop_index("trading_code_1_date_1")
    if "date_1" in existing:
        db.stock_visits.drop_index("date_1")

    sample = db.stock_visits.find_one({"date": {"$exists": True}}, {"_id": 1})
    if not sample:
        return

    totals = db.stock_visits.aggregate([
        {"$group": {
            "_id": "$trading_code",
            "total": {"$sum": "$count"},
            "last": {"$max": "$date"},
        }},
    ])
    rollups = list(totals)
    db.stock_visits.delete_many({})
    if rollups:
        now = datetime.now(timezone.utc)
        db.stock_visits.insert_many([
            {
                "trading_code": r["_id"],
                "count": int(r["total"]),
                "last_visited_at": r["last"] or now,
            }
            for r in rollups if r["_id"]
        ])


@app.get("/health")
def health():
    from backend.services.db_service import get_db
    try:
        get_db().command("ping")
        db_status = "connected"
    except Exception:
        db_status = "error"
    # The commit this instance runs (Render sets it). The frontend deploy waits
    # for it, so a push that changes both deploys the backend first.
    return {"status": "ok", "db": db_status, "commit": os.getenv("RENDER_GIT_COMMIT")}


@app.head("/health")
def health_head():
    # HEAD for uptime monitors (GET still runs DB ping + JSON body).
    return Response(status_code=200)
