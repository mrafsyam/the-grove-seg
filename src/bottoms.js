// What a character that a player made wears below the waist: ten kinds of bottoms for men and ten for women, and the shoes (look.js says which). The cloth is the trousers of the
// model, cut off at the hem and drawn in or out round each leg; legs, skirts, pockets, stripes and cords are made here, and the shoes come from src/man/shoes.js.
// No rendering here, so it can be tested in Node.
import * as THREE from 'three';
import { middle, skinAt } from './leg.js';
import { clamp, ease } from './sculpt.js';

const { hypot, atan2, sin, cos, PI, max, min, abs, floor } = Math, mix = (a, b, t) => a + (b - a) * t, bell = (v, at, wide) => Math.exp(-(((v - at) / wide) ** 2)), SHADED = 0.67;
const FRONT = -PI / 2, crease = w => 0.0045 * bell(w, FRONT, 0.13) - 0.002 * bell(w, FRONT, 0.5), folds = (w, y, n, much) => much * (sin(w * n + 3 * y) + 0.5 * sin(w * (n + 3) - 5 * y + 1));
// hem: how high it ends; r(y, turn, cloth, skin): how far it is from the middle of the leg, when the cloth of the model and the skin are that far; fine: how long its triangles may be;
// still: nothing that hangs loose at the ankles; apart: how far the legs of wide ones stay from each other; and what is sewn on. her: the same for women, where it is cut differently
export const CUTS = {
  jeans: { hem: 0.055, r: (y, w, c) => mix(c, 0.078, 0.35 * ease(0.6, 0.4, y)), her: { hem: 0.07, r: (y, w, c, l) => mix(c, l + 0.013, 0.72) } },
  trousers: { hem: 0.05, r: (y, w, c) => mix(c, 0.079, 0.6 * ease(0.66, 0.45, y)) + crease(w) * ease(0.72, 0.6, y), her: { hem: 0.065, r: (y, w, c, l) => mix(c, l + 0.016, 0.62) + crease(w) * ease(0.72, 0.6, y) } },
  track: { hem: 0.055, stripe: 0.055, r: (y, w, c) => mix(c, 0.08, 0.4 * ease(0.6, 0.4, y)) + 0.002, her: { hem: 0.06, r: (y, w, c, l) => mix(c, l + 0.02, 0.45) } },
  shorts: { hem: 0.535, still: 1, r: (y, w, c, l) => mix(c, l + 0.02, 0.35) + 0.007 * ease(0.66, 0.53, y), her: { hem: 0.575, r: (y, w, c, l) => mix(c, l + 0.014, 0.6) + 0.006 * ease(0.68, 0.57, y) } },
  cargo: { hem: 0.06, r: (y, w, c) => c + 0.004, pockets: [[0.5, 0.655, 0.6], [0.275, 0.385, 0.48]] },
  joggers: { hem: 0.115, fine: 0.028, still: 1, cuff: 0.155, cord: 1, r: (y, w, c, l) => y < 0.157 ? l + 0.0075 : mix(l + 0.0095, mix(c, l + 0.022, 0.62) + 0.006 * bell(y, 0.24, 0.07) + folds(w, y, 5, 0.0022) * ease(0.42, 0.2, y), ease(0.157, 0.215, y)), her: { r: (y, w, c, l) => y < 0.157 ? l + 0.006 : mix(l + 0.008, mix(c, l + 0.02, 0.7) + 0.009 * bell(y, 0.24, 0.07) + folds(w, y, 5, 0.002) * ease(0.42, 0.2, y), ease(0.157, 0.215, y)) } },
  cargoshorts: { hem: 0.475, still: 1, r: (y, w, c) => c + 0.004 + 0.006 * ease(0.6, 0.48, y), pockets: [[0.515, 0.665, 0.6]] },
  cropped: { hem: 0.215, still: 1, r: (y, w, c, l) => mix(c, l + 0.012, 0.25 + 0.45 * ease(0.7, 0.35, y)) },
  linen: { hem: 0.045, light: 1.45, r: (y, w, c) => mix(c, 0.087, 0.75 * ease(0.72, 0.5, y)) + 0.003 + folds(w, y, 6, 0.0018) * ease(0.72, 0.5, y) },
  board: { hem: 0.53, still: 1, cord: 1, trim: 1, stripe: 0.085, r: (y, w, c, l) => mix(c, l + 0.022, 0.25) + 0.009 * ease(0.68, 0.53, y) },
  yoga: { hem: 0.118, still: 1, fine: 0.03, r: (y, w, c, l) => l + 0.0028 },
  culottes: { hem: 0.35, still: 1, apart: 0.012, r: (y, w, c) => c + 0.06 * ease(0.8, 0.33, y) + folds(w, y, 5, 0.005) * ease(0.75, 0.4, y) },
  palazzo: { hem: 0.035, apart: 0.008, r: (y, w, c) => c + 0.005 + 0.05 * clamp((0.76 - y) / 0.7) + folds(w, y, 5, 0.0055) * ease(0.76, 0.3, y) },
  midi: { hem: 0.315, still: 1, skirt: 1 },
  leggings: { hem: 0.2, still: 1, fine: 0.03, r: (y, w, c, l) => l + 0.0035 + 0.002 * bell(y, 0.215, 0.01) },
  bike: { hem: 0.505, still: 1, fine: 0.035, r: (y, w, c, l) => l + 0.003 },
};
const cutOf = (legs, her) => { const c = CUTS[legs]; return her && c.her ? { ...c, ...c.her } : c; };
export const still = legs => !!CUTS[legs].still;
// low: shoes that show the foot; shaft: how high a boot goes; socks: whether men wear white socks in them
const SHOES = { sneakers: { socks: 1 }, running: { socks: 1 }, loafers: { low: 'instep' }, boots: { shaft: 0.19 }, sandals: { low: 'foot' }, slipons: { low: 'instep' }, ankle: { shaft: 0.165 }, strappy: { low: 'foot' }, flats: { low: 'lowfoot' }, velcro: { striped: 1 } };

// ---- pieces of cloth: points p, colours c, which bones they follow j and w, places in the picture u, triangles i ----
const empty = () => ({ p: [], c: [], j: [], w: [], u: [], i: [] }), count = m => m.p.length / 3;
let BONE; const top4 = o => { const l = Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, 4), s = l.reduce((a, b) => a + b[1], 0) || 1; while (l.length < 4) l.push([0, 0]); return [l.map(e => +e[0]), l.map(e => e[1] / s)]; };
function follow(x, y, { foot = 0, sheet = 0 } = {}) { // the bones that something at this place on a leg goes with. sheet: one cloth round both legs
  const wide = sheet ? 0.09 : 0.02, l = ease(wide, -wide, x), low = ease(0.88, 0.72, y), kn = ease(0.54, 0.41, y) * (sheet ? 0.92 : 1), f = foot ? ease(0.15, 0.1, y) : 0, o = { [BONE.hips]: 1 - low }; for (const [s, k] of [['L', l], ['R', 1 - l]]) { o[BONE['thigh' + s]] = k * low * (1 - kn); o[BONE['shin' + s]] = k * low * kn * (1 - f); o[BONE['foot' + s]] = k * low * kn * f; } return o;
}
function point(m, p, c, o, u = [0, 0]) { const [j, w] = top4(o); m.p.push(...p); m.c.push(...c); m.j.push(...j); m.w.push(...w); m.u.push(...u); return count(m) - 1; }
function between(m, a, b, t) { // a new point on the line from a to b
  const o = {}, get = (k, n, v) => m[k].slice(v * n, v * n + n); for (const [v, f] of [[a, 1 - t], [b, t]]) for (let k = 0; k < 4; k++) { const w = m.w[v * 4 + k]; if (w) o[m.j[v * 4 + k]] = (o[m.j[v * 4 + k]] ?? 0) + w * f; } const q = (k, n) => { const A = get(k, n, a), B = get(k, n, b); return A.map((e, i) => mix(e, B[i], t)); }; return point(m, q('p', 3), q('c', 3), o, q('u', 2));
}
// Cuts every triangle that crosses this height in two, so that the cloth has a clean line there
function slice(m, y) {
  const I = [], made = new Map(), Y = v => m.p[v * 3 + 1] - y, cut = (a, b) => { const k = a < b ? a * 1e6 + b : b * 1e6 + a; if (!made.has(k)) { const v = between(m, a, b, Y(a) / (Y(a) - Y(b))); m.p[v * 3 + 1] = y; made.set(k, v); } return made.get(k); };
  for (let v = 0; v < count(m); v++) if (abs(Y(v)) < 2e-4) m.p[v * 3 + 1] = y;
  for (let t = 0; t < m.i.length; t += 3) { let [a, b, c] = [m.i[t], m.i[t + 1], m.i[t + 2]]; const s = [a, b, c].map(v => Math.sign(Y(v))); if (!(s.includes(1) && s.includes(-1))) { I.push(a, b, c); continue; }
    if (s.includes(0)) { while (Y(a) !== 0) [a, b, c] = [b, c, a]; const d = cut(b, c); I.push(a, b, d, a, d, c); continue; }
    while (Math.sign(Y(a)) === Math.sign(Y(b)) || Math.sign(Y(a)) === Math.sign(Y(c))) [a, b, c] = [b, c, a]; const d = cut(a, b), e = cut(a, c); I.push(a, d, e, d, b, c, d, c, e); }
  m.i = I;
}
function refine(m, long) { // no edge longer than this
  for (let n = 0; n < 4; n++) { const made = new Map(), I = [], far = (a, b) => hypot(m.p[a * 3] - m.p[b * 3], m.p[a * 3 + 1] - m.p[b * 3 + 1], m.p[a * 3 + 2] - m.p[b * 3 + 2]) > long && min(m.p[a * 3 + 1], m.p[b * 3 + 1]) < 0.74, half = (a, b) => { const k = a < b ? a * 1e6 + b : b * 1e6 + a; if (!made.has(k)) made.set(k, between(m, a, b, 0.5)); return made.get(k); };
    for (let t = 0; t < m.i.length; t += 3) { let [a, b, c] = [m.i[t], m.i[t + 1], m.i[t + 2]]; let e = [far(a, b), far(b, c), far(c, a)]; const k = e.filter(Boolean).length; if (!k) { I.push(a, b, c); continue; } if (k === 3) { const d = half(a, b), f = half(b, c), g = half(c, a); I.push(a, d, g, d, b, f, g, f, c, d, f, g); continue; }
      while (k === 1 ? !e[0] : e[2]) { [a, b, c] = [b, c, a]; e = [e[1], e[2], e[0]]; } const d = half(a, b); if (k === 1) I.push(a, d, c, d, b, c); else { const f = half(b, c); I.push(a, d, f, d, b, f, a, f, c); } }
    m.i = I; if (!made.size) break; }
}
const keep = (m, ok) => { const I = []; for (let t = 0; t < m.i.length; t += 3) if (ok(m.i[t], m.i[t + 1], m.i[t + 2])) I.push(m.i[t], m.i[t + 1], m.i[t + 2]); m.i = I; };
// Seen from below, a hem is cloth with an inside: turns the edge at this height inwards and up
function line(m, y, deep, centre) {
  const edge = new Map(); for (let t = 0; t < m.i.length; t += 3) for (let k = 0; k < 3; k++) { const a = m.i[t + k], b = m.i[t + (k + 1) % 3]; if (m.p[a * 3 + 1] === y && m.p[b * 3 + 1] === y) { const back = b * 1e6 + a; if (edge.has(back)) edge.delete(back); else edge.set(a * 1e6 + b, [a, b]); } }
  const to = [new Map(), new Map(), new Map()], ring = (v, n) => { if (!to[n].has(v)) { const [x, , z] = m.p.slice(v * 3, v * 3 + 3), up = [0, 0.001, deep][n], [cx, cz] = centre(x, y), r = hypot(x - cx, z - cz) || 1, k = 1 - [0.0005, 0.004, 0.009 + 0.4 * deep][n] / r, o = {}; for (let q = 0; q < 4; q++) if (m.w[v * 4 + q]) o[m.j[v * 4 + q]] = m.w[v * 4 + q]; to[n].set(v, point(m, [cx + (x - cx) * k, y + up, cz + (z - cz) * k], n ? [0.3, 0.3, 0.3] : m.c.slice(v * 3, v * 3 + 3).map(c => c * 0.7), o)); } return to[n].get(v); };
  for (const [a, b] of edge.values()) for (const n of [0, 1]) { const A = ring(a, n), B = ring(b, n), C = ring(b, n + 1), D = ring(a, n + 1); m.i.push(B, A, C, A, D, C); }
}
// Adds a grid of points; at(i, j): where they are; out: whether its front is on the other side
function grid(m, n, rows, at, colour, hold, flip = false) { const from = count(m); for (let j = 0; j <= rows; j++) for (let i = 0; i <= n; i++) { const p = at(i, j); point(m, p, colour(i, j), hold(p)); } for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) { const a = from + j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1; if (flip) m.i.push(a, c, b, b, c, d); else m.i.push(a, b, c, b, d, c); } }
const grey = v => [v, v, v], WHITE = [0.79, 0.77, 0.72];

// What is ready to be put on: id is what the shaders know it as (skin.js), dye which of the chosen colours it has, or none
function finish(m, id, dye) {
  const seen = new Map(), P = [], C = [], J = [], W = [], U = [], I = m.i.map(v => { if (!seen.has(v)) { seen.set(v, seen.size); P.push(...m.p.slice(v * 3, v * 3 + 3)); C.push(...m.c.slice(v * 3, v * 3 + 3)); J.push(...m.j.slice(v * 4, v * 4 + 4)); const w = m.w.slice(v * 4, v * 4 + 4).map(q => Math.round(q * 255)); w[0] += 255 - w[0] - w[1] - w[2] - w[3]; W.push(...w); U.push(...m.u.slice(v * 2, v * 2 + 2)); } return seen.get(v); });
  const g = new THREE.BufferGeometry(), n = P.length / 3, sum = new Map(), key = v => `${Math.round(P[v * 3] * 2e4)},${Math.round(P[v * 3 + 1] * 2e4)},${Math.round(P[v * 3 + 2] * 2e4)}`, K = Array.from({ length: n }, (_, v) => key(v)), N = new Float32Array(n * 3); // the same place has the same slope, also where two pieces meet
  if (m.n) for (const [v, q] of seen) N.set(m.n.slice(v * 3, v * 3 + 3), q * 3); else { for (let t = 0; t < I.length; t += 3) { const [a, b, c] = [I[t] * 3, I[t + 1] * 3, I[t + 2] * 3], x = [0, 1, 2].map(k => P[b + k] - P[a + k]), y = [0, 1, 2].map(k => P[c + k] - P[a + k]), f = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]]; for (const v of [I[t], I[t + 1], I[t + 2]]) { const s = sum.get(K[v]) ?? sum.set(K[v], [0, 0, 0]).get(K[v]); for (let k = 0; k < 3; k++) s[k] += f[k]; } }
    for (let v = 0; v < n; v++) { const s = sum.get(K[v]) ?? [0, 1, 0], l = hypot(...s) || 1; for (let k = 0; k < 3; k++) N[v * 3 + k] = s[k] / l; } }
  const set = (name, a, size, whole) => g.setAttribute(name, new THREE.BufferAttribute(a, size, whole)); set('position', Float32Array.from(P), 3); set('normal', N, 3); set('color', Float32Array.from(C), 3); set('uv', Uint16Array.from(U), 2, true); set('skinIndex', Uint8Array.from(J), 4); set('skinWeight', Uint8Array.from(W), 4, true); set('aShade', new Uint8Array(n).fill(255), 1, true); g.setIndex(new THREE.BufferAttribute(n > 65535 ? Uint32Array.from(I) : Uint16Array.from(I), 1)); return { g, id, dye };
}

// ---- the cloth ----
// from: { g, ok(v): whether this point is cloth, dx, dz: how far his legs are from those of src/leg.js }
const legOf = (from, y) => { const [x, z, r] = middle(y); return [x + from.dx, z + from.dz, r]; };
function take({ g, ok }) { const a = g.attributes, I = g.index.array, m = empty(), at = new Map(); for (let t = 0; t < I.length; t += 3) { if (!ok(I[t], t)) continue; for (let k = 0; k < 3; k++) { const v = I[t + k]; if (!at.has(v)) { const o = {}, x = a.position.getX(v), y = a.position.getY(v), s = ease(0.78, 0.68, y); for (let q = 0; q < 4; q++) { const w = a.skinWeight.array[v * 4 + q] / 255 * (1 - s); if (w) o[a.skinIndex.array[v * 4 + q]] = (o[a.skinIndex.array[v * 4 + q]] ?? 0) + w; } if (s) { const f = follow(x, y); for (const b in f) o[b] = (o[b] ?? 0) + f[b] * s; } at.set(v, point(m, [x, y, a.position.getZ(v)], [1, 1, 1], o, [a.uv.array[v * 2], a.uv.array[v * 2 + 1]])); } m.i.push(at.get(v)); } } return m; }
// Where a level line from the middle of a leg leaves the cloth
function feeler(m, from) { const T = []; for (let t = 0; t < m.i.length; t += 3) { const q = [0, 1, 2].map(k => m.p.slice(m.i[t + k] * 3, m.i[t + k] * 3 + 3)); T.push([min(q[0][1], q[1][1], q[2][1]), max(q[0][1], q[1][1], q[2][1]), ...q]); } return (s, w, y) => { const [cx, cz] = legOf(from, y), X = s * cos(w), Z = sin(w); let far = 0; for (const [lo, hi, a, b, c] of T) { if (y < lo || y > hi) continue; const cross = []; for (const [p, q] of [[a, b], [b, c], [c, a]]) if (p[1] <= y !== q[1] <= y) { const t = (y - p[1]) / (q[1] - p[1]); cross.push([mix(p[0], q[0], t) - s * cx, mix(p[2], q[2], t) - cz]); } if (cross.length < 2) continue; const [[x0, z0], [x1, z1]] = cross, d0 = x0 * Z - z0 * X, d1 = x1 * Z - z1 * X; if (d0 * d1 > 0) continue; const t = d0 / (d0 - d1 || 1e-9), r = mix(x0, x1, t) * X + mix(z0, z1, t) * Z; if (r > far && r < 0.2) far = r; } return far || 0.08; }; }
function trousers(legs, her, from) {
  const cut = cutOf(legs, her), m = take(from), list = [], { hem } = cut, mid = (x, y) => { const [cx, cz] = legOf(from, y); return [x < 0 ? -cx : cx, cz]; }; refine(m, cut.fine ?? 0.045); let lowest = 9; for (let v = 0; v < count(m); v++) lowest = min(lowest, m.p[v * 3 + 1]);
  if (lowest > hem - 0.012) for (let v = 0; v < count(m); v++) { const y = m.p[v * 3 + 1]; if (y < 0.3) m.p[v * 3 + 1] = 0.3 - (0.3 - y) * (0.3 - hem + 0.012) / (0.3 - lowest); }
  const seam = cut.cuff ? [cut.cuff - 0.0015, cut.cuff, cut.cuff + 0.003, cut.cuff + 0.012] : [...(cut.trim ? [hem + 0.0125] : []), hem + 0.0155, hem + 0.0175, hem + 0.0195], dark = cut.cuff ?? hem + 0.0175; for (const y of [hem, ...seam]) slice(m, y); keep(m, (a, b, c) => max(m.p[a * 3 + 1], m.p[b * 3 + 1], m.p[c * 3 + 1]) > hem + 1e-9);
  for (let v = 0; v < count(m); v++) { const x = m.p[v * 3], y = m.p[v * 3 + 1], z = m.p[v * 3 + 2], s = x < 0 ? -1 : 1, near = ease(0.83, 0.66, y); if (y === dark) for (let k = 0; k < 3; k++) m.c[v * 3 + k] = 0.68; if (!near) continue; const [cx, cz] = legOf(from, y), X = x * s - cx, Z = z - cz, c = hypot(X, Z) || 1e-6, w = atan2(Z, X), k = mix(1, cut.r(y, w, c, skinAt(y, w)) / c, near); m.p[v * 3] = s * max(cx + X * k, min(x * s, 0.004 + (cut.apart ?? 0) * ease(0.74, 0.6, y))); m.p[v * 3 + 2] = cz + Z * k; }
  const feel = cut.pockets || cut.stripe ? feeler(m, from) : null, EDGE = [0, 0.015, 0.09, 0.3, 0.5, 0.7, 0.91, 0.985, 1], white = empty(), sewn = empty(); 
  const whole = m.i.length; line(m, hem, 0.07, mid);
  const patch = (o, s, w0, w1, y0, y1, high, colour, U = EDGE, V = EDGE) => { const R = V.map(v => { const y = mix(y0, y1, v), [cx, cz] = legOf(from, y); return U.map((u, i) => { const w = mix(w0, w1, u), q = min(i, U.length - 1 - i, V.indexOf(v), V.length - 1 - V.indexOf(v)), r = feel(s, w, y) + (q === 0 ? -0.002 : q === 1 ? high * 0.85 : high); return [s * (cx + cos(w) * r), y, cz + sin(w) * r]; }); }); grid(o, U.length - 1, V.length - 1, (i, j) => R[j][i], colour, p => follow(p[0], p[1]), s > 0); };
  for (const [y0, y1, wide] of cut.pockets ?? []) for (const s of [-1, 1]) { const h = y1 - y0, at = -0.2; patch(sewn, s, at - wide, at + wide, y0, y1 - h * 0.1, 0.011, (i, j) => grey(SHADED * (abs(i - 4) === 0 ? 0.92 : j < 2 || i < 2 || i > 6 ? 0.8 : 1))); patch(sewn, s, at - wide * 1.07, at + wide * 1.07, y1 - h * 0.34, y1, 0.0165, (i, j) => grey(SHADED * (j < 2 ? 0.66 : j > 6 || i < 2 || i > 6 ? 0.86 : 1.04)), EDGE, [0, 0.05, 0.3, 0.7, 0.95, 1]); }
  if (cut.stripe) for (const s of [-1, 1]) { const ys = Array.from({ length: 13 }, (_, i) => i / 12); patch(white, s, -cut.stripe, cut.stripe, hem + 0.002, 0.86, 0.0022, () => WHITE, [0, 0.12, 0.5, 0.88, 1], ys); }
  if (cut.trim) { const edge = { ...m, i: [] }; let t = 0; keep(m, (a, b, c) => { const on = (t += 3) <= whole && [a, b, c].every(v => m.p[v * 3 + 1] >= hem && m.p[v * 3 + 1] <= hem + 0.0125); if (on) edge.i.push(a, b, c); return !on; }); edge.c = edge.c.map((_, k) => WHITE[k % 3]); list.push(finish(edge, 9, null)); } // the edge itself is white
  if (cut.cord) { const front = (x, y) => { let z = 0; for (let t = 0; t < m.i.length; t += 3) { const [a, b, c] = [0, 1, 2].map(k => m.p.slice(m.i[t + k] * 3, m.i[t + k] * 3 + 3)), d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]); if (!d) continue; const u = ((b[1] - c[1]) * (x - c[0]) + (c[0] - b[0]) * (y - c[1])) / d, v = ((c[1] - a[1]) * (x - c[0]) + (a[0] - c[0]) * (y - c[1])) / d; if (u >= 0 && v >= 0 && u + v <= 1) z = min(z, u * a[2] + v * b[2] + (1 - u - v) * c[2]); } return z; };
    for (const [s, low] of her ? [[-1, 0.782], [1, 0.79]] : [[-1, 0.73], [1, 0.74]]) { const L = Array.from({ length: 9 }, (_, i) => { const t = i / 8, x = s * (0.007 + 0.014 * t + 0.003 * sin(t * 5)), y = mix(0.89, low, t); return [x, y, front(x, y) - 0.0026]; }); grid(white, 6, 8, (i, j) => { const w = i / 6 * PI * 2, r = j === 8 ? 0.0036 : 0.0026; return [L[j][0] + cos(w) * r, L[j][1], L[j][2] + sin(w) * r]; }, () => WHITE, p => follow(p[0] * 0.01, p[1]), false); } }
  if (cut.light) for (let k = 0; k < m.c.length; k++) m.c[k] *= cut.light; list.push(finish(m, 5, 'legs')); if (sewn.i.length) { for (let k = 0; k < sewn.c.length; k++) sewn.c[k] /= SHADED; list.push(finish(sewn, 9, 'legs')); } if (white.i.length) list.push(finish(white, 9, null)); return list;
}
// A skirt hangs from the hips: round them it is as wide as they are, from there it goes out in folds
function skirt(hem, from) {
  const a = from.g.attributes.position, I = from.g.index.array, pts = new Set(), N = 72, ROWS = 22, CZ = 0.025 + from.dz * 0.5, TOP = 0.9, m = empty(); for (let t = 0; t < I.length; t += 3) if (from.ok(I[t], t)) for (let k = 0; k < 3; k++) if (a.getY(I[t + k]) > 0.66) pts.add(I[t + k]);
  const hull = y => { const h = Array.from({ length: N }, (_, i) => { const w = i / N * 2 * PI, X = cos(w), Z = sin(w); let far = 0; for (const v of pts) if (abs(a.getY(v) - y) < 0.026) far = max(far, a.getX(v) * X + (a.getZ(v) - CZ) * Z); return far; }); return h.map((_, i) => { let r = 9; for (let q = -N / 4 + 1; q < N / 4; q++) r = min(r, h[(i + q + N) % N] / cos(q / N * 2 * PI)); return r; }); };
  const rings = []; let widest = null; for (let j = 0; j <= ROWS; j++) { const y = TOP - (TOP - hem) * j / ROWS, own_ = y > 0.7 ? hull(y) : null; widest = widest ? widest.map((r, i) => own_ ? max(r - 0.0005, own_[i]) : r) : own_; const t = clamp((0.84 - y) / (0.84 - hem)); rings.push([y, widest.map((r, i) => { const w = i / N * 2 * PI; return r - 0.005 + 0.0095 * ease(0.875, 0.84, y) + 0.075 * t ** 1.1 + (0.02 * t ** 1.2) * (sin(w * 9 + 0.6 * sin(w * 2)) + 0.35 * sin(w * 5 + 1)); })]); }
  const at = (i, j) => { const [y, r] = rings[min(ROWS, j)], w = i / N * 2 * PI; return [cos(w) * r[i % N], y, CZ + sin(w) * r[i % N]]; }, fold = (i, t) => 1 - 0.35 * t * (0.5 - 0.5 * sin(i / N * 2 * PI * 9 + 0.6 * sin(i / N * 4 * PI))); grid(m, N, ROWS, at, (i, j) => grey(fold(i, j / ROWS)), p => follow(p[0], p[1], { sheet: 1 }), false); for (let v = 0; v < count(m); v++) if (abs(m.p[v * 3 + 1] - hem) < 1e-6) m.p[v * 3 + 1] = hem; slice(m, hem + 0.0155); slice(m, hem + 0.0175); slice(m, hem + 0.0195); for (let v = 0; v < count(m); v++) if (m.p[v * 3 + 1] === hem + 0.0175) for (let k = 0; k < 3; k++) m.c[v * 3 + k] *= 0.7; line(m, hem, 0.12, () => [0, CZ]);
  { const y = hem + 0.11, ring = rings.find(q => q[0] <= y)[1]; grid(m, N, 3, (i, j) => { const w = i / N * 2 * PI, r = ring[i % N] * (1 - 0.06) * (1 - j / 3); return [cos(w) * r, y, CZ + sin(w) * r]; }, () => [0.16, 0.16, 0.16], p => follow(p[0], p[1], { sheet: 1 }), false); } // nobody looks up it
  return [finish(m, 5, 'legs')];
}
// ---- legs, socks and shoes ----
function tube(from, size, lo, hi, rows, more, colour, id, dye, round = 32) { const m = empty(); for (const s of [-1, 1]) grid(m, round, rows, (i, j) => { const y = mix(hi, lo, j / rows), w = i / round * 2 * PI, a = w > PI ? w - 2 * PI : w, [cx, cz] = legOf(from, y), r = skinAt(y, a) * mix(size, 1, ease(0.15, 0.32, y)) + more(y, a); return [s * (cx + cos(w) * r), y, cz + sin(w) * r]; }, (i, j) => colour(j), p => follow(p[0], p[1], { foot: 1 }), s < 0); return finish(m, id, dye); }
function worn(shoes, name, from, size, id, dye) { // a part of src/man/shoes.js, and its mirror image
  const k = shoes.parts.findIndex(p => p[0] === name), [, v0, i0] = shoes.parts[k], [, v1, i1] = shoes.parts[k + 1] ?? [0, shoes.position.length / 3, shoes.index.length], m = empty(); m.n = [];
  for (const s of [-1, 1]) { const at = count(m); for (let v = v0; v < v1; v++) { const [x, y, z] = [0, 1, 2].map(q => shoes.position[v * 3 + q]), px = s * (0.131 + (x - 0.131) * size + from.dx), pz = 0.064 + (z - 0.064) * size + from.dz; point(m, [px, y, pz], [0, 1, 2].map(q => shoes.color[v * 3 + q] * (id === 4 ? 1.2 : 1)), { [BONE[s < 0 ? 'footL' : 'footR']]: ease(0.16, 0.1, y), [BONE[s < 0 ? 'shinL' : 'shinR']]: 1 - ease(0.16, 0.1, y) }); m.n.push(s * shoes.normal[v * 3], shoes.normal[v * 3 + 1], shoes.normal[v * 3 + 2]); } for (let t = i0; t < i1; t += 3) { const [a, b, c] = [0, 1, 2].map(q => shoes.index[t + q] + at); m.i.push(a, ...(s < 0 ? [c, b] : [b, c])); } } return finish(m, id, dye);
}
const raw = (s, T) => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < a.length; i++) a[i] = b.charCodeAt(i); return new T(a.buffer); };
export const unpack = o => ({ parts: o.parts, position: Float32Array.from(raw(o.position, Int16Array), v => v * 0.25 / 32767), normal: Float32Array.from(raw(o.normal, Int8Array), v => v / 127), color: Float32Array.from(raw(o.color, Uint8Array), v => (v / 255) ** 2), index: raw(o.index, Uint16Array) });
const made = new Map(), once = (key, f) => { if (!made.has(key)) made.set(key, f()); return made.get(key); };
// Everything below the waist. legs, shoe: their names; her: cut for a woman; from: whose trousers it is made of (with a name of its own, key); bones: their names in order
export function below({ legs, shoe, her, from, bones, shoes, size = 1 }) {
  BONE = Object.fromEntries(bones.map((b, i) => [b, i])); const cut = cutOf(legs, her), what = SHOES[shoe], { hem } = cut, k = `${from.key} ${+her} `, sock = what.socks && !her, list = [];
  list.push(...once(k + legs, () => cut.skirt ? skirt(hem, from) : trousers(legs, her, from)));
  const lo = what.low ? 0.15 : 0.07, hi = cut.skirt ? hem + 0.115 : min(0.66, hem + 0.055); if (hi > lo + 0.01) list.push(once(`${k}leg ${lo} ${hi}`, () => tube(from, size, lo, hi, max(3, Math.ceil((hi - lo) / 0.018)), () => 0, () => [1, 1, 1], 4, 'skin')));
  if (what.low) list.push(once(`${k}${what.low} ${size}`, () => worn(shoes, what.low, from, size, 4, 'skin'))); if (what.striped) list.push(once(k + 'striped', () => tube(from, size, 0.07, 0.192, 24, y => 0.0042 + 0.0016 * ease(0.168, 0.172, y) - 0.004 * ease(0.189, 0.192, y), j => j < 5 ? [0.74, 0.72, 0.74] : j % 4 < 2 ? [0.50, 0.58, 0.74] : [0.78, 0.76, 0.76], 7, null))); if (sock) list.push(once(k + 'sock', () => tube(from, size, 0.07, 0.168, 10, y => 0.0028 + 0.0012 * ease(0.15, 0.155, y) - 0.003 * ease(0.166, 0.168, y), j => grey(j ? 0.72 : 0.6), 7, null)));
  for (const [name, dye] of [[shoe, 'shoe'], [shoe + '_', null]]) list.push(once(`${k}${name} ${size}`, () => worn(shoes, name, from, size, 9, dye))); return list;
}
