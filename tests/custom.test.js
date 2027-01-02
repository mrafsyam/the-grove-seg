import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { porchOf } from '../src/cars.js';
import { Home } from '../src/homes.js';
import { RoadIndex, forward, inPolygon, right } from '../src/geo.js';
import { newRide, townSolids } from '../src/ride.js';
const read = f => JSON.parse(readFileSync(new URL('../data/' + f, import.meta.url))), W = read('world.json'), { homes } = read('custom.json'), numbers = read('house-numbers.json').homes;
const house = W.houses[numbers.find(h => h.no === 313).index], [, X, Z, H] = house, at = (u, v) => [X + right(H)[0] * u + forward(H)[0] * v, Z + right(H)[1] * u + forward(H)[1] * v];
const lawn = W.gardens.find(g => g.p.length === 6).p, ours = W.houses.filter(h => h[0] === 3), corners = ours.filter(h => h[6] & 128);
test('every corner lot with a lawn is open to it, and only house 313 is bare', () => {
  assert.equal(corners.length, W.gardens.length); assert.ok(W.gardens.every(g => g.p.length > 4)); assert.ok(house[6] & 256); assert.equal(ours.filter(h => h[6] & 256).length, Object.values(homes).filter(h => h.bare).length);
  for (const g of W.gardens) assert.equal(corners.filter(h => Math.hypot(h[1] - g.x, h[2] - g.z) < h[4] / 2 + g.w / 2 + 1).length, 1);
});
test('no wall stands between a porch and its lawn, and the gate is free, but the house itself is closed', () => {
  const hit = (home, x, z) => home.rects.some(r => !r.shut && !r.car && r.y0 < 1 && r.y1 > 0.5 && x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1);
  for (const [, , , , w, , v] of corners) { const k = w / 7, open = new Home(v, w), walled = new Home(v & 127, w), s = (v & 4 ? -1 : 1) * 3.45 * k, [a, b] = open.gateAt, way = (a + b) / 2 * open.f * k; assert.ok(!hit(open, s, -4.5)); assert.ok(hit(walled, s, -4.5)); assert.ok(hit(open, s, 2)); assert.ok(hit(open, -s, -4.5)); if (!(v & 1024)) assert.ok(!hit(open, s, 8.5)); if (!(v & 1024)) assert.ok(hit(open, s * 0.7, -7.9), 'the meter pillar is on the lawn side'); assert.ok(!hit(open, way, -7.9)); if (!(v & 1024)) assert.ok(way * s < 0, 'the gate is on the other side'); }
});
test('a car in an open porch fits through the gate', () => {
  for (const [, x, z, , w, , v] of corners) { const u = -porchOf(v).u * (v & 1 ? -1 : 1), home = new Home(v, w), [a, b] = home.gateAt.map(q => q * home.f * w / 7).sort((p, q) => p - q); assert.ok(u - 0.92 > a - 0.05 && u + 0.92 < b + 0.05, `${u} in ${a}..${b}`); }
});
test('you can walk on the lawn and its fence keeps you in', () => {
  const solids = townSolids(W), push = (u, v) => { const [x, z] = at(u, v), s = newRide(x, z, 0); solids.resolve(s, 0.3, true); return Math.hypot(s.x - x, s.z - z); };
  for (const [u, v] of [[-6, 0], [-10, 5], [-14, -5], [-16, 2]]) assert.ok(push(u, v) < 0.01, `${u},${v}`);
  const p = lawn; for (let i = 1; i < p.length - 1; i++) { const s = newRide((p[i - 1][0] + p[i][0]) / 2 + 0.05, (p[i - 1][1] + p[i][1]) / 2, 0), x = s.x, z = s.z; solids.resolve(s, 0.3, true); assert.ok(Math.hypot(s.x - x, s.z - z) > 0.1); }
});
test('neighbours and cats stay off the lawns', () => { const solids = townSolids(W); for (const g of W.gardens) { const s = newRide(g.x, g.z, 0); solids.resolve(s, 0.25, true); assert.ok(Math.hypot(s.x - g.x, s.z - g.z) < 0.01); solids.resolve(s, 0.25, true, true); assert.ok(Math.hypot(s.x - g.x, s.z - g.z) > 2); } });
test('the things on the verge stand inside The Grove, off the road and outside the fences', () => {
  const roads = new RoadIndex(W.roads), n = {}; for (const [kind, x, z] of W.items) { n[kind] = (n[kind] ?? 0) + 1; assert.ok(inPolygon(x, z, W.outline), kind); const { edge } = roads.nearest(x, z, 20); assert.ok(edge > (kind === 'cover' ? 0.3 : 1.8), kind + ' ' + edge); assert.ok(!W.gardens.some(g => inPolygon(x, z, g.p)), kind); assert.ok(!ours.some(h => kind !== 'cover' && Math.hypot(h[1] - x, h[2] - z) < 8), kind); }
  assert.ok(n.stop >= 20 && n.cabinet >= 14 && n.marker > 10 && n.planter > 8 && n.cover > 40, JSON.stringify(n));
});
