import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig } from "@playwright/test";

const root = fileURLToPath(new URL("..", import.meta.url));
const venv = `${root}.venv/bin/python`;
export const python = process.env.PYTHON ?? (existsSync(venv) ? venv : "python");

const bff = (port: number, ui: "chartjs" | "react") => ({
  command: "node services/bff/dist/server.js",
  cwd: root,
  url: `http://127.0.0.1:${port}/bff/health`,
  env: { BFF_PORT: String(port), DASHBOARD_UI: ui, PYTHON_API_URL: "http://127.0.0.1:4210" },
  reuseExistingServer: false,
});

export default defineConfig({
  testDir: "e2e",
  reporter: "list",
  workers: 1,
  use: { viewport: { width: 1280, height: 900 } },
  webServer: [
    {
      command: `"${python}" -m tests.parity.fixture_server --port 4210`,
      cwd: root,
      url: "http://127.0.0.1:4210/health",
      reuseExistingServer: false,
    },
    bff(4211, "chartjs"),
    bff(4212, "react"),
  ],
});
