// The kid's face: the head made by tools/sculpt-kid-head.py, and ten expressions, each of which moves its skin: the jaw drops, lids close, brows and cheeks lift.
// Lengths are in metres; `f` is how far forward a point is.
import * as THREE from 'three';
import HEAD from './kid/head.js';
import { clamp, ease } from './sculpt.js';

export const FACES = [['neutral', 'Neutral'], ['joy', 'Joyful'], ['angry', 'Pouting'], ['wow', 'Surprised'], ['sad', 'Sad'], ['silly', 'Silly'], ['firm', 'Determined'], ['yuck', 'Disgusted'], ['sleepy', 'Sleepy'], ['scared', 'Scared']].map(([id, label]) => ({ id, label }));
// jaw: how far the chin drops. wide, up: where the corners of the mouth go. round: lips pushed forward into an O. lift: upper lip up. drop: lower lip down. press: lips together. pout: lower lip forward.
// one: the side whose lid alone goes to `shut`. side: the side whose corner of the mouth goes up, the other hardly does.
// gaze: where the eyes turn with it, left and up, in radians. cheek: up. wrinkle: the nose. inner, outer: the two ends of the brows, up or down. knit: brows together. open: the upper lid, 1 as usual and 0 shut. under: the lower lid, 0 as usual and 1 up to the upper one.
const LOOK = {
  neutral: {}, blink: { open: 0 },
  joy: { jaw: 0.0060, wide: 0.0080, up: 0.0068, lift: 0.0026, cheek: 0.0068, open: 0.98, under: 0.44, inner: 0.003, outer: 0.0026, gaze: [0, -0.05] },
  angry: { wide: -0.0022, up: -0.0032, pout: 0.0042, press: 0.1, inner: -0.0056, outer: 0.0004, knit: 0.0034, open: 0.92, under: 0.06, cheek: 0.001, gaze: [0, -0.07] },
  wow: { jaw: 0.0135, round: 0.0024, lift: 0.0022, drop: 0.0022, inner: 0.0058, outer: 0.006, open: 1.42, under: -0.12, gaze: [0, 0.03] },
  sad: { wide: 0.0012, up: -0.0052, pout: 0.003, lift: 0.0006, inner: 0.005, outer: -0.0024, knit: 0.0026, open: 0.9, under: 0.08, cheek: 0.002, tears: 1, gaze: [0, -0.12] },
  silly: { jaw: 0.0092, wide: 0.0066, up: 0.0046, lift: 0.0012, cheek: 0.0056, open: 1, under: 0.26, inner: 0.0032, outer: 0.0032, tongue: 1, gaze: [0.1, 0.03] },
  firm: { wide: 0.0014, up: 0.0002, press: 0.5, inner: -0.005, outer: 0.0008, knit: 0.003, open: 0.92, under: 0.1, gaze: [0, -0.02] },
  yuck: { jaw: 0.0038, wide: 0.0012, up: -0.0034, lift: 0.0042, drop: 0.0014, wrinkle: 1, cheek: 0.0044, inner: -0.0056, outer: -0.0006, knit: 0.0034, open: 0.78, under: 0.24, gaze: [0.08, -0.06] },
  sleepy: { jaw: 0.0142, round: 0.0026, lift: 0.0026, drop: 0.0024, open: 0, inner: 0.0016, outer: 0.0034, cheek: 0.0016, gaze: [0, -0.28] },
  smile: { wide: 0.0068, up: 0.0062, lift: 0.0006, cheek: 0.0042, open: 0.97, under: 0.2, inner: 0.0014, outer: 0.0014, gaze: [0, -0.02] },
  wink: { wide: 0.0074, up: 0.0066, lift: 0.0008, cheek: 0.0056, open: 1, under: 0.24, inner: 0.0012, outer: 0.0016, one: 1, shut: 0.02 },
  smug: { wide: 0.0046, up: 0.0056, press: 0.3, cheek: 0.0024, open: 0.72, under: 0.16, inner: -0.0014, outer: 0.0038, side: -1, gaze: [0.22, 0] },
  tired: { jaw: 0.0052, up: -0.0022, drop: 0.001, inner: 0.0036, outer: -0.0018, knit: 0.001, open: 0.46, under: 0.1, gaze: [0, -0.16] },
  scared: { jaw: 0.0034, wide: 0.0022, up: -0.0024, lift: 0.0006, drop: 0.0012, inner: 0.0066, outer: -0.0006, knit: 0.0024, open: 1.24, under: 0.02, gaze: [-0.1, 0.05] },
};
const SHAPES = Object.keys(LOOK).filter(n => n !== 'neutral'), [EX, EY, EZ, ER] = HEAD.eye, MW = HEAD.mouth, [EW, HI, LO] = HEAD.eyelid, LINE = 0.8024;
export const EYE = { x: -EX, y: EY, z: EZ, r: ER }, FACE_BONES = ['eyeL', 'eyeR', 'jaw', 'tongue', 'tears'];
// The head was made to an earlier sheet. On the full-body sheet the child is younger: eyes closer together, nose, mouth and chin higher, all of it narrower. Everything on the head passes through here.
export const younger = (x, y, z) => [x - 0.003 * Math.tanh(x / 0.0075), y + 0.0064 * ease(0.8535, 0.8205, y), z];
const JAW = [0, 0.838, 0.03], TONGUE = [0, 0.7945, -0.0214];
export const faceJoints = drop => [[-EYE.x, EY, EZ], [EYE.x, EY, EZ], JAW, TONGUE, [0, EY, EZ]].map(p => { const [x, y, z] = younger(...p); return [x, y - drop, z]; });

// ---- the skin ----
const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)), g = (v, s) => Math.exp(-((v / s) ** 2)), lids = u => { const c = Math.sqrt(Math.max(0, 1 - u * u)), base = 0.0011 * u; return [base + HI * c ** 1.05 * (1 - 0.1 * u), base - LO * c ** 1.2 * (1 + 0.14 * u)]; }; // the edges of the open eye, as in the tool
const mouthLine = x => LINE + 0.0011 * (Math.abs(x) / MW) ** 2.2 - 0.0008 * g(x, 0.0045);
let raw; const decode = () => raw ??= (() => { const at = (k, T) => new T(bytes(HEAD[k]).buffer), p = at('p', Int16Array), P = new Float32Array(p.length); for (let i = 0; i < p.length; i += 3) { P[i] = p[i] / 250000; P[i + 1] = p[i + 1] / 250000 + 0.85; P[i + 2] = p[i + 2] / 250000 + 0.034; } return { P, uv: new THREE.BufferAttribute(at('uv', Uint16Array), 2, true), c: bytes(HEAD.c), from: at('from_', Uint16Array), much: bytes(HEAD.much), I: at('i', Uint16Array) }; })();
function moved(L) { // where every point of the head goes for a look
  const { P, from, much } = decode(), out = P.slice(), { jaw = 0, wide = 0, up: rise = 0, round = 0, lift = 0, drop = 0, press = 0, pout = 0, cheek = 0, wrinkle = 0, inner = 0, outer = 0, knit = 0, open: lid = 1, under = 0, one = 0, shut: closed = 1, side: lop = 0 } = L, [, , a, b, end] = HEAD.loops, own = HEAD.own, n = HEAD.lid;
  for (let i = 0; i < own; i++) {
    const x = P[i * 3], y = P[i * 3 + 1], f = 0.034 - P[i * 3 + 2], X = Math.abs(x), s = x < 0 ? -1 : 1, open = s === one ? closed : lid, up = lop && s !== lop ? rise * 0.15 : rise; if (f < -0.03) continue; let dx = 0, dy = 0, df = 0;
    const d = y - mouthLine(x), low = i >= a && i < end ? i >= b : d < 0, t = Math.min(1, X / MW), past = Math.max(0, X - MW), fwd = ease(-0.025, 0.03, f), arc = Math.sqrt(1 - t * t);
    if (jaw || round || wide || up || lift || drop || press || pout) {
      const k = low ? (0.42 + 0.58 * arc ** 0.8) + (0.58 - 0.58 * arc ** 0.8) * ease(0, 0.018, -d) : 0.42 * ease(0, 1, t) * ease(0.03, 0, d), fall = k * fwd * ease(0.075, 0.03, past); dy -= jaw * fall; df -= jaw * 0.22 * fall; dx -= s * jaw * 0.07 * t * g(past, 0.008) * fwd; // the mouth gets narrower as it opens
      const near = g(past, 0.015) * g(d, 0.017) * fwd, lip = g(d, 0.0125) * g(past, 0.006) * fwd; dx += s * (wide - round * 1.15) * t * near; dy += up * t ** 1.7 * near; df -= Math.max(0, wide) * 0.75 * t ** 2 * near; df += round * 0.55 * (1 - 0.6 * t) * lip;
      if (!low) { dy += (lift * (0.35 + 0.65 * arc) + round * 0.18 * arc) * g(d, 0.013) * g(past, 0.008) * fwd; } else { dy -= drop * (0.3 + 0.7 * arc) * g(d, 0.012) * g(past, 0.008) * fwd; }
      if (press && Math.abs(d) < 0.014) { dy -= d * press * 0.75 * g(d, 0.0085) * g(past, 0.005); df -= press * 0.0022 * g(Math.abs(d) - 0.0035, 0.004) * g(past, 0.004); }
      if (pout) { const q = g(d + 0.0045, 0.0058) * arc ** 0.5 * g(past, 0.002); df += pout * 0.75 * q; dy += pout * (0.55 * g(d + 0.003, 0.008) * (low ? 1 : 0.9) * arc + 0.75 * g(y - 0.785, 0.007) * g(X, 0.016)) * fwd; df += pout * 0.35 * g(y - 0.784, 0.006) * g(X, 0.012); }
      const crease = Math.max(0, wide, lift) * 0.16 + Math.max(0, cheek) * 0.05, lx = 0.0165 + (0.832 - y) * 0.42; if (crease && y < 0.84) df -= crease * g(X - lx - 0.001, 0.0042) * ease(0.797, 0.806, y) * ease(0.836, 0.826, y) * fwd;
    }
    if (cheek) { const q = g(Math.hypot((X - 0.0345) / 1.15, y - 0.8245), 0.0135) * fwd; dy += cheek * 0.62 * q; df += cheek * 0.62 * q; }
    if (wrinkle) { const q = g(Math.hypot(X - 0.0125, (y - 0.829) / 1.3), 0.0075); dy += 0.0026 * q; dx += s * 0.001 * q; for (const [h, m] of [[0.8455, 1], [0.851, 1], [0.8565, 0.8]]) df -= 0.001 * m * g(y - h - X * 0.35, 0.0016) * g(X - 0.004, 0.0062); dy += 0.0015 * g(X, 0.01) * g(y - 0.834, 0.008); }
    if (inner || outer || knit) { const q = ease(0.846, 0.876, y) * ease(0.925, 0.882, y) * ease(1, 1.9, Math.hypot((X - EYE.x) / 0.0135, (y - EY) / 0.0085)) * fwd, e = ease(0.016, 0.04, X); dy += (inner * (1 - e) + outer * e) * q; dx -= s * knit * g(X - 0.0155, 0.0115) * q; df += Math.max(0, -inner) * 0.3 * g(X - 0.014, 0.008) * g(y - 0.871, 0.006); if (knit) df -= knit * 0.42 * g(X - 0.0052, 0.0018) * g(y - 0.8735, 0.0065); if (inner > 0 || outer > 0) for (const h of [0.893, 0.8995, 0.906]) df -= 0.075 * Math.max(inner, outer, 0) * (knit ? 1.5 : 1) * g(y - h - 0.1 * (0.02 - X) * (knit ? 1 : 0), 0.0015) * g(X, 0.024); }
    // the lids slide over the eyeball
    const ex = X - EYE.x, ey = y - EY, u = clamp(ex / EW, -1, 1), off = Math.max(0, Math.abs(ex) - EW), [hi, lo] = lids(u), shut = lo + (hi - lo) * 0.1, upper = i < a ? (i % (2 * n)) <= n : ey > (hi + lo) / 2; let eye = 0;
    if (Math.abs(ex) < 0.024 && Math.abs(ey) < 0.02 && f > 0) { const side = g(off, 0.005); eye = upper ? ((shut + (hi - shut) * open) - hi) * (1 - ease(0, open > 1 ? 0.014 : 0.0105, ey - hi)) * side : under * (hi - lo) * 0.55 * (1 - ease(0, 0.0095, lo - ey)) * side; }
    if (i < a) { dx = dy = df = 0; } const ny = ey + dy + eye, nx = ex + s * dx, r = ER + 0.0011, beyond = Math.max(1, Math.hypot(nx / (EW + 0.0008), (ny - 0.0006) / (ny > 0.0006 ? HI : LO + 0.0006))), q = r * r - (nx * nx + ny * ny) / beyond ** 2; /* beyond the lids the skin keeps the height of their edge, as in the tool */ let F = f + df; if (q > 0 && f > 0.03 && Math.abs(nx) < 0.0145) { const ball = 0.034 - EZ + Math.sqrt(q) + 0.0062 * ease(-0.001, -0.0140, nx); if (i < a || eye) F = i < a ? ball : F + (Math.max(F, ball) + Math.max(0, 0.0016 - Math.abs(ball - F)) ** 2 / 0.0064 - F) * Math.min(1, Math.abs(eye) / 0.002) * (1 - ease(0.0128, 0.0145, Math.abs(nx))); }
    if (open < 1 && ey > 0.001 && Math.abs(ex) < 0.018) F += 0.001 * (1 - open) * ease(0.017, 0.009, Math.abs(ex)) * (0.3 + 0.7 * ease(-0.014, -0.003, ex)) * g(Math.hypot(ex / 0.0135, (ey - 0.0006) / HI) - 1.52, 0.19);
    out[i * 3] += dx; out[i * 3 + 1] += dy + eye; out[i * 3 + 2] = 0.034 - F;
  }
  const row = 2 * n + 2 * (n - 1); for (let j = 0; j < from.length; j++) { const i = own + j, k = from[j], m = much[j] / 100; for (let q = 0; q < 3; q++) out[i * 3 + q] += (out[k * 3 + q] - P[k * 3 + q]) * m; if (j < 2 * row && j % row >= 3 * n - 1) { const c = clamp(1 - (P[k * 3] * one > 0 ? closed : lid)); out[i * 3 + 1] -= 0.0012 * c; out[i * 3 + 2] += 0.0002 * c; } } // the lashes turn down with the lid
  return out;
}
const normals = P => { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(P, 3)); q.setIndex(new THREE.BufferAttribute(decode().I, 1)); q.computeVertexNormals(); const N = q.attributes.normal.array, n = HEAD.lid, row = 4 * n - 2; for (let j = 0; j < 2 * row; j++) if (j % row >= 2 * n) { const i = HEAD.own + j; N[i * 3] = 0; N[i * 3 + 1] = -0.5; N[i * 3 + 2] = -0.85; } return N; };
let skin; export function headGeometry(drop) {
  if (skin) return skin; const { P: made, uv, c, I } = decode(), young = a => { const b = a.slice(); for (let i = 0; i < b.length; i += 3) b.set(younger(b[i], b[i + 1], b[i + 2]), i); return b; }, P = young(made), N = normals(P), G = new THREE.BufferGeometry(), less = (a, b) => a.map((v, i) => v - b[i]), linear = new Float32Array(c.length); for (let i = 0; i < c.length; i++) linear[i] = (c[i] / 255) ** 2.2;
  G.setAttribute('position', new THREE.BufferAttribute(P, 3)); G.setAttribute('normal', new THREE.BufferAttribute(N, 3)); G.setAttribute('uv', uv); G.setAttribute('color', new THREE.BufferAttribute(linear, 3)); G.setAttribute('aGlow', new THREE.BufferAttribute(new Float32Array(HEAD.n), 1)); G.setIndex(new THREE.BufferAttribute(I, 1)); G.morphTargetsRelative = true; G.morphAttributes = { position: [], normal: [] };
  for (const id of SHAPES) { const q = young(moved(LOOK[id])), b = new THREE.BufferAttribute(less(q, P), 3); b.name = id; G.morphAttributes.position.push(b); G.morphAttributes.normal.push(new THREE.BufferAttribute(less(normals(q), N), 3)); }
  return skin = G;
}

// The cornea adds only what it mirrors, so that the iris behind it stays dark
export const corneaMaterial = () => new THREE.MeshPhysicalMaterial({ color: 0x000000, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, roughness: 0.05, ior: 1.4, specularIntensity: 0.3, clearcoat: 0.35, clearcoatRoughness: 0.04 });
// ---- eyeballs, teeth, tongue and tears ----
const col = hex => new THREE.Color(hex).toArray(), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), TAU = Math.PI * 2;
export function buildInside(fig, bone, fine = true) {
  const M = fine ? 80 : 32, L = fine ? 52 : 25;
  const WHITE = col('#c2b6ad'), EDGE = col('#d9b3a4'), IRIS = col('#26140b'), LIGHT = col('#4c2b19'), BLACK = col('#050303'), iris = 0.48, pupil = 0.205;
  for (const s of [false, true]) { const tie = [bone(s ? 'eyeL' : 'eyeR')]; // two shells: the white with a sunken iris, and the clear cornea that bulges in front of it
    const shell = (at, paint) => { const q = new THREE.SphereGeometry(ER, M, L, 0, TAU, 0, 1.75), p = q.attributes.position, C = []; for (let i = 0; i < p.count; i++) { const A = i % (M + 1) / M * TAU, j = Math.floor(i / (M + 1)) / L, a = j < 0.68 ? j / 0.68 * 0.5 : 0.5 + (j - 0.68) / 0.32 * 1.25, R = ER * at(a); p.setXYZ(i, Math.sin(a) * Math.cos(A) * R, Math.sin(a) * Math.sin(A) * R, -Math.cos(a) * R); C.push(...paint(a, A, Math.sin(a) * Math.sin(A) * R)); } // denser rings near the iris
      const I = q.index.array; for (let i = 0; i < I.length; i += 3) [I[i], I[i + 1]] = [I[i + 1], I[i]]; q.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); q.computeVertexNormals(); const N = q.attributes.normal; for (let j = 0; j <= L; j++) for (const [k, l] of [[0, M], [M, 0]]) if (k < l) { const a = j * (M + 1), v = [0, 1, 2].map(c => N.getComponent(a, c) + N.getComponent(a + M, c)), m = Math.hypot(...v) || 1; for (const e of [a, a + M]) N.setXYZ(e, v[0] / m, v[1] / m, v[2] / m); } if (N.getZ((M + 1) * (L >> 1)) > 0) for (let i = 0; i < N.array.length; i++) N.array[i] *= -1; for (let i = 0; i <= M; i++) N.setXYZ(i, 0, 0, -1); return q.translate(EYE.x, EY, EZ); };
    fig.put('eye', shell(a => 1 - 0.022 * ease(iris + 0.01, iris - 0.07, a), (a, A, y) => { const t = clamp((a - pupil) / (iris - pupil)), ray = 0.5 + 0.5 * Math.sin(A * 23 + 3 * Math.sin(A * 7)) * Math.sin(A * 41 + 1), below = 0.5 - 0.5 * Math.sin(A); let c = mix(IRIS, LIGHT, ease(0, 0.5, t) * ease(1, 0.55, t) * (0.25 + 0.75 * below) * (0.55 + 0.45 * ray)); c = mix(c, BLACK, Math.max(ease(pupil + 0.02, pupil - 0.02, a), 0.85 * ease(iris - 0.1, iris, a))); c = mix(c, mix(WHITE, EDGE, 0.75 * ease(0.62, 1.0, a)), ease(iris - 0.02, iris + 0.045, a));
      const shade = (1 - 0.68 * ease(-0.001, HI - 0.0004, y) - 0.15 * ease(-0.003, -0.0055, y)) * (1 - 0.45 * ease(0.55, 0.95, a)); return c.map(v => v * shade); }), null, tie, s); // the lids and lashes throw a shadow on it
    fig.put('clear', shell(a => 1.006 + 0.022 * ease(iris * 1.15, iris * 0.45, a), () => [1, 1, 1]), null, tie, s);
    fig.put('eye', new THREE.SphereGeometry(0.00105, 12, 9).scale(1, 1.15, 0.25).translate(EYE.x + (s ? 0.0021 : -0.0021), EY + 0.0026, EZ - ER * 1.0), [1.3, 1.3, 1.3], tie, s); // the sky, mirrored in the eye, also where there is no sky to mirror
  }
  const TEETH = col('#efe8da'), GUM = col('#b5605c'), arch = a => [Math.sin(a) * 0.0174, -0.0172 - Math.cos(a) * 0.0195 + 0.001]; // the two rows
  for (const top of [true, false]) { const P = [], C = [], I = [], nu = fine ? 72 : 60, nv = fine ? 7 : 4, Y = top ? 0.801 : 0.8003, h = top ? 0.0072 : -0.0046;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const a = (i / nu * 2 - 1) * 1.35, w = i / nu * (top ? 10 : 12), q = (w % 1 + 1) % 1 - 0.5, v = j / nv, round = Math.sqrt(Math.max(0, 1 - (2 * q) ** 2)), [x, z] = arch(a), out = 0.0009 * round * ease(0, 0.25, v) * ease(1.3, 0.5, v) + (top ? 0.0007 : 0); P.push(x + Math.sin(a) * out, Y + h * (v - 0.10 * (1 - round) * -1 * (1 - v)) + (top ? 0.0007 : -0.0005) * (1 - round) * (1 - v), z - Math.cos(a) * out); const c = mix(mix(TEETH, col('#7a4238'), 0.55 * ease(0.43, 0.5, Math.abs(q))), GUM, ease(0.72, 0.9, v + 0.12 * (1 - round))); C.push(...c.map(k => k * (1 - 0.5 * ease(0.5, 1.2, Math.abs(a))))); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; top ? I.push(a, c, b, b, c, d) : I.push(a, b, c, b, d, c); } const t = new THREE.BufferGeometry(); t.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); t.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); t.setIndex(I); t.computeVertexNormals(); fig.put('eye', t, null, [bone(top ? 'head' : 'jaw')]); }
  const T = new THREE.SphereGeometry(1, 28, 20), Q = T.attributes.position, K = [], A = col('#c9696a'), D = col('#8d3a3c'); for (let i = 0; i < Q.count; i++) { const x = Q.getX(i), y = Q.getY(i), z = Q.getZ(i), groove = 0.0013 * g(x, 0.22) * (y > 0 ? 1 : 0) * ease(1, 0.6, -z); Q.setXYZ(i, x * 0.0112 * (1 - 0.1 * z * z), 0.7965 + y * 0.0030 - groove, -0.0202 + z * 0.0145); K.push(...mix(A, D, 0.55 * ease(-0.2, 0.8, z) + groove * 260)); } T.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); T.computeVertexNormals(); fig.put('eye', T, null, [bone('tongue')]);
  const sad = moved(LOOK.sad), on = (x, y) => { let best = 9, z = 0; for (let i = 0; i < HEAD.own * 3; i += 3) { const d = Math.hypot(sad[i] - x, sad[i + 1] - y); if (sad[i + 2] < 0 && d < best) { best = d; z = sad[i + 2]; } } return z; };
  for (const [x, y, r] of [[0.0325, 0.8445, 0.0011], [0.0352, 0.8335, 0.0014], [0.0345, 0.8235, 0.0017]]) for (const s of [-1, 1]) { const z = on(x, y); fig.put('eye', new THREE.SphereGeometry(r, 12, 9).scale(0.8, 1.5, 0.45).translate(s * x, y, z), [0.52, 0.36, 0.28], [bone('tears')]); }
}

// Puts on an expression, easing over from the last one. It blinks and looks about by itself.
export function makeFace(mesh, bones, J) {
  const seen = Object.fromEntries(SHAPES.map(n => [n, 0])); let t = 0, id = 'neutral', next = 2.4, look = [0, 0], along = [0, 0], to = [0, 0], turn = 1.5, still = false, tears = 0, out = 0;
  const show = () => { const shut = still ? 0 : Math.max(0, 1 - Math.abs(t - next - 0.08) / 0.08), closed = seen.sleepy; let jaw = 0; along = [0, 0]; SHAPES.forEach((n, i) => { const breath = n === 'sleepy' && !still ? 0.94 + 0.06 * Math.sin(t * 1.6) : 1; mesh.morphTargetInfluences[i] = n === 'blink' ? shut * (1 - closed) : seen[n] * breath; jaw += (LOOK[n].jaw ?? 0) * mesh.morphTargetInfluences[i]; (LOOK[n].gaze ?? []).forEach((v, k) => along[k] += v * mesh.morphTargetInfluences[i]); });
    bones.jaw.position.set(J.jaw.x - J.head.x, J.jaw.y - J.head.y - jaw * 0.95, J.jaw.z - J.head.z + jaw * 0.2); bones.tongue.position.set(0, J.tongue.y - J.head.y - jaw * 0.85 + 0.0040 * out, J.tongue.z - J.head.z - 0.0235 * out); bones.tongue.rotation.x = -0.62 * out; bones.tongue.scale.set(1 + 0.12 * out, 1, 1 + 0.2 * out);
    for (const [e, d] of [['eyeL', 1], ['eyeR', -1]]) bones[e].rotation.set(look[1] + along[1], look[0] + along[0] - d * 0.015 + d * 0.045, 0); bones.tears.scale.setScalar(Math.max(1e-4, tears)); bones.tears.position.y = J.tears.y - J.head.y - 0.003 * ((t * 0.5) % 1) * tears; };
  show();
  return { get id() { return id; }, still(v = true) { still = v; look = [0, 0]; show(); }, shown: () => ({ ...seen }), wear(want, dt = 1) { id = LOOK[want] && want !== 'blink' ? want : 'neutral'; t += dt; if (t > next + 0.16) next = t + 1.8 + (t * 7.3 % 1) * 3; if (t > turn) { turn = t + 1 + (t * 5.7 % 1) * 2.6; const a = t * 12.9898 % 1, b = t * 7.233 % 1; to = b < 0.45 ? [0, 0] : [(a - 0.5) * 0.3, (b - 0.7) * 0.16]; }
    const k = 1 - Math.exp(-dt * 11), q = 1 - Math.exp(-dt * 30); look = look.map((v, i) => v + ((still ? 0 : to[i]) - v) * q); for (const n of SHAPES) if (n !== 'blink') { seen[n] += ((n === id ? 1 : 0) - seen[n]) * k; if (seen[n] < 1e-3 && n !== id) seen[n] = 0; } tears += ((LOOK[id].tears ?? 0) - tears) * k; out += ((LOOK[id].tongue ?? 0) - out) * k; show(); } };
}
