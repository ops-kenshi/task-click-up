import type { Request } from "./client.js";
import type { ClickUpComment, ClickUpCommentBlock, ClickUpFolder, ClickUpList, ClickUpTask, TaskDetail } from "./types.js";

export type Api = ReturnType<typeof createApi>;

export interface TaskQuery {
  // A task matches if it has any of these tags.
  tags?: string[];
  // A task matches if its status is any of these (case-insensitive in ClickUp).
  statuses?: string[];
  // Only tasks updated after this time (milliseconds since the epoch).
  updatedSince?: number;
  includeClosed?: boolean;
}

type Param = string | number | boolean | string[] | undefined;

// Builds a query string. Arrays become `key[]=a&key[]=b`, as ClickUp expects.
export function query(params: Record<string, Param>): string {
  const parts: string[] = [];
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined) continue;
    const values = Array.isArray(value) ? value : [value];
    const name = Array.isArray(value) ? `${key}[]` : key;
    // Names are our own constants, so they stay as written (`tags[]`, not `tags%5B%5D`).
    for (const v of values) parts.push(`${name}=${encodeURIComponent(String(v))}`);
  }
  return parts.length ? `?${parts.join("&")}` : "";
}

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

  // Tasks of the lists that match the query, most recently updated first in each list. Pages of 100.
  async function getTasks(listIds: string[], q: TaskQuery = {}): Promise<ClickUpTask[]> {
    const tasks: ClickUpTask[] = [];
    for (const listId of listIds) {
      for (let page = 0; ; page++) {
        const { tasks: batch } = await request<{ tasks: ClickUpTask[] }>(
          `/list/${listId}/task` +
            query({
              archived: false,
              subtasks: true,
              order_by: "updated",
              page,
              include_closed: q.includeClosed ?? false,
              tags: q.tags?.length ? q.tags : undefined,
              statuses: q.statuses?.length ? q.statuses : undefined,
              date_updated_gt: q.updatedSince,
            }),
        );
        tasks.push(...batch);
        if (batch.length < 100) break;
      }
    }
    return tasks;
  }

  const getTasksWithTag = (listIds: string[], tag: string, includeClosed = false) =>
    getTasks(listIds, { tags: [tag], includeClosed });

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

  const getFolder = (folderId: string) => request<ClickUpFolder>(`/folder/${folderId}`);

  const getList = (listId: string) => request<ClickUpList>(`/list/${listId}`);

  // The status must exist in the task's list (case-insensitive).
  const setStatus = (taskId: string, status: string) =>
    request(`/task/${taskId}`, { method: "PUT", body: JSON.stringify({ status }) });

  // Adds a comment: plain text, or rich text as comment blocks. It does not notify the task's watchers.
  const addComment = (taskId: string, text: string | ClickUpCommentBlock[]) =>
    request<{ id: string | number }>(`/task/${taskId}/comment`, {
      method: "POST",
      body: JSON.stringify({ ...(typeof text === "string" ? { comment_text: text } : { comment: text }), notify_all: false }),
    });

  // Replaces a comment's text.
  const updateComment = (commentId: string, text: string) =>
    request(`/comment/${commentId}`, { method: "PUT", body: JSON.stringify({ comment_text: text }) });

  const deleteComment = (commentId: string) => request(`/comment/${commentId}`, { method: "DELETE" });

  return {
    resolveFolderId,
    getListIds,
    getFolder,
    getList,
    getTasks,
    getTasksWithTag,
    getTask,
    setStatus,
    addTag,
    removeTag,
    getComments,
    getReplies,
    addComment,
    updateComment,
    deleteComment,
  };
}
