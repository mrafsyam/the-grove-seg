// The kid: a small child about 90 cm tall, sculpted in one of two poses, on the kick scooter or standing on their own.
// Metres, facing -z, feet at y = 0.056 (the height of the scooter's deck). The face is a simple cartoon one.
import * as THREE from 'three';
import { townMaterial } from './build.js';
import { SKIN } from './glow.js';
import { ball, blend, carve, clamp, column, ease, egg, limb, sculpt, settle, slope, soft } from './sculpt.js';

export const DECK = 0.056;
const rgb = hex => new THREE.Color(hex).toArray(), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const TONE = rgb(SKIN), ROSE = rgb('#c97f62'), LIP = rgb('#b06a5c'), HAIR = rgb('#1a1411'), SHIRT = rgb('#f1f0ec'), PINK = rgb('#e2788f'), RED = rgb('#b51d33'), TRIM = rgb('#f5f3f0'), BLUE = rgb('#244c93'), SOLE = rgb('#eeece6');
export const BONES = ['body', 'head', 'armL', 'foreL', 'armR', 'foreR', 'thighL', 'shinL', 'thighR', 'shinR']; // L is x < 0
const B = Object.fromEntries(BONES.map((n, i) => [n, i])), MATS = ['skin', 'cloth', 'hair', 'eye'];
const HIP = [0.046, 0.4, 0.045], KNEE = [0.043, 0.25, 0.037], ANKLE = [0.038, 0.1, 0.045];
const ARMS = { ride: { shoulder: [0.078, 0.708, 0.036], elbow: [0.146, 0.622, 0.0], wrist: [0.104, 0.693, -0.108] }, stand: { shoulder: [0.08, 0.708, 0.036], elbow: [0.122, 0.602, 0.046], wrist: [0.136, 0.503, 0.016] } };
export const JOINTS = pose => { const a = ARMS[pose], f = p => [-p[0], p[1], p[2]]; return [[0, 0.4, 0.045], [0, 0.745, 0.04], f(a.shoulder), f(a.elbow), a.shoulder, a.elbow, f(HIP), f(KNEE), HIP, KNEE]; };
const PARENT = [-1, 0, 0, 2, 0, 4, 0, 6, 0, 8];

// ---- shapes ----
const skull = egg(0, 0.886, 0.034, 0.0715, 0.074, 0.083);
const face = blend(0.022, skull, egg(0, 0.846, 0.004, 0.0615, 0.062, 0.064), egg(0.03, 0.823, -0.012, 0.0335, 0.031, 0.038), egg(-0.03, 0.823, -0.012, 0.0335, 0.031, 0.038), egg(0, 0.796, -0.026, 0.024, 0.0195, 0.024));
const muzzled = blend(0.016, face, egg(0, 0.813, -0.032, 0.021, 0.0185, 0.0215)), frontOf = (f, x, y) => { let z = -0.12; for (let i = 0; i < 40; i++) z += f(x, y, z) * 0.9; return z; };
const MZ = frontOf(muzzled, 0, 0.812), CZ = frontOf(muzzled, 0.0135, 0.8135);
const lips = (() => { const side = s => limb([s * 0.0135, 0.8152, CZ + 0.0012], [s * 0.003, 0.8158, MZ + 0.001], 0.0014, 0.0031); return blend(0.0015, blend(0.004, side(-1), side(1)), limb([-0.0055, 0.8082, MZ + 0.0012], [0.0055, 0.8082, MZ + 0.0012], 0.0036)); })();
const smile = (() => { const side = s => limb([s * 0.0158, 0.816, CZ + 0.0004], [0, 0.8118, MZ - 0.0026], 0.001); return blend(0.001, side(-1), side(1)); })();
const ear = blend(0.006, carve(egg(0.0755, 0.8505, 0.032, 0.0085, 0.0205, 0.014), egg(0.0835, 0.852, 0.0295, 0.0065, 0.0135, 0.0085), 0.004), egg(0.0725, 0.836, 0.0265, 0.0062, 0.008, 0.007));
const nose = blend(0.006, limb([0, 0.856, -0.056], [0, 0.839, -0.063], 0.0045, 0.006), ball(0, 0.835, -0.0645, 0.0076), ball(0.0073, 0.8332, -0.0595, 0.0052), ball(-0.0073, 0.8332, -0.0595, 0.0052));
const headShape = (() => { const base = blend(0.012, blend(0.024, muzzled, limb([0, 0.722, 0.045], [0, 0.8, 0.038], 0.0355, 0.0345)), nose), chest = egg(0, 0.7, 0.038, 0.066, 0.04, 0.046), mouth = (x, y, z) => soft(base(x, y, z), lips(x, y, z), 0.005); return (x, y, z) => { let d = soft(mouth(x, y, z), ear(Math.abs(x), y, z), 0.006); d = soft(d, chest(x, y, z), 0.02); return -soft(-d, smile(x, y, z), 0.0025); }; })();
const headColour = (x, y, z) => { const s = Math.abs(x); let c = mix(TONE, ROSE, 0.42 * Math.exp(-(((s - 0.037) / 0.017) ** 2 + ((y - 0.822) / 0.015) ** 2)) * ease(0.02, -0.02, z) + 0.22 * Math.exp(-(x * x + (y - 0.832) ** 2) / 1.1e-4) * ease(-0.05, -0.065, z) + 0.3 * ease(0.074, 0.082, s)); c = mix(c, LIP, 0.85 * ease(0.0016, -0.0006, lips(x, y, z)) * ease(-0.03, -0.04, z)); c = mix(c, rgb('#5a2a26'), 0.6 * ease(0.0014, 0, smile(x, y, z)));
  const e = hairEdge(x, z), faded = ease(e - 0.046, e + 0.002, y) ** 0.9 * ease(-0.034, -0.015, z) * ease(0.001, 0.008, ear(s, y, z)); return mix(c, HAIR, 0.8 * faded); }; // short clipped hair above the ears and at the nape
// Hairline: across the forehead, up round the ears, down to the nape
const hairEdge = (x, z) => { const front = 0.902 - 0.004 * ease(0.03, 0.06, Math.abs(x)); return z < 0 ? front : front - 0.009 * ease(0, 0.03, z) - 0.024 * ease(0.055, 0.1, z); };

const folds = (x, y, z) => { const low = ease(0.62, 0.45, y), a = Math.atan2(x, z - 0.035); return 0.0021 * low * Math.sin(a * 7 + y * 9 + 1.3 * Math.sin(y * 21)) + 0.0012 * Math.sin(y * 62 + x * 34 + 2.2 * Math.sin(x * 23 + z * 17)) * ease(0.42, 0.5, y) * ease(0.72, 0.66, y); };
const shirtBody = column([[0.413, 0.1085, -0.0545, 0.1235], [0.45, 0.1045, -0.0515, 0.1185], [0.53, 0.0985, -0.048, 0.111], [0.61, 0.0945, -0.0405, 0.106], [0.67, 0.0905, -0.029, 0.1], [0.708, 0.078, -0.0135, 0.0925], [0.732, 0.0605, -0.004, 0.084], [0.75, 0.045, 0.004, 0.078], [0.762, 0.034, 0.012, 0.07]]);
const hole = (x, z) => Math.hypot(x / 1.08, (z - 0.036) / 1.04) - 0.0415; // the neckline
function shirtShape({ shoulder: S, elbow: E }, hollow) {
  const d = E.map((v, i) => v - S[i]), L = Math.hypot(...d), n = d.map(v => v / L), end = S.map((v, i) => v + n[i] * L * 0.86), on = (x, y, z, k) => (x - k[0]) * n[0] + (y - k[1]) * n[1] + (z - k[2]) * n[2], out = limb(S, S.map((v, i) => v + n[i] * L * 1.2), 0.039, 0.0465), inside = limb(S, S.map((v, i) => v + n[i] * L * 1.2), 0.0305, 0.0385);
  const sleeve = (x, y, z) => { const a = on(x, y, z, end), w = on(x, y, z, S); return -soft(-(-soft(-out(x, y, z) - 0.0013 * Math.sin(w * 95 + 40 * z), -a, 0.007)), hollow ? Math.max(inside(x, y, z), -a - 0.014) : 1, 0.004); };
  const neck = (x, y, z) => Math.max(hole(x, z), 0.69 - y) * 0.9;
  const shape = (x, y, z) => { const s = Math.abs(x), body = shirtBody(x, y, z) + folds(x, y, z); let q = soft(body, sleeve(s, y, z), 0.02); q = -soft(-q, y - 0.415 - 0.002 * Math.sin(x * 40 + z * 25), 0.009); return -soft(-q, neck(x, y, z), 0.003); };
  return { shape, share: (x, y, z) => ease(-0.012, 0.016, shirtBody(x, y, z) - sleeve(Math.abs(x), y, z)) };
}
function collar(fig, n, m) { // a ribbed band lying on the shirt round the neckline
  const P = [], I = [], at = (a, u) => { const q = u < 0 ? 0 : Math.min(u, 1), r = 0.0415 - 0.0012 + 0.0118 * q, x = Math.sin(a) * r * 1.08, z = 0.036 - Math.cos(a) * r * 1.04; let y = 0.79; for (let i = 0; i < 40; i++) y -= shirtBody(x, y, z) * 0.7; return [x, y + 0.0026 * Math.sin(Math.PI * clamp(q * 0.92 + 0.08)) ** 0.5 - (u < 0 ? 0.009 : 0) + (u === 1 ? -0.0006 : 0), z]; };
  for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) P.push(...at(i / n * Math.PI * 2, j ? (j - 1) / (m - 1) : -1)); for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1; I.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); const N = g.attributes.normal; for (let j = 0; j <= m; j++) for (const [k, l] of [[0, n], [n, 0]]) N.setXYZ(j * (n + 1) + k, 0, N.getY(j * (n + 1) + l), N.getZ(j * (n + 1) + l)); fig.put('cloth', g, (x, y, z) => PINK.map(v => v * (0.93 + 0.07 * Math.sin(Math.atan2(x, z - 0.036) * 60))), [B.body]);
}

const hem = (x, z) => 0.341 + 0.034 * Math.exp(-(((z - 0.036) / 0.026) ** 2)) * ease(0.055, 0.085, Math.abs(x)); // curved up at the side seam
const shortsWhole = (() => { const leg = column([[0.325, 0.0535, -0.0345, 0.107], [0.37, 0.054, -0.038, 0.111], [0.405, 0.05, -0.035, 0.107], [0.43, 0.042, -0.028, 0.099]]), hips = column([[0.385, 0.092, -0.036, 0.109], [0.43, 0.086, -0.029, 0.1]]); return (x, y, z) => soft(leg(Math.abs(x) - 0.0525, y, z), hips(x, y, z), 0.014) + 0.0011 * Math.sin(Math.atan2(Math.abs(x) - 0.05, z - 0.036) * 6 + y * 40); })();
const shortsShape = (x, y, z) => { const d = shortsWhole(x, y, z), h = hem(x, z); return Math.max(d, (h - y) * 0.8, -Math.max(d + 0.007, (y - h) * 0.8 - 0.02)); };
function trims(fig, tie, n) { // white piping round each leg opening and up the side seam
  const strip = (pts, closed) => fig.put('cloth', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), closed), pts.length * 2, 0.0037, 7, closed), TRIM, tie), on = (x, y, z) => { let p = [x, y ?? hem(x, z), z]; for (let i = 0; i < 12; i++) { const d = shortsWhole(...p) + 0.0014, g = slope(shortsWhole, ...p), l = Math.hypot(g[0], g[2]) || 1; p = [p[0] - g[0] / l * d, 0, p[2] - g[2] / l * d]; p[1] = y ?? hem(p[0], p[2]); } return p; };
  for (const s of [-1, 1]) { strip(Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2; return on(s * (0.0525 + Math.cos(a) * 0.048), null, 0.036 + Math.sin(a) * 0.066); }), true); strip([0, 1, 2, 3, 4].map(i => on(s * 0.107, 0.375 + i * 0.012, 0.036)), false); }
}

const legShape = blend(0.03, limb(HIP, KNEE, 0.043, 0.0285), limb(KNEE, [ANKLE[0], 0.08, 0.046], 0.0275, 0.0195), egg(0.0405, 0.193, 0.0485, 0.0265, 0.052, 0.0255), ball(0.043, 0.256, 0.0215, 0.0155));
const legColour = (x, y, z) => mix(TONE, ROSE, 0.16 * Math.exp(-((y - 0.254) ** 2 + (z - 0.006) ** 2) / 5e-4));
// A slip-on shoe. t runs from heel (0) to toe (1).
const SHOE = { heel: 0.07, toe: -0.077, x: 0.038 }, half = t => 0.0275 * Math.min(1, Math.sqrt(clamp(1 - ((t - 0.2) / 0.2) ** 2 * (t < 0.2 ? 1 : 0))) * 0.96 + 0.04) * (1 + 0.1 * Math.exp(-(((t - 0.7) / 0.17) ** 2))) * Math.sqrt(clamp(1 - ((t - 0.74) / 0.26) ** 2 * (t > 0.74 ? 1 : 0)) + 1e-4);
const outline = (x, z, grow) => { const t = (SHOE.heel - z) / (SHOE.heel - SHOE.toe), T = clamp(t, 0.012, 0.988), w = half(T) + grow, bend = SHOE.x + 0.004 * Math.sin(T * 3); return Math.max(Math.abs(x - bend) - w, (Math.abs(t - T)) * 0.147 - 0.002 + (t === T ? -1 : 0)) * 0.7; };
const sole = (x, y, z) => { const a = outline(x, z, 0.0012) + 0.002, b = Math.abs(y - DECK - 0.0088) - 0.0066; return Math.min(Math.max(a, b), 0) + Math.hypot(Math.max(a, 0), Math.max(b, 0)) - 0.002; };
const upper = (() => { const top = t => 0.0555 - 0.0235 * ease(0.42, 0.85, t) - 0.016 * ease(0.8, 1.02, t), open = egg(0.038, DECK + 0.066, 0.044, 0.0235, 0.025, 0.0315); return (x, y, z) => { const t = (SHOE.heel - z) / 0.147, h = clamp((y - DECK - 0.012) / (top(clamp(t)) - 0.012), 0, 1.4), side = outline(x, z, -0.001 - 0.0165 * h * h * h), d = soft(-side, -(y - DECK - top(clamp(t))) * 0.8, 0.012); return Math.max(-soft(d, open(x, y, z), 0.004), DECK + 0.008 - y); }; })();

function armShape({ elbow: E, wrist: H, shoulder: S }) { const at = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t); return blend(0.014, limb(S, E, 0.0268, 0.0235), limb(E, at(E, H, 0.35), 0.0235, 0.0242), limb(at(E, H, 0.35), H, 0.0242, 0.0172)); }
function handShape(pose) {
  if (pose === 'ride') { // closed on the grip, which runs along x at y 0.695, z -0.144
    const Y = 0.695, Z = -0.144, ring = (x, a, r) => [x, Y + Math.sin(a) * r, Z - Math.cos(a) * r], bits = [egg(0.0965, 0.7125, -0.128, 0.0245, 0.0125, 0.0195), limb([0.104, 0.695, -0.11], [0.099, 0.708, -0.122], 0.0175, 0.0145)];
    const fingers = [0, 1, 2, 3].map(i => { const x = 0.0775 + i * 0.0122, r = 0.0238 - (i === 3 ? 0.001 : 0), w = i === 3 ? 0.0058 : 0.0066; return blend(0.002, ...[1.75, 1.0, 0.2, -0.6].map((a, k) => limb(ring(x, a, r), ring(x, a - 0.78, r), w - k * 0.0002))); }), palm = blend(0.01, ...bits), thumb = limb([0.081, 0.7, -0.121], [0.0725, 0.68, -0.127], 0.0074, 0.0064);
    return (x, y, z) => { let f = 1; for (const g of fingers) f = soft(f, g(x, y, z), 0.0016); return soft(soft(palm(x, y, z), f, 0.006), thumb(x, y, z), 0.006); };
  }
  const [X, Y, Z] = ARMS.stand.wrist, palm = blend(0.01, egg(X + 0.002, Y - 0.026, Z - 0.006, 0.0125, 0.0235, 0.0205), limb([X, Y, Z], [X + 0.001, Y - 0.018, Z - 0.004], 0.0178, 0.013)), fingers = [0, 1, 2, 3].map(i => { const z = Z - 0.0215 + i * 0.0104, l = [0.9, 1, 0.95, 0.75][i]; return blend(0.002, limb([X + 0.003, Y - 0.042, z], [X + 0.0015, Y - 0.042 - 0.0155 * l, z - 0.001], 0.0061, 0.0057), limb([X + 0.0015, Y - 0.042 - 0.0155 * l, z - 0.001], [X - 0.0065, Y - 0.043 - 0.027 * l, z - 0.001], 0.0057, 0.005)); }), thumb = blend(0.003, limb([X - 0.002, Y - 0.017, Z - 0.02], [X - 0.0045, Y - 0.035, Z - 0.0315], 0.0072, 0.006), limb([X - 0.0045, Y - 0.035, Z - 0.0315], [X - 0.007, Y - 0.047, Z - 0.0335], 0.006, 0.0052));
  return (x, y, z) => { let f = 1; for (const g of fingers) f = soft(f, g(x, y, z), 0.0014); return soft(soft(palm(x, y, z), f, 0.006), thumb(x, y, z), 0.005); };
}

// ---- meshes ----
class Figure { // gathers parts by material, each vertex tied to one or two bones
  constructor() { this.drop = 0; this.parts = MATS.map(() => ({ p: [], n: [], c: [], b: [], w: [], i: [] })); }
  put(mat, g, colour, tie, flip = false) { // flip: the same part on the other side of the body
    const q = this.parts[MATS.indexOf(mat)], P = g.attributes.position, N = g.attributes.normal, C = g.attributes.color, base = q.p.length / 3, m = flip ? -1 : 1;
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), c = C ? [C.getX(i), C.getY(i), C.getZ(i)] : typeof colour === 'function' ? colour(x, y, z) : colour, [a, b = a, t = 0] = typeof tie === 'function' ? tie(x * m, y, z) : tie; q.p.push(x * m, y - this.drop, z); q.n.push(N.getX(i) * m, N.getY(i), N.getZ(i)); q.c.push(...c); q.b.push(a, b, 0, 0); q.w.push(1 - t, t, 0, 0); }
    const I = g.index?.array ?? Array.from({ length: P.count }, (_, i) => i); for (let i = 0; i < I.length; i += 3) flip ? q.i.push(base + I[i], base + I[i + 2], base + I[i + 1]) : q.i.push(base + I[i], base + I[i + 1], base + I[i + 2]);
  }
  geometry() {
    const g = new THREE.BufferGeometry(), all = k => this.parts.flatMap(q => q[k]), idx = []; let base = 0;
    this.parts.forEach((q, m) => { g.addGroup(idx.length, q.i.length, m); for (const i of q.i) idx.push(base + i); base += q.p.length / 3; });
    g.setAttribute('position', new THREE.Float32BufferAttribute(all('p'), 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(all('n'), 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(all('c'), 3)); g.setAttribute('aGlow', new THREE.BufferAttribute(new Float32Array(base), 1)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(all('b'), 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(all('w'), 4)); g.setIndex(idx); return g;
  }
}
const rand = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
// One lock of hair lying along `pts`, flat, widest a third of the way along.
function lock(pts, f, wide) {
  const P = [], N = [], I = [], n = pts.length; pts.forEach((p, i) => { const up = slope(f, ...p), a = pts[Math.min(n - 1, i + 1)], b = pts[Math.max(0, i - 1)], d = a.map((v, k) => v - b[k]), s = [up[1] * d[2] - up[2] * d[1], up[2] * d[0] - up[0] * d[2], up[0] * d[1] - up[1] * d[0]], l = Math.hypot(...s) || 1, t = i / (n - 1), w = wide * (t < 0.35 ? 0.65 + t : 1 - ((t - 0.35) / 0.65) ** 2.2 * 0.94);
    for (const [u, v] of [[-1, -0.25], [0, 0.62], [1, -0.25]]) { P.push(...p.map((q, k) => q + s[k] / l * u * w + up[k] * v * w)); const m = up.map((q, k) => q + s[k] / l * u * 0.9), e = Math.hypot(...m); N.push(...m.map(q => q / e)); } });
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < 2; k++) { const a = i * 3 + k, b = a + 1, c = a + 3, d = c + 1; I.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I); return g;
}
function hair(fig, detail) {
  const cap = (x, y, z) => Math.max(skull(x, y, z) - 0.0018 - 0.0045 * ease(0.895, 0.945, y), (hairEdge(x, z) + 0.004 - y) * 0.7); fig.put('hair', sculpt(cap, [[-0.09, 0.82, -0.07], [0.09, 0.98, 0.135]], 0.0035 / Math.sqrt(detail)), HAIR.map(v => v * 0.8), [B.head]);
  const r = rand(7), crown = [0.008, 0.955, 0.068], count = Math.round(2600 * detail);
  for (let i = 0; i < count; i++) { // roots spread evenly over the head, each lock combed away from the crown
    const up = 1 - 1.75 * (i + 0.5) / count, a = i * 2.39996 + r() * 0.5, q = Math.sqrt(1 - up * up); let p = settle(skull, [Math.cos(a) * q * 0.0715, 0.886 + up * 0.074, 0.034 + Math.sin(a) * q * 0.083], 0.003, 2); const e = hairEdge(p[0], p[2]), over = p[1] - e; if (over < 0.002) continue;
    const full = ease(0, 0.03, over) * (0.25 + 0.75 * Math.max(ease(0.9, 0.945, p[1]), ease(0.0, -0.03, p[2]))), front = p[2] < 0.0 ? 1 : 0, len = (0.009 + 0.024 * full + 0.006 * front * full) * (0.8 + 0.4 * r()), sway = (r() - 0.5) * 0.9, pts = [p], lift = 0.0022 + 0.006 * full * full + r() * 0.0025;
    for (let k = 1; k <= 5; k++) { const n = slope(skull, ...p); let d = p.map((v, j) => v - crown[j]); d = [d[0] - d[2] * 0.25, d[1], d[2] + d[0] * 0.25]; d[2] -= p[2] < 0.03 ? 0.03 : 0.01; d[0] += sway * 0.006; const s = d[0] * n[0] + d[1] * n[1] + d[2] * n[2]; d = d.map((v, j) => v - n[j] * s); let l = Math.hypot(...d) || 1; d = d.map(v => v / l); const side = [n[1] * d[2] - n[2] * d[1], n[2] * d[0] - n[0] * d[2], n[0] * d[1] - n[1] * d[0]], t = k / 5; p = settle(skull, p.map((v, j) => v + (d[j] + side[j] * sway) * len / 5), 0.0025 + lift * Math.sin(Math.PI * Math.min(1, t * 0.8 + 0.1)), 1); pts.push(p); }
    const shade = 0.75 + r() * 0.75; fig.put('hair', lock(pts, skull, (0.0019 + 0.0011 * r()) * (0.6 + 0.4 * full) / detail ** 0.5), HAIR.map(v => v * shade), [B.head]);
  }
}
function eyes(fig) {
  const front = (x, y) => frontOf(headShape, x, y), R = 0.0152, X = 0.0285, Y = 0.8505, Z = front(X, Y) + R - 0.0052, turn = 0.13, WHITE = rgb('#f3efea'), IRIS = rgb('#3a2114');
  const ringed = [[0, 0.24, () => rgb('#060404')], [0.24, 0.5, t => mix(IRIS, rgb('#5d3820'), t)], [0.5, 0.545, () => rgb('#160c08')], [0.545, 1.75, t => mix(WHITE, rgb('#e3cfc4'), t * 0.8)]], place = g => g.rotateY(-turn).translate(X, Y, Z);
  for (const s of [false, true]) {
    for (const [a, b, c] of ringed) { const g = new THREE.SphereGeometry(R, 40, 8, 0, Math.PI * 2, a, b - a), n = g.attributes.position, col = []; for (let i = 0; i < n.count; i++) col.push(...c((Math.acos(clamp(n.getY(i) / R, -1, 1)) - a) / (b - a))); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); fig.put('eye', place(g.rotateX(-Math.PI / 2)), null, [B.head], s); }
    const spark = new THREE.SphereGeometry(0.0012, 10, 8).scale(1, 1, 0.4).translate(-0.0026, 0.0034, -R * 0.965); fig.put('eye', place(spark), [1.6, 1.6, 1.6], [B.head], s);
    // lids: slices of a slightly larger ball, with a dark lash line along the upper one
    const lid = (from, to, tilt) => new THREE.SphereGeometry(R * 1.055, 36, 14, 0, Math.PI * 2, from, to - from).rotateX(tilt); fig.put('skin', place(lid(0, 0.8, -0.1)), mix(TONE, ROSE, 0.25), [B.head], s); fig.put('skin', place(lid(2.12, Math.PI, 0.06)), mix(TONE, ROSE, 0.2), [B.head], s);
    const lash = new THREE.TorusGeometry(R * 1.055 * Math.sin(0.8), 0.0009, 6, 40, Math.PI * 0.8).rotateZ(Math.PI * 1.1).rotateX(Math.PI / 2).translate(0, R * 1.055 * Math.cos(0.8), 0); lash.rotateX(-0.1); fig.put('hair', place(lash), HAIR.map(v => v * 0.6), [B.head], s);
    // brow: short strokes along a gentle arch
    const r = rand(31); for (let i = 0; i < 34; i++) { const t = i / 33, bx = 0.0135 + t * 0.0285 + (r() - 0.5) * 0.001, by = 0.8785 + 0.0032 * Math.sin(t * 2.6) - 0.0036 * t + (r() - 0.5) * 0.0026 * (1 - t * 0.6), pts = [0, 1, 2].map(k => settle(headShape, [bx + k * 0.0023, by + k * 0.0008 * (0.5 - t * 1.4), front(bx, by)], 0.0004 + 0.0003 * k, 2)); fig.put('hair', lock(pts, headShape, 0.0011 * (1.15 - 0.5 * t)), HAIR.map(v => v * 1.5), [B.head], s); }
  }
}

const cache = {};
export function kidGeometry(pose = 'ride', detail = 1) { // detail 1 for the lobby, less for the copy that is ridden
  const key = pose + detail; if (cache[key]) return cache[key]; const fig = new Figure(), h = 0.0047 / Math.sqrt(detail), A = ARMS[pose], shirt = shirtShape(A, detail >= 0.5), arm = armShape(A), hand = handShape(pose);
  const sided = (x, l, r) => x < 0 ? l : r, thigh = (x, y) => [B.body, sided(x, B.thighL, B.thighR), ease(0.43, 0.352, y) * ease(0, 0.02, Math.abs(x))], knee = (x, y) => y > 0.3 ? thigh(x, y) : [sided(x, B.thighL, B.thighR), sided(x, B.shinL, B.shinR), ease(0.285, 0.222, y)], v = A.wrist.map((q, i) => q - A.elbow[i]), len = Math.hypot(...v), elbow = (x, y, z) => { const t = ((Math.abs(x) - A.elbow[0]) * v[0] + (y - A.elbow[1]) * v[1] + (z - A.elbow[2]) * v[2]) / len; return [sided(x, B.armL, B.armR), sided(x, B.foreL, B.foreR), pose === 'stand' ? ease(-0.022, 0.022, t) : 1]; };
  fig.drop = 0.012; fig.put('skin', sculpt(headShape, [[-0.092, 0.7, -0.085], [0.092, 0.97, 0.125]], h * (detail < 0.5 ? 0.6 : 0.42)), headColour, (x, y) => [B.body, B.head, ease(0.735, 0.785, y)]); eyes(fig); hair(fig, detail); fig.drop = 0; // the head sits a little lower than it was sculpted
  fig.put('cloth', sculpt(shirt.shape, [[-0.2, 0.4, -0.07], [0.2, 0.765, 0.135]], h), SHIRT, (x, y, z) => [B.body, sided(x, B.armL, B.armR), shirt.share(x, y, z)]);
  collar(fig, detail < 0.5 ? 40 : 240, detail < 0.5 ? 5 : 10);
  fig.put('cloth', sculpt(shortsShape, [[-0.118, 0.318, -0.05], [0.118, 0.445, 0.125]], h), RED, thigh); trims(fig, thigh, detail < 0.5 ? 18 : 36);
  const lo = A.elbow.map((q, i) => Math.min(q, A.wrist[i], A.shoulder[i]) - 0.035), hi = A.elbow.map((q, i) => Math.max(q, A.wrist[i], A.shoulder[i]) + 0.035), limbS = sculpt(blend(0.008, arm, hand), [lo.map((q, i) => pose === 'ride' ? q - [0.02, 0, 0.045][i] : q - [0, 0.06, 0.02][i]), hi], h * 0.56), legS = sculpt(legShape, [[-0.01, 0.07, -0.02], [0.1, 0.43, 0.1]], h * 0.9), up = sculpt(upper, [[0.0, 0.055, -0.09], [0.076, 0.125, 0.082]], h * 0.7), so = sculpt(sole, [[0.0, 0.05, -0.09], [0.076, 0.08, 0.084]], h * 0.6);
  for (const s of [false, true]) { fig.put('skin', limbS, TONE, elbow, s); fig.put('skin', legS, legColour, knee, s); const shoe = [s ? B.shinL : B.shinR]; fig.put('cloth', up, BLUE, shoe, s); fig.put('cloth', so, SOLE, shoe, s); }
  { // printed label by the hem
    const P = [], N = [], C = [], I = [], nx = 24, ny = 9; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const x = 0.088 - i / nx * 0.036, y = 0.427 + j / ny * 0.016, p = settle(shirt.shape, [x, y, -0.045], 0.0007, 4); P.push(...p); N.push(...slope(shirt.shape, ...p)); const ink = j > 2 && j < 7 && i > 1 && i < nx - 1 && (i % 5 < 3) && !(j % 2 && i % 3 === 1); C.push(...(ink ? rgb('#e8f1fa') : rgb('#5c9fd8'))); }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; I.push(a, b, c, b, d, c); } const g = new THREE.BufferGeometry(); for (const [n, q] of [['position', P], ['normal', N], ['color', C]]) g.setAttribute(n, new THREE.Float32BufferAttribute(q, 3)); g.setIndex(I); fig.put('cloth', g, null, [B.body]);
  }
  return cache[key] = fig.geometry();
}

// The figure with its bones. Turn `bones[name].rotation` to move it.
export function makeKid(pose = 'ride', detail = 1) {
  const S = THREE.MeshStandardMaterial, mats = [townMaterial(S, { roughness: 0.58 }, 'skin'), townMaterial(S, { roughness: 0.9 }), townMaterial(S, { roughness: 0.42, side: THREE.DoubleSide }), townMaterial(S, { roughness: 0.08 })], mesh = new THREE.SkinnedMesh(kidGeometry(pose, detail), mats), J = JOINTS(pose), bones = {};
  const list = BONES.map((n, i) => { const b = new THREE.Bone(), p = PARENT[i]; b.name = n; b.position.set(...J[i].map((v, k) => v - (p < 0 ? 0 : J[p][k]))); bones[n] = b; if (p >= 0) bones[BONES[p]].add(b); return b; });
  mesh.add(list[0]); mesh.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(list)); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.name = 'person'; const root = new THREE.Group(); root.add(mesh); root.name = 'rider'; if (pose === 'stand') mesh.position.y = -DECK; const at = Object.fromEntries(BONES.map((n, i) => [n, new THREE.Vector3(...J[i])])), rig = { bones, J: at, hips: 'body', head: 'head', level: { o: mesh, y: -DECK }, ankle: s => new THREE.Vector3(s === 'R' ? ANKLE[0] : -ANKLE[0], ANKLE[1], ANKLE[2]), ground: ANKLE[1] - DECK, toe: -0.105, heel: 0.025, leg: 0.3 }; return { root, mesh, bones, mats, rig };
}

// Walking, jogging and running: `far` is the angle of the stride, `much` 0 standing still to 1 moving, `run` 0 walking to 1 running.
export function walk({ bones: b, mesh }, far, much, pose = 'stand', run = 0) {
  const s = Math.sin(far), c = Math.cos(far), swing = (0.72 + 0.26 * run) * much, side = (n, k, q) => { b['thigh' + n].rotation.x = k * swing + (0.1 + 0.18 * run) * much; b['shin' + n].rotation.x = -much * (0.12 + 0.12 * run + (1.05 + 0.6 * run) * Math.max(0, q) ** 1.5); b['arm' + n].rotation.set(-k * (0.75 + 0.2 * run) * much, 0, 0); b['fore' + n].rotation.set(much * (0.75 + 0.7 * run - k * 0.25), 0, 0); };
  side('L', s, c); side('R', -s, -c); mesh.position.y = (pose === 'stand' ? -DECK : 0) - 0.012 * much + 0.016 * much * Math.abs(c) * (1 - run) + 0.035 * run * s * s; b.body.rotation.x = -(0.1 + 0.12 * run) * much; b.body.rotation.y = -0.07 * much * s; b.head.rotation.x = (0.07 + 0.1 * run) * much; b.head.rotation.y = 0.07 * much * s;
}
