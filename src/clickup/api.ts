import { config } from "../config.js";
import { request } from "./client.js";
import type { ClickUpComment, ClickUpTask, TaskDetail } from "./types.js";

export async function resolveFolderId(): Promise<string> {
  const { spaces } = await request<{ spaces: { id: string }[] }>(
    `/team/${config.teamId}/space?archived=false`,
  );
  for (const space of spaces) {
    const { folders } = await request<{ folders: { id: string; name: string }[] }>(
      `/space/${space.id}/folder?archived=false`,
    );
    const match = folders.find((f) => f.name.toLowerCase() === config.folderName.toLowerCase());
    if (match) return match.id;
  }
  throw new Error(`Folder "${config.folderName}" not found in team ${config.teamId}`);
}

export async function getListIds(folderId: string): Promise<string[]> {
  const { lists } = await request<{ lists: { id: string }[] }>(
    `/folder/${folderId}/list?archived=false`,
  );
  return lists.map((l) => l.id);
}

export async function getTasksWithTag(
  listIds: string[],
  tag: string,
  includeClosed = false,
): Promise<ClickUpTask[]> {
  const tasks: ClickUpTask[] = [];
  for (const listId of listIds) {
    for (let page = 0; ; page++) {
      const { tasks: batch } = await request<{ tasks: ClickUpTask[] }>(
        `/list/${listId}/task?archived=false&subtasks=true&page=${page}&include_closed=${includeClosed}&tags[]=${encodeURIComponent(tag)}`,
      );
      tasks.push(...batch);
      if (batch.length < 100) break;
    }
  }
  return tasks;
}

export const addTag = (taskId: string, tag: string) =>
  request(`/task/${taskId}/tag/${encodeURIComponent(tag)}`, { method: "POST" });

export const removeTag = (taskId: string, tag: string) =>
  request(`/task/${taskId}/tag/${encodeURIComponent(tag)}`, { method: "DELETE" });

export const getTask = (taskId: string) =>
  request<TaskDetail>(`/task/${taskId}?include_subtasks=true&include_markdown_description=true`);

export async function getComments(taskId: string): Promise<ClickUpComment[]> {
  const all: ClickUpComment[] = [];
  let query = "";
  for (;;) {
    const { comments } = await request<{ comments: ClickUpComment[] }>(
      `/task/${taskId}/comment${query}`,
    );
    all.push(...comments);
    if (comments.length < 25) break;
    const last = comments[comments.length - 1];
    if (!last) break;
    query = `?start=${last.date}&start_id=${last.id}`;
  }
  return all;
}

export async function getReplies(commentId: string): Promise<ClickUpComment[]> {
  const { comments } = await request<{ comments: ClickUpComment[] }>(`/comment/${commentId}/reply`);
  return comments;
}
