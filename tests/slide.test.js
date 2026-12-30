import test from 'node:test'; import assert from 'node:assert/strict'; import { SPECS, Solids, newRide, step } from '../src/ride.js';
const gas = { gas: 1, brake: 0, steer: 0 }, dt = 1 / 120;
test('on foot, grass is as quick as the road', () => { const go = surface => { const s = newRide(0, 0, 0); for (let i = 0; i < 600; i++) step(s, gas, surface, dt, SPECS.walk); return s.v; }; assert.ok(go(0.5) > 0.9 * go(1)); });
for (const [k, least] of [['walk', 1], ['kid', 1], ['rt5', 3]]) test(`${k}: brushing a wall slows you but never holds you, and riding straight at it stops you`, () => {
  const run = deg => { const w = new Solids([{ x: 5, z: 0, h: 0, w: 4, d: 400 }], [], []), s = newRide(2.9 - SPECS[k].radius, 0, deg * Math.PI / 180); for (let i = 0; i < 480; i++) { step(s, gas, 1, dt, SPECS[k]); w.resolve(s, SPECS[k].radius, k === 'walk'); assert.ok(s.x < 3.001 - SPECS[k].radius); } return s; };
  for (const deg of [5, 15, 30]) assert.ok(-run(deg).z / 4 > least, `${deg} degrees: ${-run(deg).z / 4} m/s`); assert.ok(run(90).v < 0.2);
});
