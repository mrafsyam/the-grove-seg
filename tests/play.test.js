import test from 'node:test'; import assert from 'node:assert/strict'; import { HEAR, ROUND, makePlay, tidyLine } from '../server/play.mjs';
const setup = () => {
  let t = 1e6; const due = [], got = [], room = { players: new Map(), tag: null }, send = (ws, m) => got.push([ws, m]), tell = (r, m, but) => { for (const p of r.players.values()) if (p !== but) send(p.ws, m); };
  const play = makePlay({ send, tell, now: () => t, later: (f, ms) => due.push([t + ms, f]), rand: () => 0 }), add = (id, x, kind = 'adult') => { const s = Array(19).fill(0); s[1] = x; s[12] = kind; const p = { id, ws: id, state: s }; room.players.set(id, p); return p; };
  return { play, room, add, got, of: (id, k) => got.filter(([w, m]) => w === id && m.t === k).map(q => q[1]), pass(s) { for (let i = 0; i < Math.round(s * 10); i++) { t += 100; for (const d of due.splice(0)) d[0] <= t ? d[1]() : due.push(d); play.step(room); } } };
};
test('chat reaches only who is near, without links or control characters, and not too fast', () => {
  const g = setup(), a = g.add(1, 0); g.add(2, HEAR - 1); g.add(3, HEAR + 1); g.play.hear(a, g.room, { t: 'say', text: '  Jom\n main ' }); assert.equal(g.of(2, 'say')[0].text, 'Jom main'); assert.equal(g.of(3, 'say').length, 0); assert.equal(g.of(1, 'said')[0].n, 1);
  g.play.hear(a, g.room, { t: 'say', text: 'see www.bad.example' }); assert.equal(g.of(1, 'said')[1].why, 'link'); assert.equal(g.of(2, 'say').length, 1); for (let i = 0; i < 9; i++) g.play.hear(a, g.room, { t: 'say', text: 'x' + i }); assert.ok(g.of(2, 'say').length <= 5); g.pass(8); g.play.hear(a, g.room, { t: 'say', text: 'again' }); assert.equal(g.of(2, 'say').at(-1).text, 'again');
  assert.equal(tidyLine('a'.repeat(500)).length, 120); assert.equal(tidyLine({}), ''); assert.equal(tidyLine('ok.jom'), 'ok.jom');
});
test('a hit stuns for ten seconds; for ten more, shots go through', () => {
  const g = setup(), a = g.add(1, 0), b = g.add(2, 29); const fire = (p = a, at = 2) => { g.play.hear(p, g.room, { t: 'shot', from: [p.state[1], 1, 0], to: [29, 1, 0], at }); }; fire(); assert.equal(g.of(2, 'hit').length, 0); g.pass(0.6); assert.equal(g.of(2, 'hit').length, 1); assert.equal(g.of(1, 'hit')[0].stun, 10);
  fire(b, 1); g.pass(1); assert.equal(g.of(1, 'hit').length, 1); /* stunned: cannot shoot back */ for (let i = 0; i < 17; i++) { fire(); g.pass(1); } assert.equal(g.of(2, 'hit').length, 1); g.pass(2); fire(); g.pass(1); assert.equal(g.of(2, 'hit').length, 2);
  const far = g.add(3, 90); g.pass(1); fire(a, 3); g.pass(3); assert.equal(g.of(3, 'hit').length, 0); assert.ok(far); fire(a, 1); g.play.hear(a, g.room, { t: 'shot', from: 'x', to: [1, 2], at: 2 }); const car = g.add(4, 5, 'car'); fire(car, 1); g.pass(1); assert.equal(g.of(1, 'hit').filter(m => m.id === 1).length, 0);
});
test('tag: it passes by touch, not straight back, and who was it for the shortest time comes first', () => {
  const g = setup(), a = g.add(1, 0); g.play.hear(a, g.room, { t: 'tag' }); assert.equal(g.of(1, 'tagend')[0].why, 'alone'); const b = g.add(2, 20); g.play.hear(a, g.room, { t: 'tag' }); assert.equal(g.room.tag.it, 1); g.pass(10); a.state[1] = 19; g.pass(0.2); assert.equal(g.room.tag.it, 2); g.pass(2); assert.equal(g.room.tag.it, 2); a.state[1] = 60; g.pass(ROUND);
  const end = g.of(1, 'tagend').at(-1); assert.deepEqual(end.list.map(q => q[0]), [1, 2]); assert.ok(end.list[1][1] > 150); assert.equal(g.room.tag, null); g.play.hear(b, g.room, { t: 'tag' }); g.room.players.delete(1); g.pass(0.2); assert.equal(g.room.tag, null);
});
test('two who wave close together get a high five', () => { const g = setup(), a = g.add(1, 0), b = g.add(2, 2), c = g.add(3, 30); for (const p of [a, c]) g.play.hear(p, g.room, { t: 'wave' }); assert.equal(g.of(1, 'five').length, 0); g.pass(1); g.play.hear(b, g.room, { t: 'wave' }); assert.deepEqual(g.of(3, 'five')[0], { t: 'five', a: 2, b: 1 }); });
