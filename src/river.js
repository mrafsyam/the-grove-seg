// The almost dry river of The Grove, from photos of it: a grassy channel between two fences, a strip of stones along its bed, bushes and long grass. The ground is level everywhere else, so its shape lives here.
import { closestOnSegment, inPolygon } from './geo.js';

const hash = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); }, same = (a, b) => a[0] === b[0] && a[1] === b[1];
const toLine = (x, z, p) => { let d = Infinity; for (let i = 1; i < p.length; i++) d = Math.min(d, closestOnSegment(x, z, ...p[i - 1], ...p[i]).d); return d; };
// R: world.river, water: the outlines on the map that it follows. open: the side where it runs on under the fence of the estate and has no bank.
export function riverOf(R, water) {
  const beds = (R?.beds ?? []).map(b => { const p = water.find(q => same(q[0], b.of)), n = p.length - (same(p[0], p.at(-1)) ? 1 : 0), ring = p.slice(0, n), sides = ring.map((q, i) => [q, ring[(i + 1) % n]]).filter((_, i) => i !== b.open), xs = ring.map(q => q[0]), zs = ring.map(q => q[1]); return { ...b, p, ring, sides, box: [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)] }; });
  const bedAt = (x, z) => beds.find(({ box: [x0, z0, x1, z1], ring }) => x >= x0 && x <= x1 && z >= z0 && z <= z1 && inPolygon(x, z, ring));
  const depth = (b, x, z) => { let d = Infinity; for (const [q, r] of b.sides) d = Math.min(d, closestOnSegment(x, z, ...q, ...r).d); const t = Math.min(1, Math.max(0, (d - R.flat) / R.bank)), s = t * (1.55 - 0.55 * t * t); return Math.max(0, R.deep * s + 0.14 * t * (Math.sin(x * 0.45 + z * 0.2) * Math.cos(z * 0.5 - x * 0.13))); };
  return { beds, deep: R?.deep, dry: p => beds.some(b => b.p === p), at: (x, z) => { const b = bedAt(x, z); return b ? -depth(b, x, z) : 0; } }; // at: height of the ground, 0 or below
}
// The bed as small squares: [x, z] corners and the height at each. They reach a little past the outline; the hole in the level ground cuts them off.
export function bedMesh(river, bed, gap = 1.2) {
  const [x0, z0, x1, z1] = bed.box, nx = Math.ceil((x1 - x0) / gap) + 2, nz = Math.ceil((z1 - z0) / gap) + 2, pos = [], idx = [], use = new Map(), id = (i, j) => { const k = i + j * (nx + 1); if (!use.has(k)) { const x = x0 + (i - 1) * gap, z = z0 + (j - 1) * gap; use.set(k, pos.length / 3); pos.push(x, near(x, z), z); } return use.get(k); };
  const open = bed.ring[bed.open], next = bed.ring[(bed.open + 1) % bed.ring.length], near = (x, z) => { const y = river.at(x, z); if (y || inPolygon(x, z, bed.ring)) return y; const c = closestOnSegment(x, z, ...open, ...next); if (c.d > gap * 2) return 0; const mx = bed.box[0] / 2 + bed.box[2] / 2, mz = bed.box[1] / 2 + bed.box[3] / 2, l = Math.hypot(mx - c.x, mz - c.z); return river.at(c.x + (mx - c.x) / l * 0.3, c.z + (mz - c.z) / l * 0.3); }; // at the open side it goes on at the same depth
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = x0 + (i - 0.5) * gap, z = z0 + (j - 0.5) * gap; if (!inPolygon(x, z, bed.ring) && toLine(x, z, [...bed.ring, bed.ring[0]]) > gap * 1.5) continue; const a = id(i, j), b = id(i + 1, j), c = id(i, j + 1), d = id(i + 1, j + 1); idx.push(a, c, b, b, c, d); }
  return { pos, idx };
}
// What grows and lies in it: [kind, x, z, turn, size]. Always the same for the same outline.
export function riverPlants(river) {
  const out = []; for (const bed of river.beds) {
    const [x0, z0, x1, z1] = bed.box, line = bed.stones, clear = (x, z, r) => inPolygon(x, z, bed.ring) && toLine(x, z, [...bed.ring, bed.ring[0]]) > r;
    const strew = (kind, gap, edge, ok, size) => { for (let i = 0; i <= (x1 - x0) / gap; i++) for (let j = 0; j <= (z1 - z0) / gap; j++) { const s = kind.length * 13, x = x0 + (i + hash(i + s, j)) * gap, z = z0 + (j + hash(j + s, i)) * gap, r = hash(i * 1.7 + s, j * 2.3); if (clear(x, z, edge) && ok(x, z, r, -river.at(x, z) / river.deep)) out.push([kind, Math.round(x * 100) / 100, Math.round(z * 100) / 100, Math.round(hash(i, j + s) * 628) / 100, Math.round((size[0] + (size[1] - size[0]) * hash(i + 5, j + s)) * 100) / 100]); } }, clump = (x, z) => 0.5 + 0.5 * Math.sin(x * 0.19 + 2) * Math.cos(z * 0.33 + x * 0.07);
    strew('longGrass', 1.05, 0.7, (x, z, r, deep) => toLine(x, z, line) > bed.wide * 0.9 && r < 0.05 + 0.5 * clump(x, z) * deep * deep, [0.5, 1.05]);
    strew('bush', 2.9, 1.6, (x, z, r, deep) => toLine(x, z, line) > bed.wide + 0.7 && r < 0.1 + 0.55 * clump(x + 9, z) * deep, [0.5, 1.35]);
    strew('rocks', 0.95, 2, (x, z, r) => toLine(x, z, line) < bed.wide * 1.05 && r < 0.9, [0.7, 1.3]);
  } return out;
}
