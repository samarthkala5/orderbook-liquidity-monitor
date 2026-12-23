"""Print what the Python core computes for the fixture books, with no API in between."""
import json

from app.api import EXCHANGES
from app.collector import SYMBOLS
from app.metrics import compute_snapshot
from tests.parity.books import book


def expected() -> dict:
    return {
        symbol: {exchange: compute_snapshot(book(exchange, symbol)) for exchange in EXCHANGES}
        for symbol in SYMBOLS
    }


if __name__ == "__main__":
    print(json.dumps(expected()))
