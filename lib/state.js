import path from 'node:path';
import { collectClaudeSessions } from './claude.js';
import { collectCodexSessions } from './codex.js';
import { readCmuxWorkspaces, findPanelId, PILL_KEY } from './cmux.js';
import { statSafe } from './files.js';
import { clip } from './text.js';
import { requestId, compareRequests, isExplicit } from '../public/model.js';
import { sourceHealth } from './health.js';

const WORKING_WINDOW_MS = 3 * 60_000; // log written in the last 3 min and the turn hasn't ended
const LIVE_WORKING_MS = 30 * 60_000; // cmux said it is running, but a killed agent never reports a stop
const LOG_SLACK_MS = 2000; // log lines and cmux events for the same moment land slightly apart
const RECENT_MS = 3 * 86_400_000; // older than this counts as parked

const gitRootCache = new Map();
function gitRoot(dir) {
  if (gitRootCache.has(dir)) return gitRootCache.get(dir);
  let cur = dir;
  let found = dir;
  while (cur && cur !== path.dirname(cur)) {
    if (statSafe(path.join(cur, '.git'))) {
      found = cur;
      break;
    }
    cur = path.dirname(cur);
  }
  gitRootCache.set(dir, found);
  return found;
}

function within(child, parent) {
  return child === parent || child.startsWith(parent.endsWith('/') ? parent : parent + '/');
}

function matchWorkspace(session, workspaces) {
  const bound = workspaces.find((w) => w.boundSessionIds.includes(session.id));
  if (bound) return bound;
  let best = null;
  let bestLen = -1;
  for (const w of workspaces) {
    for (const d of w.dirs) {
      if (within(session.cwd, d) && d.length > bestLen) {
        best = w;
        bestLen = d.length;
      }
    }
  }
  return best;
}

/**
 * When the session last did something. File mtimes are unreliable: resuming or
 * re-indexing a session rewrites its log without any new conversation.
 */
function activityMs(s) {
  const t = Date.parse(s.lastEventAt || '');
  return Number.isNaN(t) ? s.mtimeMs : t;
}

/**
 * A permission prompt cmux reported that is still open. Claude's log never says it is waiting for
 * permission, but it does show whether the tool that asked has finished.
 */
export function permissionRequest(s, live) {
  const ask = live?.permission;
  // Questions and plan approvals also ask for permission; the log already lists those.
  if (!ask || s.interrupted || s.pending.length) return null;
  const open = (s.runningTools || []).some(
    (t) => t.name === ask.tool && Date.parse(t.at) <= ask.at + LOG_SLACK_MS,
  );
  if (!open) return null;
  const at = new Date(ask.at).toISOString();
  return { id: `permission:${at}`, kind: 'permission', tool: ask.tool, at, questions: [{ text: `Allow ${ask.tool} to run?`, options: [] }] };
}

/** `live` is what cmux last reported for this session, if anything. The log wins when it is newer. */
export function sessionStatus(s, now, live = null) {
  const age = now - activityMs(s);
  if (s.pending.length) return 'question';
  if (live?.state === 'idle' && live.at >= activityMs(s) - LOG_SLACK_MS) return 'idle';
  if (live?.state === 'working') {
    const stopped = s.ended || s.interrupted;
    if (!stopped && now - Math.max(live.at, activityMs(s)) < LIVE_WORKING_MS) return 'working';
    // A new prompt can reach cmux before the log.
    if (stopped && live.at > activityMs(s) && now - live.at < WORKING_WINDOW_MS) return 'working';
  }
  if (!s.ended && !s.interrupted && age < WORKING_WINDOW_MS) return 'working';
  return 'idle';
}

/** cmux's process title, minus noise: "✳ " prefixes, " | folder" suffixes, bare paths and shell prompts. */
function cleanSubtitle(t) {
  if (!t) return null;
  t = t.replace(/^✳\s*/, '').replace(/\s+\|\s+[^|]+$/, '').trim();
  if (!t || /^(…|~|\/)/.test(t) || /^[\w.-]+@[\w.-]+:/.test(t)) return null;
  return t;
}

/** Branch names worth showing ("HEAD" just means detached or not a repo). */
function cleanBranch(b) {
  return b && b !== 'HEAD' ? b : null;
}

const RANK = { question: 0, working: 1, idle: 2 };

/** Opening paragraphs of a message, enough for a two-to-three line summary. */
function firstParagraph(text, n = 360) {
  if (!text) return null;
  const paras = text
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter((p) => p && !p.startsWith('```') && !p.startsWith('|'))
    .map((p) => p.replace(/\n\s*([-*+]|\d+[.)])\s+/g, '; ').replace(/^\s*([-*+]|\d+[.)])\s+/, ''));
  let out = '';
  for (const p of paras) {
    out = out ? `${out} ${p}` : p;
    if (out.length >= 200) break;
  }
  // "Fixed. Now the full check and the e2e suite:" says nothing on its own; fold in the first item it introduces.
  if (/:\s*$/.test(out)) {
    const after = text.split(out.split(/\s+/).slice(-3).join(' '))[1] || '';
    const item = after.split('\n').map((l) => l.trim()).find((l) => /^([-*]|\d+[.)])\s+\S/.test(l));
    if (item) out = `${out} ${item.replace(/^([-*]|\d+[.)])\s+/, '')}`;
    // Nothing follows: the agent stopped mid-step (usually to run a tool), so say it is still under way.
    else out = out.replace(/:\s*$/, '…');
  }
  return clip((out || text).replace(/\s+/g, ' '), n);
}

function shapeSession(s, now, panelId, live) {
  const permission = permissionRequest(s, live);
  if (permission) s = { ...s, pending: [permission] };
  const status = sessionStatus(s, now, live);
  const lastActivity = new Date(activityMs(s)).toISOString();
  const recapFresh = s.recap && (!s.lastPromptAt || s.recapAt >= s.lastPromptAt);
  return {
    agent: s.agent,
    id: s.id,
    title: s.title || firstParagraph(s.lastPrompt, 70) || 'Untitled session',
    cwd: s.cwd,
    branch: cleanBranch(s.branch),
    status,
    interrupted: s.interrupted,
    lastActivity,
    lastPrompt: s.lastPrompt,
    lastPromptAt: s.lastPromptAt,
    standing: recapFresh ? s.recap : firstParagraph(s.lastAssistant),
    standingSource: recapFresh ? 'recap' : s.lastAssistant ? 'last message' : null,
    lastAssistant: s.lastAssistant,
    lastAssistantAt: s.lastAssistantAt,
    pending: s.pending,
    askedQuestions: s.askedQuestions,
    prs: s.prs,
    resumeCommand: s.resumeCommand,
    entrypoint: s.entrypoint,
    openInCmux: !!s.openInCmux,
    panelId,
  };
}

export function projectColumn(sessions, lastActivityMs, now) {
  if (sessions.some((s) => s.status === 'question')) return 'needs-you';
  if (sessions.some((s) => s.status === 'working')) return 'working';
  if (lastActivityMs && now - lastActivityMs < RECENT_MS) return 'your-move';
  return 'parked';
}

export function buildState({ lookbackDays = 14, live = null } = {}) {
  const now = Date.now();
  const cmux = readCmuxWorkspaces();
  const cutoff = now - lookbackDays * 86_400_000;
  const claudeIds = new Set(cmux.workspaces.flatMap((w) => w.boundSessionIds));
  const codexNames = new Set(
    cmux.workspaces.flatMap((w) =>
      w.panels
        .map((p) => p.title && p.title.match(/^(.*) \| ([^|]+)$/))
        .filter(Boolean)
        .map((m) => `${m[1].trim()}|${m[2].trim()}`),
    ),
  );
  // Sessions still open in a cmux pane stay on the board however old they are.
  const raw = [
    ...collectClaudeSessions(lookbackDays, claudeIds),
    ...collectCodexSessions(lookbackDays, codexNames),
  ].filter((s) => s.openInCmux || activityMs(s) >= cutoff);

  const projects = new Map();
  for (const w of cmux.workspaces) {
    projects.set(w.key, {
      key: w.key,
      source: 'cmux',
      name: w.title || path.basename(w.directory || '') || 'Workspace',
      subtitle: cleanSubtitle(w.processTitle),
      directory: w.directory,
      branch: w.branch,
      dirty: w.dirty,
      pinned: w.pinned,
      unread: w.unread,
      cmuxStatus: w.status.filter((e) => e.key !== PILL_KEY),
      ports: w.ports,
      order: w.windowIndex * 1000 + w.index,
      workspace: { windowIndex: w.windowIndex, index: w.index },
      panelCount: w.panels.length,
      sessions: [],
    });
  }

  for (const s of raw) {
    const w = matchWorkspace(s, cmux.workspaces);
    let p = w && projects.get(w.key);
    if (!p) {
      const root = gitRoot(s.cwd);
      const key = `dir:${root}`;
      p = projects.get(key);
      if (!p) {
        p = {
          key,
          source: 'other',
          name: path.basename(root),
          subtitle: null,
          directory: root,
          branch: null,
          dirty: false,
          pinned: false,
          unread: false,
          cmuxStatus: [],
          ports: [],
          order: 100_000,
          workspace: null,
          panelCount: 0,
          sessions: [],
        };
        projects.set(key, p);
      }
    }
    p.sessions.push(shapeSession(s, now, findPanelId(s, cmux.workspaces), live?.sessions.get(s.id)));
  }

  const questions = [];
  const out = [];
  for (const p of projects.values()) {
    p.sessions.sort(
      (a, b) => RANK[a.status] - RANK[b.status] || b.lastActivity.localeCompare(a.lastActivity),
    );
    const lastActivityMs = p.sessions.reduce((m, s) => Math.max(m, Date.parse(s.lastActivity)), 0);
    p.lastActivity = lastActivityMs ? new Date(lastActivityMs).toISOString() : null;
    p.column = projectColumn(p.sessions, lastActivityMs, now);
    if (!p.branch) p.branch = p.sessions.find((s) => s.branch)?.branch || null;
    const lead = [...p.sessions].sort((a, b) => b.lastActivity.localeCompare(a.lastActivity))[0];
    p.standing = lead
      ? { text: lead.standing, source: lead.standingSource, session: lead.title, sessionId: lead.id, agent: lead.agent, at: lead.lastActivity }
      : null;
    p.counts = {
      sessions: p.sessions.length,
      questions: p.sessions.reduce((n, s) => n + s.pending.length, 0),
      followups: p.sessions.filter((s) => !s.pending.length && s.askedQuestions.length).length,
      working: p.sessions.filter((s) => s.status === 'working').length,
      claude: p.sessions.filter((s) => s.agent === 'claude').length,
      codex: p.sessions.filter((s) => s.agent === 'codex').length,
    };

    for (const s of p.sessions) {
      if (!s.pending.length && !s.askedQuestions.length) continue;
      const base = {
        project: p.name,
        projectKey: p.key,
        agent: s.agent,
        sessionId: s.id,
        sessionTitle: s.title,
        context: s.lastAssistant ? clip(s.lastAssistant, 900) : null,
        resumeCommand: s.resumeCommand,
        panelId: s.panelId,
      };
      if (s.pending.length) {
        for (const [position, q] of s.pending.entries()) {
          questions.push({
            ...base,
            id: requestId(s, q, position),
            legacyId: `${s.id}:${q.at}`,
            requestEvidence: q.kind === 'plan' ? 'plan-approval' : 'explicit',
            kind: q.kind,
            tool: q.tool || null,
            at: q.at || s.lastActivity,
            questions: q.questions,
            detail: q.detail || null,
          });
        }
      } else {
        questions.push({
          ...base,
          id: requestId(s, { at: s.lastAssistantAt }),
          legacyId: `${s.id}:${s.lastAssistantAt}`,
          requestEvidence: 'inferred',
          kind: 'asked',
          at: s.lastAssistantAt || s.lastActivity,
          questions: s.askedQuestions.map((text) => ({ text, options: [] })),
        });
      }
    }

    // Skip non-cmux folders whose only sessions are older than the window (already filtered),
    // but always keep cmux workspaces so nothing open in cmux disappears.
    if (p.source === 'cmux' || p.sessions.length) out.push(p);
  }

  const unique = [...new Map(questions.map((q) => [q.id, q])).values()].sort(compareRequests);
  out.sort((a, b) => String(b.lastActivity || '').localeCompare(String(a.lastActivity || '')));

  return {
    generatedAt: new Date(now).toISOString(),
    lookbackDays,
    sources: sourceHealth(),
    live: !!live?.connected,
    canFocus: !!process.env.CMUX_SOCKET_PATH || !!process.env.CMUX_WORKSPACE_ID,
    cmux: { found: cmux.found, savedAt: cmux.savedAt, workspaces: cmux.workspaces.length },
    totals: {
      projects: out.length,
      sessions: raw.length,
      questions: unique.filter(isExplicit).length,
      working: out.reduce((n, p) => n + p.counts.working, 0),
    },
    projects: out,
    questions: unique,
  };
}
