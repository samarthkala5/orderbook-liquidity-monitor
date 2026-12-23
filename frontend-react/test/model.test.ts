import type { Snapshot } from "@orderbook/shared-types";
import { describe, expect, test } from "vitest";
import { formatBps, seriesHealth, spreadPoints } from "../src/model";

const row = (second: number, spread: number): Snapshot => ({
  id: second,
  ts_utc: new Date(Date.UTC(2026, 0, 1, 0, 0, second)).toISOString(),
  exchange: "binance",
  symbol: "BTC",
  best_bid: 1,
  best_ask: 2,
  mid: 1.5,
  spread_bps: spread,
  depth_bid_10bps: 0,
  depth_ask_10bps: 0,
  imbalance_10bps: 0,
  slip_buy_10k_bps: null,
  slip_sell_10k_bps: null,
  bid_reach_bps: 0,
  ask_reach_bps: 0,
  depth_is_lower_bound: true,
});

describe("formatBps", () => {
  test("matches the old dashboard", () => {
    expect(formatBps(1.23456789)).toBe("1.2346 bps");
    expect(formatBps(null)).toBe("N/A");
  });
});

describe("spreadPoints", () => {
  test("returns the newest 60 rows, oldest first", () => {
    const newestFirst = Array.from({ length: 70 }, (_, i) => row(100 - i, i));
    const points = spreadPoints(newestFirst);
    expect(points).toHaveLength(60);
    expect(points.at(-1)!.y).toBe(0);
    expect(points[0]!.x).toBeLessThan(points[1]!.x);
  });

  // The old page takes Binance time labels and pairs Coinbase values by index,
  // so one missed Coinbase poll shifts its whole line.
  test("keeps each value at its own time when one exchange missed a poll", () => {
    const binance = spreadPoints([row(30, 3), row(20, 2), row(10, 1)]);
    const coinbase = spreadPoints([row(30, 30), row(10, 10)]);
    expect(coinbase.map((p) => p.x)).toEqual([binance[0]!.x, binance[2]!.x]);
  });
});

describe("seriesHealth", () => {
  test("reports age and the largest gap", () => {
    const now = Date.UTC(2026, 0, 1, 0, 1, 0);
    expect(seriesHealth([row(50, 1), row(40, 1), row(5, 1)], now)).toEqual({
      rows: 3,
      ageSeconds: 10,
      largestGapSeconds: 35,
    });
  });

  test("handles an empty series", () => {
    expect(seriesHealth([], 0)).toEqual({ rows: 0, ageSeconds: null, largestGapSeconds: null });
  });
});
