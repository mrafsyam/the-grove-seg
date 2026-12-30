import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { closestOnSegment, corners, forward } from '../src/geo.js'; import { moundGeometry, moundOf } from '../src/mound.js'; import { SPECS, newRide, step } from '../src/ride.js'; import { coverLayers } from '../src/scatter.js';
const W = JSON.parse(readFileSync(new URL('../data/world.json', import.meta.url))), m = moundOf(W.mound);
test('the main park stands five feet above the streets, and its court is level', () => {
  assert.ok(Math.abs(m.top - 1.524) < 0.01); for (const [x, z] of [...corners(W.court), [W.court.x, W.court.z]]) assert.equal(m.at(x, z), m.top);
  for (const r of W.roads) for (let i = 1; i < r.p.length; i++) { const [a, b] = [r.p[i - 1], r.p[i]], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1])), [dx, dz] = [(b[0] - a[0]) / n, (b[1] - a[1]) / n], half = r.w / 2 + (r.k === 'street' ? 1.7 : 0); for (let k = 0; k <= n; k++) for (const s of [-half, 0, half]) { const l = Math.hypot(dx, dz) || 1; assert.equal(m.at(a[0] + dx * k - dz / l * s, a[1] + dz * k + dx / l * s), 0); } }
  for (const [t, x, z] of W.houses) assert.equal(m.at(x, z), 0);
});
test('the drawn bank matches the heights and is not too steep', () => {
  const g = moundGeometry(m), p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { assert.ok(n.getY(i) > 0.93, String(n.getY(i))); assert.ok(p.getY(i) <= m.top + 1e-6); }
  const { array: a } = g.index; for (let i = 0; i < 300; i += 3) { const [q, r, s] = [a[i], a[i + 1], a[i + 2]], up = (p.getZ(r) - p.getZ(q)) * (p.getX(s) - p.getX(q)) - (p.getX(r) - p.getX(q)) * (p.getZ(s) - p.getZ(q)); assert.ok(up > 0, 'faces up'); }
});
test('the rim is at the end of the court nearest the guardhouse', () => {
  const [fx, fz] = forward(W.court.h), far = s => Math.hypot(W.court.x + fx * 8.6 * s - W.grove.x, W.court.z + fz * 8.6 * s - W.grove.z); assert.ok(far(1) < far(-1) - 10);
});
test('both scooters can climb the bank, more slowly than on the level', () => {
  for (const k of ['rt5', 'kid']) { const go = up => { const s = newRide(102, -1150, Math.PI / 2 - 0.32); for (let i = 0; i < 120 * 14; i++) { step(s, { gas: 1, brake: 0, steer: 0 }, 0.5, 1 / 120, SPECS[k]); if (up) { const [a, b] = m.slope(s.x, s.z), [fx, fz] = forward(s.h); s.climb = Math.atan(a * fx + b * fz); } if (m.at(s.x, s.z) === m.top) return i; } return Infinity; }; assert.ok(go(true) < Infinity, k); assert.ok(go(true) > go(false), k); }
});
test('no grass grows through the court', () => { const c = coverLayers(W).filter(([k]) => k === '#000').flatMap(l => l[1]); assert.ok(c.some(s => s.area && closestOnSegment(W.court.x, W.court.z, ...s.area[0], ...s.area[2]).d < 0.5)); });
