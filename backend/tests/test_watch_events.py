"""Watch events keep the shape the pages read (2026-12-15).

Rule events and read-share notes were stored without `day`; the portfolio
page sorted by it and crashed for six readers. Every writer now saves
through `portfolio_watch.stamp`, every stored kind has words on both sides,
and the frontend's type knows every kind. These tests hold all three."""
import pathlib
import re

import pytest

from backend.services import portfolio_watch as pw
from backend.services import sell_alerts, watch_rules
from backend.services.plan_watch import plan_events
from backend.services.portfolio_store import clean_log, normalize_holding
from backend.services.score_history import grade_event

ROOT = pathlib.Path(__file__).resolve().parents[2]
DAY = "2026-12-15"


def _assert_shape(e: dict):
    for k in pw.EVENT_KEYS:
        assert isinstance(e.get(k), str), (k, e)
    for k in ("id", "kind", "code", "level", "day", "title_en"):
        assert e[k], (k, e)
    assert e["level"] in pw.LEVELS
    assert e["kind"] in pw.STORED_KINDS
    assert re.fullmatch(r"\d{4}-\d{2}-\d{2}", e["day"])


def test_stamp_sets_the_day_and_keeps_one_already_there():
    assert pw.stamp({"id": "x", "kind": "rule", "code": "gp", "level": "good"}, DAY)["day"] == DAY
    assert pw.stamp({"id": "x", "kind": "low52", "code": "GP", "level": "watch", "day": "2026-12-01"}, DAY)["day"] == "2026-12-01"


def test_stamp_fills_what_the_page_reads_without_checking():
    e = pw.stamp({"id": "x", "kind": "rule", "code": "gp", "level": None, "title_en": "T"}, DAY)
    assert e["code"] == "GP" and e["level"] == "watch"
    assert e["title_bn"] == "T" and e["body_en"] == "" and e["body_bn"] == ""


def _builder_events():
    yield watch_rules._ev("price_view", "GP", "Fair", "watch", "Our view changed", "মত বদলেছে")
    # The after-close job crashed 479 times on this one (2026-12-17: its level map was deleted).
    yield pw._price_view_event("GP", {"to": {"en": "Low", "bn": "কম"}, "from": {"en": "Fair", "bn": "ঠিক"},
                                      "line": {"en": "The price fell.", "bn": "দাম কমেছে।"}, "day": DAY})
    yield pw._low_event("GP", 220.0, DAY)
    yield pw._drop_event("GP", 100, -7.5, 220.0, DAY)
    yield sell_alerts._event("GP", "worse", DAY, {"en": "GP got weaker", "bn": "দুর্বল"},
                             {"en": "It moved down.", "bn": "নেমেছে।"}, "group", "group")
    yield grade_event("GP", {"from_tier": "good", "to_tier": "average", "from_score": 62, "to_score": 55,
                             "drivers": []}, DAY)
    yield from plan_events("p1", {"items": [{"code": "GP"}]}, DAY, {"GP": 220.0}, {"GP"}, {},
                           {"GP": {"day": DAY, "items": [{"en": "A serious problem", "bn": "গুরুতর সমস্যা"}]}},
                           set(), set())


@pytest.mark.parametrize("e", list(_builder_events()), ids=lambda e: e.get("kind"))
def test_every_writer_event_once_stamped_has_the_page_shape(e):
    _assert_shape(pw.stamp(e, DAY))


def test_every_stored_kind_has_summary_words():
    assert set(pw.STORED_KINDS) <= set(pw.KIND_WORDS)


def _kinds_written_in(rel: str) -> set[str]:
    src = (ROOT / "backend" / "services" / rel).read_text(encoding="utf-8")
    return set(re.findall(r'"kind":\s*"(\w+)"', src))


def test_every_kind_a_writer_stores_is_a_known_kind():
    written = (_kinds_written_in("portfolio_watch.py") | _kinds_written_in("watch_rules.py")
               | _kinds_written_in("plan_watch.py"))
    assert written <= set(pw.STORED_KINDS), written - set(pw.STORED_KINDS)


def test_the_frontend_type_knows_every_stored_kind():
    p = ROOT / "frontend" / "lib" / "api.ts"
    if not p.exists():
        pytest.skip("frontend not here")
    src = p.read_text(encoding="utf-8")
    m = re.search(r"export interface PortfolioWatchEvent \{.*?\n  kind: ([^;]+);", src, re.S)
    assert m, "PortfolioWatchEvent.kind not found"
    front = set(re.findall(r'"(\w+)"', m.group(1)))
    assert set(pw.STORED_KINDS) <= front, set(pw.STORED_KINDS) - front


# ---------------------------------------------------------------- stored holdings and logs

def test_odd_stored_numbers_never_break_a_holding():
    h = normalize_holding({"trading_code": "gp", "qty": "1,000", "buy_price": float("nan")})
    assert h == {"id": "GP", "trading_code": "GP", "buy_price": 0.0, "qty": 1000, "added_at": None}
    assert normalize_holding({"trading_code": "GP", "qty": None, "buy_price": "abc"})["qty"] == 0
    assert normalize_holding({"trading_code": "GP", "qty": 10, "buy_price": float("inf")})["buy_price"] == 0.0


def test_log_entries_lose_numbers_json_cant_carry():
    out = clean_log([{"kind": "dividend", "amount": float("nan"), "qty": 5}, "junk", None])
    assert out == [{"kind": "dividend", "amount": None, "qty": 5}]
