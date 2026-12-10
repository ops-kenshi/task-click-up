import { readdir, rm } from "node:fs/promises";
import path from "node:path";

export async function pruneExports(root: string, ongoingIds: Set<string>, ongoingTag: string): Promise<void> {
  const entries = await readdir(root, { withFileTypes: true }).catch((err) => {
    if (err.code === "ENOENT") return [];
    throw err;
  });
  for (const entry of entries) {
    const id = entry.isDirectory() && entry.name.match(/ \(([A-Za-z0-9_-]+)\)$/)?.[1];
    if (!id || ongoingIds.has(id)) continue;
    await rm(path.join(root, entry.name), { recursive: true });
    console.log(`Removed export for [${id}]: tag "${ongoingTag}" is gone`);
  }
}
