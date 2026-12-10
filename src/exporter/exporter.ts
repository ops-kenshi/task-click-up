import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { download, localizeImages } from "./assets.js";
import type { Api } from "../clickup/api.js";
import { renderComment, renderTask } from "./markdown.js";
import { safeName } from "./paths.js";

const byDate = (a: { date: string }, b: { date: string }): number => Number(a.date) - Number(b.date);

export async function exportTask(api: Api, taskId: string, root: string): Promise<string> {
  const task = await api.getTask(taskId);
  const taskDir = path.join(root, `${safeName(task.name)} (${task.id})`);
  const assetsDir = path.join(taskDir, "assets");
  await rm(taskDir, { recursive: true, force: true });
  const used = new Set<string>();

  const description = await localizeImages(
    task.markdown_description ?? task.description ?? "",
    assetsDir,
    used,
  );

  const attachmentLines: string[] = [];
  for (const a of task.attachments ?? []) {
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
    commentBlocks.push(await localizeImages(block, assetsDir, used));
  }

  await mkdir(taskDir, { recursive: true });
  await writeFile(
    path.join(taskDir, "task.md"),
    renderTask(task, description, attachmentLines, commentBlocks.join("\n\n")),
  );
  return taskDir;
}
