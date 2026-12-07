"""
The Bengali voice (2026-12-07, docs/voice-bn.md): business-desk Bengali,
written for Bengali readers rather than translated from the English.

* Every backend module: one spelling per word (সঙ্গে, বেশিরভাগ) and Bengali
  brand names (বিকাশ, নগদ) inside Bengali text.
* Every module (the whole site was rewritten the same day): the retired
  home-made phrases don't come back (frontend twin: the Bengali voice rule in
  frontend/scripts/design-lint.mjs).
"""
from __future__ import annotations

import ast
import pathlib
import re

import pytest

SERVICES = pathlib.Path(__file__).resolve().parents[1] / "services"
MODULES = sorted(SERVICES.glob("*.py"))

_BN = re.compile(r"[অ-হ]")
_SPELLING = re.compile(r"সাথে|বেশির ভাগ|\bbKash\b|\bNagad\b")
_RETIRED = re.compile(
    r"আমাদের যাচাইয়ে|জমানো টাকা|আসল টাকা|আসল নগদ|কাগুজে|নিজের টাকার ভরসা|বছরের মুনাফার সমান"
    r"|অনুসরণ করা শেয়ার|ফলো করা|ভিজিট|চাপ দিন|খেয়ে ফেল|কী কিনব(?![া-ৌ])|কী করব(?![া-ৌ])|দেখব\?|কিনতাম|রাখতাম|যাচাই ঠিক"
)


def _bengali_strings(path: pathlib.Path):
    """Every string constant (f-string parts included) with a Bengali letter."""
    tree = ast.parse(path.read_text(encoding="utf-8"))
    for node in ast.walk(tree):
        if isinstance(node, ast.Constant) and isinstance(node.value, str) and _BN.search(node.value):
            yield node.lineno, node.value


@pytest.mark.parametrize("path", MODULES, ids=lambda p: p.name)
def test_one_spelling_per_word(path):
    bad = [(n, _SPELLING.search(s).group(0)) for n, s in _bengali_strings(path) if _SPELLING.search(s)]
    assert not bad, f"{path.name}: {bad[:5]}"


@pytest.mark.parametrize("path", MODULES, ids=lambda p: p.name)
def test_no_retired_phrases(path):
    bad = [(n, _RETIRED.search(s).group(0)) for n, s in _bengali_strings(path) if _RETIRED.search(s)]
    assert not bad, f"{path.name}: {bad[:5]}"
