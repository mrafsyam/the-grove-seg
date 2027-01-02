import test from 'node:test'; import assert from 'node:assert/strict';
import { Track, changed, decode, encode } from '../src/friends.js'; import { makeOnline } from '../src/online.js'; import { checked, startServer } from '../server/server.mjs';
import { readFileSync } from 'node:fs'; import { mkdtemp, rm } from 'node:fs/promises'; import { tmpdir } from 'node:os'; import { join } from 'node:path'; import { VERSION } from '../src/friends.js';
const me = (o = {}, e = {}) => encode({ x: 1, y: 0, z: 2, h: 0.5, v: 0, steer: 0, lean: 0, climb: 0, tilt: 0, throttle: 0, braking: false, ...o }, { now: 1000, kind: 'adult', ...e });
const until = async (f, ms = 3000) => { const t = Date.now(); while (!f()) { if (Date.now() - t > ms) throw new Error('waited too long: ' + f); await new Promise(r => setTimeout(r, 10)); } };
const Origin = class extends WebSocket { constructor(url) { super(url, { headers: { origin: 'https://game.test' } }); } }, serve = o => startServer({ port: 0, host: '127.0.0.1', origins: ['https://game.test'], beat: 20, ...o });
const player = (port, on, o) => makeOnline(`ws://127.0.0.1:${port}`, on, { Socket: Origin, wait: 30, ...o });

test('what is sent about you comes out the same, and the server accepts it', () => {
  const a = me({ v: 3.456, move: { id: 'jump', t: 0.31, face: 'joyful' }, act: { wave: true, t: 0.2, len: 2 } }, { kind: 'walk', paint: 3 }), b = decode(a); assert.equal(b.v, 3.46); assert.deepEqual(b.move, { id: 'jump', t: 0.31 }); assert.equal(b.face, 'joyful'); assert.equal(b.wave, true); assert.equal(b.kind, 'walk'); assert.ok(checked(JSON.parse(JSON.stringify(a))));
  assert.deepEqual(decode(me({}, { gun: 2, pitch: 0.4 })).gun, 2); assert.equal(decode(me({}, { gun: 1, pitch: 0.4 })).pitch, 0.4); assert.equal(decode(me({}, { pitch: 0.4 })).pitch, 0);
});
test('the server turns away anything that is not a player', () => {
  const bad = (i, v) => { const a = me(); a[i] = v; return checked(a); }; for (const [i, v] of [[1, NaN], [1, 1e9], [1, '1'], [12, 'tank'], [13, 1.5], [15, '<b>'], [15, 'x'.repeat(40)], [16, -1], [17, {}], [18, 2], [19, '1'], [20, true], [21, 3], [22, 9]]) assert.equal(bad(i, v), null, `${i} ${v}`); assert.equal(checked([1, 2]), null); assert.equal(checked('hello'), null);
});
test('between two messages the others glide, the short way round, and stop when nothing more is heard', () => {
  const t = new Track(100), at = (now, o, e) => t.add(me(o, { now, ...e }), now + 5000); at(0, { x: 0, h: 3.1, v: 10 }); at(100, { x: 1, h: -3.1, v: 10 }); const s = t.sample(5150); assert.ok(Math.abs(s.x - 0.5) < 1e-6); assert.ok(Math.abs(Math.abs(s.h) - Math.PI) < 0.01); const gone = t.sample(9000); assert.equal(gone.v, 0); assert.ok(Math.hypot(gone.x - 1, gone.z - 2) <= 2.6);
});
test('somebody put back on the road, or getting off, does not glide across The Grove', () => {
  const t = new Track(100); t.add(me({ x: 0 }, { now: 0 }), 0); t.add(me({ x: 300 }, { now: 100 }), 100); assert.equal(t.sample(150).x, 300); t.add(me({ x: 301 }, { now: 200, kind: 'rt5' }), 200); assert.equal(t.sample(250).kind, 'rt5');
});
test('late and out of order messages do no harm', () => { const t = new Track(100); t.add(me({ x: 0 }, { now: 0 }), 40); t.add(me({ x: 1 }, { now: 100 }), 300); t.add(me({ x: 9 }, { now: 50 }), 310); assert.ok(t.sample(200).x <= 1); assert.equal(t.sample(260).x, 1); });
test('standing still says little; moving says it', () => { assert.equal(changed(me(), me({}, { now: 2000 })), false); assert.equal(changed(me({ x: 1.5 }), me()), true); });

// A player with a username of their own
const ask = async (srv, what, m) => (await fetch(`http://127.0.0.1:${srv.port}/players${what && '/' + what}`, { method: 'POST', headers: { origin: 'https://game.test' }, body: JSON.stringify(m) })).json();
const named = async (srv, name) => { const { key } = await ask(srv, '', { name }); return { name, key }; };
const world = async (o, names, f) => { const srv = await serve(o), on = {}, all = []; try { for (const n of names) { const p = player(srv.port, on[n] = {}); p.who = await named(srv, n); p.log = on[n]; all.push(p); } await f(srv, ...all); } finally { for (const p of all) p.leave(); await srv.stop(); } };
const came = (...all) => until(() => all.every(p => p.state === 'on'));

test('everybody who starts is in the one world, and sees the others come, move and go', () => world({}, ['Ayah', 'Adik', 'Other'], async (srv, a, b, c) => {
  const log = []; a.log.come = n => log.push('+' + n); a.log.go = n => log.push('-' + n); a.join(a.who); await came(a); a.tell(me({ x: 5 })); b.join(b.who); await came(b); c.join(c.who); await came(c); assert.equal(c.people.size, 2); await until(() => [...b.people.values()].find(p => p.name === 'Ayah')?.here); const seen = [...b.people.values()].find(p => p.name === 'Ayah'); assert.equal(seen.track.sample(performance.now()).x, 5);
  b.tell(me({ x: 7 }, { gun: 1, pitch: 0.3 })); const his = () => [...a.people.values()].find(p => p.name === 'Adik'); await until(() => his()?.here); const s = his().track.sample(performance.now()); assert.equal(s.gun, 1); assert.equal(s.pitch, 0.3); b.tell(null); await until(() => !his().here); b.leave(); c.leave(); await until(() => a.people.size === 0); assert.deepEqual(log.sort(), ['+Adik', '+Other', '-Adik', '-Other']);
}));
test('there is no playing without a username, nor with the key of somebody else', () => world({}, ['Ayah', 'Adik'], async (srv, a, b) => { b.join({ name: 'Ayah', key: b.who.key }); await until(() => b.state === 'name'); b.join({ name: 'Nobody', key: 'x' }); await until(() => b.state === 'name'); assert.equal(srv.world.players.size, 0); }));
test('the same player on a second device takes the place of the first', () => world({}, ['Ayah', 'Adik'], async (srv, a, b) => { a.join(a.who); await came(a); b.join({ name: 'AYAH', key: a.who.key }); await until(() => b.state === 'on' && a.state === 'twice'); assert.equal(srv.world.players.size, 1); assert.equal([...srv.world.players.values()][0].name, 'Ayah'); }));
test('there is one clock, the server\'s, and no player can change it', () => world({ clock: () => ({ hour: 21.5, day: 2 }) }, ['A1', 'B1'], async (srv, a, b) => {
  const heard = []; a.log.clock = t => heard.push(t); b.log.clock = t => heard.push(t); a.join(a.who); b.join(b.who); await came(a, b); assert.equal(heard.length, 2); for (const t of heard) { assert.ok(Math.abs(t.hour - 21.5) < 0.01); assert.equal(t.day, 2); }
  const w = new Origin(`ws://127.0.0.1:${srv.port}`); await new Promise(r => { w.onopen = r; }); w.send(JSON.stringify({ t: 'hi', v: VERSION, ...a.who })); await until(() => a.state === 'twice'); w.send(JSON.stringify({ t: 'time', hour: 3, day: 9, rate: 'fast' })); await new Promise(r => setTimeout(r, 80)); assert.ok(Math.abs(srv.village.hour - 21.5) < 0.01); w.close();
}));
test('both players are told the same neighbours, cats and crows in the same places', () => world({}, ['A1', 'B1'], async (srv, a, b) => {
  const { Story } = await import('../src/wire.js'), A = new Story(0), B = new Story(0); let n = 0; a.log.world = m => { if (m) { A.add(m, performance.now()); n++; } }; b.log.world = m => { if (m) { B.add(m, performance.now()); n++; } }; const at = me(JSON.parse(readFileSync(new URL('../data/world.json', import.meta.url))).start); a.join(a.who); b.join(b.who); await came(a, b); a.tell(at); b.tell(at); await until(() => n > 12);
  const x = A.sample(performance.now()), y = B.sample(performance.now()); let same = 0; for (const [k, e] of x) { const o = y.get(k); if (!o || !Number.isFinite(e.x)) continue; assert.ok(Math.hypot(e.x - o.x, e.z - o.z) < 0.6, k); same++; } assert.ok(same > 5, `only ${same} in sight`);
}));
test('a full world says so, and does not keep knocking', () => world({ most: 1 }, ['A1', 'B1'], async (srv, a, b) => { a.join(a.who); await came(a); b.join(b.who); await until(() => b.state === 'full'); await new Promise(r => setTimeout(r, 120)); assert.equal(b.state, 'full'); }));
test('after the server was away, players come back by themselves', async () => {
  const folder = await mkdtemp(join(tmpdir(), 'grove-')), srv = await serve({ folder }), states = [], a = player(srv.port, { state: s => states.push(s) }), who = await named(srv, 'Ayah'); a.join(who); await until(() => a.state === 'on'); await srv.stop(); await until(() => a.state === 'again'); const two = await serve({ port: srv.port, folder }); try { await until(() => a.state === 'on'); assert.deepEqual(states, ['joining', 'on', 'again', 'on']); } finally { a.leave(); await two.stop(); await rm(folder, { recursive: true }); }
});
test('another website may not use the server, one address cannot take every place, and a flood is cut off', async () => {
  const srv = await serve({ perAddress: 2 }), open = headers => new Promise(r => { const w = new WebSocket(`ws://127.0.0.1:${srv.port}`, { headers }); w.onopen = () => r(w); w.onerror = () => r(null); });
  try { assert.equal(await open({ origin: 'https://evil.test' }), null); const w = await open({ origin: 'https://game.test' }), v = await open({ origin: 'https://game.test' }); assert.ok(w && v); assert.equal(await open({ origin: 'https://game.test' }), null); let shut = 0; w.onclose = e => { shut = e.code; }; for (let i = 0; i < 100; i++) w.send('{"t":"x"}'); await until(() => shut); assert.equal(shut, 1008); v.close(); } finally { await srv.stop(); }
});
test('the health page tells how many play, and no names', () => world({}, ['Secret'], async (srv, a) => { a.join(a.who); await came(a); assert.deepEqual(await (await fetch(`http://127.0.0.1:${srv.port}/health`)).json(), { ok: true, players: 1 }); }));
test('a character reaches the others, when you come and when you change it; one you may not wear does not', () => world({}, ['Aisyah', 'Ben'], async (srv, a, b) => {
  const A = '0.2.0.0.0.6.0.6.0.8.1.0.0', B = '4.1.1.9.0.3.4.9.1.2.1.1.1', wear = (p, who) => ask(srv, 'character', { ...p.who, who }); await wear(a, 'me:' + A); a.join(a.who); b.join(b.who); await came(a, b); await until(() => b.people.size); const hers = () => [...b.people.values()][0]; assert.equal(hers().look.body, 0);
  await wear(a, 'me:' + B); await until(() => hers().look?.body === 4); await wear(a, 'dad'); await until(() => hers().look === null); await wear(a, 'me:' + A); await until(() => hers().look?.body === 0); await wear(a, 'son'); await new Promise(r => setTimeout(r, 60)); assert.equal(hers().look.body, 0);
}));
test('a basketball that one player picks up is in their hands for the other too; the server says no to a second one, and decides the shot', () => world({ clock: () => ({ hour: 3, day: 2 }) }, ['Raf', 'Adik'], async (srv, a, b) => {
  const got = { a: [], b: [] }, told = []; a.log.ball = m => got.a.push(m); b.log.ball = m => got.b.push(m); b.log.world = m => m && told.push(m); a.join(a.who); b.join(b.who); await came(a, b); const { balls } = srv.village, ball = balls.all[1], p = balls.place(ball), there = me({ x: p.x + 0.3, y: 1.56, z: p.z }); a.tell(there); b.tell(there); await until(() => srv.village.players.size === 2);
  a.ball('take', 1); await until(() => told.some(m => m.e?.o2?.[4] === a.id)); b.ball('take', 1); await until(() => got.b.length); assert.equal(got.b[0].no, true); a.ball('shoot'); await until(() => got.a.length); assert.equal(got.a[0].goes, true); await until(() => told.some(m => m.n?.some(q => q[0] === 'in' && q[4] === a.id)), 5000); b.ball('take', 'x'); b.ball('shoot'); await until(() => got.b.length === 3); assert.ok(got.b.every(m => m.no));
}));
