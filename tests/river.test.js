import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { RoadIndex, inPolygon } from '../src/geo.js';
import { moundOf } from '../src/mound.js';
import { townSolids } from '../src/ride.js';
import { bedMesh, riverOf, riverPlants } from '../src/river.js';
import { KIT } from '../src/riverside.js';

const read = f => JSON.parse(readFileSync(new URL(f, import.meta.url))), W = read('../data/world.json'), K = read('../data/river.json'), numbers = read('../data/house-numbers.json').homes, R = riverOf(W.river, W.areas.water), solids = townSolids(W);
test('both stretches of the river are dry, deep in the middle and level with the ground at their edges', () => {
  assert.equal(R.beds.length, 2); assert.equal(W.areas.water.filter(p => R.dry(p)).length, 2); assert.ok(W.areas.water.length > 2, 'other water stays');
  for (const b of R.beds) { for (const [x, z] of b.stones.slice(1, -1)) assert.ok(R.at(x, z) < -2.4, `${x},${z} ${R.at(x, z)}`); for (const [p, q] of b.sides) assert.ok(R.at((p[0] + q[0]) / 2, (p[1] + q[1]) / 2) > -0.1); }
  const roads = new RoadIndex(W.roads); for (const r of W.roads) for (const q of r.p) assert.equal(R.at(...q), 0); assert.equal(R.at(-8, -1303), 0); assert.ok(roads.nearest(-8, -1303, 5).edge < 0);
});
test('the bed covers its whole outline, and what grows in it stays inside', () => {
  for (const b of R.beds) { const { pos, idx } = bedMesh(R, b); let area = 0, ring = 0; for (let i = 0; i < idx.length; i += 3) { const [p, q, r] = [0, 1, 2].map(k => [pos[idx[i + k] * 3], pos[idx[i + k] * 3 + 2]]); const a = (q[1] - p[1]) * (r[0] - p[0]) - (q[0] - p[0]) * (r[1] - p[1]); assert.ok(a > 0, 'faces up'); area += a / 2; } b.ring.forEach((p, i) => { const q = b.ring[(i + 1) % b.ring.length]; ring += (p[0] * q[1] - q[0] * p[1]) / 2; }); assert.ok(area > Math.abs(ring)); assert.ok(pos.every(Number.isFinite)); }
  const list = riverPlants(R), n = k => list.filter(q => q[0] === k).length; assert.ok(n('bush') > 80 && n('bush') < 600, String(n('bush'))); assert.ok(n('longGrass') > 200 && n('longGrass') < 3500, String(n('longGrass'))); assert.ok(n('rocks') > 100); for (const [, x, z] of list) assert.ok(R.beds.some(b => inPolygon(x, z, b.ring))); assert.deepEqual(list, riverPlants(R));
});
test('a fence stands all round it: nobody can walk in from a street', () => {
  for (const b of R.beds) for (const [p, q] of b.sides) { const l = Math.hypot(q[0] - p[0], q[1] - p[1]), nx = -(q[1] - p[1]) / l, nz = (q[0] - p[0]) / l, mx = (b.box[0] + b.box[2]) / 2, mz = (b.box[1] + b.box[3]) / 2; for (let d = 1; d < l - 1; d += 2) { const x = p[0] + (q[0] - p[0]) * d / l, z = p[1] + (q[1] - p[1]) * d / l, s = inPolygon(x + nx, z + nz, b.ring) ? -1 : 1, w = { x: x + nx * s * 0.15, z: z + nz * s * 0.15, h: 0, v: 0, clear: 9, hit: 0 }, was = [w.x, w.z]; solids.resolve(w, 0.3, true); assert.ok(Math.hypot(w.x - was[0], w.z - was[1]) > 0.1, `${x},${z} ${mx},${mz}`); } }
});
test('everything by the river can be built, and the dry river is not under the park', () => { for (const [kind, make] of Object.entries(KIT)) { const g = make(); assert.ok(g.attributes.position.count > 30 && [...g.attributes.position.array, ...g.attributes.normal.array].every(Number.isFinite), kind); } for (const b of R.beds) for (const q of b.ring) assert.equal(moundOf(W.mound).at(...q), 0); });
test('home 132 has a garden wall all round its lawn, and its street furniture stands beside the road', () => {
  const h = W.houses[numbers.find(q => q.no === 132).index], g = W.gardens.find(q => Math.hypot(q.x - h[1], q.z - h[2]) < 8); assert.deepEqual(g.wall, ['wallTaupe', 0, 4]); const roads = new RoadIndex(W.roads); for (const kind of ['hydrant', 'boxTree', 'nameSign', 'crash', 'slimTree']) { const all = W.props.filter(p => p[0] === kind); assert.ok(all.length); for (const p of all) assert.ok((roads.nearest(p[1], p[2], 20)?.edge ?? 9) > 0.2, kind); } assert.ok(K.about);
});
