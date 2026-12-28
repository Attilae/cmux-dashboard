# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
One developer (the owner) who runs many projects at once in cmux, each workspace holding several Claude Code and Codex sessions. They switch between projects often and lose track of where each one was left and which agent is waiting on them. They look at the board both in a narrow cmux browser pane beside their terminals (a glance between tasks) and in a full window (a deliberate review of everything).

## Product Purpose
A local, read-only board over every cmux workspace that answers, per project: where does this stand, and is an agent waiting on me? Success is opening it and, within seconds, remembering where each project was left without opening any terminal.

## Positioning
It reads the agents' own logs (Claude Code recaps, last messages, AskUserQuestion / plan approvals, Codex request_user_input) and cmux's own layout file, so it knows the actual state of each session rather than asking the user to maintain a tracker.

## Operating Context
- Runs as `npm start` on 127.0.0.1:4317, ideally started from a cmux terminal and opened as a cmux browser pane.
- Refreshes on cmux events, with a 5-second poll as fallback; sessions move between states (needs input, running, your move, parked) on their own.
- Actions: open a workspace in cmux, copy a resume command, dismiss a stale question, open a project's session drawer.

## Capabilities and Constraints
- Node 20+, no dependencies, vanilla HTML/CSS/JS in `public/`. Keep it dependency-free.
- Data sources: `~/Library/Application Support/cmux/session-com.cmuxterm.app.json`, `~/.claude/projects/*/*.jsonl`, `~/.codex/sessions/**`.
- "Questions" found inside message text are heuristic (sentences ending in "?").
- "Open in cmux" only works when the server was started inside cmux.

## Evidence on Hand
Real data only: the user's own projects, sessions and questions. No sample data ships.

## Product Principles
1. Where each project stands is the primary read; questions waiting are the second.
2. Glanceable at narrow width, complete at full width.
3. Derived, never maintained: nothing the user has to keep up to date.
4. Local and private: reads files, sends nothing anywhere.

## Implemented interaction contract
- Explicit requests and inferred possible follow-ups are separate. Hidden requests remain part of global pending totals.
- Running-session totals are independent of project-level request status.
- Project rows remain the primary view; narrow panes can switch directly to Requests.
- Polls preserve DOM identity and modal focus; feed failures remain visible at every width.
- Source availability is reported separately from transport freshness. A successful poll does not establish the truth of every inferred session status.
