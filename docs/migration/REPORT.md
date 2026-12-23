# Migration report

Date: 2026-12-23. Branch: `chore/react-ts-node-migration`, from `main` at `6473d0f`. `main` and the Render deployment were not changed.

## What was added

| Part | Where | State |
|---|---|---|
| Shared types with a contract test against the FastAPI schema | `packages/shared-types` | tested |
| Node BFF, GET-only proxy with the same paths | `services/bff` | tested |
| React dashboard, off by default (`DASHBOARD_UI=react`) | `frontend-react` | tested, not deployed |
| Parity suite | `tests/parity`, `frontend-react/e2e` | passes |
| Swift package | `mobile/ios` | compiles for macOS and the iOS simulator, not run on a device or simulator |
| Kotlin app | `mobile/android` | debug build and 1 unit test pass in an optional CI job, not run on a device or emulator |
| Makefile, run script, BFF image, Compose profile, CI jobs | root, `scripts/linux`, `.github/workflows` | CI passes |

Changes to existing Python code: unused and duplicate imports removed, and the collector's docstring made a raw string. No change to metrics, polling, storage or routes.

## What differs between the two dashboards

| | Chart.js page (default) | React page |
|---|---|---|
| Four KPI cards | yes | same values |
| Spread chart | Coinbase values placed by row number | both series placed by time |
| Series colors | `#f0b90b`, `#0052ff` | `#c98500`, `#3987e5`, checked for contrast on the dark card |
| Late answer after switching symbol | can overwrite the new symbol | dropped |
| Snapshot table, live book, poll health, definitions | no | yes |

## Parity results

| Check | Result |
|---|---|
| Core output for the two fixtures equals the output recorded before the migration | pass |
| `/metrics` and `/compare` values from Python and from the BFF equal `compute_snapshot`, 6 pairs | pass |
| `/history` bytes identical through the BFF, values equal the core, 6 pairs | pass |
| Same status codes for 8 bad requests | pass |
| KPI card text: React equals Chart.js page equals core, BTC, ETH, SOL | pass |
| Swift client decodes the same 72 values as the core (local run only) | pass |

## Test counts

| Suite | Before | After | Command |
|---|---|---|---|
| pytest | 89 passed | 122 passed, 1 skipped; 123 passed with the Swift check | `REQUIRE_PARITY=1 pytest` |
| Vitest: shared types, BFF, React | none | 1, 32, 10 passed | `npm test` |
| Playwright | none | 4 passed | `npm run e2e` |
| ruff | 38 findings with ruff's defaults, 8 with `E4,E7,E9,F` | 0 with the rules now set in `ruff.toml` (`E4,E7,E9,F,W605`) | `ruff check .` |
| eslint, `tsc --noEmit` | none | no findings | `npm run lint`, `npm run typecheck` |
| `docker build` | Python image in CI | Python and BFF images plus a Compose smoke test in CI | CI |

The 34 new pytest tests are 1 contract test, 27 parity tests, 1 Swift check (skipped unless its binary is given) and 5 tests of the poll success script.

## Metrics

Measured 2026-12-23.

**Deployment** (read-only GET requests, running `main`):

- `/health` reported 0 snapshots on the first request at 07:57:46 UTC (the service had been asleep and took 17.6 s to answer).
- From 07:58:13 to 08:34:51 UTC, `scripts/poll_success.py` counted 1,074 stored rows and 0 missed polls: 100%. The median cycle and the largest gap were both 12 s.
- `/health` reported 1,074 snapshots at 08:34:57. One request every 30 s kept the service awake during the window. Without traffic it would have slept and lost these rows.

So "1,000+ snapshots" is true after about half an hour of uptime and is not a lasting state. 37 minutes without a failure neither confirms nor disproves 99.8%, which would predict about two failures in this many polls.

**Local, BFF overhead** (fixture server, loopback, Apple M1, 500 requests after 20 warm-up requests, one client):

| Path | Python median / p95 | Through the BFF median / p95 |
|---|---|---|
| `/health` | 1.23 / 1.53 ms | 1.71 / 2.46 ms |
| `/history/binance/BTC?limit=500` (30 rows) | 1.39 / 1.70 ms | 1.91 / 2.46 ms |

**Build size:** the React build is 396 kB of JavaScript (130 kB gzip). The old page is one HTML file that loads Chart.js from a CDN.

**CI:** [required jobs](https://github.com/samarthkala5/orderbook-liquidity-monitor/actions/runs/51284580149) and [mobile jobs](https://github.com/samarthkala5/orderbook-liquidity-monitor/actions/runs/51284580217) passed on the commit `0c13948`.

## Screenshot

`docs/screenshots/react-dashboard.png` is the React page on a local run with live exchange data. The browser test can redraw it from fixture data (`SCREENSHOT=1`), which replaces the file.

## Not verified

- The iOS package was built for the simulator by CI (`xcodebuild`, scheme `OrderbookUI`) and for macOS locally and in CI. The app entry point was compiled for macOS only.
- Neither mobile app has been run on a phone, simulator or emulator.
- Exchange terms for public display of the data [VERIFY].
- The 99.8% poll success rate in the PRD: the original log does not exist in the repo.

## Rollback

Every part is separate. Do not start the BFF, or set `DASHBOARD_UI=chartjs`, and the service behaves as before. The Python image contains no Node code. Reverting the merge removes everything.

## Open items for the owner

1. Choose a license.
2. Decide on persistent storage for the deployment (paid disk or external database).
3. Correct the PRD: it lists fee-adjusted arbitrage as shipped and mentions tooltips. Neither exists.
4. Check the exchange market data terms.
5. Decide whether Compose should run one collector instead of two.
6. Decide whether to add a poll success counter to `/health`.
