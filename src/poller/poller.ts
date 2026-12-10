import type { Api } from "../clickup/api.js";
import type { ClickUpTask } from "../clickup/types.js";
import type { Config } from "../config.js";
import { outputRoot } from "../exporter/paths.js";
import { pruneExports } from "../exporter/prune.js";
import type { TaskHandler } from "./handler.js";

// How a check picks tasks.
// - tag: tasks with `triggerTag`. Each one is claimed (the tag is swapped for `ongoingTag`) before the handler runs,
//   and the tags are put back if the handler throws.
// - status: tasks whose status is in `statuses`. Nothing is changed in ClickUp.
// - all: every task of the lists, closed ones included. Nothing is changed in ClickUp.
export type Select =
  | { by: "tag"; triggerTag: string; ongoingTag: string }
  | { by: "status"; statuses: string[] }
  | { by: "all" };

export interface Batch {
  tasks: ClickUpTask[];
  // When the check started (milliseconds since the epoch).
  startedAt: number;
  // The latest `date_updated` in `tasks`, if any. A caller can keep it as the next `since`.
  maxDateUpdated?: number;
}

export interface PollerOptions {
  api: Api;
  listIds: string[];
  select: Select;
  // Status and all modes: only tasks updated after this time. Called at each check.
  since?: () => number | undefined;
  // Called for each task. In tag mode, a throw puts the tags back.
  handleTask?: TaskHandler;
  // Called with all the tasks of a check, after the handler.
  onBatch?: (batch: Batch) => Promise<void> | void;
  // Tag mode: called at the start of each check with the ids of all tasks that have the ongoing tag.
  prune?: (ongoingIds: Set<string>) => Promise<void>;
  // 0: check one time only.
  intervalMs: number;
}

export interface Poller {
  tick(): Promise<Batch>;
  // Checks now, then every `intervalMs`, until `stop`. A failed check is logged and the loop goes on.
  start(): Promise<void>;
  stop(): void;
}

export function createPoller(o: PollerOptions): Poller {
  const { api, listIds, select } = o;
  let stopped = false;
  let wake: (() => void) | undefined;

  async function swapTag(taskId: string, from: string, to: string): Promise<void> {
    await api.addTag(taskId, to);
    await api.removeTag(taskId, from);
  }

  async function fetchTasks(): Promise<ClickUpTask[]> {
    if (select.by === "tag") {
      if (o.prune && listIds.length) {
        try {
          const ongoing = await api.getTasksWithTag(listIds, select.ongoingTag, true);
          await o.prune(new Set(ongoing.map((t) => t.id)));
        } catch (err) {
          console.error("Prune failed:", err);
        }
      }
      return api.getTasksWithTag(listIds, select.triggerTag);
    }
    return api.getTasks(listIds, {
      statuses: select.by === "status" ? select.statuses : undefined,
      updatedSince: o.since?.(),
      includeClosed: true,
    });
  }

  async function handle(task: ClickUpTask): Promise<void> {
    if (select.by !== "tag") {
      await o.handleTask?.(task);
      return;
    }
    await swapTag(task.id, select.triggerTag, select.ongoingTag);
    try {
      await o.handleTask?.(task);
    } catch (err) {
      console.error(`Handler failed for ${task.id}, restoring "${select.triggerTag}" tag:`, err);
      await swapTag(task.id, select.ongoingTag, select.triggerTag);
    }
  }

  async function tick(): Promise<Batch> {
    const startedAt = Date.now();
    const tasks = await fetchTasks();
    for (const task of tasks) {
      try {
        await handle(task);
      } catch (err) {
        console.error(`Failed processing ${task.id}:`, err);
      }
    }
    const updated = tasks.map((t) => Number(t.date_updated)).filter((n) => Number.isFinite(n) && n > 0);
    const batch: Batch = { tasks, startedAt, maxDateUpdated: updated.length ? Math.max(...updated) : undefined };
    await o.onBatch?.(batch);
    return batch;
  }

  async function start(): Promise<void> {
    stopped = false;
    for (;;) {
      try {
        await tick();
      } catch (err) {
        console.error("Poll failed:", err);
      }
      if (o.intervalMs === 0 || stopped) return;
      await new Promise<void>((resolve) => {
        const timer = setTimeout(resolve, o.intervalMs);
        wake = () => {
          clearTimeout(timer);
          resolve();
        };
      });
      wake = undefined;
      if (stopped) return;
    }
  }

  function stop(): void {
    stopped = true;
    wake?.();
  }

  return { tick, start, stop };
}

// The app's poll loop: watches the lists of the configured folder (or CLICKUP_LIST_IDS).
export async function runPoller(config: Config, api: Api, handleTask: TaskHandler): Promise<void> {
  const listIds = config.listIds.length
    ? config.listIds
    : await api.getListIds(await api.resolveFolderId(config.teamId, config.folderName));

  let since: number | undefined;
  const poller =
    config.select === "tag"
      ? createPoller({
          api,
          listIds,
          select: { by: "tag", triggerTag: config.triggerTag, ongoingTag: config.ongoingTag },
          handleTask,
          prune: (ids) => pruneExports(outputRoot(config), ids, config.ongoingTag),
          intervalMs: config.pollIntervalSeconds * 1000,
        })
      : createPoller({
          api,
          listIds,
          select: { by: "status", statuses: config.statuses },
          since: () => since,
          handleTask,
          // The next check asks only for tasks changed after this one started.
          onBatch: (batch) => {
            since = batch.startedAt;
          },
          intervalMs: config.pollIntervalSeconds * 1000,
        });

  console.log(
    config.select === "tag"
      ? `Watching ${listIds.length} lists for tag "${config.triggerTag}"`
      : `Watching ${listIds.length} lists for statuses ${config.statuses.map((s) => `"${s}"`).join(", ")}`,
  );
  await poller.start();
}
