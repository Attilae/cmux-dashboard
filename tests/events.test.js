import test from 'node:test';
import assert from 'node:assert/strict';
import { applyEvent, sessionIdOf } from '../lib/events.js';
import { sessionStatus, permissionRequest } from '../lib/state.js';

const T = Date.parse('2026-12-28T12:00:00Z');
const iso = (offset) => new Date(T + offset).toISOString();
const hook = (name, offset, payload = {}) => ({
  type: 'event', name: `agent.hook.${name}`, source: 'claude', occurred_at: iso(offset),
  payload: { _source: 'claude', session_id: 'claude-abc', phase: 'received', ...payload },
});
const log = (extra = {}) => ({ pending: [], runningTools: [], ended: false, interrupted: false, lastEventAt: iso(0), ...extra });

test('hook events track a session under its log ID', () => {
  const sessions = new Map();
  assert.equal(applyEvent(sessions, hook('UserPromptSubmit', 0)), true);
  assert.equal(sessions.get('abc').state, 'working');
  assert.equal(applyEvent(sessions, hook('UserPromptSubmit', 1, { phase: 'completed' })), false);
  applyEvent(sessions, hook('Stop', 2));
  assert.equal(sessions.get('abc').state, 'idle');
  assert.equal(applyEvent(sessions, { type: 'heartbeat' }), false);
  assert.equal(applyEvent(sessions, { type: 'event', name: 'workspace.renamed' }), true);
});

test('session IDs are read from both cmux formats', () => {
  const id = '3f2b8c1e-0000-4000-8000-1234567890ab';
  const b64 = (s) => Buffer.from(s).toString('base64');
  assert.equal(sessionIdOf(`cmux-feed-v1:${b64('claude')}:${b64(id)}`, 'claude'), id);
  assert.equal(sessionIdOf(`cmux-feed-v1:${b64('claude')}:${b64(id).replace(/=+$/, '')}`, 'claude'), id);
  assert.equal(sessionIdOf(`claude-${id}`, 'claude'), id);
  assert.equal(sessionIdOf(id, 'claude'), id);
  assert.equal(sessionIdOf(undefined, 'claude'), null);
});

test('a permission prompt survives a Feed timeout and clears on a decision or a stop', () => {
  const sessions = new Map();
  const ask = () => applyEvent(sessions, hook('PermissionRequest', 0, { tool_name: 'Bash' }));
  const done = (status) => applyEvent(sessions, hook('PermissionRequest', 9, { phase: 'completed', tool_name: 'Bash', result: { status } }));
  ask();
  assert.equal(done('timed_out'), false);
  assert.equal(sessions.get('abc').permission.tool, 'Bash');
  assert.equal(done('resolved'), true);
  assert.equal(sessions.get('abc').permission, null);
  ask();
  applyEvent(sessions, hook('Stop', 10));
  assert.equal(sessions.get('abc').permission, null);
});

test('a permission request is listed only while the tool that asked is unfinished', () => {
  const live = { state: 'working', at: T, permission: { tool: 'Bash', at: T } };
  assert.equal(permissionRequest(log({ runningTools: [{ name: 'Bash', at: iso(-500) }] }), live).kind, 'permission');
  assert.equal(permissionRequest(log(), live), null);
  assert.equal(permissionRequest(log({ runningTools: [{ name: 'Bash', at: iso(60_000) }] }), live), null);
  assert.equal(permissionRequest(log({ pending: [{}], runningTools: [{ name: 'Bash', at: iso(-500) }] }), live), null);
});

test('live state beats the log age guess, but not a newer log', () => {
  const min = 60_000;
  assert.equal(sessionStatus(log(), T + 10 * min), 'idle');
  assert.equal(sessionStatus(log(), T + 10 * min, { state: 'working', at: T }), 'working');
  assert.equal(sessionStatus(log(), T + 31 * min, { state: 'working', at: T }), 'idle');
  assert.equal(sessionStatus(log(), T + 1000, { state: 'idle', at: T }), 'idle');
  assert.equal(sessionStatus(log({ lastEventAt: iso(min) }), T + min, { state: 'idle', at: T }), 'working');
  assert.equal(sessionStatus(log({ ended: true, interrupted: true, lastEventAt: iso(min) }), T + min, { state: 'working', at: T }), 'idle');
  assert.equal(sessionStatus(log({ ended: true }), T + 2000, { state: 'working', at: T + 1000 }), 'working');
});
