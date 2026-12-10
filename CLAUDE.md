# task-clickup

TypeScript worker. It polls ClickUp lists for tasks with a trigger tag, swaps the tag to an ongoing tag, and exports each task to Markdown with its assets. In status mode (`CLICKUP_SELECT=status`) it reads tasks by status and changes nothing in ClickUp.

## Commands

Node is installed through nvm. Run `source ~/.nvm/nvm.sh && nvm use 20` first.

- `npm start`: run the worker
- `npm run typecheck`: type-check (there is no test suite)
- `npm run build`: compile to `dist/`

## Layout

Dependencies point one way: `poller` -> `exporter` -> `clickup`. Only `config.ts` is shared.

- `src/index.ts`: entry point. Starts the poller.
- `src/lib.ts`: library entry for other programs. No side effects at import; keep it that way.
- `src/config.ts`: `loadConfig` validates the settings (zod). Nothing reads the environment at import; only `src/index.ts` loads `.env`.
- `src/clickup/client.ts`: HTTP request, auth, retry on 429
- `src/clickup/api.ts`: ClickUp API v2 calls (folders, lists, statuses, tasks, tags, comments)
- `src/clickup/types.ts`: API response types
- `src/poller/poller.ts`: `createPoller` (tag, status or all selection; `tick`/`start`/`stop`), tag claim and rollback, cleanup call; `runPoller` is the app's loop
- `src/poller/handler.ts`: the `TaskHandler` type and the default export handler. A throw rolls the tags back.
- `src/exporter/exporter.ts`: exports one task (orchestrates the files below); `taskMarkdown` renders a task's Markdown without downloading or writing anything
- `src/exporter/assets.ts`: downloads attachments and rewrites image links
- `src/exporter/markdown.ts`: renders `task.md`
- `src/exporter/paths.ts`: file name cleaning and the output folder path
- `src/exporter/prune.ts`: deletes export folders whose task lost the ongoing tag

## Rules

- Never read `.env`. It holds the ClickUp token. Use `.env.example` for the variable names.
- Do not send the API token to attachment download URLs.
- When you change a config variable or behavior, update `.env.example` and `README.md` in the same change.
- Write `README.md` in Simplified Technical English (ASD-STE100): short sentences, active voice, one idea per sentence.
- ClickUp v2 does not return nested folders. Lists in nested folders must be set in `CLICKUP_LIST_IDS`. The list ID is the number in the middle of the URL segment, for example `901616539004` from `6-901616539004-1`.
