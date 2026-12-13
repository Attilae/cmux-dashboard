import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { contentSignature, requestId, compareRequests, requestCounts } from '../public/model.js';
import { sessionStatus, projectColumn } from '../lib/state.js';
import { parseCodexSession } from '../lib/codex.js';
import { sourceHealth } from '../lib/health.js';

test('poll timestamps do not change content identity; actual changes do', () => {
  const base = { generatedAt: 'a', projects: [{ name: 'one' }] };
  assert.equal(contentSignature(base), contentSignature({ ...base, generatedAt: 'b' }));
  assert.notEqual(contentSignature(base), contentSignature({ ...base, projects: [] }));
});

test('request identity includes agent, event and position, not wording', () => {
  const session = { agent: 'codex', id: 'session' };
  assert.notEqual(requestId(session, { id: 'event-1' }), requestId(session, { id: 'event-2' }));
  assert.equal(requestId(session, { id: 'event-2' }, 0), requestId(session, { id: 'event-2' }, 1));
  assert.notEqual(requestId(session, { at: 'same' }, 0), requestId(session, { at: 'same' }, 1));
  assert.notEqual(requestId(session, { id: 'event' }), requestId({ ...session, agent: 'claude' }, { id: 'event' }));
});

test('hidden requests remain counted and explicit requests sort before inferred ones', () => {
  const questions = [
    { id: 'follow', at: '2026-01-01', requestEvidence: 'inferred' },
    { id: 'new', at: '2026-01-03', requestEvidence: 'explicit' },
    { id: 'old', at: '2026-01-02', requestEvidence: 'plan-approval' },
  ];
  assert.deepEqual(questions.sort(compareRequests).map((q) => q.id), ['old', 'new', 'follow']);
  assert.deepEqual(requestCounts(questions, new Set(['old'])), { explicit: 2, followups: 1, hidden: 1 });
});

test('inferred follow-ups do not create Needs input, mixed project keeps active sessions', () => {
  const now = Date.now();
  const idle = { pending: [], ended: true, askedQuestions: ['Proceed?'], lastEventAt: new Date(now).toISOString() };
  assert.equal(sessionStatus(idle, now), 'idle');
  const working = { ...idle, ended: false };
  assert.equal(sessionStatus(working, now), 'working');
  const sessions = [{ status: 'question' }, { status: 'working' }];
  assert.equal(projectColumn(sessions, now, now), 'needs-you');
  assert.equal(sessions.filter((s) => s.status === 'working').length, 1);
});

test('Codex retains multiple async requests, ignores acceptance, clears synchronous answers', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cmux-parser-'));
  try {
    const file = path.join(dir, 'session.jsonl');
    const rows = [];
    const add = (payload) => rows.push({ type: 'response_item', timestamp: '2026-11-09T12:00:00Z', payload });
    const ask = (id, name) => add({ type: 'function_call', call_id: id, name, arguments: JSON.stringify({ questions: [{ question: 'Proceed?' }] }) });
    ask('async-1', 'request_user_input_async');
    add({ type: 'function_call_output', call_id: 'async-1', output: '{"accepted":true}' });
    ask('sync', 'request_user_input');
    add({ type: 'function_call_output', call_id: 'sync', output: '{"answers":{"q":"yes"}}' });
    ask('async-2', 'request_user_input_async');
    fs.writeFileSync(file, rows.map(JSON.stringify).join('\n'));
    assert.deepEqual(parseCodexSession(file, { id: 'test', cwd: dir }).pending.map((q) => q.id), ['async-1', 'async-2']);
    add({ type: 'message', role: 'user', content: [{ text: '<send_user_message_question_reply>yes</send_user_message_question_reply>' }] });
    fs.writeFileSync(file, rows.map(JSON.stringify).join('\n'));
    assert.equal(parseCodexSession(file, { id: 'test', cwd: dir }).pending.length, 0);
  } finally { fs.rmSync(dir, { recursive: true }); }
});

test('missing sources are reported as unavailable, not healthy empty data', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cmux-health-'));
  try { assert.ok(sourceHealth(dir).every((s) => !s.available && s.reason === 'not found')); }
  finally { fs.rmSync(dir, { recursive: true }); }
});
