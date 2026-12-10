import type { Api } from "../clickup/api.js";
import type { ClickUpTask } from "../clickup/types.js";
import { exportTask } from "../exporter/exporter.js";

// The logic for each task. Throwing rolls the task back to the trigger tag.
export type TaskHandler = (task: ClickUpTask) => Promise<void>;

// The default handler: export the task to `<root>/<task name> (<task id>)/`.
export function createExportHandler(api: Api, root: string): TaskHandler {
  return async (task) => {
    const dir = await exportTask(api, task.id, root);
    console.log(`Exported [${task.id}] ${task.name} -> ${dir}`);
  };
}
