import { test } from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { Balls, Glide } from '../src/balls.js'; import { Game } from '../src/court.js'; import { Village, walker } from '../src/village.js'; import { Story } from '../src/wire.js';
const data = f => JSON.parse(readFileSync(new URL('../data/' + f, import.meta.url))), W = data('world.json'), spots = data('spots.json'), DT = 1 / 30, flat = () => 0;
const dice = (a = 7) => () => { a = (a * 1103515245 + 12345) % 2147483648; return a / 2147483648; };
const make = (seed = 7) => { const game = new Game(W.court, flat, dice(seed)); game.phase = 'off'; return new Balls(W, flat, game, dice(seed + 1)); };
const by = (b, o) => { const p = b.court.at(b.shot.b.u + 0.5, b.shot.b.z); return { x: p[0], y: b.court.ground, z: p[1], h: 0, afoot: true, indoors: false, small: false, ...o }; };
const play = (b, s, players = new Map()) => { const out = []; for (let t = 0; t < s; t += DT) { if (b.game.phase === 'play') b.game.step(DT); out.push(...b.step(DT, players)); } return out; };
const park = b => b.all.filter(q => q.court.name === 'the main park');

test('one ball lies at #313 and two at the main park, on their courts, apart from each other', () => {
  const b = make(), [p, q] = park(b); assert.equal(b.all.length, 3); assert.equal(park(b).length, 2); play(b, 2); const c = new Game(W.court, flat), on = r => { const { x, z } = b.place(r); return c.local(x, z); };
  for (const r of [p, q]) { const [u, v] = on(r); assert.ok(Math.abs(u) < 7.3 && v > -5.8 && v < 7.5, `${u} ${v}`); } const m = b.place(p), n = b.place(q); assert.ok(Math.hypot(m.x - n.x, m.z - n.z) > 2);
  const ring = p.court.at(p.court.spec.ring, p.court.spec.mid); assert.ok(Math.hypot(ring[0] - c.rim.x, ring[1] - c.rim.z) < 1e-6);
});
test('whoever takes a ball has it alone; put down, the next one may', () => {
  const b = make(), [p] = park(b), one = by(p), two = by(p), all = new Map([[1, one], [2, two]]); assert.equal(b.near(one), p); assert.ok(b.take(1, one, p.i)); assert.equal(b.take(2, two, p.i), null); assert.equal(b.take(1, one, park(b)[1].i), null); play(b, 0.2, all); assert.equal([...b.told()][p.i].who, 1); assert.notEqual(b.near(two), p);
  b.drop(1); play(b, 1, all); assert.ok(b.take(2, by(p), p.i)); for (const o of [{ afoot: false }, { indoors: true }]) assert.equal(make().take(1, by(p, o), p.i), null); assert.equal(b.take(3, one, 99), null); assert.equal(b.take(3, one, 'x'), null);
});
test('a shot at the park goes in for Raf, is heard, and the ball can be picked up again', () => {
  const b = make(), [p] = park(b), you = by(p), all = new Map([[5, you]]); b.take(5, you, p.i); play(b, 0.1, all); assert.ok(b.shoot(5, true).goes); assert.equal(b.shoot(5, true), null); const heard = play(b, 6, all), kinds = heard.map(e => e.kind); for (const k of ['pass', 'net', 'in', 'bounce']) assert.ok(kinds.includes(k), k); assert.ok(heard.every(e => e.i === 5)); assert.equal(p.by, 0); assert.equal(p.shot.state, 'loose');
});
test('whoever goes away with a ball, indoors or out of the game does not keep it', () => {
  for (const change of [o => { o.indoors = true; }, o => { o.x += 60; }, o => { o.afoot = false; }, (o, all) => all.delete(1)]) { const b = make(), [p] = park(b), you = by(p), all = new Map([[1, you]]); b.take(1, you, p.i); play(b, 0.2, all); change(you, all); play(b, 3, all); assert.equal(p.by, 0); const { spec } = p.court; assert.ok(p.shot.b.u > spec.u0 && p.shot.b.u < spec.u1 && p.shot.b.z > spec.z0 && p.shot.b.z < spec.z1); }
});
test('those who live here play with one of the same two balls, and take the other when a player has theirs', () => {
  const b = make(), g = b.game; g.start([0, 1, 2, 3, 4]); play(b, 12); const first = b.npc; assert.ok(first && park(b).includes(first)); let t = 0; while (g.state !== 'loose' && t++ < 9000) play(b, DT); assert.equal(g.state, 'loose');
  const q = b.place(first), you = { x: q.x, y: 0, z: q.z, h: 0, afoot: true }, all = new Map([[1, you]]); first.shot.b.y = Math.min(first.shot.b.y, 1); assert.ok(b.take(1, you, first.i)); assert.equal(g.state, 'none'); play(b, 15, all); assert.equal(first.by, 1); assert.ok(b.npc && b.npc !== first);
  const r = b.npc; let score = g.score; play(b, 90, all); assert.ok(g.score > score, 'they play on'); assert.equal(b.npc, r);
});
test('with both balls in the hands of players they wait, and play on when one comes free', () => {
  const b = make(), [p, q] = park(b), one = by(p), two = by(q), all = new Map([[1, one], [2, two]]); b.take(1, one, p.i); b.take(2, two, q.i); b.game.start([0, 3]); play(b, 10, all); assert.equal(b.npc, null); assert.equal(b.game.state, 'none'); b.drop(2); play(b, 20, all); assert.equal(b.npc, q); assert.ok(b.game.who || b.game.state !== 'none');
});
test('when they go home the ball stays on the court', () => { const b = make(), g = b.game; g.start([1, 2]); play(b, 15); const { npc } = b; assert.ok(npc); g.phase = 'leave'; g.lose(); play(b, 4); assert.equal(b.npc, null); assert.equal(npc.shot.state, 'loose'); assert.ok(npc.shot.b.y < 0.13 && b.near(by(npc)) === npc); });

// what a player is told, through the village
const clock = hour => () => ({ hour, day: 1 }), at = (x, z, o) => walker({ x, y: 1.56, z, h: 0, v: 0, kind: 'adult', facing: 0, indoors: false, car: null, ...o });
test('two players are told of the same ball in the hands of one, and of the shot', () => {
  const v = new Village(W, spots, { hour: 3, day: 1, clock: clock(3) }), b = v.balls, [p] = park(b), q = b.place(p), run = s => { for (let t = 0; t < s; t += DT) v.step(DT); }, was = [new Map(), new Map()], story = [new Story(0), new Story(0)], hear = () => { const now = v.snapshot(); return [1, 2].map((id, i) => { if (!v.players.has(id)) return null; story[i].add(JSON.parse(Village.told(now, v.players.get(id), was[i])), 1000); return story[i].frames.at(-1).all.get(p.id); }); };
  v.put(1, at(q.x + 0.4, q.z)); v.put(2, at(q.x - 4, q.z)); run(0.5); assert.ok(b.take(1, v.players.get(1), p.i)); run(0.2); let [m, n] = hear(); assert.equal(m.who, 1); assert.deepEqual(m, n); b.shoot(1, true); run(0.3); [m, n] = hear(); assert.ok(n.form > 0.2 && n.from === 1); run(0.5); [m, n] = hear(); assert.equal(n.who, 0); assert.ok(n.y > 3.5, `${n.y}`); v.put(1, null); run(4); assert.equal(hear()[1].who, 0);
});
test('on your screen your own ball does not wait for the server, and goes back if it was not yours', () => {
  const b = make(), [p] = park(b), you = by(p), o = (who, more) => new Map([[p.id, { ...b.place(p), turn: 0, form: -1, from: who, who, ...more }]]), hands = () => ({ x: you.x, y: 1.2, z: you.z }), run = (s, all) => { const out = []; for (let t = 0; t < s; t += DT) { b.hear(all); out.push(...b.follow(DT, 4, hands, you)); } return out; };
  const free = o(0); run(0.1, free); assert.equal(b.near(you), p); b.grab(p, 4); run(0.3, free); assert.equal(p.by, 4); run(1, o(4)); assert.equal(p.by, 4); assert.ok(p.mine); p.shot.shoot(true); const kinds = run(5, o(4)).map(e => e.kind); assert.ok(kinds.includes('net')); run(3, free); assert.ok(!p.mine);
  run(0.1, free); b.grab(p, 4); assert.ok(run(2, o(9)).some(e => e.kind === 'lost')); assert.equal(p.by, 9); assert.equal(b.with(9), p); assert.ok(run(2, o(4)).some(e => e.kind === 'let'));
});
test('a ball that changes hands glides and does not jump', () => { const g = new Glide(); g.to('a', { x: 0, y: 1, z: 0 }, DT); const q = g.to('b', { x: 1, y: 1, z: 0 }, DT); assert.ok(q.x < 0.5); let r; for (let i = 0; i < 30; i++) r = g.to('b', { x: 1, y: 1, z: 0 }, DT); assert.ok(Math.abs(r.x - 1) < 0.01); assert.equal(g.to('c', { x: 50, y: 1, z: 0 }, DT).x, 50); });
