import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import W from '../data/world.json' with { type: 'json' };
import { RoadIndex, boxesOverlap, corners, inPolygon } from '../src/geo.js';

const plan = JSON.parse(readFileSync(new URL('../data/grove.json', import.meta.url))), homes = W.houses.filter(h => h[0] === 3).map(([, x, z, h, w, d]) => ({ x, z, h, w, d }));
test('every home on the site plan is built, inside the fence and clear of the others', () => {
  assert.equal(homes.length, plan.rows.reduce((s, r) => s + r.n, 0)); assert.equal(homes.length, 471);
  homes.forEach((a, i) => { assert.ok(corners(a).every(q => inPolygon(...q, W.outline)), `${a.x},${a.z}`); for (const p of [...plan.parks, ...plan.canal]) assert.ok(!corners(a).some(q => inPolygon(...q, p)), `${a.x},${a.z} in a park or the canal`); for (const b of homes.slice(i + 1)) if (Math.hypot(a.x - b.x, a.z - b.z) < 19) assert.ok(!boxesOverlap(a, b, 0.12), `${a.x},${a.z}`); });
});
test('grey rows on the plan have the long roof, the others a gable per home', () => {
  const long = W.houses.filter(h => h[0] === 3 && h[6] & 16).length; assert.equal(long, plan.rows.filter(r => r.type === 'long roof').reduce((s, r) => s + r.n, 0)); assert.ok(long > 200 && long < 300, String(long));
});
test('the big park has its court, and every street can be reached from the guardhouse', () => {
  assert.ok(inPolygon(W.court.x, W.court.z, plan.parks[0])); assert.ok(corners(W.court).every(q => inPolygon(...q, plan.parks[0])));
  const near = (a, b) => { const A = new RoadIndex([{ ...a }]), B = new RoadIndex([{ ...b }]); return b.p.some(q => (A.nearest(...q, 30)?.edge ?? 9) < 0.5) || a.p.some(q => (B.nearest(...q, 30)?.edge ?? 9) < 0.5) || cross(a.p, b.p); };
  const side = (a, b, c) => Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])), cross = (p, q) => p.some((b, i) => i && q.some((d, j) => j && side(p[i - 1], b, q[j - 1]) !== side(p[i - 1], b, d) && side(q[j - 1], d, p[i - 1]) !== side(q[j - 1], d, b)));
  const todo = plan.streets.filter(s => s.p[0][0] === 166.1), seen = new Set(todo); assert.equal(todo.length, 1);
  while (todo.length) { const a = todo.pop(); for (const b of plan.streets) if (!seen.has(b) && near(a, b)) { seen.add(b); todo.push(b); } }
  assert.deepEqual(plan.streets.filter(s => !seen.has(s)).map(s => s.p[0]), []);
});
