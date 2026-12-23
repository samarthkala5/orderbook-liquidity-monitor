import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// In development the API calls go to the BFF (or set API_TARGET to the Python API).
const target = process.env.API_TARGET ?? "http://127.0.0.1:8080";
const apiPaths = ["/health", "/symbols", "/metrics", "/history", "/compare", "/docs", "/openapi.json"];

export default defineConfig({
  plugins: [react()],
  server: {
    host: "127.0.0.1",
    port: 5173,
    proxy: Object.fromEntries(apiPaths.map((path) => [path, target])),
  },
  test: {
    environment: "jsdom",
    include: ["test/**/*.test.{ts,tsx}"],
  },
});
