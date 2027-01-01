// The Grove's game server: passes on where everybody in a room is, and forgets a room when the last player leaves. Only the cats' names are kept, see cats.mjs.
import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';
import { WebSocketServer } from 'ws';
import { makeCats } from './cats.mjs';
import { makePlay } from './play.mjs';

export const VERSION = 1, ROOM = /^[a-z0-9]{8}$/, LONGEST = 14, LOOK = /^\d{1,2}(\.\d{1,2}){12,23}$/; // a character somebody made: only numbers, see src/look.js
const WORD = /^[a-z0-9]{1,12}$/, KINDS = new Set(['rt5', 'kid', 'walk', 'adult', 'car']), RATES = new Set(['stop', 'normal', 'fast']);
// A name as others see it: one line, no control or direction-changing characters, no more than 14 characters
const tidy = t => [...String(t ?? '').normalize('NFC').replace(/\p{C}/gu, '').replace(/\s+/g, ' ').trim()].slice(0, LONGEST).join('').trim();
export const tidyName = t => tidy(t) || 'Player';
// What a player says about themselves, checked: [ms, x, y, z, heading, speed, steer, lean, climb, tilt, throttle, braking, kind, paint, car, move, seconds into it, face, waving]
const LIMITS = [1e13, 5000, 500, 5000, 1e4, 80, 2, 2, 2, 2, 1, 1], words = [[14, 1], [15, 1], [17, 1]];
export function checked(s) {
  if (!Array.isArray(s) || s.length !== 19) return null;
  for (let i = 0; i < 12; i++) if (typeof s[i] !== 'number' || !Number.isFinite(s[i]) || Math.abs(s[i]) > LIMITS[i]) return null;
  if (!KINDS.has(s[12]) || !Number.isInteger(s[13]) || s[13] < 0 || s[13] > 20) return null;
  for (const [i] of words) if (s[i] !== 0 && !(typeof s[i] === 'string' && WORD.test(s[i]))) return null;
  if (typeof s[16] !== 'number' || !(s[16] >= 0 && s[16] < 1e6) || s[18] !== 0 && s[18] !== 1) return null; return s;
}
const looks = t => typeof t === 'string' && LOOK.test(t) ? t : '';
const time = m => typeof m.hour === 'number' && m.hour >= 0 && m.hour < 24 && Number.isInteger(m.day) && m.day >= 0 && m.day < 1e6 && RATES.has(m.rate) ? { hour: m.hour, day: m.day, rate: m.rate } : null;

export async function startServer({ port = 8080, host, origins = ['https://the-grove-seg.vercel.app'], most = 12, rooms: mostRooms = 200, perAddress = 12, behindProxy = false, beat = 100, quiet = 20000, folder, often, log = () => {} } = {}) {
  const rooms = new Map(), from = new Map(); let nextId = 1;
  const allowed = o => origins.includes('*') || origins.includes(o), cats = await makeCats({ folder, tidy, allowed, often, log });
  const http = createServer(async (q, r) => { if (q.url === '/health') { r.writeHead(200, { 'content-type': 'application/json' }); r.end(JSON.stringify({ ok: true, rooms: rooms.size, players: [...rooms.values()].reduce((n, x) => n + x.players.size, 0) })); } else if (!await cats.answer(q, r, addressOf(q))) { r.writeHead(404); r.end(); } });
  const addressOf = q => behindProxy && String(q.headers['x-forwarded-for'] ?? '').split(',').pop().trim() || q.socket.remoteAddress; // the last one is the one the proxy itself saw
  const wss = new WebSocketServer({ noServer: true, maxPayload: 1024, perMessageDeflate: false });
  http.on('upgrade', (q, socket, head) => {
    const no = (code, why) => { socket.end(`HTTP/1.1 ${code} ${why}\r\nConnection: close\r\n\r\n`); }, a = addressOf(q); socket.on('error', () => {});
    if (!allowed(q.headers.origin)) return no(403, 'Forbidden'); if ((from.get(a) ?? 0) >= perAddress) return no(429, 'Too Many Requests');
    from.set(a, (from.get(a) ?? 0) + 1); socket.once('close', () => { const n = from.get(a) - 1; n > 0 ? from.set(a, n) : from.delete(a); });
    wss.handleUpgrade(q, socket, head, ws => wss.emit('connection', ws));
  });
  const send = (ws, m) => { if (ws.readyState === 1 && ws.bufferedAmount < 65536) ws.send(typeof m === 'string' ? m : JSON.stringify(m)); }; // whoever cannot keep up misses a few
  const tell = (room, m, but) => { const text = JSON.stringify(m); for (const p of room.players.values()) if (p !== but) send(p.ws, text); };
  const play = makePlay({ send, tell });
  wss.on('connection', ws => {
    let me = null, room = null, code = '', allowance = 40, last = Date.now(); ws.alive = true; const late = setTimeout(() => ws.close(1008, 'no hello'), 8000);
    const bye = why => { send(ws, { t: 'no', why }); ws.close(1008, why); };
    ws.on('pong', () => { ws.alive = true; }); ws.on('error', () => {});
    ws.on('message', (data, binary) => {
      const now = Date.now(); allowance = Math.min(40, allowance + (now - last) * 0.03); last = now; if (--allowance < 0) return ws.close(1008, 'too fast'); if (binary) return ws.close(1003);
      let m; try { m = JSON.parse(data); } catch { return ws.close(1007); } if (!m || typeof m !== 'object') return ws.close(1007);
      if (!me) {
        if (m.t !== 'hi') return; clearTimeout(late); if (m.v !== VERSION) return bye('old'); if (typeof m.room !== 'string' || !ROOM.test(m.room)) return bye('bad');
        code = m.room; room = rooms.get(code); if (!room) { if (rooms.size >= mostRooms) return bye('full'); rooms.set(code, room = { players: new Map(), time: null, tag: null }); } if (room.players.size >= most) { room = null; return bye('full'); }
        me = { id: nextId++, name: tidyName(m.name), look: looks(m.look), ws, state: null, fresh: false }; send(ws, { t: 'in', id: me.id, who: [...room.players.values()].map(p => [p.id, p.name, p.state, p.look]), time: room.time && { ...room.time, ago: (now - room.time.at) / 1000, at: undefined }, ...play.news(room) });
        tell(room, { t: 'come', id: me.id, name: me.name, look: me.look }); room.players.set(me.id, me); log(`in: ${room.players.size} in a room, ${rooms.size} rooms`); return;
      }
      if (m.t === 'me') { const s = m.s === null ? null : checked(m.s); if (m.s !== null && !s) return; me.state = s; me.fresh = true; }
      else if (m.t === 'look') { me.look = looks(m.look); me.name = tidyName(m.name); tell(room, { t: 'look', id: me.id, look: me.look, name: me.name }, me); }
      else if (m.t === 'time') { const q = time(m); if (q) { room.time = { ...q, at: now }; tell(room, { t: 'time', ...q, by: me.id }, me); } } else play.hear(me, room, m);
    });
    ws.on('close', () => { clearTimeout(late); if (!me || !room) return; room.players.delete(me.id); if (!room.players.size) rooms.delete(code); else tell(room, { t: 'go', id: me.id }); log(`out: ${rooms.size} rooms`); });
  });
  // Ten times a second, everybody hears where the others who moved are
  const ticking = setInterval(() => { for (const room of rooms.values()) { play.step(room); const news = [...room.players.values()].filter(p => p.fresh); if (!news.length) continue; for (const p of news) p.fresh = false; for (const p of room.players.values()) { const others = news.filter(q => q !== p); if (others.length) send(p.ws, { t: 's', p: others.map(q => [q.id, q.state]) }); } } }, beat);
  const checking = setInterval(() => { for (const ws of wss.clients) { if (!ws.alive) { ws.terminate(); continue; } ws.alive = false; ws.ping(); } }, quiet);
  return new Promise((yes, no) => { http.once('error', no); http.listen(port, host, () => yes({ port: http.address().port, rooms, stop: () => new Promise(done => { clearInterval(ticking); clearInterval(checking); for (const ws of wss.clients) ws.terminate(); http.close(done); }) })); });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const e = process.env, list = t => t.split(',').map(s => s.trim().replace(/\/$/, '')).filter(Boolean);
  const { port, stop } = await startServer({ port: Number(e.PORT ?? 8080), ...(e.ORIGINS && { origins: list(e.ORIGINS) }), ...(e.MOST && { most: Number(e.MOST) }), behindProxy: e.BEHIND_PROXY === '1', folder: e.DATA, log: t => console.log(new Date().toISOString(), t) });
  console.log(`The Grove server is listening on port ${port}`); for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => { stop().then(() => process.exit(0)); });
}
