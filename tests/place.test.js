import { test } from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import W from '../data/world.json' with { type: 'json' };
import { forget, keep, recall } from '../src/place.js'; import { Bikes } from '../src/bikes.js';

const shelf = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: k => m.delete(k) }; };
const here = { name: 'Aina', kind: 'walk', at: { x: 12.3456, y: 3.1, z: -40.5, h: 1.2, climb: 0, tilt: 0, v: 2, move: {} }, camH: 1, yaw: 0.2, pitch: 0.1, cam: 1, parked: { kind: 'rt5', x: 10, y: 0, z: -41, h: 0, climb: 0, tilt: 0 }, home: { n: 312, open: { front: true }, lit: [true, false] }, cars: [], bikes: [{ i: 3, model: 'xmax', x: 1, y: 0, z: 2, h: 0 }] };

test('where you were comes back to the same player, floor and scooter included', () => {
  const s = shelf(); keep(s, here); const o = recall(s, 'Aina'); assert.equal(o.kind, 'walk'); assert.equal(o.at.x, 12.346); assert.equal(o.at.y, 3.1); assert.equal(o.parked.x, 10); assert.equal(o.home.n, 312); assert.equal(o.cam, 1); assert.deepEqual(o.bikes.map(b => [b.i, b.model]), [[3, 'xmax']]); assert.equal(o.at.v, undefined);
});
test('nobody gets the place of another player, and it does not last for ever', () => {
  const s = shelf(); keep(s, here, 0); assert.ok(recall(s, 'Aina', 1000)); assert.equal(recall(s, 'Ben', 1000), null); assert.equal(recall(s, undefined, 1000), null); assert.equal(recall(s, 'Aina', 13 * 3600e3), null); forget(s); assert.equal(recall(s, 'Aina', 1000), null);
});
test('a place that makes no sense is not used', () => {
  const s = shelf(), put = o => s.setItem('grove-here', JSON.stringify({ ...here, t: Date.now(), ...o })); s.setItem('grove-here', '{'); assert.equal(recall(s, 'Aina'), null); put({ kind: 'plane' }); assert.equal(recall(s, 'Aina'), null); put({ at: { ...here.at, x: null } }); assert.equal(recall(s, 'Aina'), null); put({ at: { ...here.at, z: 1e9 } }); assert.equal(recall(s, 'Aina'), null);
  put({ parked: { kind: 'rt5' }, home: 7, cars: 'x', bikes: [{ i: 1 }], cam: 9, camH: null }); const o = recall(s, 'Aina'); assert.deepEqual([o.parked, o.home, o.cars, o.bikes, o.cam, o.camH], [null, null, [], [], 0, 1.2]);
  assert.equal(recall(null, 'Aina'), null); assert.doesNotThrow(() => { keep(null, here); forget(null); });
});
test('a motorbike is remembered as moved only after somebody got off it somewhere', () => {
  const b = new Bikes(W); assert.ok(!b.all.some(q => q.moved)); b.take(b.all[2]); assert.ok(!b.all[2].moved); b.leave({ x: 1, y: 0, z: 2, h: 0 }); assert.deepEqual(b.all.filter(q => q.moved).map(q => q.i), [2]);
});
test('the page looks for the place under the same name', () => { assert.match(readFileSync('index.html', 'utf8'), /sessionStorage\.getItem\('grove-here'\)/); });
