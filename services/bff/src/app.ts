import { existsSync } from "node:fs";
import { join } from "node:path";
import express, { type Express, type NextFunction, type Request, type Response } from "express";
import type { Config } from "./config.js";

const SEGMENT = /^[A-Za-z0-9]{1,12}$/;
const DIGITS = /^-?\d{1,6}$/;
const HISTORY_PARAMS = ["minutes", "limit"] as const;

/**
 * A read-only proxy in front of the Python API, with the same paths.
 * It holds no market logic: symbol and range checks stay in Python.
 */
export function createApp(config: Config): Express {
  const app = express();
  app.disable("x-powered-by");

  app.use((req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    if (req.method !== "GET" && req.method !== "HEAD") {
      res.setHeader("Allow", "GET, HEAD");
      res.status(405).json({ detail: "method not allowed" });
      return;
    }
    if (Number(req.headers["content-length"] ?? 0) > 0 || req.headers["transfer-encoding"]) {
      res.status(413).json({ detail: "request body not accepted" });
      return;
    }
    next();
  });

  async function fetchUpstream(path: string): Promise<globalThis.Response> {
    return fetch(config.pythonApiUrl + path, {
      signal: AbortSignal.timeout(config.upstreamTimeoutMs),
      redirect: "error",
    });
  }

  async function forward(res: Response, path: string): Promise<void> {
    try {
      const upstream = await fetchUpstream(path);
      const type = upstream.headers.get("content-type") ?? "application/octet-stream";
      // Python's 502 carries a useful JSON message. Any other 5xx body is not passed on.
      const hidden = upstream.status >= 500 && !(upstream.status === 502 && type.includes("json"));
      if (hidden) {
        res.status(upstream.status).json({ detail: "upstream error" });
        return;
      }
      const body = Buffer.from(await upstream.arrayBuffer());
      res.status(upstream.status).setHeader("Content-Type", type);
      res.send(body);
    } catch (error) {
      const timedOut = error instanceof Error && error.name === "TimeoutError";
      res
        .status(timedOut ? 504 : 502)
        .json({ detail: timedOut ? "upstream API timed out" : "upstream API unreachable" });
    }
  }

  /** Path segments come from the client, so only short alphanumerics reach the upstream URL. */
  function segments(req: Request, res: Response, ...names: string[]): string[] | null {
    const values: string[] = [];
    for (const name of names) {
      const value = req.params[name];
      if (typeof value !== "string" || !SEGMENT.test(value)) {
        res.status(404).json({ detail: `unknown ${name}` });
        return null;
      }
      values.push(value);
    }
    return values;
  }

  app.get("/bff/health", async (_req, res) => {
    let upstream = false;
    try {
      upstream = (await fetchUpstream("/health")).ok;
    } catch {
      upstream = false;
    }
    res.status(upstream ? 200 : 503).json({ status: upstream ? "ok" : "degraded", upstream });
  });

  for (const path of ["/health", "/symbols", "/openapi.json", "/docs"]) {
    app.get(path, (_req, res) => forward(res, path));
  }

  app.get("/metrics/:exchange/:symbol", async (req, res) => {
    const parts = segments(req, res, "exchange", "symbol");
    if (parts) await forward(res, `/metrics/${parts[0]}/${parts[1]}`);
  });

  app.get("/compare/:symbol", async (req, res) => {
    const parts = segments(req, res, "symbol");
    if (parts) await forward(res, `/compare/${parts[0]}`);
  });

  app.get("/history/:exchange/:symbol", async (req, res) => {
    const parts = segments(req, res, "exchange", "symbol");
    if (!parts) return;
    const query = new URLSearchParams();
    for (const name of HISTORY_PARAMS) {
      const value = req.query[name];
      if (value === undefined) continue;
      if (typeof value !== "string" || !DIGITS.test(value)) {
        res.status(422).json({ detail: `${name} must be an integer` });
        return;
      }
      query.set(name, value);
    }
    const suffix = query.size ? `?${query}` : "";
    await forward(res, `/history/${parts[0]}/${parts[1]}${suffix}`);
  });

  if (config.dashboardUi === "react") {
    if (!existsSync(join(config.reactDist, "index.html"))) {
      throw new Error("DASHBOARD_UI=react but the React build is missing. Run: npm run build");
    }
    app.use(express.static(config.reactDist));
  } else {
    app.get("/", (_req, res) => forward(res, "/"));
  }

  app.use((_req, res) => {
    res.status(404).json({ detail: "not found" });
  });

  app.use((error: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (res.headersSent) {
      next(error);
      return;
    }
    // Express puts a 4xx status on malformed requests. Never send the stack.
    const status = (error as { status?: number }).status;
    const client = typeof status === "number" && status >= 400 && status < 500;
    if (!client) console.error(error instanceof Error ? error.message : error);
    res.status(client ? status : 500).json({ detail: client ? "bad request" : "internal error" });
  });

  return app;
}
