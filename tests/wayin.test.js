// The way in from the main road to the street behind the main park, as in the film of the real drive.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { RoadIndex, boxesOverlap, forward, headingOf, inPolygon, right } from '../src/geo.js';
import { ARM, MAKE } from '../src/roadside.js';
import { ROOM, driveways, propSolids } from '../src/props.js';
import { allCars, inPorch } from '../src/cars.js';
import { newRide, townSolids } from '../src/ride.js';
import { grove, sideOf } from '../src/models.js';
import { Home } from '../src/homes.js';
const read = f => JSON.parse(readFileSync(new URL('../data/' + f, import.meta.url))), W = read('world.json'), D = read('drive.json'), numbers = read('house-numbers.json').homes, roads = new RoadIndex(W.roads), solids = townSolids(W);
const at = no => W.houses[numbers.find(h => h.no === no).index];
test('every thing along the way can be built, stands on the ground and is in its data', () => {
  for (const kind of new Set(W.props.map(p => p[0]))) { const g = MAKE[kind](); g.computeBoundingBox(); assert.ok([...g.attributes.position.array, ...g.attributes.normal.array].every(Number.isFinite), kind); const { min, max } = g.boundingBox; assert.ok(min.y > (kind === 'culvert' ? -3.5 : -0.35) && min.y < (kind === 'tapeRed' ? 1 : 0.25) && max.y < 10, `${kind} ${min.y}..${max.y}`); }
  for (const kind in ROOM) assert.ok(MAKE[kind], kind); assert.ok(W.props.length > 100);
});
test('nothing solid stands in a house', () => { const { boxes, posts } = propSolids(W.props), homes = W.houses.map(([, x, z, h, w, d]) => ({ x, z, h, w, d })); const porch = at(388), inside = b => homes.find(h => Math.hypot(h.x - b.x, h.z - b.z) < 20 && boxesOverlap(h, b)); for (const b of [...boxes, ...posts.map(p => ({ ...p, h: 0, w: p.r * 2, d: p.r * 2 }))]) { const h = inside(b); assert.ok(!h || h.x === porch[1], `${b.x},${b.z}`); } });
test('you can ride and drive the whole way, from the main road to the plastic barriers and past them', () => {
  const line = [[120, -1008.8], [157.3, -1021.8], [168.8, -1030.6], [171.2, -1036], [168, -1050.1], [165.4, -1059.9], [166.1, -1075.2], [159.2, -1091.9], [157, -1097.7], [120.8, -1085.7], [84.6, -1194.9], [172, -1223.5]];
  for (let i = 1; i < line.length; i++) { const [ax, az] = line[i - 1], [bx, bz] = line[i], l = Math.hypot(bx - ax, bz - az), h = headingOf(bx - ax, bz - az), [rx, rz] = right(h); for (let d = 0; d < l; d += 0.5) { const gap = [0, 0.6, -0.6, 1.2, -1.2, 2, -2].some(o => { const s = newRide(ax + (bx - ax) * d / l + rx * o, az + (bz - az) * d / l + rz * o, h), { x, z } = s; solids.resolve(s, 0.9); return Math.hypot(s.x - x, s.z - z) < 0.001; }); assert.ok(gap, `no room for a car at ${(ax + (bx - ax) * d / l).toFixed(1)},${(az + (bz - az) * d / l).toFixed(1)}`); } }
});
test('the barriers reach over their own lane and turn about the post they stand at', () => { const posts = W.props.filter(p => p[0] === 'pedestal'); assert.equal(posts.length, 3); for (const [, x, z] of posts) { const n = roads.nearest(x, z, 12); assert.ok(n.edge > 0 && n.edge < 2, `${n.edge}`); assert.ok(ARM > n.edge + 1); } });
test('no car and two motorbikes in the porch of 388, as seen', () => { const [, x, z, h, , , v] = at(388), [fx, fz] = forward(h); assert.ok(v & 512); assert.ok(!allCars(W).some(c => Math.hypot(c[1] - x - fx * 5.4, c[2] - z - fz * 5.4) < 3)); assert.equal(W.props.filter(p => p[0] === 'motorbike' && Math.hypot(p[1] - x - fx * 5.9, p[2] - z - fz * 5.9) < 3.5).length, 2); assert.equal(typeof inPorch(x, z), 'boolean'); });
test('changed homes: the plain copy and the one you enter have the same outside, and the gate lets you in', () => {
  for (const [n, look] of Object.entries(W.looks)) { const [t, , , , w, , v] = W.houses[n]; assert.equal(t, 3); assert.ok(!(v & 144), 'only homes without a lawn or the long roof'); const g = grove(v >> 1 & 1, v & 1 ? -1 : 1, null, 0, false, look); assert.ok(g.attributes.position.array.every(Number.isFinite)); if (look.side) { assert.ok(v & 12); assert.ok(sideOf(1, look.side).attributes.position.count > 100); }
    const home = new Home(v, w, false, +n, undefined, false, look), { shell } = home.geometry(); assert.ok(shell.attributes.position.count > 100); const [a, b] = home.gateAt; assert.ok(b - a > 4); if (look.post) assert.ok(home.rects.some(r => !r.shut && r.y0 === 0 && Math.abs(Math.abs(r.x0 + r.x1) / 2 - 3.06 * w / 7) < 0.1)); }
});
test('the concrete in front of the gates runs from the house to the road', () => { const q = driveways(W); assert.ok(q.length > 300); for (const p of q) { const [a, , c] = p; assert.ok(Math.hypot(a[0] - c[0], a[1] - c[1]) < 13); } });
test('no number plates and nobody from the film', () => { const text = JSON.stringify(D); assert.ok(!/[A-Z]{1,3} ?\d{3,4}/.test(text)); assert.ok(!/plate|person|rider/i.test(JSON.stringify(D.items))); });
