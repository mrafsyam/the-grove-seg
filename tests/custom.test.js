import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Home } from '../src/homes.js';
import { RoadIndex, forward, inPolygon, right } from '../src/geo.js';
import { newRide, townSolids } from '../src/ride.js';
const read = f => JSON.parse(readFileSync(new URL('../data/' + f, import.meta.url))), W = read('world.json'), { homes } = read('custom.json'), numbers = read('house-numbers.json').homes;
const house = W.houses[numbers.find(h => h.no === 313).index], [, X, Z, H] = house, at = (u, v) => [X + right(H)[0] * u + forward(H)[0] * v, Z + right(H)[1] * u + forward(H)[1] * v];

test('the world holds every change of custom.json', () => {
  assert.ok(house[6] & 128); assert.equal(W.items.length, Object.values(homes).reduce((n, h) => n + (h.items?.length ?? 0), 0)); assert.equal(W.gardens.filter(g => g.p).length, 1);
  assert.equal(W.houses.filter(h => h[6] & 128).length, 1, 'no other home changed');
});
test('no wall stands between the porch and the lawn, but the house itself is closed', () => {
  const hit = (home, x, z) => home.rects.some(r => !r.shut && r.y0 < 1 && r.y1 > 0.5 && x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1), k = house[4] / 7, open = new Home(house[6], house[4]), walled = new Home(house[6] & 127, house[4]);
  assert.ok(!hit(open, -3.45 * k, -4.5)); assert.ok(hit(walled, -3.45 * k, -4.5)); assert.ok(hit(open, -3.45 * k, 2)); assert.ok(hit(open, 3.45 * k, -4.5)); assert.ok(hit(open, -2.4 * k, -7.9), 'the meter pillar is on the lawn side'); assert.ok(!hit(open, 2.4 * k, -7.9));
});
test('you can walk on the lawn and its fence keeps you in', () => {
  const solids = townSolids(W), push = (u, v) => { const [x, z] = at(u, v), s = newRide(x, z, 0); solids.resolve(s, 0.3, true); return Math.hypot(s.x - x, s.z - z); };
  for (const [u, v] of [[-6, 0], [-10, 5], [-14, -5], [-16, 2]]) assert.ok(push(u, v) < 0.01, `${u},${v}`);
  const p = W.gardens.find(g => g.p).p; for (let i = 1; i < p.length - 1; i++) { const s = newRide((p[i - 1][0] + p[i][0]) / 2 + 0.05, (p[i - 1][1] + p[i][1]) / 2, 0), x = s.x, z = s.z; solids.resolve(s, 0.3, true); assert.ok(Math.hypot(s.x - x, s.z - z) > 0.1); }
});
test('the things on the verge stand inside The Grove, off the road and outside the fence', () => {
  const roads = new RoadIndex(W.roads), lawn = W.gardens.find(g => g.p).p; for (const [kind, x, z] of W.items) { assert.ok(inPolygon(x, z, W.outline), kind); assert.ok(roads.nearest(x, z, 20).edge > (kind === 'cover' ? 0.3 : 1.8), kind + ' ' + roads.nearest(x, z, 20).edge); assert.ok(!inPolygon(x, z, lawn), kind); }
});
