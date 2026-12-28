import test from 'node:test';
import assert from 'node:assert/strict';
import { createPills, wantedPills } from '../lib/pills.js';

const ws = (id, ...surfaces) => ({ id, title: id, panes: [{ surfaces: surfaces.map((s) => ({ id: s })) }] });
const tree = { windows: [{ id: 'W', current: true, workspaces: [ws('A', 'a1', 'a2'), ws('B', 'b1')] }] };
const ask = (panelId, kind = 'choice', extra = {}) => ({ id: `${panelId}:${kind}`, panelId, kind, requestEvidence: 'explicit', ...extra });

function setup(options = {}) {
  const calls = [];
  const run = async (command, key, ...rest) => {
    if (options.fail?.()) throw new Error('socket closed');
    calls.push([command, rest.at(-1), command === 'set-status' ? rest[0] : null]);
  };
  return { calls, pills: createPills({ run, tree: async () => tree, saved: () => options.saved || [] }) };
}

test('pill text names the request, counts several, and skips follow-ups and closed panes', () => {
  assert.deepEqual([...wantedPills([ask('a1', 'permission', { tool: 'Bash' }), ask('b1', 'plan')], tree)], [['A', 'Permission: Bash'], ['B', 'Approve plan']]);
  assert.deepEqual([...wantedPills([ask('a1'), ask('a2')], tree)], [['A', '2 requests']]);
  assert.equal(wantedPills([ask('b1', 'asked', { requestEvidence: 'inferred' }), ask('gone'), ask(null)], tree).size, 0);
});

test('a pill is set once, then cleared when answered', async () => {
  const { calls, pills } = setup();
  await pills.sync([ask('a1')]);
  await pills.sync([ask('a1')]);
  await pills.sync([]);
  assert.deepEqual(calls, [['set-status', 'A', 'Question'], ['clear-status', 'A', null]]);
});

test('leftover pills are cleared, and shutdown clears the rest', async () => {
  const { calls, pills } = setup({ saved: [{ title: 'B', panels: [{ id: 'b1' }], status: [{ key: 'agent_board' }] }] });
  await pills.sync([ask('a1')]);
  await pills.clear();
  assert.deepEqual(calls, [['clear-status', 'B', null], ['set-status', 'A', 'Question'], ['clear-status', 'A', null]]);
});

test('a failed update is retried on the next sync', async () => {
  let down = true;
  const { calls, pills } = setup({ fail: () => down });
  await pills.sync([ask('a1')]);
  down = false;
  await pills.sync([ask('a1')]);
  assert.deepEqual(calls, [['set-status', 'A', 'Question']]);
});
