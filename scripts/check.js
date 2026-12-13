// Prints what the dashboard would show, without starting the server.
import { buildState } from '../lib/state.js';

const t0 = performance.now();
const state = buildState({ lookbackDays: Number(process.env.LOOKBACK_DAYS || 14) });
const ms = Math.round(performance.now() - t0);

console.log(`Built in ${ms} ms — ${state.totals.projects} projects, ${state.totals.sessions} sessions, ${state.totals.questions} open questions`);
console.log(`cmux layout: ${state.cmux.found ? `${state.cmux.workspaces} workspaces, saved ${state.cmux.savedAt}` : 'not found'}\n`);

for (const p of state.projects) {
  console.log(`[${p.column.padEnd(9)}] ${p.name}  (${p.source}, ${p.counts.claude} claude / ${p.counts.codex} codex)  last ${p.lastActivity || '—'}`);
  if (p.standing?.text) console.log(`             ↳ ${p.standing.text.slice(0, 140)}`);
}

console.log('\nQuestions:');
for (const q of state.questions.slice(0, 15)) {
  console.log(`- ${q.project} · ${q.agent} · ${q.kind} · ${q.at}`);
  for (const x of q.questions) console.log(`    ? ${x.text.slice(0, 150)}${x.options?.length ? `  [${x.options.join(' | ')}]` : ''}`);
}
