# Use-case decisions

Accessed 2026-12-23.

Scorecard columns: **P** fits repo purpose, **N** solves a real user need, **T** testable, **M** measurable, **L** respects licenses and terms, **D** does not duplicate the Python core, **K** maintainable, **U** improves UX or metrics.

| Candidate | P | N | T | M | L | D | K | U | Decision |
|---|---|---|---|---|---|---|---|---|---|
| React dashboard | yes | partly | yes | yes | yes | yes | yes | yes | VALID |
| TypeScript shared types | yes | no | yes | yes | yes | yes | yes | no | VALID |
| Node BFF | partly | no | yes | yes | yes | yes | yes | no | VALID (weak) |
| Electron | no | no | yes | no | yes | yes | no | no | REJECT |
| Swift client | partly | no | partly | no | yes | yes | partly | no | VALID (weak) |
| Kotlin client | partly | no | partly | no | yes | yes | partly | no | VALID (weak) |
| Linux target | yes | yes | yes | yes | yes | yes | yes | yes | VALID |
| Poll health view | yes | yes | yes | yes | yes | yes | yes | yes | VALID |
| Persistent storage on the host | yes | yes | yes | yes | yes | yes | yes | yes | DEFER |
| Poll success counter | yes | yes | yes | yes | yes | yes | yes | yes | DEFER |
| WebSocket feeds | yes | partly | partly | yes | yes | yes | no | yes | DEFER |
| More exchanges | yes | partly | yes | yes | unknown | yes | yes | yes | DEFER |
| CSV export | yes | partly | yes | yes | unknown | yes | yes | yes | DEFER |
| Alerts | partly | partly | yes | partly | yes | yes | partly | yes | DEFER |
| Heatmap | no | no | partly | no | yes | yes | no | no | REJECT |
| Trading or exchange keys | no | no | partly | no | no | yes | no | no | REJECT |
| Price prediction | no | no | no | no | yes | yes | no | no | REJECT |

## Rationale

**React dashboard (VALID).** The current page is one 158-line HTML file that works. React does not make it faster or more accurate. What it adds here is typed data, component tests, a snapshot table, a poll health panel and a chart aligned by time (the old chart aligns by array index). Those could also be added to the old page. The benefit is real but modest.

**TypeScript shared types (VALID).** One description of the API used by the BFF and the React app, with a test that fails when the Python models change. Users see nothing from it.

**Node BFF (VALID, weak value).** The Python API already returns JSON and already serves a page from the same origin. A proxy adds a second process, a second language and another hop. What it does add: one place that refuses malformed input and non-GET methods, hides upstream error detail, and serves the React build without adding Node to the Python image. It is built because the specification asks for it, and it is kept to a proxy with no logic. Removing it later costs nothing: it exposes the same paths as the Python API.

**Electron (REJECT).** The product is a web API with a web page. A desktop shell would wrap a URL. No local files, tray or OS access is needed.

**Swift and Kotlin clients (VALID, weak value).** A phone browser can already open the dashboard. A native read-only client demonstrates that the API is usable from mobile, nothing more. They are built because the specification asks. They call existing endpoints only, store nothing and have no background work. The Android app cannot be compiled on the development machine.

**Linux target (VALID).** Deployment is already Linux containers. A Makefile, a run script and a CI job with a container build remove the Windows-only instructions from the path to running it.

**Poll health view (VALID).** A monitoring tool that hides its own gaps is misleading. Age of the newest row, rows in the window and the largest gap come from `/history` and `/health`. It shows freshness, not a success rate.

**Persistent storage (DEFER).** The biggest real problem: history is lost whenever the free service sleeps. The fix is a paid disk or an external database. Both are the owner's decision.

**Poll success counter (DEFER).** A success rate cannot be read from the API today. A counter in the collector plus a field in `/health` would do it, but it changes the core and the deployed API, which this migration keeps as they are.

**WebSocket feeds, more exchanges, CSV export, alerts (DEFER).** Useful, unrelated to the migration. Export and more exchanges also need a terms check.

**Heatmap (REJECT).** Needs stored price levels. The schema stores derived metrics on purpose.

**Trading, keys, prediction (REJECT).** Outside the project's read-only scope and the PRD non-goals.
