import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { download, localizeImages } from "./assets.js";
import type { Api } from "../clickup/api.js";
import type { TaskDetail } from "../clickup/types.js";
import { renderComment, renderTask } from "./markdown.js";
import { safeName } from "./paths.js";

const byDate = (a: { date: string }, b: { date: string }): number => Number(a.date) - Number(b.date);

// Renders task.md for a task: its data, description, subtasks, checklists, attachments, comments and replies.
// With `assetsDir`, the attachments and linked images are downloaded there and linked as local files.
// Without it, nothing is downloaded or written: the links stay as ClickUp URLs.
export async function renderTaskMarkdown(api: Api, task: TaskDetail, assetsDir?: string): Promise<string> {
  const used = new Set<string>();
  const localize = (markdown: string): Promise<string> =>
    assetsDir ? localizeImages(markdown, assetsDir, used) : Promise.resolve(markdown);

  const description = await localize(task.markdown_description ?? task.description ?? "");

  const attachmentLines: string[] = [];
  for (const a of task.attachments ?? []) {
    if (!assetsDir) {
      attachmentLines.push(`- [${a.title}](${a.url})`);
      continue;
    }
    try {
      const local = await download(a.url, assetsDir, used, a.title, a.extension);
      attachmentLines.push(`- [${a.title}](${local})`);
    } catch (err) {
      console.error(`Skipped attachment ${a.url}:`, err);
    }
  }

  const comments = (await api.getComments(task.id)).sort(byDate);
  const commentBlocks: string[] = [];
  for (const c of comments) {
    let block = renderComment(c);
    if (Number(c.reply_count ?? 0) > 0) {
      const replies = (await api.getReplies(c.id)).sort(byDate);
      block += "\n" + replies.map((r) => renderComment(r, "  ")).join("\n");
    }
    commentBlocks.push(await localize(block));
  }

  return renderTask(task, description, attachmentLines, commentBlocks.join("\n\n"));
}

// Gets a task and renders its task.md without writing anything.
export async function taskMarkdown(api: Api, taskId: string): Promise<{ task: TaskDetail; markdown: string }> {
  const task = await api.getTask(taskId);
  return { task, markdown: await renderTaskMarkdown(api, task) };
}

export async function exportTask(api: Api, taskId: string, root: string): Promise<string> {
  const task = await api.getTask(taskId);
  const taskDir = path.join(root, `${safeName(task.name)} (${task.id})`);
  await rm(taskDir, { recursive: true, force: true });
  const markdown = await renderTaskMarkdown(api, task, path.join(taskDir, "assets"));
  await mkdir(taskDir, { recursive: true });
  await writeFile(path.join(taskDir, "task.md"), markdown);
  return taskDir;
}
