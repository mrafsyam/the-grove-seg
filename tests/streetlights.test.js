import test from 'node:test'; import assert from 'node:assert/strict'; import W from '../data/world.json' with { type: 'json' };
import { broken, flicker, flickering, nightOf } from '../src/streetlights.js'; import { inPolygon } from '../src/geo.js';
const all = W.lamps.map((_, i) => i), ours = all.filter(i => inPolygon(W.lamps[i][0], W.lamps[i][1], W.outline));
test('some street lights are out, each for three to five nights, and most are fine', () => {
  for (let n = 0; n < 40; n++) { const out = all.filter(i => broken(i, n)).length / all.length; assert.ok(out > 0.03 && out < 0.22, `${n}: ${out}`); }
  for (const i of all) { let run = 0; for (let n = 0; n < 60; n++) if (broken(i, n)) run++; else { if (run && n > run) assert.ok(run >= 3, `${i}: ${run}`); run = 0; } }
  assert.equal(nightOf(4, 22), nightOf(5, 3)); assert.ok(ours.length > 5);
});
test('two or three lights in The Grove flicker, and none of them is out', () => {
  for (let n = 0; n < 40; n++) { const f = flickering(ours, n); assert.ok(f.length === 2 || f.length === 3); assert.ok(f.every(i => ours.includes(i) && !broken(i, n))); }
  let dark = 0, light = 0, turns = 0, last = 1; for (let t = 0; t < 300; t += 0.05) { const p = flicker(3, t); assert.ok(p >= 0 && p <= 1); if (p < 0.2) dark++; if (p > 0.8) light++; if (Math.abs(p - last) > 0.5) turns++; last = p; } assert.ok(dark > 600 && light > 2000 && turns > 200, `${dark} ${light} ${turns}`);
});
