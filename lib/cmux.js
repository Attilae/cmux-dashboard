import path from 'node:path';
import os from 'node:os';
import fs from 'node:fs';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { statSafe, safeJson } from './files.js';
import { toIso } from './text.js';

const run = promisify(execFile);
const SUPPORT = path.join(os.homedir(), 'Library', 'Application Support', 'cmux');
const SESSION_FILE = path.join(SUPPORT, 'session-com.cmuxterm.app.json');
const CLI_CANDIDATES = [
  process.env.CMUX_CLI,
  '/Applications/cmux.app/Contents/Resources/bin/cmux',
  path.join(os.homedir(), 'Applications', 'cmux.app', 'Contents', 'Resources', 'bin', 'cmux'),
].filter(Boolean);

export function cmuxCli() {
  return CLI_CANDIDATES.find((p) => statSafe(p)) || 'cmux';
}

/** Sidebar pill this board owns. Claude's own pill uses the key "claude_code". */
export const PILL_KEY = 'agent_board';

export function cmux(...args) {
  return run(cmuxCli(), args, { timeout: 4000, maxBuffer: 8 * 1024 * 1024 });
}

/** Every open window, workspace and pane, as cmux has them right now. */
export async function readTree() {
  return safeJson((await cmux('--id-format', 'both', 'tree', '--all', '--json')).stdout);
}

let cached = { key: null, value: null };

/**
 * Workspaces as cmux last saved them. cmux rewrites this file as the layout
 * changes, so it works even when the socket is closed to outside processes.
 */
export function readCmuxWorkspaces() {
  const st = statSafe(SESSION_FILE);
  if (!st) return { workspaces: [], savedAt: null, found: false };
  const key = `${st.mtimeMs}:${st.size}`;
  if (cached.key === key) return cached.value;

  let data;
  try { data = safeJson(fs.readFileSync(SESSION_FILE, 'utf8')); } catch {}
  if (!data || !Array.isArray(data.windows)) return { workspaces: [], savedAt: null, found: false }; 
  const workspaces = [];
  (data.windows || []).forEach((win, windowIndex) => {
    (win.tabManager?.workspaces || []).forEach((ws, index) => {
      const panels = (ws.panels || []).map((p) => ({
        id: p.id,
        type: p.type,
        title: p.title || null,
        directory: p.directory || p.terminal?.workingDirectory || null,
        agent: p.terminal?.agent?.kind || null,
        sessionId: p.terminal?.agent?.sessionId || null,
        ports: p.listeningPorts || [],
        unread: !!p.hasUnreadIndicator,
      }));
      const dirs = new Set([ws.currentDirectory, ...panels.map((p) => p.directory)].filter(Boolean));
      const status = (ws.statusEntries || []).map((e) => ({
        key: e.key,
        value: e.value,
        color: e.color || null,
        at: toIso(e.timestamp),
      }));
      workspaces.push({
        key: `w${windowIndex}-${index}`,
        windowIndex,
        index,
        title: ws.customTitle || null,
        processTitle: ws.processTitle || null,
        directory: ws.currentDirectory,
        dirs: [...dirs],
        branch: ws.gitBranch?.branch || null,
        dirty: !!ws.gitBranch?.isDirty,
        pinned: !!ws.isPinned,
        unread: !!ws.hasUnreadIndicator || panels.some((p) => p.unread),
        status,
        panels,
        boundSessionIds: panels.map((p) => p.sessionId).filter(Boolean),
        ports: [...new Set(panels.flatMap((p) => p.ports))],
      });
    });
  });

  const value = { workspaces, savedAt: st.mtime.toISOString(), found: true };
  cached = { key, value };
  return value;
}

/**
 * The pane a session is open in. Claude panes record their session ID. Codex panes don't,
 * so they match on the "<thread name> | <folder>" title, and only when exactly one pane has it.
 */
export function findPanelId(session, workspaces) {
  const panels = workspaces.flatMap((w) => w.panels);
  const bound = panels.find((p) => p.sessionId === session.id);
  if (bound) return bound.id;
  if (session.agent !== 'codex' || !session.openInCmux || !session.title) return null;
  const hits = panels.filter((p) => {
    const m = p.title?.match(/^(.*) \| ([^|]+)$/);
    return m && m[1].trim() === session.title && m[2].trim() === path.basename(session.cwd);
  });
  return hits.length === 1 ? hits[0].id : null;
}

/**
 * Bring a workspace, and the given pane if it is still open, to the front. Needs the socket.
 * Targets come from cmux's live tree, because the saved layout can lag behind it.
 */
export async function focusInCmux(ws, panelId = null) {
  try {
    const tree = await readTree();
    let target = findTarget(tree, ws, panelId);
    if (!target && ws?.directory) {
      const list = safeJson((await cmux('--id-format', 'both', 'list-workspaces', '--json')).stdout);
      const id = findWorkspaceByDirectory(list, ws.directory);
      if (id) target = { workspaceId: id, surfaceId: null, windowId: null };
    }
    if (!target) return { ok: false, error: 'Could not find that workspace in cmux. It may have been closed.' };
    if (target.windowId) await cmux('focus-window', '--window', target.windowId);
    await cmux('select-workspace', '--workspace', target.workspaceId);
    if (target.surfaceId) {
      await cmux('focus-panel', '--panel', target.surfaceId, '--workspace', target.workspaceId);
    }
    return { ok: true, pane: !!target.surfaceId };
  } catch (err) {
    return { ok: false, error: socketHint(err) };
  }
}

/**
 * Locate a pane or workspace in `cmux tree --all --json`. windowId is set only when
 * the target is in a window other than the current one.
 */
export function findTarget(tree, ws, panelId = null) {
  const same = (a, b) => !!a && !!b && a.toLowerCase() === b.toLowerCase();
  const live = (tree?.windows || []).flatMap((win) =>
    (win.workspaces || []).map((w) => ({
      windowId: win.current ? null : win.id,
      workspaceId: w.id,
      title: w.title,
      surfaces: (w.panes || []).flatMap((p) => p.surfaces || []).map((s) => s.id),
    })),
  );
  const target = (w, surfaceId = null) => ({ windowId: w.windowId, workspaceId: w.workspaceId, surfaceId });

  if (panelId) {
    for (const w of live) {
      const id = w.surfaces.find((s) => same(s, panelId));
      if (id) return target(w, id);
    }
  }
  if (!ws) return null;
  // Panel IDs identify a workspace even after it is renamed or reordered.
  const byPanel = live.find((w) => ws.panels.some((p) => w.surfaces.some((s) => same(s, p.id))));
  if (byPanel) return target(byPanel);
  const titles = [ws.title, ws.processTitle].filter(Boolean);
  const byTitle = live.filter((w) => titles.includes(w.title));
  return byTitle.length === 1 ? target(byTitle[0]) : null;
}

/** Last resort: the one live workspace in that folder. Several matches are ambiguous, so none is returned. */
export function findWorkspaceByDirectory(list, directory) {
  const hits = (list?.workspaces || []).filter((w) => w.current_directory === directory);
  return hits.length === 1 ? hits[0].id : null;
}

function socketHint(err) {
  const msg = String(err?.stderr || err?.message || err);
  if (/Broken pipe|denied|not allowed|connect/i.test(msg)) {
    return 'cmux refused the connection. Start the dashboard from a cmux terminal (cmux only lets its own processes control it by default).';
  }
  return msg.trim().split('\n')[0];
}
