import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { safeName } from "./paths.js";

const DOWNLOAD_TIMEOUT_MS = 60_000;

// Attachment URLs are public CDN links. Do not send the API token to them.
export async function download(
  url: string,
  dir: string,
  used: Set<string>,
  preferred?: string,
  extension?: string,
): Promise<string> {
  const res = await fetch(url, { signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS) });
  if (!res.ok) throw new Error(`Download failed (${res.status}): ${url}`);
  const urlName = decodeURIComponent(path.basename(new URL(url).pathname));
  let base = safeName(preferred || urlName);
  if (extension && !path.extname(base)) base = `${base}.${extension}`;
  let name = base;
  for (let i = 2; used.has(name.toLowerCase()); i++) {
    const ext = path.extname(base);
    name = `${base.slice(0, base.length - ext.length)}-${i}${ext}`;
  }
  used.add(name.toLowerCase());
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, name), Buffer.from(await res.arrayBuffer()));
  return `assets/${name}`;
}

export async function localizeImages(
  markdown: string,
  assetsDir: string,
  used: Set<string>,
): Promise<string> {
  const pattern = /!\[([^\]]*)\]\((https?:\/\/[^)\s]+)\)/g;
  const matches = [...markdown.matchAll(pattern)];
  let result = markdown;
  for (const [full, alt, url] of matches) {
    if (!url) continue;
    try {
      const local = await download(url, assetsDir, used);
      result = result.replace(full, () => `![${alt}](${local})`);
    } catch (err) {
      console.error(`Skipped image ${url}:`, err);
    }
  }
  return result;
}
