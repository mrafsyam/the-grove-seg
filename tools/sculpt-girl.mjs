// Makes what the girl of the character maker starts with, after Raf's two turnaround sheets: two plaits with bows and clips, and a pinafore dress: src/kid/girl.js.
// Usage: node tools/sculpt-girl.mjs       Metres, facing -z, on the standing child of src/youngrider.js; the hair is in the place of the head as it was sculpted.
import fs from 'node:fs';
import * as THREE from 'three';
import { clamp, ease, settle } from '../src/sculpt.js';
import { shirtBody, shirtShape } from '../src/kidclothes.js';
import { BONES, skull } from '../src/youngrider.js';

const { sin, cos, PI, abs, sqrt, hypot, max, min, atan2 } = Math, mix = (a, b, t) => a + (b - a) * t, lerp = (a, b, t) => a.map((v, k) => v + (b[k] - v) * t), add = (a, b, s = 1) => a.map((v, k) => v + b[k] * s), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = v => { const l = hypot(...v) || 1; return v.map(q => q / l); };
const rgb = h => new THREE.Color(h).toArray(), bell = (v, at, w) => Math.exp(-(((v - at) / w) ** 2)), curve = (pts, n) => new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), false, 'centripetal').getSpacedPoints(n).map(p => p.toArray());
// kind: 0 a colour of its own, 1 the colour of the hair, 2 the colour of the cloth. uv: for the strands of hair, as skin.js draws them
class Part {
  p = []; c = []; u = []; k = []; w = []; i = [];
  get count() { return this.k.length; }
  add(p, c, kind, uv = [0, 0], w = [0, 0, 0]) { this.p.push(...p); this.c.push(...c); this.k.push(kind); this.u.push(...uv); this.w.push(...w); return this.count - 1; }
  // (cols + 1) by (rows + 1) points; round: the last column is the first again. flip: its front is on the other side
  grid(cols, rows, at, { colour = () => [1, 1, 1], kind = 0, uv = () => [0, 0], hold = () => [0, 0, 0], flip = false, round = false } = {}) {
    const from = this.count, n = round ? cols : cols + 1; for (let j = 0; j <= rows; j++) for (let i = 0; i < n; i++) { const p = at(i / cols, j / rows, i, j); this.add(p, colour(i / cols, j / rows, i, j), kind, uv(i / cols, j / rows), hold(p)); }
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const a = from + j * n + i, b = from + j * n + (i + 1) % n, c = a + n, d = b + n; flip ? this.i.push(a, c, b, b, c, d) : this.i.push(a, b, c, b, d, c); }
  }
  ball(c, [a, b, d], colour, { axes = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], n = 10, m = 7, kind = 0, hold } = {}) { this.grid(n, m, (s, t) => { const A = s * 2 * PI, B = t * PI, q = [sin(B) * cos(A) * a, cos(B) * b, sin(B) * sin(A) * d]; return c.map((v, k) => v + axes[0][k] * q[0] + axes[1][k] * q[1] + axes[2][k] * q[2]); }, { colour: () => colour, kind, hold, round: true, flip: dot(cross(axes[0], axes[1]), axes[2]) < 0 }); }
  // A tube along pts. size(t): [half width, half thickness]; up(i): which way its thickness goes
  tube(pts, size, { n = 10, up = () => [0, 1, 0], colour = () => [1, 1, 1], kind = 0, uv, hold, shape = 2 } = {}) {
    const last = pts.length - 1, frames = pts.map((p, i) => { const d = unit(add(pts[min(last, i + 1)], pts[max(0, i - 1)], -1)), U = up(i, p), N = unit(add(U, d, -dot(U, d))); return [unit(cross(d, N)), N]; });
    this.grid(n, last, (s, t, i, j) => { const a = s * 2 * PI, [w, h] = size(j / last), [W, N] = frames[j], c = cos(a), q = sin(a), e = 2 / shape; return pts[j].map((v, k) => v + W[k] * w * Math.sign(c) * abs(c) ** e + N[k] * h * Math.sign(q) * abs(q) ** e); }, { colour, kind, uv, hold, round: true, flip: true });
  }
  done() { // slopes, the same wherever points share a place; then as text
    const P = this.p, n = this.count, key = Array.from({ length: n }, (_, v) => [0, 1, 2].map(k => Math.round(P[v * 3 + k] * 4e4)).join()), sum = new Map(), N = [], I = []; for (let t = 0; t < this.i.length; t += 3) { const [a, b, c] = [0, 1, 2].map(k => this.i[t + k]), A = P.slice(a * 3, a * 3 + 3), x = add(P.slice(b * 3, b * 3 + 3), A, -1), y = add(P.slice(c * 3, c * 3 + 3), A, -1), f = cross(x, y); if (hypot(...f) < 1e-13) continue; I.push(a, b, c); for (const v of [a, b, c]) { const k = key[v] + (this.k[v] === 2 && this.w.flat ? '' : ''), s = sum.get(k) ?? sum.set(k, [0, 0, 0]).get(k); f.forEach((q, j) => { s[j] += q; }); } }
    for (let v = 0; v < n; v++) N.push(...unit(sum.get(key[v]) ?? [0, 1, 0])); const b64 = (T, a) => Buffer.from(T.from(a).buffer).toString('base64'); if (n > 65535) throw Error('too many points'); console.log(n, 'points', I.length / 3, 'triangles');
    return { n, p: b64(Int16Array, P.map(v => Math.round(v * 30000))), nor: b64(Int8Array, N.map(v => Math.round(v * 127))), c: b64(Uint8Array, this.c.map(v => Math.round(sqrt(clamp(v / 1.5)) * 255))), u: b64(Uint16Array, this.u.map(v => Math.round(clamp(v) * 65535))), k: b64(Uint8Array, this.k), w: b64(Uint8Array, this.w.map(v => Math.round(v * 255))), i: b64(Uint16Array, I) };
  }
}
const PINK = rgb('#e3a3b9'), AQUA = rgb('#7fc9cf'), CREAM = rgb('#f1e6d6');

// ---- the hair ----
const hair = new Part(), C = [0, 0.89, 0.0325], out = (d, lift) => { const u = unit(d); let r = 0.16; for (let i = 0; i < 40; i++) r -= (skull(...add(C, u, r)) - lift) * 0.8; return add(C, u, r); };
const G = unit([0.060, -0.076, 0.046]), top = u => { const a = mix(32, 240, u) * PI / 180; return [0, sin(a), -cos(a)]; }; // where a plait begins; the parting, from the forehead over the top to the nape
const slerp = (a, b, t) => { const w = Math.acos(clamp(dot(a, b), -1, 1)), s = sin(w); return a.map((v, k) => (v * sin((1 - t) * w) + b[k] * sin(t * w)) / s); };
const EDGE = [top(0), unit([0.64, 0.30, -0.74]), unit([0.975, 0.01, -0.14]), unit([0.97, -0.10, 0.40]), G]; // the front edge of it: past the temple and over the ear
const strands = Array.from({ length: 65 }, (_, i) => { const u = i / 64, knots = EDGE.map((e, k) => unit(add(slerp(top(u), G, k / 4), add(e, slerp(top(0), G, k / 4), -1), (1 - u) ** 1.7).map((v, j) => j ? v : v + 0.32 * sin(k / 4 * PI) * ease(0.1, 0.6, u) * ease(1.05, 0.75, u)))); return curve(knots, 40).map(unit); });
const way = (u, v) => { const a = clamp(u) * 64, b = clamp(v) * 40, i = min(63, Math.floor(a)), j = min(39, Math.floor(b)); return lerp(lerp(strands[i][j], strands[i][j + 1], b - j), lerp(strands[i + 1][j], strands[i + 1][j + 1], b - j), a - i); };
const CLUMPS = 8, groove = u => abs(sin(u * CLUMPS * PI + 0.5 * sin(u * 9))) ** 0.55;
const capLift = (u, v) => { const d = unit(way(u, v)), side = ease(0.1, 0.75, abs(d[0])); return (mix(0.0125, 0.0165, side) + 0.003 * ease(0.2, 0.9, d[2])) * ease(-0.06, 0.16, v) * mix(1, 0.72, ease(0.75, 1, v)) * mix(0.55, 1, ease(0, 0.06, u)) * mix(0.75, 1, ease(1, 0.94, u)) - 0.0022 * (1 - groove(u)) * ease(0.03, 0.3, v); };
for (const s of [1, -1]) { const turn = p => [p[0] * s, p[1], p[2]], where = q => q; // both halves are alike
  hair.grid(110, 44, (u, v) => turn(out(way(where(u), v), capLift(u, v))), { kind: 1, flip: s < 0, colour: (u, v) => { const k = mix(0.72, 1, groove(u)) * mix(1, 0.82, ease(0.8, 1, v)) * mix(0.8, 1, ease(0, 0.05, v)); return [k, k, k]; }, uv: (u, v) => [(1 + u * 30 + (s < 0 ? 31 : 0)) / 64, 0.3 + 0.7 * ease(0, 0.1, v)] });
  hair.grid(40, 3, (v, t) => turn(out(way(0, v), mix(capLift(0, v), -0.002, t))), { kind: 1, flip: s > 0, colour: () => [0.6, 0.6, 0.6], uv: () => [0.3, 1] }); hair.grid(20, 3, (v, t) => turn(out(way(1, v), mix(capLift(1, v), -0.002, t))), { kind: 1, flip: s < 0, colour: () => [0.5, 0.5, 0.5], uv: () => [0.3, 1] }); } // its edges go in to the skin
// A lock that lies on the head and ends in a point. pts: as seen from the front [x, y]; z is found, or given
let lockNo = 0; const ahead = ([x, y, z]) => z ?? 0.0325 - 0.1 * sqrt(max(0.03, 1 - (x / 0.08) ** 2 - ((y - 0.89) / 0.1) ** 2));
function lock(pts, wide, lift, { thick = 0.0042, shade = 1, tip = 0.0045, blunt = 0 } = {}) { const no = ++lockNo, L = curve(pts.map(p => [p[0], p[1], ahead(p)]), 22).map((p, i) => out(add(p, C, -1), mix(lift, tip, ease(0.25, 1, i / 22)))), U = L.map(p => unit(add(p, C, -1)));
  hair.tube(L, t => { const w = wide * ease(-0.35, 0.3, t) * (1 - ease(0.45, 1.02, t) * (1 - blunt)) ** 0.85 + 0.0003; return [w, thick * mix(0.5, 1, ease(0, 0.3, t)) * (1 - 0.85 * ease(0.5, 1, t))]; }, { n: 12, up: i => U[i], kind: 1, colour: (a, t) => { const k = shade * (0.82 + 0.18 * max(0, sin(a * 2 * PI))) * mix(0.85, 1, ease(0, 0.3, t)); return [k, k, k]; }, uv: (a, t) => [(2 + (no * 3) % 55 + 2.2 * abs(a * 2 - 1)) / 64, 0.3 + 0.7 * t] }); }
// The fringe, swept to both sides of a parting that is a little to her left; x above 0 is her right
for (const [pts, wide, lift, shade] of [
  [[[0.010, 0.957], [0.052, 0.930], [0.0640, 0.9000], [0.0665, 0.868]], 0.0125, 0.0125, 0.9], [[[0.006, 0.958], [0.041, 0.934], [0.0545, 0.9050], [0.0560, 0.8770]], 0.0125, 0.0120, 1], [[[0.002, 0.958], [0.029, 0.938], [0.0410, 0.9080], [0.0395, 0.8785]], 0.0120, 0.0125, 0.94], [[[-0.001, 0.958], [0.017, 0.940], [0.0255, 0.9100], [0.0230, 0.8790]], 0.0115, 0.0130, 1.02], [[[-0.003, 0.957], [0.007, 0.938], [0.0115, 0.9100], [0.0065, 0.8810]], 0.0095, 0.0135, 0.95],
  [[[-0.010, 0.957], [-0.052, 0.931], [-0.0640, 0.9000], [-0.0665, 0.868]], 0.0125, 0.0125, 0.92], [[[-0.008, 0.958], [-0.040, 0.936], [-0.0530, 0.9080], [-0.0580, 0.8780]], 0.0120, 0.0120, 1], [[[-0.006, 0.958], [-0.028, 0.938], [-0.0395, 0.9120], [-0.0455, 0.8810]], 0.0110, 0.0125, 0.95], [[[-0.004, 0.957], [-0.017, 0.939], [-0.0270, 0.9150], [-0.0320, 0.8870]], 0.0095, 0.0130, 1.02],
]) lock(pts, wide, lift, { shade });
for (const s of [1, -1]) { lock([[s * 0.050, 0.925, -0.030], [s * 0.066, 0.893, -0.016], [s * 0.069, 0.855, -0.006], [s * 0.066, 0.822, -0.004]], 0.0088, 0.0105, { shade: 0.95 }); lock([[s * 0.055, 0.915, -0.016], [s * 0.069, 0.885, -0.002], [s * 0.071, 0.862, 0.006], [s * 0.070, 0.838, 0.006]], 0.0075, 0.0100, { shade: 0.88 });  lock([[s * 0.050, 0.938, -0.020], [s * 0.069, 0.908, -0.002], [s * 0.0735, 0.878, 0.012], [s * 0.073, 0.856, 0.018]], 0.0135, 0.0128, { shade: 0.85 }); } // in front of the ears

// The plaits: three strands that go over and under each other, from behind the ears over the shoulders. Their way is written in the place of the body: the head is worn 1.18 times as big
const SIZE = 1.18, toHead = p => [p[0] / SIZE, (p[1] - 0.745) / SIZE + 0.763, (p[2] - 0.04) / SIZE + 0.04], body = ([x, y, z]) => shirtBody(x, y, z);
for (const s of [1, -1]) {
  const line = curve([[0.061, 0.826, 0.084], [0.072, 0.800, 0.078], [0.080, 0.774, 0.052], [0.084, 0.750, 0.008], [0.079, 0.720, -0.034], [0.074, 0.690, -0.060], [0.070, 0.655, -0.070], [0.067, 0.628, -0.074]], 90).map(p => { for (let i = 0; i < 6; i++) { const d = body(p) - 0.0155; if (d < 0) p = settle((x, y, z) => shirtBody(x, y, z), p, 0.0155, 1); } return p; }), L = curve(line, 90).map(toHead), from = L.map((p, i) => unit(add(L[min(90, i + 1)], L[max(0, i - 1)], -1))), axes = i => { const d = from[i], n = unit(add([0.25, 0.1, -1], d, -dot([0.25, 0.1, -1], d))); return [unit(cross(d, n)), n]; }; const END = 62;
  for (let k = 0; k < 3; k++) { const pts = []; for (let i = 0; i <= END; i++) { const a = i / END * PI * 2 * 3.6 + k * 2 * PI / 3, [X, N] = axes(i), r = mix(0.0066, 0.0050, i / END) * ease(-0.12, 0.06, i / END) * mix(1, 0.45, ease(0.93, 1, i / END)); pts.push(add(add(L[i], X, sin(a) * r * 1.05), N, sin(2 * a) * r * 0.55)); }
    hair.tube(pts.map(p => [p[0] * s, p[1], p[2]]), t => { const r = mix(0.0070, 0.0054, t) * mix(1, 0.6, ease(0.93, 1, t)); return [r, r * 0.86]; }, { n: 9, up: i => { const [, N] = axes(i); return [N[0] * s, N[1], N[2]]; }, kind: 1, colour: (a, t) => { const q = 0.78 + 0.22 * sin(a * 2 * PI); return [q, q, q]; }, uv: (a, t) => [(3 + k * 9 + (s < 0 ? 28 : 0) + 2.4 * abs(a * 2 - 1) + t) / 64, 1] }); }
  for (let k = 0; k < 5; k++) { const a = k / 5 * 2 * PI, pts = []; for (let i = END - 1; i <= 90 - (k % 3) * 3; i++) { const t = (i - END) / (90 - END), [X, N] = axes(i), r = 0.0046 * sin(clamp(0.2 + t * 0.9) * PI) ** 0.8; pts.push(add(add(L[i], X, cos(a) * r * 1.15), N, sin(a) * r * 0.8)); } hair.tube(pts.map(p => [p[0] * s, p[1], p[2]]), t => { const r = 0.0054 * mix(0.55, 1, ease(0, 0.3, t)) * (1 - ease(0.45, 1.03, t)) ** 0.8 + 0.0003; return [r, r]; }, { n: 8, up: i => [0, 0, -1], kind: 1, colour: q => { const v = 0.84 + 0.16 * sin(q * 2 * PI); return [v, v, v]; }, uv: (q, t) => [(5 + k * 10 + 2 * abs(q * 2 - 1)) / 64, 1] }); }
  // the bow
  const at = L[END], [X0, N0] = axes(END), flat = unit([1, 0.05, 0.25]), N = unit(add(N0, flat, -dot(N0, flat))), up = cross(N, flat), m = v => [v[0] * s, v[1], v[2]], c = add(at, N, 0.0078);
  for (const e of [-1, 1]) { const pts = Array.from({ length: 9 }, (_, i) => add(add(c, flat, e * (0.001 + 0.0135 * i / 8)), N, 0.002 * sin(i / 8 * PI))).map(m); hair.tube(pts, t => [0.0022 + 0.0052 * ease(0, 0.75, t) * mix(1, 0.72, ease(0.85, 1, t)), 0.0016 + 0.0022 * sin(clamp(t * 1.05) * PI)], { n: 12, up: () => m(N), colour: (a, t) => PINK.map(v => v * mix(0.72, 1.02, ease(0, 0.45, t))) }); hair.ball(pts[8], [0.0013, 0.0052, 0.0017], PINK, { axes: [m(flat), m(up), m(N)] });
    const tail = Array.from({ length: 6 }, (_, i) => m(add(add(add(c, flat, e * (0.001 + 0.0062 * i / 5)), up, (up[1] > 0 ? -1 : 1) * 0.0125 * i / 5), N, -0.001))); hair.tube(tail, t => [0.0014 + 0.0016 * t, 0.0009], { n: 8, up: () => m(N), colour: () => PINK.map(v => v * 0.9) }); }
  hair.ball(m(add(c, N, 0.0018)), [0.0031, 0.0036, 0.0028], PINK.map(v => v * 0.95), { axes: [m(flat), m(up), m(N)] });
  hair.tube(Array.from({ length: 17 }, (_, i) => { const a = i / 16 * 2 * PI; return m(add(add(at, X0, cos(a) * 0.0068), N0, sin(a) * 0.0064)); }), () => [0.0016, 0.0012], { n: 6, up: i => m(from[END]), colour: () => PINK.map(v => v * 0.85) });
}
// The clips: a loop of pink with a little flower at its front end
const onHair = (y, z) => { const d = [0.0, y - C[1], z - C[2]]; let x = 0.1; for (let i = 0; i < 20; i++) { const p = [x, y, z], q = out(add(p, C, -1), 0.0158); x *= hypot(...add(q, C, -1)) / hypot(...add(p, C, -1)) * 0.5 + 0.5; } return out([x, d[1], d[2]], 0.0172); };
for (const s of [1, -1]) {
  const A = [0.903, -0.006], B = [0.932, 0.030], d = [B[0] - A[0], B[1] - A[1]], l = hypot(...d), e = d.map(v => v / l), n = [-e[1], e[0]], pts = Array.from({ length: 41 }, (_, i) => { const a = i / 40 * 2 * PI, t = 0.5 - 0.5 * cos(a), w = sin(a) * 0.0052 * (0.55 + 0.45 * t); const p = onHair(A[0] + d[0] * t + n[0] * w, A[1] + d[1] * t + n[1] * w); return [p[0] * s, p[1], p[2]]; });
  hair.tube(pts, () => [0.0015, 0.0012], { n: 7, up: i => unit(add(pts[i], C, -1)), colour: () => PINK }); const f = onHair(A[0] - 0.001, A[1] - 0.001), N = unit(add(f, C, -1)), X = unit(cross([0, 1, 0], N)), Y = cross(N, X), m = v => [v[0] * s, v[1], v[2]], o = { axes: [m(X), m(Y), m(N)], n: 9, m: 6 };
  for (let k = 0; k < 5; k++) { const a = k / 5 * 2 * PI + 0.3; hair.ball(m(add(add(add(f, X, cos(a) * 0.0040), Y, sin(a) * 0.0040), N, 0.0010)), [0.0030, 0.0030, 0.0018], AQUA, o); } hair.ball(m(add(f, N, 0.0022)), [0.0021, 0.0021, 0.0015], CREAM, o);
}

// ---- the dress ----
const dress = new Part(), CZ = 0.029, STAND = { shoulder: [0.08, 0.704, 0.045], cuff: [0.1319, 0.627, 0.0471] }, shirt = shirtShape(STAND.shoulder, STAND.cuff, true).shape;
const WAIST = 0.548, HEMLINE = 0.284, FRILL = 0.326, hold = ([x, y]) => { const t = 0.62 * ease(0.47, 0.30, y), k = ease(-0.07, 0.07, x); return [t * (1 - k), t * k, 0]; }; // how much of a point goes with her left and right thigh
const round = (a, y, lift) => { const X = sin(a), Z = -cos(a); let r = 0.2; for (let i = 0; i < 40; i++) r -= (shirtBody(X * r, y, CZ + Z * r) - lift) * 0.8; return r; }, spot = (a, y, r) => [sin(a) * r, y, CZ - cos(a) * r];
const edge = a => { const A = abs(a > PI ? a - 2 * PI : a), front = 0.665, side = 0.598, back = 0.645; return A < PI / 2 ? mix(front, side, ease(0.62, 1.12, A)) : mix(side, back, ease(2.0, 2.5, A)); }, grey = v => [v, v, v];
const bib = (a, t) => mix(WAIST - 0.004, edge(a), t);
dress.grid(96, 18, (s, t) => { const a = s * 2 * PI, y = bib(a, t); return spot(a, y, round(a, y, 0.0062 + 0.0012 * ease(0.03, 0, t))); }, { kind: 2, round: true, flip: true, colour: (s, t, i, j) => grey(j === 15 ? 0.74 : j === 0 ? 0.7 : 1), hold });
dress.grid(96, 3, (s, t) => { const a = s * 2 * PI, y = edge(a) + 0.0012 * sin(t * PI) - 0.014 * ease(0.5, 1, t); return spot(a, y, round(a, y, mix(0.0062, 0.0015, t))); }, { kind: 2, round: true, flip: true, colour: () => grey(0.8), hold });
dress.grid(96, 5, (s, t) => { const a = s * 2 * PI, y = mix(0.5385, 0.5565, t); return spot(a, y, round(a, y, 0.0062 + 0.0030 * sin(t * PI) ** 0.6)); }, { kind: 2, round: true, flip: true, colour: (s, t, i, j) => grey(j === 1 || j === 4 ? 0.78 : 0.97), hold }); // the band round the waist
// the skirt, gathered under the band, with a frill at its hem
const waist = Array.from({ length: 193 }, (_, i) => round(i / 192 * 2 * PI, WAIST, 0.0066)), W = a => { const q = (a / 2 / PI % 1 + 1) % 1 * 192, i = Math.floor(q); return mix(waist[i], waist[i + 1], q - i); }, folds = (a, t) => sin(a * 21 + 0.7 * sin(a * 3)) * mix(0.0016, 0.0052, t) + sin(a * 9 + 1) * 0.0035 * t, ripple = a => sin(a * 34 + 1.2 * sin(a * 5));
const skirt = (a, y) => { const t = clamp((WAIST - y) / (WAIST - HEMLINE)); return W(a) + 0.044 * t ** 0.85 + folds(a, t) + 0.004 * ease(0, 0.03, t) - 0.004; };
dress.grid(192, 16, (s, t) => { const a = s * 2 * PI, y = mix(WAIST - 0.006, FRILL - 0.002, t); return spot(a, y, skirt(a, y)); }, { kind: 2, round: true, colour: (s, t) => { const a = s * 2 * PI; return grey(0.9 + 0.1 * sin(a * 21 + 0.7 * sin(a * 3)) * mix(1, 0.6, t) - 0.12 * ease(0.1, 0, t)); }, hold });
const frill = (a, t) => { const y = mix(FRILL + 0.003, HEMLINE + 0.0025 * ripple(a + 0.02), t); return spot(a, y, skirt(a, y) + 0.0042 * ease(0, 0.2, t) + 0.006 * t + ripple(a) * mix(0.0012, 0.0052, t)); };
dress.grid(240, 7, (s, t) => frill(s * 2 * PI, t), { kind: 2, round: true, colour: (s, t, i, j) => grey(0.93 + 0.1 * ripple(s * 2 * PI) * t - 0.2 * ease(0.12, 0, t) - (j === 6 ? 0.1 : 0)), hold });
dress.grid(96, 9, (s, t) => { const a = s * 2 * PI, y = mix(HEMLINE + 0.001, WAIST - 0.09, t), p = t < 0.12 ? frill(a, 1 - t * 2) : spot(a, y, skirt(a, y)); return [p[0] * 0.972, p[1], CZ + (p[2] - CZ) * 0.972]; }, { kind: 2, round: true, colour: () => grey(0.45), hold }); // its inside
// the straps over the shoulders, and their frills
const over = (x, a, lift) => { const Y = 0.655, Z = 0.034, d = [0, sin(a), -cos(a)]; let r = 0.2; for (let i = 0; i < 40; i++) r -= (shirt(x, Y + d[1] * r, Z + d[2] * r) - lift) * 0.8; return [x, Y + d[1] * r, Z + d[2] * r]; }, A0 = 0.04, A1 = PI + 0.10, strapX = t => mix(0.050, 0.046, t) + 0.010 * sin(t * PI);
for (const s of [1, -1]) { const m = p => [p[0] * s, p[1], p[2]];
  dress.grid(6, 40, (q, t) => { const a = mix(A0, A1, t), lift = 0.0044 + 0.0014 * sin(clamp(q) * PI) + 0.0045 * (ease(0.1, 0, t) + ease(0.92, 1, t)); return m(over(strapX(t) + (q - 0.5) * 0.021, a, q === 0 || q === 1 ? lift - 0.003 : lift)); }, { kind: 2, flip: s > 0, colour: (q, t, i) => grey(i === 1 || i === 5 ? 0.78 : 1) });
  const wave = t => sin(t * PI * 19 + 0.8 * sin(t * 20)); const ruff = (q, t, low = 0) => { const a = mix(0.16, PI - 0.02, t), much = sin(clamp(0.04 + t * 0.92) * PI) ** 0.55, x = strapX(t) + 0.0085, e = over(x, a, 0.0052), dir = unit([0.86, 0.42 * sin(a) + 0.1, -0.35 * cos(a)]), side = unit([-0.4, sin(a), -cos(a)]), L = 0.034 * much; let p = add(add(e, dir, L * q), side, wave(t) * 0.0048 * q * much + 0.006 * sin(q * PI) * much - low); const d = shirt(...p); if (d < 0.004) p = add(p, side, 0.004 - d); return m(p); };
  dress.grid(5, 76, (q, t) => ruff(q, t), { kind: 2, flip: s > 0, colour: (q, t, i) => grey(0.9 + 0.12 * wave(t) * q - 0.22 * (i === 0) - 0.12 * (i === 4)) }); dress.grid(5, 76, (q, t) => ruff(q, t, 0.0012), { kind: 2, flip: s < 0, colour: () => grey(0.62) });
  for (const back of [0, 1]) dress.ball(m(over(strapX(back), back ? A1 - 0.06 : A0 + 0.05, 0.0105)), [0.0046, 0.0046, 0.0020], CREAM, { n: 12 }); // buttons
  // a pocket with a bow
  const P = a => 0.62 * s + a, pocket = (q, t, lift) => { const a = P((q - 0.5) * 0.40), wide = 1 - 0.12 * ease(0.45, 0, t) * (2 * q - 1) ** 2, y = mix(0.404, 0.458, t) + 0.006 * (2 * q - 1) ** 2 * ease(0.5, 0, t); return spot(P((q - 0.5) * 0.40 * wide), y, skirt(a, y) * 0 + mix(skirt(P(0), y), skirt(a, y), 0.25) + lift); };
  dress.grid(12, 10, (q, t, i, j) => pocket(q, t, i % 12 && j % 10 ? 0.0062 : -0.003), { kind: 2, colour: (q, t, i, j) => grey(i === 1 || i === 11 || j === 1 || j === 8 ? 0.72 : j === 9 ? 1.06 : 1.02), hold }); const c = pocket(0.5, 0.80, 0.0078), N = unit([c[0], 0, c[2] - CZ]), X = unit(cross([0, 1, 0], N)), axes = [X, [0, 1, 0], N]; for (const e of [-1, 1]) dress.ball(add(c, X, e * 0.0062), [0.0058, 0.0036, 0.0017], e < 0 ? CREAM : CREAM.map(v => v * 0.97), { axes, hold }); dress.ball(add(c, N, 0.001), [0.0021, 0.0025, 0.0018], PINK, { axes, hold });
}
// what is embroidered on the bib: a flower with two leaves, and a row of stitches under it
const sewn = (x, y, size, colour, lift = 0.0066) => { const a = Math.asin(x / 0.085), p = spot(a, y, round(a, y, lift)), N = unit([p[0] * 0.6, 0, p[2] - CZ]), X = unit(cross([0, 1, 0], N)); dress.ball(p, [...size, 0.0012], colour, { axes: [X, [0, 1, 0], N], n: 9, m: 6, hold }); };
for (let k = 0; k < 5; k++) { const a = k / 5 * 2 * PI + PI / 2; sewn(cos(a) * 0.0062, 0.632 + sin(a) * 0.0062, [0.0044, 0.0044], PINK); } sewn(0, 0.632, [0.0030, 0.0030], rgb('#f0d27a'), 0.0074); for (const s of [1, -1]) { sewn(s * 0.0165, 0.627, [0.0060, 0.0026], rgb('#a9dcd0')); sewn(s * 0.027, 0.634, [0.0028, 0.0028], CREAM); } for (let k = -3; k <= 3; k++) sewn(k * 0.0075, 0.611 - 0.0016 * cos(k * 0.5), [0.0024, 0.0009], CREAM);

fs.writeFileSync(new URL('../src/kid/girl.js', import.meta.url), '// Made by tools/sculpt-girl.mjs: the plaits and the pinafore dress of the girl\nexport default ' + JSON.stringify({ hair: hair.done(), dress: dress.done() }) + ';\n'); console.log(BONES.indexOf('thighL'), fs.statSync(new URL('../src/kid/girl.js', import.meta.url)).size);
