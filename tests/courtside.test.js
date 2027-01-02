import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { forward, inPolygon, right } from '../src/geo.js'; import { MAKE } from '../src/roadside.js'; import { bareTree, tallTree } from '../src/courtside.js';
import { HOOP, courtPlace, parkPaths, parkPaving, propSolids } from '../src/props.js'; import { RING_OUT, grove, hoop } from '../src/models.js'; import { RIM } from '../src/court.js'; import { newRide, townSolids } from '../src/ride.js';
const read = f => JSON.parse(readFileSync(new URL('../data/' + f, import.meta.url))), W = read('world.json'), K = read('park.json'), homes = read('house-numbers.json').homes, C = W.court, at = courtPlace(C), solids = townSolids(W);
const free = (u, v, r = 0.3) => { const [x, z] = at(u, v), s = newRide(x, z, 0); solids.resolve(s, r, true); return Math.hypot(s.x - x, s.z - z) < 0.01; };
test('the court of the film is the court of the game', () => { assert.deepEqual(W.court, K.court); assert.ok(Math.abs(HOOP - RING_OUT - RIM.v) < 1e-9, 'the ring hangs where the ball drops'); const g = hoop(); g.computeBoundingBox(); assert.ok(g.boundingBox.max.y > 3.8 && g.boundingBox.max.z > RING_OUT); });
test('every thing beside the court can be built and is in the world', () => {
  for (const kind of new Set(K.items.map(i => i[0]))) assert.ok(MAKE[kind] || kind.startsWith('bike') /* can be ridden: tests/cycles.test.js */ || ['cypress', 'pine', 'flood', 'stop'].includes(kind), kind);
  for (const kind of ['gable', 'cube', 'blueBin', 'firPosts', 'walker', 'wheels', 'legPress', 'topiary', 'hedgeDark', 'hedgeGreen', 'tapeRed']) assert.ok(W.props.some(p => p[0] === kind), kind);
  for (const g of [tallTree(), bareTree()]) { assert.ok(g.attributes.position.array.every(Number.isFinite)); g.computeBoundingBox(); assert.ok(g.boundingBox.max.y > 6 && g.boundingBox.max.y < 11); } for (const t of [6, 7]) assert.ok(W.trees.some(q => q[0] === t));
});
test('nothing solid stands where they play', () => { for (let u = -6.6; u <= 6.6; u += 0.6) for (let v = -7.6; v <= 7.6; v += 0.6) assert.ok(free(u, v), `${u.toFixed(1)},${v.toFixed(1)}`); });
test('you can walk every path, and the paving at the bench', () => {
  for (const [p] of K.paths) for (let i = 1; i < p.length; i++) for (let k = 0; k <= 20; k++) { const u = p[i - 1][0] + (p[i][0] - p[i - 1][0]) * k / 20, v = p[i - 1][1] + (p[i][1] - p[i - 1][1]) * k / 20; assert.ok([0, 0.5, -0.5].some(o => free(u + o, v) || free(u, v + o)), `${u.toFixed(1)},${v.toFixed(1)}`); }
  for (let v = -7.5; v <= 7.5; v += 0.5) assert.ok([-8.7, -8.4, -8.1, -7.8].some(u => free(u, v)), `beside the court at ${v}`); assert.equal(parkPaths(W).length, K.paths.length); assert.ok(parkPaving(W).length > K.paved.length);
});
test('you can walk through the shelter, and its pillars are solid', () => { const [, u, v] = K.items.find(i => i[0] === 'gable'); for (let d = -2.4; d <= 2.4; d += 0.3) assert.ok(free(u + d, v), `${d}`); const { posts, boxes } = propSolids(W.props.filter(p => p[0] === 'gable')); assert.ok(posts.length + boxes.length > 1); });
test('no tree stands on a path, the paving or the court', () => { const [rx, rz] = right(C.h), [fx, fz] = forward(C.h); for (const [, x, z] of W.trees) { const u = (x - C.x) * rx + (z - C.z) * rz, v = (x - C.x) * fx + (z - C.z) * fz; assert.ok(Math.abs(u) > C.w / 2 || Math.abs(v) > C.d / 2, `${u},${v}`); assert.ok(!parkPaving(W).slice(0, -1).some(p => inPolygon(x, z, p)), `${u},${v}`); } });
test('the homes that face the park have the fronts of the film, in the plain copy and in the home you enter', async () => {
  const { Home } = await import('../src/homes.js'); for (const [no, look] of Object.entries(K.looks)) { const n = homes.find(h => h.no === +no).index, q = W.houses[n], L = W.looks[n]; for (const k in look) assert.equal(L[k], look[k] ?? undefined, `${no} ${k}`); assert.ok(['boards', 'balcony', 'wide'].includes(L.front)); assert.ok(!Object.values(L).includes(null)); assert.ok(grove(q[6] >> 1 & 1, 1, null, 0, false, L).attributes.position.array.every(Number.isFinite)); assert.ok(new Home(q[6], q[4], L)); }
});
