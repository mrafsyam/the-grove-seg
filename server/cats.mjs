// The cats' names, the same for everybody who plays. They are the one thing the server keeps: in one small file, so that they outlive a restart.
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

export const COATS = ['ginger', 'tabby', 'tuxedo', 'calico'];
const MOST = 400; // characters somebody may send

// folder: where to keep them (without one they last until the server stops); tidy(text): a clean name, or ''; often: changes a minute from one address
export async function makeCats({ folder, tidy, allowed, often = 10, now = Date.now, log = () => {} }) {
  const file = folder && join(folder, 'cats.json'), names = {}, lately = new Map(); let writing = Promise.resolve();
  if (file) { await mkdir(folder, { recursive: true }); try { const kept = JSON.parse(await readFile(file, 'utf8')); for (const c of COATS) { const n = tidy(kept?.[c]); if (n) names[c] = n; } } catch (e) { if (e.code !== 'ENOENT') { log(`cats.json could not be read (${e.message}); it is kept as cats.broken.json`); await rename(file, join(folder, 'cats.broken.json')).catch(() => {}); } } }
  // first beside the file, then in its place, one after the other: a power cut leaves the old names or the new ones
  const keep = () => file ? writing = writing.catch(() => {}).then(async () => { await writeFile(file + '.new', JSON.stringify(names)); await rename(file + '.new', file); }) : writing;
  const mayNow = a => { const t = now(); for (const [k, v] of lately) if (t - v.since > 60000) lately.delete(k); const v = lately.get(a) ?? { since: t, n: 0 }; lately.set(a, v); return ++v.n <= often; };
  const heard = q => new Promise((yes, no) => { let t = ''; q.setEncoding('utf8'); q.on('data', d => { if ((t += d).length > MOST) { no(new Error('long')); q.pause(); } }); q.on('end', () => yes(t)); q.on('error', no); });
  // Answers /cats (read) and /cats/<coat> (give a name); false for any other address
  return { names, async answer(q, r, address) {
    const [, path, coat, more] = q.url.split('?')[0].split('/'); if (path !== 'cats' || more !== undefined) return false;
    const from = q.headers.origin, mine = allowed(from), say = (code, m) => { r.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store', vary: 'Origin', ...(mine && { 'access-control-allow-origin': from }), ...(code === 413 && { connection: 'close' }) }); r.end(JSON.stringify(m)); return true; };
    if (q.method === 'GET' && coat === undefined) return say(200, { cats: names });
    if (q.method !== 'POST' || !COATS.includes(coat)) return say(404, { why: 'nothing here' }); if (!mine) return say(403, { why: 'another website' }); if (!mayNow(address)) return say(429, { why: 'too often' });
    let name; try { const t = JSON.parse(await heard(q))?.name; name = typeof t === 'string' ? tidy(t) : ''; } catch (e) { return say(e.message === 'long' ? 413 : 400, { why: 'not understood' }); } if (!name) return say(400, { why: 'no name' });
    const before = names[coat]; if (name !== before) { names[coat] = name; try { await keep(); } catch (e) { if (names[coat] === name) { if (before) names[coat] = before; else delete names[coat]; } log(`cats.json could not be written: ${e.message}`); return say(500, { why: 'not kept' }); } }
    return say(200, { cats: names });
  } };
}
