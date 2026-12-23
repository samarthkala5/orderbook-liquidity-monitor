# Crypto Order Book Liquidity Monitor

[![CI](https://github.com/samarthkala5/orderbook-liquidity-monitor/actions/workflows/ci.yml/badge.svg)](https://github.com/samarthkala5/orderbook-liquidity-monitor/actions)

**Live demo:** [https://orderbook-liquidity-monitor.onrender.com](https://orderbook-liquidity-monitor.onrender.com) ([API docs](https://orderbook-liquidity-monitor.onrender.com/docs)). It runs the `main` branch on a free host that sleeps when idle, so the first request can take a while and stored history starts again after a sleep.

An asynchronous order book liquidity collector and REST API built with Python, FastAPI and SQLite (WAL). It polls Binance and Coinbase order books for BTC, ETH and SOL, computes spread, depth, imbalance and $10k slippage, and serves the history over HTTP. It is read-only: no orders, no exchange keys.

On top of the Python service there is an optional Node/TypeScript proxy, a React dashboard and read-only iOS and Android clients. The Python service works without any of them.

![React dashboard showing spread, slippage, chart and live book for BTC](docs/screenshots/react-dashboard.png)

*React dashboard, local run on live exchange data, 2026-12-23. The default page is still the Chart.js one.*

---

## Metric Definitions

1. **Spread (bps)**: $\frac{\text{best\_ask} - \text{best\_bid}}{\text{mid\_price}} \times 10,000$
2. **Depth (10 bps)**: Total USD volume aggregated within 0.10% (10 basis points) of mid price for bids and asks.
3. **Imbalance (10 bps)**: $\frac{\text{bid\_depth\_10bps} - \text{ask\_depth\_10bps}}{\text{bid\_depth\_10bps} + \text{ask\_depth\_10bps}}$ (Ranges from -1.0 to +1.0).
4. **Slippage ($10k in bps)**: Price impact in basis points incurred when walking the order book to execute a $10,000 market buy or sell order. Returns `null` if order book depth is insufficient to fill $10k.

> **USDT vs USD Caveat**: Spread, depth, imbalance, and slippage in basis points (bps) are normalized and directly comparable across exchanges. However, nominal asset prices on Binance (USDT pairs) and Coinbase (USD pairs) reflect minor base currency/stablecoin peg discrepancies.

---

## Architecture

```mermaid
flowchart LR
  X[Binance and Coinbase public REST] --> A
  subgraph py[Python: uvicorn app.api:app]
    A[collector task + metrics] --> DB[(SQLite, WAL)]
    API[FastAPI routes + Chart.js page] --> DB
  end
  P[python -m app.collector, optional] -.-> DB
  BFF[Node/TS BFF, optional] --> API
  U[Browser] --> API
  U --> BFF
  BFF -- DASHBOARD_UI=react --> R[React dashboard]
  M[iOS and Android clients] --> API
```

The BFF exposes the same paths as the Python API and only passes GET requests through. All market metrics are computed in Python.

```
app/                     Python service (source of truth)
  api.py                 routes, Chart.js page, background collector
  collector.py           standalone collector
  metrics.py             pure metric functions
  storage.py             SQLite
  exchanges/             Binance and Coinbase clients
  static/dashboard.html  default dashboard
packages/shared-types/   TypeScript types of the API, with a contract test
services/bff/            Node + Express proxy, Dockerfile
frontend-react/          Vite + React dashboard, unit and browser tests
mobile/ios/              Swift package
mobile/android/          Kotlin + Retrofit app
tests/                   pytest, including tests/parity
scripts/                 db_status, live_check, poll_success, linux/run.sh
analysis/                pandas summary
docs/                    research, migration plan and report
Dockerfile, docker-compose.yml, Makefile
```

---

## Key Design Decisions

| Decision | Implementation | Justification |
| :--- | :--- | :--- |
| **Storage Engine** | SQLite in WAL Mode (`PRAGMA journal_mode=WAL`) | Allows concurrent non-blocking reads (API) while continuous writes occur (Collector). |
| **Container Strategy** | Single Image / Dual Services | Shares a single lightweight `python:3.14-slim` base image for both container instances. |
| **Volume Mount** | Named Docker Volume (`orderbook-data`) | Avoids SQLite `-shm` and `-wal` file lock instability on cross-OS host bind mounts. |
| **Layer Caching** | `COPY requirements.txt .` first | Speeds up container build times by isolating dependency installation from code changes. |
| **Security** | `useradd` non-root `appuser` | Restricts container execution privileges to prevent privilege escalation vulnerabilities. |
| **Health Checks** | Standard Library `urllib.request` | Evaluates API availability inside `python:3.14-slim` without requiring `curl` binary dependencies. |

---

## Usage

### Python only

```bash
python3 -m venv .venv && . .venv/bin/activate
pip install -r requirements.txt
DB_PATH=$PWD/orderbook.db uvicorn app.api:app --host 127.0.0.1 --port 8000
```

On Windows (PowerShell): `.\.venv\Scripts\Activate.ps1`, then the same `pip` and `uvicorn` commands. Without `DB_PATH` the database path is `C:\data\orderbook.db`, so set it on Linux and macOS.

Open `http://127.0.0.1:8000`. The API runs its own collector. `python -m app.collector --db orderbook.db --interval 10` collects without the API.

One command that shows real data, with its output on 2026-12-23:

```
$ python -m scripts.live_check
binance   BTC: bid=47273.18 ask=47273.19 levels=500/500 book reaches 17.8/27.8 bps from mid
binance   ETH: bid=1521.31 ask=1521.32 levels=500/500 book reaches 60.2/75.5 bps from mid
binance   SOL: bid=59.14 ask=59.15 levels=500/500 book reaches 844.5/844.5 bps from mid
coinbase  BTC: bid=47205.26 ask=47205.27 levels=12331/25717 book reaches 10000.0/13621450.5 bps from mid
coinbase  ETH: bid=1519.45 ask=1519.52 levels=3539/14665 book reaches 9999.9/3283912.4 bps from mid
coinbase  SOL: bid=59.06 ask=59.07 levels=1742/10612 book reaches 9998.3/3376100.1 bps from mid
```

### With the BFF and the React dashboard (Node 22.12 or newer)

```bash
make setup build
make run                        # API on :8000, BFF on :8080, Chart.js page
DASHBOARD_UI=react make run     # same, React page at http://127.0.0.1:8080
```

For React development: `npm run dev -w @orderbook/frontend-react` (port 5173, proxies to the BFF; set `API_TARGET` to skip it).

### Docker Compose

```bash
docker compose up -d --build                  # API and collector, port 8000
docker compose --profile bff up -d --build    # plus the BFF on 127.0.0.1:8080
docker compose --profile bff down             # data in the volume stays
```

In Compose both the collector service and the API's own collector write to the database.

### Mobile

See [mobile/README.md](mobile/README.md).

### Configuration

| Variable | Used by | Default |
|---|---|---|
| `DB_PATH` | Python | `C:\data\orderbook.db` |
| `BINANCE_BASE_URL` | Python | `https://api.binance.com` |
| `DASHBOARD_UI` | BFF | `chartjs` (`react` for the React page) |
| `PYTHON_API_URL` | BFF | `http://127.0.0.1:8000` |
| `BFF_HOST`, `BFF_PORT` | BFF | `127.0.0.1`, `8080` |
| `UPSTREAM_TIMEOUT_MS` | BFF | `30000` |

---

## Tests

```bash
make check                  # ruff, eslint, type check, build, pytest, Node tests
npx playwright install chromium && make e2e    # React page vs Chart.js page vs Python core
python -m pytest            # Python only; parity server tests skip without the BFF build
```

---

## Results

Measured 2026-12-23.

| Measure | Value | How to reproduce |
|---|---|---|
| Poll success rate on the deployment | 100% (1,074 of 1,074 polls) from 07:58:13 to 08:34:51 UTC, a 37 minute window | `python -m scripts.poll_success https://orderbook-liquidity-monitor.onrender.com` |
| Stored snapshots on the deployment | 0 on waking at 07:57:46, 1,074 at 08:34:57, while requests kept it awake | `GET /health` |
| Median time between polls of one book | 12 s in that window, before the collector was changed to poll all six books concurrently | same script |
| pytest | 122 passed, 1 skipped (123 with the Swift check) | `make test` |
| Node tests | 43 passed | `npm test` |
| Browser parity tests | 4 passed | `make e2e` |
| Time added by the BFF | about 0.5 ms median (1.23 to 1.71 ms on `/health`), loopback, Apple M1, 500 requests | see the [report](docs/migration/REPORT.md) |

These are a short window and one machine. A poll success rate over a long window has not been measured. To measure one, leave the service running and then run `scripts/poll_success.py`.

---

## Limits

- **History is not kept on the free host.** The service sleeps when idle and its disk is discarded. The keepalive workflow is scheduled every 10 minutes, but its recent runs were hours apart.
- **No success counter.** The poll success figure above is reconstructed from cycle timestamps by `scripts/poll_success.py`. The dashboard's poll health panel shows freshness only.
- **Polling, not streaming.** All six books are fetched concurrently every 10 s, start to start.
- **One order size and two exchanges.** Slippage is for $10,000 only.
- **Partial books.** Binance returns 500 levels per side. When the book ends inside 10 bps, depth is a lower bound and flagged. Coinbase returns its full aggregated book (the live check above shows more than 25,000 ask levels for BTC).
- **USDT is not USD.** Compare basis points, not prices.
- **`/compare` needs both exchanges.** If one fails it returns 502. `/metrics` still works per exchange.
- **No retention, no authentication, no rate limit of its own.** Every `/metrics` and `/compare` call reaches the exchanges.
- **The React dashboard, BFF and mobile clients are not deployed.** The mobile clients have not been run on a device or simulator.
- **Exchange terms.** Whether public display of this market data is allowed under the exchanges' current terms has not been confirmed [VERIFY].

---

## License

No license has been chosen. See [LICENSE_DECISION_NEEDED.md](LICENSE_DECISION_NEEDED.md).

## More

- [Migration report](docs/migration/REPORT.md), [plan](docs/migration/ARCHITECTURE.md), [baseline](docs/migration/BASELINE.md)
- [Service landscape](docs/research/SERVICE_LANDSCAPE.md), [feature matrix](docs/research/FEATURE_MATRIX.md), [decisions](docs/research/USE_CASE_DECISIONS.md)
