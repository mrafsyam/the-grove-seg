// Flat 2D geometry shared by the map builder and the game.
// Axes: x = metres east, z = metres south. Heading 0 = north, clockwise.
export const forward = h => [Math.sin(h), -Math.cos(h)];
export const right = h => [Math.cos(h), Math.sin(h)];
export const headingOf = (dx, dz) => Math.atan2(dx, -dz);
export const angleDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

export function closestOnSegment(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz;
  const t = l ? Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l)) : 0;
  const x = ax + dx * t, z = az + dz * t;
  return { x, z, t, d: Math.hypot(px - x, pz - z) };
}

export function inPolygon(x, z, poly) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i], [xj, zj] = poly[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
  }
  return c;
}

// A box is {x, z, h, w, d}: centre, heading, full width (sideways), full depth.
// Whether the straight line from a to b passes through box o.
export function blocks(o, a, b) {
  const [au, av] = toLocal(a.x, a.z, o), [bu, bv] = toLocal(b.x, b.z, o); let lo = 0, hi = 1;
  for (const [p, q, r] of [[au, bu, o.w / 2], [av, bv, o.d / 2]]) { const d = q - p; if (Math.abs(d) < 1e-9) { if (Math.abs(p) > r) return false; continue; } const s = (-r - p) / d, t = (r - p) / d; lo = Math.max(lo, Math.min(s, t)); hi = Math.min(hi, Math.max(s, t)); }
  return lo < hi;
}
export function toLocal(px, pz, b) {
  const [fx, fz] = forward(b.h), [rx, rz] = right(b.h), dx = px - b.x, dz = pz - b.z;
  return [dx * rx + dz * rz, dx * fx + dz * fz];
}
export function corners(b) {
  const [fx, fz] = forward(b.h), [rx, rz] = right(b.h), w = b.w / 2, d = b.d / 2;
  return [[-w, -d], [w, -d], [w, d], [-w, d]].map(([u, v]) => [b.x + rx * u + fx * v, b.z + rz * u + fz * v]);
}
export function boxesOverlap(a, b, slack = 0) {
  const ca = corners(a), cb = corners(b);
  for (const h of [a.h, b.h]) for (const [x, z] of [forward(h), right(h)]) {
    const pa = ca.map(p => p[0] * x + p[1] * z), pb = cb.map(p => p[0] * x + p[1] * z);
    if (Math.max(...pa) - slack <= Math.min(...pb) || Math.max(...pb) - slack <= Math.min(...pa)) return false;
  }
  return true;
}
const rectDist = (u, v, w, d) => Math.hypot(Math.max(0, Math.abs(u) - w), Math.max(0, Math.abs(v) - d));
export function boxSegmentDistance(b, ax, az, bx, bz) {
  const [au, av] = toLocal(ax, az, b), [bu, bv] = toLocal(bx, bz, b), w = b.w / 2, d = b.d / 2;
  // Distance to a convex shape is convex along the segment, so ternary search finds the minimum.
  let lo = 0, hi = 1;
  const f = t => rectDist(au + (bu - au) * t, av + (bv - av) * t, w, d);
  for (let i = 0; i < 32; i++) {
    const m = lo + (hi - lo) / 3, n = hi - (hi - lo) / 3;
    if (f(m) <= f(n)) hi = n; else lo = m;
  }
  return f((lo + hi) / 2);
}

// Uniform grid; items are stored in every cell their bounds touch.
export class Grid {
  constructor(size = 40) { this.size = size; this.cells = new Map(); }
  add(item, x0, z0, x1, z1) {
    const s = this.size;
    for (let i = Math.floor(x0 / s); i <= Math.floor(x1 / s); i++)
      for (let j = Math.floor(z0 / s); j <= Math.floor(z1 / s); j++) {
        const k = i * 100003 + j;
        let c = this.cells.get(k);
        if (!c) this.cells.set(k, c = []);
        c.push(item);
      }
  }
  near(x, z, r) {
    const s = this.size, out = new Set();
    for (let i = Math.floor((x - r) / s); i <= Math.floor((x + r) / s); i++)
      for (let j = Math.floor((z - r) / s); j <= Math.floor((z + r) / s); j++)
        for (const it of this.cells.get(i * 100003 + j) ?? []) out.add(it);
    return out;
  }
}

export class RoadIndex {
  constructor(roads) {
    this.grid = new Grid(40);
    for (const r of roads) for (let i = 1; i < r.p.length; i++) {
      const [ax, az] = r.p[i - 1], [bx, bz] = r.p[i];
      this.grid.add({ r, ax, az, bx, bz }, Math.min(ax, bx), Math.min(az, bz), Math.max(ax, bx), Math.max(az, bz));
    }
  }
  // Nearest road by distance to its edge, so wide roads win at junctions.
  nearest(x, z, radius = 60, accept = () => true) {
    let best = null, score = Infinity;
    for (const s of this.grid.near(x, z, radius)) {
      if (!accept(s.r)) continue;
      const c = closestOnSegment(x, z, s.ax, s.az, s.bx, s.bz), e = c.d - s.r.w / 2;
      if (e < score && c.d <= radius) { score = e; best = { ...c, edge: e, road: s.r, h: headingOf(s.bx - s.ax, s.bz - s.az) }; }
    }
    return best;
  }
}
