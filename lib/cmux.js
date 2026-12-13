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

/** Ask the running cmux app to switch to a workspace. Needs the socket. */
export async function focusWorkspace(ws) {
  const cli = cmuxCli();
  let ref = null;
  try {
    const { stdout } = await run(cli, ['list-workspaces', '--json'], { timeout: 4000 });
    ref = findWorkspaceRef(safeJson(stdout), ws);
  } catch (err) {
    return { ok: false, error: socketHint(err) };
  }
  if (!ref) ref = `workspace:${ws.index + 1}`;
  try {
    await run(cli, ['select-workspace', '--workspace', ref], { timeout: 4000 });
    return { ok: true, ref };
  } catch (err) {
    return { ok: false, error: socketHint(err) };
  }
}

function findWorkspaceRef(json, ws) {
  const list = Array.isArray(json)
    ? json
    : json?.workspaces || json?.result?.workspaces || json?.result || [];
  if (!Array.isArray(list)) return null;
  const wanted = [ws.title, ws.processTitle].filter(Boolean);
  const byTitle = list.find((w) => wanted.includes(w.title) || wanted.includes(w.name) || wanted.includes(w.customTitle));
  const byDir = list.find((w) => [w.directory, w.cwd, w.currentDirectory].includes(ws.directory));
  const hit = byTitle || byDir;
  return hit ? hit.ref || hit.id || hit.uuid || null : null;
}

function socketHint(err) {
  const msg = String(err?.stderr || err?.message || err);
  if (/Broken pipe|denied|not allowed|connect/i.test(msg)) {
    return 'cmux refused the connection. Start the dashboard from a cmux terminal (cmux only lets its own processes control it by default).';
  }
  return msg.trim().split('\n')[0];
}
