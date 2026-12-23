/** Display helpers. All market metrics come from the Python API; nothing is computed here. */
import type { Snapshot } from "@orderbook/shared-types";

export const EXCHANGES = ["binance", "coinbase"] as const;
export const SYMBOLS = ["BTC", "ETH", "SOL"] as const;
export type ExchangeName = (typeof EXCHANGES)[number];

export const CHART_POINTS = 60;
export const STALE_AFTER_SECONDS = 60;

export const formatBps = (value: number | null) => (value === null ? "N/A" : `${value.toFixed(4)} bps`);

export const formatUsd = (value: number) =>
  `$${value.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;

export const formatTime = (ms: number) => new Date(ms).toLocaleTimeString();

export interface Point {
  x: number;
  y: number;
}

/** The newest CHART_POINTS rows as time/spread points, oldest first. */
export function spreadPoints(newestFirst: Snapshot[]): Point[] {
  return newestFirst
    .slice(0, CHART_POINTS)
    .map((row) => ({ x: Date.parse(row.ts_utc), y: row.spread_bps }))
    .reverse();
}

export interface SeriesHealth {
  rows: number;
  ageSeconds: number | null;
  largestGapSeconds: number | null;
}

/** Freshness of one stored series. This is not a poll success rate. */
export function seriesHealth(newestFirst: Snapshot[], nowMs: number): SeriesHealth {
  const times = newestFirst.map((row) => Date.parse(row.ts_utc));
  const newest = times[0];
  let largest: number | null = null;
  for (let i = 1; i < times.length; i += 1) {
    const gap = (times[i - 1]! - times[i]!) / 1000;
    if (largest === null || gap > largest) largest = gap;
  }
  return {
    rows: newestFirst.length,
    ageSeconds: newest === undefined ? null : Math.max(0, Math.round((nowMs - newest) / 1000)),
    largestGapSeconds: largest,
  };
}
