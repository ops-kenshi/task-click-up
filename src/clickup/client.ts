const BASE = "https://api.clickup.com/api/v2";
const REQUEST_TIMEOUT_MS = 30_000;
const MAX_RATE_LIMIT_RETRIES = 3;
const MAX_WAIT_MS = 65_000;

export type Request = <T = unknown>(path: string, init?: RequestInit) => Promise<T>;
export type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

export interface ClientOptions {
  token: string;
  // For tests: replaces the global fetch.
  fetch?: Fetch;
  maxRetries?: number;
}

export function createClient({ token, fetch: send = fetch, maxRetries = MAX_RATE_LIMIT_RETRIES }: ClientOptions): Request {
  async function request<T>(path: string, init: RequestInit = {}, attempt = 0): Promise<T> {
    const res = await send(`${BASE}${path}`, {
      ...init,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      headers: {
        Authorization: token,
        "Content-Type": "application/json",
        ...init.headers,
      },
    });
    if (res.status === 429 && attempt < maxRetries) {
      const resetSeconds = Number(res.headers.get("x-ratelimit-reset"));
      const waitMs = resetSeconds
        ? Math.min(Math.max(resetSeconds * 1000 - Date.now(), 1000), MAX_WAIT_MS)
        : MAX_WAIT_MS;
      console.warn(`Rate limit reached. Waiting ${Math.ceil(waitMs / 1000)}s before retry ${attempt + 1}.`);
      await new Promise((r) => setTimeout(r, waitMs));
      return request<T>(path, init, attempt + 1);
    }
    const text = await res.text();
    if (!res.ok) {
      throw new Error(`ClickUp ${init.method ?? "GET"} ${path} -> ${res.status}: ${text}`);
    }
    return (text ? JSON.parse(text) : {}) as T;
  }
  return (path, init) => request(path, init);
}
