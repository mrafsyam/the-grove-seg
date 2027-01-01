// The kid's ear: an outline filled with rings, raised and hollowed along a few lines (rim, inner fold, bowl, tragus, lobe).
// The lines are drawn on the ear seen from the side, in units of 1/15000 m: [forwards, down].
import * as THREE from 'three';
import { clamp, ease } from './sculpt.js';

const EDGE = [[330, 155], [250, 170], [180, 215], [125, 285], [95, 370], [95, 450], [115, 540], [150, 620], [205, 700], [275, 775], [350, 830], [420, 865], [480, 865], [530, 840], [562, 790], [575, 720], [572, 640], [570, 560], [565, 480], [550, 400], [525, 320], [490, 255], [440, 200], [390, 165]];
const RIM = [[385, 485], [460, 430], [470, 340], [440, 255], [385, 205], [325, 190], [235, 210], [165, 280], [130, 370], [128, 460], [152, 560], [195, 650], [255, 730], [330, 795], [420, 835], [500, 825]];
const FOLD = [[395, 355], [310, 395], [240, 455], [218, 540], [248, 640], [320, 690], [420, 695]];
const BOWL = [[418, 360], [345, 405], [285, 450], [262, 530], [292, 620], [370, 645], [440, 665], [500, 672], [505, 630], [478, 570], [480, 505], [440, 470], [425, 430]];
const GROOVE = [[395, 260], [300, 250], [215, 300], [178, 390], [178, 480], [205, 580], [255, 665]];
const S = 1 / 15047, BACK = 0.06908, TOP = 0.87258, MID = [335, 510];
const apart = (L, x, y, closed) => { let m = 1e9; for (let i = 0; i < L.length - (closed ? 0 : 1); i++) { const a = L[i], b = L[(i + 1) % L.length], u = b[0] - a[0], v = b[1] - a[1], t = clamp(((x - a[0]) * u + (y - a[1]) * v) / (u * u + v * v)); m = Math.min(m, Math.hypot(x - a[0] - u * t, y - a[1] - v * t)); } return m; };
const inside = (L, x, y) => { let on = false; for (let i = 0, j = L.length - 1; i < L.length; j = i++) if ((L[i][1] > y) !== (L[j][1] > y) && x < (L[j][0] - L[i][0]) * (y - L[i][1]) / (L[j][1] - L[i][1]) + L[i][0]) on = !on; return on; };
const bell = (d, w) => Math.exp(-((d / w) ** 2)), near = (x, y, a, b, w, h = w) => Math.exp(-(((x - a) / w) ** 2) - ((y - b) / h) ** 2);
const bowl = (x, y) => { const d = apart(BOWL, x, y, true); return ease(-14, 34, inside(BOWL, x, y) ? d : -d); };
const height = (x, y) => 0.0026 * bell(apart(RIM, x, y), 36) + 0.0022 * bell(apart(FOLD, x, y), 38) - 0.0064 * bowl(x, y) * (1 - 0.3 * near(x, y, 345, 520, 60, 30)) - 0.0024 * near(x, y, 385, 290, 48, 42) - 0.0012 * bell(apart(GROOVE, x, y), 26) + 0.0026 * near(x, y, 515, 565, 32, 45) + 0.0016 * near(x, y, 460, 775, 80, 70);
// how dark and how red each spot is, from the same lines
export const earColour = (skin, rose) => (x, y, z) => { const a = (BACK - z) / S, b = (TOP - y) / S, deep = clamp(0.8 * bowl(a, b) * (0.45 + 0.55 * ease(300, 450, a)) + 0.5 * near(a, b, 385, 290, 42, 36) + 0.30 * near(a, b, 395, 420, 32, 46) + 0.6 * near(a, b, 482, 525, 17, 34) + 0.45 * near(a, b, 495, 650, 24, 24) + 0.32 * bell(apart(GROOVE, a, b), 26)), red = 0.62 + 0.3 * ease(700, 850, b) + 0.25 * ease(170, 110, a) + 0.3 * bell(apart(GROOVE, a, b), 60); return skin.map((v, i) => (v + (rose[i] - v) * red) * (1 - deep * [0.62, 0.8, 0.84][i])); };
export function earGeometry(detail) {
  const low = detail < 0.5, turns = low ? 30 : 84, rings = low ? 11 : 34, P = [], I = [], rim = [];
  const loop = new THREE.CatmullRomCurve3(EDGE.map(([x, y]) => new THREE.Vector3(x, y, 0)), true); for (let i = 0; i < turns; i++) rim.push(loop.getPointAt(i / turns));
  const out = x => 0.0622 + 0.0122 * clamp((570 - x) / 475) ** 0.85, put = (x, y, h) => P.push(out(x) + h, TOP - y * S, BACK - x * S);
  for (let k = 0; k <= rings; k++) for (const e of rim) { const t = (k / rings) ** 0.85, x = MID[0] + (e.x - MID[0]) * t, y = MID[1] + (e.y - MID[1]) * t, d = (1 - t) * Math.hypot(e.x - MID[0], e.y - MID[1]); put(x, y, height(x, y) - 0.0024 * (1 - Math.sqrt(1 - (1 - clamp(d / 34)) ** 2))); }
  for (const [t, h] of [[0.99, -0.0034], [0.95, -0.0044], [0.8, -0.0056], [0.55, -0.013]]) for (const e of rim) { const x = MID[0] + 60 * (1 - t) + (e.x - MID[0]) * t, y = MID[1] + (e.y - MID[1]) * t; put(x, y, h); }
  for (let k = 0; k < P.length / 3 / turns - 1; k++) for (let i = 0; i < turns; i++) { const a = k * turns + i, b = k * turns + (i + 1) % turns; I.push(a, a + turns, b, b, a + turns, b + turns); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
