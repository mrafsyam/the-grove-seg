import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import W from '../data/world.json' with { type: 'json' };
import { PIECES, WAYS_TO_SET_OUT, deepOf, fittings, realSize } from '../src/fittings.js'; import { F, KITCHEN, LIVING, PLANS, R, SIDE, planOf } from '../src/plans.js'; import { Home } from '../src/homes.js';
const homes = W.houses.map((q, n) => ({ n, v: q[6], w: q[4], t: q[0] })).filter(h => h.t === 3), all = homes.map(h => fittings(planOf(h.v), h.n, h.w / 7)), box = (p, k) => { const w = PIECES[p.kind].size[0], d = deepOf(p.kind), odd = p.turn % 2, a = (odd ? d : w) / k / 2, c = (odd ? w : d) / 2; return [p.x - a, p.x + a, p.z - c, p.z + c]; };
test('most homes have the wicker sofa, the others one of nine more, in many colours and three arrangements; a home always gets the same', () => {
  const mains = all.map(f => f.pieces[0].kind), share = mains.filter(k => k === 'wicker-patio-sofa').length / all.length; assert.ok(share > 0.52 && share < 0.7, 'share ' + share); assert.equal(new Set(mains).size, 10); assert.ok(new Set(all.map(f => f.pieces[0].kind + f.pieces[0].tint)).size > 45); assert.deepEqual([...new Set(all.map(f => f.way))].sort(), [...WAYS_TO_SET_OUT].sort());
  assert.deepEqual(fittings(PLANS[0], 12, 0.8), fittings(PLANS[0], 12, 0.8)); assert.deepEqual(Object.keys(PIECES).filter(k => !all.some(f => f.pieces.some(p => p.kind === k))), []);
});
test('every kitchen has a fridge, a cooker or hob with a hood, a sink, a pan, a blade or no room for one, and at least two machines on the worktop', () => {
  for (const f of all) { const k = f.pieces.filter(p => p.room === KITCHEN).map(p => p.kind), n = re => k.filter(q => re.test(q)).length; assert.equal(n(/refrigerator/), 1); assert.equal(n(/stove|wall-oven/), 1); assert.equal(n(/hood/), 1); assert.equal(n(/sink/), 1); assert.equal(n(/pan$/), 1); assert.ok(n(/fryer|microwave|blender|scale|coffee|kettle|toaster/) >= 2, k.join()); const w = f.kitchen.parts.reduce((s, p) => s + p.w, 0); assert.ok(Math.abs(w - 2.7) < 1e-6 || Math.abs(w - 2.2) < 1e-6); }
});
const wrong = new Map(), check = (ok, text) => { if (!ok) wrong.set(text.replace(/(\w) \d+ [\d.]+:/, '$1:').replace(/-?\d\.\d\d.*/, ''), text); };
test('nothing in a living room stands in anything else, in a wall, or where people stand and walk', () => {
  for (const plan of PLANS) for (const way of WAYS_TO_SET_OUT) for (let seed = 0; seed < 60; seed++) for (const w of [5.4, 6.1]) {
    const k = w / 7, f = fittings(plan, seed, k, way), b = f.pieces.filter(p => p.hard && p.room === LIVING).map(p => [p, box(p, k)]), [, , dx, dz] = plan.things.find(q => q[0] === 'dining'), dine = [dx - 0.65 / k, dx + 0.65 / k, dz - 0.78, dz + 0.78], tag = p => `${plan.name} ${way} ${seed} ${w}: ${p.kind}`;
    b.forEach(([p, q], i) => { check(q[0] > -SIDE - 0.02 && q[2] > F + 0.1, tag(p) + ' in a wall ' + q); for (const [o, r] of [...b.slice(i + 1), [{ kind: 'dining table' }, dine]]) { const x = Math.min(q[1], r[1]) - Math.max(q[0], r[0]), z = Math.min(q[3], r[3]) - Math.max(q[2], r[2]); check(x < 0.06 || z < 0.06, `${tag(p)} and ${o.kind}: ${x.toFixed(2)} ${z.toFixed(2)}`); } });
    for (const [x, z] of [...plan.evening, ...plan.daytime, plan.inner, [plan.door, -1.7]]) for (const [p, q] of b) check(Math.hypot((Math.max(q[0] - x, x - q[1], 0)) * k, Math.max(q[2] - z, z - q[3], 0)) > 0.17, `${tag(p)} at ${x} ${z}`);
  }
  assert.deepEqual([...wrong.values()], []);
});
test('every piece is packed, with its picture', () => { for (const k of Object.keys(PIECES)) assert.ok(fs.existsSync(`src/house/${k}.webp`), k); });
