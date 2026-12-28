import test from 'node:test';
import assert from 'node:assert/strict';
import { findPanelId, findTarget, findWorkspaceByDirectory } from '../lib/cmux.js';

const liveWs = (id, title, ...surfaces) => ({ id, title, panes: [{ surfaces: surfaces.map((s) => ({ id: s })) }] });
const tree = {
  windows: [
    { id: 'WIN-1', current: true, workspaces: [liveWs('WS-1', 'api', 'P-1', 'P-2'), liveWs('WS-2', 'web', 'P-3')] },
    { id: 'WIN-2', current: false, workspaces: [liveWs('WS-3', 'docs', 'P-4'), liveWs('WS-4', 'web', 'P-5')] },
  ],
};
const saved = (title, ...ids) => ({ title, processTitle: null, panels: ids.map((id) => ({ id })) });

test('a pane resolves to its live workspace, and to its window only when that is not current', () => {
  assert.deepEqual(findTarget(tree, saved('api', 'P-1'), 'p-2'), { windowId: null, workspaceId: 'WS-1', surfaceId: 'P-2' });
  assert.deepEqual(findTarget(tree, saved('api', 'P-1'), 'P-4'), { windowId: 'WIN-2', workspaceId: 'WS-3', surfaceId: 'P-4' });
  assert.equal(findTarget(tree, undefined, 'P-3').workspaceId, 'WS-2');
});

test('a closed pane falls back to its workspace; ambiguous or unknown workspaces resolve to nothing', () => {
  assert.deepEqual(findTarget(tree, saved('renamed', 'P-1'), 'gone'), { windowId: null, workspaceId: 'WS-1', surfaceId: null });
  assert.equal(findTarget(tree, saved('docs')).workspaceId, 'WS-3');
  assert.equal(findTarget(tree, saved('web')), null);
  assert.equal(findTarget(null, saved('api')), null);
});

test('folder fallback reads current_directory and needs a single match', () => {
  const list = { workspaces: [
    { id: 'A', current_directory: '/one' }, { id: 'B', current_directory: '/two' }, { id: 'C', current_directory: '/two' },
  ] };
  assert.equal(findWorkspaceByDirectory(list, '/one'), 'A');
  assert.equal(findWorkspaceByDirectory(list, '/two'), null);
});

test('sessions map to panes by Claude session ID or a unique Codex title', () => {
  const workspaces = [{ panels: [
    { id: 'P-1', sessionId: 'claude-1', title: 'x' },
    { id: 'P-2', title: 'Fix login | api' },
    { id: 'P-3', title: 'Same | api' }, { id: 'P-4', title: 'Same | api' },
  ] }];
  const codex = { agent: 'codex', id: 'c', cwd: '/dev/api', openInCmux: true };
  assert.equal(findPanelId({ agent: 'claude', id: 'claude-1' }, workspaces), 'P-1');
  assert.equal(findPanelId({ ...codex, title: 'Fix login' }, workspaces), 'P-2');
  assert.equal(findPanelId({ ...codex, title: 'Same' }, workspaces), null);
  assert.equal(findPanelId({ agent: 'claude', id: 'other', title: 'Fix login', cwd: '/dev/api' }, workspaces), null);
});
