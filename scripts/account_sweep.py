"""Read-only account sweep: every reader's account through every signed-in GET.

Finds the failures a reader would hit before a reader reports them (built
2026-12-15 after a stored event without a day broke six portfolios). Run it
after any change to what is stored per reader, or to a signed-in endpoint.

Nothing is written and nothing is sent: every Mongo write is a no-op, push
and email are stubbed, the rate limit is bypassed. Reads the live database
named in .env.

    py scripts/account_sweep.py                    # every account
    py scripts/account_sweep.py --limit 200        # the 200 most recently seen
    py scripts/account_sweep.py --email a@b.com    # one reader
    py scripts/account_sweep.py --out sweep.json   # full report (fields sometimes missing / null, slow calls)

Exits 1 when any endpoint failed for any reader.
"""
import argparse
import json
import logging
import os
import sys
import time
import traceback
from collections import Counter, defaultdict

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
sys.path.insert(0, os.path.join(ROOT, "backend"))
os.chdir(ROOT)
logging.disable(logging.CRITICAL)

# ---------------------------------------------------------------- nothing is written
from pymongo.collection import Collection  # noqa: E402


class _NoWrite:
    upserted_id = None
    matched_count = modified_count = deleted_count = 0
    inserted_id = None
    inserted_ids: list = []
    acknowledged = True


for _name in ("insert_one", "insert_many", "update_one", "update_many", "replace_one",
              "delete_one", "delete_many", "bulk_write", "drop", "create_index", "create_indexes"):
    setattr(Collection, _name, lambda self, *a, **k: _NoWrite())
Collection.find_one_and_update = lambda self, flt, upd, *a, **k: self.find_one(flt)
Collection.find_one_and_replace = lambda self, flt, rep, *a, **k: self.find_one(flt)
Collection.find_one_and_delete = lambda self, flt, *a, **k: self.find_one(flt)

# ---------------------------------------------------------------- nothing is sent
from backend.services import email_service, push_service  # noqa: E402

push_service.send_to_user = lambda *a, **k: {"sent": 0, "failed": 0}
email_service.send_transactional = lambda *a, **k: None

from fastapi.testclient import TestClient  # noqa: E402

from backend.main import app  # noqa: E402
from backend.routers import auth  # noqa: E402
from backend.services import error_report_service as ers  # noqa: E402
from backend.services import rate_limit  # noqa: E402
from db.connection import get_db  # noqa: E402

rate_limit.is_internal = lambda headers: True

ENDPOINTS = [
    "/api/auth/me", "/api/user/watchlist", "/api/user/portfolio", "/api/user/portfolio/history",
    "/api/user/portfolio/dividend-year", "/api/user/portfolio/month",
    "/api/user/portfolio/watch-events", "/api/user/portfolio/portfolios", "/api/user/buy-list-ties", "/api/user/starter-shares",
    "/api/user/portfolio/buy-next", "/api/notifications/me", "/api/user/alerts", "/api/user/home",
    "/api/user/premium/payments", "/api/user/custom-lists", "/api/user/notifications",
    "/api/user/notifications/unread", "/api/user/rank-alerts", "/api/user/dividend-reminders",
    "/api/user/watch-rules", "/api/user/portfolio-builder", "/api/user/survey", "/api/user/read-shares",
]
PID_ENDPOINTS = ["/api/user/portfolio", "/api/user/portfolio/history", "/api/user/portfolio/buy-next",
                 "/api/user/portfolio/dividend-year", "/api/user/portfolio/month"]

state: dict = {"u": None, "ep": None}
app.dependency_overrides[auth.get_current_user] = lambda: state["u"]

errors: dict = defaultdict(list)        # (endpoint, error, frame) -> reader ids
caught: dict = defaultdict(list)        # errors the app caught and degraded past
status: Counter = Counter()
present: dict = defaultdict(Counter)
nulls: dict = defaultdict(Counter)
missing: dict = defaultdict(Counter)
missing_ex: dict = {}
slow: list = []


def _frame(exc: BaseException) -> str:
    tb = traceback.extract_tb(exc.__traceback__)
    ours = [f for f in tb if ROOT in os.path.abspath(f.filename) and "site-packages" not in f.filename]
    f = (ours or tb)[-1] if (ours or tb) else None
    return f"{os.path.relpath(f.filename, ROOT)}:{f.lineno} {f.line}" if f else "?"


def _uid() -> str:
    u = state["u"] or {}
    return u.get("user_id") or str(u.get("_id"))


# Route crashes are caught by ErrorCaptureMiddleware (a plain 500) and caught
# fallbacks by `swallowed`: both pass through here, so the sweep sees the frame.
def _record_exception(exc, path, method="", user_id=None):
    key = (path if method != "caught" else f"{state['ep']} ({path})",
           f"{type(exc).__name__}: {str(exc)[:160]}", _frame(exc))
    (caught if method == "caught" else errors)[key].append(_uid())
    return False


ers.record_exception = _record_exception
ers.alert_admins = lambda *a, **k: None


def _walk(ep, v, path, uid):
    if isinstance(v, dict):
        for k, x in v.items():
            p = f"{path}.{k}"
            (nulls if x is None else present)[ep][p] += 1
            _walk(ep, x, p, uid)
    elif isinstance(v, list):
        p = f"{path}[]"
        dicts = [x for x in v if isinstance(x, dict)]
        if dicts:
            keys = set().union(*dicts)
            for d in dicts:
                for k in keys - set(d):
                    missing[ep][f"{p}.{k}"] += 1
                    missing_ex.setdefault((ep, f"{p}.{k}"), uid)
        for x in v:
            _walk(ep, x, p, uid)


def _call(client, ep):
    base = ep.split("?")[0]
    state["ep"] = base
    t = time.time()
    try:
        r = client.get(ep)
    except Exception as e:  # noqa: BLE001
        errors[(base, f"{type(e).__name__}: {str(e)[:160]}", _frame(e))].append(_uid())
        status[(base, 500)] += 1
        return
    dt = time.time() - t
    if dt > 5:
        slow.append((round(dt, 1), ep, _uid()))
    status[(base, r.status_code)] += 1
    if r.status_code == 200 and "json" in r.headers.get("content-type", ""):
        _walk(base, r.json(), "$", _uid())


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--limit", type=int, default=0, help="only the N most recently seen accounts")
    ap.add_argument("--email", help="one account")
    ap.add_argument("--out", help="write the full report here (JSON)")
    args = ap.parse_args()

    q = {"email": args.email.strip().lower()} if args.email else {}
    cur = get_db().users.find(q, {"password_hash": 0, "hashed_password": 0}).sort("last_seen_at", -1)
    users = list(cur.limit(args.limit) if args.limit else cur)
    print(f"accounts: {len(users)}", flush=True)
    client = TestClient(app, raise_server_exceptions=False)
    t0 = time.time()
    for i, u in enumerate(users):
        state["u"] = u
        for ep in ENDPOINTS:
            _call(client, ep)
        for p in u.get("extra_portfolios") or []:
            if isinstance(p, dict) and p.get("id"):
                for ep in PID_ENDPOINTS:
                    _call(client, f"{ep}?pid={p['id']}")
        if i and i % 100 == 0:
            print(f"  {i}/{len(users)}  {time.time() - t0:.0f}s  failures so far: "
                  f"{sum(len(v) for v in errors.values())}", flush=True)

    print(f"\ndone in {time.time() - t0:.0f}s")
    bad = {k: n for k, n in status.items() if k[1] >= 500}
    print(f"server errors: {sum(bad.values())}  caught and degraded: {sum(len(v) for v in caught.values())}")
    for title, group in (("FAILED", errors), ("caught (page still worked)", caught)):
        for (ep, err, at), ids in sorted(group.items(), key=lambda kv: -len(kv[1])):
            print(f"\n{title}  {ep}  ({len(ids)} accounts, e.g. {', '.join(ids[:3])})\n  {err}\n  at {at}")
    if slow:
        print(f"\nslow calls (>5s): {len(slow)}; slowest {max(slow)}")

    if args.out:
        report = {
            "status": {f"{k[0]} {k[1]}": n for k, n in sorted(status.items())},
            "errors": [{"endpoint": k[0], "error": k[1], "at": k[2], "accounts": len(v), "example": v[:3]}
                       for k, v in sorted(errors.items(), key=lambda kv: -len(kv[1]))],
            "caught": [{"where": k[0], "error": k[1], "at": k[2], "accounts": len(v), "example": v[:3]}
                       for k, v in sorted(caught.items(), key=lambda kv: -len(kv[1]))],
            "sometimes_missing": {ep: {p: [n, missing_ex[(ep, p)]] for p, n in c.most_common()}
                                  for ep, c in missing.items()},
            "sometimes_null": {ep: {p: [n, present[ep][p]] for p, n in c.most_common() if present[ep][p]}
                               for ep, c in nulls.items()},
            "slow": sorted(slow, reverse=True)[:30],
        }
        with open(args.out, "w", encoding="utf-8") as f:
            json.dump(report, f, indent=1, default=str)
        print(f"\nreport: {args.out}")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
