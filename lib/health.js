import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

/** Source availability, not a claim that every record in every log is valid. */
export function sourceHealth(home = os.homedir()) {
  return [
    ['cmux', path.join(home, 'Library/Application Support/cmux/session-com.cmuxterm.app.json'), true],
    ['Claude', path.join(home, '.claude/projects'), false],
    ['Codex', path.join(home, '.codex/sessions'), false],
  ].map(([name, location, json]) => {
    try {
      if (json) {
        const data = JSON.parse(fs.readFileSync(location, 'utf8'));
        if (!data || !Array.isArray(data.windows)) throw new Error('Invalid layout');
      } else fs.readdirSync(location);
      return { name, available: true };
    } catch (error) {
      return { name, available: false, reason: error.code === 'ENOENT' ? 'not found' : 'could not be read' };
    }
  });
}
