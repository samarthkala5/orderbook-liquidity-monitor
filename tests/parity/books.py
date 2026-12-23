"""Fixed order books for the parity tests. Deterministic: no network, no randomness."""
from app.models import OrderBook

MIDS = {"BTC": 50_000.0, "ETH": 3_000.0, "SOL": 150.0}


def book(exchange: str, symbol: str, step: int = 0) -> OrderBook:
    """A ladder around a fixed mid. `step` varies it a little, for stored history."""
    mid = MIDS[symbol]
    half = mid * (0.00001 if exchange == "binance" else 0.00004) * (1 + (step % 5) / 10)
    tick = mid * 0.00002
    levels = 200 if exchange == "binance" else 80
    size = 2_000 / mid
    if exchange == "coinbase" and symbol == "SOL":
        levels, size = 5, 1 / mid  # too thin to fill $10k: slippage is null
    bids = [(mid - half - i * tick, size * (1 + (i + step) % 7 / 10)) for i in range(levels)]
    asks = [(mid + half + i * tick, size * (1 + (i + 2 * step) % 5 / 10)) for i in range(levels)]
    return OrderBook(exchange, symbol, bids, asks, 0.0)
