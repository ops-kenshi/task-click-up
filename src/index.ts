import "dotenv/config";
import { createApi } from "./clickup/api.js";
import { createClient } from "./clickup/client.js";
import { loadConfig } from "./config.js";
import { outputRoot } from "./exporter/paths.js";
import { createExportHandler } from "./poller/handler.js";
import { runPoller } from "./poller/poller.js";

const config = loadConfig();
const api = createApi(createClient({ token: config.apiToken }));

runPoller(config, api, createExportHandler(api, outputRoot(config))).catch((err) => {
  console.error(err);
  process.exit(1);
});
