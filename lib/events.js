import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { cmuxCli } from './cmux.js';
import { safeJson } from './files.js';

const WORKING = new Set(['UserPromptSubmit', 'PreToolUse', 'PostToolUse']);
const IDLE = new Set(['Stop', 'SessionEnd']);
const HOOKS = [...WORKING, ...IDLE, 'SessionStart', 'PermissionRequest'];
const NAMES = [
  ...HOOKS.map((h) => `agent.hook.${h}`),
  'notification.created', // Codex reports through notifications unless its cmux hooks are installed
  'workspace.created',
  'workspace.closed',
  'workspace.renamed',
];

const SILENCE_MS = 45_000; // cmux sends a heartbeat every 15 s
const MIN_GAP_MS = 1000; // a busy agent fires several events a second
const SETTLE_MS = 250; // let the agent finish writing the matching log line

/**
 * The agent's own session ID, as used in its log file name. cmux 0.65 sends
 * "cmux-feed-v1:<base64 agent>:<base64 id>"; older versions, and sessions started under them, "<agent>-<id>".
 */
export function sessionIdOf(raw, agent) {
  if (typeof raw !== 'string') return null;
  const encoded = raw.match(/^cmux-feed-v1:[^:]+:([^:]+)$/);
  if (encoded) return Buffer.from(encoded[1], 'base64').toString('utf8') || null;
  return raw.startsWith(`${agent}-`) ? raw.slice(agent.length + 1) : raw;
}

/**
 * Fold one cmux event into `sessions` (session ID -> { state, at, permission }).
 * Returns whether the board should refresh. Only IDs, tool names and times are kept.
 */
export function applyEvent(sessions, event) {
  if (event?.type !== 'event') return false;
  const p = event.payload || {};
  if (!event.name?.startsWith('agent.hook.')) return true;

  const hook = event.name.slice('agent.hook.'.length);
  const id = sessionIdOf(p.session_id, p._source || event.source);
  const at = Date.parse(event.occurred_at);
  if (!id || Number.isNaN(at)) return false;
  const s = sessions.get(id) || { state: null, at: 0, permission: null };

  if (p.phase === 'completed') {
    // A timeout only means nobody answered in cmux's Feed; the prompt is still open in the terminal.
    if (hook !== 'PermissionRequest' || !s.permission || p.result?.status === 'timed_out') return false;
    sessions.set(id, { ...s, permission: null });
    return true;
  }
  if (hook === 'PermissionRequest') {
    sessions.set(id, { state: 'working', at, permission: { tool: p.tool_name || 'a tool', at } });
  } else if (IDLE.has(hook)) {
    sessions.set(id, { state: 'idle', at, permission: null });
  } else if (WORKING.has(hook)) {
    sessions.set(id, { state: 'working', at, permission: hook === 'UserPromptSubmit' ? null : s.permission });
  }
  return true;
}

/**
 * Follow `cmux events` for as long as the server runs. Every (re)connect asks for all retained
 * events, so session state is rebuilt after a restart of either side.
 */
export function followCmux(onChange) {
  const live = { sessions: new Map(), connected: false };
  let child = null;
  let stopped = false;
  let retryMs = 1000;
  let retryTimer = null;
  let silence = null;
  let bootId = null;
  let lastSeq = 0;
  let pending = null;
  let lastSent = 0;

  const changed = () => {
    if (pending || stopped) return;
    pending = setTimeout(() => {
      pending = null;
      lastSent = Date.now();
      onChange();
    }, Math.max(SETTLE_MS, lastSent + MIN_GAP_MS - Date.now()));
  };

  const onFrame = (frame) => {
    if (!frame) return;
    clearTimeout(silence);
    silence = setTimeout(() => child?.kill(), SILENCE_MS);
    if (frame.boot_id && frame.boot_id !== bootId) {
      bootId = frame.boot_id;
      lastSeq = 0;
    }
    if (frame.type === 'ack') {
      live.connected = true;
      retryMs = 1000;
      changed();
    } else if (frame.type === 'event' && frame.seq > lastSeq) {
      lastSeq = frame.seq;
      if (applyEvent(live.sessions, frame)) changed();
    }
  };

  const connect = () => {
    const args = ['events', '--after', '0', ...NAMES.flatMap((n) => ['--name', n])];
    const proc = spawn(cmuxCli(), args, { stdio: ['ignore', 'pipe', 'ignore'] });
    child = proc;
    createInterface({ input: proc.stdout }).on('line', (line) => onFrame(safeJson(line)));
    let done = false;
    const ended = () => {
      if (done) return;
      done = true;
      clearTimeout(silence);
      if (stopped) return;
      if (live.connected) {
        live.connected = false;
        changed();
      }
      retryTimer = setTimeout(connect, retryMs);
      retryMs = Math.min(retryMs * 2, 60_000);
    };
    proc.on('error', ended);
    proc.on('close', ended);
  };
  connect();

  live.stop = () => {
    stopped = true;
    clearTimeout(retryTimer);
    clearTimeout(silence);
    clearTimeout(pending);
    child?.kill();
  };
  return live;
}
