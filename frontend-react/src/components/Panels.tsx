import type { LiveMetrics, Snapshot } from "@orderbook/shared-types";
import type { Dashboard } from "../useDashboard";
import {
  EXCHANGES,
  formatBps,
  formatTime,
  formatUsd,
  seriesHealth,
  STALE_AFTER_SECONDS,
} from "../model";

const title = (name: string) => name.charAt(0).toUpperCase() + name.slice(1);
const seconds = (value: number | null) => (value === null ? "-" : `${value} s`);

export function LiveBook({ rows }: { rows: LiveMetrics[] }) {
  return (
    <section className="card">
      <h2>Live book</h2>
      <table aria-label="Live book">
        <thead>
          <tr>
            <th>Exchange</th>
            <th>Mid</th>
            <th>Bid depth 10 bps</th>
            <th>Ask depth 10 bps</th>
            <th>Imbalance</th>
            <th>$10k sell slip</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.exchange}>
              <td>{title(row.exchange)}</td>
              <td>{row.mid.toFixed(2)}</td>
              <td>{formatUsd(row.depth_bid_10bps)}</td>
              <td>
                {formatUsd(row.depth_ask_10bps)}
                {row.depth_is_lower_bound && <span title="The book ended inside 10 bps"> (at least)</span>}
              </td>
              <td>{row.imbalance_10bps.toFixed(3)}</td>
              <td>{formatBps(row.slip_sell_10k_bps)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

export function PollHealth({ data }: { data: Dashboard }) {
  // Server time when we have it, otherwise the time the rows arrived.
  const now = data.comparison ? Date.parse(data.comparison.ts_utc) : (data.historyAt ?? 0);
  return (
    <section className="card">
      <h2>Poll health</h2>
      <p>
        API: <strong>{data.health?.status ?? data.healthError ?? "Loading..."}</strong>. Stored
        snapshots: <strong>{data.health?.snapshots ?? "--"}</strong>.
      </p>
      {data.historyError && <p className="warn">History: {data.historyError}</p>}
      <table aria-label="Poll health">
        <thead>
          <tr>
            <th>Exchange</th>
            <th>Rows, last 60 min</th>
            <th>Newest row age</th>
            <th>Largest gap</th>
            <th>State</th>
          </tr>
        </thead>
        <tbody>
          {EXCHANGES.map((exchange) => {
            const health = seriesHealth(data.history[exchange], now);
            const state =
              health.ageSeconds === null
                ? "No data"
                : health.ageSeconds > STALE_AFTER_SECONDS
                  ? "Stale"
                  : "Fresh";
            return (
              <tr key={exchange}>
                <td>{title(exchange)}</td>
                <td>{health.rows}</td>
                <td>{seconds(health.ageSeconds)}</td>
                <td>{seconds(health.largestGapSeconds)}</td>
                <td className={state === "Fresh" ? "ok" : "warn"}>{state}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="sub-text">This shows how fresh the stored rows are. It is not a poll success rate.</p>
    </section>
  );
}

export function SnapshotTable({ history }: { history: Dashboard["history"] }) {
  const rows: Snapshot[] = EXCHANGES.flatMap((exchange) => history[exchange])
    .sort((a, b) => Date.parse(b.ts_utc) - Date.parse(a.ts_utc) || b.id - a.id)
    .slice(0, 12);
  return (
    <section className="card">
      <h2>Latest snapshots</h2>
      <table aria-label="Latest snapshots">
        <thead>
          <tr>
            <th>Time</th>
            <th>Exchange</th>
            <th>Spread</th>
            <th>$10k buy slip</th>
            <th>$10k sell slip</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>
              <td>{formatTime(Date.parse(row.ts_utc))}</td>
              <td>{title(row.exchange)}</td>
              <td>{formatBps(row.spread_bps)}</td>
              <td>{formatBps(row.slip_buy_10k_bps)}</td>
              <td>{formatBps(row.slip_sell_10k_bps)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length === 0 && <p className="sub-text">No stored snapshots in the last 60 minutes.</p>}
    </section>
  );
}
