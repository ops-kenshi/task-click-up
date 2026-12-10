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

// A piece of a comment's rich text: text with inline attributes (bold, italic, code, strike, link), or a "\n"
// whose attributes are its line's (list, header, blockquote); also images and other embeds by `type`.
export interface ClickUpCommentBlock {
  text?: string;
  type?: string;
  attributes?: Record<string, unknown>;
  [key: string]: unknown;
}

export interface ClickUpComment {
  id: string;
  comment_text: string;
  comment?: ClickUpCommentBlock[];
  user?: { username: string };
  date: string;
  reply_count?: number | string;
}

export interface ClickUpStatus {
  status: string;
  // "open", "custom", "done" or "closed".
  type?: string;
  orderindex?: number;
  color?: string;
}

export interface ClickUpList {
  id: string;
  name: string;
  // Present when the list has its own statuses.
  statuses?: ClickUpStatus[];
}

export interface ClickUpFolder {
  id: string;
  name: string;
  // Present when the lists use the folder's statuses.
  statuses?: ClickUpStatus[];
  lists: ClickUpList[];
}
