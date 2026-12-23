import { createApp } from "./app.js";
import { loadConfig } from "./config.js";

const config = loadConfig();
const server = createApp(config).listen(config.port, config.host, (error) => {
  if (error) throw error;
  console.log(
    `bff on http://${config.host}:${config.port} -> ${config.pythonApiUrl} (ui: ${config.dashboardUi})`,
  );
});

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => server.close(() => process.exit(0)));
}
