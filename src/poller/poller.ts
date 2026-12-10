import type { Api } from "../clickup/api.js";
import type { ClickUpTask } from "../clickup/types.js";
import type { Config } from "../config.js";
import { outputRoot } from "../exporter/paths.js";
import { pruneExports } from "../exporter/prune.js";
import type { TaskHandler } from "./handler.js";

export async function runPoller(config: Config, api: Api, handleTask: TaskHandler): Promise<void> {
  async function swapTag(taskId: string, from: string, to: string): Promise<void> {
    await api.addTag(taskId, to);
    await api.removeTag(taskId, from);
  }

  async function claimAndHandle(task: ClickUpTask): Promise<void> {
    await swapTag(task.id, config.triggerTag, config.ongoingTag);
    try {
      await handleTask(task);
    } catch (err) {
      console.error(`Handler failed for ${task.id}, restoring "${config.triggerTag}" tag:`, err);
      await swapTag(task.id, config.ongoingTag, config.triggerTag);
    }
  }

  async function prune(listIds: string[]): Promise<void> {
    if (listIds.length === 0) return;
    const ongoing = await api.getTasksWithTag(listIds, config.ongoingTag, true);
    await pruneExports(outputRoot(config), new Set(ongoing.map((t) => t.id)), config.ongoingTag);
  }

  async function tick(listIds: string[]): Promise<void> {
    try {
      await prune(listIds);
    } catch (err) {
      console.error("Prune failed:", err);
    }
    const tasks = await api.getTasksWithTag(listIds, config.triggerTag);
    for (const task of tasks) {
      try {
        await claimAndHandle(task);
      } catch (err) {
        console.error(`Failed processing ${task.id}:`, err);
      }
    }
  }

  const listIds = config.listIds.length
    ? config.listIds
    : await api.getListIds(await api.resolveFolderId(config.teamId, config.folderName));
  console.log(`Watching ${listIds.length} lists for tag "${config.triggerTag}"`);

  if (config.pollIntervalSeconds === 0) {
    await tick(listIds);
    return;
  }
  for (;;) {
    try {
      await tick(listIds);
    } catch (err) {
      console.error("Poll failed:", err);
    }
    await new Promise((r) => setTimeout(r, config.pollIntervalSeconds * 1000));
  }
}
