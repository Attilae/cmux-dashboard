---
version: 1
slug: "public-index-html"
primary_target: "public/index.html"
related_targets: ["public/styles.css","public/app.js"]
---

# Agent Board (public/index.html)

Scope: the whole board page and its project pass panel. Visitor mode: Operate.
Audience and job: the owner, glancing from a narrow cmux pane or reviewing in a full window, needs to recall where each project stands and see which agents wait on them.
Constraints: vanilla HTML/CSS/JS, no dependencies, fonts self-hosted, local only. Light by default (user rejected the dark glowy look); dark slate only by explicit toggle.

## Direction contract

THESIS: The board is an airport departure board for projects. Rows keep identity, rank by last activity, and a row that changed moves in place and stays lit yellow until you've seen it. Refuses the kanban of rounded cards with colored accent bars.

OWN-WORLD: Panel grey #E6E8EB ground, white #FFFFFF board surface, ink #0B0D10, steel #6B7178, one alert yellow #FFD400 reserved for "waiting on you" and "changed". Condensed signage caps (Barlow Condensed) for project names and column heads, tabular mono (JetBrains Mono) for times, branches, counts and commands, Barlow for the where-it-stands sentence. 1px rules only, near-zero radius, no shadows except the pass.

STORY: You open it, read down one ranked board, and know where each project stands from one sentence per row. Yellow tells you what wants you. Clicking a row tears off a boarding pass: the project's sessions, and the resume command as the scan block.

FIRST VIEWPORT: Top bar (wordmark, live clock, counts, filter, look-back, theme). Yellow notice strip with the newest waiting question. Then the board: PROJECT · STATUS · WHERE IT STANDS · BRANCH · LAST columns full width, ~10 rows visible. At ≥1280px a "WAITING ON YOU" column of question slips sits right of the board. Parked projects collapse under a "PARKED" rule at the bottom.

FORM: Gate board (vernacular-ephemera-boarding-pass-and-gate-board), dealt challenger, chosen by user over assigned #3 (engineering shift log). Seed 34ab296b. Signature interaction: FLIP rerank with persistent changed state until seen.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
