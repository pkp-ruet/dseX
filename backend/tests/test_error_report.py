"""Error reports group one bug into one row and drop what isn't ours (2026-12-15)."""
from backend.services import error_report as er

STACK_A = """TypeError: Cannot read properties of undefined (reading 'localeCompare')
    at https://www.topstockbd.com/_next/static/chunks/app/portfolio/page-3f2a9c1b7d4e5f60.js:1:23456
    at Array.sort (<anonymous>)
    at https://www.topstockbd.com/_next/static/chunks/8812-aa11bb22cc33dd44.js:2:999"""
# The same bug after a new build: other chunk hashes, other columns.
STACK_B = STACK_A.replace("3f2a9c1b7d4e5f60", "0011223344556677").replace(":23456", ":24001")


def test_the_same_bug_after_a_rebuild_is_one_signature():
    msg = "TypeError: Cannot read properties of undefined (reading 'localeCompare')"
    assert er.signature("client", msg, STACK_A, "/portfolio") == er.signature("client", msg, STACK_B, "/portfolio?src=push")


def test_one_bug_on_two_stock_pages_is_one_signature():
    assert er.signature("client", "x", STACK_A, "/stock/GP") == er.signature("client", "x", STACK_A, "/stock/BATBC#numbers")


def test_different_places_are_different_signatures():
    assert er.signature("client", "x", STACK_A, "/portfolio") != er.signature("client", "x", STACK_A, "/my")
    assert er.signature("client", "x", STACK_A, "/my", "a") != er.signature("client", "x", STACK_A, "/my", "b")


def test_numbers_and_quoted_values_in_messages_dont_split_a_bug():
    a = er.signature("server", "KeyError: 'GP' at row 12", "", "/api/x")
    b = er.signature("server", "KeyError: 'BATBC' at row 40", "", "/api/x")
    assert a == b


def test_noise_is_dropped():
    for m in ("Script error.", "ResizeObserver loop completed with undelivered notifications.",
              "TypeError: Failed to fetch", "Load failed", "AbortError: The user aborted a request."):
        assert er.is_noise(m), m
    assert er.is_noise("x", "at chrome-extension://abc/content.js:1:1")
    assert not er.is_noise("TypeError: Cannot read properties of undefined (reading 'localeCompare')", STACK_A)


def test_path_pattern():
    assert er.path_pattern("/stock/GP?x=1#a") == "/stock/[code]"
    assert er.path_pattern("/sector/bank") == "/sector/[slug]"
    assert er.path_pattern("/learn/what-is-pe") == "/learn/[slug]"
    assert er.path_pattern("") == "/"


def test_the_alert_is_short_and_opens_the_admin_page():
    a = er.alert_text("client", "TypeError: " + "x" * 500, "/portfolio", "portfolio:report")
    assert a["url"] == "/admin/errors" and len(a["body"]) <= 160 and len(a["title"]) <= 80
