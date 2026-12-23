# Feature matrix

Accessed 2026-12-23. "Seen in" refers to the products in `SERVICE_LANDSCAPE.md`. Complexity: S (under a day), M (days), L (weeks).

| Feature | Seen in products | User value | Complexity | Fit with repo | Testable | Privacy / ToS risk | Decision |
|---|---|---|---|---|---|---|---|
| Spread, depth, slippage, imbalance | Kaiko, CoinMarketCap, Hyblock | High | Done | Core | Yes, hand-computed | Low | Keep |
| Explainability (metric definitions, lower-bound flag shown in UI) | Vendor docs | High | S | Good | Yes | None | VALID (React dashboard) |
| Snapshot history and chart | Most | High | Done | Core | Yes | Low | Keep |
| Snapshot table | Vendors | Medium | S | Good | Yes | None | VALID |
| Poll health view (age, row count, largest gap) | Coin Metrics (gap detection) | High | S | Good, uses existing endpoints | Yes | None | VALID |
| Poll success counter in the collector | unverified | High | S | Good, but changes the core | Yes | None | DEFER (owner decision) |
| Offline / sample mode | Tardis replay | Medium | S | Good for tests | Yes | None | VALID (test server only) |
| Export (CSV) | Tardis, vendors | Medium | S | Good | Yes | Redistribution terms | DEFER |
| Alerts | Hyblock, CoinGlass | Medium | M | Needs an always-on host | Yes | Notification data | DEFER |
| Health check | Common | High | Done (`/health`) | Core | Yes | None | Keep, add `/bff/health` |
| Persistent history | All paid tools | High | S, but costs money | Good | Yes | None | DEFER (owner decision: disk or Postgres) |
| Data retention / pruning | Vendors | Medium | S | Good | Yes | None | DEFER |
| More exchanges | All | Medium | M | Good | Yes, fixtures | Terms per exchange | DEFER |
| More order sizes | CoinMarketCap | Medium | S, schema change | Good | Yes | None | DEFER |
| WebSocket feeds | Terminals, vendors | Medium | L | Different design | Partly | None | DEFER |
| Fee-adjusted cost | PRD (says shipped, it is not) | Medium | S | Good, belongs in Python | Yes | Fee data goes stale | DEFER |
| CLI | Vendors | Low | Done (collector, scripts) | Core | Yes | None | Keep |
| REST API | Vendors | High | Done | Core | Yes | Redistribution terms | Keep |
| Web dashboard in React + TypeScript | n/a | Medium | M | Spec item | Yes | None | VALID, weak value |
| Node BFF | n/a | Low | S | Spec item | Yes | Low | VALID, weak value |
| Mobile read-only (iOS, Android) | Terminals have mobile apps (unverified) | Low | M | Spec item | Partly | None | VALID, weak value |
| Desktop app (Electron) | Bookmap, Exocharts are desktop | Low here | M | Poor | Yes | Low | REJECT |
| Heatmap | Bookmap, TensorCharts, CoinGlass | Medium | L | Poor: we do not store levels | Partly | None | REJECT |
| Trading, order placement, exchange keys | Hyblock, Hummingbot | n/a | n/a | Against project scope | n/a | High | REJECT |
| Price prediction or signals | CryptoMeter, Material Indicators | n/a | L | Against PRD non-goals | Poorly | High | REJECT |
| Accounts / authentication | Paid tools | Low | M | Poor: public read-only data | Yes | Adds personal data | REJECT |
| Docs, tests, CI | Common | High | S | Core | Yes | None | VALID |
