// Where cars stand: in the porches of The Grove and along the kerb in front of the homes. No rendering here, so it can be tested in Node.
import { lawnOf } from './plans.js';
import { RoadIndex, boxesOverlap, closestOnSegment, forward, headingOf, inPolygon, right } from './geo.js';

export const KINDS = { sedan: { w: 1.8, d: 4.45 }, saloon: { w: 1.8, d: 4.45 }, hatch: { w: 1.72, d: 3.95 }, mpv: { w: 1.82, d: 4.45 }, suv: { w: 1.84, d: 4.4 }, crossover: { w: 1.8, d: 4.15 }, police: { w: 1.86, d: 4.5 } }; // width without the mirrors, and length
const NAMES = Object.keys(KINDS).filter(k => k !== 'police'), // the police car stands only where data/drive.json puts it
  rand = (x, z, k = 1) => { const v = Math.sin(x * 12.9898 * k + z * 78.233) * 43758.5453; return v - Math.floor(v); };
export const carKind = (x, z) => NAMES[Math.floor(rand(x, z, 3) * NAMES.length)];
export const PORCH = { u: 1.05, v: 5.4 }; // from the middle of the home: sideways, and towards the street
export const porchOf = v => lawnOf(v) < 0 ? { ...PORCH, u: 0.22 } : PORCH; // behind the gate, which is not on the same side in every home
export const inPorch = (x, z) => rand(x, z) < 0.65; // does this home keep a car in the porch?
export const nosedIn = (x, z) => rand(x, z, 5) < 0.4;

// Cars left on the street: close to the kerb, with room to walk behind them, never at a corner or a dead end, across from another one, or where you set off.
export function streetCars(W, share = 0.3) { // those seen in the film first, each in its own place and colour; along that way no others
  const roads = new RoadIndex(W.roads), ends = W.roads.flatMap(r => [r.p[0], r.p.at(-1)]), out = (W.parked ?? []).map(([kind, x, z, h, tint]) => ({ x, z, h, ...KINDS[kind], kind, tint })), way = W.way ?? [], seen = (x, z) => way.slice(1).some((q, i) => closestOnSegment(x, z, ...way[i], ...q).d < 9);
  for (const [t, x, z, h, , d] of W.houses) {
    if (t !== 3 || rand(x, z, 7) > share) continue;
    const [fx, fz] = forward(h), n = roads.nearest(x + fx * d / 2, z + fz * d / 2, 12); if (!n || n.edge < 3.5 || n.edge > 5 || n.road.w < 6 || Math.abs(Math.cos(n.h - h)) > 0.05) continue;
    const kind = carKind(z, x), back = headingOf(x - n.x, z - n.z), [bx, bz] = forward(back), o = n.road.w / 2 - 0.58, left = back + Math.PI / 2, car = { x: n.x + bx * o, z: n.z + bz * o, h: left + (rand(x, z, 9) < 0.15 ? Math.PI : 0), ...KINDS[kind], kind }; // most face the way the traffic on their side goes
    const [ax, az] = forward(car.h), clear = [-1, 1].every(s => { const p = [car.x + ax * s * 8, car.z + az * s * 8], q = roads.nearest(...p, 30); return q?.road === n.road && !roads.nearest(car.x + ax * s * 3, car.z + az * s * 3, 14, r => r !== n.road) && Math.abs(q.edge + 0.58) < 0.4; });
    if (!clear || seen(car.x, car.z) || ends.some(p => Math.hypot(p[0] - car.x, p[1] - car.z) < 16) || !inPolygon(car.x, car.z, W.outline) || Math.hypot(car.x - W.start.x, car.z - W.start.z) < 25 || out.some(c => Math.hypot(c.x - car.x, c.z - car.z) < 9)) continue;
    const room = { ...car, w: car.w + 0.3, d: car.d + 0.4 }; if ([...W.lamps, ...W.trees.map(p => [p[1], p[2]])].some(p => Math.hypot(p[0] - car.x, p[1] - car.z) < 5 && boxesOverlap(room, { x: p[0], z: p[1], h: 0, w: 0.3, d: 0.3 }))) continue;
    out.push(car);
  }
  return out;
}
// Every car to draw, as [kind, x, z, heading]
export function allCars(W) {
  const roads = new RoadIndex(W.roads), out = streetCars(W).map(c => [c.kind, c.x, c.z, c.h, c.tint]);
  for (const [t, x, z, h, , d, v] of W.houses) {
    const [fx, fz] = forward(h), [rx, rz] = right(h), at = (u, o) => [x + fx * o + rx * u, z + fz * o + rz * u];
    if (t === 3) { if (inPorch(x, z) && !(v & 768)) out.push([carKind(x, z), ...at((v & 1 ? 1 : -1) * porchOf(v).u, PORCH.v), h + (nosedIn(x, z) ? Math.PI : 0)]); continue; }
    if (rand(x, z, 2) >= (t === 1 ? 0.3 : 0.45)) continue; const [cx, cz] = t === 1 ? at(5.4, 0) : at(0.8, 4.4 * d / 14); if (t === 1 ? (roads.nearest(cx, cz, 20)?.edge ?? 9) > 1.5 : d >= 14) out.push([carKind(x, z), cx, cz, h]);
  }
  return out;
}
