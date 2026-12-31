import test from 'node:test'; import assert from 'node:assert/strict';
import { Track, changed, decode, encode, newRoom, roomOf } from '../src/friends.js'; import { makeOnline } from '../src/online.js'; import { checked, startServer, tidyName } from '../server/server.mjs';
const me = (o = {}, e = {}) => encode({ x: 1, y: 0, z: 2, h: 0.5, v: 0, steer: 0, lean: 0, climb: 0, tilt: 0, throttle: 0, braking: false, ...o }, { now: 1000, kind: 'adult', ...e });
const until = async (f, ms = 3000) => { const t = Date.now(); while (!f()) { if (Date.now() - t > ms) throw new Error('waited too long: ' + f); await new Promise(r => setTimeout(r, 10)); } };
const Origin = class extends WebSocket { constructor(url) { super(url, { headers: { origin: 'https://game.test' } }); } }, serve = o => startServer({ port: 0, host: '127.0.0.1', origins: ['https://game.test'], beat: 20, ...o });
const player = (port, on, o) => makeOnline(`ws://127.0.0.1:${port}`, on, { Socket: Origin, wait: 30, ...o });

test('what is sent about you comes out the same, and the server accepts it', () => {
  const a = me({ v: 3.456, move: { id: 'jump', t: 0.31, face: 'joyful' }, act: { wave: true, t: 0.2, len: 2 } }, { kind: 'walk', paint: 3 }), b = decode(a); assert.equal(b.v, 3.46); assert.deepEqual(b.move, { id: 'jump', t: 0.31 }); assert.equal(b.face, 'joyful'); assert.equal(b.wave, true); assert.equal(b.kind, 'walk'); assert.ok(checked(JSON.parse(JSON.stringify(a))));
  assert.deepEqual(decode(me({}, { stance: 'snipe' })).move, { id: 'snipe', t: 0 }); assert.equal(decode(me({ v: 2 }, { stance: 'snipe' })).move, null);
});
test('the server turns away anything that is not a player', () => {
  const bad = (i, v) => { const a = me(); a[i] = v; return checked(a); }; for (const [i, v] of [[1, NaN], [1, 1e9], [1, '1'], [12, 'tank'], [13, 1.5], [15, '<b>'], [15, 'x'.repeat(40)], [16, -1], [17, {}], [18, 2]]) assert.equal(bad(i, v), null, `${i} ${v}`); assert.equal(checked([1, 2]), null); assert.equal(checked('hello'), null);
  assert.equal(tidyName('  A\n\u202Eli   the  very long one '), 'Ali the very l'); assert.equal(tidyName('\u0000 '), 'Player'); assert.equal([...tidyName('😀'.repeat(30))].length, 14);
});
test('between two messages the others glide, the short way round, and stop when nothing more is heard', () => {
  const t = new Track(100), at = (now, o, e) => t.add(me(o, { now, ...e }), now + 5000); at(0, { x: 0, h: 3.1, v: 10 }); at(100, { x: 1, h: -3.1, v: 10 }); const s = t.sample(5150); assert.ok(Math.abs(s.x - 0.5) < 1e-6); assert.ok(Math.abs(Math.abs(s.h) - Math.PI) < 0.01); const gone = t.sample(9000); assert.equal(gone.v, 0); assert.ok(Math.hypot(gone.x - 1, gone.z - 2) <= 2.6);
});
test('somebody put back on the road, or getting off, does not glide across The Grove', () => {
  const t = new Track(100); t.add(me({ x: 0 }, { now: 0 }), 0); t.add(me({ x: 300 }, { now: 100 }), 100); assert.equal(t.sample(150).x, 300); t.add(me({ x: 301 }, { now: 200, kind: 'rt5' }), 200); assert.equal(t.sample(250).kind, 'rt5');
});
test('late and out of order messages do no harm', () => { const t = new Track(100); t.add(me({ x: 0 }, { now: 0 }), 40); t.add(me({ x: 1 }, { now: 100 }), 300); t.add(me({ x: 9 }, { now: 50 }), 310); assert.ok(t.sample(200).x <= 1); assert.equal(t.sample(260).x, 1); });
test('standing still says little; moving says it', () => { assert.equal(changed(me(), me({}, { now: 2000 })), false); assert.equal(changed(me({ x: 1.5 }), me()), true); });
test('room codes are hard to guess and fit in a link', () => { const s = new Set(Array.from({ length: 200 }, () => newRoom())); assert.equal(s.size, 200); for (const c of s) assert.equal(roomOf(c), c); assert.equal(roomOf('a/../b12'), null); assert.equal(roomOf(null), null); });

test('two players in a room see each other; one in another room does not', async () => {
  const srv = await serve(), log = [], a = player(srv.port, { come: n => log.push('+' + n), go: n => log.push('-' + n) }), b = player(srv.port), c = player(srv.port);
  try {
    a.join('aaaa2222', 'Ayah'); await until(() => a.state === 'on'); a.tell(me({ x: 5 })); b.join('aaaa2222', 'Adik'); c.join('bbbb3333', 'Other'); await until(() => b.state === 'on' && c.state === 'on' && b.people.size === 1); await until(() => [...b.people.values()][0].here); const seen = [...b.people.values()][0]; assert.equal(seen.name, 'Ayah'); assert.equal(seen.track.sample(performance.now()).x, 5);
    b.tell(me({ x: 7 }, { kind: 'kid' })); await until(() => [...a.people.values()][0]?.here); assert.equal([...a.people.values()][0].track.sample(performance.now()).kind, 'kid'); b.tell(null); await until(() => ![...a.people.values()][0].here); assert.equal(c.people.size, 0); b.leave(); await until(() => a.people.size === 0); assert.deepEqual(log, ['+Adik', '-Adik']); a.leave(); c.leave(); await until(() => srv.rooms.size === 0);
  } finally { a.leave(); b.leave(); c.leave(); await srv.stop(); }
});
test('the clock is the same for everybody in the room, also for whoever comes later', async () => {
  const srv = await serve(), times = [], a = player(srv.port), b = player(srv.port, { time: t => times.push(t) }), c = player(srv.port, { time: t => times.push(t) });
  try { a.join('cccc2222', 'A'); b.join('cccc2222', 'B'); await until(() => a.state === 'on' && b.state === 'on'); a.time({ hour: 21.5, day: 2, rate: 'fast' }); await until(() => times.length === 1); assert.equal(times[0].hour, 21.5); c.join('cccc2222', 'C'); await until(() => times.length === 2); assert.equal(times[1].rate, 'fast'); assert.ok(times[1].ago >= 0); a.time({ hour: 99, day: 0, rate: 'fast' }); await new Promise(r => setTimeout(r, 60)); assert.equal(times.length, 2); } finally { a.leave(); b.leave(); c.leave(); await srv.stop(); }
});
test('a full room says so, and does not keep knocking', async () => { const srv = await serve({ most: 1 }), a = player(srv.port), b = player(srv.port); try { a.join('dddd2222', 'A'); await until(() => a.state === 'on'); b.join('dddd2222', 'B'); await until(() => b.state === 'full'); await new Promise(r => setTimeout(r, 120)); assert.equal(b.state, 'full'); } finally { a.leave(); b.leave(); await srv.stop(); } });
test('after the server was away, players come back by themselves', async () => {
  const srv = await serve(), states = [], a = player(srv.port, { state: s => states.push(s) }); a.join('eeee2222', 'A'); await until(() => a.state === 'on'); await srv.stop(); await until(() => a.state === 'again'); const two = await serve({ port: srv.port }); try { await until(() => a.state === 'on'); assert.deepEqual(states, ['joining', 'on', 'again', 'on']); } finally { a.leave(); await two.stop(); }
});
test('another website may not use the server, one address cannot take every place, and a flood is cut off', async () => {
  const srv = await serve({ perAddress: 2 }), open = headers => new Promise(r => { const w = new WebSocket(`ws://127.0.0.1:${srv.port}`, { headers }); w.onopen = () => r(w); w.onerror = () => r(null); });
  try { assert.equal(await open({ origin: 'https://evil.test' }), null); const w = await open({ origin: 'https://game.test' }), v = await open({ origin: 'https://game.test' }); assert.ok(w && v); assert.equal(await open({ origin: 'https://game.test' }), null); let shut = 0; w.onclose = e => { shut = e.code; }; for (let i = 0; i < 100; i++) w.send('{"t":"x"}'); await until(() => shut); assert.equal(shut, 1008); v.close(); } finally { await srv.stop(); }
});
test('the health page tells how many play, and no names', async () => { const srv = await serve(), a = player(srv.port); try { a.join('ffff2222', 'Secret'); await until(() => a.state === 'on'); const t = await (await fetch(`http://127.0.0.1:${srv.port}/health`)).text(); assert.deepEqual(JSON.parse(t), { ok: true, rooms: 1, players: 1 }); } finally { a.leave(); await srv.stop(); } });
test('a character of your own reaches the others: when you come, when they come, and when you change it', async () => {
  const s = await serve(), A = '0.2.0.0.0.6.0.6.0.8.1.0.0', B = '4.1.1.9.0.3.4.9.1.2.1.1.1', a = player(s.port), b = player(s.port); a.dress(A, 'Aisyah');
  try {
    a.join('abcd2345', 'Aisyah'); await until(() => a.state === 'on'); b.dress(B); b.join('abcd2345', 'Ben'); await until(() => a.people.size && b.people.size); const hers = () => [...b.people.values()][0], his = () => [...a.people.values()][0];
    assert.equal(hers().look.body, 0); assert.equal(his().look.body, 4); assert.equal(his().look.hair, 9);
    a.dress(B, 'Aisy'); await until(() => hers().look.body === 4 && hers().name === 'Aisy'); a.dress('', 'Aisy'); await until(() => hers().look === null); a.dress('<script>', 'Aisy'); a.dress(A, 'Aisy'); await until(() => hers().look?.body === 0);
  } finally { a.leave(); b.leave(); await s.stop(); }
});
