import test from 'node:test';
import assert from 'node:assert/strict';
import W from '../data/world.json' with { type: 'json' };
import { RoadIndex, forward, inPolygon, right } from '../src/geo.js';
import { PARK, VARIANTS, streetTree } from '../src/streettree.js';

const trees = W.trees.filter(t => t[0] === 3), roads = new RoadIndex(W.roads);
test('The Grove is lined with street trees, all inside it and off the road', () => { assert.ok(trees.length > 150, String(trees.length)); for (const [, x, z, s, h] of trees) { assert.ok(inPolygon(x, z, W.outline)); assert.ok((roads.nearest(x, z, 20)?.edge ?? 20) > 1.5, `${x},${z}`); assert.ok(s > 0.8 && s < 1.2 && Number.isFinite(h)); } });
test('no street tree stands in a house, a driveway or another tree', () => {
  for (const [, x, z] of trees) for (const [, hx, hz, h, w, d] of W.houses) { const dx = x - hx, dz = z - hz; if (Math.hypot(dx, dz) > 24) continue; const [fx, fz] = forward(h), [rx, rz] = right(h), u = Math.abs(dx * rx + dz * rz), v = dx * fx + dz * fz; assert.ok(u > w / 2 || v < -d / 2 || v > d / 2 + 10, `${x},${z}`); }
  trees.forEach((a, i) => { for (const b of trees.slice(i + 1)) assert.ok(Math.hypot(a[1] - b[1], a[2] - b[2]) > 4.8); });
});
test('a street tree is tall and narrow, with leaves starting above the stakes', () => { for (const v of VARIANTS) for (const full of [true, false]) { const g = streetTree(v, full), p = g.attributes.position, s = g.attributes.sway; assert.equal(s.count, p.count); let top = 0, wide = 0, low = 9; for (let i = 0; i < p.count; i++) { assert.ok(Number.isFinite(p.getX(i) + p.getY(i) + p.getZ(i))); top = Math.max(top, p.getY(i)); wide = Math.max(wide, Math.hypot(p.getX(i), p.getZ(i))); if (s.getX(i) > 0) low = Math.min(low, p.getY(i)); } assert.ok(top > 5 && top < 7.3, String(top)); assert.ok(wide < 1.75, String(wide)); assert.ok(low > 0.55, String(low)); assert.ok(p.count / 3 < (full ? 18000 : 1400)); } });
test('a park tree has a clear trunk, a rounded crown and stands off the path', () => {
  for (const v of PARK) for (const full of [true, false]) { const g = streetTree(v, full), p = g.attributes.position, s = g.attributes.sway; let wide = 0, low = 9; assert.equal(s.count, p.count); for (let i = 0; i < p.count; i++) if (s.getX(i) > 0) { wide = Math.max(wide, Math.hypot(p.getX(i), p.getZ(i))); low = Math.min(low, p.getY(i)); } assert.ok(wide > 1 && wide < 2.9, String(wide)); assert.ok(low > 1, String(low)); }
  const planted = W.trees.filter(t => t[0] === 5); assert.ok(planted.length >= 15, String(planted.length)); for (const [, x, z] of planted) for (const [a, b] of W.garden.path) assert.ok(Math.hypot(x - a, z - b) > 1.6);
});
