import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { RoadIndex, inPolygon, angleDiff, forward, headingOf, right } from '../src/geo.js';
import { IN, keepToRoads, newRide, step, townSolids, zonesOf } from '../src/ride.js';
const W = JSON.parse(readFileSync(new URL('../data/world.json', import.meta.url))), solids = townSolids(W), roads = new RoadIndex(W.roads), open = new RoadIndex(W.roads.filter(r => !r.s));
// points along the way to Mercanto
function checkpoints(route, gap = 220) {
  const total = route.reduce((s, p, i) => i ? s + Math.hypot(p[0] - route[i - 1][0], p[1] - route[i - 1][1]) : 0, 0);
  const n = Math.round(total / gap), out = [];
  let run = 0, next = total / n;
  for (let i = 1; i < route.length; i++) {
    const [ax, az] = route[i - 1], [bx, bz] = route[i], len = Math.hypot(bx - ax, bz - az);
    while (out.length < n - 1 && next <= run + len) { const t = (next - run) / len; out.push([ax + (bx - ax) * t, az + (bz - az) * t]); next += total / n; }
    run += len;
  }
  out.push(route.at(-1));
  return { points: out, total };
}
test('a steady rider can ride to Mercanto and back without crashing', () => {
  // the line a rider would take: every 3 m along the route, on the left of two-way roads
  const line = []; W.route.forEach(([bx, bz], i) => { if (!i) return; const [ax, az] = W.route[i - 1], l = Math.hypot(bx - ax, bz - az), h = headingOf(bx - ax, bz - az), [rx, rz] = right(h); for (let q = 0; q < l; q += 3) { const x = ax + (bx - ax) * q / l, z = az + (bz - az) * q / l, n = roads.nearest(x, z, 15), o = n && !n.road.o ? n.road.w / 4 : 0; line.push([x - rx * o, z - rz * o]); } });
  const { points } = checkpoints(W.route), s = newRide(...line[0], headingOf(line[2][0] - line[0][0], line[2][1] - line[0][1]));
  let gate = 0, at = 0, t = 0, worst = 0;
  while (gate < points.length && t < 900) {
    while (at < line.length - 1 && Math.hypot(line[at][0] - s.x, line[at][1] - s.z) < 5 + s.v * 0.35) at++;
    const err = angleDiff(headingOf(line[at][0] - s.x, line[at][1] - s.z), s.h), far = line[Math.min(line.length - 1, at + 9)], bend = Math.abs(angleDiff(headingOf(far[0] - s.x, far[1] - s.z), s.h));
    const want = bend > 0.5 ? 4 : bend > 0.2 ? 9 : 19;
    step(s, { gas: s.v < want ? 1 : 0, brake: s.v > want + 2 ? 1 : 0, steer: Math.max(-1, Math.min(1, err * 3)) }, 1, 1 / 60); keepToRoads(s, open, zonesOf(W)); solids.resolve(s);
    worst = Math.max(worst, s.hit); if (Math.hypot(points[gate][0] - s.x, points[gate][1] - s.z) < 11) gate++; t += 1 / 60;
  }
  assert.equal(gate, points.length, `stuck near ${s.x | 0},${s.z | 0} at checkpoint ${gate}`); assert.ok(worst < 2, `hit something at ${worst} m/s`); console.log('# loop time', t.toFixed(0), 's');
});
test('starting points are clear of obstacles', () => { for (const [x, z] of [W.route[0], [W.start.x, W.start.z], [W.grove.x - 7, W.grove.z], [W.grove.x + 7, W.grove.z]]) { const s = newRide(x, z, 0); solids.resolve(s); assert.ok(Math.hypot(s.x - x, s.z - z) < 1e-6); } });
test('players come in at the guardhouse, clear of everything, and looking into The Grove', () => {
  const [rx, rz] = right(IN.h), [fx, fz] = forward(IN.h); assert.ok(Math.hypot(IN.x - W.grove.x, IN.z - W.grove.z) < 10);
  for (let a = 0; a <= 1.8; a += 0.2) { const x = IN.x - rx * a, z = IN.z - rz * a, s = newRide(x, z, IN.h); solids.resolve(s); assert.ok(Math.hypot(s.x - x, s.z - z) < 1e-6, `${a} m to the left`); assert.equal(keepToRoads(s, open, zonesOf(W)), false); }
  const d = Math.hypot(W.start.x - IN.x, W.start.z - IN.z); assert.ok((fx * (W.start.x - IN.x) + fz * (W.start.z - IN.z)) / d > 0.95);
});
const key = (x, z) => x + ',' + z;
function reach(walls) { // every whole metre you can get to from the start
  const zones = zonesOf(W), seen = new Set(), todo = [[Math.round(W.start.x), Math.round(W.start.z)]];
  const ok = (x, z) => { const s = newRide(x, z, 0); if (keepToRoads(s, open, zones)) return false; walls.resolve(s); return Math.hypot(s.x - x, s.z - z) < 1e-6; };
  const tried = new Set([key(...todo[0])]); while (todo.length) { const [x, z] = todo.pop(); seen.add(key(x, z)); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = key(x + a, z + b); if (!tried.has(k)) { tried.add(k); if (ok(x + a, z + b)) todo.push([x + a, z + b]); } } }
  return { seen, ok };
}
const [near, far] = [W.outline, W.mercanto.outline];
test('you can ride to every street in The Grove and every lane in Mercanto', () => {
  const { seen, ok } = reach(solids); let n = 0;
  for (const r of W.roads) if (!r.s && ['street', 'lane'].includes(r.k)) for (const p of r.p) if (inPolygon(...p, near) || inPolygon(...p, far)) { const q = p.map(Math.round); if (!ok(...q)) continue; n++; assert.ok(seen.has(key(...q)), `${r.n} ${p}`); }
  assert.ok(n > 50, `${n} points checked`);
});
test('the guardhouse is the only way out of The Grove', () => {
  const shut = townSolids({ ...W, blocks: [...W.blocks, { x: W.grove.x, z: W.grove.z, h: W.grove.h, w: 31 }] });
  for (const k of reach(shut).seen) { const [x, z] = k.split(',').map(Number); assert.ok(inPolygon(x, z, near) || z < W.grove.z + 2, `got out at ${k}`); assert.ok(z < -1000, `got out at ${k}`); }
});
test('riding straight ahead from the start takes you out through the guardhouse', () => {
  const [rx, rz] = right(W.start.h);
  for (const left of [0, 1.6]) { const s = newRide(W.start.x - rx * left, W.start.z - rz * left, W.start.h); let hit = 0; for (let t = 0; t < 20 && s.z < W.grove.z + 6; t += 1 / 60) { step(s, { gas: 1, brake: 0, steer: 0 }, 1, 1 / 60); keepToRoads(s, open, zonesOf(W)); solids.resolve(s); hit = Math.max(hit, s.hit); } assert.ok(s.z >= W.grove.z + 6, `stopped at ${s.x},${s.z}`); assert.equal(hit, 0); }
});
