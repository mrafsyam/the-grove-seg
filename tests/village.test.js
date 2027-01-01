import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { Village, walker } from '../src/village.js'; import { Story } from '../src/wire.js'; import { worldClock } from '../src/day.js';
const data = f => JSON.parse(readFileSync(new URL('../data/' + f, import.meta.url))), W = data('world.json'), spots = data('spots.json');
const at = (x, z, o) => walker({ x, y: 0, z, h: 0, v: 0, kind: 'adult', facing: 0, indoors: false, car: null, ...o }), run = (v, s) => { for (let t = 0; t < s; t += 1 / 30) v.step(1 / 30); };
const heard = (v, id, story = new Story(0), was = new Map()) => { story.add(JSON.parse(Village.told(v.snapshot(), v.players.get(id), was)), 1000); return story.sample(1000); };
const day = new Village(W, spots, { hour: 10, day: 1, clock: () => ({ hour: 10, day: 1 }) }); const { x: X, z: Z } = W.start; day.put(1, at(X, Z)); day.put(2, at(X, Z)); run(day, 3);

test('two players in the same place are told exactly the same', () => { const a = heard(day, 1), b = heard(day, 2); assert.ok(a.size > 5); assert.deepEqual([...a], [...b]); });
test('somebody one player shoots is asleep for the other too, and only the server decides who', () => {
  const id = [...heard(day, 2)].find(([k, o]) => 'rcp'.includes(k[0]) && Number.isFinite(o.x))?.[0]; assert.ok(id); const a = heard(day, 2).get(id); day.put(1, at(a.x + 3, a.z)); day.put(2, at(a.x - 3, a.z)); day.shoot(1, id, 0.01); day.shoot(1, 'zz9', 0.01); day.shoot(1, null, 0.01); run(day, 0.5); const b = heard(day, 2).get(id); assert.ok(b.stun > 0, JSON.stringify(b)); assert.deepEqual(heard(day, 1).get(id), b); day.put(1, at(X, Z)); day.put(2, at(X, Z)); for (const c of day.cats) c.n.stun = 0;
});
test('a cat in one player\'s arms is there for everybody, and nobody else can take it', () => {
  const c = [...heard(day, 2)].find(([k]) => k[0] === 'c'); assert.ok(c); const i = Number(c[0].slice(1)); day.put(1, at(c[1].x + 0.5, c[1].z)); day.put(2, at(c[1].x - 0.5, c[1].z)); day.pick(1, i); run(day, 0.2); day.pick(2, i); run(day, 0.2); assert.equal(heard(day, 2).get(c[0]).by, 1); day.putDown(1); run(day, 0.2); assert.ok(!heard(day, 2).get(c[0]).by);
});
test('whoever leaves puts the cat down', () => { const c = [...heard(day, 2)].find(([k]) => k[0] === 'c'), i = Number(c[0].slice(1)); day.put(1, at(c[1].x + 0.5, c[1].z)); day.pick(1, i); run(day, 0.1); day.put(1, null); run(day, 0.2); assert.ok(!heard(day, 2).get(c[0]).by); });
test('the clock follows from the real time: 48 minutes a day, the same after a restart', () => { const a = worldClock(1e12), b = worldClock(1e12 + 2 * 60000), c = worldClock(1e12 + 48 * 60000); assert.ok(Math.abs(((b.hour - a.hour + 24) % 24) - 1) < 1e-6); assert.ok(Math.abs(c.hour - a.hour) < 1e-6); assert.equal(c.day, a.day + 1); assert.deepEqual(worldClock(1e12), a); });
