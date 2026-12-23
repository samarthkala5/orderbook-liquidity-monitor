# Baseline (before the migration)

Recorded 2026-12-23 on branch `chore/react-ts-node-migration`, which started at commit `6473d0f` on `main`.

## Architecture

```mermaid
flowchart LR
  B[Binance REST] --> C
  CB[Coinbase REST] --> C
  subgraph api process: uvicorn app.api:app
    C[background_collector task] --> DB[(SQLite, WAL)]
    API[FastAPI routes] --> DB
    API --> B
    API --> CB
    D[app/static/dashboard.html + Chart.js] --> API
  end
  P[python -m app.collector] -.-> DB
  U[Browser] --> D
```

`python -m app.collector` is a second, standalone writer. `docker-compose.yml` starts both it and the API, so in Compose two collectors write to the same database. On Render only the API process is known to run (inferred from the single web URL; the Render settings are not in the repo).

## File tree

```
app/
  api.py               FastAPI app, 5 documented routes, dashboard at /, background collector
  collector.py         standalone polling loop
  metrics.py           pure metric functions
  models.py            OrderBook dataclass
  storage.py           SQLite schema and queries
  exchanges/           base retry client, binance, coinbase
  static/dashboard.html
tests/                 7 test files and 2 JSON fixtures
scripts/               db_status, live_check, depth_limit_check
analysis/              pandas summary script
.github/workflows/     ci.yml, keepalive.yml
Dockerfile, docker-compose.yml, pytest.ini, requirements.txt
README.md, product_requirements_document.md, AI_LOG.md
```

There was no `docs/` directory, no Node code, no mobile code and no LICENSE.

## Routes

| Route | Purpose |
|---|---|
| `GET /` | Chart.js dashboard (not in the OpenAPI schema) |
| `GET /health` | `status` and total snapshot count |
| `GET /symbols` | exchanges and symbols |
| `GET /metrics/{exchange}/{symbol}` | live metrics, calls the exchange |
| `GET /history/{exchange}/{symbol}?minutes=1..1440&limit=1..5000` | stored rows, newest first |
| `GET /compare/{symbol}` | live metrics from both exchanges |

## Commands

| Command | Purpose |
|---|---|
| `pip install -r requirements.txt` | install |
| `pytest` | tests |
| `uvicorn app.api:app --host 127.0.0.1 --port 8001` | API and dashboard |
| `python -m app.collector --db orderbook.db --interval 10` | standalone collector |
| `docker compose up -d --build` | both services |

## Test, lint and build results

| Check | Result | Log |
|---|---|---|
| `pytest -v` (Python 3.13.11) | 89 passed | `baseline/pytest.txt` |
| `ruff check .` (ruff 0.17.8, its default rules, no config in the repo) | 38 findings | `baseline/ruff.txt` |
| `ruff check . --select E4,E7,E9,F` | 8 findings | `baseline/ruff.txt` |
| TypeScript build, npm tests | none existed | |
| `docker build` | not run locally. Last CI run on `main` (2026-10-25, run 40151015346) succeeded, and CI includes `docker build` | |

Metric output for the two test fixtures, produced by the Python core directly, is saved in `baseline/core_fixture_metrics.json` for later comparison.

## Metrics and claims

| Claim | Where it appears | Status at baseline |
|---|---|---|
| 85+ pytest tests | project summary | Measured: 89 |
| Poll success rate 99.8% | PRD section 4 | Not reproducible from the repo. No log, database or counter is committed. See `METRICS.md` for a later measurement. |
| 1,000+ snapshots | PRD section 4 | Not reproducible from the repo. The deployment reported 0 snapshots on first request at 2026-12-23T07:57:46Z. |
| Polls every 10 s | PRD | The API's collector sleeps 10 s and then fetches 6 books one after another, so the real period is longer than 10 s. The standalone collector polls concurrently, start to start. |

## Risks and defects found (not changed by this inventory)

1. Deployment storage is not persistent. The snapshot count restarts from 0 after the service sleeps or redeploys.
2. `keepalive.yml` asks for a ping every 10 minutes. The last 30 scheduled runs were hours apart (`gh run list`, 2026-12-23), so it does not keep the service awake.
3. Docker Compose runs two collectors against one database.
4. The dashboard pairs Coinbase history values with Binance time labels by array index. A missed poll on one side shifts the lines.
5. The PRD says a fee-adjusted arbitrage calculation shipped. There is no fee or arbitrage code in the repo.
6. The PRD mentions tooltips about basis points. The dashboard has none.
7. `BINANCE_BASE_URL` falls back to `https://api.binance.com`. The `data-api.binance.vision` default assigned to `BASE_URL` in `binance.py` is never used.
8. The default database path is a Windows path (`C:\data\orderbook.db`). On Linux it becomes an odd file name in the working directory.
9. Chart.js is loaded from a CDN without a pinned version.
10. `/compare` returns 502 if either exchange fails.
11. CI triggers only on `main` and `master`.
12. The end of `README.md` contains pasted Hugging Face Spaces front matter.
