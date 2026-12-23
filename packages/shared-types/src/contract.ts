import type { Comparison, Health, LiveMetrics, Snapshot, Symbols } from "../index";

type Kind<T> = [T] extends [number]
  ? "number"
  : [T] extends [number | null]
    ? "number|null"
    : [T] extends [boolean]
      ? "boolean"
      : [T] extends [string]
        ? "string"
        : [T] extends [unknown[]]
          ? "array"
          : never;

type Fields<M> = { [K in keyof M]-?: Kind<M[K]> };

/** Keys are the Pydantic model names. The compiler checks this object against the interfaces. */
export interface Models {
  Comparison: Comparison;
  Health: Health;
  HistoryRow: Snapshot;
  LiveMetrics: LiveMetrics;
  Symbols: Symbols;
}

const metrics = {
  best_bid: "number",
  best_ask: "number",
  mid: "number",
  spread_bps: "number",
  depth_bid_10bps: "number",
  depth_ask_10bps: "number",
  imbalance_10bps: "number",
  slip_buy_10k_bps: "number|null",
  slip_sell_10k_bps: "number|null",
  bid_reach_bps: "number",
  ask_reach_bps: "number",
  depth_is_lower_bound: "boolean",
} as const;

export const CONTRACT: { [N in keyof Models]: Fields<Models[N]> } = {
  Comparison: { symbol: "string", ts_utc: "string", note: "string", exchanges: "array" },
  Health: { status: "string", snapshots: "number" },
  HistoryRow: { ...metrics, id: "number", ts_utc: "string", exchange: "string", symbol: "string" },
  LiveMetrics: { ...metrics, exchange: "string", symbol: "string", ts_utc: "string" },
  Symbols: { exchanges: "array", symbols: "array" },
};
