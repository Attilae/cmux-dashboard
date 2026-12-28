import path from 'node:path';
import os from 'node:os';
import { readJsonlTail, listDir, statSafe, FileCache } from './files.js';
import { clip, isSyntheticUserText, extractQuestions } from './text.js';

const ROOT = path.join(os.homedir(), '.claude', 'projects');
const cache = new FileCache();

// Print-mode / SDK runs are scripted one-offs, not sessions anyone left behind.
const SKIP_ENTRYPOINTS = new Set(['sdk-cli', 'sdk-ts', 'sdk-py']);

/** All Claude Code sessions touched within `lookbackDays`. */
export function collectClaudeSessions(lookbackDays, keepIds = new Set()) {
  const cutoff = Date.now() - lookbackDays * 86_400_000;
  const out = [];
  for (const dir of listDir(ROOT)) {
    if (!dir.isDirectory()) continue;
    const projectDir = path.join(ROOT, dir.name);
    for (const f of listDir(projectDir)) {
      if (!f.isFile() || !f.name.endsWith('.jsonl')) continue;
      const file = path.join(projectDir, f.name);
      const st = statSafe(file);
      if (!st) continue;
      const openInCmux = keepIds.has(path.basename(f.name, '.jsonl'));
      if (st.mtimeMs < cutoff && !openInCmux) continue;
      const s = cache.get(file, st, () => parseClaudeSession(file));
      if (!s || !s.cwd || SKIP_ENTRYPOINTS.has(s.entrypoint)) continue;
      out.push({ ...s, mtimeMs: st.mtimeMs, openInCmux });
    }
  }
  return out;
}

function textBlocks(content) {
  if (typeof content === 'string') return [content];
  if (!Array.isArray(content)) return [];
  return content.filter((b) => b && b.type === 'text' && b.text).map((b) => b.text);
}

export function parseClaudeSession(file) {
  const rows = readJsonlTail(file);
  if (!rows.length) return null;

  const s = {
    agent: 'claude',
    id: path.basename(file, '.jsonl'),
    file,
    cwd: null,
    branch: null,
    entrypoint: null,
    title: null,
    lastPrompt: null,
    lastPromptAt: null,
    lastAssistant: null,
    lastAssistantAt: null,
    recap: null,
    recapAt: null,
    prs: [],
    pending: [], // structured questions / plan approvals still open
    ended: false, // the turn finished and the agent is waiting on the person
    interrupted: false,
    lastEventAt: null,
  };

  const openTools = new Map(); // tool_use id -> pending item
  const runningTools = new Map(); // tool_use id -> { name, at }, any tool without a result yet
  const prSeen = new Set();

  for (const r of rows) {
    if (r.isSidechain) continue;
    if (r.cwd) s.cwd = r.cwd;
    if (r.gitBranch) s.branch = r.gitBranch;
    if (r.entrypoint) s.entrypoint = r.entrypoint;
    if (r.timestamp) s.lastEventAt = r.timestamp;

    switch (r.type) {
      case 'ai-title':
        if (r.aiTitle) s.title = r.aiTitle;
        continue;
      case 'custom-title':
        if (r.customTitle) s.customTitle = r.customTitle;
        continue;
      case 'summary':
        if (r.summary && !s.title) s.title = r.summary;
        continue;
      case 'last-prompt':
        if (r.lastPrompt) s.lastPrompt = r.lastPrompt;
        continue;
      case 'pr-link':
        if (r.prUrl && !prSeen.has(r.prUrl)) {
          prSeen.add(r.prUrl);
          s.prs.push({ number: r.prNumber, url: r.prUrl, repo: r.prRepository });
        }
        continue;
      case 'system':
        if (r.subtype === 'away_summary' && r.content) {
          s.recap = String(r.content).replace(/\s*\(disable recaps in \/config\)\s*$/, '');
          s.recapAt = r.timestamp;
        }
        if (r.subtype === 'turn_duration' || r.subtype === 'stop_hook_summary') s.ended = true;
        continue;
      case 'user': {
        if (r.isMeta) continue;
        const content = r.message?.content;
        if (Array.isArray(content)) {
          for (const b of content) {
            if (b?.type !== 'tool_result' || !b.tool_use_id) continue;
            openTools.delete(b.tool_use_id);
            runningTools.delete(b.tool_use_id);
          }
        }
        const texts = textBlocks(content);
        const joined = texts.join('\n').trim();
        if (joined.startsWith('[Request interrupted')) {
          s.ended = true;
          s.interrupted = true;
          continue;
        }
        if (joined && !isSyntheticUserText(joined)) {
          s.lastPrompt = joined;
          s.lastPromptAt = r.timestamp;
          s.ended = false;
          s.interrupted = false;
        } else if (Array.isArray(content) && content.some((b) => b?.type === 'tool_result')) {
          s.ended = false;
        }
        continue;
      }
      case 'assistant': {
        const content = r.message?.content;
        if (!Array.isArray(content)) continue;
        let usedTool = false;
        let wroteText = false;
        for (const b of content) {
          if (b?.type === 'text' && b.text?.trim()) {
            wroteText = true;
            s.lastAssistant = b.text.trim();
            s.lastAssistantAt = r.timestamp;
          }
          if (b?.type === 'tool_use') {
            usedTool = true;
            runningTools.set(b.id, { name: b.name, at: r.timestamp });
            if (b.name === 'AskUserQuestion') {
              openTools.set(b.id, {
                id: b.id,
                kind: 'choice',
                at: r.timestamp,
                questions: (b.input?.questions || []).map((q) => ({
                  text: q.question || q.header || '',
                  header: q.header || null,
                  options: (q.options || []).map((o) => (typeof o === 'string' ? o : o.label)),
                  multi: !!q.multiSelect,
                })),
              });
            } else if (b.name === 'ExitPlanMode') {
              openTools.set(b.id, {
                id: b.id,
                kind: 'plan',
                at: r.timestamp,
                questions: [{ text: 'Approve the plan so it can start editing?', options: [] }],
                detail: clip(b.input?.plan || '', 1200),
              });
            }
          }
        }
        // Claude writes one row per content block. A text block with no tool
        // call after it is how a turn ends; thinking or tool rows mean it's mid-turn.
        s.ended = wroteText && !usedTool && r.message?.stop_reason !== 'tool_use';
        continue;
      }
      default:
        continue;
    }
  }

  s.pending = [...openTools.values()];
  s.runningTools = [...runningTools.values()];
  if (s.customTitle) s.title = s.customTitle;
  s.lastPrompt = s.lastPrompt ? clip(s.lastPrompt, 600) : null;
  s.askedQuestions = s.ended ? extractQuestions(s.lastAssistant) : [];
  s.lastAssistant = s.lastAssistant ? clip(s.lastAssistant, 4000) : null;
  s.resumeCommand = `cd ${shellQuote(s.cwd || '~')} && claude --resume ${s.id}`;
  return s;
}

function shellQuote(p) {
  return `'${String(p).replace(/'/g, `'\\''`)}'`;
}
