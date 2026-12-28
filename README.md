# Agent Board for cmux

A local board for every cmux workspace. It shows where each project stands and what Claude Code and Codex are waiting on you for.

Everything is read from files already on your Mac. Nothing is sent anywhere, there are no dependencies, and the server only listens on `127.0.0.1`.

## Run it

Start it from a **cmux terminal**, so the "Open in cmux" button is allowed to switch workspaces:

```bash
cd ~/Development/cmux-dashboard && npm start
```

Then open it as a browser pane next to your work:

```bash
/Applications/cmux.app/Contents/Resources/bin/cmux new-pane --type browser --url http://127.0.0.1:4317
```

### In the cmux Dock

This needs a cmux version whose Dock supports browser controls (0.65.2 works, 0.64.7 doesn't). Put this in `~/.config/cmux/dock.json`; `cwd` is relative to your home folder:

```json
{
  "controls": [
    { "id": "board-server", "title": "Board server", "command": "npm run dock", "cwd": "Development/cmux-dashboard", "height": 120 },
    { "id": "board", "title": "Agent Board", "type": "browser", "url": "http://127.0.0.1:4317", "chrome": false }
  ]
}
```

`npm run dock` waits instead of failing when a board is already running, and takes over if that one stops, so several Docks can share one board. If the page loads before the server is ready, reload it once. cmux only reads this file for a Dock it hasn't saved yet; for an existing one, reload the Dock config. A project's own `.cmux/dock.json` replaces this one inside that project.

Options (environment variables): `PORT` (default `4317`), `LOOKBACK_DAYS` (default `14`), `SIDEBAR_PILLS=0` to turn off sidebar pills, and `CMUX_CLI` for a non-standard cmux path.

`npm run check` prints what the board would show, without starting the server.

## What you see

The board works like an airport departure board: one row per project, most recent first, with a status and a one-sentence "where it stands".

- **Needs input** (yellow): an explicit question, plan approval or permission prompt is pending. Requests are counted by event, including requests hidden in this browser.
- **Running:** cmux reports the session is mid-turn. Without cmux events, a session counts as running when its log is mid-turn and was written in the last 3 minutes. The header counts running sessions independently, including those in projects with another session needing input.
- **Your move / Parked:** recent idle projects remain visible; projects quiet for 3+ days are folded away.
- **Possible follow-ups:** question-like text extracted from final messages, shown separately from explicit requests. These do not prove the agent is blocked.
- **Changed rows:** a quiet outlined NEW marker persists until you open the project or select Mark all seen.
- **Project rows:** latest-work excerpt, source session, branch, and last activity. Columns adapt to the board's own width so summaries retain room.
- **Requests:** explicit requests first, oldest first within each evidence group. Hide/Restore affects only this browser; hiding never answers the agent or decreases the global request total. Existing dismissed preferences migrate on matching events.
- **Filters:** search and project-state filters affect the project list and requests. Header totals cover the full lookback. Narrow panes have Projects / Requests controls with separate scroll positions.
- **Project pass:** click a project or request to inspect sessions. A request opens its own session first. Tab stays inside the drawer, Escape closes it, and focus returns to the opener. Polling preserves controls, expanded messages, and scroll.
- **Open pane / Open in cmux:** requests and sessions open in a cmux pane jump straight to that pane. Otherwise, the button switches to the workspace. Claude panes match by session ID, Codex panes by a unique thread title.
- **Feed health:** successful checks and offline age remain visible at narrow widths. Retry recovers failed reads while retaining the last successful data. Source warnings report unavailable cmux, Claude, or Codex roots; they are availability checks, not validation of every log record.
- **Light / Dark:** light is the default; the choice is remembered in this browser.

Run `npm test` for dependency-free state/parser regression tests. `npm run check` is a real-log smoke check and may print private session summaries; do not publish its output.

## Where the data comes from

| Source | Used for |
|---|---|
| `~/Library/Application Support/cmux/session-com.cmuxterm.app.json` | Workspaces, folders, branches, panes, and which sessions are open in a pane |
| `~/.claude/projects/*/*.jsonl` | Claude Code sessions: title, last prompt, recap, last message, `AskUserQuestion` / `ExitPlanMode`, PR links |
| `~/.codex/sessions/**/rollout-*.jsonl`, `~/.codex/session_index.jsonl` | Codex sessions: thread name, last prompt, final message, `request_user_input` questions |

Sessions are matched to a cmux workspace by session ID (Claude panes) or by thread name (Codex panes). Otherwise they're matched to the workspace whose folder contains the session's folder. Sessions outside every cmux workspace show up as "not in cmux" projects, so nothing gets lost.

"Where it stands" uses Claude Code's own recap when one was written after your last prompt. Otherwise it uses the opening of the agent's last message.

## Live updates

When the server runs inside cmux, it follows `cmux events` and refreshes the board about a second after Claude Code starts, stops or asks for permission. It keeps only session IDs, tool names and times from those events. The board still checks every 5 seconds as a fallback, and that is how most Codex changes arrive. The header shows `Live · cmux events` while the stream is connected. Keep the terminal that started the server open: cmux refuses processes that have outlived it, and the board then falls back to polling.

## Sidebar pills

While the server runs inside cmux, each workspace with a blocked agent gets an orange pill in cmux's sidebar: `Question`, `Approve plan`, `Permission: Bash`, or a count such as `2 requests`. It disappears once you answer, or when the server stops. No browser pane needs to be open.

This sits beside cmux's own Claude pill, whose `Needs input` can also mean an agent is simply idle. Only sessions open in a pane count; possible follow-ups and requests hidden in a browser don't affect pills.

## Limits

- Permission prompts need cmux events, and only Claude's main agent is covered, not its subagents. If you approve a slow command in the terminal, the request stays listed until the command finishes.
- The cmux layout file is saved by cmux periodically, so a brand-new workspace can take a moment to appear.
- Only the last ~1.5 MB of each session log is read. Very long sessions can lose an old title; a newer one usually replaces it.
- Questions found inside a message are a heuristic: sentences ending in "?" near the end of the agent's final message.
- Codex sessions aren't connected to cmux's own Feed until you run `cmux hooks setup --agent codex`. The board doesn't need that, because it reads Codex's logs directly.
