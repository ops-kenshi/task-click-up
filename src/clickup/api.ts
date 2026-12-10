import type { Request } from "./client.js";
import type { ClickUpComment, ClickUpTask, TaskDetail } from "./types.js";

export type Api = ReturnType<typeof createApi>;

export function createApi(request: Request) {
  async function resolveFolderId(teamId: string, folderName: string): Promise<string> {
    const { spaces } = await request<{ spaces: { id: string }[] }>(`/team/${teamId}/space?archived=false`);
    for (const space of spaces) {
      const { folders } = await request<{ folders: { id: string; name: string }[] }>(
        `/space/${space.id}/folder?archived=false`,
      );
      const match = folders.find((f) => f.name.toLowerCase() === folderName.toLowerCase());
      if (match) return match.id;
    }
    throw new Error(`Folder "${folderName}" not found in team ${teamId}`);
  }

  async function getListIds(folderId: string): Promise<string[]> {
    const { lists } = await request<{ lists: { id: string }[] }>(`/folder/${folderId}/list?archived=false`);
    return lists.map((l) => l.id);
  }

  async function getTasksWithTag(listIds: string[], tag: string, includeClosed = false): Promise<ClickUpTask[]> {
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

  const addTag = (taskId: string, tag: string) =>
    request(`/task/${taskId}/tag/${encodeURIComponent(tag)}`, { method: "POST" });

  const removeTag = (taskId: string, tag: string) =>
    request(`/task/${taskId}/tag/${encodeURIComponent(tag)}`, { method: "DELETE" });

  const getTask = (taskId: string) =>
    request<TaskDetail>(`/task/${taskId}?include_subtasks=true&include_markdown_description=true`);

  async function getComments(taskId: string): Promise<ClickUpComment[]> {
    const all: ClickUpComment[] = [];
    let query = "";
    for (;;) {
      const { comments } = await request<{ comments: ClickUpComment[] }>(`/task/${taskId}/comment${query}`);
      all.push(...comments);
      if (comments.length < 25) break;
      const last = comments[comments.length - 1];
      if (!last) break;
      query = `?start=${last.date}&start_id=${last.id}`;
    }
    return all;
  }

  async function getReplies(commentId: string): Promise<ClickUpComment[]> {
    const { comments } = await request<{ comments: ClickUpComment[] }>(`/comment/${commentId}/reply`);
    return comments;
  }

  return { resolveFolderId, getListIds, getTasksWithTag, addTag, removeTag, getTask, getComments, getReplies };
}
