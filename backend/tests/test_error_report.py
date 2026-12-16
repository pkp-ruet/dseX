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
    # Safari's frame format is ours too.
    assert not er.is_noise("x", "31825@https://www.topstockbd.com/_next/static/chunks/app/page-73ef1dab.js:1:43423")
    # A stack with no frames at all is kept.
    assert not er.is_noise("x", "")


def test_a_stack_that_never_touches_our_bundle_is_dropped():
    # Real reports, 2026-12-15: Chrome on iPhone's own script (page lines of a
    # one-line HTML page) and a tool running the page through eval.
    ios = "@https://www.topstockbd.com/buy-list:199:68\nCk@https://www.topstockbd.com/:236:377"
    assert er.is_noise("RangeError: Maximum call stack size exceeded.", ios)
    assert er.is_noise("TypeError: not a function", "    at value (eval_script:1:240927)\n    at ui (eval_script:1:94106)")


def test_crawlers_are_bots_and_phones_are_not():
    oai = ("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) "
           "Chrome/131.0.0.0 Safari/537.36; compatible; OAI-SearchBot/1.4; +https://openai.com/searchbot")
    assert er.is_bot(oai)
    assert er.is_bot("Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)")
    for ua in ("Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 Version/26.6.1 Mobile/15E148 Safari/604.1",
               "Mozilla/5.0 (Linux; Android 10; Cubot P40) AppleWebKit/537.36 Chrome/158.0.0.0 Mobile Safari/537.36", ""):
        assert not er.is_bot(ua), ua


def test_path_pattern():
    assert er.path_pattern("/stock/GP?x=1#a") == "/stock/[code]"
    assert er.path_pattern("/sector/bank") == "/sector/[slug]"
    assert er.path_pattern("/learn/what-is-pe") == "/learn/[slug]"
    assert er.path_pattern("") == "/"


def test_the_alert_is_short_and_opens_the_admin_page():
    a = er.alert_text("client", "TypeError: " + "x" * 500, "/portfolio", "portfolio:report")
    assert a["url"] == "/admin/errors" and len(a["body"]) <= 160 and len(a["title"]) <= 80
