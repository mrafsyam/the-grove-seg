// Sculpting with distance functions: describe a shape as (x, y, z) -> distance to its surface, blend shapes softly
// into each other, then turn the result into a smooth mesh. Used for people, where hard joins look wrong.
import * as THREE from 'three';

export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, ease = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const ball = (cx, cy, cz, r) => (x, y, z) => Math.hypot(x - cx, y - cy, z - cz) - r;
export const egg = (cx, cy, cz, a, b, c) => (x, y, z) => { x -= cx; y -= cy; z -= cz; const k = Math.hypot(x / a, y / b, z / c), g = Math.hypot(x / a / a, y / b / b, z / c / c); return g < 1e-9 ? -Math.min(a, b, c) : k * (k - 1) / g; };
export const limb = ([ax, ay, az], [bx, by, bz], r0, r1 = r0) => { const X = bx - ax, Y = by - ay, Z = bz - az, L = X * X + Y * Y + Z * Z || 1e-9; return (x, y, z) => { x -= ax; y -= ay; z -= az; const t = clamp((x * X + y * Y + z * Z) / L); return Math.hypot(x - X * t, y - Y * t, z - Z * t) - (r0 + (r1 - r0) * t); }; };
export const soft = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
export const blend = (k, ...fs) => (x, y, z) => { let d = fs[0](x, y, z); for (let i = 1; i < fs.length; i++) d = soft(d, fs[i](x, y, z), k); return d; };
export const carve = (a, b, k = 1e-4) => (x, y, z) => -soft(-a(x, y, z), b(x, y, z), k); // a without b
// Upright form through rings of [height, half width, front z, back z], cut flat at both ends.
export const column = rings => { const n = rings.length - 1; return (x, y, z) => {
  const Y = clamp(y, rings[0][0], rings[n][0]); let i = 0; while (i < n - 1 && Y > rings[i + 1][0]) i++;
  const P = rings[Math.max(0, i - 1)], A = rings[i], B = rings[i + 1], Q = rings[Math.min(n, i + 2)], t = (Y - A[0]) / (B[0] - A[0]), at = k => { const m0 = (B[k] - P[k]) / (B[0] - P[0]) * (B[0] - A[0]), m1 = (Q[k] - A[k]) / (Q[0] - A[0]) * (B[0] - A[0]), u = t * t, w = u * t; return (2 * w - 3 * u + 1) * A[k] + (w - 2 * u + t) * m0 + (3 * u - 2 * w) * B[k] + (w - u) * m1; };
  const w = at(1), f = at(2), b = at(3), c = (b - f) / 2, X = Math.abs(x / w), Z = Math.abs((z - (f + b) / 2) / c), d = ((X ** 2.4 + Z ** 2.4) ** (1 / 2.4) - 1) * Math.min(w, c), over = Math.max(rings[0][0] - y, y - rings[n][0]); return over > 0 ? Math.hypot(Math.max(d, 0), over) : Math.max(d, over); }; };
export const slope = (f, x, y, z, e = 6e-4) => { const a = f(x + e, y, z) - f(x - e, y, z), b = f(x, y + e, z) - f(x, y - e, z), c = f(x, y, z + e) - f(x, y, z - e), l = Math.hypot(a, b, c) || 1; return [a / l, b / l, c / l]; };
export const settle = (f, p, lift = 0, times = 3) => { for (let i = 0; i < times; i++) { const d = f(...p) - lift, n = slope(f, ...p); p = p.map((v, k) => v - n[k] * d); } return p; }; // nearest point on (or just above) the surface

// Surface nets: one vertex in every cell the surface passes through. Empty blocks are skipped, so only the skin costs time.
export function sculpt(f, [lo, hi], h) {
  const B = 6, N = [0, 1, 2].map(k => Math.ceil((hi[k] - lo[k]) / h / B) * B), [nx, ny, nz] = N, sx = nx + 1, sy = ny + 1, V = new Float32Array(sx * sy * (nz + 1)).fill(NaN), cell = new Int32Array(sx * sy * (nz + 1)).fill(-1), pos = [], nor = [], idx = [], busy = [], reach = B * h * 0.8661 * 1.45 + h;
  const at = (i, j, k) => i + sx * (j + sy * k), val = (i, j, k) => { const q = at(i, j, k); let v = V[q]; if (v !== v) v = V[q] = f(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h); return v; };
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) if (Math.abs(f(lo[0] + (i + B / 2) * h, lo[1] + (j + B / 2) * h, lo[2] + (k + B / 2) * h)) < reach) busy.push([i, j, k]);
  const c = new Float32Array(8);
  for (const [I, J, K] of busy) for (let k = K; k < K + B; k++) for (let j = J; j < J + B; j++) for (let i = I; i < I + B; i++) {
    let m = 0; for (let q = 0; q < 8; q++) { c[q] = val(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2)); if (c[q] < 0) m |= 1 << q; } if (!m || m === 255) continue;
    let x = 0, y = 0, z = 0, n = 0; for (let q = 0; q < 8; q++) for (const e of [1, 2, 4]) if (!(q & e)) { const a = c[q], b = c[q | e]; if (a < 0 === b < 0) continue; const t = a / (a - b); x += (q & 1) + (e === 1 ? t : 0); y += (q >> 1 & 1) + (e === 2 ? t : 0); z += (q >> 2) + (e === 4 ? t : 0); n++; }
    const p = [lo[0] + (i + x / n) * h, lo[1] + (j + y / n) * h, lo[2] + (k + z / n) * h], g = slope(f, ...p, h * 0.35), d = clamp(f(...p), -h * 0.5, h * 0.5); cell[at(i, j, k)] = pos.length / 3; pos.push(p[0] - g[0] * d, p[1] - g[1] * d, p[2] - g[2] * d); nor.push(...g);
  }
  for (const [I, J, K] of busy) for (let k = K; k < K + B; k++) for (let j = J; j < J + B; j++) for (let i = I; i < I + B; i++) {
    const a = val(i, j, k) < 0, face = (b, p, q, r, s) => { if (a === b < 0 || p < 0 || q < 0 || r < 0 || s < 0) return; a ? idx.push(p, q, r, p, r, s) : idx.push(p, r, q, p, s, r); };
    if (j && k) face(val(i + 1, j, k), cell[at(i, j - 1, k - 1)], cell[at(i, j, k - 1)], cell[at(i, j, k)], cell[at(i, j - 1, k)]);
    if (i && k) face(val(i, j + 1, k), cell[at(i - 1, j, k - 1)], cell[at(i - 1, j, k)], cell[at(i, j, k)], cell[at(i, j, k - 1)]);
    if (i && j) face(val(i, j, k + 1), cell[at(i - 1, j - 1, k)], cell[at(i, j - 1, k)], cell[at(i, j, k)], cell[at(i - 1, j, k)]);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g;
}
