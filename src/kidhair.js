// The kid's hair: a dark layer on the scalp, and over it some hundred curved cards, each a painted lock of hair that thins out to see-through tips.
// The locks are painted by tools/paint-kid-hair.py. Lengths are in metres.
import * as THREE from 'three';
import { townMaterial } from './build.js';
import { clamp, ease, settle, slope } from './sculpt.js';

// Hairline, by the way a point faces: across the forehead, a sideburn, up over the ears and down to the nape; the same as in tools/sculpt-kid-head.py
const LINE = [[0, 0.9235], [20, 0.921], [34, 0.915], [46, 0.906], [58, 0.893], [68, 0.872], [76, 0.852], [84, 0.868], [100, 0.874], [114, 0.853], [130, 0.828], [150, 0.812], [180, 0.808]];
export const hairEdge = (x, z) => { const a = Math.atan2(Math.abs(x), 0.034 - z) * 180 / Math.PI; let i = 0; while (i < LINE.length - 2 && a > LINE[i + 1][0]) i++; const [p, q] = [LINE[i], LINE[i + 1]]; return p[1] + (q[1] - p[1]) * clamp((a - p[0]) / (q[0] - p[0])); };
const rand = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647, LOCKS = 8, CROWN = [0.012, 0.955, 0.07];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = v => { const l = Math.hypot(...v) || 1; return v.map(q => q / l); };
// Which way the hair is combed at p: from the crown outwards, forwards on top and to one side over the forehead, down at the sides
function combed(skull, p) {
  const n = slope(skull, ...p), ahead = ease(0.07, 0, p[2]), top = ease(0.895, 0.935, p[1]), d = unit(p.map((v, j) => v - CROWN[j])), e = [d[0] + d[2] * 0.3, d[1], d[2] - d[0] * 0.3]; e[2] -= 0.6 * top + 0.3 * ahead; e[0] -= (0.7 * ahead + 0.25 * top) * ease(0.06, 0.02, Math.abs(p[0])); e[1] -= 0.55 * (1 - top);
  const s = e[0] * n[0] + e[1] * n[1] + e[2] * n[2]; return [unit(e.map((v, j) => v - n[j] * s)), n];
}
// One card along `pts`, curved round the head across its width
function card(skull, pts, wide, which, shade, bow) {
  const P = [], N = [], C = [], U = [], I = [], n = pts.length, across = [-1, 0, 1];
  pts.forEach((p, i) => { const up = slope(skull, ...p), d = unit(pts[Math.min(n - 1, i + 1)].map((v, k) => v - pts[Math.max(0, i - 1)][k])), s = unit(cross(up, d)), t = i / (n - 1);
    for (const u of across) { const w = wide * (1 - 0.25 * t); P.push(...p.map((q, k) => q + s[k] * u * w - up[k] * Math.abs(u) * bow * w)); N.push(...unit(up.map((q, k) => q + s[k] * u * 0.45 + d[k] * 0.18 * (t - 0.3)))); C.push(shade, shade, shade); U.push((which + 0.5 + u * 0.49) / LOCKS, 1 - t); } });
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < 2; k++) { const a = i * 3 + k, b = a + 1, c = a + 3, d = c + 1; I.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); for (const [k, q, m] of [['position', P, 3], ['normal', N, 3], ['color', C, 3], ['uv', U, 2]]) g.setAttribute(k, new THREE.Float32BufferAttribute(q, m)); g.setIndex(I); return g;
}
export function hairCards(skull, detail) { // detail 1 for the lobby, less for the copy that is ridden
  const r = rand(11), low = detail < 0.5, out = [], steps = low ? 5 : 8, many = low ? 330 : 620;
  for (let i = 0; i < many; i++) { // roots spread evenly over the head
    const up = 1 - 1.85 * (i + 0.5) / many, a = i * 2.39996 + r() * 0.5, q = Math.sqrt(1 - up * up), root = settle(skull, [Math.cos(a) * q * 0.07, 0.8885 + up * 0.071, 0.0345 + Math.sin(a) * q * 0.0835], 0, 2), over = root[1] - hairEdge(root[0], root[2]); if (over < 0.0015) continue;
    const top = ease(0.895, 0.94, root[1]), front = ease(0, -0.03, root[2]) * ease(0.06, 0.03, Math.abs(root[0])), layer = r(), wisp = layer > 0.86, long = (0.014 + 0.012 * ease(0, 0.03, over) + 0.020 * top + 0.012 * front) * (0.78 + 0.5 * r()), lean = (r() - 0.5) * 0.5, tall = (0.0011 + 0.0022 * ease(0, 0.03, over) + 0.0036 * top) * (0.45 + layer), shade = 0.72 + 0.5 * r() * (0.5 + 0.5 * layer);
    const path = [root]; for (let k = 1; k <= steps; k++) { const t = k / steps, [e, n] = combed(skull, path[k - 1]), s = cross(n, e), p = path[k - 1].map((v, j) => v + (e[j] + s[j] * lean * (0.3 + t)) * long / steps); path.push(settle(skull, p, 0.0012 + tall * Math.sin(Math.PI * Math.min(1, t * 0.78 + 0.08)) + (wisp ? 0.0022 * t : 0), 1)); }
    path[0] = settle(skull, root, 0.0004, 1); out.push(card(skull, path, (0.0062 + 0.003 * r()) * (low ? 1.25 : 1) * (0.72 + 0.28 * ease(0, 0.02, over)), wisp ? 6 + Math.floor(r() * 2) : Math.floor(r() * 6), shade, 0.12));
  }
  return out;
}

// The tips are see-through: where the picture is smoothed (MSAA) their edges fade, and no sorting is needed.
let painted, ready; const loaded = new Promise(f => ready = f);
const pictures = () => painted ??= (() => { if (typeof document === 'undefined') { ready(); return {}; } let left = 2; const load = url => { const t = new THREE.TextureLoader().load(url, () => --left || ready(), undefined, () => --left || ready()); t.anisotropy = 8; return t; }, map = load(new URL('./kid/hair.webp', import.meta.url).href), normalMap = load(new URL('./kid/hair-n.webp', import.meta.url).href); map.colorSpace = THREE.SRGBColorSpace; return { map, normalMap }; })();
export const loadHair = () => { pictures(); return loaded; };
// The shine lies in a band across the strands, as on real hair. Both sides of a card are lit as the outside, so that the far edge of the head does not turn black
export function hairMaterial(color) {
  const m = townMaterial(THREE.MeshPhysicalMaterial, { color, ...pictures(), normalScale: new THREE.Vector2(0.8, 0.8), roughness: 0.55, anisotropy: 0.45, specularIntensity: 0.15, side: THREE.DoubleSide, alphaTest: 0.3, alphaToCoverage: true }), before = m.onBeforeCompile, key = m.customProgramCacheKey();
  m.onBeforeCompile = (s, r) => { before.call(m, s, r); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0')); }; m.customProgramCacheKey = () => key + 'lock'; return m;
}
