import fs from 'node:fs';

/**
 * Read the last `bytes` of a file and return complete JSON lines, parsed.
 * Large session logs (tens of MB) only need their tail for "where it stands".
 */
export function readJsonlTail(file, bytes = 1_500_000) {
  let fd;
  try {
    fd = fs.openSync(file, 'r');
    const { size } = fs.fstatSync(fd);
    const start = Math.max(0, size - bytes);
    const buf = Buffer.alloc(size - start);
    fs.readSync(fd, buf, 0, buf.length, start);
    let text = buf.toString('utf8');
    if (start > 0) {
      const nl = text.indexOf('\n');
      text = nl === -1 ? '' : text.slice(nl + 1);
    }
    return parseLines(text);
  } catch {
    return [];
  } finally {
    if (fd !== undefined) fs.closeSync(fd);
  }
}

/** Read the first line of a file (session_meta lines can be very long). */
export function readFirstLine(file, maxBytes = 4_000_000) {
  let fd;
  try {
    fd = fs.openSync(file, 'r');
    const chunk = 64 * 1024;
    let out = '';
    let pos = 0;
    while (pos < maxBytes) {
      const buf = Buffer.alloc(chunk);
      const n = fs.readSync(fd, buf, 0, chunk, pos);
      if (n <= 0) break;
      const s = buf.subarray(0, n).toString('utf8');
      const nl = s.indexOf('\n');
      if (nl !== -1) return safeJson(out + s.slice(0, nl));
      out += s;
      pos += n;
    }
    return safeJson(out);
  } catch {
    return null;
  } finally {
    if (fd !== undefined) fs.closeSync(fd);
  }
}

export function parseLines(text) {
  const rows = [];
  for (const line of text.split('\n')) {
    if (!line) continue;
    const row = safeJson(line);
    if (row) rows.push(row);
  }
  return rows;
}

export function safeJson(s) {
  try {
    return JSON.parse(s);
  } catch {
    return null;
  }
}

export function statSafe(p) {
  try {
    return fs.statSync(p);
  } catch {
    return null;
  }
}

export function listDir(p) {
  try {
    return fs.readdirSync(p, { withFileTypes: true });
  } catch {
    return [];
  }
}

/**
 * Cache parsed results per file, keyed on mtime + size, so polling every few
 * seconds only re-reads logs that actually changed.
 */
export class FileCache {
  constructor() {
    this.map = new Map();
  }
  get(file, stat, compute) {
    const key = `${stat.mtimeMs}:${stat.size}`;
    const hit = this.map.get(file);
    if (hit && hit.key === key) return hit.value;
    const value = compute();
    this.map.set(file, { key, value });
    return value;
  }
}
