"""Regression test: the API's collector must poll the six books concurrently."""

import asyncio
from types import SimpleNamespace

from app import api


def test_all_six_books_are_in_flight_together(monkeypatch, tmp_path):
    in_flight, peak = 0, 0

    class SlowClient:
        def __init__(self, name):
            self.name = name

        async def fetch_order_book(self, symbol):
            nonlocal in_flight, peak
            in_flight += 1
            peak = max(peak, in_flight)
            await asyncio.sleep(0.05)
            in_flight -= 1
            raise api.ExchangeError("no data needed for this test")

    monkeypatch.setattr(api, "DEFAULT_DB_PATH", str(tmp_path / "t.db"))
    clients = {name: SlowClient(name) for name in api.EXCHANGES}
    app = SimpleNamespace(state=SimpleNamespace(clients=clients))

    async def run():
        task = asyncio.create_task(api.background_collector(app, interval_seconds=0.01))
        await asyncio.sleep(0.04)
        task.cancel()
        await asyncio.gather(task, return_exceptions=True)

    asyncio.run(run())
    assert peak == 6
