import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildState } from './lib/state.js';
import { followCmux } from './lib/events.js';
import { createPills } from './lib/pills.js';
import { readCmuxWorkspaces, focusInCmux } from './lib/cmux.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC = path.join(HERE, 'public');
const PORT = Number(process.env.PORT || 4317);
const HOST = process.env.HOST || '127.0.0.1';
const DEFAULT_DAYS = Number(process.env.LOOKBACK_DAYS || 14);

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
};

function send(res, status, body, type = 'application/json; charset=utf-8') {
  res.writeHead(status, { 'content-type': type, 'cache-control': 'no-store' });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}

function readBody(req) {
  return new Promise((resolve) => {
    let data = '';
    req.on('data', (c) => {
      data += c;
      if (data.length > 10_000) req.destroy();
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(data || '{}'));
      } catch {
        resolve({});
      }
    });
  });
}

const STANDBY = process.argv.includes('--standby');
const STANDBY_RETRY_MS = 3000;

const listeners = new Set();
let live = null; // set once this process owns the port, so a waiting server never touches cmux
function onCmuxChange() {
  syncPills();
  for (const res of listeners) res.write('event: change\ndata: {}\n\n');
}
setInterval(() => {
  for (const res of listeners) res.write(': keep-alive\n\n');
}, 25_000).unref();

// Sidebar pills work with no board open. Codex requests don't arrive as events, hence the timer.
const pills = process.env.SIDEBAR_PILLS === '0' ? null : createPills();
function syncPills() {
  if (!pills || !live?.connected) return;
  try {
    pills.sync(buildState({ lookbackDays: DEFAULT_DAYS, live }).questions);
  } catch (err) {
    console.error(err);
  }
}
setInterval(syncPills, 10_000).unref();

let closing = false;
async function shutdown() {
  if (closing) return;
  closing = true;
  live?.stop();
  await Promise.race([pills?.clear(), new Promise((done) => setTimeout(done, 2000))]);
  process.exit();
}
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, shutdown);
process.on('exit', () => live?.stop());

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);

  // The API reads private session logs: answer only same-origin browser calls.
  const origin = req.headers.origin;
  if (origin && !/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(origin)) {
    return send(res, 403, { error: 'forbidden origin' });
  }

  try {
    if (req.method === 'GET' && url.pathname === '/api/state') {
      const days = Math.min(90, Math.max(1, Number(url.searchParams.get('days')) || DEFAULT_DAYS));
      return send(res, 200, buildState({ lookbackDays: days, live }));
    }

    // Says only that something changed; the page then fetches /api/state.
    if (req.method === 'GET' && url.pathname === '/api/events') {
      res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' });
      res.write('retry: 3000\n\n');
      listeners.add(res);
      res.on('close', () => listeners.delete(res));
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/focus') {
      const { key, panelId } = await readBody(req);
      const pane = typeof panelId === 'string' ? panelId : null;
      const ws = readCmuxWorkspaces().workspaces.find((w) => w.key === key);
      if (!ws && !pane) return send(res, 404, { ok: false, error: 'That workspace is no longer in cmux.' });
      return send(res, 200, await focusInCmux(ws, pane));
    }

    if (req.method === 'GET') {
      const rel = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
      const file = path.join(PUBLIC, path.normalize(rel));
      if (!file.startsWith(PUBLIC + path.sep)) return send(res, 404, 'not found', 'text/plain');
      fs.readFile(file, (err, buf) => {
        if (err) return send(res, 404, 'not found', 'text/plain');
        send(res, 200, buf, TYPES[path.extname(file)] || 'application/octet-stream');
      });
      return;
    }

    send(res, 405, { error: 'method not allowed' });
  } catch (err) {
    console.error(err);
    send(res, 500, { error: String(err?.message || err) });
  }
});

let waiting = false;
server.on('error', (err) => {
  if (err.code !== 'EADDRINUSE') throw err;
  if (!STANDBY) {
    console.error(`Port ${PORT} is in use. The board may already be running: http://127.0.0.1:${PORT}`);
    process.exit(1);
  }
  if (!waiting) console.log(`Port ${PORT} is in use, probably by another board. Waiting to take over if it stops.`);
  waiting = true;
  setTimeout(() => server.listen(PORT, HOST), STANDBY_RETRY_MS);
});

server.on('listening', () => {
  live = followCmux(onCmuxChange);
  const inCmux = !!process.env.CMUX_SOCKET_PATH || !!process.env.CMUX_WORKSPACE_ID;
  console.log(`cmux dashboard → http://${HOST === '0.0.0.0' ? 'localhost' : HOST}:${PORT}`);
  if (!inCmux) {
    console.log('Tip: start it from a cmux terminal so "Open in cmux" can switch workspaces.');
  }
});

server.listen(PORT, HOST);
