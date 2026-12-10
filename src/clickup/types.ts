export interface ClickUpTask {
  id: string;
  name: string;
  url: string;
  description?: string;
  tags: { name: string }[];
  list: { id: string };
  custom_id?: string | null;
  status?: { status: string; type?: string };
  // Milliseconds since the epoch, as a string.
  date_updated?: string;
}

export interface TaskDetail extends ClickUpTask {
  creator?: { username: string };
  assignees: { username: string }[];
  priority?: { priority: string } | null;
  date_created?: string;
  due_date?: string | null;
  markdown_description?: string;
  subtasks?: { id: string; name: string; status?: { status: string } }[];
  checklists?: { name: string; items: { name: string; resolved: boolean }[] }[];
  attachments?: { title: string; url: string; extension?: string }[];
  list: { id: string; name?: string };
}

export interface ClickUpComment {
  id: string;
  comment_text: string;
  user?: { username: string };
  date: string;
  reply_count?: number | string;
}
