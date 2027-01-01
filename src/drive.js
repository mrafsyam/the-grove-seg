// The cars of The Grove, which you can get into and drive: where each one stands now, what is solid, and how a car goes round
// corners. No rendering here, so it can be tested in Node.
import { KINDS, allCars } from './cars.js';
import { corners, forward, inPolygon, right, toLocal } from './geo.js';
import { RIM } from './ride.js';

export class Cars { // solids: from townSolids(); porch(x, z): the home whose porch that is, if any
  constructor(W, solids, porch = () => null) {
    this.solids = solids; this.all = allCars(W).map(([kind, x, z, h, tint], i) => ({ i, kind, x, z, h, tint, ...KINDS[kind], box: solids.cars[i] ?? null, home: null, mine: inPolygon(x, z, W.outline) })); // the cars in the street come first, in the same order
    for (const c of this.all) if (!c.box && c.mine) c.home = porch(c.x, c.z);
    this.list = this.all.filter(c => c.mine); this.driven = null;
  }
  // The car whose door you stand at
  near(s, y = () => s.y) {
    let best = null, least = 1.15; for (const c of this.list) { if (c === this.driven || Math.abs(c.x - s.x) > 4 || Math.abs(c.z - s.z) > 4 || Math.abs(y(c.x, c.z) - s.y) > 1) continue; const [u, v] = toLocal(s.x, s.z, c), d = Math.max(Math.abs(u) - c.w / 2, Math.abs(v) - c.d / 2 + 0.5); if (d < least) { least = d; best = c; } } return best;
  }
  take(c) { // it no longer stands in the way
    this.driven = c; c.gone = true; if (c.box) c.box.gone = true; c.box = null; const h = c.home; if (h) { if (h.live) { const l = h.live.home.rects, i = l.findIndex(r => r.car); if (i >= 0) l.splice(i, 1); } h.away = true; c.home = null; } return c;
  }
  leave(s) { // it stands where you got out
    const c = this.driven; if (!c) return null; this.driven = null; Object.assign(c, { x: s.x, z: s.z, h: s.h, gone: false }); const b = c.box = { x: c.x, z: c.z, h: c.h, w: c.w, d: c.d }, p = corners(b); this.solids.boxes.add(b, Math.min(...p.map(q => q[0])), Math.min(...p.map(q => q[1])), Math.max(...p.map(q => q[0])), Math.max(...p.map(q => q[1]))); return c;
  }
}
// A car is too long to be one circle: its nose, middle and tail are each kept out of what is solid, and a touch at one end turns it.
export function keepClear(s, long, resolve) {
  const off = long / 2 - RIM, [fx, fz] = forward(s.h), [rx, rz] = right(s.h); let v = s.v;
  for (const k of [1, -1, 0]) { const p = { ...s, x: s.x + fx * k * off, z: s.z + fz * k * off }, x = p.x, z = p.z; resolve(p, RIM); const dx = p.x - x, dz = p.z - z; if (!dx && !dz) continue; s.x += dx; s.z += dz; s.h += Math.max(-0.02, Math.min(0.02, k * (dx * rx + dz * rz) / off * 0.5)); if (Math.abs(p.v) < Math.abs(v)) v = p.v; s.hit = Math.max(s.hit, p.hit); s.clear = Math.min(s.clear, p.clear); }
  s.v = v; return s;
}
// People and animals step out of the way of a moving car.
export function makeWay(n, s, size, dt) {
  const [u, v] = toLocal(n.x, n.z, { x: s.x, z: s.z, h: s.h }), w = size.w / 2 + 0.45, d = size.d / 2 + 0.45 + Math.max(0, s.v) * 0.5; if (Math.abs(u) > w || v > d || v < -size.d / 2 - 0.45 - Math.max(0, -s.v) * 0.5) return false;
  const [rx, rz] = right(s.h), t = Math.min(w - Math.abs(u), dt * 7) * (u < 0 ? -1 : 1); n.x += rx * t; n.z += rz * t; return true;
}
