from datetime import datetime, timedelta, timezone

from scripts.poll_success import ORDER, summarize

START = datetime(2026, 1, 1, tzinfo=timezone.utc)


def rows(cycles: int, failed: set[tuple[int, int]] = frozenset()) -> list[dict]:
    """Rows as the collector writes them: one timestamp per cycle."""
    out = []
    for cycle in range(cycles):
        ts = (START + timedelta(seconds=10 * cycle)).isoformat()
        for position, (exchange, symbol) in enumerate(ORDER):
            if (cycle, position) not in failed:
                out.append({"exchange": exchange, "symbol": symbol, "ts_utc": ts})
    return out


def test_no_failures_and_the_two_edge_cycles_are_left_out():
    result = summarize(rows(7))
    assert (result["stored"], result["missed"], result["success_rate"]) == (30, 0, 1.0)
    assert result["median_cycle_seconds"] == 10


def test_counts_missing_rows_inside_a_cycle():
    result = summarize(rows(7, failed={(1, 5), (2, 0), (3, 3)}))
    assert (result["stored"], result["missed"]) == (27, 3)
    assert result["success_rate"] == 27 / 30


def test_a_cycle_with_no_rows_shows_as_a_gap():
    result = summarize(rows(7, failed={(3, p) for p in range(6)}))
    assert result["missed"] == 0
    assert result["largest_gap_seconds"] == 20


def test_row_order_of_the_input_does_not_matter():
    assert summarize(list(reversed(rows(5, failed={(2, 2)}))))["missed"] == 1


def test_empty_history():
    assert summarize([]) == {"stored": 0, "missed": 0, "success_rate": None}
