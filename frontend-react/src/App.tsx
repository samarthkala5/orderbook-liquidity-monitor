import { useMemo, useState } from "react";
import { LiveBook, PollHealth, SnapshotTable } from "./components/Panels";
import { SpreadChart } from "./components/SpreadChart";
import { EXCHANGES, formatBps, spreadPoints, SYMBOLS, type ExchangeName } from "./model";
import { useDashboard, type Dashboard } from "./useDashboard";

const NAMES: Record<ExchangeName, string> = { binance: "Binance", coinbase: "Coinbase" };
const CARDS = [
  { key: "spread", label: "Spread", field: "spread_bps" },
  { key: "slip", label: "$10k Buy Slip", field: "slip_buy_10k_bps" },
] as const;

function cardValue(data: Dashboard, exchange: ExchangeName, field: "spread_bps" | "slip_buy_10k_bps") {
  if (data.comparisonError) return data.comparisonError;
  const row = data.comparison?.exchanges.find((item) => item.exchange === exchange);
  return row ? formatBps(row[field]) : "Loading...";
}

export function App() {
  const [symbol, setSymbol] = useState<string>("BTC");
  const data = useDashboard(symbol);
  const binance = useMemo(() => spreadPoints(data.history.binance), [data.history.binance]);
  const coinbase = useMemo(() => spreadPoints(data.history.coinbase), [data.history.coinbase]);

  return (
    <div className="container">
      <header>
        <div>
          <h1>Orderbook Liquidity Monitor</h1>
          <div className="sub-text">
            API schema at <a href="/docs">/docs</a>. Refreshes every 10 s. Binance quotes USDT and
            Coinbase quotes USD, so compare basis points, not prices.
          </div>
        </div>
        <nav className="tabs" aria-label="Symbol">
          {SYMBOLS.map((name) => (
            <button
              key={name}
              className={name === symbol ? "tab active" : "tab"}
              aria-pressed={name === symbol}
              onClick={() => setSymbol(name)}
            >
              {name}
            </button>
          ))}
        </nav>
      </header>

      <div className="grid">
        {CARDS.flatMap((card) =>
          EXCHANGES.map((exchange) => (
            <div className="card" key={`${exchange}-${card.key}`}>
              <div className="card-title">
                {NAMES[exchange]} {card.label}
              </div>
              <div className="card-val" data-testid={`${exchange}-${card.key}`}>
                {cardValue(data, exchange, card.field)}
              </div>
            </div>
          )),
        )}
      </div>

      <SpreadChart binance={binance} coinbase={coinbase} />

      <div className="stack">
        <LiveBook rows={data.comparison?.exchanges ?? []} />
        <PollHealth data={data} />
        <SnapshotTable history={data.history} />
        <section className="card">
          <h2>What the numbers mean</h2>
          <ul>
            <li>Spread: (best ask - best bid) / mid, in basis points.</li>
            <li>Depth: USD value resting within 10 bps of mid. "At least" means the book ended inside that window.</li>
            <li>Imbalance: (bid depth - ask depth) / (bid depth + ask depth), from -1 to +1.</li>
            <li>Slippage: average fill price of a $10,000 market order against mid. N/A means the book was too thin.</li>
          </ul>
        </section>
      </div>
    </div>
  );
}
