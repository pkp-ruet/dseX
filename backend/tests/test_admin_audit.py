"""Admin routes need a Google session; writes and refused admin attempts are
recorded (2026-12-18 lockdown after a probe)."""
from types import SimpleNamespace

import pytest
from fastapi import HTTPException

from backend.routers import auth as auth_router
from backend.services import admin_audit


@pytest.fixture
def calls(monkeypatch):
    import backend.config as cfg

    monkeypatch.setattr(cfg, "ADMIN_EMAILS", ["boss@example.com"], raising=False)
    seen = []
    monkeypatch.setattr(admin_audit, "record", lambda req, user, outcome, detail=None: seen.append(outcome))
    return seen


def _req(method):
    return SimpleNamespace(method=method)


BOSS = {"user_id": "b1", "email": "boss@example.com", "email_verified": True}


def test_google_session_admin_write_is_allowed_and_recorded(calls):
    user = {**BOSS, "_session_via": "google"}
    assert auth_router.get_current_admin_user(_req("POST"), user) is user
    assert calls == ["allowed"]


def test_admin_reads_are_not_recorded(calls):
    auth_router.get_current_admin_user(_req("GET"), {**BOSS, "_session_via": "google"})
    assert calls == []


def test_password_session_on_an_admin_account_is_refused_and_recorded(calls):
    with pytest.raises(HTTPException) as e:
        auth_router.get_current_admin_user(_req("POST"), {**BOSS, "_session_via": None})
    assert e.value.status_code == 403
    assert calls == ["refused"]


def test_unverified_admin_address_is_refused_and_recorded(calls):
    with pytest.raises(HTTPException):
        auth_router.get_current_admin_user(_req("GET"), {"email": "boss@example.com", "_session_via": "google"})
    assert calls == ["refused"]


def test_ordinary_reader_is_refused_without_a_record(calls):
    with pytest.raises(HTTPException):
        auth_router.get_current_admin_user(_req("GET"), {"email": "reader@example.com", "_session_via": "google"})
    assert calls == []
