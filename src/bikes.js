// The motorbikes of The Grove, which you can get on and ride: what there is, where each one stands now, what it looks like and how it goes.
// Their places are chosen by tools/bikes.mjs and kept in data/world.json. No rendering here, so it can be tested in Node.
import { forward, toLocal } from './geo.js';
import { RT5 } from './ride.js';

// w, d: how much room one takes; h: how high you look from; ride: as in src/ride.js
const ride = (watts, kilos, more) => ({ ...RT5, power: watts * 0.85, mass: kilos + 75, radius: 0.42, ...more });
export const BIKES = {
  tour: { name: 'street bike', w: 0.78, d: 2.1, ride: ride(18000, 158, { launch: 4, wheelbase: 1.36, drag: 0.36 }) },
  street: { name: 'street bike', w: 0.78, d: 2.0, ride: ride(18000, 154, { launch: 4, wheelbase: 1.36, drag: 0.36 }) },
  xmax: { name: 'XMAX 250', w: 0.8, d: 2.18, ride: ride(16800, 179, { launch: 3.5 }) },
  adv: { name: 'ADV 160', w: 0.8, d: 1.95, ride: ride(11800, 133, { launch: 3.3, wheelbase: 1.36, drag: 0.34 }) },
};
// Bodywork and wheel rims
const BLACK = '#17181a', GOLD = '#b98a3a';
export const COATS = {
  tour: [['#555b62', BLACK]], street: [['#555b62', BLACK], ['#7d1219', BLACK]],
  xmax: [['#c0121a', BLACK], ['#1733c8', BLACK], ['#2b2d30', GOLD], ['#e9e8e3', BLACK], ['#6c7378', BLACK], ['#0f4a3a', GOLD], ['#d8a714', BLACK]],
  adv: [['#c5141a', GOLD], ['#e6e5e0', GOLD], ['#26282b', GOLD], ['#1f4f9a', GOLD], ['#5d6a4a', GOLD], ['#8e959a', GOLD]],
};
export const coatOf = (kind, n) => COATS[kind][n % COATS[kind].length];

// What other players hear of the bike you ride, in one word: which bike, and whether a child rides it
export const bikeWord = (i, child) => (child ? 'k' : 'b') + i, readBike = w => { const m = /^([kb])(\d{1,3})$/.exec(w ?? ''); return m && { i: +m[2], child: m[1] === 'k' }; };

const REACH = 0.95;
export class Bikes {
  constructor(W, solids) { // solids: from townSolids(); those at the kerb are solid like the cars there, the others are kept off by keepOff
    this.solids = solids; this.all = (W.bikes ?? []).map(([kind, x, z, h, coat, porch], i) => ({ i, kind, coat, x, z, h, y: null, porch: !!porch, ...BIKES[kind], box: solids?.bikes?.[i] ?? null, by: null })); this.ridden = null;
  }
  // The bike you stand beside. y(x, z): how high the ground is there
  near(s, y = () => s.y) {
    let best = null, least = REACH; for (const b of this.all) { if (b.by || Math.abs(b.x - s.x) > 3 || Math.abs(b.z - s.z) > 3 || Math.abs((b.y ?? y(b.x, b.z)) - s.y) > 1) continue; const [u, v] = toLocal(s.x, s.z, b), d = Math.hypot(Math.max(0, Math.abs(u) - b.w / 2), Math.max(0, Math.abs(v) - b.d / 2 + 0.3)); if (d < least) { least = d; best = b; } } return best;
  }
  take(b, by = 'you') { if (by === 'you') this.ridden = b; b.by = by; if (b.box) b.box.gone = true; b.box = null; return b; } // it no longer stands in the way
  put(b, { x, z, h, y = null }) { if (this.ridden === b) this.ridden = null; return Object.assign(b, { x, z, h, y, by: null, porch: false }); } // it stands where somebody got off
  leave(s) { return this.ridden && this.put(this.ridden, s); }
  // Out of every bike that is not in townSolids(): in a porch, or moved
  keepOff(s, r, y = () => s.y) {
    for (const b of this.all) { if (b.by || b.box || Math.abs(b.x - s.x) > 2.5 || Math.abs(b.z - s.z) > 2.5 || Math.abs((b.y ?? y(b.x, b.z)) - s.y) > 1) continue; const [fx, fz] = forward(b.h); for (const k of [-0.7, -0.25, 0.25, 0.7]) { const dx = s.x - b.x - fx * k, dz = s.z - b.z - fz * k, d = Math.hypot(dx, dz) || 0.01, deep = 0.32 + r - d; if (deep <= 0) continue; s.x += dx / d * deep; s.z += dz / d * deep; const [gx, gz] = forward(s.h), into = -(gx * dx + gz * dz) / d * s.v; if (into > 0) { s.hit = Math.max(s.hit ?? 0, into); s.v *= Math.max(0, 1 - into / Math.max(0.1, Math.abs(s.v))); } } }
  }
}
