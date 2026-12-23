import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, test } from "vitest";
import { createApp } from "../src/app.js";
import { loadConfig, type Config } from "../src/config.js";

/** A stand-in for the Python API that records what the BFF asked for. */
let upstream: Server;
let upstreamUrl: string;
let seen: string[] = [];

beforeAll(async () => {
  upstream = createServer((req, res) => {
    const url = req.url ?? "";
    seen.push(url);
    const json = (status: number, body: unknown) => {
      res.writeHead(status, { "content-type": "application/json" });
      res.end(JSON.stringify(body));
    };
    if (url === "/") {
      res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      res.end("<title>old dashboard</title>");
    } else if (url === "/health") json(200, { status: "ok", snapshots: 3 });
    else if (url.startsWith("/metrics/binance/BTC")) {
      res.writeHead(500, { "content-type": "text/plain" });
      res.end("Traceback: secret path");
    } else if (url.startsWith("/metrics/coinbase/BTC")) json(502, { detail: "coinbase: down" });
    else if (url.startsWith("/metrics/coinbase/ETH")) {
      res.writeHead(502, { "content-type": "text/html" });
      res.end("<h1>gateway page</h1>");
    } else if (url === "/compare/SOL") {
      // never answers: used for the timeout case
    } else if (url.startsWith("/history/")) json(200, []);
    else json(404, { detail: "Unknown symbol" });
  });
  await new Promise<void>((resolve) => upstream.listen(0, "127.0.0.1", resolve));
  upstreamUrl = `http://127.0.0.1:${(upstream.address() as AddressInfo).port}`;
});

afterAll(() => {
  upstream.closeAllConnections();
  upstream.close();
});

beforeEach(() => {
  seen = [];
});

const config = (overrides: Partial<Config> = {}): Config => ({
  ...loadConfig({ PYTHON_API_URL: upstreamUrl }),
  ...overrides,
});

describe("proxy", () => {
  test("passes a JSON response through unchanged", async () => {
    const response = await request(createApp(config())).get("/health");
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: "ok", snapshots: 3 });
  });

  test("forwards only minutes and limit", async () => {
    await request(createApp(config())).get("/history/binance/BTC?minutes=60&limit=5&evil=1");
    expect(seen).toEqual(["/history/binance/BTC?minutes=60&limit=5"]);
  });

  test("leaves range checks to Python", async () => {
    await request(createApp(config())).get("/history/binance/BTC?limit=999999");
    expect(seen).toEqual(["/history/binance/BTC?limit=999999"]);
  });

  test.each(["minutes=abc", "limit=1.5", "limit=1&limit=2", "minutes=1234567"])(
    "rejects %s without calling Python",
    async (query) => {
      const response = await request(createApp(config())).get(`/history/binance/BTC?${query}`);
      expect(response.status).toBe(422);
      expect(seen).toEqual([]);
    },
  );

  test.each([
    "/metrics/binance/..%2F..%2Fdocs",
    "/metrics/binance/BTC%3Fx=1",
    "/history/a-very-long-exchange-name/BTC",
    "/compare/BT%20C",
  ])("rejects the path %s without calling Python", async (path) => {
    const response = await request(createApp(config())).get(path);
    expect(response.status).toBe(404);
    expect(seen).toEqual([]);
  });

  test("keeps Python's 404", async () => {
    const response = await request(createApp(config())).get("/compare/DOGE");
    expect(response.status).toBe(404);
    expect(response.body).toEqual({ detail: "Unknown symbol" });
  });

  test("keeps Python's JSON 502 message", async () => {
    const response = await request(createApp(config())).get("/metrics/coinbase/BTC");
    expect(response.status).toBe(502);
    expect(response.body).toEqual({ detail: "coinbase: down" });
  });

  test.each([
    ["/metrics/binance/BTC", 500],
    ["/metrics/coinbase/ETH", 502],
  ])("hides the upstream error body of %s", async (path, status) => {
    const response = await request(createApp(config())).get(path);
    expect(response.status).toBe(status);
    expect(response.body).toEqual({ detail: "upstream error" });
  });

  test("returns 504 when Python does not answer in time", async () => {
    const response = await request(createApp(config({ upstreamTimeoutMs: 100 }))).get("/compare/SOL");
    expect(response.status).toBe(504);
  });

  test("returns 502 when Python is not running", async () => {
    const app = createApp(config({ pythonApiUrl: "http://127.0.0.1:1" }));
    const response = await request(app).get("/health");
    expect(response.status).toBe(502);
    expect(response.body).toEqual({ detail: "upstream API unreachable" });
  });

  test.each(["post", "put", "delete", "patch"] as const)("refuses %s", async (method) => {
    const response = await request(createApp(config()))[method]("/health");
    expect(response.status).toBe(405);
    expect(seen).toEqual([]);
  });

  test("refuses a request body", async () => {
    const response = await request(createApp(config())).get("/health").send({ a: 1 });
    expect(response.status).toBe(413);
  });

  test("answers 400 without a stack for a malformed path", async () => {
    const response = await request(createApp(config())).get("/compare/%E0%A4%A");
    expect(response.status).toBe(400);
    expect(response.body).toEqual({ detail: "bad request" });
  });
});

describe("own health", () => {
  test("is ok when Python answers", async () => {
    const response = await request(createApp(config())).get("/bff/health");
    expect(response.body).toEqual({ status: "ok", upstream: true });
  });

  test("is degraded when Python does not", async () => {
    const app = createApp(config({ pythonApiUrl: "http://127.0.0.1:1" }));
    const response = await request(app).get("/bff/health");
    expect(response.status).toBe(503);
    expect(response.body).toEqual({ status: "degraded", upstream: false });
  });
});

describe("dashboard flag", () => {
  test("serves the old page by default", async () => {
    const response = await request(createApp(config())).get("/");
    expect(response.text).toContain("old dashboard");
  });

  test("serves the React build when asked", async () => {
    const dist = mkdtempSync(join(tmpdir(), "bff-dist-"));
    writeFileSync(join(dist, "index.html"), "<title>react build</title>");
    try {
      const response = await request(createApp(config({ dashboardUi: "react", reactDist: dist }))).get("/");
      expect(response.text).toContain("react build");
    } finally {
      rmSync(dist, { recursive: true, force: true });
    }
  });

  test("fails at start when the React build is missing", () => {
    expect(() => createApp(config({ dashboardUi: "react", reactDist: "/nonexistent" }))).toThrow(
      /React build is missing/,
    );
  });
});

describe("config", () => {
  test("defaults to loopback and the old UI", () => {
    const loaded = loadConfig({});
    expect(loaded).toMatchObject({ host: "127.0.0.1", port: 8080, dashboardUi: "chartjs" });
  });

  test.each([
    [{ DASHBOARD_UI: "vue" }],
    [{ BFF_PORT: "abc" }],
    [{ PYTHON_API_URL: "file:///etc/passwd" }],
  ])("rejects %o", (env) => {
    expect(() => loadConfig(env)).toThrow();
  });
});
