// The kid's hair: a dark layer on the scalp, and over it curved cards, each a painted lock of hair that thins out to see-through tips.
// Every card follows the way the hair is combed, from the whorl at the back of the head all the way to the hairline, so that no ends show in between.
// The locks are painted by tools/paint-kid-hair.py. Lengths are in metres.
import * as THREE from 'three';
import { townMaterial } from './build.js';
import { clamp, ease, settle, slope } from './sculpt.js';

// By the way a point faces, in degrees: where the hair grows from (the same as in tools/sculpt-kid-head.py), and how far down its tips hang. TIPS runs from the kid's right ear (-180) over the face to the left one: a fringe, a gap over the left eye, sideburns, round the ears and down to the nape
const LINE = [[0, 0.9285], [20, 0.9275], [34, 0.921], [47, 0.911], [57, 0.899], [68, 0.88], [78, 0.856], [88, 0.864], [102, 0.868], [116, 0.842], [130, 0.824], [150, 0.814], [180, 0.812]];
const TIPS = [[-180, 0.808], [-165, 0.809], [-150, 0.81], [-130, 0.8105], [-116, 0.811], [-108, 0.828], [-101, 0.866], [-87, 0.866], [-80, 0.854], [-72, 0.846], [-65, 0.873], [-57, 0.890], [-46, 0.908], [-38, 0.917], [-28, 0.9215], [-14, 0.92], [0, 0.921], [10, 0.925], [20, 0.9305], [26, 0.927], [34, 0.9205], [46, 0.903], [57, 0.890], [65, 0.873], [72, 0.846], [80, 0.854], [87, 0.866], [101, 0.866], [108, 0.828], [116, 0.811], [130, 0.8105], [150, 0.81], [165, 0.809], [180, 0.808]];
// The fringe: locks that narrow to a point, swept to both sides of a gap over the left eye, traced from the front view: [where it hangs from x, y, its point x, y, width]
const FRINGE = [[0.0519, 0.9123, 0.0507, 0.8963, 0.0124], [0.0425, 0.9166, 0.0462, 0.9017, 0.0134], [0.0203, 0.9199, 0.0386, 0.8985, 0.0199], [0.0004, 0.9196, 0.0205, 0.9042, 0.0203], [-0.0177, 0.9252, 0.0108, 0.9022, 0.0196], [-0.0345, 0.9252, -0.0429, 0.8963, 0.0153], [-0.0436, 0.9192, -0.0533, 0.8948, 0.0093], [-0.0511, 0.9149, -0.0572, 0.8953, 0.0112]];
const SIDE = [[38, 0.936], [45, 0.917], [52, 0.902], [59, 0.888], [65, 0.874], [68.5, 0.860], [70, 0.846]];
const along = (L, a) => { let i = 0; while (i < L.length - 2 && a > L[i + 1][0]) i++; const [p, q] = [L[i], L[i + 1]]; return p[1] + (q[1] - p[1]) * clamp((a - p[0]) / (q[0] - p[0])); };
const facing = (x, z) => Math.atan2(-x, 0.034 - z) * 180 / Math.PI; // 0 ahead, above 0 on the kid's left
export const hairEdge = (x, z) => along(LINE, Math.abs(facing(x, z)));
// the tips gather into points about a finger wide, and no two hang equally low
const tips = a => { const k = a / 10.5 + 0.35 * Math.sin(a * 0.05), i = Math.round(k), deep = 0.5 + 0.5 * Math.sin(i * 12.9) ** 2; return along(TIPS, a) + 0.0115 * (2 * Math.abs(k - i) - 0.55) * deep * 0.22 + 0.008 * ease(50, 58, Math.abs(a)) * ease(77, 70, Math.abs(a)); }; // in front of the ear the long locks below make the edge
const rand = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647, LOCKS = 8, WHORL = [0.003, 0.9385, 0.093], PART = -0.027;
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = v => { const l = Math.hypot(...v) || 1; return v.map(q => q / l); };
// Which way the hair is combed at p: out of the whorl in a spiral, forwards over the top, down at the sides and the back, and over the forehead to both sides of the gap
function combed(skull, p) {
  const n = slope(skull, ...p), from = p.map((v, j) => v - WHORL[j]), far = Math.hypot(...from), e = unit(from), turn = cross(n, e), spin = 2 * Math.exp(-far / 0.024), ahead = ease(0.045, -0.02, p[2]) * ease(0.062, 0.035, Math.abs(p[0])), low = ease(0.94, 0.895, p[1]) * ease(0.02, 0.05, far);
  const d = e.map((v, j) => v + turn[j] * spin); d[1] -= 1.5 * low * (1 - ahead) + 0.6 * ahead * low; d[2] -= 0.35 * ease(0.93, 0.95, p[1]); d[0] += 0.75 * ahead * Math.tanh((p[0] - PART) / 0.007) * ease(0.95, 0.928, p[1]);
  const s = d[0] * n[0] + d[1] * n[1] + d[2] * n[2]; return [unit(d.map((v, j) => v - n[j] * s)), n];
}
// One card along `pts`, curved round the head across its width
function card(skull, pts, wide, which, shade, bow) {
  const P = [], N = [], C = [], U = [], I = [], n = pts.length, across = [-1, 0, 1];
  pts.forEach((p, i) => { const up = slope(skull, ...p), d = unit(pts[Math.min(n - 1, i + 1)].map((v, k) => v - pts[Math.max(0, i - 1)][k])), s = unit(cross(up, d)), t = i / (n - 1);
    for (const u of across) { const w = wide * (0.55 + 0.45 * ease(0, 0.35, t)) * (1 - 0.15 * t); P.push(...p.map((q, k) => q + s[k] * u * w - up[k] * Math.abs(u) * bow * w)); N.push(...unit(up.map((q, k) => q + s[k] * u * 0.4))); const c = shade * (0.92 + 0.5 * Math.exp(-(((Math.hypot(p[0], p[1] - 0.9385, p[2] - 0.093) - 0.062 - 0.006 * Math.sin(Math.atan2(p[0], p[2] - 0.05) * 9)) / 0.03) ** 2))); C.push(c, c, c); /* a band of light round the head, as far from the crown everywhere */ U.push((which + 0.5 + u * 0.49) / LOCKS, 1 - t); } });
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < 2; k++) { const a = i * 3 + k, b = a + 1, c = a + 3, d = c + 1; I.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); for (const [k, q, m] of [['position', P, 3], ['normal', N, 3], ['color', C, 3], ['uv', U, 2]]) g.setAttribute(k, new THREE.Float32BufferAttribute(q, m)); g.setIndex(I); return g;
}
export function hairCards(skull, detail) { // detail 1 for the lobby, less for the copy that is ridden
  const r = rand(11), low = detail < 0.5, out = [], step = 0.0025, crown = low ? 14 : 60, many = low ? 190 : 430, parts = low ? 7 : 13;
  for (let i = -crown; i < many; i++) { // starting points spread over the head, closest together round the whorl
    const ring = Math.sqrt((Math.max(i, 0) + 0.5) / many), a = i * 2.39996, reach = i < 0 ? 0.0015 + 0.014 * r() : 0.004 + 0.115 * ring, near = reach < 0.034, axis = unit(WHORL.map((v, j) => v - [0, 0.89, 0.0325][j])), s = unit(cross(axis, [1, 0, 0])), q = cross(axis, s), b = reach / 0.071, start = axis.map((v, j) => v * Math.cos(b) + (s[j] * Math.cos(a) + q[j] * Math.sin(a)) * Math.sin(b));
    const root = settle(skull, [start[0] * 0.067, 0.89 + start[1] * 0.07, 0.0325 + start[2] * 0.075], 0, 2); if (root[1] < hairEdge(root[0], root[2]) + 0.004) continue;
    const loose = r(), wisp = loose > 0.94, end = (r() - 0.5) * 0.004, line = [root], bits = near && !low ? 22 : parts; let p = root;
    for (let k = 0; k < 70; k++) { const [e] = combed(skull, p), next = settle(skull, p.map((v, j) => v + e[j] * step), 0, 1); if (next[1] < tips(facing(next[0], next[2])) + end) break; line.push(p = next); }
    for (let k = Math.round(line.length * 0.13 + 1); k > 0; k--) { const [e] = combed(skull, p); line.push(p = settle(skull, p.map((v, j) => v + e[j] * step), 0, 1)); } // a painted lock ends a little before its card does
    if (line.length < 5) continue; const long = line.length - 1, puff = 0.0042 + 0.0022 * loose, path = [];
    for (let k = 0; k <= bits; k++) { const f = k / bits * long, j = Math.min(long - 1, Math.floor(f)), t = k / bits, v = line[j].map((c, h) => c + (line[j + 1][h] - c) * (f - j)), at = v[1] - along(TIPS, facing(v[0], v[2])) + 0.005; path.push(settle(skull, v, 0.0016 + 0.0016 * ease(-0.03, -0.045, v[2]) * ease(0.5, 1, t) + puff * ease(-0.006, 0.03, at) * (0.45 + 0.55 * ease(0, 0.2, t)) + (wisp ? 0.003 * ease(0.3, 0.8, t) : 0), 1)); }
    out.push(card(skull, path, (0.0072 + 0.0035 * r()) * (low ? 1.45 : 1), wisp && !near ? 6 + Math.floor(r() * 2) : near ? 4 + Math.floor(r() * 2) : Math.floor(r() * 4), 0.9 + 0.17 * r(), 0.1));
  }
  const ahead = (x, y) => { let z = -0.09; for (let i = 0; i < 40; i++) z += Math.max(0, skull(x, y, z)) * 0.8 + 1e-5; return [x, y, z]; }; // the point of the head seen from the front at x, y
  for (const [x, y, X, Y, wide] of FRINGE) for (let k = 0; k < (low ? 1 : 3); k++) { const bits = low ? 6 : 12, j = k ? (r() - 0.5) * 0.003 : 0, path = []; for (let i = 0; i <= bits; i++) { const t = i / bits * 2.37 - 1.25, bow = 0.12 * (1 - t) * t * (X - x); path.push(settle(skull, t > 0 ? ahead(x + (X - x) * t + j - bow, y + (Y - y) * (t * 0.9 + 0.1 * t * t) * (1 - 0.06 * k)) : ahead(x + (X - x) * t * 0.75 + j, y - Math.abs(Y - y) * t * 0.95), 0.0036 + 0.0008 * k + 0.0015 * ease(0, -1, t), 2)); } out.push(card(skull, path, wide * (0.56 - 0.06 * k), k % 2, 0.92 + 0.14 * r(), 0.1)); }
  // long locks along the edge of the hair, from the temple down in front of the ear: [angle, height]
  const beside = (a, y) => { const q = a * Math.PI / 180; let f = 0.1; for (let i = 0; i < 30; i++) f -= skull(-Math.sin(q) * f, y, 0.034 - Math.cos(q) * f) * 0.8; return [-Math.sin(q) * f, y, 0.034 - Math.cos(q) * f]; };
  for (const s of [-1, 1]) for (let k = 0; k < (low ? 2 : 6); k++) { const back = (low ? 4 : 2.2) * k, path = SIDE.map(([a, y], i) => settle(skull, beside(s * (a + back * (1 - 0.35 * i / SIDE.length)), y + 0.0006 * back), 0.0034 + 0.0009 * (k % 3), 1)), curve = new THREE.CatmullRomCurve3(path.map(p => new THREE.Vector3(...p))); out.push(card(skull, curve.getSpacedPoints(low ? 6 : 14).map(p => p.toArray()), low ? 0.009 : 0.0066, k % 2, 0.9 + 0.16 * r(), 0.1)); }
  return out;
}

// The tips are see-through: where the picture is smoothed (MSAA) their edges fade, and no sorting is needed.
let painted, ready; const loaded = new Promise(f => ready = f);
const pictures = () => painted ??= (() => { if (typeof document === 'undefined') { ready(); return {}; } let left = 2; const load = url => { const t = new THREE.TextureLoader().load(url, () => --left || ready(), undefined, () => --left || ready()); t.anisotropy = 8; return t; }, map = load(new URL('./kid/hair.webp', import.meta.url).href), normalMap = load(new URL('./kid/hair-n.webp', import.meta.url).href); map.colorSpace = THREE.SRGBColorSpace; return { map, normalMap }; })();
export const loadHair = () => { pictures(); return loaded; };
// The shine lies in a band across the strands, as on real hair. Both sides of a card are lit as the outside, so that the far edge of the head does not turn black
export function hairMaterial(color) {
  const m = townMaterial(THREE.MeshPhysicalMaterial, { color, ...pictures(), normalScale: new THREE.Vector2(0.4, 0.4), roughness: 0.55, anisotropy: 0.45, specularIntensity: 0.05, side: THREE.DoubleSide, alphaTest: 0.3, alphaToCoverage: true }), before = m.onBeforeCompile, key = m.customProgramCacheKey();
  m.onBeforeCompile = (s, r) => { before.call(m, s, r); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0')); }; m.customProgramCacheKey = () => key + 'lock'; return m;
}
