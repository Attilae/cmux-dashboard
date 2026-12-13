// Structured morning digest for automation — reads local cmux + agent logs via buildState().
import { buildState } from '../lib/state.js';
import { isExplicit } from '../public/model.js';

const COLUMN_ORDER = ['needs-you', 'working', 'your-move', 'parked'];

function shapeProject(p) {
  const lead = p.sessions[0];
  return {
    key: p.key,
    name: p.name,
    column: p.column,
    directory: p.directory,
    branch: p.branch,
    dirty: p.dirty,
    unread: p.unread,
    lastActivity: p.lastActivity,
    standing: p.standing?.text ?? null,
    standingSource: p.standing?.source ?? null,
    leadSession: p.standing?.session ?? lead?.title ?? null,
    leadAgent: p.standing?.agent ?? lead?.agent ?? null,
    counts: p.counts,
    cmuxStatus: (p.cmuxStatus || []).map((e) => ({ key: e.key, value: e.value, at: e.at })),
    sessions: p.sessions.slice(0, 8).map((s) => ({
      title: s.title,
      agent: s.agent,
      status: s.status,
      lastActivity: s.lastActivity,
      standing: s.standing,
      pendingCount: s.pending?.length ?? 0,
      resumeCommand: s.resumeCommand ?? null,
    })),
  };
}

function shapeQuestion(q) {
  return {
    id: q.id,
    explicit: isExplicit(q),
    project: q.project,
    agent: q.agent,
    kind: q.kind,
    sessionTitle: q.sessionTitle,
    at: q.at,
    questions: (q.questions || []).map((x) => ({
      text: x.text,
      options: x.options || [],
    })),
    resumeCommand: q.resumeCommand ?? null,
  };
}

const state = buildState({ lookbackDays: Number(process.env.LOOKBACK_DAYS || 14) });
const byColumn = Object.fromEntries(COLUMN_ORDER.map((c) => [c, []]));

for (const p of state.projects) {
  const bucket = byColumn[p.column] ?? byColumn.parked;
  bucket.push(shapeProject(p));
}

const brief = {
  meta: {
    generatedAt: state.generatedAt,
    lookbackDays: state.lookbackDays,
    cmux: state.cmux,
    sources: state.sources,
    totals: state.totals,
  },
  needsYou: byColumn['needs-you'],
  working: byColumn.working,
  yourMove: byColumn['your-move'],
  parked: byColumn.parked,
  blockers: {
    explicit: state.questions.filter(isExplicit).map(shapeQuestion),
    followups: state.questions.filter((q) => !isExplicit(q)).map(shapeQuestion),
  },
};

console.log(JSON.stringify(brief, null, 0));