"""Forgotten password: the emailed link (pure, no DB, nothing sent)."""
from datetime import datetime, timedelta, timezone

import pytest

from backend.services import auth_service, password_reset
from backend.services.auth_service import (
    create_access_token,
    create_reset_token,
    decode_access_claims,
    hash_password,
    reset_password,
    token_revoked,
    verify_password,
)


class FakeUsers:
    def __init__(self, doc):
        self.doc = doc

    def find_one(self, query, projection=None):
        ok = self.doc and all(self.doc.get(k) == v for k, v in query.items())
        return dict(self.doc) if ok else None

    def update_one(self, query, update):
        hit = self.find_one(query) is not None
        if hit:
            self.doc.update(update["$set"])
        return type("R", (), {"matched_count": int(hit)})()


@pytest.fixture
def users(monkeypatch):
    col = FakeUsers({"user_id": "u1", "email": "a@b.co", "is_active": True, "password_hash": hash_password("old-password")})
    monkeypatch.setattr(auth_service, "_users", lambda: col)
    monkeypatch.setattr(auth_service.user_cache, "invalidate_user", lambda uid: None)
    return col


def test_link_sets_the_password_once_and_signs_out_the_rest(users):
    before = datetime.now(timezone.utc) - timedelta(hours=1)
    token = create_reset_token("u1", users.doc["password_hash"])
    reset_password(token, "new-password")
    assert verify_password("new-password", users.doc["password_hash"])
    assert token_revoked({"iat": before.timestamp()}, users.doc)
    assert not token_revoked(decode_access_claims(create_access_token("u1")), users.doc)
    with pytest.raises(ValueError, match="reset_invalid"):
        reset_password(token, "another-password")


def test_old_foreign_and_login_tokens_are_refused(users):
    h = users.doc["password_hash"]
    old = create_reset_token("u1", h, now=datetime.now(timezone.utc) - timedelta(hours=1))
    for bad in (old, create_reset_token("u2", h), create_access_token("u1"), "nonsense"):
        with pytest.raises(ValueError, match="reset_invalid"):
            reset_password(bad, "new-password")
    assert verify_password("old-password", users.doc["password_hash"])


def test_reset_link_is_never_a_login(users):
    assert decode_access_claims(create_reset_token("u1", users.doc["password_hash"])) is None


@pytest.fixture
def outbox(monkeypatch):
    sent = []
    monkeypatch.setattr(password_reset.email_service, "send_transactional",
                        lambda to, name, subject, body, **kw: sent.append((to, subject, body)))
    return sent


def _account(monkeypatch, doc):
    monkeypatch.setattr(password_reset.auth_service, "find_user_by_email", lambda e: doc)


def test_email_by_kind_of_account(monkeypatch, outbox):
    base = {"user_id": "u1", "email": "a@b.co", "is_active": True}
    _account(monkeypatch, None)
    password_reset.send_reset("x@y.z", "en")
    _account(monkeypatch, {**base, "password_hash": "h", "is_active": False})
    password_reset.send_reset("a@b.co", "en")
    assert outbox == []
    _account(monkeypatch, {**base, "password_hash": "h"})
    password_reset.send_reset("a@b.co", "en")
    assert "/reset-password#token=" in outbox[-1][2]
    # A Google-only account keeps its rule: no password without a Google confirm.
    _account(monkeypatch, {**base, "google_id": "g"})
    password_reset.send_reset("a@b.co", "bn")
    assert "token=" not in outbox[-1][2] and "Google" in outbox[-1][1]


def test_a_failed_send_is_reported_not_raised(monkeypatch):
    seen = []

    def boom(*a, **k):
        raise RuntimeError("down")

    _account(monkeypatch, {"user_id": "u1", "email": "a@b.co", "is_active": True, "password_hash": "h"})
    monkeypatch.setattr(password_reset.email_service, "send_transactional", boom)
    monkeypatch.setattr(password_reset.error_report_service, "swallowed", lambda exc, where: seen.append(where))
    password_reset.send_reset("a@b.co", "en")
    assert seen == ["password-reset-email"]


def test_route_answers_the_same_and_caps_emails(monkeypatch):
    from fastapi import BackgroundTasks

    from backend.routers import auth

    auth.RESET_EMAILS.clear()
    queued = []
    for _ in range(5):
        bg = BackgroundTasks()
        assert auth.forgot_password(auth.ForgotPasswordRequest(email=" A@b.co "), bg) == {"ok": True}
        queued += bg.tasks
    assert len(queued) == 3
    auth.RESET_EMAILS.clear()
