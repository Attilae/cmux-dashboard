import { contentSignature, isExplicit, requestCounts } from './model.js';
import { patchHtml } from './dom.js';
const AGENT_NAME = { claude: 'Claude', codex: 'Codex' };
const KIND_NAME = { choice: 'Question', plan: 'Plan approval', permission: 'Permission', asked: 'Possible follow-up' };
const STATUS = {
  'needs-you': { cls: 'wait', text: 'Needs input' },
  working: { cls: 'run', text: 'Running' },
  'your-move': { cls: 'move', text: 'Your move' },
  parked: { cls: 'park', text: 'Parked' },
};
const POLL_MS = 5000;
const DAY = 86_400_000;
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');

const ICON = {
  alert: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="9.5"/><path d="M12 7v6.5" stroke-linecap="square"/><path d="M12 16.2v.1" stroke-linecap="square" stroke-width="2.6"/></svg>',
  arrow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" aria-hidden="true"><path d="M3 12h17M14 6l6 6-6 6"/></svg>',
  chevron: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>',
  close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  open: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" aria-hidden="true"><path d="M4 4h16v16H4zM4 9h16M9 14l3 3 3-3"/></svg>',
};

const $ = (sel) => document.querySelector(sel);
const els = {
  board: $('#board'),
  parked: $('#parked'),
  tally: $('#tally'),
  notice: $('#notice'),
  questions: $('#questions'),
  filter: $('#filter'),
  days: $('#days'),
  clock: $('#clock'),
  feed: $('#feed'),
  seenAll: $('#seen-all'),
  pass: $('#pass'),
  scrim: $('#scrim'),
  toast: $('#toast'),
  showDismissed: $('#show-dismissed'),
};

const store = {
  get(key, fallback) {
    try {
      const v = localStorage.getItem(key);
      return v == null ? fallback : JSON.parse(v);
    } catch {
      return fallback;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {}
  },
};

let state = null;
let reload = false; // something changed while a load was in flight
let lastJson = '';
let openProject = null;
let opener = null;
let expandedSessions = false;
let showDismissed = false;
let showParked = store.get('showParked', false);
let lastOk = 0;
let offline = false;
let loading = false;
let openSession = null;
let openSnapshot = null;
let activeView = 'projects';
const viewScroll = { projects: 0, requests: 0 };
const workflow = $('#workflow');
workflow.value = store.get('workflow', 'all');
const dismissed = new Set(store.get('dismissed', []));
// What each project looked like when you last looked at it. A row whose state differs stays lit until you open it.
let seen = store.get('seen', null);
const prevSig = new Map();
els.days.value = String(store.get('days', 14));

/* ── helpers ─────────────────────────────────────────── */
function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

function ago(iso) {
  if (!iso) return '';
  const s = Math.max(0, (Date.now() - Date.parse(iso)) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  const d = Math.floor(s / 86400);
  return d === 1 ? 'yesterday' : `${d}d ago`;
}

const pad = (n) => String(n).padStart(2, '0');
const hhmm = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

/** Board time, the way a departure board writes it: 14:31 today, TUE 09:12 this week, OCT 28 before that. */
function boardTime(iso) {
  if (!iso) return '--:--';
  const d = new Date(iso);
  const now = new Date();
  if (d.toDateString() === now.toDateString()) return hhmm(d);
  if (now - d < 6 * DAY) return `${d.toLocaleDateString('en', { weekday: 'short' }).toUpperCase()} ${hhmm(d)}`;
  return d.toLocaleDateString('en', { month: 'short', day: 'numeric' }).toUpperCase();
}

function fullDate(iso) {
  return iso ? new Date(iso).toLocaleString() : '';
}

function shortPath(p) {
  return String(p || '').replace(/^\/Users\/[^/]+/, '~');
}

/** Inline markdown only: bold, code, links. Input is escaped first. */
function inlineMd(s) {
  return esc(s)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noreferrer">$1</a>')
    .replace(/\[([^\]]+)\]\([^)\s]*\)/g, '$1')
    .replace(/(^|[\s(])(https?:\/\/[^\s<)]+)/g, '$1<a href="$2" target="_blank" rel="noreferrer">$2</a>');
}

/** Small, safe markdown for agent messages: paragraphs, lists, code blocks, tables. */
function md(text) {
  if (!text) return '';
  const out = [];
  String(text)
    .split(/```/)
    .forEach((block, i) => {
      if (i % 2 === 1) {
        out.push(`<pre>${esc(block.replace(/^\w*\n/, ''))}</pre>`);
        return;
      }
      for (const para of block.split(/\n\s*\n/)) {
        const t = para.trim();
        if (!t) continue;
        const lines = t.split('\n');
        if (lines.length > 1 && lines.every((l) => l.trim().startsWith('|'))) {
          const cells = (l) => l.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
          const rows = lines.filter((l) => !/^\s*\|?[\s:|-]+\|?\s*$/.test(l)).map(cells);
          const [head, ...body] = rows;
          out.push(
            `<table><thead><tr>${head.map((c) => `<th>${inlineMd(c)}</th>`).join('')}</tr></thead><tbody>${body
              .map((r) => `<tr>${r.map((c) => `<td>${inlineMd(c)}</td>`).join('')}</tr>`)
              .join('')}</tbody></table>`,
          );
        } else if (lines.every((l) => /^\s*([-*]|\d+[.)])\s/.test(l))) {
          out.push(`<p>${lines.map((l) => '– ' + inlineMd(l.replace(/^\s*([-*]|\d+[.)])\s/, ''))).join('<br>')}</p>`);
        } else {
          out.push(`<p>${lines.map((l) => inlineMd(l.replace(/^#+\s*/, ''))).join('<br>')}</p>`);
        }
      }
    });
  return out.join('');
}

function plain(s) {
  return String(s ?? '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/\*\*/g, '')
    .replace(/`/g, '')
    .replace(/(^|\s)>\s+/g, '$1');
}

/** Re-render a container without collapsing the <details> the person opened. */
function keepOpen(container, renderFn) {
  const open = new Set([...container.querySelectorAll('details[data-key][open]')].map((d) => d.dataset.key));
  renderFn();
  for (const d of container.querySelectorAll('details[data-key]')) {
    if (open.has(d.dataset.key)) d.open = true;
  }
}

function toast(msg) {
  els.toast.textContent = msg;
  els.toast.classList.add('show');
  clearTimeout(toast.t);
  toast.t = setTimeout(() => els.toast.classList.remove('show'), 3200);
}

async function copy(text, what = 'Copied') {
  try {
    await navigator.clipboard.writeText(text);
    toast(`${what} to clipboard`);
  } catch {
    toast('Could not copy. Select the text and copy it by hand.');
  }
}

async function focusInCmux(key, panelId) {
  try {
    const res = await fetch('/api/focus', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ key, panelId }),
    });
    const data = await res.json();
    if (!data.ok) toast(data.error || 'cmux did not respond');
    else if (data.pane) toast('Switched cmux to that pane');
    else toast(panelId ? 'That pane is closed. Switched to its workspace' : 'Switched cmux to that workspace');
  } catch {
    toast('The board server is not responding. Is npm start still running?');
  }
}

const projectByKey = (key) => state?.projects.find((p) => p.key === key) || null;

/* ── seen / changed ─────────────────────────────────── */
function signature(p) {
  // While an agent is running its words change every few seconds; only the moment it stops counts as news.
  if (p.column === 'working') return 'working';
  return [p.column, p.counts.questions, (p.standing?.text || '').slice(0, 160)].join('|');
}
function isChanged(p) {
  return !!seen && seen[p.key] !== undefined && seen[p.key] !== signature(p);
}
function markSeen(keys) {
  if (!state) return;
  seen = seen || {};
  for (const p of state.projects) if (!keys || keys.includes(p.key)) seen[p.key] = signature(p);
  store.set('seen', seen);
}
/** First visit: everything counts as seen. After that, a project appearing for the first time counts as changed. */
function rememberNew() {
  if (!seen) return markSeen();
  let dirty = false;
  for (const p of state.projects) {
    if (seen[p.key] !== undefined) continue;
    seen[p.key] = prevSig.size ? '' : signature(p);
    dirty = true;
  }
  if (dirty) store.set('seen', seen);
}

/* ── data ────────────────────────────────────────────── */
function updateFeed() {
  const message = offline
    ? (lastOk ? `Offline · last updated ${ago(new Date(lastOk).toISOString())}` : 'Could not read the board.')
    : (lastOk ? (state?.live ? 'Live · cmux events' : 'Live · checked every 5s') : 'Reading local sessions…');
  if (els.feed.textContent !== message) els.feed.textContent = message;
  els.feed.classList.toggle('off', offline);
  $('#retry').hidden = !offline;
}

async function load() {
  if (loading) { reload = true; return; }
  loading = true;
  reload = false;
  const days = els.days.value;
  try {
    const res = await fetch(`/api/state?days=${days}`, { cache: 'no-store', signal: AbortSignal.timeout(12000) });
    if (!res.ok) throw new Error(res.statusText);
    const next = await res.json();
    if (days !== els.days.value) return;
    const signature = contentSignature(next);
    lastOk = Date.now();
    offline = false;
    if (signature !== lastJson) {
      lastJson = signature;
      state = next;
      // Migrate only currently matching legacy events; future identical wording stays visible.
      for (const q of state.questions) if (q.legacyId && dismissed.has(q.legacyId)) {
        dismissed.add(q.id);
        dismissed.delete(q.legacyId);
      }
      store.set('dismissed', [...dismissed]);
      rememberNew();
      render();
    }
  } catch {
    offline = true;
    if (!state) patchHtml(els.board, '<li class="empty"><strong>Could not read the board.</strong>Use Retry above to read local sessions again.</li>');
  } finally {
    loading = false;
    updateFeed();
    if (reload || days !== els.days.value) load();
  }
}

/* ── rendering ───────────────────────────────────────── */
function matchesFilter(p) {
  const q = els.filter.value.trim().toLowerCase();
  const mode = workflow.value;
  if (mode === 'changed' && !isChanged(p)) return false;
  if (mode === 'working' && !p.counts.working) return false;
  if (mode === 'needs-you' && !p.counts.questions) return false;
  if (!q) return true;
  const hay = [p.name, p.subtitle, p.directory, p.branch, p.standing?.text, ...p.sessions.map((s) => s.title)]
    .join(' ')
    .toLowerCase();
  return hay.includes(q);
}


function render() {
  if (!state) return;
  renderTally();
  renderNotice();
  renderBoard();
  renderQuestions();
  if (openProject) renderPass();
}

function renderTally() {
  const { explicit, followups } = requestCounts(state.questions);
  const running = state.projects.reduce((n, p) => n + p.counts.working, 0);
  patchHtml(els.tally, `
    <div class="${explicit ? 'hot' : ''}"><dt>Requests</dt><dd>${explicit}</dd></div>
    <div><dt>Running sessions</dt><dd>${running}</dd></div>
    <div><dt>Projects</dt><dd>${state.projects.length}</dd></div>`);
  els.tally.title = 'Totals across all projects in this lookback, including hidden requests';
  $('#request-count').textContent = `(${explicit})`;
  document.title = explicit ? `(${explicit}) Agent Board` : 'Agent Board';
}

function renderNotice() {
  const { explicit, followups, hidden } = requestCounts(state.questions, dismissed);
  patchHtml(els.notice, `<button class="request-summary" type="button" data-view="requests">
    <span>${explicit ? `${explicit} ${explicit === 1 ? 'request needs' : 'requests need'} input` : 'No input requests'}${followups ? ` · ${followups} possible follow-ups` : ''}${hidden ? ` · ${hidden} hidden` : ''}</span><span>View requests →</span></button>`);
  const missing = (state.sources || []).filter((source) => !source.available);
  patchHtml($('#source-health'), missing.length ? `<p class="source-warning">Local source unavailable: ${missing.map((source) => `${esc(source.name)} (${esc(source.reason)})`).join(', ')}. Showing available data.</p>` : '');
}

function rowHtml(p) {
  const st = STATUS[p.column];
  const n = p.counts.questions;
  const chip =
    p.column === 'working'
      ? `<span class="chip run"><span class="lamp"></span>Running</span>`
      : `<span class="chip ${st.cls}">${st.text}${p.column === 'needs-you' && n > 1 ? ` ${n}` : ''}</span>`;
  const changed = isChanged(p);
  const sub = p.source === 'other' ? 'not in cmux' : p.subtitle && p.subtitle !== p.name ? p.subtitle : '';
  const stand = p.standing?.text
    ? `<div class="r-stand">${esc(plain(p.standing.text))}</div>`
    : `<div class="r-stand none">No agent activity in the last ${state.lookbackDays} days.</div>`;
  const agents = ['claude', 'codex']
    .filter((a) => p.counts[a])
    .map((a) => `<span>${AGENT_NAME[a]} ×${p.counts[a]}</span>`)
    .join('');
  const flash = changed && prevSig.has(p.key) && prevSig.get(p.key) !== signature(p) ? ' flash' : '';
  return `
    <li data-key="${esc(p.key)}">
      <button class="row${changed ? ' is-changed' : ''}${flash}" type="button" data-open="${esc(p.key)}"
        aria-label="${esc(p.name)}, ${st.text}${changed ? ', changed since you last looked' : ''}">
        <div class="r-name"><strong>${esc(p.name)}</strong>${sub ? `<div class="r-sub">${esc(sub)}</div>` : ''}</div>
        <div class="r-status">${chip}</div>
        <div class="r-context">${stand}${p.standing?.session ? `<div class="r-provenance" title="${esc(p.standing.session)}">Latest: ${AGENT_NAME[p.standing.agent]} · ${esc(p.standing.session)}</div>` : ''}${p.counts.followups ? `<div class="r-provenance">${p.counts.followups} possible follow-up${p.counts.followups === 1 ? '' : 's'}</div>` : ''}${p.counts.questions && p.counts.working ? `<div class="r-provenance">${p.counts.working} session${p.counts.working === 1 ? '' : 's'} also running</div>` : ''}</div>
        <div class="r-branch" title="${esc(p.branch || '')}${p.dirty ? ' (uncommitted changes)' : ''}">${p.branch ? `${esc(p.branch)}${p.dirty ? '<span class="dirty">*</span>' : ''}` : ''}</div>
        <div class="r-agents">${agents}</div>
        <div class="r-last" title="${esc(fullDate(p.lastActivity))}">${changed ? '<span class="new">NEW</span>' : ''}${boardTime(p.lastActivity)}<small>${ago(p.lastActivity)}</small></div>
      </button>
    </li>`;
}

/** Rows keep their identity across refreshes; a row that moved slides from where it was. */
function withFlip(container, renderFn) {
  const before = new Map();
  if (!reduceMotion.matches) {
    for (const li of container.querySelectorAll('li[data-key]')) before.set(li.dataset.key, li.getBoundingClientRect().top);
  }
  renderFn();
  if (!before.size) return;
  for (const li of container.querySelectorAll('li[data-key]')) {
    const was = before.get(li.dataset.key);
    if (was === undefined) continue;
    const dy = was - li.getBoundingClientRect().top;
    if (Math.abs(dy) < 2) continue;
    li.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], {
      duration: 160,
      easing: 'ease-out',
    });
  }
}

function renderBoard() {
  const projects = state.projects.filter(matchesFilter);
  const live = projects.filter((p) => p.column !== 'parked' || workflow.value !== 'all');
  // Keep pointer and keyboard targets in place while the user is interacting.
  if (els.board.matches(':hover') || els.board.contains(document.activeElement)) {
    const order = [...els.board.querySelectorAll('li[data-key]')].map((el) => el.dataset.key);
    live.sort((a, b) => (order.includes(a.key) ? order.indexOf(a.key) : Infinity) - (order.includes(b.key) ? order.indexOf(b.key) : Infinity));
  }
  const parked = workflow.value === 'all' ? projects.filter((p) => p.column === 'parked') : [];
  const focusKey = document.activeElement?.closest?.('li[data-key]')?.dataset.key;

  withFlip(els.board, () => {
    patchHtml(els.board, live.length
      ? live.map(rowHtml).join('')
      : `<li class="empty"><strong>${projects.length ? 'Everything here is parked' : 'No projects'}</strong>${
          (els.filter.value || workflow.value !== 'all')
            ? 'No projects match this filter. <button class="btn" data-clear>Clear filter</button>'
            : projects.length
              ? 'Nothing has moved in the last 3 days. Parked projects are listed below.'
              : `No Claude Code or Codex sessions in the last ${state.lookbackDays} days. Start one in a cmux workspace and it shows up here.`
        }</li>`);
  });

  patchHtml(els.parked, parked.length
    ? `<button class="parked-rule" type="button" data-parked aria-expanded="${showParked}">
         <span class="lbl">Parked · ${parked.length}</span>
         <span>${showParked ? 'Hide' : 'Quiet for 3+ days. Show'}</span>
       </button>
       ${showParked ? `<ol class="board parked">${parked.map(rowHtml).join('')}</ol>` : ''}`
    : '');

  if (focusKey) document.querySelector(`li[data-key="${CSS.escape(focusKey)}"] .row`)?.focus({ preventScroll: true });
  for (const p of state.projects) prevSig.set(p.key, signature(p));
  els.seenAll.hidden = !state.projects.some(isChanged);
}

function renderQuestions() {
  const all = state.questions;
  const { explicit, followups, hidden } = requestCounts(all, dismissed);
  els.showDismissed.hidden = !hidden;
  els.showDismissed.textContent = showDismissed ? 'Hide hidden' : `Show hidden (${hidden})`;
  $('#queue-meta').textContent = `${explicit} ${explicit === 1 ? 'request' : 'requests'} · ${followups} possible follow-ups · ${hidden} hidden · all projects in lookback`;
  const list = all.filter((q) => showDismissed || !dismissed.has(q.id)).filter((q) => {
    const p = projectByKey(q.projectKey);
    return !p || matchesFilter(p);
  });
  const filtered = els.filter.value || workflow.value !== 'all';
  if (!list.length) {
    patchHtml(els.questions, `<div class="empty"><strong>${filtered ? 'No requests match this filter' : hidden ? `All ${hidden} items are hidden in this browser` : 'No input requests'}</strong>${filtered ? '<button class="btn" data-clear>Clear filter</button>' : hidden ? '<button class="btn" data-show-hidden>Show hidden</button>' : 'Requests appear here when an agent asks for input.'}</div>`);
    return;
  }
  const explicitList = list.filter(isExplicit);
  const possible = list.filter((q) => !isExplicit(q));
  patchHtml(els.questions, `${explicitList.length ? explicitList.map(slipHtml).join('') : '<p class="queue-note">No visible input requests.</p>'}${possible.length ? '<h3 class="queue-label">Possible follow-ups</h3><p class="queue-note">Detected in message text; the agent may not be waiting.</p>' + possible.map(slipHtml).join('') : ''}`);
}

function slipHtml(q) {
  const p = projectByKey(q.projectKey);
  const isDismissed = dismissed.has(q.id);
  const asks = q.questions
    .map(
      (x) =>
        `<li>${inlineMd(x.text)}${
          x.options?.length ? `<div class="options">${x.options.map((o) => `<span class="option">${esc(o)}</span>`).join('')}</div>` : ''
        }</li>`,
    )
    .join('');
  return `
    <article data-request="${esc(q.id)}" class="slip ${isDismissed ? 'dismissed' : ''}">
      <div class="slip-head">
        <button class="slip-proj" type="button" data-open="${esc(q.projectKey)}" data-session-target="${esc(q.sessionId)}">${esc(q.project)}</button>
        <span class="chip line">${AGENT_NAME[q.agent]}</span>
        <span class="chip line">${esc(KIND_NAME[q.kind] || q.kind)}</span>
        <span class="when" title="${esc(fullDate(q.at))}">${ago(q.at)}</span>
      </div>
      <div class="slip-body">
        <div class="slip-session" title="${esc(q.sessionTitle)}">${esc(q.sessionTitle)}</div>
        <ul class="asks">${asks}</ul>
        ${q.detail ? `<details class="more" data-key="plan:${esc(q.id)}"><summary>${ICON.chevron}The plan</summary><div class="md">${md(q.detail)}</div></details>` : ''}
        ${q.context && q.kind === 'asked' ? `<details class="more" data-key="ctx:${esc(q.id)}"><summary>${ICON.chevron}Full message</summary><div class="md">${md(q.context)}</div></details>` : ''}
        <div class="slip-actions">
          ${p?.source === 'cmux' && state.canFocus ? `<button class="btn primary" type="button" data-focus="${esc(q.projectKey)}"${q.panelId ? ` data-panel="${esc(q.panelId)}"` : ''}>${ICON.open}${q.panelId ? 'Open pane' : 'Open in cmux'}</button>` : ''}
          <button class="btn" type="button" data-copy="${esc(q.resumeCommand)}">Copy resume</button>
          <button class="btn text" type="button" data-dismiss="${esc(q.id)}">${isDismissed ? 'Restore' : 'Hide'}</button>
        </div>
      </div>
    </article>`;
}

function stubHtml(s, projectKey) {
  const statusChip = {
    question: '<span class="chip wait">Needs input</span>',
    working: '<span class="chip run"><span class="lamp"></span>Running</span>',
    idle: s.interrupted ? '<span class="chip park">Interrupted</span>' : '<span class="chip park">Idle</span>',
  }[s.status];
  const asks = [...s.pending.flatMap((q) => q.questions.map((x) => x.text)), ...(s.pending.length ? [] : s.askedQuestions)];
  return `
    <article class="stub${s.id === openSession ? ' selected-session' : ''}" data-session="${esc(s.agent)}:${esc(s.id)}">
      <div class="stub-head">
        <span class="agent">${AGENT_NAME[s.agent]}</span>
        ${statusChip}
        <span class="when" title="${esc(fullDate(s.lastActivity))}">${boardTime(s.lastActivity)} · ${ago(s.lastActivity)}</span>
      </div>
      <h3>${esc(s.title)}</h3>
      <div class="stub-meta">
        ${s.branch ? `<span class="chip line">${esc(s.branch)}</span>` : ''}
        ${s.openInCmux ? `<span class="chip line" title="This session is open in a cmux pane">Open in a pane</span>` : ''}
        <span class="chip line" title="${esc(s.cwd)}">${esc(s.cwd.split('/').slice(-2).join('/'))}</span>
      </div>
      ${asks.length ? `<div class="seg ${s.pending.length ? 'wait' : ''}"><span class="lbl">${s.pending.length ? 'Needs input' : 'Possible follow-up'}</span><ul class="asks">${asks.map((a) => `<li>${inlineMd(a)}</li>`).join('')}</ul></div>` : ''}
      ${s.standing ? `<div class="seg"><span class="lbl">Where it stands${s.standingSource === 'recap' ? ' · recap' : ''}</span><p class="stand">${inlineMd(s.standing)}</p></div>` : ''}
      ${s.lastPrompt ? `<div class="seg"><span class="lbl">You asked</span><p class="you">${esc(s.lastPrompt)}</p></div>` : ''}
      ${s.lastAssistant ? `<details class="more" data-key="last:${esc(s.id)}"><summary>${ICON.chevron}Last message from ${AGENT_NAME[s.agent]}</summary><div class="md">${md(s.lastAssistant)}</div></details>` : ''}
      ${s.prs.length ? `<div class="prs">${s.prs.slice(-4).map((pr) => `<a href="${esc(pr.url)}" target="_blank" rel="noreferrer">${esc(pr.repo || '')}#${esc(pr.number)}</a>`).join('')}</div>` : ''}
      ${s.panelId && state.canFocus ? `<div class="slip-actions"><button class="btn" type="button" data-focus="${esc(projectKey)}" data-panel="${esc(s.panelId)}">${ICON.open}Open pane</button></div>` : ''}
      <button class="scan" type="button" data-copy="${esc(s.resumeCommand)}" title="Copy the resume command">
        <code>${esc(s.resumeCommand)}</code><span>Copy</span>
      </button>
    </article>`;
}

function renderPass() {
  const current = projectByKey(openProject);
  const p = current || openSnapshot;
  if (!p) return;
  if (current) openSnapshot = current;
  const LIMIT = 6;
  const ordered = [...p.sessions].sort((a, b) => Number(b.id === openSession) - Number(a.id === openSession));
  const sessions = expandedSessions ? ordered : ordered.slice(0, LIMIT);
  const scroll = els.pass.querySelector('.pass-body')?.scrollTop || 0;
  const cmuxStatus = (p.cmuxStatus || []).map((s) => `<span class="chip line">${esc(s.value)}</span>`).join('');
  keepOpen(els.pass, () => {
    patchHtml(els.pass, `
      <div class="pass-head">
        <div class="pass-top">
          <button class="btn pass-close" type="button" data-close aria-label="Close">${ICON.close}</button>
        </div>
        <div class="pass-route">
          <div>
            <h2 id="pass-title">${esc(p.name)}</h2>
            <div class="from">${esc(shortPath(p.directory))}${p.source === 'cmux' ? '' : ' · not in cmux'}</div>
          </div>
          <span class="arrow">${ICON.arrow}</span>
          <div class="to">
            <b>${p.branch ? `${esc(p.branch)}${p.dirty ? '*' : ''}` : 'no branch'}</b>
            <span>${p.branch ? (p.dirty ? 'uncommitted changes' : 'clean') : ''}</span>
          </div>
        </div>
        <div class="segments">
          <div><span class="lbl">Sessions</span><b>${p.counts.sessions}</b></div>
          <div class="${p.counts.questions ? 'hot' : ''}"><span class="lbl">Requests</span><b>${p.counts.questions}</b></div>
          <div><span class="lbl">Running</span><b>${p.counts.working}</b></div>
          <div><span class="lbl">Last</span><b>${boardTime(p.lastActivity)}</b></div>
        </div>
        <div class="pass-actions">
          ${p.source === 'cmux' && state.canFocus ? `<button class="btn primary" type="button" data-focus="${esc(p.key)}">${ICON.open}Open in cmux</button>` : ''}
          ${p.directory ? `<button class="btn" type="button" data-copy="cd '${esc(p.directory)}'">Copy cd</button>` : ''}
          ${cmuxStatus}
          ${p.ports?.length ? `<span class="ports">${p.ports.map((port) => `<a href="http://localhost:${port}" target="_blank" rel="noreferrer">:${port}</a>`).join('')}</span>` : ''}
        </div>
      </div>
      <div class="pass-body">
        ${!current ? '<p class="source-warning">This project is no longer in the current lookback. Showing the last available session details.</p>' : ''}
        ${openSession && !p.sessions.some((session) => session.id === openSession) ? '<p class="source-warning">This session is no longer in the current lookback.</p>' : ''}
        ${!state.canFocus ? '<p class="queue-note">Workspace opening is unavailable. Start the server inside cmux, or copy a session resume command.</p>' : ''}
        ${sessions.length ? sessions.map((s) => stubHtml(s, p.key)).join('') : `<div class="empty"><strong>No sessions</strong>No Claude Code or Codex sessions in this folder in the last ${state.lookbackDays} days.</div>`}
        ${p.sessions.length > LIMIT ? `<button class="btn ghost" type="button" data-more style="margin-top:16px">${expandedSessions ? 'Show fewer' : `Show ${p.sessions.length - LIMIT} more sessions`}</button>` : ''}
      </div>`);
  });
  const body = els.pass.querySelector('.pass-body');
  if (body) body.scrollTop = scroll;
}

function openPass(key, from) {
  if (openProject !== key) expandedSessions = false;
  openProject = key;
  openSession = from?.dataset.sessionTarget || null;
  openSnapshot = projectByKey(key);
  opener = from || null;
  markSeen([key]);
  renderPass();
  renderBoard();
  els.pass.inert = false;
  setBackgroundInert(true);
  els.pass.classList.add('open');
  els.pass.setAttribute('aria-hidden', 'false');
  els.scrim.hidden = false;
  els.pass.querySelector('[data-close]')?.focus();
}

function closePass() {
  openProject = null;
  openSession = null;
  openSnapshot = null;
  setBackgroundInert(false);
  els.pass.inert = true;
  els.pass.classList.remove('open');
  els.pass.setAttribute('aria-hidden', 'true');
  els.scrim.hidden = true;
  const key = opener?.dataset?.open;
  const target = key && document.querySelector(`[data-open="${CSS.escape(key)}"]`);
  (opener?.isConnected ? opener : target || els.filter)?.focus?.({ preventScroll: true });
  opener = null;
}

function setBackgroundInert(value) {
  for (const element of document.body.children) {
    if (![els.pass, els.scrim, els.toast].includes(element) && element.tagName !== 'SCRIPT') element.inert = value;
  }
  document.body.classList.toggle('dialog-open', value);
}

function setView(view) {
  const narrow = matchMedia('(max-width: 1319px)').matches;
  viewScroll[activeView] = window.scrollY;
  activeView = view;
  document.body.dataset.view = view;
  for (const button of document.querySelectorAll('.view-switch [data-view]')) button.setAttribute('aria-pressed', String(button.dataset.view === view));
  if (narrow) window.scrollTo(0, viewScroll[view]);
  if (view === 'requests') $('#waiting-title').focus({ preventScroll: narrow });
}

/* ── theme + clock ───────────────────────────────────── */
function setTheme(t) {
  document.documentElement.dataset.theme = t;
  store.set('theme', t);
  for (const b of document.querySelectorAll('[data-theme-set]')) b.setAttribute('aria-pressed', String(b.dataset.themeSet === t));
}
setTheme(document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');

function tick() {
  const now = new Date();
  els.clock.textContent = hhmm(now);
  els.clock.dateTime = now.toISOString();
  updateFeed();
}
tick();
setInterval(tick, 1000);

/* ── events ──────────────────────────────────────────── */
document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-open],[data-copy],[data-focus],[data-dismiss],[data-close],[data-more],[data-parked],[data-theme-set],[data-view],[data-clear],[data-show-hidden]');
  if (!t) return;
  if (t.dataset.view) return setView(t.dataset.view);
  if (t.hasAttribute('data-clear')) { els.filter.value = ''; workflow.value = 'all'; store.set('workflow', 'all'); render(); return els.filter.focus(); }
  if (t.hasAttribute('data-show-hidden')) { showDismissed = true; return renderQuestions(); }
  if (t.dataset.copy !== undefined) return copy(t.dataset.copy, 'Command copied');
  if (t.dataset.focus !== undefined) return focusInCmux(t.dataset.focus, t.dataset.panel);
  if (t.dataset.close !== undefined) return closePass();
  if (t.dataset.themeSet) return setTheme(t.dataset.themeSet);
  if (t.dataset.parked !== undefined) {
    showParked = !showParked;
    store.set('showParked', showParked);
    return renderBoard();
  }
  if (t.dataset.more !== undefined) {
    expandedSessions = !expandedSessions;
    return renderPass();
  }
  if (t.dataset.dismiss !== undefined) {
    const id = t.dataset.dismiss;
    dismissed.has(id) ? dismissed.delete(id) : dismissed.add(id);
    store.set('dismissed', [...dismissed]);
    renderTally();
    renderNotice();
    renderQuestions();
    if (!t.isConnected) { els.showDismissed.hidden = false; els.showDismissed.focus(); }
    return;
  }
  if (t.dataset.open !== undefined) return openPass(t.dataset.open, t);
});

els.seenAll.addEventListener('click', () => {
  markSeen();
  renderBoard();
});
els.scrim.addEventListener('click', closePass);
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && openProject) { e.preventDefault(); return closePass(); }
  if (openProject) {
    if (e.key === 'Tab') {
      const controls = [...els.pass.querySelectorAll('button, a[href], summary, input, select, [tabindex="0"]')].filter((el) => !el.disabled && el.getClientRects().length);
      const first = controls[0], last = controls.at(-1);
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last?.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus(); }
    }
    return;
  }
  if (e.key === '/' && !e.target.closest('input, select, textarea')) {
    e.preventDefault();
    els.filter.focus();
  }
});
els.filter.addEventListener('input', () => {
  renderBoard();
  renderQuestions();
});
els.days.addEventListener('change', () => {
  store.set('days', Number(els.days.value));
  lastJson = '';
  load();
});
els.showDismissed.addEventListener('click', () => {
  showDismissed = !showDismissed;
  renderQuestions();
});

$('#retry').addEventListener('click', load);
workflow.addEventListener('change', () => { store.set('workflow', workflow.value); render(); });
els.board.addEventListener('pointerleave', () => state && renderBoard());
document.body.dataset.view = activeView;
load();
setInterval(load, POLL_MS);
// Refresh as soon as cmux reports something. Polling stays as the fallback, and covers Codex logs.
new EventSource('/api/events').addEventListener('change', load);
// Keep relative times fresh even when the data hasn't changed.
setInterval(() => state && render(), 60_000);
