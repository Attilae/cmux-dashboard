import path from 'node:path';
import os from 'node:os';
import fs from 'node:fs';
import { readJsonlTail, readFirstLine, listDir, statSafe, FileCache, parseLines } from './files.js';
import { clip, isSyntheticUserText, extractQuestions } from './text.js';

const ROOT = path.join(os.homedir(), '.codex');
const SESSIONS = path.join(ROOT, 'sessions');
const cache = new FileCache();
const metaCache = new Map();
const QUESTION_TOOLS = new Set(['request_user_input_async', 'request_user_input', 'ask_user']);

/** thread id -> latest thread name from ~/.codex/session_index.jsonl */
let indexCache = { key: null, names: new Map() };
function threadNames() {
  const file = path.join(ROOT, 'session_index.jsonl');
  const st = statSafe(file);
  if (!st) return indexCache.names;
  const key = `${st.mtimeMs}:${st.size}`;
  if (indexCache.key === key) return indexCache.names;
  const names = new Map();
  try {
    for (const r of parseLines(fs.readFileSync(file, 'utf8'))) {
      if (r.id && r.thread_name) names.set(r.id, r.thread_name);
    }
  } catch {}
  indexCache = { key, names };
  return names;
}

/** Day folders (YYYY/MM/DD) that could hold sessions touched in the window. */
function recentDayDirs(lookbackDays) {
  const dirs = [];
  // A session started before the window can still be active in it; look a bit further back.
  for (let i = 0; i <= lookbackDays + 30; i++) {
    const d = new Date(Date.now() - i * 86_400_000);
    const p = path.join(
      SESSIONS,
      String(d.getFullYear()),
      String(d.getMonth() + 1).padStart(2, '0'),
      String(d.getDate()).padStart(2, '0'),
    );
    if (statSafe(p)) dirs.push(p);
  }
  return dirs;
}

export function collectCodexSessions(lookbackDays, keepNames = new Set()) {
  const cutoff = Date.now() - lookbackDays * 86_400_000;
  const names = threadNames();
  const out = [];
  for (const dir of recentDayDirs(lookbackDays)) {
    for (const f of listDir(dir)) {
      if (!f.isFile() || !f.name.endsWith('.jsonl')) continue;
      const file = path.join(dir, f.name);
      const st = statSafe(file);
      if (!st) continue;
      let meta = metaCache.get(file);
      if (meta === undefined) {
        meta = readFirstLine(file)?.payload || null;
        metaCache.set(file, meta);
      }
      // Sub-agent threads are workers of a parent session; only show what the person started.
      if (!meta || meta.thread_source !== 'user' || !meta.cwd) continue;
      const name = names.get(meta.id || meta.session_id);
      // Codex sets the terminal title to "<thread name> | <folder>", which is how cmux panels name it.
      const openInCmux = !!name && keepNames.has(`${name}|${path.basename(meta.cwd)}`);
      if (st.mtimeMs < cutoff && !openInCmux) continue;
      const s = cache.get(file, st, () => parseCodexSession(file, meta));
      if (!s) continue;
      out.push({ ...s, title: name || s.title, mtimeMs: st.mtimeMs, openInCmux });
    }
  }
  return out;
}

function contentText(content) {
  if (typeof content === 'string') return content;
  if (!Array.isArray(content)) return '';
  return content
    .map((c) => c?.text || '')
    .filter(Boolean)
    .join('\n');
}

export function parseCodexSession(file, meta) {
  const rows = readJsonlTail(file);
  const s = {
    agent: 'codex',
    id: meta.id || meta.session_id,
    file,
    cwd: meta.cwd,
    branch: meta.git?.branch || null,
    entrypoint: meta.originator || null,
    title: null,
    lastPrompt: null,
    lastPromptAt: null,
    lastAssistant: null,
    lastAssistantAt: null,
    recap: null,
    recapAt: null,
    prs: [],
    pending: [],
    ended: false,
    interrupted: false,
    lastEventAt: null,
  };
  const openQuestions = new Map();

  for (const r of rows) {
    const p = r.payload || {};
    if (r.timestamp) s.lastEventAt = r.timestamp;
    if (r.type === 'turn_context' && p.cwd) s.cwd = p.cwd;

    if (r.type === 'event_msg') {
      if (p.type === 'task_started') s.ended = false;
      if (p.type === 'task_complete') {
        s.ended = true;
        if (p.last_agent_message) {
          s.lastAssistant = p.last_agent_message.trim();
          s.lastAssistantAt = r.timestamp;
        }
      }
      if (p.type === 'turn_aborted') {
        s.ended = true;
        s.interrupted = true;
      }
      continue;
    }

    if (r.type !== 'response_item') continue;

    if (p.type === 'message') {
      const text = contentText(p.content).trim();
      if (p.role === 'user') {
        if (text.startsWith('<send_user_message_question_reply>')) {
          openQuestions.clear();
          s.ended = false;
          continue;
        }
        if (text && !isSyntheticUserText(text)) {
          s.lastPrompt = text;
          s.lastPromptAt = r.timestamp;
          openQuestions.clear();
          s.ended = false;
          s.interrupted = false;
        }
      } else if (p.role === 'assistant' && text) {
        s.lastAssistant = text;
        s.lastAssistantAt = r.timestamp;
      }
      continue;
    }

    if (p.type === 'function_call' && QUESTION_TOOLS.has(p.name)) {
      let args = {};
      try {
        args = JSON.parse(p.arguments || '{}');
      } catch {}
      openQuestions.set(p.call_id || r.timestamp, {
        id: p.call_id,
        tool: p.name,
        kind: 'choice',
        at: r.timestamp,
        questions: (args.questions || []).map((q) => ({
          text: q.title || q.question || q.text || '',
          header: null,
          options: (q.options || []).map((o) => (typeof o === 'string' ? o : o.label || o.title)),
          multi: false,
        })),
      });
    }
    if (p.type === 'function_call_output' && openQuestions.has(p.call_id)) {
      let output;
      try { output = JSON.parse(p.output); } catch {}
      // Async acceptance is not an answer. Synchronous tool completion is.
      const request = openQuestions.get(p.call_id);
      if (request.tool !== 'request_user_input_async' || output?.answers) openQuestions.delete(p.call_id);
    }
  }

  s.pending = [...openQuestions.values()];
  s.lastPrompt = s.lastPrompt ? clip(s.lastPrompt, 600) : null;
  s.askedQuestions = s.ended ? extractQuestions(s.lastAssistant) : [];
  s.lastAssistant = s.lastAssistant ? clip(s.lastAssistant, 4000) : null;
  s.resumeCommand = `cd '${String(s.cwd).replace(/'/g, `'\\''`)}' && codex resume ${s.id}`;
  return s;
}
