"""Where the near-the-high dampener turns a Buy off (the portfolio builder's
"wait for a better price" line reads it)."""
from __future__ import annotations

from typing import Optional


def stop_line(hi: Optional[float], lo: Optional[float], pct: float) -> Optional[float]:
    """The price past which the near-the-high dampener turns a Buy off."""
    try:
        hi, lo = float(hi), float(lo)
    except (TypeError, ValueError):
        return None
    if not (hi > lo > 0):
        return None
    v = lo + (hi - lo) * pct / 100.0
    return round(v, 1) if v < 100 else round(v)
