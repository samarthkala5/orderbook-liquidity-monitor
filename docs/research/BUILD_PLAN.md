# Build plan

## Build

| Item | Lives in | Flag | Tests | Measure | Rollback |
|---|---|---|---|---|---|
| Shared types | `packages/shared-types` | none | field contract against the Python OpenAPI schema, both sides | contract test passes | delete the folder |
| BFF proxy | `services/bff` | runs only if started | vitest + supertest | tests pass, same JSON as Python | stop the process; clients use Python directly |
| React dashboard | `frontend-react` | `DASHBOARD_UI=react` on the BFF, default `chartjs` | Testing Library, Playwright | same numbers as Python and as the old page | unset the flag |
| Parity suite | `tests/parity` | none | core vs API vs BFF | 0 differences | n/a |
| Swift client | `mobile/ios` | none | `swift build`, a check program | compiles | delete the folder |
| Kotlin client | `mobile/android` | none | optional CI job only | states compile status | delete the folder |
| Linux and CI | `Makefile`, `scripts/linux`, `services/bff/Dockerfile`, workflows | Compose profile `bff` | CI | CI green | revert the commit |

## Reject

Electron, heatmap, trading or exchange keys, price prediction, accounts. Reasons in `USE_CASE_DECISIONS.md`.

## Defer

Persistent storage, poll success counter, WebSocket feeds, more exchanges, more order sizes, CSV export, alerts, retention, fee-adjusted cost.

## Rules

- No change to metric, polling or storage behavior.
- The five documented routes stay as they are.
- `main` deploys. Nothing on this branch is deployed until the owner merges it.
- The Chart.js page stays and stays the default.
