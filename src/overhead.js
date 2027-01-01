// What a shot can meet above the ground: roofs that it can pass over, and the trunks and crowns of trees. No rendering here, so it can be tested in Node.
import { blocks, toLocal } from './geo.js';

const EAVES = 6, ridge = h => h.d > 15 ? 9.3 : 8.3;
// Does house h, whose floor is at `base`, stand between a and b ({ x, y, z })? A line that passes over the roof is free.
export function shuts(h, a, b, base = 0) {
  if (!blocks(h, a, b)) return false; if (a.y === undefined || b.y === undefined) return true; const top = ridge(h);
  for (let i = 0; i <= 16; i++) { const t = i / 16, [u, v] = toLocal(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t, h); if (Math.abs(u) > h.w / 2 || Math.abs(v) > h.d / 2) continue; if (a.y + (b.y - a.y) * t < base + top - (top - EAVES) * Math.abs(v) / (h.d / 2)) return true; } return false;
}
// kind of tree: where the crown begins, where it ends, how far it reaches, how thick the trunk is; for a tree of size 1
const TREES = [[2.2, 6.3, 2.2, 0.2], [1.8, 6.3, 2.6, 0.38], [5.4, 8.2, 2.2, 0.2], [1.35, 6, 1.05, 0.1], [2.4, 6.5, 3, 0.25], [2.3, 5.9, 1.8, 0.14], [5, 9.2, 2.4, 0.13], [6.4, 9.6, 1.6, 0.13]];
export const treesNear = (trees, s, at, far = 52) => trees.filter(t => Math.abs(t[1] - s.x) < far && Math.abs(t[2] - s.z) < far).map(([k, x, z, s]) => { const [foot, top, r, trunk] = TREES[k], y = at(x, z); return { x, z, y, r: r * s, low: y + foot * s, high: y + top * s, trunk: trunk * s }; });
// How far along the line (from; dir, of length 1) the first tree is, or Infinity
export function treeAt(from, dir, trees) {
  let best = Infinity; for (const t of trees) {
    const ox = from.x - t.x, oz = from.z - t.z, along = -(ox * dir.x + oz * dir.z), flat = dir.x * dir.x + dir.z * dir.z, k = flat > 1e-9 ? along / flat : 0; if (Math.hypot(ox + dir.x * k, oz + dir.z * k) > t.r) continue;
    { const h = (t.high - t.low) / 2, oy = (from.y - t.low - h) / h, x = ox / t.r, z = oz / t.r, dx = dir.x / t.r, dy = dir.y / h, dz = dir.z / t.r, a = dx * dx + dy * dy + dz * dz, b = x * dx + oy * dy + z * dz, c = x * x + oy * oy + z * z - 1, q = b * b - a * c; if (q > 0 && c > 0) { const d = (-b - Math.sqrt(q)) / a; if (d > 0.3 && d < best) best = d; } } // not from inside a crown
    if (flat > 1e-9) { const c = ox * ox + oz * oz - t.trunk * t.trunk, q = along * along - flat * c; if (q > 0) { const d = (along - Math.sqrt(q)) / flat, y = from.y + dir.y * d; if (d > 0.3 && d < best && y > t.y && y < t.low + 0.5) best = d; } }
  } return best;
}
