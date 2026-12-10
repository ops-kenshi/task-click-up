import { z } from "zod";

export const configSchema = z.object({
  CLICKUP_API_TOKEN: z.string().min(1),
  CLICKUP_TEAM_ID: z.string().min(1),
  CLICKUP_FOLDER_NAME: z.string().min(1),
  CLICKUP_TRIGGER_TAG: z.string().min(1).default("ai_ready"),
  CLICKUP_ONGOING_TAG: z.string().min(1).default("ai_ongoing"),
  CLICKUP_SELECT: z.enum(["tag", "status"]).default("tag"),
  CLICKUP_STATUSES: z.string().default(""),
  POLL_INTERVAL_SECONDS: z.coerce.number().int().min(0).default(60),
  CLICKUP_LIST_IDS: z.string().default(""),
  OUTPUT_DIR: z.string().min(1).default("./output"),
});

const list = (value: string): string[] => value.split(",").map((v) => v.trim()).filter(Boolean);

export interface Config {
  apiToken: string;
  teamId: string;
  folderName: string;
  triggerTag: string;
  ongoingTag: string;
  // "tag": claim tasks with the trigger tag. "status": read tasks in `statuses`, changed since the last check.
  select: "tag" | "status";
  statuses: string[];
  pollIntervalSeconds: number;
  listIds: string[];
  outputDir: string;
}

// Reads and checks the settings. Nothing is read at import, so other code can import the modules as a library.
export function loadConfig(source: Record<string, string | undefined> = process.env): Config {
  const env = configSchema.parse(source);
  const statuses = list(env.CLICKUP_STATUSES);
  if (env.CLICKUP_SELECT === "status" && statuses.length === 0) {
    throw new Error("CLICKUP_SELECT is status, so set CLICKUP_STATUSES (comma-separated status names)");
  }
  return {
    apiToken: env.CLICKUP_API_TOKEN,
    teamId: env.CLICKUP_TEAM_ID,
    folderName: env.CLICKUP_FOLDER_NAME,
    triggerTag: env.CLICKUP_TRIGGER_TAG.toLowerCase(),
    ongoingTag: env.CLICKUP_ONGOING_TAG.toLowerCase(),
    select: env.CLICKUP_SELECT,
    statuses,
    pollIntervalSeconds: env.POLL_INTERVAL_SECONDS,
    listIds: list(env.CLICKUP_LIST_IDS),
    outputDir: env.OUTPUT_DIR,
  };
}
