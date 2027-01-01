// The players' usernames. Nobody else can have the same one; a 6-digit password, chosen by the server, brings a player back on another device.
// Also how often each has changed character. Kept in one file, players.json, next to the cats' names. The passwords are not in it, only a slow salted hash of each.
import { createHash, randomBytes, randomInt, scrypt, timingSafeEqual } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { CHANGES, WHO, check, same } from '../src/username.js';

const LONGEST = 600, DEVICES = 5, HOUR = 3600e3;
const sha = t => createHash('sha256').update(t).digest('base64url'), slow = (code, salt) => new Promise((yes, no) => scrypt(code, salt, 32, (e, k) => e ? no(e) : yes(k.toString('base64url')))), alike = (a, b) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

// limits: new names an hour from one address; wrong passwords in a quarter of an hour for one name, and from one address; names altogether
export async function makeAccounts({ folder, allowed, limits: L = {}, now = Date.now, log = () => {} }) {
  const limits = { names: 10, wrong: 5, wrongFrom: 20, asks: 240, all: 100000, ...L }, file = folder && join(folder, 'players.json'), all = new Map(), counts = new Map(); let writing = Promise.resolve(), queue = Promise.resolve(), changed = () => {};
  if (file) { await mkdir(folder, { recursive: true }); try { for (const p of JSON.parse(await readFile(file, 'utf8')).players) all.set(same(p.name), p); } catch (e) { if (e.code !== 'ENOENT') throw new Error(`players.json could not be read (${e.message}). Put it right or move it away; the server does not start without it, so that no name is given away twice.`); } }
  const keep = () => file ? writing = writing.catch(() => {}).then(async () => { await writeFile(file + '.new', JSON.stringify({ players: [...all.values()] }), { mode: 0o600 }); await rename(file + '.new', file); }) : writing;
  const count = (key, ms) => { const t = now(); if (counts.size > 5000) for (const [k, v] of counts) if (v.until <= t) counts.delete(k); let v = counts.get(key); if (!v || v.until <= t) counts.set(key, v = { n: 0, until: t + ms }); return v; }, often = (key, most, ms) => ++count(key, ms).n > most;
  const inTurn = f => { const p = queue.then(f); queue = p.catch(() => {}); return p; }; // one slow hash at a time, so that a crowd cannot fill the memory
  const give = p => { const key = randomBytes(24).toString('base64url'); p.keys = [...p.keys, sha(key)].slice(-DEVICES); return key; }, left = p => p.left ?? CHANGES, seen = p => ({ name: p.name, left: left(p), who: p.who ?? null });
  const known = (name, key) => { const p = typeof name === 'string' && typeof key === 'string' && key.length < 100 && all.get(same(name)); return p && p.keys.includes(sha(key)) ? p : null; };
  const heard = q => new Promise((yes, no) => { let t = ''; q.setEncoding('utf8'); q.on('data', d => { if ((t += d).length > LONGEST) { no(new Error('long')); q.pause(); } }); q.on('end', () => yes(t)); q.on('error', no); });
  const DO = {
    async ''(m, from) { // a new name
      const { name } = check(typeof m.name === 'string' ? m.name : ''); if (!name) return [400, { why: 'bad' }]; if (all.has(same(name))) return [409, { why: 'taken' }]; if (all.size >= limits.all || often('new ' + from, limits.names, HOUR)) return [429, { why: 'often' }];
      const p = { name, salt: randomBytes(16).toString('base64url'), hash: '', keys: [], left: CHANGES, since: new Date(now()).toISOString().slice(0, 10) }, code = String(randomInt(1e6)).padStart(6, '0'), key = give(p); all.set(same(name), p); // taken from this moment on, also for somebody who asks at the same time
      try { p.hash = await inTurn(() => slow(code, p.salt)); await keep(); } catch (e) { all.delete(same(name)); log(`players.json could not be written: ${e.message}`); return [500, { why: 'away' }]; } return [201, { ...seen(p), code, key }];
    },
    async enter(m, from) { // back on another device
      const p = typeof m.name === 'string' && all.get(same(m.name)), code = typeof m.code === 'string' ? m.code.replace(/\D/g, '') : '', wrong = [count('name ' + same(m.name).slice(0, 40), HOUR / 4), count('from ' + from, HOUR / 4)]; if (wrong[0].n >= limits.wrong || wrong[1].n >= limits.wrongFrom) return [429, { why: 'often' }];
      for (const w of wrong) w.n++; /* counted before the slow part, so that many at once do not slip through */ const hash = code.length === 6 && await inTurn(() => slow(code, p ? p.salt : 'nobody')); if (!p || !hash || !p.hash || !alike(hash, p.hash)) return [401, { why: 'wrong' }]; for (const w of wrong) w.n--; wrong[0].n = 0; const key = give(p); await keep(); return [200, { ...seen(p), key }];
    },
    async me(m) { const p = known(m.name, m.key); return p ? [200, seen(p)] : [401, { why: 'wrong' }]; },
    async character(m) { // the first one is free, after that each change counts
      const p = known(m.name, m.key); if (!p) return [401, { why: 'wrong' }]; if (typeof m.who !== 'string' || !WHO.test(m.who)) return [400, { why: 'bad' }]; if (p.who === m.who) return [200, seen(p)]; if (p.who && !left(p)) return [409, { why: 'none', ...seen(p) }];
      const was = { who: p.who, left: p.left }; if (p.who) p.left = left(p) - 1; p.who = m.who; try { await keep(); } catch (e) { Object.assign(p, was); log(`players.json could not be written: ${e.message}`); return [500, { why: 'away' }]; } changed(p); return [200, seen(p)];
    },
  };
  return { all, known, set onChange(f) { changed = f; }, async answer(q, r, address) { // /players, and what is below it; false for any other address
    const [, path, what = '', more, too] = q.url.split('?')[0].split('/'); if (path !== 'players' || too !== undefined) return false; const from = q.headers.origin, mine = allowed(from);
    const say = (code, m) => { r.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store', vary: 'Origin', ...(mine && { 'access-control-allow-origin': from }), ...(code === 413 && { connection: 'close' }) }); r.end(JSON.stringify(m)); return true; };
    if (!mine) return say(403, { why: 'refused' }); if (often('ask ' + address, limits.asks, 60000)) return say(429, { why: 'often' });
    if (q.method === 'GET' && what === 'name' && more) { let t; try { t = decodeURIComponent(more); } catch { return say(400, { why: 'bad' }); } const { name } = check(t); return name ? all.has(same(name)) ? say(409, { why: 'taken' }) : say(200, { name }) : say(400, { why: 'bad' }); }
    if (q.method !== 'POST' || more !== undefined || !Object.hasOwn(DO, what)) return say(404, { why: 'nothing here' });
    let m; try { m = JSON.parse(await heard(q)); if (!m || typeof m !== 'object') throw new Error('bad'); } catch (e) { return say(e.message === 'long' ? 413 : 400, { why: 'bad' }); } try { return say(...await DO[what](m, address)); } catch (e) { log(`players: ${e.message}`); return say(500, { why: 'away' }); }
  } };
}
