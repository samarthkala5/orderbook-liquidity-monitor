"""The real FastAPI app with fixed books and a throwaway database. No network.

    python -m tests.parity.fixture_server --port 4210

The lifespan is off, so the background collector and the real exchange clients
never start.
"""
import argparse
import tempfile
from datetime import datetime, timedelta, timezone
from pathlib import Path

import uvicorn

from app.api import EXCHANGES, app, get_clients, get_db_path
from app.collector import SYMBOLS
from app.metrics import compute_snapshot
from app.storage import connect, insert_snapshot
from tests.parity.books import book

HISTORY_ROWS = 30


class FixtureClient:
    def __init__(self, name: str):
        self.name = name

    async def fetch_order_book(self, symbol: str):
        return book(self.name, symbol)


def seed(db_path: str, now: datetime) -> None:
    """Thirty rows per series, 10 s apart. Coinbase misses three polls."""
    conn = connect(db_path)
    for step in range(HISTORY_ROWS, 0, -1):
        ts = (now - timedelta(seconds=10 * step)).isoformat(timespec="seconds")
        for symbol in SYMBOLS:
            for exchange in EXCHANGES:
                if exchange == "coinbase" and step in (12, 13, 14):
                    continue
                metrics = compute_snapshot(book(exchange, symbol, step))
                insert_snapshot(conn, ts, exchange, symbol, metrics)
    conn.close()


def configure(db_path: str) -> None:
    seed(db_path, datetime.now(timezone.utc))
    clients = {name: FixtureClient(name) for name in EXCHANGES}
    app.dependency_overrides[get_db_path] = lambda: db_path
    app.dependency_overrides[get_clients] = lambda: clients


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--port", type=int, default=4210)
    args = parser.parse_args()
    with tempfile.TemporaryDirectory() as folder:
        configure(str(Path(folder) / "parity.db"))
        uvicorn.run(app, host="127.0.0.1", port=args.port, lifespan="off", log_level="warning")


if __name__ == "__main__":
    main()
