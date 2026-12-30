import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { RoadIndex, boxSegmentDistance, corners, inPolygon } from '../src/geo.js';
const w = JSON.parse(readFileSync(new URL('../data/world.json', import.meta.url))), idx = new RoadIndex(w.roads);
const boxes = [...w.landmarks, ...w.shops, ...w.cafes, ...w.gardens, ...w.houses.map(([t, x, z, h, bw, d]) => ({ t, x, z, h, w: bw, d }))];
test('the world has its landmarks, shops and homes', () => { assert.deepEqual(w.landmarks.map(l => l.t), ['tenby']); assert.ok(w.shops.length > 30); assert.ok(w.houses.length > 400); });
test('no building stands on a road or in water', () => {
  for (const b of boxes) {
    for (const s of idx.grid.near(b.x, b.z, Math.hypot(b.w, b.d) / 2 + 8)) assert.ok(boxSegmentDistance(b, s.ax, s.az, s.bx, s.bz) > s.r.w / 2, `${b.t} ${b.x},${b.z}`);
    assert.ok(!w.areas.water.some(p => inPolygon(b.x, b.z, p)));
  }
});
test('no tree or lamp stands on a road', () => { for (const [x, z] of [...w.trees.map(t => [t[1], t[2]]), ...w.lamps]) { const n = idx.nearest(x, z, 20); assert.ok(!n || n.edge > 0.2, `${x},${z}`); } });
const open = new RoadIndex(w.roads.filter(r => !r.s));
test('the timed route uses only open roads, starts and ends in The Grove, and goes through Mercanto', () => {
  for (const [x, z] of w.route) assert.ok(open.nearest(x, z, 20).edge < 0, `${x},${z}`);
  assert.ok(w.route.filter(p => inPolygon(...p, w.mercanto.outline)).length > 3); assert.deepEqual(w.route[0], w.route.at(-1)); assert.ok(Math.hypot(w.route[0][0] - w.grove.x, w.route[0][1] - w.grove.z) < 40);
});
test('only The Grove, the main road and Mercanto are open', () => {
  const names = new Set(w.roads.filter(r => !r.s).map(r => r.n)); for (const n of names) assert.ok(!/Setia (1|2|3|5)\/|Prima|Bayu|Gelang Patah/.test(n), n);
  assert.ok(!w.roads.some(r => !r.s && r.k === 'primary'), 'the highway is closed');
  for (const b of w.blocks) assert.ok(open.nearest(b.x, b.z, 40), 'road block next to an open road');
});
test('The Grove: entrance on the access road, terraces inside, no homes on the parks or cleared land', () => {
  const lanes = [-7, 7].map(o => idx.nearest(w.grove.x + o, w.grove.z, 20)); for (const l of lanes) assert.ok(l.edge < 0);
  assert.ok(w.houses.filter(h => h[0] === 3 && inPolygon(h[1], h[2], w.outline)).length > 150);
  for (const h of w.houses) for (const p of [...w.areas.park, ...w.areas.bare]) assert.ok(!inPolygon(h[1], h[2], p), `${h[1]},${h[2]}`);
  assert.ok(w.roads.some(r => r.n === 'Jalan Laman Setia 8/8')); assert.ok(w.gardens.length > 5, 'corner lots have gardens');
});
test('The Grove is fenced: homes and gardens inside, no fence across a road', () => {
  for (const [x, z] of w.fence) assert.ok(idx.nearest(x, z, 30) === null || idx.nearest(x, z, 30).edge > 0.3, `${x},${z}`);
  for (const b of boxes.filter(b => b.t === 3 || b.t === 'garden')) for (const c of corners(b)) assert.ok(inPolygon(...c, w.outline), `${b.t} ${c}`);
  for (const b of boxes.filter(b => b.t !== 3 && b.t !== 'garden')) for (const c of corners(b)) assert.ok(!inPolygon(...c, w.outline), `${b.t} ${c}`);
});
