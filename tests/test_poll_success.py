from datetime import datetime, timedelta, timezone

from scripts.poll_success import ORDER, summarize

START = datetime(2026, 1, 1, tzinfo=timezone.utc)


def rows(cycles: int, failed: set[tuple[int, int]] = frozenset()) -> list[dict]:
    """Rows as the API collector writes them. `failed` holds (cycle, position) pairs."""
    out = []
    for cycle in range(cycles):
        for position, (exchange, symbol) in enumerate(ORDER):
            if (cycle, position) in failed:
                continue
            ts = START + timedelta(seconds=12 * cycle + position)
            out.append({"id": len(out) + 1, "exchange": exchange, "symbol": symbol,
                        "ts_utc": ts.isoformat()})
    return out


def test_order_matches_the_api_collector_loop():
    assert ORDER[:3] == [("binance", "BTC"), ("coinbase", "BTC"), ("binance", "ETH")]


def test_no_failures():
    result = summarize(rows(5))
    assert (result["stored"], result["missed"], result["success_rate"]) == (30, 0, 1.0)
    assert result["median_cycle_seconds"] == 12


def test_counts_skipped_steps_across_a_cycle_boundary():
    result = summarize(rows(5, failed={(1, 5), (2, 0), (3, 3)}))
    assert (result["stored"], result["missed"]) == (27, 3)
    assert result["success_rate"] == 27 / 30


def test_row_order_of_the_input_does_not_matter():
    assert summarize(list(reversed(rows(3, failed={(1, 2)}))))["missed"] == 1


def test_empty_history():
    assert summarize([]) == {"stored": 0, "missed": 0, "success_rate": None}
