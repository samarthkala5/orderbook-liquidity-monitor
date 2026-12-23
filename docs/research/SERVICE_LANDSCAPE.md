# Service landscape

Accessed 2026-12-23. Each row says how it was checked:

- **page**: the URL was opened.
- **search**: seen in a web search result, page not opened.
- **gh**: repository metadata read through the GitHub API.
- **unverified**: from memory or not confirmed.

Prices change often. Treat them as a snapshot, not a quote.

## Service category

| Question | Answer |
|---|---|
| Category | Read-only market-microstructure monitoring: order book liquidity across exchanges |
| User | A retail algorithmic trader or analyst comparing execution cost (from the PRD) |
| Job | "What would a $10k market order cost me on each exchange right now, and how has that changed?" |
| Data in | Public order books for BTC, ETH, SOL from Binance (USDT pairs) and Coinbase (USD pairs) |
| Data out | Spread, depth within 10 bps, imbalance, $10k VWAP slippage, stored history, a REST API and a chart |
| What good looks like | Numbers that match hand calculation, a known freshness, gaps that are visible instead of hidden, a stated limit on how much of the book was seen |

It is not a trading tool. It places no orders and holds no exchange keys.

## Comparable products

Common to the commercial products below, unless a row says otherwise: the input is a choice of exchange and symbol, the output is data or charts, and processing happens in the vendor's cloud, so they are not local-first. Their source is closed. Desktop and mobile availability was only checked where a row mentions it.

### Commercial data vendors

| Product | Target user | Core features and data | Price seen | Delivery | Limits / what to learn / what not to copy | Checked |
|---|---|---|---|---|---|---|
| [Kaiko](https://www.kaiko.com/) | Institutions | L1/L2 data, market depth at set percentages, price slippage for a chosen order size | Not public | Cloud API | Learn: depth and slippage are defined per order size and distance. Do not copy the breadth. [Docs](https://docs.kaiko.com/kaiko-rest-api/market-data/order-books/order-book-snapshots/price-slippage) say slippage is computed from book snapshots | page; search for the docs |
| [Amberdata](https://amberdata.io/market-data) | Institutions | Order book events and 1-minute snapshots over REST, WebSocket, FIX | No public price found | Cloud API | Learn: offer history at a stated interval | search |
| [Coin Metrics](https://docs.coinmetrics.io/market-data/market-data-overview/order-books) | Institutions, researchers | Snapshots of top 100 levels and of all levels within 10% of mid every 10 s, full book hourly; keeps exchange sequence numbers for gap detection | No public price found | Cloud API | Learn: detect and report gaps. Our history has no sequence or cycle id | search |
| [CoinAPI](https://docs.coinapi.io/general/faq/Market-Data-API) | Developers, institutions | Tick-level order book data, daily snapshot endpoint | Not confirmed | Cloud API | Raw data, the user computes metrics. We do the opposite | search |
| [Tardis.dev](https://tardis.dev/) | Quant researchers | Historical tick data, L2 snapshots and updates, CSV and API, replay server, open-source clients (tardis-node is MPL-2.0) | Plans from $700 per month, $300 minimum order | Cloud, plus a local replay server | Learn: replay of recorded data is a good test tool. Do not try to store raw books in SQLite | page; gh for the license |

### Aggregators and derived scores

| Product | Target user | Core features | Price seen | API | Notes | Checked |
|---|---|---|---|---|---|---|
| [CoinGecko API](https://www.coingecko.com/en/api/pricing) | Developers | Exchange tickers with bid/ask spread percentage | Free Demo plan: 100 calls/min, 10,000 calls/month, attribution required | REST | Spread only as a ticker field; depth fields on the free plan not confirmed | page; search for the [ticker fields](https://docs.coingecko.com/demo/reference/exchanges-id-tickers) |
| [CoinMarketCap liquidity score](https://coinmarketcap.com/academy/article/an-in-depth-look-at-coinmarketcaps-newly-improved-liquidity-score-for-finding-the-best-crypto-exchanges) | Retail | Score 0 to 1000 from simulated slippage for $100 to $200,000 orders on both sides | Free to view | unverified | Learn: show slippage for more than one order size | search |
| [CoinGlass](https://coinglass.com/pricing) | Derivatives traders | Liquidations, order book heatmap, many indicators | $29 to $699 per month | REST | Order book heatmap needs a paid tier. Do not copy the indicator sprawl | search |
| [Hyblock Capital](https://hyblockcapital.com/) | Derivatives traders | Order book depth, slippage, liquidation levels, alerts, API and MCP | Free plan plus paid, amounts not shown | REST, MCP | Includes automated execution, which we reject | page |
| [CryptoMeter](https://www.cryptometer.io/) | Retail | Order flow, whale trades, screeners, API | Amounts not shown | REST | Signals and AI calls. We do not predict | page |

### Order flow terminals

| Product | Target user | Core features | Price seen | Delivery | Notes | Checked |
|---|---|---|---|---|---|---|
| [Bookmap](https://bookmap.com/pricing/) | Day traders | Depth heatmap, live feeds | Free Digital plan (one symbol), $99 and $199 per month tiers | Desktop | Free tier covers Binance and others. Learn: state the data window plainly | page |
| [TensorCharts](https://sourceforge.net/software/product/TensorCharts) | Crypto traders | Order book heatmap, history | Third-party page lists free, $29, $49 per month | Web | Price not confirmed with the vendor | search |
| [Exocharts](https://exocharts.com/pricing.html) | Crypto traders | DOM, footprint, bid/ask imbalance | Free trial; 22 to 49 EUR per month | Desktop and web | Explicitly offers no trading on web | page |
| [Material Indicators](https://www.materialindicators.com/) | Crypto traders | FireCharts order book liquidity, indicators | Not shown | Web | Community and signals. Not our lane | page |

### Open source

| Project | What it is | License | Local or cloud | Notes | Checked |
|---|---|---|---|---|---|
| [CCXT](https://github.com/ccxt/ccxt) | Unified exchange library, 100+ exchanges, includes order book fetch and order placement | MIT | Local library | Could replace our two clients. DEFER: the current clients are small, tested and read-only | page, gh |
| [cryptofeed](https://github.com/bmoscon/cryptofeed) | WebSocket feed handler with L2 books | Not a standard SPDX id on GitHub; a CCXT comparison page calls it AGPL-3.0 (unverified) | Local | Read the license before any use | search, gh |
| [aggr.trade](https://github.com/Tucsky/aggr) | Browser trade aggregator. No order book depth | GPL-3.0 | Browser, optional server | GPL: do not copy code into this repo | page, gh |
| [Hummingbot](https://github.com/hummingbot/hummingbot) | Trading bot with exchange connectors | Apache-2.0 | Local | Places orders. Out of scope | gh |

## API and service scan

| API / service | Auth | Rate limit | Cost | Terms and license notes | Privacy risk | Offline fallback | Test strategy | Decision |
|---|---|---|---|---|---|---|---|---|
| Binance Spot `GET /api/v3/depth` | None | Weight 25 per call at `limit=500` ([docs](https://developers.binance.com/docs/binance-spot-api-docs/rest-api/market-data-endpoints)). 429 then 418 IP ban if ignored ([limits](https://developers.binance.com/docs/binance-spot-api-docs/rest-api/limits)). Per-minute cap is returned by `/exchangeInfo`, not checked here | Free | No clause on public display of this data was found. Check the current terms | None sent beyond the server IP | Stored history; JSON fixtures | respx fixtures (existing) | VALID (in use) |
| `data-api.binance.vision` | None | Same family | Free | Documented as the market-data-only host | Same | Same | Same | VALID (configure with `BINANCE_BASE_URL`) |
| Coinbase Exchange `GET /products/{id}/book?level=2` | None | 10 requests/s per IP, bursts to 15 ([docs](https://docs.cdp.coinbase.com/exchange/rest-api/rate-limits)) | Free | Level 2 is the full aggregated book ([docs](https://docs.cdp.coinbase.com/api-reference/exchange-api/rest-api/products/get-product-book.md)). The [Market Data Terms](https://www.coinbase.com/legal/market_data) restrict use; the page returned 403 to the fetch tool, so the redistribution clause is **[VERIFY]** | Same | Same | Same | VALID (in use), owner to check display terms |
| Kraken `GET /0/public/Depth` | None | Not confirmed | Free | Max 500 levels per side ([docs](https://docs.kraken.com/api-reference/market-data/get-order-book.md)) | Same | Fixtures | New fixture | DEFER |
| OKX, Bybit public books | None | unverified | Free | unverified | Same | Fixtures | New fixtures | DEFER |
| Exchange WebSocket depth streams | None | Connection limits, not checked | Free | Same terms | Same | Replay fixtures | Needs a local book builder and sequence checks | DEFER (PRD lists it as planned) |
| CoinGecko Demo API | API key | 100/min, 10,000/month | Free tier | Attribution required | Key to manage | Cache | Fixtures | REJECT: spread only, adds a key and nothing we cannot compute |
| Paid data vendors (Kaiko, Tardis, others) | API key | Plan based | Hundreds per month and up | Redistribution restricted by contract (unverified) | Key to manage | n/a | n/a | REJECT for this repo |
| Exchange private/trading APIs | Signed keys | n/a | n/a | n/a | Funds at risk | n/a | n/a | REJECT. Out of scope by rule |

## Gaps this repo can fill

- Free and self-hosted, with every formula in the source and hand-checked tests.
- A stated lower-bound flag when the book received ends inside the 10 bps window.
- Read-only by construction.

## Gaps this repo has

- No gap detection or poll success counter.
- History is lost on the free host when it sleeps ([Render free docs](https://render.com/docs/free): spins down after 15 minutes without traffic and discards local file changes; seen in search).
- One order size, two exchanges, three symbols, no export.
