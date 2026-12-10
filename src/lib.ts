// The library entry: everything another program needs, with no side effects at import.
// The app itself starts from src/index.ts, which loads .env and runs the poller.
export { loadConfig, configSchema, type Config } from "./config.js";
export { createClient, type ClientOptions, type Fetch, type Request } from "./clickup/client.js";
export { createApi, query, type Api, type TaskQuery } from "./clickup/api.js";
export type {
  ClickUpComment,
  ClickUpCommentBlock,
  ClickUpFolder,
  ClickUpList,
  ClickUpStatus,
  ClickUpTask,
  TaskDetail,
} from "./clickup/types.js";
export { createPoller, runPoller, type Batch, type Poller, type PollerOptions, type Select } from "./poller/poller.js";
export { createExportHandler, type TaskHandler } from "./poller/handler.js";
export { exportTask, renderTaskMarkdown, taskMarkdown } from "./exporter/exporter.js";
export { renderComment, renderTask } from "./exporter/markdown.js";
export { outputRoot, safeName } from "./exporter/paths.js";
