"""Estimate the poll success rate of a running API from its stored history.

    python -m scripts.poll_success https://orderbook-liquidity-monitor.onrender.com

Read-only: six GET /history requests.

The collector polls all six books in one cycle, stamps them with the same time,
and stores a row only when a fetch works. A cycle with fewer than six rows had
failed polls. Limits of this method:
  * A cycle where all six fail leaves no row. The largest gap is printed so that
    this can be noticed.
  * The oldest and newest cycles are left out, because six separate requests can
    cut them in half.
  * It only sees the rows the server still has (at most 24 h, and nothing from
    before the last restart on a host without a disk).
"""
import statistics
import sys
from collections import Counter
from datetime import datetime

import httpx

from app.api import EXCHANGES
from app.collector import SYMBOLS

ORDER = [(exchange, symbol) for symbol in SYMBOLS for exchange in EXCHANGES]


def summarize(rows: list[dict]) -> dict:
    """`rows` are /history rows of all six series, in any order."""
    cycles = Counter(datetime.fromisoformat(row["ts_utc"]) for row in rows)
    times = sorted(cycles)[1:-1]
    if not times:
        return {"stored": 0, "missed": 0, "success_rate": None}
    stored = sum(cycles[t] for t in times)
    missed = len(times) * len(ORDER) - stored
    gaps = [(b - a).total_seconds() for a, b in zip(times, times[1:])]
    return {
        "stored": stored,
        "missed": missed,
        "success_rate": stored / (stored + missed),
        "first": times[0].isoformat(),
        "last": times[-1].isoformat(),
        "median_cycle_seconds": statistics.median(gaps) if gaps else None,
        "largest_gap_seconds": max(gaps, default=0.0),
    }


def main(base_url: str) -> None:
    rows: list[dict] = []
    with httpx.Client(base_url=base_url, timeout=90) as client:
        for exchange, symbol in ORDER:
            response = client.get(f"/history/{exchange}/{symbol}", params={"minutes": 1440, "limit": 5000})
            response.raise_for_status()
            rows += response.json()
    for name, value in summarize(rows).items():
        print(f"{name}: {value:.4%}" if name == "success_rate" and value is not None else f"{name}: {value}")


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8000")
