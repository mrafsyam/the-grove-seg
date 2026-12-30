import test from 'node:test';
import assert from 'node:assert/strict';
import W from '../data/world.json' with { type: 'json' };
import { CAR, KICK, RT5, SPECS, WALK, newRide, step } from '../src/ride.js';
import { Kit, loft, panel, part, sheet, spline } from '../src/kit.js';
import * as THREE from 'three';

const run = (spec, input, secs, s = newRide(0, 0, 0)) => { for (let i = 0; i < secs * 120; i++) step(s, input, 1, 1 / 120, spec); return s; };
test('two scooters, going on foot, and the cars of The Grove', () => assert.deepEqual(SPECS, { rt5: RT5, kid: KICK, walk: WALK, car: CAR }));
test('on foot you run at a child\'s pace and can turn on the spot', () => { const v = run(WALK, { gas: 1, brake: 0, steer: 0 }, 20).v * 3.6; assert.ok(v > 7 && v < 11, v); const s = run(WALK, { gas: 0, brake: 0, steer: 1 }, 1); assert.ok(s.h > 1.2 && Math.hypot(s.x, s.z) < 0.01); });
test('the kid scooter tops out near 25 km/h and is far slower than the RT5', () => { const v = run(KICK, { gas: 1, brake: 0, steer: 0 }, 60).v * 3.6; assert.ok(v > 20 && v < 28, v); assert.ok(run(RT5, { gas: 1, brake: 0, steer: 0 }, 60).v * 3.6 > v * 4); });
test('the kid scooter can turn round inside a street and never leans past its limit', () => { const s = newRide(0, 0, 0); let lo = 0, hi = 0, lean = 0; for (let i = 0; i < 120 * 20; i++) { step(s, { gas: s.v < 2.5 ? 1 : 0, brake: 0, steer: 1 }, 1, 1 / 120, KICK); lo = Math.min(lo, s.x); hi = Math.max(hi, s.x); lean = Math.max(lean, Math.abs(s.lean)); } assert.ok(hi - lo < Math.min(...W.roads.filter(r => r.k === 'main').map(r => r.w)) + 2, hi - lo); assert.ok(lean <= KICK.maxLean + 0.01, lean); });
test('the kid scooter stops when braked and coasts to a halt', () => { const s = run(KICK, { gas: 1, brake: 0, steer: 0 }, 20); run(KICK, { gas: 0, brake: 1, steer: 0 }, 2.2, s); assert.ok(s.v <= 0.05, s.v); const c = run(KICK, { gas: 1, brake: 0, steer: 0 }, 20); run(KICK, { gas: 0, brake: 0, steer: 0 }, 30, c); assert.equal(c.v, 0); });

const P = panel([[[0, 1, 0], [1, 1, 1]], [[0, 0, 0], [1, 0, 1]]]);
test('panels pass through their control points and parts stay on the panel', () => { assert.deepEqual(P(0, 0), [0, 1, 0]); assert.ok(Math.abs(P(1, 1)[0] - 1) < 1e-4); const p = part(P, [[0.2, 0.2], [0.8, 0.2]], [[0.2, 0.8], [0.8, 0.8]])(0.5, 0.5); assert.ok(Math.abs(p[0] - 0.5) < 1e-6 && Math.abs(p[1] - 0.5) < 1e-6); assert.ok(Math.abs(spline([1, 2, 5], 0.5) - 2) < 1e-9); });
test('panels face away from the given inside point, mirrored ones too', () => {
  const g = new Kit().add('m', sheet(P, 4, 4, 0, [1, 0.5, 0]), { both: true }).build({ m: new THREE.MeshBasicMaterial() }).children[0].geometry, p = g.attributes.position, n = g.attributes.normal, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 3) { a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2); const f = b.sub(a).cross(c.sub(a)); assert.ok(f.x * n.getX(i) + f.y * n.getY(i) + f.z * n.getZ(i) > 0); }
});
test('lofts have no broken points', () => { for (const v of loft([[0, 0.1, 0, 0.2, 3], [1, 0.2, 0, 0.3, 3]]).attributes.position.array) assert.ok(Number.isFinite(v)); });
