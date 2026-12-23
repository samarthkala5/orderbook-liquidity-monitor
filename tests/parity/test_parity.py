"""The same input through the Python core, the Python API and the Node BFF.

The server tests need the BFF build (`npm run build`). They are skipped without
it, unless REQUIRE_PARITY=1, which CI sets.

ORDERBOOK_SWIFT_CHECK=<path to the orderbook-check binary> adds the Swift client.
"""
import json
import os
import shutil
import socket
import subprocess
import sys
import time
from pathlib import Path

import httpx
import pytest

from app.api import EXCHANGES
from app.collector import SYMBOLS
from app.exchanges.base import parse_book
from app.metrics import compute_snapshot
from app.models import OrderBook
from tests.parity.books import book
from tests.parity.expected import expected
from tests.parity.fixture_server import HISTORY_ROWS

ROOT = Path(__file__).resolve().parents[2]
BFF = ROOT / "services" / "bff" / "dist" / "server.js"
PYTHON_PORT, BFF_PORT = 4220, 4221
PAIRS = [(exchange, symbol) for exchange in EXCHANGES for symbol in SYMBOLS]


def test_core_output_is_unchanged_since_the_baseline():
    """docs/migration/baseline was recorded before any migration change."""
    recorded = json.loads(
        (ROOT / "docs" / "migration" / "baseline" / "core_fixture_metrics.json").read_text()
    )
    for exchange in EXCHANGES:
        data = json.loads((ROOT / "tests" / "fixtures" / f"{exchange}_btc.json").read_text())
        bids, asks = parse_book(data, name=exchange)
        assert compute_snapshot(OrderBook(exchange, "BTC", bids, asks, 0.0)) == recorded[exchange]


def port_is_free(port: int) -> bool:
    with socket.socket() as sock:
        return sock.connect_ex(("127.0.0.1", port)) != 0


def wait_for(url: str, process: subprocess.Popen) -> None:
    deadline = time.monotonic() + 30
    while time.monotonic() < deadline:
        assert process.poll() is None, f"server for {url} exited early"
        try:
            if httpx.get(url, timeout=1).status_code == 200:
                return
        except httpx.TransportError:
            time.sleep(0.1)
    raise AssertionError(f"no answer from {url}")


@pytest.fixture(scope="module")
def servers():
    if shutil.which("node") is None or not BFF.exists():
        if os.getenv("REQUIRE_PARITY"):
            pytest.fail("parity needs node and the BFF build: npm ci && npm run build")
        pytest.skip("BFF not built")
    for port in (PYTHON_PORT, BFF_PORT):
        assert port_is_free(port), f"port {port} is in use"

    env = dict(
        os.environ,
        BFF_PORT=str(BFF_PORT),
        BFF_HOST="127.0.0.1",
        DASHBOARD_UI="chartjs",
        PYTHON_API_URL=f"http://127.0.0.1:{PYTHON_PORT}",
    )
    processes = []
    try:
        processes.append(subprocess.Popen(
            [sys.executable, "-m", "tests.parity.fixture_server", "--port", str(PYTHON_PORT)], cwd=ROOT
        ))
        wait_for(f"http://127.0.0.1:{PYTHON_PORT}/health", processes[0])
        processes.append(subprocess.Popen(["node", str(BFF)], cwd=ROOT, env=env))
        wait_for(f"http://127.0.0.1:{BFF_PORT}/bff/health", processes[1])
        with httpx.Client(base_url=f"http://127.0.0.1:{PYTHON_PORT}") as direct, httpx.Client(
            base_url=f"http://127.0.0.1:{BFF_PORT}"
        ) as proxied:
            yield direct, proxied
    finally:
        for process in reversed(processes):
            process.terminate()
        for process in processes:
            process.wait(timeout=10)


@pytest.mark.parametrize("exchange,symbol", PAIRS)
def test_live_metrics_match_the_core(servers, exchange, symbol):
    core = expected()[symbol][exchange]
    for client in servers:
        single = client.get(f"/metrics/{exchange}/{symbol}").json()
        compared = client.get(f"/compare/{symbol}").json()["exchanges"]
        row = next(item for item in compared if item["exchange"] == exchange)
        for body in (single, row):
            assert {key: body[key] for key in core} == core


@pytest.mark.parametrize("exchange,symbol", PAIRS)
def test_history_matches_the_core_and_passes_through_unchanged(servers, exchange, symbol):
    direct, proxied = servers
    path = f"/history/{exchange}/{symbol}?minutes=60&limit=500"
    first, second = direct.get(path), proxied.get(path)
    assert first.content == second.content

    rows = first.json()
    missed = {12, 13, 14} if exchange == "coinbase" else set()
    steps = [step for step in range(1, HISTORY_ROWS + 1) if step not in missed]  # newest first
    assert len(rows) == len(steps)
    for row, step in zip(rows, steps):
        core = compute_snapshot(book(exchange, symbol, step))
        assert {key: row[key] for key in core} == core


@pytest.mark.parametrize("path", [
    "/health",
    "/symbols",
    "/openapi.json",
    "/",
    "/history/binance/BTC?limit=3",
    "/history/BINANCE/btc?limit=3",
])
def test_same_body_through_the_bff(servers, path):
    direct, proxied = servers
    first, second = direct.get(path), proxied.get(path)
    assert (first.status_code, first.content) == (second.status_code, second.content)


@pytest.mark.parametrize("path,status", [
    ("/metrics/binance/DOGE", 404),
    ("/metrics/kraken/BTC", 404),
    ("/history/binance/DOGE", 404),
    ("/compare/DOGE", 404),
    ("/history/binance/BTC?minutes=0", 422),
    ("/history/binance/BTC?minutes=abc", 422),
    ("/history/binance/BTC?limit=999999", 422),
    ("/nothing-here", 404),
])
def test_same_status_for_bad_requests(servers, path, status):
    for client in servers:
        assert client.get(path).status_code == status


def test_swift_client_decodes_the_same_values(servers):
    binary = os.getenv("ORDERBOOK_SWIFT_CHECK")
    if not binary:
        pytest.skip("set ORDERBOOK_SWIFT_CHECK to run the Swift client")
    output = subprocess.run(
        [binary, f"http://127.0.0.1:{PYTHON_PORT}"], capture_output=True, text=True, check=True, timeout=60
    )
    report = json.loads(output.stdout)
    for symbol, exchanges in expected().items():
        for exchange, core in exchanges.items():
            decoded = report["live"][symbol][exchange]
            # Swift leaves nil fields out of its JSON.
            assert {key: decoded.get(key) for key in core} == core
