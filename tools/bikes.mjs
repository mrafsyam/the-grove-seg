// Chooses where the motorbikes stand: half in porches, half at the kerb in front of a home, spread over The Grove, in mixed colours. Used by tools/customize.mjs.
import { BIKES, COATS } from '../src/bikes.js';
import { KINDS, carKind, inPorch, porchOf, streetCars } from '../src/cars.js';
import { RoadIndex, boxesOverlap, closestOnSegment, forward, headingOf, inPolygon, right } from '../src/geo.js';
import { Home } from '../src/homes.js';
import { townSolids } from '../src/ride.js';

export const FRONT = -8.25; // the gate
// What stands in the front yard of a home, seen as it is built: rects as in src/homes.js, x to its right and z towards the back
export function yardOf(W, n) { const [, x, z, h, w, , v] = W.houses[n], car = inPorch(x, z) && !(v & 768) && { ...KINDS[carKind(x, z)], ...porchOf(v) }, home = new Home(v, w, car, n); return { home, things: home.rects.filter(r => r.y0 < 1.3 && r.y1 > 0.15 && r.z0 < -1.4), door: home.rects.find(r => r.shut === 'door') }; }
export function clearWay({ things }, x0, z0, r = 0.44) { // can it be ridden out through the gate?
  const shut = things.filter(t => !t.shut && !t.ridden), free = (x, z) => shut.every(t => Math.hypot(x - Math.min(t.x1, Math.max(t.x0, x)), z - Math.min(t.z1, Math.max(t.z0, z))) >= r), seen = new Set(), todo = [[Math.round(x0 * 10), Math.round(z0 * 10)]];
  while (todo.length) { const [i, k] = todo.pop(), key = i + ',' + k; if (seen.has(key) || Math.abs(i) > 32 || k > -28 || !free(i / 10, k / 10)) continue; if (k / 10 < FRONT - 0.7) return true; seen.add(key); todo.push([i + 1, k], [i - 1, k], [i, k + 1], [i, k - 1]); } return false;
}
export function inYard(yard, kind, x, z, pad = 0.1) { // does it stand free there, pointing at the street?
  const { w, d } = BIKES[kind], a = { x0: x - w / 2 - pad, x1: x + w / 2 + pad, z0: z - d / 2 - pad, z1: z + d / 2 + pad }, hit = t => a.x0 < t.x1 && a.x1 > t.x0 && a.z0 < t.z1 && a.z1 > t.z0, D = yard.door;
  return !yard.things.some(hit) && !hit({ x0: D.x0 - 0.15, x1: D.x1 + 0.15, z0: D.z0 - 1.3, z1: D.z0 }) && a.z0 > FRONT + 0.25;
}
export function placeBikes(W) {
  let seed = 250160; const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }, r2 = v => Math.round(v * 100) / 100, r3 = v => Math.round(v * 1000) / 1000, mixed = a => { for (let i = a.length - 1; i > 0; i--) { const k = Math.floor(rnd() * (i + 1)); [a[i], a[k]] = [a[k], a[i]]; } return a; };
  const out = [], seen = W.props.filter(p => p[0] === 'motorbike' || p[0] === 'tourer').map(([kind, x, z, h], i) => [kind === 'tourer' ? 'tour' : 'street', x, z, h, i % 2]); W.props = W.props.filter(p => p[0] !== 'motorbike' && p[0] !== 'tourer'); W.bikes = seen; // those in the film
  const PARK = { bikePink: 'cyclePink', bikeBlue: 'cycleBlue', bikeOrange: 'cycleOrange' }, cycles = W.props.filter(p => PARK[p[0]]).map(([kind, x, z, h]) => [PARK[kind], x, z, h, 0]); W.props = W.props.filter(p => !PARK[p[0]]); // the children's bicycles, which come last: a bike is known to others by its place in the list
  const S = townSolids(W), cars = streetCars(W), roads = new RoadIndex(W.roads), ends = W.roads.flatMap(r => [r.p[0], r.p.at(-1)]), homes = mixed(W.houses.map((h, n) => n).filter(n => W.houses[n][0] === 3 && inPolygon(W.houses[n][1], W.houses[n][2], W.outline))), far = (x, z, m) => [...W.bikes, ...out].every(b => Math.hypot(b[1] - x, b[2] - z) > m);
  const kinds = mixed([...Array(20)].map((_, i) => i < 10 ? 'xmax' : 'adv')), kerbs = mixed([...kinds]), turn = { xmax: 0, adv: 3 }, coat = kind => turn[kind]++ % COATS[kind].length;
  for (const gap of [38, 26, 16]) for (const n of homes) { // in a porch
    if (!kinds.length) break; const [, x, z, h, , , v] = W.houses[n]; if (v & 768 || W.looks?.[n] || !far(x, z, gap)) continue; const yard = yardOf(W, n), kind = kinds.at(-1), spots = mixed([-2.3, -2, -1.7, -1.3, 1.3, 1.7, 2, 2.3].flatMap(a => [-5.4, -4.9, -4.5].map(b => [a, b]))), at = spots.find(([a, b]) => inYard(yard, kind, a, b) && clearWay(yard, a, b)); if (!at) continue;
    const [fx, fz] = forward(h), [rx, rz] = right(h); kinds.pop(); out.push([kind, r2(x + rx * at[0] - fx * at[1]), r2(z + rz * at[0] - fz * at[1]), r3(h), coat(kind), 1]);
  }
  for (const gap of [38, 26, 16]) for (const n of homes) { // at the kerb, beside the gate and not across it
    if (!kerbs.length) break; const [, x, z, h, w, , v] = W.houses[n], [fx, fz] = forward(h), [rx, rz] = right(h), home = yardOf(W, n).home, side = -Math.sign(home.gateAt[0] + home.gateAt[1]) * home.f, ax = x + rx * side * (w / 2 - 0.9) + fx * 8.5, az = z + rz * side * (w / 2 - 0.9) + fz * 8.5, q = roads.nearest(ax, az, 12); if (!q || q.edge < 1 || q.edge > 6 || q.road.w < 6 || Math.abs(Math.cos(q.h - h)) > 0.05) continue;
    const kind = kerbs.at(-1), back = headingOf(ax - q.x, az - q.z), [bx, bz] = forward(back), o = q.road.w / 2 - 0.5, c = { x: q.x + bx * o, z: q.z + bz * o, h: back + Math.PI / 2 + (rnd() < 0.2 ? Math.PI : 0), w: BIKES[kind].w + 0.3, d: BIKES[kind].d + 0.4 };
    if (!far(c.x, c.z, gap) || ends.some(p => Math.hypot(p[0] - c.x, p[1] - c.z) < 12) || cars.some(k => Math.hypot(k.x - c.x, k.z - c.z) < 7.5) || (W.way ?? []).slice(1).some((p, i) => closestOnSegment(c.x, c.z, ...W.way[i], ...p).d < 5) || !inPolygon(c.x, c.z, W.outline) || roads.nearest(c.x, c.z, 9, r => r !== q.road) || [...S.boxes.near(c.x, c.z, 3)].some(b => boxesOverlap(c, b)) || [...W.lamps.map(p => [p[0], p[1]]), ...W.trees.map(p => [p[1], p[2]])].some(p => Math.hypot(p[0] - c.x, p[1] - c.z) < 3 && boxesOverlap(c, { x: p[0], z: p[1], h: 0, w: 0.4, d: 0.4 }))) continue;
    kerbs.pop(); out.push([kind, r2(c.x), r2(c.z), r3(Math.atan2(Math.sin(c.h), Math.cos(c.h))), coat(kind), 0]);
  }
  W.bikes = [...seen, ...out, ...cycles]; return { cycles: cycles.length, porch: out.filter(b => b[5]).length, kerb: out.filter(b => !b[5]).length };
}
