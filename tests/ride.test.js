import test from 'node:test'; import assert from 'node:assert/strict';
import { Solids, keepToRoads, newRide, step } from '../src/ride.js'; import { RoadIndex } from '../src/geo.js';
const run = (s, input, secs, surface = 1) => { for (let i = 0; i < secs * 60; i++) step(s, { gas: 0, brake: 0, steer: 0, ...input }, surface, 1 / 60); return s; };
const kmh = s => s.v * 3.6;
test('top speed is right for a 250 maxi scooter', () => { const v = kmh(run(newRide(0, 0, 0), { gas: 1 }, 90)); assert.ok(v > 120 && v < 145, v); });
test('0-60 km/h takes 4 to 8 seconds', () => { const s = newRide(0, 0, 0); let t = 0; while (kmh(s) < 60) { step(s, { gas: 1, brake: 0, steer: 0 }, 1, 1 / 60); t += 1 / 60; } assert.ok(t > 4 && t < 8, t); });
test('brakes stop it and it stays stopped', () => { const s = run(newRide(0, 0, 0), { gas: 1 }, 8); const z = s.z; let i = 0; while (s.v > 0 && i++ < 600) step(s, { gas: 0, brake: 1, steer: 0 }, 1, 1 / 60); assert.ok(z - s.z < 45, z - s.z); run(s, {}, 2); assert.equal(s.v, 0); });
test('holding the brake at rest reverses slowly', () => { const s = run(newRide(0, 0, 0), { brake: 1 }, 3); assert.ok(s.v < -1 && s.v >= -1.6); });
test('cannot turn while standing still', () => { assert.equal(run(newRide(0, 0, 0), { steer: 1 }, 2).h, 0); });
test('steering right turns and leans right, within the lean limit', () => { const s = run(newRide(0, 0, 0), { gas: 1 }, 6); run(s, { gas: 0.5, steer: 1 }, 1); assert.ok(s.h > 0.2); assert.ok(s.lean > 0.3 && s.lean <= 0.73, s.lean); });
test('grass is much slower than tarmac', () => { assert.ok(run(newRide(0, 0, 0), { gas: 1 }, 40, 0.5).v < 16); });
test('walls and posts stop the scooter, and glancing hits keep some speed', () => {
  const solids = new Solids([{ x: 0, z: -20, h: 0.3, w: 30, d: 4 }], [{ x: 50, z: -10, r: 0.2 }], []);
  const s = newRide(0, 0, 0.3); for (let i = 0; i < 600; i++) solids.resolve(step(s, { gas: 1, brake: 0, steer: 0 }, 1, 1 / 60)); assert.ok(s.z > -18, s.z); assert.ok(s.v < 1);
  const p = newRide(50, 0, 0); for (let i = 0; i < 300; i++) solids.resolve(step(p, { gas: 1, brake: 0, steer: 0 }, 1, 1 / 60)); assert.ok(p.z > -10);
  const g = newRide(-10, -11, 1.5); g.v = 10; for (let i = 0; i < 60; i++) solids.resolve(step(g, { gas: 1, brake: 0, steer: 0 }, 1, 1 / 60)); assert.ok(g.v > 3, g.v);
});
test('riders are kept to the verge of open roads', () => { const idx = new RoadIndex([{ w: 6, p: [[0, 0], [100, 0]] }]); const a = newRide(50, 7, 0); assert.ok(!keepToRoads(a, idx)); const b = newRide(50, 20, 0); assert.ok(keepToRoads(b, idx)); assert.ok(Math.abs(b.z - 8) < 1e-6); });
test('zones are free to roam, and leaving one stops you at its edge', () => { const idx = new RoadIndex([{ w: 6, p: [[0, 0], [100, 0]] }]), zone = [[0, -50], [100, -50], [100, -20], [0, -20]]; const a = newRide(50, -35, 0); assert.ok(!keepToRoads(a, idx, [zone])); const b = newRide(50, -51, 0); assert.ok(keepToRoads(b, idx, [zone])); assert.ok(Math.abs(b.z + 50) < 1e-6); });
