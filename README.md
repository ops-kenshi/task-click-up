# task-clickup

This app looks for tasks in a ClickUp folder. It finds tasks that have a trigger tag (default: `ai_ready`). It changes the tag to an ongoing tag (default: `ai_ongoing`). Then it saves each task as a Markdown file with its assets.

The app can also select tasks by status (see Status mode). In this mode, it does not change the tasks in ClickUp.

## Requirements

- Node.js 20 or later
- A ClickUp personal API token

## Installation

1. Install the packages:

   ```sh
   npm install
   ```

2. Copy the example configuration file:

   ```sh
   cp .env.example .env
   ```

3. Put your values in `.env`.
4. Start the app:

   ```sh
   npm start
   ```

## Configuration

Set these variables in the `.env` file.

| Variable | Description | Default |
|---|---|---|
| `CLICKUP_API_TOKEN` | Your personal API token. To get it, go to ClickUp > Settings > Apps > API Token. | Required |
| `CLICKUP_TEAM_ID` | The workspace ID. It is the first number in `app.clickup.com/<id>/...`. | Required |
| `CLICKUP_FOLDER_NAME` | The name of the folder to watch. The case does not matter. | Required |
| `CLICKUP_LIST_IDS` | Optional. List IDs, separated by commas. If you set it, the app watches only these lists and does not read the folder. Use it for lists in nested folders. The folder name is still the name of the output folder. | Empty |
| `CLICKUP_TRIGGER_TAG` | The tag that shows a task is ready. | `ai_ready` |
| `CLICKUP_ONGOING_TAG` | The tag that the app adds when it takes a task. | `ai_ongoing` |
| `CLICKUP_SELECT` | How the app selects tasks: `tag` or `status`. See Status mode. | `tag` |
| `CLICKUP_STATUSES` | Status names, separated by commas. The app uses them when `CLICKUP_SELECT` is `status`. Then they are required. | Empty |
| `OUTPUT_DIR` | The folder where the app saves the tasks. | `./output` |
| `POLL_INTERVAL_SECONDS` | The number of seconds between checks. If the value is `0`, the app runs one time and stops. Use `0` with cron. | `60` |

## Operation

1. At start, the app finds the lists to watch. If `CLICKUP_LIST_IDS` is set, it uses those lists. If not, it finds the folder by name in all spaces of the workspace and reads the lists in the folder.
2. At each check, the app first removes old exports (see Cleanup). It does this only if it watches at least one list. Then it gets the tasks that have the trigger tag.
3. For each task, the app does these steps:
   1. It adds the ongoing tag.
   2. It removes the trigger tag.
   3. It saves the task to the output folder (see Output).
4. If the save fails, the app puts the tags back. The app tries the task again at the next check.

## Status mode

Set `CLICKUP_SELECT=status` and `CLICKUP_STATUSES`. Then the app does these steps:

1. At the first check, it gets all tasks that have one of the statuses. This includes closed tasks.
2. At each subsequent check, it gets only the tasks that changed after the start of the previous check.
3. It saves each task to the output folder (see Output).

In this mode, the app does not change tags or statuses in ClickUp. It does not remove old exports (see Cleanup).

## Output

The app saves each task in this structure:

```
<OUTPUT_DIR>/<folder name>/<task name> (<task id>)/
  task.md
  assets/
```

- `task.md` contains the title, the task data, the description, the subtasks, the checklists, and the comments. Comments are in time order. Replies are under their comment.
- `assets/` contains the task attachments. A file keeps the extension of the attachment. It also contains the images that are linked in the description and the comments.
- The task ID in the folder name prevents two tasks with the same name from using the same folder.
- If the app saves the same task again, it first deletes the old folder of the task.

## Cleanup

Cleanup occurs only in tag mode. At each check, the app gets all tasks that have the ongoing tag. This includes closed tasks and subtasks. The app deletes each export folder whose task does not have the ongoing tag.

- To delete the export of a task, remove the ongoing tag from the task in ClickUp. The app deletes the folder at the next check.
- If a request to ClickUp fails, the app deletes nothing.
- The app deletes only folders that are directly in `<OUTPUT_DIR>/<folder name>/` and end with `(<task id>)`.
- A deleted folder cannot be recovered. The app also deletes the folder of a task that you delete, archive, or move to a list that the app does not watch.
- If you change `CLICKUP_LIST_IDS`, the app deletes the exports of the tasks in the lists that you removed.

## Rate limit

The ClickUp API allows 100 requests each minute for each token on the Free, Unlimited, and Business plans. Other plans allow more. When ClickUp answers with status 429, the app waits until the limit resets and tries the request again. The app tries up to 3 times.

One exported task uses at least 5 requests. If you add the trigger tag to many tasks at the same time, the app can wait for the rate limit.

## Customization

To use the poll loop in your own code, call `createPoller` in `src/poller/poller.ts`. Give it the lists, a selection (`tag`, `status`, or `all`), and your functions. Its `tick` function does one check. Its `start` function checks in a loop until you call `stop`.

Put your task logic in a function of the type `TaskHandler` (in `src/poller/handler.ts`). Then give the function to `runPoller` in `src/index.ts`. The default handler is `createExportHandler`. It calls `exportTask` in `src/exporter/exporter.ts`.

The modules do not read the environment when you import them. `src/index.ts` loads `.env`, calls `loadConfig`, and makes the ClickUp client with `createClient`. Other code can import `src/lib.ts` and give its own configuration.

## Project structure

```
src/
  index.ts             Entry point. It starts the poller.
  lib.ts               Entry point for other programs. It does nothing at import.
  config.ts            Checks the settings (loadConfig). It does not read them at import.
  clickup/
    client.ts          Sends requests to ClickUp. It retries when the rate limit is reached.
    api.ts             The ClickUp calls (folders, lists, statuses, tasks, tags, comments).
    types.ts           The types of the ClickUp responses.
  poller/
    poller.ts          The poll loop (createPoller). It changes the tags and starts the cleanup.
    handler.ts         The logic for each task.
  exporter/
    exporter.ts        Saves one task. taskMarkdown makes the Markdown of a task and saves nothing.
    assets.ts          Downloads the attachments and the images.
    markdown.ts        Makes the task.md file.
    paths.ts           Makes the file names and the output path.
    prune.ts           Deletes the exports of tasks that lost the ongoing tag.
```

Each folder depends only on the folders below it: `poller`, then `exporter`, then `clickup`.

## Scripts

| Command | Function |
|---|---|
| `npm start` | Runs the app with `tsx`. |
| `npm run dev` | Runs the app and restarts it when a file changes. |
| `npm run build` | Compiles the code to the `dist/` folder. |
| `npm run typecheck` | Checks the types. It does not compile. |

## Limitations

- The app reads the lists only at start. After you add a list, restart the app.
- The app does not read the lists in nested folders. Use `CLICKUP_LIST_IDS` for these lists.
- The app does not find tasks in lists that are not in a folder.
- If `handleTask` always fails, the app tries the task again at each check.
- The app does not download files that are attached directly to a comment.
- If the app fails while it changes the tags, a task can keep both tags, or stay in the ongoing state without a full export. Fix the tags by hand in ClickUp.
- If two spaces have a folder with the same name, the app uses the first folder that it finds. Use `CLICKUP_LIST_IDS` to avoid this.
