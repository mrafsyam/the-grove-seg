// The kid's arms, hands, legs and feet, measured on Raf's full-body sheet. Metres, facing -z, feet at y = 0.056; x > 0, the other side is mirrored.
// Each is a distance function for src/sculpt.js.
import * as THREE from 'three';
import { blend, clamp, column, ease, egg, limb, soft, within } from './sculpt.js';

export const DECK = 0.056, LEGS = 0.058; // how far from the middle the legs are in the shapes below
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), rgb = hex => new THREE.Color(hex).toArray();
export const TONE = rgb('#d39a78'), ROSE = rgb('#cf846a'), NAIL = rgb('#e3b39b');

// ---- arm ----
// It begins inside the sleeve, so that it never shows through the cloth when it is raised.
export function armShape({ shoulder: S, elbow: E, wrist: W, oval = 1 }) { // oval: an arm that hangs is this much narrower from the front than from the side
  const d = W.map((v, i) => v - E[i]), L = Math.hypot(...d), n = d.map(v => v / L), from = mix(S, E, 0.56), C = oval > 1 ? [E[0] + 0.007, E[1], E[2] + 0.009] : E, end = mix(C, W, 1.02), r = k => 0.0298 - 0.0094 * ease(0.38, 1.02, k);
  // the middle of the arm is one smooth curve: k goes from 0 in the sleeve to 1 at the wrist
  const on = (k, c) => { const a = from[c] + (C[c] - from[c]) * k, b = C[c] + (end[c] - C[c]) * k; return a + (b - a) * k; }, way = (k, c) => 2 * ((C[c] - from[c]) * (1 - k) + (end[c] - C[c]) * k), turn = [0, 1, 2].map(c => 2 * (end[c] - 2 * C[c] + from[c]));
  const form = (x, y, z) => { let k = 0, best = 1e9; for (let i = 0; i <= 8; i++) { const q = (on(i / 8, 0) - x) ** 2 + (on(i / 8, 1) - y) ** 2 + (on(i / 8, 2) - z) ** 2; if (q < best) { best = q; k = i / 8; } } for (let i = 0; i < 3; i++) { const u = [on(k, 0) - x, on(k, 1) - y, on(k, 2) - z], t = [way(k, 0), way(k, 1), way(k, 2)]; k = clamp(k - (u[0] * t[0] + u[1] * t[1] + u[2] * t[2]) / Math.max(1e-6, t[0] ** 2 + t[1] ** 2 + t[2] ** 2 + Math.max(0, u[0] * turn[0] + u[1] * turn[1] + u[2] * turn[2]))); } return Math.hypot(on(k, 0) - x, on(k, 1) - y, on(k, 2) - z) - r(k); };
  return (x, y, z) => { const t = (x - W[0]) * n[0] + (y - W[1]) * n[1] + (z - W[2]) * n[2]; if (t > 0.045) return t - 0.025; /* past the wrist */ const c = E[0] + n[0] * (t + L), X = c + (x - c) * oval; return form(X, y, z) / (1 + (oval - 1) * 0.5) + 0.0005 * Math.exp(-(((t + 0.001) / 0.0024) ** 2)) + 0.0006 * Math.exp(-(((t + L * 0.96 + 0.25 * (x - c)) / 0.0035) ** 2)) * ease(0.002, 0.016, E[2] - z); }; // a soft crease at the wrist and in the crook of the elbow
}

// ---- hand ----
// In the hand's own directions, from the wrist: u towards the thumb, v down to the fingertips, w out of the palm. A plump hand: palm 42 mm, fingers 33 to 37 mm beyond it.
const tube = (pts, rs) => { const n = pts.length - 1, F = pts.slice(1).map((p, i) => limb(pts[i], p, rs[i], rs[i + 1])); return (x, y, z) => { let d = F[0](x, y, z); for (let i = 1; i < n; i++) d = Math.min(d, F[i](x, y, z)); return d; }; }; // a smooth, bent finger
const chain = (k, pts, rs) => blend(k, ...pts.slice(1).map((p, i) => limb(pts[i], p, rs[i], rs[i + 1])));
const FINGERS = [[0.0162, 0.033, 0.0425, 0.07, 1], [0.0056, 0.0345, 0.0455, 0.015, 1.03], [-0.005, 0.0335, 0.0435, -0.035, 1], [-0.0151, 0.03, 0.037, -0.11, 0.9]].map(([u, v, long, splay, thick], i) => { const n = 9, pts = [[u, v, -0.001]], rs = [0.0062 * thick]; let p = pts[0]; for (let k = 1; k <= n; k++) { const s = k / n, bow = 0.04 + (1.08 + 0.1 * i) * s ** 1.25, l = long / n; p = [p[0] + splay * l, p[1] + Math.cos(bow) * l, p[2] + Math.sin(bow) * l]; pts.push(p); rs.push((0.0062 - 0.0013 * s ** 1.6) * thick); } return { pts, rs }; });
const THUMB = (() => { const c = new THREE.CatmullRomCurve3([[0.009, 0.004, 0.005], [0.0195, 0.0185, 0.0115], [0.0262, 0.033, 0.0155], [0.03, 0.046, 0.0175]].map(p => new THREE.Vector3(...p))), n = 9; return { pts: Array.from({ length: n + 1 }, (_, i) => c.getPoint(i / n).toArray()), rs: Array.from({ length: n + 1 }, (_, i) => 0.0096 - 0.0042 * ease(-0.1, 1.05, i / n)) }; })();
const openHand = within((() => {
  const body = column([[-0.012, 0.0135, -0.0135, 0.0135], [0, 0.0163, -0.0136, 0.0155], [0.008, 0.0178, -0.0128, 0.0146], [0.018, 0.0194, -0.012, 0.0125], [0.03, 0.0206, -0.0108, 0.0102], [0.038, 0.0202, -0.008, 0.0078], [0.046, 0.0165, -0.0035, 0.0035]], 2.2), palm = blend(0.008, body, egg(0.0115, 0.0165, 0.0065, 0.0095, 0.0145, 0.0085), egg(-0.0115, 0.0195, 0.006, 0.008, 0.0155, 0.0078)), fingers = FINGERS.map(f => tube(f.pts, f.rs)), thumb = tube(THUMB.pts, THUMB.rs);
  return (u, v, w) => { let f = 1; for (const g of fingers) f = soft(f, g(u, v, w), 0.0007); let d = soft(soft(palm(u, v, w), f, 0.006), thumb(u, v, w), 0.005); for (const g of FINGERS) { const k = g.pts[0], q = Math.hypot(u - k[0], v - k[1] - 0.003, w + 0.0098) / 0.0034; if (q < 2.5) d += 0.0006 * Math.exp(-q * q); } return d + 0.0005 * Math.exp(-(((v - 0.022 - 0.25 * (u + 0.01)) / 0.0015) ** 2)) * ease(0.005, 0.009, w) * ease(0.02, 0.012, Math.abs(u)); }; // dimples over the knuckles, a line across the palm
})(), 0.004, 0.033, 0.006, 0.055);
const NAILS = [...FINGERS, THUMB].map(({ pts, rs }, i) => { const n = pts.length - 1, [a, b] = [pts[n - 2], pts[n]], l = Math.hypot(...b.map((v, k) => v - a[k])), along = b.map((v, k) => (v - a[k]) / l), up = i < 4 ? [0, along[2], -along[1]] : [0.55, along[2] * 0.8, -along[1] * 0.8]; return { c: b.map((v, k) => v + along[k] * rs[n] * 0.25 + up[k] * rs[n] * 0.9), r: rs[n] }; });
const openColour = (u, v, w) => { const tip = Math.min(...[...FINGERS, THUMB].map(f => Math.hypot(...f.pts.at(-1).map((q, k) => [u, v, w][k] - q)))), nail = Math.min(...NAILS.map(n => Math.hypot(u - n.c[0], v - n.c[1], w - n.c[2]) / n.r)), line = w > 0.002 ? Math.max(...FINGERS.map(f => Math.max(...[1, 4, 7].map(k => Math.exp(-(((v - f.pts[k][1]) / 0.0011) ** 2)) * ease(1.1, 0.7, Math.abs(u - f.pts[k][0]) / 0.0062))))) * ease(0.03, 0.036, v) : 0; return mix(mix(TONE, ROSE, 0.12 + 0.38 * ease(0.018, 0.004, tip) + 0.25 * ease(0.002, 0.009, w) * ease(0.005, 0.02, v)), NAIL, 0.6 * ease(0.95, 0.6, nail)).map(c => c * (1 - 0.2 * line)); };
// Hanging by the side: the thumb in front and a little inwards, the back of the hand out
export function hangingHand({ wrist: W }) {
  const down = new THREE.Vector3(0.2, -1, -0.19).normalize(), thumb = new THREE.Vector3(-0.27, 0, -0.963), t = thumb.addScaledVector(down, -thumb.dot(down)).normalize(), palm = new THREE.Vector3().crossVectors(down, t); if (palm.x > 0) palm.negate();
  const own = f => (x, y, z) => { x -= W[0] - 0.002; y -= W[1]; z -= W[2]; return f(x * t.x + y * t.y + z * t.z, x * down.x + y * down.y + z * down.z, x * palm.x + y * palm.y + z * palm.z); };
  return { shape: own(openHand), colour: own(openColour) };
}
// Closed on the grip, which runs along x at y 0.695, z -0.144
export const grippingHand = (() => {
  const Y = 0.695, Z = -0.144, ring = (x, a, r) => [x, Y + Math.sin(a) * r, Z - Math.cos(a) * r], palm = blend(0.01, egg(0.0965, 0.7125, -0.128, 0.0245, 0.0125, 0.0195), limb([0.104, 0.695, -0.11], [0.099, 0.708, -0.122], 0.0188, 0.0155)), thumb = blend(0.003, limb([0.083, 0.702, -0.12], [0.0745, 0.688, -0.1255], 0.008, 0.0072), limb([0.0745, 0.688, -0.1255], [0.0725, 0.678, -0.134], 0.007, 0.006));
  const fingers = [0, 1, 2, 3].map(i => { const x = 0.0775 + i * 0.0122, r = 0.0238 - (i === 3 ? 0.001 : 0), w = i === 3 ? 0.0059 : 0.0067; return blend(0.002, ...[1.75, 1.0, 0.2, -0.6].map((a, k) => limb(ring(x, a, r), ring(x, a - 0.78, r), w - k * 0.0002))); });
  const shape = within((x, y, z) => { let f = 1; for (const g of fingers) f = soft(f, g(x, y, z), 0.0014); return soft(soft(palm(x, y, z), f, 0.006), thumb(x, y, z), 0.005); }, 0.096, 0.698, -0.132, 0.048);
  return { shape, colour: (x, y, z) => mix(TONE, ROSE, 0.22 * ease(0.708, 0.69, y)) };
})();

// ---- leg ----
const shank = column([[0.06, 0.02, 0.022, 0.07], [0.1, 0.0222, 0.0175, 0.071], [0.125, 0.0236, 0.0165, 0.0722], [0.14, 0.0248, 0.0162, 0.0735], [0.17, 0.0285, 0.013, 0.0782], [0.2, 0.0338, 0.0095, 0.0815], [0.23, 0.0352, 0.0055, 0.08], [0.256, 0.0362, -0.0015, 0.0745], [0.285, 0.038, -0.006, 0.0765], [0.33, 0.041, -0.014, 0.08], [0.42, 0.044, -0.02, 0.088]], 2.05), kneecap = egg(0.056, 0.262, 0.006, 0.0165, 0.017, 0.0115);
export const legShape = (x, y, z) => { const X = x - LEGS + 0.0025 - 0.0022 * ease(0.15, 0.2, y) * ease(0.25, 0.215, y) + 0.004 * ease(0.24, 0.3, y); return soft(shank(X, y, z), kneecap(x, y, z), 0.014) + 0.0012 * Math.exp(-(((y - 0.243) / 0.005) ** 2)) * ease(0.055, 0.068, z); }; // calves fuller on the outside, a crease behind the knee
const LIMB = mix(TONE, ROSE, 0.22).map(v => v * 0.93); export const legColour = (x, y, z) => mix(LIMB, ROSE, 0.22 * Math.exp(-((y - 0.256) ** 2 + (z - 0.002) ** 2) / 5e-4) + 0.12 * ease(0.15, 0.09, y));

// ---- foot ---- t runs from the heel (0) to the toes (1) of the sole, which turns a little outwards
export const SOLE = { heel: 0.0837, toe: -0.0765, long: 0.1602, high: 0.0155 };
const inner = [[0, 0.052], [0.01, 0.0435], [0.03, 0.0365], [0.06, 0.031], [0.1, 0.0275], [0.16, 0.0262], [0.35, 0.0288], [0.55, 0.0315], [0.72, 0.032], [0.84, 0.0348], [0.9, 0.0387], [0.94, 0.0433], [0.97, 0.049], [0.99, 0.0565], [1, 0.0655]], outer = [[0, 0.057], [0.01, 0.0655], [0.03, 0.0725], [0.06, 0.078], [0.1, 0.0815], [0.16, 0.0836], [0.35, 0.0872], [0.55, 0.0965], [0.72, 0.1045], [0.84, 0.1035], [0.9, 0.099], [0.94, 0.094], [0.97, 0.088], [0.99, 0.0808], [1, 0.0725]];
const along = (rows, t) => { let i = 0; while (i < rows.length - 2 && t > rows[i + 1][0]) i++; const [a, b] = [rows[i], rows[i + 1]], p = rows[Math.max(0, i - 1)], q = rows[Math.min(rows.length - 1, i + 2)], h = b[0] - a[0], u = (t - a[0]) / h, m0 = (b[1] - p[1]) / (b[0] - p[0]) * h, m1 = (q[1] - a[1]) / (q[0] - a[0]) * h, v = u * u, w = v * u; return (2 * w - 3 * v + 1) * a[1] + (w - 2 * v + u) * m0 + (3 * v - 2 * w) * b[1] + (w - v) * m1; };
export const outline = (x, z, grow = 0) => { const t = (SOLE.heel - z) / SOLE.long, T = clamp(t, 0, 1), a = along(inner, T) - grow, b = along(outer, T) + grow, side = Math.abs(x - (a + b) / 2) - (b - a) / 2, over = Math.max(t - 1, -t) * SOLE.long - grow, near = 0.4 + 0.6 * ease(0, 0.14, T) * ease(1, 0.84, T); return Math.max(side * near, over); };
export const soleShape = (x, y, z) => { const a = outline(x, z, -0.0022), lip = y - DECK, b = Math.abs(lip - SOLE.high / 2) - SOLE.high / 2 + 0.0022; return Math.min(Math.max(a, b), 0) + Math.hypot(Math.max(a, 0), Math.max(b, 0)) - 0.0022; };
const TOES = [[0.046, -0.0655, 0.0088, 1], [0.0585, -0.0665, 0.0064, 0.9], [0.0695, -0.0635, 0.0061, 0.88], [0.0798, -0.0575, 0.0058, 0.86], [0.0888, -0.0495, 0.0054, 0.84]];
const top = [[-0.02, 0.05], [0, 0.056], [0.15, 0.064], [0.4, 0.062], [0.5, 0.0535], [0.58, 0.0425], [0.7, 0.031], [0.8, 0.0235], [0.9, 0.018], [1.05, 0.014]];
export const footShape = (() => {
  const toes = TOES.map(([x, z, r, k]) => blend(0.003, limb([x + (0.0655 - x) * 0.22, DECK + SOLE.high + 0.0105, z + 0.03], [x, DECK + SOLE.high + r * 0.98, z + r * 0.9], r * 1.02, r * 0.94), egg(x, DECK + SOLE.high + r * 0.9, z + r * 0.35, r * 1.02, r * 0.95, r * 1.25))), heel = egg(0.0545, DECK + 0.034, 0.0565, 0.0232, 0.022, 0.0225);
  const body = (x, y, z) => { const t = (SOLE.heel - z) / SOLE.long, up = y - DECK - SOLE.high, high = along(top, clamp(t, 0, 1)), h = clamp(up / high, 0, 1.3), side = outline(x + 0.0015 * ease(0.5, 0.8, t), z, -0.005 - 0.019 * h ** 2.2 * ease(0.95, 0.6, t)); return -soft(-side, -(up - high) * 0.85, 0.014); };
  return (x, y, z) => { let d = -soft(-body(x, y, z), z + 0.0455, 0.004); let f = 1; for (const g of toes) f = soft(f, g(x, y, z), 0.0008); d = soft(soft(d, f, 0.007), heel(x, y, z), 0.012); return Math.max(d, DECK + SOLE.high - 0.003 - y); };
})();
const toenail = (x, y, z) => Math.min(...TOES.map(([X, Z, r]) => Math.max(Math.abs(x - X) / (r * 0.62), Math.abs(z - Z + r * 0.1) / (r * 0.62)))), between = (x, z) => Math.min(...TOES.slice(1).map(([X, Z, r], i) => Math.hypot(x - (X - r), Math.max(0, z - Z - 0.016)) / 0.0016));
export const footColour = (x, y, z) => mix(mix(LIMB, ROSE, 0.35 * ease(-0.03, -0.055, z) + 0.3 * ease(0.06, 0.075, z)), NAIL, 0.85 * ease(1.05, 0.85, toenail(x, y, z)) * ease(DECK + 0.0245, DECK + 0.027, y)).map(v => v * (1 - 0.25 * Math.exp(-(between(x, z) ** 2)) * ease(-0.035, -0.045, z)));

// ---- sandal ---- bands of webbing round the foot: over the toes, over the instep, down the side and behind the heel
const skin = (x, y, z) => soft(footShape(x, y, z), legShape(x, y, z), 0.016 * ease(0.136, 0.108, y) + 1e-4);
export const ankleShape = (x, y, z) => skin(x, y, z);
const Yf = y => y - DECK;
const bands = (x, y, z) => { const Y = Yf(y), lean = x - 0.066, toe = Math.abs(z * 0.935 + (Y - 0.0155) * 0.355 + 0.0205 - 0.1 * lean) - 0.0158 + 0.0025 * ease(0.03, 0.05, Y), step = Math.max(Math.abs(0.678 * z + 0.734 * Y - 0.0532) - 0.0088, z - 0.052, 0.018 - Y), side = Math.max(Math.abs(z - 0.0425 + (Y - 0.0155) * 0.1) - 0.0135, Y - 0.04), heel = Math.max(Math.abs(-0.383 * z + 0.924 * Y - 0.0185) - 0.0088, 0.036 - z); return { toe, rest: soft(soft(step, side, 0.008), heel, 0.008) }; };
const band = (x, y, z) => { const b = bands(x, y, z); return Math.min(b.toe, b.rest); };
// The ends that close with velcro lie on top of the bands, on the outer side of the foot
const tabs = (x, y, z) => { const Y = Yf(y), toe = Math.max(Math.abs(z * 0.935 + (Y - 0.0155) * 0.355 + 0.0205 - 0.1 * (x - 0.066)) - 0.0118, 0.0275 - Y + 0.0, 0.05 - x), step = Math.max(Math.abs(0.678 * z + 0.734 * Y - 0.0532) - 0.0083, 0.0345 - Y, 0.046 - x); return Math.min(toe, step); };
export const strapShape = thin => (x, y, z) => { const f = skin(x, y, z), one = -soft(-(f - 0.0032 * thin), -band(x, y, z), 0.0018), two = -soft(-(f - 0.0052 * thin), -tabs(x, y, z), 0.0014); return Math.max(Math.min(one, two), DECK + SOLE.high - 0.002 - y); };
export const strapSeam = (x, y, z) => { const t = tabs(x, y, z); return [band(x, y, z) + 0.0023, t + 0.0018, t - 0.0003, 1]; };
export const STRAP = rgb('#b9b6ab'), SOLES = rgb('#7d6d58');
export const strapColour = (x, y, z) => { const edge = ease(-0.0012, 0.0002, band(x, y, z)); return STRAP.map(v => v * (1 - 0.2 * edge)); };
export const soleColour = (x, y, z) => SOLES.map((v, i) => v * (1 + 0.12 * ease(0.0125, 0.0145, y - DECK) - 0.16 * ease(0.002, 0.0006, y - DECK)));
