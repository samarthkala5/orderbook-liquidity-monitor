/**
 * Types of the Python API in app/api.py. Python is the source of truth.
 * The contract tests fail when these and the FastAPI models differ.
 */

export type Exchange = "binance" | "coinbase";
export type Symbol = "BTC" | "ETH" | "SOL";

export interface SnapshotMetrics {
  best_bid: number;
  best_ask: number;
  mid: number;
  spread_bps: number;
  depth_bid_10bps: number;
  depth_ask_10bps: number;
  imbalance_10bps: number;
  /** null when the book was too thin to fill $10k */
  slip_buy_10k_bps: number | null;
  slip_sell_10k_bps: number | null;
  bid_reach_bps: number;
  ask_reach_bps: number;
  depth_is_lower_bound: boolean;
}

/** GET /metrics/{exchange}/{symbol} */
export interface LiveMetrics extends SnapshotMetrics {
  exchange: string;
  symbol: string;
  ts_utc: string;
}

/** One row of GET /history/{exchange}/{symbol} */
export interface Snapshot extends SnapshotMetrics {
  id: number;
  ts_utc: string;
  exchange: string;
  symbol: string;
}

/** GET /health */
export interface Health {
  status: string;
  snapshots: number;
}

/** GET /symbols */
export interface Symbols {
  exchanges: string[];
  symbols: string[];
}

/** GET /compare/{symbol} */
export interface Comparison {
  symbol: string;
  ts_utc: string;
  note: string;
  exchanges: LiveMetrics[];
}
