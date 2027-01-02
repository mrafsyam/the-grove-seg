import test from 'node:test'; import assert from 'node:assert/strict'; import W from '../data/world.json' with { type: 'json' };
import { BALL, Game, RIM, TEAM, WARM, dribble, playing, present, sessions } from '../src/court.js';
const ALL = [0, 1, 2, 3, 4], dice = (a = 7) => () => { a = (a * 1103515245 + 12345) % 2147483648; return a / 2147483648; };
test('they play from half past five until seven', () => { for (const h of [17.5, 18, 18.9]) assert.ok(playing(h)); for (const h of [0, 8, 13, 17.4, 19, 21]) assert.ok(!playing(h)); });
test('there are four children and one grown-up, each with a name', () => { assert.equal(TEAM.length, 5); assert.equal(TEAM.filter(t => t.grown).length, 1); assert.equal(new Set(TEAM.map(t => t.say)).size, 5); });
test('a game goes on: they dribble, pass, shoot and score, and nobody leaves the court', () => {
  const g = new Game(W.court, () => 1.6, dice()), seen = {}, had = new Set(); let shots = 0, was = '', still = 0;
  for (let i = 0; i < 60 * 240; i++) {
    const b = { ...g.ball }, out = g.step(1 / 60); for (const o of out) seen[o.kind] = (seen[o.kind] ?? 0) + 1; if (g.state === 'shot' && was !== 'shot') shots++; was = g.state; if (g.state === 'held') had.add(g.who.name); still = g.state === 'loose' ? still + 1 : 0; assert.ok(still < 60 * 9, 'nobody fetches the ball');
    assert.ok(g.ball.y > 1.6 + BALL - 0.01 && g.ball.y < 1.6 + 7, g.ball.y); assert.ok(Math.hypot(g.ball.x - b.x, g.ball.y - b.y, g.ball.z - b.z) < 1.5, `${g.state} jumps ${Math.hypot(g.ball.x - b.x, g.ball.y - b.y, g.ball.z - b.z)}`);
    for (const p of g.folk) { const [u, v] = g.local(p.x, p.z); assert.ok(Math.abs(u) <= 7.01 && v < 7.21 && v > -5.51); for (const q of g.folk) if (q !== p) assert.ok(Math.hypot(p.x - q.x, p.z - q.z) > 0.4); }
  }
  assert.equal(had.size, 5); assert.ok(shots > 12, `${shots} shots`); assert.ok(g.score > 4 && g.score < shots, `${g.score} of ${shots}`); for (const k of ['bounce', 'pass', 'net', 'rim']) assert.ok(seen[k] > 2, k);
});
test('the ball meets the ring where the hoop is', () => { const g = new Game(W.court, () => 0, dice(3)); assert.ok(Math.abs(Math.hypot(g.rim.x - W.court.x, g.rim.z - W.court.z) - RIM.v) < 1e-9); assert.equal(g.rim.y, 3.05); });
test('they make way for you', () => { const g = new Game(W.court, () => 0, dice(5)), you = { x: W.court.x, z: W.court.z, v: 0, h: 0 }; for (let i = 0; i < 3000; i++) { g.step(1 / 60, you); for (const p of g.folk) assert.ok(Math.hypot(p.x - you.x, p.z - you.z) > 0.3); } });
test('a dribbled ball is in the hand and on the ground once each beat', () => { assert.equal(dribble(0), 1); assert.ok(dribble(0.5) < 1e-9); assert.ok(Math.abs(dribble(1) - 1) < 1e-9); });
test('while you watch they come jogging in and walk off again; behind your back they are just there or gone', () => {
  const g = new Game(W.court, () => 0, dice(2)), C = W.court, you = { x: C.x, z: C.z + 15, v: 0, h: 0 }, DT = 1 / 30; g.phase = 'off'; g.gather(DT, ALL, you, 0); assert.equal(g.phase, 'arrive'); for (const p of g.folk) assert.ok(Math.hypot(p.x - C.x, p.z - C.z) > 20);
  let t = 0; for (; g.phase === 'arrive' && t < 40; t += DT) { const was = g.folk.map(p => [p.x, p.z]); g.gather(DT, ALL, you, 0); g.folk.forEach((p, i) => assert.ok(Math.hypot(p.x - was[i][0], p.z - was[i][1]) < 0.4)); } assert.equal(g.phase, 'play'); assert.ok(t > 5 && t < 24, t); for (let i = 0; i < 600; i++) g.step(DT, you);
  g.gather(DT, [], you, 0); assert.equal(g.phase, 'leave'); for (t = 0; g.phase === 'leave' && t < 90; t += DT) { g.gather(DT, [], you, 0); for (const p of g.folk) if (p.gone) assert.ok(Math.hypot(p.x - you.x, p.z - you.z) > 45 || t > 59); } assert.equal(g.phase, 'off'); g.gather(DT, ALL, you, Math.PI); assert.equal(g.phase, 'arrive'); const far = { x: C.x + 100, z: C.z, v: 0, h: 0 }; g.phase = 'off'; g.gather(DT, ALL, far, 0); assert.equal(g.phase, 'play'); g.gather(DT, [], far, 0); assert.equal(g.phase, 'off');
});
test('before the game one or two of them come now and then to shoot for half an hour, sometimes alone', () => {
  const sizes = new Set(), who = new Set(); for (let day = 0; day < 40; day++) { const list = sessions(day); assert.ok(list.length >= 3 && list.length <= 11, list.length); let end = 7; for (const [t, p] of list) { assert.ok(t >= end && t + WARM < 17.5); end = t + WARM; sizes.add(p.length); p.forEach(i => who.add(i)); assert.equal(new Set(p).size, p.length); assert.deepEqual(present(t + 0.1, day), p); } for (const h of [3, 6.9, 19.1, 22]) assert.deepEqual(present(h, day), []); assert.equal(present(18, day).length, 5); }
  assert.deepEqual([...sizes].sort(), [1, 2]); assert.equal(who.size, 5);
  for (const list of [[2], [4], [0, 3]]) { const g = new Game(W.court, () => 0, dice(list[0] + 3)); g.start(list); let shots = 0, was = ''; for (let i = 0; i < 60 * 120; i++) { g.step(1 / 60); assert.ok(list.includes(g.who.i)); if (g.state === 'shot' && was !== 'shot') shots++; was = g.state; } assert.ok(shots > 6, `${shots} shots`); assert.ok(g.score > 1); assert.equal(g.on.length, list.length); }
});
