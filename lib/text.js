/** Small text helpers shared by the Claude and Codex parsers. */

export function clip(s, n = 400) {
  if (!s) return '';
  s = String(s).trim();
  return s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s;
}

/** Wrapper text the agents inject into "user" turns that the person never typed. */
export function isSyntheticUserText(s) {
  if (!s) return true;
  const t = s.trimStart();
  return (
    t.startsWith('<') ||
    t.startsWith('# AGENTS.md') ||
    t.startsWith('Caveat:') ||
    t.startsWith('[Request interrupted') ||
    t.startsWith('This session is being continued from a previous conversation')
  );
}

/**
 * Pull the questions an agent put to the person out of its final message.
 * Looks at the tail of the message (where agents ask "Want me to…?") and keeps
 * whole sentences that end in a question mark.
 */
export function extractQuestions(text, max = 3) {
  if (!text) return [];
  const stripped = text
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]*)`/g, '$1');
  const lines = stripped
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  const tail = lines.slice(-8).join('\n');
  const found = [];
  for (const line of tail.split('\n')) {
    const clean = line.replace(/^[-*>#\d.)\s]+/, '').replace(/\*\*/g, '');
    // Split on sentence ends followed by whitespace, so "package.json" stays whole.
    for (let p of clean.split(/(?<=[.!?:])\s+(?=[\p{Lu}\d"“(])/u)) {
      p = p.trim();
      if (!/\?["”')\]]*$/.test(p)) continue;
      if (p.length < 8) continue;
      if (/^https?:/i.test(p)) continue;
      found.push(p);
    }
  }
  // De-duplicate and keep the last ones (closest to the end of the message).
  return [...new Set(found)].slice(-max);
}

export function toIso(ts) {
  if (ts == null) return null;
  if (typeof ts === 'number') {
    // cmux stores seconds; JS wants ms.
    return new Date(ts < 1e12 ? ts * 1000 : ts).toISOString();
  }
  const d = new Date(ts);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}
