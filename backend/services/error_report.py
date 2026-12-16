"""Error reports from readers' browsers and from the API itself — pure rules.

A page crash used to be found only when a reader wrote in (2026-12-15: the
portfolio page failed for six readers for five days). Every crash now arrives
here, is grouped by a signature so one bug is one row however many readers hit
it, and a new signature alerts the admins.

`signature` groups; `is_noise` drops what isn't ours to fix (browser
extensions, cross-origin "Script error.", plain network drops); `clean_*` cap
what we store. DB + alerts in `error_report_service.py`.
"""
from __future__ import annotations

import hashlib
import re
from typing import Optional

MAX_MESSAGE = 500
MAX_STACK = 4_000
MAX_PATH = 200
MAX_WHERE = 80

SOURCES = ("client", "server")

# What isn't ours to fix: extensions, cross-origin scripts we can't see into,
# the browser dropping a request, benign layout warnings.
_NOISE = [
    re.compile(p, re.I)
    for p in (
        r"^script error\.?$",
        r"resizeobserver loop",
        r"(chrome|moz|safari(-web)?)-extension://",
        r"^(typeerror: )?(failed to fetch|load failed|networkerror when attempting to fetch resource\.?)$",
        r"^aborterror",
        r"the (operation|request) was aborted",
        r"non-error promise rejection captured",
        r"__gcrweb|__firefox__|webkit\.messagehandlers",  # in-app browser shims
    )
]


_FRAME_LINE = re.compile(r"^\s*(at\s|\S*@)")


def _no_frame_of_ours(stack: str) -> bool:
    """A browser stack whose frames never touch our bundle (`/_next/`): a
    script the browser itself injected (Chrome on iPhone reports its own as
    page lines, e.g. `/buy-list:199` of a one-line HTML page) or code a tool
    ran through eval (`eval_script:1`). A stack with no frames is kept."""
    frames = [ln for ln in (stack or "").splitlines() if _FRAME_LINE.match(ln)]
    return bool(frames) and not any("/_next/" in ln for ln in frames)


def is_noise(message: str, stack: str = "") -> bool:
    text = f"{message or ''}\n{stack or ''}"
    return any(p.search(text) for p in _NOISE) or _no_frame_of_ours(stack)


# Crawlers that run our JS: they render a page long after fetching it, so a
# redeploy in between gives a "missing chunk" that no reader ever sees
# (2026-12-15: five of thirteen reports were OAI-SearchBot).
_BOT_UA = re.compile(
    r"googlebot|bingbot|applebot|yandex|baiduspider|duckduckbot|bytespider|petalbot"
    r"|oai-searchbot|gptbot|chatgpt-user|claudebot|perplexity|ahrefs|semrush|mj12bot"
    r"|facebookexternalhit|headlesschrome|lighthouse|compatible; [\w.-]*bot",
    re.I,
)


def is_bot(ua: str) -> bool:
    return bool(_BOT_UA.search(ua or ""))


def clean_text(value, limit: int) -> str:
    s = str(value or "").replace("\x00", "")
    return s[:limit]


def path_pattern(path: str) -> str:
    """The route, not the instance: /stock/GP → /stock/[code], query dropped."""
    p = (path or "").split("?")[0].split("#")[0][:MAX_PATH] or "/"
    p = re.sub(r"^/stock/[^/]+", "/stock/[code]", p)
    p = re.sub(r"^/sector/[^/]+", "/sector/[slug]", p)
    p = re.sub(r"^/(learn|blog)/[^/]+", r"/\1/[slug]", p)
    p = re.sub(r"^/api/company/[^/]+", "/api/company/[code]", p)
    p = re.sub(r"/[0-9a-f]{8}-[0-9a-f-]{27,}", "/[id]", p)
    return p


_FRAME_FILE = re.compile(r"(?:at |@)?\(?((?:https?://[^\s)]+|/[^\s)]+|[\w.\\/-]+\.(?:js|tsx?|py)))(?::\d+)*\)?")


def _frames(stack: str, n: int = 2) -> list[str]:
    """The first `n` frames as file + function, line numbers and chunk hashes
    dropped (they change with every build)."""
    out = []
    for line in (stack or "").splitlines()[1:]:
        line = line.strip()
        if not line:
            continue
        line = re.sub(r":\d+(:\d+)?", "", line)
        line = re.sub(r"[-.][0-9a-f]{8,}(?=\.js)", "", line)
        line = re.sub(r"https?://[^/\s]+", "", line)
        line = re.sub(r"\?[^\s)]*", "", line)
        out.append(line[:160])
        if len(out) >= n:
            break
    return out


def _message_key(message: str) -> str:
    """The message with what varies per reader blanked: numbers, codes in
    quotes, ids."""
    m = (message or "")[:MAX_MESSAGE]
    m = re.sub(r"'[^']{1,60}'|\"[^\"]{1,60}\"", "'…'", m)
    m = re.sub(r"\d+", "N", m)
    return m.strip()


def signature(source: str, message: str, stack: str, path: str, where: Optional[str] = None) -> str:
    parts = [source, _message_key(message), *_frames(stack), path_pattern(path), where or ""]
    return hashlib.sha1("\n".join(parts).encode("utf-8", "ignore")).hexdigest()[:16]


def alert_text(source: str, message: str, path: str, where: Optional[str]) -> dict:
    """The admin push for a new error."""
    place = where or path_pattern(path)
    who = "Page crash" if source == "client" else "Server error"
    return {
        "title": f"{who}: {place}"[:80],
        "body": (message or "No message")[:160],
        "url": "/admin/errors",
        "tag": "app-error",
    }
