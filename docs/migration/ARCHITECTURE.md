# Integration plan

## Current

```mermaid
flowchart LR
  U[Browser] --> A[FastAPI: API + Chart.js page + collector]
  A --> DB[(SQLite)]
  A --> X[Binance and Coinbase public REST]
```

## Target

```mermaid
flowchart LR
  U[Browser] --> BFF[Node/TS BFF :8080]
  U -. unchanged .-> A
  M[iOS and Android read-only clients] --> A
  BFF -- "DASHBOARD_UI=chartjs (default)" --> A[FastAPI, unchanged behavior]
  BFF -- "DASHBOARD_UI=react" --> R[React build, static files]
  A --> DB[(SQLite)]
  A --> X[Binance and Coinbase public REST]
  T[packages/shared-types] -. types .-> BFF
  T -. types .-> R
```

The BFF is optional. The Python service keeps working on its own, and it is what `main` deploys.

## BFF contract

The BFF exposes the same paths as the Python API, so the shared types are the Python models, the old page works through it unchanged, and any client can switch between the two by changing a base URL.

| Path | Behavior |
|---|---|
| `/health`, `/symbols`, `/metrics/:exchange/:symbol`, `/history/:exchange/:symbol`, `/compare/:symbol`, `/openapi.json`, `/docs` | GET proxy to Python |
| `/bff/health` | BFF status and whether Python answers |
| `/` | old page proxied from Python (default) or the React build |

Rules: binds 127.0.0.1 by default. Only GET and HEAD. No request bodies. Path segments must be short alphanumerics. Only `minutes` and `limit` query keys are forwarded, and only as digits. Range and symbol checks stay in Python. Upstream 5xx other than 502 is replaced by a generic message. Upstream timeouts give 504, connection failures 502.

## Flags

| Variable | Read by | Default | Meaning |
|---|---|---|---|
| `DASHBOARD_UI` | BFF | `chartjs` | `react` serves the React build at `/` |
| `PYTHON_API_URL` | BFF | `http://127.0.0.1:8000` | upstream |
| `BFF_HOST`, `BFF_PORT` | BFF | `127.0.0.1`, `8080` | listen address |
| `UPSTREAM_TIMEOUT_MS` | BFF | `30000` | upstream timeout |

## Valid and rejected use cases

Valid: typed React dashboard with snapshot table and poll health, thin BFF, shared types, iOS and Android read-only viewers, Linux container and CI.

Rejected: Electron, heatmap, trading, exchange keys, prediction, accounts. See `../research/USE_CASE_DECISIONS.md`.

## Phases and rollback

| Phase | Adds | Rollback |
|---|---|---|
| 2 | shared types, BFF | do not start the BFF |
| 3 | React dashboard | `DASHBOARD_UI=chartjs` |
| 5 | mobile clients | none needed, they are separate programs |
| 6 | Makefile, run script, BFF image, CI jobs | revert the commit |

No phase changes the database schema or the Python routes.

## Parity tests

1. Same order books through `compute_snapshot` directly, through the Python API, and through the BFF: metric values must be identical.
2. Same stored rows through `/history` from Python and from the BFF: identical JSON.
3. Same error inputs: same status codes.
4. Same server behind both pages: the KPI cards in React must show the same text as the Chart.js page.

If any of these fail, `DASHBOARD_UI` stays `chartjs`.

## Metrics to verify after each step

| Step | Check |
|---|---|
| Every step | `pytest` count does not fall below 89 |
| BFF | vitest passes, parity 1 to 3 |
| React | component tests, `npm run build`, parity 4 |
| CI | `ruff check`, `pytest`, `tsc --noEmit`, `npm test`, `npm run build`, two `docker build`s |
