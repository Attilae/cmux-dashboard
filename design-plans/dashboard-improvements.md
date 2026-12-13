# Agent Board implementation plan

Date: 2026-11-09. Status: implemented on 2026-11-10. See `digital-product/design/implementation-validation.md` for verified behavior and remaining manual validation. Baseline: current working tree; no Git repository/commit available at review time.

Input: [research and comparison](../digital-product/design/dashboard-research.md), PRODUCT.md, DESIGN.md, current implementation. Owner roles below are responsibilities, not a request for concurrent agents.

## Outcome and constraints

The owner can recover project context, identify genuine requests, and resume the correct session while retaining trust in refresh state. Keep Node 20+, vanilla JS/CSS/HTML, no runtime dependencies, local files and localhost delivery, existing read-only agent behavior, and self-hosted assets.

Do not add hosted AI summaries, analytics telemetry, agent reply/approval execution, manual task management, kanban, or charts. Hidden/seen state remains local browser preference. Exact agent-pane navigation is excluded unless separately supported and validated.

## Sequence and file ownership

| Phase | Work and dependencies | Files / owner | Acceptance |
| --- | --- | --- | --- |
| 0 · Baseline | Capture existing overview and drawer at 320, 414, 600, 768, 1024, 1279, 1280, 1440, 1920 CSS px. Include light/dark, long names, reduced motion. Confirm F4 with actual geometry. | Design/QA: local captures and checklist | Recorded baseline; evidence distinguishes actual clipping from calculated compression. |
| 1 · Trust and refresh | F1/F2: retain stale data with visible feed failure; separate successful poll time from content version; keyed updates preserve interaction. | Frontend: `public/app.js`, `public/index.html`, `public/styles.css`; data owner: `lib/state.js` only if adding a content version | Three unchanged polls do not replace focused controls. Drawer scroll/disclosures persist. Failed fetch retains data and shows stale age at 320px. |
| 2 · State semantics | F3/F5/F7/F9: introduce explicit/inferred request evidence, count units, source session, and consistent hidden behavior. Depends on Phase 1. | Data: `lib/state.js`, relevant shaping in `lib/claude.js`, `lib/codex.js`, `lib/text.js`; frontend: `public/app.js` | Explicit and inferred requests visibly differ; a mixed waiting/running project contributes to both appropriate counts. Hiding never changes agent truth. |
| 3 · Responsive hierarchy | F4/F6/F8: board-width column rules; compact request summary; narrow queue access; quieter changed indicators; scope-aware empties. Depends on Phase 2 semantics. | Frontend: `public/index.html`, `public/styles.css`, `public/app.js`; design: `DESIGN.md` | Summary remains readable at split transition; no page overflow at 320px; requests reachable without traversing all rows; no misleading empty-state text. |
| 4 · Session workflow | Preserve selected request/session in drawer; make provenance and resume destination clear; complete keyboard and focus validation. | Frontend: `public/app.js`, `public/styles.css`, `public/index.html` | Request opens its own session context. Tab stays in modal; Escape closes and focus returns. Polling preserves the target. |
| 5 · Verification and docs | Verify synthetic edge cases locally, then run with real logs and owner task trials. Update status definitions and behavior docs. | QA/data/frontend: targeted tests; `README.md`, `PRODUCT.md`, `DESIGN.md` | Checks below pass; no new dependencies or external requests; no private log fixtures committed. |

Implement in this order; phases are independently reviewable. If only one increment is possible, deliver Phase 1 first. Do not bundle a framework rewrite into these changes.

## Proposed state contract

Use stable identifiers already available for projects/sessions; requests need a stable identifier based on source event, session, and request position. Do not identify by display text alone.

- `requestEvidence`: explicit input tool / plan approval / inferred message question. These are evidence categories, not invented probability scores.
- A request bundle is one outstanding request event; multiple options/questions inside it do not become separate badge units. Deduplicate the same event across collectors before counting.
- Header: **Requests** = explicit pending bundles, including hidden; **Running sessions** = active session count regardless of project status; **Projects** = total in current lookback scope. A quieter **Possible follow-ups** count belongs to the queue. Session total can move into detail rather than occupy the primary tally.
- Hiding changes only queue visibility. Queue subtitle: “N requests · H hidden”; restore is available through Show hidden. Retain compatibility with existing dismissed storage keys or explicitly migrate them without deleting seen preferences.
- Project primary status: Needs input when explicit pending exists; otherwise Running when any session is active; otherwise existing recent/parked derivation. Possible follow-ups remain a secondary label. No inference that an explicit question blocks every session.
- Request order: explicit before inferred; oldest unresolved first within each group, stable identifier as tie-break. Project overview remains recent-first. Validate age order with the owner during trials; it is a recommendation, not an observed preference.
- Summary remains latest relevant work, with source agent/session and timestamp. It is an excerpt/recap, not a synthesized cross-session project truth.

## Layout specification

Use existing tokens from DESIGN.md. New values below are proposed layout constraints, not measurements of the current UI.

| Region | Specification |
| --- | --- |
| Header | Compact identity and count strip; clock stays secondary. Visible feed status at every width. Wrap rather than shrink type. |
| Controls | Search, workflow filter, lookback, and changed acknowledgement. Controls 36px high; wrap with 8px gaps on small widths. Search placeholder “Filter projects”. |
| Request summary | One compact text line, minimum 36px high: “N requests need input · View requests”. Wrap naturally; no fixed-height clipping. Do not duplicate a full request above its queue. |
| Main layout | 16px gap. Side queue 360px. Enable two columns only if the board can receive at least 880px after gutters; otherwise stack or use the narrow Requests view. |
| Board >=1100px container | Project, Status, Summary, Branch, Agents, Last; summary minimum 280px. |
| Board 880–1099px | Hide Agents column; remaining grid keeps summary >=280px. |
| Board 640–879px | Hide Branch and Agents; 140px Project, 100px Status, flexible Summary, 64px Last; 12px gaps and 16px horizontal padding. |
| Board <640px | Stack name/time, state, two-line summary, optional provenance. No horizontal table scrolling. Branch/agent detail remains in drawer. |
| Rows | Desktop minimum 64px for two summary lines; 10px vertical padding, 15px/1.45 body. Grow for zoom/long content instead of fixed-height clipping. Narrow padding 14px 16px. |
| Narrow queue | Visible Requests control switches the main content between Projects and Requests, preserving each scroll position and search. Default stays Projects. Returning restores context. |
| Drawer | Existing width `min(580px, 100vw)`; selected session/request above other sessions. Preserve existing fonts, spacing, and only-drawer shadow. |

Scope changes must be explicit: changing search affects both overview and request list; header totals remain global to the chosen lookback and are labeled accordingly. Empty filtered regions offer Clear filter. Keep at least 24px interactive targets and usable spacing; use 36px controls wherever practical.

## Visual and interaction rules

Reuse the existing palette/type/shape tokens; do not introduce a new primitive when existing buttons, chips, rows, and details can express the behavior. Example implementations are `rowHtml`, `renderQuestions`, and `renderPass` in `public/app.js`.

- Yellow filled chip: explicit Needs input. Possible follow-up: neutral outlined chip with text. Changed: persistent outlined NEW marker; neutral project name/time. Update DESIGN.md to document this deliberate narrowing of yellow emphasis.
- Hover uses existing neutral treatment; focus uses existing theme focus token and visible 2px outline. Active workflow filter uses text/pressed state as well as fill. Disabled/unavailable Open in cmux includes a nearby reason and retains Copy resume.
- Poll updates should not reorder a hovered/focused row during activation; defer movement until interaction ends. Content may update in place. Preserve stable sorting ties.
- If motion needs a new value, use a single 160ms ease-out position transition; reduced motion removes positional animation and blinking while retaining textual change markers. Avoid animation on every unchanged poll.
- Native buttons remain keyboard operable. Optional arrow/J/K navigation is deferred until essential focus behavior is proven; retain existing search shortcut.
- Modal drawer: accessible title, `aria-modal`, background inertness, focus containment, Escape, and opener restoration. Confirm existing implementation before adding replacements.
- Request click selects its session; Open in cmux switches only workspace. Copy resume targets that exact session. Opening detail marks seen; hiding a request does not mark it answered.

## Required states and copy

| State | Behavior |
| --- | --- |
| Initial loading | “Reading local sessions…”; do not show zero counts as known facts. |
| First load failure | “Could not read the board. Retry.” No empty-success message. |
| Refreshing with data | Keep current data and focus; update freshness independently of content changes. |
| Stale/offline | “Offline · last updated [relative age]” with Retry. Keep visible in narrow layout; announce transition once. |
| No projects | “No projects found in this lookback.” Offer lookback control and local source guidance. |
| No explicit requests | “No input requests.” Keep possible follow-ups in their own labeled section. |
| Filter has no matches | “No projects match this filter” / “No requests match this filter”; Clear filter. |
| All requests hidden | “All N requests are hidden in this browser. Show hidden.” |
| Source unavailable | Show which local source could not be read, if the collector exposes that evidence; never silently claim a healthy empty feed. Extend collector diagnostics if needed. |
| Copy success/failure | Keep existing status toast and manual-copy fallback; never move focus. |
| Workspace unavailable | Explain that workspace opening is unavailable; preserve session details and resume copy. |
| Session disappears | Keep drawer context with “This session is no longer in the current lookback”; allow Close and avoid redirecting to a different session. |

Normal, hover, focus, active, disabled, loading, error, success, empty, and stale are in scope. New analytics/history views and bulk agent actions are deferred.

## Validation

Existing command: `npm run check` should complete and print derived state without exceptions; it is a smoke check, not an assertion suite. `npm start` serves the actual UI at localhost:4317. Add targeted dependency-free `node:test` cases for state semantics, request identity, and content equality; run with `node --test`. Do not treat screenshots alone as validation of these rules.

Test inputs: zero projects; no requests; only inferred follow-ups; mixed waiting/running sessions; hidden explicit requests; a new request with identical wording; long accented names and branch strings; changed summary while drawer is focused; missing log source; first-fetch failure; failure after success; session removed by lookback; clipboard denial. Use synthetic isolated test fixtures only, never shipped sample data or copied private logs.

Browser acceptance:

1. At 320/414/600/768/1024/1279/1280/1440/1920 CSS px, no unintended horizontal page scrolling; summary and stale feed remain visible. Verify 200% zoom and reduced motion in both themes.
2. Hold focus on a drawer action through three polls; verify the same action remains focused. Preserve expanded full messages, selection where possible, and scroll.
3. Hide one explicit request: global request truth stays consistent and hidden count increases; restore returns the same item. A new event with the same wording must remain visible.
4. A project with one explicit request and one active session counts in Requests and Running sessions. Possible follow-ups do not masquerade as explicit input tools.
5. Keyboard-only open, inspect, copy, close, filter and restore; no background focus in the modal. Screen-reader announcements cover errors and meaningful count transitions without repeating the whole board each poll.
6. Owner trial: five realistic project-context tasks, goal at least four answered correctly within ten seconds; five request-resume tasks, goal at least four correct sessions located within fifteen seconds. These are proposed acceptance targets, not current measured results. Compare against Phase 0 baseline without transmitting logs.

Stop and resolve before shipping if parsing cannot reliably preserve request provenance, changed count units are ambiguous, narrow summaries remain compressed, or poll updates disrupt focus. Revisit the layout threshold after rendered measurement rather than treating the proposed breakpoint as immutable.
