// What players do to each other: talk, shoot, wave and play tag. The server decides, so that everybody sees the same.
export const HEAR = 25, STUN = 10, SAFE = 10, REACH = 50, BOLT = 58, ROUND = 180, TOUCH = 2.2, FIVE = 2.4; // metres heard; seconds stunned, and safe after that; metres a shot reaches; metres a second; seconds a game of tag lasts; metres to tag somebody, and for a high five
const LONGEST = 120, LINK = /(https?:|www\.|\b[a-z0-9-]+\.(com|net|org|my|io|gg|me|co|app|xyz|info|ru|cn|link|site|ly)\b)/i;
// One line of chat, or '' if there is nothing left, or null if it holds a link
export function tidyLine(t) { if (typeof t !== 'string') return ''; const s = [...t.normalize('NFC').replace(/[\p{Cc}\p{Cf}\p{Co}\p{Cn}\p{Cs}]/gu, c => c === '\u200d' ? c : ' ').replace(/\s+/g, ' ').trim()].slice(0, LONGEST).join('').trim(); return LINK.test(s) ? null : s; }
const at = p => p.state && { x: p.state[1], y: p.state[2], z: p.state[3] }, gap = (p, q) => { const a = at(p), b = at(q); return a && b ? Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) : Infinity; };
const spot = v => Array.isArray(v) && v.length === 3 && v.every(n => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) < 5000);

export function makePlay({ send, tell, now = Date.now, later = setTimeout, rand = Math.random } = {}) {
  const stunned = p => now() < (p.stunned ?? 0), safe = p => now() < (p.safe ?? 0), out = room => [...room.players.values()].filter(p => p.state);
  const tagNews = room => { const g = room.tag; tell(room, { t: 'tag', it: g.it, left: Math.max(0, (g.ends - now()) / 1000) }); };
  const pass = (room, p) => { room.tag.it = p.id; room.tag.rest = now() + 3000; tagNews(room); };
  const finish = (room, why = '') => { const g = room.tag; if (!g) return; room.tag = null; tell(room, { t: 'tagend', why, list: [...g.time].filter(([id]) => room.players.has(id)).map(([id, ms]) => [id, Math.round(ms / 1000)]).sort((a, b) => a[1] - b[1]) }); };
  const DO = {
    say(me, room, m) {
      const t = now(); me.talk = Math.min(5, (me.talk ?? 5) + (t - (me.talked ?? t)) / 1500); me.talked = t; if (me.talk < 1) return send(me.ws, { t: 'said', why: 'fast' }); const text = tidyLine(m.text); if (text === null) return send(me.ws, { t: 'said', why: 'link' }); if (!text) return;
      me.talk--; const near = out(room).filter(p => p !== me && gap(me, p) <= HEAR); for (const p of near) send(p.ws, { t: 'say', id: me.id, text }); send(me.ws, { t: 'said', text, n: near.length });
    },
    shot(me, room, m) {
      const t = now(); if (!me.state || !['walk', 'adult'].includes(me.state[12]) || stunned(me) || t < (me.shoots ?? 0) || !spot(m.from) || !spot(m.to)) return; const a = at(me); if (Math.hypot(m.from[0] - a.x, m.from[1] - a.y, m.from[2] - a.z) > 6) return;
      me.shoots = t + 200; tell(room, { t: 'shot', id: me.id, from: m.from, to: m.to }, me); const p = room.players.get(m.at); if (!p || p === me) return 'shot'; const far = gap(me, p); if (far > REACH) return 'shot';
      later(() => { if (room.players.get(p.id) !== p || !p.state || stunned(p) || safe(p)) return; p.stunned = now() + STUN * 1000; p.safe = p.stunned + SAFE * 1000; tell(room, { t: 'hit', id: p.id, by: me.id, stun: STUN, safe: SAFE }); }, far / BOLT * 1000); return 'shot';
    },
    wave(me, room) { const t = now(); me.waved = t; const p = out(room).find(p => p !== me && t - (p.waved ?? -1e9) < 4000 && gap(me, p) < FIVE); if (!p) return; me.waved = p.waved = -1e9; tell(room, { t: 'five', a: me.id, b: p.id }); },
    tag(me, room, m) {
      if (m.on === false) { if (room.tag) finish(room, 'stopped'); return; } if (room.tag) return; const who = out(room); if (who.length < 2) return send(me.ws, { t: 'tagend', why: 'alone', list: [] });
      room.tag = { it: 0, ends: now() + ROUND * 1000, time: new Map(who.map(p => [p.id, 0])), rest: 0, last: now() }; pass(room, who[Math.floor(rand() * who.length)]);
    },
  };
  return {
    hear(me, room, m) { if (!Object.hasOwn(DO, m.t)) return false; return DO[m.t](me, room, m) ?? true; },
    // for somebody who has just come in
    news(room) { const t = now(); return { tag: room.tag && { it: room.tag.it, left: (room.tag.ends - t) / 1000 }, hits: [...room.players.values()].filter(p => t < (p.safe ?? 0)).map(p => [p.id, Math.max(0, (p.stunned - t) / 1000), Math.min(SAFE, (p.safe - t) / 1000)]) }; },
    step(room) {
      const g = room.tag; if (!g) return; const t = now(), who = out(room); if (who.length < 2) return finish(room, 'alone'); if (t >= g.ends) return finish(room);
      const it = room.players.get(g.it); if (!it?.state) return pass(room, who[Math.floor(rand() * who.length)]); g.time.set(it.id, (g.time.get(it.id) ?? 0) + t - g.last); g.last = t; for (const p of who) if (!g.time.has(p.id)) g.time.set(p.id, 0);
      if (t < g.rest || stunned(it)) return; const next = who.filter(p => p !== it).map(p => [gap(it, p), p]).sort((a, b) => a[0] - b[0])[0]; if (next[0] < TOUCH) pass(room, next[1]);
    },
  };
}
