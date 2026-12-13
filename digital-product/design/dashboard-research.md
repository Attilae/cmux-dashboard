# Agent Board: dashboard research and current-design comparison

Date: 2026-11-09. Scope: product understanding, desk research, current UI review, and recommendations. No production implementation.

## Conclusion

Keep the departure board. Improve the reliability and hierarchy of its signals before changing its visual identity. Agent Board is a personal operational overview for a developer supervising several coding agents across cmux workspaces. Its central promise is recovering project context in seconds, then finding the session that needs a response.

**Register:** design serves the product. **Design read:** a compact, calm project board with a deliberate attention signal and progressive disclosure into sessions.

## Evidence and limits

- **Observed in repository:** PRODUCT.md, DESIGN.md, README.md, public/index.html, public/app.js, public/styles.css, server.js, and state/question processing. CodeGraph initialized during this review: 9 files, 165 nodes, 469 edges.
- **Observed in rendered UI:** existing Chrome tab at localhost:4317, wide desktop, existing dark theme and 3-day lookback. Snapshot showed 20 projects, 35 sessions, five waiting bundles, eight unfolded project rows, and twelve parked projects. These are a momentary snapshot, not product metrics.
- **Observed externally:** official documentation for Linear Inbox, Carbon tables, Grafana dashboards, and GitHub Actions, linked below. These are pattern references, not a pixel-level competitor audit or evidence that this owner prefers their styling.
- **Inferred:** attention competition and ambiguity increase scanning effort. No user study measured this cost.
- **Assumed:** the current single-owner, local-only, dependency-free scope and project-first hierarchy remain binding.
- **Not validated:** narrow rendered view, light rendered view, reduced-motion rendering, complete keyboard/screen-reader journey, or contrast measurements. Responsive findings below are source-backed calculations, not observed overflow.

This is a limited formative review, not visual release approval. ⚠️ DEGRADED: rendered taste review and deterministic findings were synthesized in one review context; no independent visual assessment or complete two-viewport audit was performed.

## What the product is about

The owner alternates between deliberate whole-project review and brief glances from a narrow browser pane beside a terminal. The object hierarchy is **workspace/project → agent session → summary/request/message**. Multiple sessions can be running, idle, or asking questions inside the same project.

The dashboard reads existing cmux layout and Claude/Codex log files. It derives state instead of requiring manual updates. It can open a workspace, copy a resume command, show session detail, and locally hide questions; it does not answer agents or manage their work.

Three inferred jobs:

1. When returning after switching tasks, understand what each project was last doing without opening every terminal.
2. When an agent needs input, identify the request and its session, inspect enough context, and resume in the right place.
3. When looking between tasks, distinguish new information, ongoing work, and stale data without being interrupted by routine updates.

The real alternatives are scanning terminal tabs, rereading conversations, and maintaining a separate tracker. A chart-heavy analytics dashboard would address a different job: this product has no historical performance dataset or established need for throughput charts.

## Research comparisons

| Reference | Documented pattern | Current design comparison | Adaptation and trade-off |
| --- | --- | --- | --- |
| [Linear Inbox](https://linear.app/docs/inbox) | Separates priority notifications from other updates; supports read state, filtering, and keyboard navigation. | Agent Board already has persistent changed markers and a question list, but inferred follow-ups and explicit requests receive the same project-level urgency. | Separate confirmed requests from possible follow-ups. Keep project review as the default instead of replacing it with an inbox. |
| [Carbon data table guidelines](https://www.carbondesignsystem.com/building-blocks/core/components/data-table/guidelines) | Tables organize comparable resources; toolbar search and filters support finding an item; expansion discloses detail. | Dense project rows and a detail drawer already fit the data. Fixed metadata columns compete with the primary summary as space shrinks. | Adapt columns to board width and protect summary space. Borrow structure, without adding Carbon dependencies or replacing the existing typography. |
| [Grafana dashboard best practices](https://grafana.com/docs/grafana/latest/visualizations/dashboards/build-dashboards/best-practices/) | Advocates an explicit monitoring strategy and hierarchical drill-down. | Project → session → message is a useful hierarchy. A successful poll currently says little about the freshness or certainty of an individual session. | Make feed health and evidence provenance legible. Retain the operational hierarchy; infrastructure metrics are not relevant here. |
| [GitHub Actions run history](https://docs.github.com/en/actions/monitoring-and-troubleshooting-workflows/monitoring-workflows/viewing-workflow-run-history) | Run lists lead to summaries and job/step logs. | Project rows already lead to session evidence, but aggregate project status and the latest-session summary can describe different sessions. | Name the source session and expose the specific waiting session from its request. Do not imply that opening a workspace selects the exact agent pane. |

These references support a **dense resource list + request queue + session detail** architecture. They do not justify a permanent navigation sidebar, kanban, decorative metric cards, or a new design system.

## What already works

- The wide rendered board makes project names easy to scan and gives summaries the largest column.
- Condensed names, plain-language summaries, and monospaced metadata have distinct roles.
- Neutral surfaces, square geometry, and one accent make the interface recognizable without decorative imagery.
- Parked projects collapse; sessions and full messages are progressively disclosed.
- Local assets, explicit themes, persisted preferences, and derived data fit the operating context.
- Existing implementation preserves board focus by project key, drawer scroll/disclosures, and provides reduced-motion styles and copy/focus error feedback. Extend these mechanisms rather than rebuilding everything.

## Findings: before, after, why

P1 = high priority reliability/access issue; P2 = task friction; P3 = refinement. Code locations refer to the reviewed working tree.

| ID / severity / evidence | Before | After | Why |
| --- | --- | --- | --- |
| F1 · P1 · code | Under 760px, `.feed` is hidden (`public/styles.css:600`); fetch failure feedback uses that feed (`public/app.js:240`). | Keep last successful refresh and offline status visible at every width, with Retry. | A narrow-pane user must distinguish current state from retained stale data. |
| F2 · P1 · code | `generatedAt` changes every response (`lib/state.js:273`), defeating whole-response comparison (`public/app.js:234`). Questions and drawer replace HTML on polling. | Compare meaningful content and patch stable keyed elements; preserve focused control and disclosure state. | A five-second refresh must not disrupt reading or keyboard action. Focus loss is a source-backed risk, not a reproduced keyboard test. |
| F3 · P2 · code | Hidden questions are excluded from tally/notice, while rows and detail still show raw Waiting state (`openQuestions`, `renderTally`, `rowHtml`, `renderPass`). | Distinguish pending input from locally hidden notifications; use explicit count units and a hidden count. | Hiding a notice does not answer an agent. Consistent terminology prevents apparent contradictions. |
| F4 · P2 · code/calculation | At 1280px, 400px sidebar plus gaps/gutters leaves roughly 803px for the board; fixed columns, padding, and gaps consume about 694px. | Drop metadata based on board width; allocate at least 280px to desktop summaries before enabling the split. | The primary question, where work stands, should not be squeezed into about 109px by secondary fields. Render verification remains required. |
| F5 · P2 · rendered + code | A vague heuristic follow-up was promoted in the large notice above a concrete input request. `sessionStatus` treats explicit pending and question-mark extraction alike. | Label evidence as explicit request or possible follow-up; prioritize explicit requests. | The interface should express the certainty of its inference. Explicit request does not necessarily mean all work has stopped. |
| F6 · P2 · rendered + code | Many names, NEW tags, waiting badges, and the notice compete in yellow. | Keep filled yellow for input requests; use quieter outlined NEW markers and neutral names for ordinary unread changes. | One hue can remain while emphasis communicates different levels of attention. This proposes an intentional revision to DESIGN.md's Lit-Until-Seen rule. |
| F7 · P2 · code | Running tally counts projects whose aggregate column is working; a project with both waiting and working sessions is omitted (`renderTally:269`). | Count active sessions independently and label the unit. Show mixed-state detail. | Waiting and working can coexist; a single project status cannot represent both counts. |
| F8 · P2 · code | Filtered requests can show “Nothing waiting” while the global notice/count still show requests (`renderQuestions:386`). | Say “No requests match this filter” and provide Clear filter; label global and filtered scope. | A local empty result should not imply that all work is clear. |
| F9 · P3 · rendered + code | The summary comes from the latest session, but Waiting can come from another session (`lib/state.js:219`). | Add “Latest: [agent/session]” context and “[count] other sessions need input” when applicable. | Preserve the latest-work summary while explaining why the project also needs attention. |

**Verdict: NOT READY for a design-quality sign-off.** Preserve the overall direction; address F1/F2 and validate narrow behavior before claiming the dashboard reliably supports its primary context. This is not a measured usability score.

## Recommended direction

Keep the project overview first, recent-first by default. Add small workflow filters: All, Needs input, Running, Changed. They filter the overview; they do not create new destinations. Let the owner reach requests directly on narrow panes through a visible “Requests (N)” control, rather than scrolling past every project.

Replace the large duplicated question notice with a compact request summary linking to the queue. On wide screens, show the queue beside the board only when both retain useful width. In the drawer, put the selected request/session first, with full messages collapsed and resume/open actions close to that context.

Retain Barlow, Barlow Condensed, JetBrains Mono, the existing neutral palettes, 0–2px corners, and self-hosted fonts. Preserve explicit light/dark selection and light default. The visual change is stronger emphasis discipline, not a reskin.

See [the implementation plan](../../design-plans/dashboard-improvements.md) for sequence, file ownership, state behavior, and acceptance criteria.
