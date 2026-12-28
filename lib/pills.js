import { cmux, readTree, findTarget, readCmuxWorkspaces, PILL_KEY } from './cmux.js';
import { isExplicit } from '../public/model.js';

const RESYNC_MS = 60_000; // repair pills after a pane moved or cmux restarted
const STYLE = ['--icon', 'hand.raised.fill', '--color', '#ff9500', '--priority', '100'];

function label(requests) {
  if (requests.length > 1) return `${requests.length} requests`;
  const [q] = requests;
  if (q.kind === 'plan') return 'Approve plan';
  if (q.kind === 'permission') return q.tool ? `Permission: ${q.tool}` : 'Permission';
  return 'Question';
}

/** Live workspace ID -> pill text. Only explicit requests from sessions open in a pane count. */
export function wantedPills(requests, tree) {
  const byWorkspace = new Map();
  for (const q of requests) {
    const id = q.panelId && isExplicit(q) && findTarget(tree, null, q.panelId)?.workspaceId;
    if (id) byWorkspace.set(id, [...(byWorkspace.get(id) || []), q]);
  }
  return new Map([...byWorkspace].map(([id, list]) => [id, label(list)]));
}

/** Keeps one sidebar pill per blocked workspace, and touches no other tool's pills. */
export function createPills({ run = cmux, tree = readTree, saved = () => readCmuxWorkspaces().workspaces } = {}) {
  const shown = new Map();
  let lastRequests = null;
  let lastSync = 0;
  let queue = Promise.resolve();

  async function apply(requests) {
    const signature = JSON.stringify(
      requests.filter((q) => q.panelId && isExplicit(q)).map((q) => [q.panelId, q.id, q.kind]),
    );
    const due = Date.now() - lastSync > RESYNC_MS;
    if (signature === lastRequests && !due) return;

    const live = await tree();
    if (!live?.windows) return;
    // Pills a previous run left behind when it was killed.
    for (const ws of saved()) {
      const id = ws.status.some((e) => e.key === PILL_KEY) && findTarget(live, ws)?.workspaceId;
      if (id && !shown.has(id)) shown.set(id, null);
    }
    const wanted = wantedPills(requests, live);
    const open = new Set(live.windows.flatMap((w) => (w.workspaces || []).map((ws) => ws.id)));
    for (const id of [...shown.keys()]) {
      if (wanted.has(id)) continue;
      if (open.has(id)) await run('clear-status', PILL_KEY, '--workspace', id);
      shown.delete(id);
    }
    for (const [id, text] of wanted) {
      if (shown.get(id) === text && !due) continue;
      await run('set-status', PILL_KEY, text, ...STYLE, '--workspace', id);
      shown.set(id, text);
    }
    lastRequests = signature;
    lastSync = Date.now();
  }

  return {
    /** Runs one at a time. A failure (cmux closed, socket refused) is retried on the next call. */
    sync(requests) {
      queue = queue.then(() => apply(requests)).catch(() => { lastRequests = null; });
      return queue;
    },
    clear() {
      queue = queue.then(async () => {
        for (const id of shown.keys()) await run('clear-status', PILL_KEY, '--workspace', id).catch(() => {});
        shown.clear();
      });
      return queue;
    },
  };
}
