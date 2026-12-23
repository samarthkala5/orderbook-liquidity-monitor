import { fileURLToPath } from "node:url";

export type DashboardUi = "chartjs" | "react";

export interface Config {
  host: string;
  port: number;
  pythonApiUrl: string;
  dashboardUi: DashboardUi;
  reactDist: string;
  upstreamTimeoutMs: number;
}

function positiveInt(name: string, value: string | undefined, fallback: number): number {
  if (value === undefined || value === "") return fallback;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 1) throw new Error(`${name} must be a positive integer`);
  return parsed;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const dashboardUi = env.DASHBOARD_UI || "chartjs";
  if (dashboardUi !== "chartjs" && dashboardUi !== "react") {
    throw new Error("DASHBOARD_UI must be chartjs or react");
  }
  const upstream = new URL(env.PYTHON_API_URL || "http://127.0.0.1:8000");
  if (upstream.protocol !== "http:" && upstream.protocol !== "https:") {
    throw new Error("PYTHON_API_URL must be http or https");
  }
  return {
    host: env.BFF_HOST || "127.0.0.1",
    port: positiveInt("BFF_PORT", env.BFF_PORT, 8080),
    pythonApiUrl: upstream.origin,
    dashboardUi,
    reactDist: env.REACT_DIST || fileURLToPath(new URL("../../../frontend-react/dist", import.meta.url)),
    upstreamTimeoutMs: positiveInt("UPSTREAM_TIMEOUT_MS", env.UPSTREAM_TIMEOUT_MS, 30_000),
  };
}
