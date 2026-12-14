"""An unhandled route error is stored and answered as a plain 500 that still
carries CORS headers, so the browser can tell it from being offline."""
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.testclient import TestClient

from backend.services import error_report_service as ers
from backend.services.error_capture import ErrorCaptureMiddleware


def _app():
    app = FastAPI()
    app.add_middleware(ErrorCaptureMiddleware)
    app.add_middleware(CORSMiddleware, allow_origins=["https://www.topstockbd.com"], allow_methods=["*"])

    @app.get("/boom")
    def boom():
        raise KeyError("day")

    @app.get("/fine")
    def fine():
        return {"ok": True}

    return app


def test_a_crash_is_recorded_and_answered_with_cors(monkeypatch):
    seen = []
    monkeypatch.setattr(ers, "record_exception", lambda exc, path, method="", uid=None: seen.append((type(exc).__name__, path, method)) or True)
    monkeypatch.setattr(ers, "alert_admins", lambda *a, **k: seen.append("alert"))
    r = TestClient(_app()).get("/boom", headers={"Origin": "https://www.topstockbd.com"})
    assert r.status_code == 500
    assert r.json()["detail"]
    assert r.headers.get("access-control-allow-origin") == "https://www.topstockbd.com"
    assert seen == [("KeyError", "/boom", "GET"), "alert"]


def test_a_normal_reply_is_untouched(monkeypatch):
    monkeypatch.setattr(ers, "record_exception", lambda *a, **k: (_ for _ in ()).throw(AssertionError("not called")))
    r = TestClient(_app()).get("/fine")
    assert r.status_code == 200 and r.json() == {"ok": True}


def test_recording_never_raises_without_a_database(monkeypatch):
    def broken():
        raise RuntimeError("no db")
    monkeypatch.setattr(ers, "_col", broken)
    assert ers.record("client", "TypeError: x", "", "/portfolio") is None
    ers.swallowed(ValueError("x"), "test")  # must not raise
