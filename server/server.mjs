// The Grove's game server. There is one world, and everybody is in it: the server runs the neighbours, animals and night creatures (src/village.js), and passes on where
// the players are. Only the usernames (accounts.mjs), the cats' names (cats.mjs) and the story games (stories.mjs) are kept.
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';
import { WebSocketServer } from 'ws';
import { Village, STEP, walker } from '../src/village.js';
import { worldClock } from '../src/day.js';
import { VERSION, decode } from '../src/friends.js';
import { owner } from '../src/hoop.js';
import { makeAccounts } from './accounts.mjs';
import { makeCats } from './cats.mjs';
import { BOLT, makePlay } from './play.mjs';
import { makeStories } from './stories.mjs';

export { VERSION };
const LONGEST = 14; // of a cat's name
const WORD = /^[a-z0-9]{1,12}$/, KINDS = new Set(['rt5', 'kid', 'walk', 'adult', 'car', 'bike']);
// One line, no control or direction-changing characters
const tidy = t => [...String(t ?? '').normalize('NFC').replace(/\p{C}/gu, '').replace(/\s+/g, ' ').trim()].slice(0, LONGEST).join('').trim();
// What a player says about themselves, checked: [ms, x, y, z, heading, speed, steer, lean, climb, tilt, throttle, braking, kind, paint, car, move, seconds into it, face, waving, where they look, indoors, gun (0 none, 1 standing, 2 kneeling), how high it points]
const LIMITS = [1e13, 5000, 500, 5000, 1e4, 80, 2, 2, 2, 2, 1, 1], words = [[14, 1], [15, 1], [17, 1]];
export function checked(s) {
  if (!Array.isArray(s) || s.length !== 23) return null;
  for (let i = 0; i < 12; i++) if (typeof s[i] !== 'number' || !Number.isFinite(s[i]) || Math.abs(s[i]) > LIMITS[i]) return null;
  if (!KINDS.has(s[12]) || !Number.isInteger(s[13]) || s[13] < 0 || s[13] > 20) return null;
  for (const [i] of words) if (s[i] !== 0 && !(typeof s[i] === 'string' && WORD.test(s[i]))) return null;
  if (typeof s[16] !== 'number' || !(s[16] >= 0 && s[16] < 1e6) || s[18] !== 0 && s[18] !== 1) return null; if (typeof s[19] !== 'number' || !(Math.abs(s[19]) < 1e4) || s[20] !== 0 && s[20] !== 1 || ![0, 1, 2].includes(s[21]) || typeof s[22] !== 'number' || !(Math.abs(s[22]) <= 2)) return null; return s;
}

const data = f => JSON.parse(readFileSync(new URL('../data/' + f, import.meta.url)));
export async function startServer({ port = 8080, host, origins = ['https://the-grove-seg.vercel.app'], most = 40, perAddress = 12, behindProxy = false, beat = 100, quiet = 20000, folder, often, limits, clock = worldClock, adminKey = '', now, log = () => {} } = {}) {
  const from = new Map(); let stories = null; const village = new Village(data('world.json'), data('spots.json'), { ...clock(), clock: () => stories?.clock() ?? clock() }), world = { players: new Map(), tag: null, village }; let nextId = 1;
  const allowed = o => origins.includes('*') || origins.includes(o), cats = await makeCats({ folder, tidy, allowed, often, log }), accounts = await makeAccounts({ folder, allowed, limits, log });
  stories = await makeStories({ village, real: clock, folder, allowed, log, now, key: adminKey, builtin: new URL('../data/stories/', import.meta.url), numbers: new Map(data('house-numbers.json').homes.map(h => [h.no, h.index])), players: () => [...world.players.values()], tell(m, id) { const text = JSON.stringify(m); for (const p of id === undefined ? world.players.values() : [world.players.get(id)]) if (p?.stories) send(p.ws, text); } });
  const addressOf = q => behindProxy && String(q.headers['x-forwarded-for'] ?? '').split(',').pop().trim() || q.socket.remoteAddress; // the last one is the one the proxy itself saw
  const http = createServer(async (q, r) => { if (q.url === '/health') { r.writeHead(200, { 'content-type': 'application/json' }); r.end(JSON.stringify({ ok: true, players: world.players.size })); } else if (!await cats.answer(q, r, addressOf(q)) && !await accounts.answer(q, r, addressOf(q)) && !await stories.answer(q, r, addressOf(q))) { r.writeHead(404); r.end(); } });
  const wss = new WebSocketServer({ noServer: true, maxPayload: 1024, perMessageDeflate: false });
  http.on('upgrade', (q, socket, head) => {
    const no = (code, why) => { socket.end(`HTTP/1.1 ${code} ${why}\r\nConnection: close\r\n\r\n`); }, a = addressOf(q); socket.on('error', () => {});
    if (!allowed(q.headers.origin)) return no(403, 'Forbidden'); if ((from.get(a) ?? 0) >= perAddress) return no(429, 'Too Many Requests');
    from.set(a, (from.get(a) ?? 0) + 1); socket.once('close', () => { const n = from.get(a) - 1; n > 0 ? from.set(a, n) : from.delete(a); });
    wss.handleUpgrade(q, socket, head, ws => wss.emit('connection', ws));
  });
  const send = (ws, m) => { if (ws.readyState !== 1 || ws.bufferedAmount >= 65536) return false; ws.send(typeof m === 'string' ? m : JSON.stringify(m)); return true; }; // whoever cannot keep up misses a few
  const tell = (room, m, but) => { const text = JSON.stringify(m); for (const p of room.players.values()) if (p !== but) send(p.ws, text); }, hours = () => ({ hour: village.hour, day: village.day, ...(stories.game && { pace: stories.game.pace() }) });
  const play = makePlay({ send, tell }), looks = a => a.who?.startsWith('me:') ? a.who.slice(3) : '';
  accounts.onChange = a => { for (const p of world.players.values()) if (p.account === a) { p.look = looks(a); tell(world, { t: 'look', id: p.id, look: p.look, name: p.name }, p); } };
  const gone = me => { if (world.players.get(me.id) !== me) return; world.players.delete(me.id); village.put(me.id, null); tell(world, { t: 'go', id: me.id }); log(`out: ${world.players.size} players`); };
  const DO = { // what a player does with those who live here
    hi(me, m) { const t = Date.now(); if (t < (me.greets ?? 0)) return; me.greets = t + 400; village.hi(me.id, Number(m.reach) || 12, m.horn === true); },
    story(me, m) { stories.hear(me, m); }, // talks to somebody in a story game
    cat(me, m) { if (m.on === true) { if (Number.isInteger(m.i)) village.pick(me.id, m.i); } else village.putDown(me.id); },
    ball(me, m) { // pick a basketball up, shoot it, or put it down; whoever asks for one they cannot have is told so
      const { balls } = village; if (m.do === 'drop') return balls.drop(me.id); const free = Date.now() >= (me.stunned ?? 0);
      if (m.do === 'take') { if (!free || !balls.take(me.id, village.players.get(me.id), m.i, 1.5)) send(me.ws, { t: 'ball', no: true }); } else if (m.do === 'shoot') { const plan = free && balls.shoot(me.id, owner(me.name)); send(me.ws, plan ? { t: 'ball', ...plan } : { t: 'ball', no: true }); }
    },
  };
  wss.on('connection', ws => {
    let me = null, allowance = 40, last = Date.now(); ws.alive = true; const late = setTimeout(() => ws.close(1008, 'no hello'), 8000);
    const bye = why => { send(ws, { t: 'no', why }); ws.close(1008, why); };
    ws.on('pong', () => { ws.alive = true; }); ws.on('error', () => {});
    ws.on('message', (data, binary) => {
      const now = Date.now(); allowance = Math.min(40, allowance + (now - last) * 0.03); last = now; if (--allowance < 0) return ws.close(1008, 'too fast'); if (binary) return ws.close(1003);
      let m; try { m = JSON.parse(data); } catch { return ws.close(1007); } if (!m || typeof m !== 'object') return ws.close(1007);
      if (!me) {
        if (m.t !== 'hi') return; clearTimeout(late); if (m.v !== VERSION) return bye('old'); const account = accounts.known(m.name, m.key); if (!account) return bye('name');
        for (const p of [...world.players.values()]) if (p.account === account) { gone(p); send(p.ws, { t: 'no', why: 'twice' }); p.ws.close(1008, 'twice'); } if (world.players.size >= most) return bye('full'); // the same player on a second device: the last one counts
        me = { id: nextId++, name: account.name, account, look: looks(account), ws, state: null, fresh: false, told: new Map(), stories: m.story === 1 }; send(ws, { t: 'in', id: me.id, who: [...world.players.values()].map(p => [p.id, p.name, p.state, p.look]), time: hours(), ...play.news(world) });
        tell(world, { t: 'come', id: me.id, name: me.name, look: me.look }); world.players.set(me.id, me); stories.join(me.id); log(`in: ${world.players.size} players`); return;
      }
      if (world.players.get(me.id) !== me) return;
      if (m.t === 'me') { const s = m.s === null ? null : checked(m.s); if (m.s !== null && !s) return; me.state = s; me.fresh = true; village.put(me.id, s && walker(decode(s))); if (!s) me.told.clear(); }
      else if (Object.hasOwn(DO, m.t)) DO[m.t](me, m); else if (play.hear(me, world, m) === 'shot') { const { from: a, to: b } = m; village.shoot(me.id, typeof m.npc === 'string' ? m.npc : null, Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) / BOLT); }
    });
    ws.on('close', () => { clearTimeout(late); if (me) gone(me); });
  });
  // Ten times a second the world moves on, and everybody hears where the players are who moved, and what is new about those who live here
  let then = performance.now(), behind = 0, beats = 0, wasRunning = null; const turn = () => {
    const now = performance.now(); behind = Math.min(0.5, behind + (now - then) / 1000); then = now; while (behind >= STEP) { behind -= STEP; stories.step(STEP); village.step(STEP); } play.step(world); const all = [...world.players.values()]; for (const p of all) if (Date.now() < (p.stunned ?? 0)) village.balls.drop(p.id);
    const news = all.filter(p => p.fresh); for (const p of news) p.fresh = false; if (news.length) for (const p of all) { const others = news.filter(q => q !== p); if (others.length) send(p.ws, { t: 's', p: others.map(q => [q.id, q.state]) }); }
    beats++; const running = stories.game; if (beats % 50 === 0 || running && !running.steady && beats % 4 === 0 || wasRunning !== running) tell(world, { t: 'clock', ...hours() }); wasRunning = running; if (!village.players.size) return; const now2 = village.snapshot(); for (const p of all) { const you = village.players.get(p.id); if (you && !send(p.ws, Village.told(now2, you, p.told, p.stories))) p.told.clear(); } // somebody who missed one is told everything again
  }, ticking = setInterval(() => { try { turn(); } catch (e) { log(`the world stumbled: ${e.stack}`); } }, beat);
  const checking = setInterval(() => { for (const ws of wss.clients) { if (!ws.alive) { ws.terminate(); continue; } ws.alive = false; ws.ping(); } }, quiet);
  return new Promise((yes, no) => { http.once('error', no); http.listen(port, host, () => yes({ port: http.address().port, world, village, accounts, stories, stop: () => new Promise(done => { clearInterval(ticking); clearInterval(checking); for (const ws of wss.clients) ws.terminate(); http.close(done); }) })); });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const e = process.env, list = t => t.split(',').map(s => s.trim().replace(/\/$/, '')).filter(Boolean);
  const { port, stop } = await startServer({ port: Number(e.PORT ?? 8080), ...(e.ORIGINS && { origins: list(e.ORIGINS) }), ...(e.MOST && { most: Number(e.MOST) }), behindProxy: e.BEHIND_PROXY === '1', folder: e.DATA, adminKey: e.ADMIN_KEY, log: t => console.log(new Date().toISOString(), t) });
  console.log(`The Grove server is listening on port ${port}`); for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => { stop().then(() => process.exit(0)); });
}
