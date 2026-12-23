/**
 * The same server behind both pages: the React cards must show what the
 * Chart.js page shows, and both must match the Python core called directly.
 */
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import { python } from "../playwright.config";

const OLD = "http://127.0.0.1:4211/";
const NEW = "http://127.0.0.1:4212/";
const root = fileURLToPath(new URL("../..", import.meta.url));

type Metrics = { spread_bps: number; slip_buy_10k_bps: number | null };
const expected = JSON.parse(
  execFileSync(python, ["-m", "tests.parity.expected"], { cwd: root, encoding: "utf8" }),
) as Record<string, { binance: Metrics; coinbase: Metrics }>;

const bps = (value: number | null) => (value === null ? "N/A" : `${value.toFixed(4)} bps`);

const cards = (symbol: string) => ({
  "binance-spread": bps(expected[symbol]!.binance.spread_bps),
  "coinbase-spread": bps(expected[symbol]!.coinbase.spread_bps),
  "binance-slip": bps(expected[symbol]!.binance.slip_buy_10k_bps),
  "coinbase-slip": bps(expected[symbol]!.coinbase.slip_buy_10k_bps),
});

/** The old page loads Chart.js from a CDN. Serve the installed copy so the test is offline. */
async function offlineChartJs(page: Page) {
  const path = createRequire(import.meta.url).resolve("chart.js/auto").replace(/auto[/\\].*$/, "dist/chart.umd.js");
  await page.route("https://cdn.jsdelivr.net/npm/chart.js", (route) =>
    route.fulfill({ path, contentType: "application/javascript" }),
  );
}

for (const symbol of ["BTC", "ETH", "SOL"]) {
  test(`${symbol}: old page, React page and Python core agree`, async ({ browser }) => {
    const oldPage = await browser.newPage();
    const newPage = await browser.newPage();
    const errors: string[] = [];
    for (const page of [oldPage, newPage]) page.on("pageerror", (error) => errors.push(error.message));
    await offlineChartJs(oldPage);
    await oldPage.goto(OLD);
    await newPage.goto(NEW);
    await oldPage.getByRole("button", { name: symbol }).click();
    await newPage.getByRole("button", { name: symbol }).click();

    for (const [id, value] of Object.entries(cards(symbol))) {
      await expect(oldPage.locator(`#${id}`)).toHaveText(value);
      await expect(newPage.getByTestId(id)).toHaveText(value);
    }
    expect(errors).toEqual([]);
    await oldPage.close();
    await newPage.close();
  });
}

test("React page lists stored snapshots and poll health, and draws the chart", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(NEW);
  await expect(page.getByRole("table", { name: "Latest snapshots" }).getByRole("row")).toHaveCount(13);
  const health = page.getByRole("table", { name: "Poll health" });
  await expect(health.getByRole("row", { name: /Coinbase/ })).toContainText("27");
  await expect(health.getByRole("row", { name: /Coinbase/ })).toContainText("40 s");
  await expect(health.getByRole("row", { name: /Binance/ })).toContainText("30");
  const painted = await page.locator("canvas").evaluate((canvas: HTMLCanvasElement) => {
    const data = canvas.getContext("2d")!.getImageData(0, 0, canvas.width, canvas.height).data;
    return data.some((value, i) => i % 4 === 3 && value > 0);
  });
  expect(painted).toBe(true);
  expect(errors).toEqual([]);
  if (process.env.SCREENSHOT) {
    await page.screenshot({ path: `${root}docs/screenshots/react-dashboard.png`, fullPage: true });
  }
});
