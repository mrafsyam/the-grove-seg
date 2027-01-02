import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Home } from '../src/homes.js';
import { EAVES, LOT, R, UP } from '../src/plans.js';
import { newRide, townSolids } from '../src/ride.js';
import * as V from '../src/villa.js';
const W = JSON.parse(readFileSync(new URL('../data/world.json', import.meta.url))), G = V.villaOf(W), solids = townSolids(W), home = new Home(G.house[6], G.house[4]);
// A walk from place to place in the garden, in steps of 4 cm, past everything you can bump into there
function walk(stops, { y = 0, walking = true, low = false } = {}) {
  const s = newRide(...G.at(...stops[0]), 0); s.y = y; let most = 0; const stand = () => { const [u, z] = G.local(s.x, s.z), was = s.y; s.y = V.floorAt(u, z, s.y, low) ?? 0; most = Math.max(most, s.y - was); }; stand();
  for (const to of stops.slice(1)) for (let i = 0; i < 600; i++) { const [x, z] = G.at(...to), d = Math.hypot(x - s.x, z - s.z); if (d < 0.06) break; s.x += (x - s.x) / d * Math.min(d, 0.04); s.z += (z - s.z) / d * Math.min(d, 0.04); solids.resolve(s, 0.25, walking); V.bumpInto(G, s, 0.25, walking); stand(); }
  const [u, z] = G.local(s.x, s.z); return { u, z, y: s.y, most };
}
const there = (w, [u, z], y) => { assert.ok(Math.hypot(w.u - u, w.z - z) < 0.15, `at ${w.u.toFixed(2)}, ${w.z.toFixed(2)}`); assert.ok(Math.abs(w.y - y) < 0.12, `${w.y} high`); };
test('only #313 is the renovated home, with its wall on the line of the old fence', () => { assert.equal(W.houses.filter(h => h[6] & V.VILLA).length, 1); assert.equal(W.gardens.filter(g => g.villa).length, 1); assert.equal(G.house, W.houses[274]); });
const UPSTAIRS = [[-5, -3], [-8.0, 3.6], [-9.1, 4.4], [-9.1, 6.3], [-7.4, 6.3], [-7.45, 9.08], [-3.5, 9.1], [-3.5, 8.3]];
test('from the porch over the lawn to the loft, up the stairs and onto the deck, without a jump', () => { const w = walk(UPSTAIRS); there(w, UPSTAIRS.at(-1), UP); assert.ok(w.most < 0.25); });
test('and down again', () => { const w = walk([...UPSTAIRS.slice(4)].reverse(), { y: UP }); there(w, [-7.4, 6.3], 0.16); });
test('the railings hold: nobody walks off the deck or into the gap of the stairs', () => { for (const to of [[-10, 6], [-6, 3], [-3.5, 12]]) { const w = walk([[-6.9, 8.25], to], { y: UP }); assert.ok(w.y > 3, JSON.stringify(w)); } const w = walk([[-5.5, 8.2], [-5.5, 9.1]], { y: UP }); assert.ok(w.z < V.STAIR.z0, JSON.stringify(w)); });
test('under the deck you stay below, also beside the stairs', () => { there(walk([[-7.4, 6.3], [-7.3, 8.1], [-3.6, 8.2], [-3.5, 9]]), [-3.5, 9], 0.16); });
test('you wade down the steps of the pool and come out by them, not over the side', () => {
  const inn = walk([[-9.0, 1.3], [-10.95, 2.2], [-12.2, 5]]); there(inn, [-12.2, 5], -1.1); there(walk([[-12.2, 5], [-10.9, 2.15], [-9.0, 1.3]], { y: -1.1 }), [-9.0, 1.3], 0); assert.ok(walk([[-11.5, 5], [-15, 5]], { y: -1.1 }).u > V.POOL.u0); assert.ok(walk([[-11.5, 5]], { low: true }).y > -0.5, 'a child stays afloat');
});
test('nothing on wheels gets into the pool or the loft', () => { for (const to of [[-11.5, 5], [-5, 6.5]]) { const w = walk([[-8.5, 1], to], { walking: false }); assert.ok(w.y > -0.01 && w.y < 0.1); } });
test('the wall keeps you in the garden, and the court is free to play on', () => { for (const to of [[-9, -12], [-22, -1], [-18, 7], [-10, 12]]) { const w = walk([[-8.6, 1], to]); assert.ok(Math.abs(w.z) < 9.83 && w.u > -20, JSON.stringify(w)); } there(walk([[-8.6, -3.7], [-14.9, -3.7]]), [-14.9, -3.7], 0); });
test('the kitchen runs on to where the back gate was, and its back door opens to the side', () => {
  assert.ok(!home.leaves.some(l => l.kind === 'yard')); const at = (x, z) => home.rects.some(r => !r.shut && !r.ridden && r.y0 < 1 && r.y1 > 0.5 && x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1), k = home.k, door = home.rects.filter(r => r.shut === 'back'); assert.equal(door.length, 1);
  for (const z of [5, 6.5, R, 8, 8.8]) assert.ok(!at(1.75 * k, z), 'free at ' + z); for (const x of [-3.45, -3.2, -2, 0, 1.7]) assert.ok(!at(x * k, V.SIDE_DOOR.z), 'free at ' + x); assert.ok(at(0, LOT - 0.05)); assert.ok(at(-3.45 * k, 7.9)); assert.ok(home.floor(-2 * k, 9, 0) > 0);
});
test('there is room to walk between the pool and the loft', () => { assert.ok(V.PAD.u0 - V.POOL.u1 > 1.8); there(walk([[-9.6, 0.8], [-9.6, 8.9]]), [-9.6, 8.9], 0); });
test('the porch is free from the door to the gate on the side of the garden, and its roof stands on pillars at the gate', () => {
  const k = home.k, at = (x, z) => home.rects.some(r => !r.shut && !r.ridden && r.y0 < 1 && r.y1 > 0.5 && x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1);
  for (let z = -7.3; z < -3; z += 0.2) assert.ok(!at(-3.3 * k, z), 'free at ' + z); assert.ok(at(-3.31 * k, EAVES.post)); assert.ok(at(3.3 * k, EAVES.post)); for (let x = -3; x < 2.4; x += 0.2) assert.ok(!at(x * k, -7.95), 'wide gate at ' + x); assert.ok(at(2.6 * k, -7.95));
});
test('the pool runs to the back wall, and its waterfall is solid and ends over the water', () => {
  assert.ok(9.83 - V.POOL.z1 < 0.8); const c = V.curve(); assert.ok(c.every(([z, y]) => z < 9.52 && y > V.RIM.h)); assert.ok(V.FALL.lands < V.POOL.z1 - 0.5 && V.FALL.lip[0] < V.POOL.z1);
  there(walk([[-12.2, 5], [V.FALL.u, 8.6]], { y: -1.1 }), [V.FALL.u, 8.6], -1.1); const w = walk([[V.FALL.u - 1.5, 9.4], [V.FALL.u, 9.35]]); assert.ok(w.u < V.FALL.u - 0.5, JSON.stringify(w)); assert.ok(Math.abs(w.y - V.RIM.h) < 0.01);
});
test('the small gate under the arch opens: shut it holds you, open you walk through', () => {
  const q = home.rects.filter(r => r.shut === 'wicket'); assert.equal(q.length, 1); assert.ok(home.leaves.some(l => l.kind === 'wicket')); assert.ok(Math.abs(q[0].x0 - V.GATE_END) < 0.06 && Math.abs(q[0].x1 - -3) < 0.06); there(walk([[-3.62, -10], [-3.62, -6]]), [-3.62, -6], 0);
});
test('the gazebo by the pool: one step up, in from the side of the home only, and clear of the pool, the court and the wall', () => {
  const H = V.HUT, mid = (H.door[0] + H.door[1]) / 2, inside = [(H.u0 + H.u1) / 2, (H.z0 + H.z1) / 2]; assert.ok(Math.abs((H.u1 - H.u0) - (H.z1 - H.z0)) < 0.01, 'square'); assert.ok(H.u1 + H.step < V.POOL.u0 - 0.36 && H.z0 > V.COURT.z1);
  const w = walk([[-12.5, 0.8], [-14.0, mid], inside]); there(w, inside, H.floor); assert.ok(w.most < 0.25); there(walk([inside, [-14.0, mid], [-12.5, 0.8]], { y: H.floor }), [-12.5, 0.8], 0);
  for (const from of [[-16, -0.6], [-16, 3.3]]) assert.ok(walk([from, inside]).y < 0.1, 'over the rail'); for (const to of [[-16, -0.6], [-16, 3.3], [-18, 1.4]]) assert.equal(walk([inside, to], { y: H.floor }).y, H.floor); there(walk([[-12.5, 0.8], [-14.0, mid]], { walking: false }), [-14.0, mid], 0); assert.ok(walk([[-12.5, 0.8], [-14.0, mid], inside], { walking: false }).y < 0.1, 'on wheels');
});
test('the tiles in front of the gate are whole squares in one block', () => { const [a, b, c, d] = V.APRON; for (const l of [b - a, d - c]) assert.ok(Math.abs(l / V.SQUARE - Math.round(l / V.SQUARE)) < 1e-6); });
