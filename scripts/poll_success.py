"""Estimate the poll success rate of a running API from its stored history.

    python -m scripts.poll_success https://orderbook-liquidity-monitor.onrender.com

Read-only: six GET /history requests.

The API's background collector fetches the six books one after another in a fixed
order and stores a row only when a fetch works. Rows get increasing ids, so a
step that is skipped in that order is a failed poll. Limits of this method:
  * It works for the collector inside the API, not for `python -m app.collector`,
    which fetches all six at once.
  * Six or more failures in a row are counted as six fewer. The largest gap is
    printed so that this can be noticed.
  * It only sees the rows the server still has (at most 24 h, and nothing from
    before the last restart on a host without a disk).
"""
import statistics
import sys
from datetime import datetime

import httpx

from app.api import EXCHANGES
from app.collector import SYMBOLS

ORDER = [(exchange, symbol) for symbol in SYMBOLS for exchange in EXCHANGES]


def summarize(rows: list[dict]) -> dict:
    """`rows` are /history rows of all six series, in any order."""
    if not rows:
        return {"stored": 0, "missed": 0, "success_rate": None}
    rows = sorted(rows, key=lambda row: row["id"])
    position = [ORDER.index((row["exchange"], row["symbol"])) for row in rows]
    missed = sum((after - before - 1) % len(ORDER) for before, after in zip(position, position[1:]))
    times = [datetime.fromisoformat(row["ts_utc"]) for row in rows]
    first_series = [t for t, row in zip(times, rows) if (row["exchange"], row["symbol"]) == ORDER[0]]
    periods = [(b - a).total_seconds() for a, b in zip(first_series, first_series[1:])]
    return {
        "stored": len(rows),
        "missed": missed,
        "success_rate": len(rows) / (len(rows) + missed),
        "first": rows[0]["ts_utc"],
        "last": rows[-1]["ts_utc"],
        "median_cycle_seconds": statistics.median(periods) if periods else None,
        "largest_gap_seconds": max(
            ((b - a).total_seconds() for a, b in zip(times, times[1:])), default=0.0
        ),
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
