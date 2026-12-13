---
name: Agent Board
description: A local departure board for every cmux project, showing where each one stands and which agent is waiting on you.
colors:
  alert-yellow: "#ffd400"
  alert-ink: "#0b0d10"
  alert-tint: "#fff4bf"
  panel: "#e6e8eb"
  surface: "#ffffff"
  ink: "#0b0d10"
  ink-2: "#2a2f35"
  steel: "#5a6067"
  rule: "#cfd3d8"
  rule-strong: "#0b0d10"
  scan: "#0b0d10"
  scan-ink: "#f4f5f6"
  scrim: "rgb(11 13 16 / 0.36)"
  focus: "#0b0d10"
  panel-dark: "#15191e"
  surface-dark: "#1c2127"
  ink-dark: "#e8eaed"
  ink-2-dark: "#c3c8ce"
  steel-dark: "#939aa3"
  rule-dark: "#2e353d"
  rule-strong-dark: "#e8eaed"
  scan-dark: "#0b0d10"
  scan-ink-dark: "#e8eaed"
  scrim-dark: "rgb(0 0 0 / 0.5)"
  focus-dark: "#ffd400"
typography:
  display:
    fontFamily: "'Barlow Condensed', 'Arial Narrow', sans-serif"
    fontSize: "clamp(34px, 6vw, 48px)"
    fontWeight: 600
    lineHeight: 0.92
    letterSpacing: "0.02em"
  headline:
    fontFamily: "'Barlow Condensed', 'Arial Narrow', sans-serif"
    fontSize: "26px"
    fontWeight: 600
    lineHeight: 1
    letterSpacing: "0.06em"
  figure:
    fontFamily: "'Barlow Condensed', 'Arial Narrow', sans-serif"
    fontSize: "26px"
    fontWeight: 600
    lineHeight: 0.9
    letterSpacing: "0.02em"
  title:
    fontFamily: "'Barlow Condensed', 'Arial Narrow', sans-serif"
    fontSize: "21px"
    fontWeight: 600
    lineHeight: 1.05
    letterSpacing: "0.03em"
  title-sm:
    fontFamily: "'Barlow Condensed', 'Arial Narrow', sans-serif"
    fontSize: "18px"
    fontWeight: 600
    lineHeight: 1
    letterSpacing: "0.04em"
  body:
    fontFamily: "'Barlow', system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.45
    fontFeature: "'tnum' 1"
  body-strong:
    fontFamily: "'Barlow', system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 500
    lineHeight: 1.42
  body-sm:
    fontFamily: "'Barlow', system-ui, sans-serif"
    fontSize: "12px"
    fontWeight: 400
    lineHeight: 1.3
  clock:
    fontFamily: "'JetBrains Mono', ui-monospace, 'SF Mono', Menlo, monospace"
    fontSize: "22px"
    fontWeight: 500
    lineHeight: 1
    letterSpacing: "0.04em"
  data:
    fontFamily: "'JetBrains Mono', ui-monospace, 'SF Mono', Menlo, monospace"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "0.01em"
  data-sm:
    fontFamily: "'JetBrains Mono', ui-monospace, 'SF Mono', Menlo, monospace"
    fontSize: "12px"
    fontWeight: 400
    lineHeight: 1.3
  button:
    fontFamily: "'JetBrains Mono', ui-monospace, 'SF Mono', Menlo, monospace"
    fontSize: "12px"
    fontWeight: 500
    lineHeight: 1
    letterSpacing: "0.1em"
  label:
    fontFamily: "'JetBrains Mono', ui-monospace, 'SF Mono', Menlo, monospace"
    fontSize: "11px"
    fontWeight: 500
    lineHeight: 1
    letterSpacing: "0.12em"
  chip:
    fontFamily: "'JetBrains Mono', ui-monospace, 'SF Mono', Menlo, monospace"
    fontSize: "11px"
    fontWeight: 500
    lineHeight: 1
    letterSpacing: "0.08em"
rounded:
  none: "0px"
  hair: "1px"
  sm: "2px"
spacing:
  hair: "2px"
  2xs: "4px"
  xs: "6px"
  sm: "8px"
  row-y: "10px"
  md: "12px"
  cell: "14px"
  lg: "16px"
  xl: "20px"
  2xl: "24px"
  3xl: "32px"
  4xl: "48px"
  gutter: "clamp(16px, 2.4vw, 32px)"
components:
  button:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    typography: "{typography.button}"
    rounded: "{rounded.sm}"
    padding: "0 14px"
    height: "36px"
  button-hover:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.surface}"
  button-primary:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.surface}"
    typography: "{typography.button}"
    rounded: "{rounded.sm}"
    padding: "0 14px"
    height: "36px"
  button-primary-hover:
    backgroundColor: "{colors.alert-yellow}"
    textColor: "{colors.alert-ink}"
  button-primary-dark:
    backgroundColor: "{colors.ink-dark}"
    textColor: "{colors.panel-dark}"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    typography: "{typography.button}"
    rounded: "{rounded.sm}"
    padding: "0 14px"
    height: "36px"
  button-text:
    backgroundColor: "transparent"
    textColor: "{colors.steel}"
    typography: "{typography.button}"
    padding: "4px 0"
  field:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.data}"
    rounded: "{rounded.sm}"
    padding: "0 8px 0 12px"
    height: "36px"
  chip-wait:
    backgroundColor: "{colors.alert-yellow}"
    textColor: "{colors.alert-ink}"
    typography: "{typography.chip}"
    rounded: "{rounded.sm}"
    padding: "0 7px"
    height: "22px"
  chip-run:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.surface}"
    typography: "{typography.chip}"
    rounded: "{rounded.sm}"
    padding: "0 7px"
    height: "22px"
  chip-run-dark:
    backgroundColor: "{colors.scan-dark}"
    textColor: "{colors.ink-dark}"
  chip-move:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    typography: "{typography.chip}"
    rounded: "{rounded.sm}"
    padding: "0 7px"
    height: "22px"
  chip-park:
    backgroundColor: "transparent"
    textColor: "{colors.steel}"
    typography: "{typography.chip}"
    rounded: "{rounded.sm}"
    padding: "0 7px"
    height: "22px"
  chip-line:
    backgroundColor: "transparent"
    textColor: "{colors.ink-2}"
    typography: "{typography.chip}"
    rounded: "{rounded.sm}"
    padding: "0 7px"
    height: "22px"
  row:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    padding: "10px 20px"
  row-changed:
    backgroundColor: "{colors.alert-tint}"
    textColor: "{colors.ink}"
  row-changed-dark:
    backgroundColor: "{colors.surface-dark}"
    textColor: "{colors.alert-yellow}"
  flag-new:
    backgroundColor: "transparent"
    textColor: "{colors.steel}"
    rounded: "{rounded.none}"
    padding: "2px 5px"
  tally-hot:
    backgroundColor: "{colors.alert-yellow}"
    textColor: "{colors.alert-ink}"
    typography: "{typography.figure}"
    rounded: "{rounded.none}"
    padding: "1px 6px 0"
  notice:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.body-strong}"
    rounded: "{rounded.sm}"
    padding: "12px 16px"
  notice-icon:
    backgroundColor: "{colors.alert-yellow}"
    textColor: "{colors.alert-ink}"
    width: "56px"
  slip:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.sm}"
    padding: "12px 14px 14px"
  pass:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    padding: "22px 28px 0 32px"
    width: "min(580px, 100vw)"
  scan-block:
    backgroundColor: "{colors.scan}"
    textColor: "{colors.scan-ink}"
    typography: "{typography.data-sm}"
    rounded: "{rounded.sm}"
    padding: "12px 14px"
  theme-toggle:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.steel}"
    typography: "{typography.label}"
    rounded: "{rounded.sm}"
    padding: "2px"
  theme-toggle-active:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.surface}"
    rounded: "{rounded.hair}"
    padding: "0 12px"
    height: "30px"
  toast:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.surface}"
    typography: "{typography.button}"
    rounded: "{rounded.none}"
    padding: "11px 16px"
---

# Design System: Agent Board

## Overview

**Creative North Star: "The Gate Board"**

The board is an airport departure board for projects, and the project detail is the boarding pass you tear off it. Every project is a flight: it keeps its row, ranks by last activity, and when it changes it moves in place and stays lit until you have seen it. The page reads like signage, not like an app: condensed capitals for names, monospaced tabular figures for times and branches, and one plain sentence per row saying where the project stands.

The material is ink on grey panel with white board surfaces, separated by 1px rules. Nothing floats; nothing glows. A single yellow is the board's lamp: it lights what wants you, what changed since you looked, and what you are about to act on. Density is high on purpose, about ten rows in the first viewport at full width, because the owner reads the board in one pass and in a narrow cmux pane between tasks.

Light is the default and the canonical theme. Dark slate exists only behind the explicit Light/Dark toggle; the system never switches on its own. The rejected look is the kanban of rounded cards with coloured accent bars, and the dark, glowing dashboard.

**Key Characteristics:**
- One ranked list, not columns of cards; rows keep identity and slide when they rerank.
- Three type voices with fixed jobs: signage caps, machine mono, human sentence.
- One alert hue (yellow) on a neutral ink/steel/panel ground.
- 1px rules, 0–2px corners, no elevation except the boarding pass.
- Motion is mechanical: hard two-step blinks, a single eased slide, no glow or bounce.

## Colors

A neutral departure-board palette of ink, steel and panel grey, with one sodium-yellow lamp.

### Primary
- **Lamp Yellow** (alert-yellow): the only hue. Fills the "Waiting" chip, the request count in the tally and pass segments, the running lamp, the offline feed flag and the logo's lit bar. Ordinary unread changes use a neutral outlined NEW marker, with no row flash. In interaction it appears only as a response: primary-button hover fill, link and project-name hover underline, the scan block's hover outline, text selection, and the dark theme's focus ring. The resume command's COPY cue is set in yellow at rest because the scan block is itself the act-here target. Lamp Yellow is identical in both themes, always paired with alert-ink text.
- **Lamp Tint** (alert-tint): reserved for attention surfaces; ordinary changed rows remain neutral.

### Neutral
- **Signal Ink** (ink): text, strong rules (rule-strong), primary-button fill, the running chip, the toast, the light focus ring, and the scan block's ground (scan).
- **Second Ink** (ink-2): secondary data such as branches, agent counts, option tags, and expanded markdown.
- **Steel** (steel): labels, column heads, timestamps, subtitles, placeholders, inactive toggle segments. The darkest grey that still reads as "quiet"; it holds 4.5:1 or better on surface and panel.
- **Panel Grey** (panel): the page ground behind every board surface; also the parked rule's band and code backgrounds in markdown.
- **Board White** (surface): the board, slips, notice, pass, fields and top bar.
- **Hairline** (rule): every 1px divider and outline at rest.
- **Scan Paper** (scan-ink): command text on the scan block.
- **Scrim** (scrim): the veil behind the open pass.

### Dark slate (explicit toggle only)
- **Slate Panel** (panel-dark) and **Slate Board** (surface-dark) replace panel and surface; **Pale Ink** (ink-dark), **Pale Second Ink** (ink-2-dark), **Pale Steel** (steel-dark), **Slate Hairline** (rule-dark) and a light **rule-strong-dark** invert the neutrals. The scan block keeps its near-black ground (scan-dark) so it still reads as a ticket. Focus switches to yellow (focus-dark). Ink-filled controls (primary button, active toggle segment, hover fill, toast) take Slate Panel as their text colour.

### Named Rules
**The One Lamp Rule.** Yellow is the only hue in the system. It marks attention (waiting, changed, offline), the board's lit signals, and the instant of interaction. It never tints a surface for decoration, and no second accent colour is ever introduced.

**The Lit-Until-Seen Rule.** A changed row keeps a neutral outlined NEW marker until opened or marked seen. Names and timestamps retain their normal ink color. Filled yellow emphasizes explicit input requests, while possible follow-ups use neutral outlined labels.

## Typography

**Display / Signage Font:** Barlow Condensed 500/600 (with 'Arial Narrow', sans-serif)
**Body Font:** Barlow 400/500 (with system-ui, sans-serif), including a latin-ext subset for accented project text
**Label / Data Font:** JetBrains Mono 400/500 (with ui-monospace, 'SF Mono', Menlo, monospace)

All three are self-hosted woff2 with `font-display: swap`; the signage 600, body 400 and mono 400 files are preloaded. The body sets tabular figures on by default.

**Character:** Condensed signage capitals give the board its departure-hall voice; the mono is the machine reading out times, branches, counts and commands; Barlow carries the one human sentence per row.

### Hierarchy
- **Display** (600, clamp 34–48px, 0.92 line-height, uppercase): the project name on the boarding pass only.
- **Headline** (600, 26px, uppercase, 0.06em): the "Agent Board" wordmark.
- **Figure** (600, 26px, 0.9 line-height): tally and pass-segment numbers. Drops to 22px under 760px.
- **Title** (600, 21px, uppercase, 0.03em): project names in rows and the "Waiting on you" heading (0.05em). Session titles on the pass use the same face at 20px in mixed case.
- **Title Small** (600, 18px, uppercase): project name on a question slip; the notice strip's project name at 17px.
- **Body** (400, 15px, 1.35–1.5): the "where it stands" sentence, clamped to two lines on the board and capped at 78ch. Markdown expansions use 14px/1.5.
- **Body Strong** (500, 15px, 1.42): questions on slips and the notice line.
- **Body Small** (400, 12px): row subtitles.
- **Clock** (mono 500, 22px): the live clock; 18px on narrow panes.
- **Data** (mono 400, 13px / 12px): times, branches, agent counts, paths, commands, ages.
- **Button** (mono 500, 12px, uppercase, 0.1em): every button label.
- **Label** (mono 500, 11px, uppercase, 0.12–0.14em, steel): column heads, tally terms, field labels on the pass and in sessions.
- **Chip** (mono 500, 11px, uppercase, 0.08em): status and tag chips.

### Named Rules
**The Three Voices Rule.** Names and counts speak in condensed capitals; anything a machine produced (time, branch, path, count label, command, button) speaks in mono; only the human-readable status sentence and questions use Barlow. Never mix a voice into another's job.

**The Caption-a-Value Rule.** Mono uppercase labels exist to caption a value beside or below them (a tally figure, a pass segment, a session field). They never stand alone above a headline as decoration.

## Layout

A fluid page with a responsive side gutter (gutter: 16px at narrow widths, 2.4vw, capped at 32px). The top bar is a three-part grid (identity, centred tally, theme toggle and clock) on Board White with a hairline underneath. Below it, a controls row (filter, look-back select, mark-all-seen), then the notice strip, then the main layout.

At 1320px and wider, the main layout is two columns: the board (at least 880px after gutters) and a 360px Requests queue. Below this width, Projects / Requests controls switch the main region while preserving scroll positions. Header feed status remains visible at every width.

The board uses container queries. At 1100px board width it displays Project, Status, Where it stands, Branch, Agents, Last; below 1100px Agents disappears; below 880px Branch disappears; below 640px rows stack name/time, status, and summary/provenance. Desktop summaries retain at least 280px where the full metadata grid is enabled. Rows have a 64px minimum height, 10px vertical padding, and grow with content. Summary body is 15px/1.45, clamped to two lines; source session and possible-follow-up count are quiet 12px text.

A compact request summary replaces the duplicated full-question banner. Explicit requests sort before inferred follow-ups, oldest first within each group. The project board stays recent-first, deferring movement under pointer or keyboard interaction.

Spacing is a tight 2/4/6/8/10/12/14/16/20/24/32/48 rhythm. Row padding is 10px vertical; slips and the scan block use 12px by 14px; sections are separated by 16px; the page ends with 48px of bottom padding.

**The Columns-Drop-By-Priority Rule.** At narrower widths, remove whole columns in reverse importance (agents, then the header, then subtitles) rather than shrinking type or wrapping cells. The project name, status, sentence and time always survive.

## Elevation & Depth

The board is flat. Depth comes from tonal layering (white boards on grey panel) and from rule weight: hairline rules separate peers, and an ink-weight rule (rule-strong) marks a structural edge such as the column header's underline, the parked rule, the slips column heading and the top of the pass body. Chips draw their outline as a 1px inset ring so they keep a fixed 22px height; that is a border, not elevation.

### Shadow Vocabulary
- **Torn pass** (`box-shadow: -18px 0 40px -12px rgb(0 0 0 / 0.25)`): the only cast shadow in the system, on the boarding pass as it slides over the board behind a scrim.

### Named Rules
**The Flat Board Rule.** Nothing on the board casts a shadow. The boarding pass is the one object that leaves the board, so it is the one object with a shadow.

## Shapes

Corners are nearly square: 2px on buttons, fields, chips, the notice, slips, the board and the scan block; 1px on the active theme segment inside its 2px track. Alert flags that behave like painted board signage (the NEW flag, the hot tally figure, the offline feed flag, the toast) are fully square. Dividers are 1px solid; separators inside one card (between questions on a slip, between session stubs on the pass) are 1px dashed, like the perforations on a ticket.

The boarding pass carries the system's one silhouette: a perforated tear-off left edge, a column of 4px half-holes every 18px cut by a CSS mask. The logo mark and favicon are a six-bar split-flap block with one bar lit yellow.

**The Hairline Rule.** Every edge is a 1px line in Hairline or Signal Ink. No thick borders, no coloured side bars, and no corners rounder than 2px.

## Components

### Buttons
Mono caps on a 36px bar, tactile like a board key.
- **Shape:** gently squared (2px), 36px tall, 14px side padding, 8px gap for a 14px inline icon.
- **Default:** transparent with a Signal Ink outline; hover fills ink with Board White text (Slate Panel text in dark).
- **Primary:** ink fill with Board White text; hover switches to Lamp Yellow with alert-ink text. Used for "Open in cmux".
- **Ghost:** outline in Hairline instead of ink; same hover as default. Used for "Mark all seen" and "Show more sessions".
- **Text:** borderless steel caps; hover turns ink and underlines. Used for Dismiss/Restore and the dismissed-toggle.
- **Transitions:** background and colour over 120ms.

### Chips
Fixed 22px tags in mono caps, 7px side padding, 2px corners.
- **Waiting:** Lamp Yellow fill with alert-ink text; shows a count when more than one question waits.
- **Running:** ink fill, Board White text, preceded by a 6px square yellow lamp that blinks in two hard steps every 1.2s. In dark it sits on the near-black scan ground with a light inset ring.
- **Your move:** transparent with a Signal Ink inset ring.
- **Parked / Idle / Interrupted:** steel text with a Hairline ring.
- **Line (tag):** Second Ink text with a Hairline ring; used for agent, question kind, branch, pane and folder tags on slips and the pass.

### Board row
The core unit: a full-width button in the six-column grid, 10px by 20px, separated by hairlines.
- **Name** in Title caps with an optional Body Small subtitle; **status** chip; **sentence** in Body clamped to two lines; **branch** in Data with a bold asterisk when dirty; **agents** as "Claude ×n / Codex ×n"; **last** as board time over a small steel age, right-aligned.
- **Hover:** background mixes 55% panel into surface over 160ms.
- **Changed:** Lamp Tint background and a square NEW flag before the time; hover deepens toward 30% yellow. On arrival it flashes full yellow for the first 30% of 1.4s, then settles. In dark the tint is dropped and the name and time turn yellow instead.
- **Rerank:** rows keep identity; a row that moved slides from its old position over 520ms on the ease-out curve (FLIP). Skipped under reduced motion.
- **Parked:** parked projects collapse under a full-width rule on Panel Grey with a "Parked · n" label and a "Quiet for 3+ days. Show" toggle; expanded parked rows sit visibly quieter than live ones.

### Notice strip
The newest waiting question, full width above the board. A 56px Lamp Yellow block with a 22px stroked alert icon, then the project name in signage caps followed by the question in Body Strong, a steel mono meta line (agent · kind · age · n more waiting), and an arrow that nudges 3px right on hover. Outline is Hairline, ink on hover. Under 760px the icon block narrows to 44px and the line wraps to two lines.

### Question slip
A Board White card in the "Waiting on you" column. A head strip (project name in Title Small caps, agent and kind line chips, steel age) over a hairline; a body with the session title in steel mono, the questions in Body Strong separated by dashed rules, optional answer options as 1px-outlined mono tags, collapsible "The plan" / "Full message" disclosures (mono caps with a chevron that rotates 90° over 160ms), and an action row: Open in cmux (primary), Copy resume (default), Dismiss (text, pushed right).

### Boarding pass
The project detail, torn off the board: a fixed right-side panel (580px wide, full width on narrower panes) that slides in over 340ms on the ease-out curve behind a 200ms scrim fade, with the perforated left edge and the system's one shadow.
- **Route:** project name in Display, path in steel mono beneath, an arrow, then the branch in 20px mono (with "clean" or "uncommitted changes" under it), closed by a hairline.
- **Segments:** four equal cells divided by hairlines (Sessions, Waiting, Running, Last), each a Label over a Figure; the Waiting figure turns into a yellow flag when non-zero.
- **Actions:** Open in cmux, Copy cd, and localhost port links pushed right.
- **Stubs:** one per session, separated by dashed rules: agent label, status chip and time in a head strip, the session title in 20px signage, line chips, then labelled fields (a yellow 8px square marks "Waiting on you"), and the scan block last.

### Scan block
The resume command is your ticket back in. A full-width near-black block (scan ground in both themes) with the command in 12px mono on Scan Paper and a yellow "COPY" cue in mono caps; the cursor is `copy`, and hover draws a 2px Lamp Yellow outline. Clicking copies and raises the toast.

### Segmented theme toggle
Two mono-caps segments (Light, Dark) in a 2px-radius Hairline track with 2px inner padding. Segments are 30px tall with 1px corners; the pressed one fills ink with Board White text (Slate Panel text in dark), the other stays steel. State is exposed with `aria-pressed`.

### Fields
36px Board White boxes with a Hairline outline that turns ink on focus-within; mono 13px input text. The filter carries an uppercase steel placeholder and a `/` key hint; the look-back select carries a "Look back" Label.

### Toast
A square ink bar centred 24px from the bottom with mono 12px Board White text; it rises 16px and fades in over 200–300ms.

## Do's and Don'ts

### Do:
- **Do** keep every project on one ranked board; let rows slide to their new rank rather than re-rendering in place.
- **Do** reserve Lamp Yellow for attention, the board's lamps, and the moment of interaction (The One Lamp Rule).
- **Do** set times, branches, paths, counts and commands in JetBrains Mono with tabular figures, and project names in Barlow Condensed caps.
- **Do** separate with 1px rules: Hairline between peers, Signal Ink at structural edges, dashed inside a card.
- **Do** keep corners at 0–2px and alert flags square.
- **Do** ship light as the default and offer dark slate only through the explicit toggle.
- **Do** honour reduced motion: the lamp, flash, FLIP slide and pass slide all stop.

### Don't:
- **Don't** build rounded cards with coloured accent bars, or split projects into kanban columns.
- **Don't** introduce a second accent hue, gradients, or tinted surfaces that are not a state.
- **Don't** add glow, soft pulses or bounce; the lamp blinks in two hard steps.
- **Don't** cast shadows on anything except the boarding pass.
- **Don't** switch to dark automatically from the OS setting; the owner chooses dark explicitly.
- **Don't** put mono caps labels above headings as decoration; labels caption values.

## Reliability and accessibility contract (2026-11-10)

The feed has loading, live, offline-with-last-success, and Retry states. All survive narrow widths. Source availability warnings name unavailable local roots. Initial failures never show a healthy empty board.

Requests counts include locally hidden requests; the queue shows hidden and possible-follow-up counts separately. Running sessions are counted independently of project status. Search empties describe their filter scope.

Keyed DOM patching preserves controls, selection where nodes remain, disclosures, and drawer scroll through polling. The dialog makes background content inert, contains Tab, closes with Escape, and restores focus. The search shortcut is inactive while the modal is open. Positional row motion is 160ms ease-out, disabled under reduced motion; ordinary changed rows never blink.
