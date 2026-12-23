import type { Comparison, LiveMetrics, Snapshot } from "@orderbook/shared-types";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { App } from "../src/App";

// jsdom has no canvas. The chart is covered by the browser test.
vi.mock("../src/components/SpreadChart", () => ({ SpreadChart: () => null }));

const live = (exchange: string, symbol: string, spread: number): LiveMetrics => ({
  exchange,
  symbol,
  ts_utc: new Date().toISOString(),
  best_bid: 100,
  best_ask: 100.1,
  mid: 100.05,
  spread_bps: spread,
  depth_bid_10bps: 1234567,
  depth_ask_10bps: 7654321,
  imbalance_10bps: -0.5,
  slip_buy_10k_bps: exchange === "coinbase" ? null : 0.5,
  slip_sell_10k_bps: 0.25,
  bid_reach_bps: 5,
  ask_reach_bps: 5,
  depth_is_lower_bound: true,
});

const comparison = (symbol: string, spread: number): Comparison => ({
  symbol,
  ts_utc: new Date().toISOString(),
  note: "",
  exchanges: [live("binance", symbol, spread), live("coinbase", symbol, spread + 1)],
});

const snapshot = (id: number, exchange: string, ageSeconds: number): Snapshot => ({
  ...live(exchange, "BTC", 2),
  id,
  ts_utc: new Date(Date.now() - ageSeconds * 1000).toISOString(),
});

type Route = (path: string) => unknown;
let route: Route;
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

const defaultRoute: Route = (path) => {
  if (path === "/health") return json({ status: "ok", snapshots: 42 });
  if (path === "/compare/BTC") return json(comparison("BTC", 1));
  if (path === "/compare/ETH") return json(comparison("ETH", 7));
  if (path.startsWith("/history/binance/BTC")) return json([snapshot(2, "binance", 5)]);
  if (path.startsWith("/history/coinbase/BTC")) return json([snapshot(1, "coinbase", 600)]);
  return json([]);
};

beforeEach(() => {
  route = defaultRoute;
  vi.stubGlobal("fetch", vi.fn((path: string) => Promise.resolve(route(path))));
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const card = (id: string) => screen.getByTestId(id).textContent;

test("shows the four cards from /compare", async () => {
  render(<App />);
  await waitFor(() => expect(card("binance-spread")).toBe("1.0000 bps"));
  expect(card("coinbase-spread")).toBe("2.0000 bps");
  expect(card("binance-slip")).toBe("0.5000 bps");
  expect(card("coinbase-slip")).toBe("N/A");
});

test("shows the HTTP status when /compare fails", async () => {
  route = (path) => (path.startsWith("/compare") ? json({ detail: "x" }, 502) : defaultRoute(path));
  render(<App />);
  await waitFor(() => expect(card("binance-spread")).toBe("Err (502)"));
  expect(card("coinbase-slip")).toBe("Err (502)");
});

test("switching symbol ignores a late answer for the previous one", async () => {
  let release = () => {};
  const slow = new Promise<Response>((resolve) => {
    release = () => resolve(json(comparison("BTC", 99)));
  });
  route = (path) => (path === "/compare/BTC" ? slow : defaultRoute(path));
  render(<App />);
  fireEvent.click(screen.getByRole("button", { name: "ETH" }));
  await waitFor(() => expect(card("binance-spread")).toBe("7.0000 bps"));
  release();
  await new Promise((resolve) => setTimeout(resolve, 20));
  expect(card("binance-spread")).toBe("7.0000 bps");
});

test("shows poll health and stored snapshots", async () => {
  render(<App />);
  const health = screen.getByRole("table", { name: "Poll health" });
  await waitFor(() => expect(within(health).getByText("Fresh")).toBeTruthy());
  expect(within(health).getByText("Stale")).toBeTruthy();
  expect(await screen.findByText("42")).toBeTruthy();
  const latest = screen.getByRole("table", { name: "Latest snapshots" });
  expect(within(latest).getAllByRole("row")).toHaveLength(3); // header and two rows
});

test("says when the book was too shallow for a full depth figure", async () => {
  render(<App />);
  const book = screen.getByRole("table", { name: "Live book" });
  await waitFor(() => expect(within(book).getAllByText("(at least)")).toHaveLength(2));
});
