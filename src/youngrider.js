// The kid: a small child about 90 cm tall, sculpted in one of two poses, on the kick scooter or standing on their own.
// Short dark hair, a red T-shirt with pale brush marks, light grey shorts to the knee and patterned open-toe sandals.
// Metres, facing -z, feet at y = 0.056 (the height of the scooter's deck). The head comes from src/kid/, see kidface.js.
import * as THREE from 'three';
import { townMaterial } from './build.js';
import { FACE_BONES, FACES, buildInside, faceJoints, headGeometry, makeFace } from './kidface.js';
import { MOVES, REST, mixPose, onTheSpot, poseOf, pushing } from './kidmoves.js';
import { ball, blend, carve, clamp, column, ease, egg, limb, sculpt, settle, slope, soft } from './sculpt.js';

export const DECK = 0.056;
const rgb = hex => new THREE.Color(hex).toArray(), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const TONE = rgb('#d1a386'), ROSE = rgb('#cd866c'), HAIR = rgb('#33231a'), SHIRT = rgb('#cb2a2b'), PRINT = rgb('#efd2ae'), GREY = rgb('#c3c4c8'), KHAKI = rgb('#958c76'), STRAP = rgb('#aaa294'), YELLOW = rgb('#d8ae34'), ASH = rgb('#b4b3ad'), SOLE = rgb('#6d6757');
export const BONES = ['body', 'head', 'armL', 'foreL', 'armR', 'foreR', 'thighL', 'shinL', 'thighR', 'shinR', 'footL', 'footR', 'handL', 'handR', 'otherL', 'otherR', ...FACE_BONES]; // other: the hand in its second shape, a fist or open, which takes the place of the first // L is x < 0
const B = Object.fromEntries(BONES.map((n, i) => [n, i])), MATS = ['skin', 'cloth', 'hair', 'eye'];
const HIP = [0.046, 0.4, 0.045], KNEE = [0.043, 0.25, 0.037], ANKLE = [0.038, 0.1, 0.045];
const ARMS = { ride: { shoulder: [0.078, 0.708, 0.036], elbow: [0.146, 0.622, 0.0], wrist: [0.104, 0.693, -0.108] }, stand: { shoulder: [0.08, 0.708, 0.036], elbow: [0.122, 0.602, 0.046], wrist: [0.136, 0.503, 0.016] } };
export const JOINTS = pose => { const a = ARMS[pose], f = p => [-p[0], p[1], p[2]]; return [[0, 0.4, 0.045], [0, 0.745, 0.04], f(a.shoulder), f(a.elbow), a.shoulder, a.elbow, f(HIP), f(KNEE), HIP, KNEE, f(ANKLE), ANKLE, f(a.wrist), a.wrist, f(a.wrist), a.wrist, ...faceJoints(DROP)]; };
const PARENT = [-1, 0, 0, 2, 0, 4, 0, 6, 0, 8, 7, 9, 3, 5, 3, 5, ...FACE_BONES.map(() => 1)], DROP = 0.012;

// ---- shapes ----
const skull = egg(0, 0.889, 0.035, 0.0695, 0.0735, 0.0845); // as in tools/sculpt-kid-head.py, and a little over the skin
const neckShape = blend(0.02, limb([0, 0.722, 0.045], [0, 0.835, 0.042], 0.0355, 0.0345), egg(0, 0.7, 0.038, 0.066, 0.04, 0.046));
const earShape = (() => { // seen from the side: the rim runs from the front over the top down to the lobe
  const rim = [[0.0655, 0.8445, 0.0325], [0.0672, 0.8535, 0.0275], [0.0705, 0.8605, 0.0325], [0.0735, 0.8625, 0.0405], [0.0762, 0.8585, 0.0485], [0.0766, 0.849, 0.0515], [0.0742, 0.8385, 0.049], [0.0708, 0.8295, 0.0425]], fold = [[0.0712, 0.8565, 0.0395], [0.0728, 0.8515, 0.0445], [0.0722, 0.842, 0.0455], [0.0698, 0.8345, 0.0405]], run = (pts, r) => blend(0.003, ...pts.slice(1).map((p, i) => limb(pts[i], p, r)));
  const plate = blend(0.008, egg(0.0668, 0.846, 0.0405, 0.0058, 0.0165, 0.0105), ball(0.0685, 0.8255, 0.0365, 0.0055), limb([0.062, 0.846, 0.036], [0.066, 0.843, 0.037], 0.011)); return blend(0.0028, carve(plate, egg(0.0735, 0.8425, 0.0375, 0.0062, 0.0085, 0.0062), 0.003), run(rim, 0.0026), run(fold, 0.0021), ball(0.0682, 0.841, 0.0285, 0.0034));
})();
const earColour = (x, y, z) => mix(TONE, ROSE, 0.3 + 0.35 * Math.exp(-((y - 0.8255) ** 2 + (z - 0.0365) ** 2) / 6e-5) + 0.3 * ease(0.071, 0.077, x)).map(v => v * (1 - 0.5 * Math.exp(-(((x - 0.0675) / 0.0035) ** 2 + ((y - 0.8425) / 0.008) ** 2 + ((z - 0.0375) / 0.006) ** 2))));
// Hairline, by the way a point faces: across the forehead, a sideburn, up over the ears and down to the nape
const LINE = [[0, 0.9235], [20, 0.921], [34, 0.915], [46, 0.906], [58, 0.893], [68, 0.872], [76, 0.852], [84, 0.868], [100, 0.874], [114, 0.853], [130, 0.828], [150, 0.812], [180, 0.808]], hairEdge = (x, z) => { const a = Math.atan2(Math.abs(x), 0.034 - z) * 180 / Math.PI; let i = 0; while (i < LINE.length - 2 && a > LINE[i + 1][0]) i++; const [p, q] = [LINE[i], LINE[i + 1]]; return p[1] + (q[1] - p[1]) * clamp((a - p[0]) / (q[0] - p[0])); };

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
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); const N = g.attributes.normal; for (let j = 0; j <= m; j++) for (const [k, l] of [[0, n], [n, 0]]) N.setXYZ(j * (n + 1) + k, 0, N.getY(j * (n + 1) + l), N.getZ(j * (n + 1) + l)); fig.put('cloth', g, (x, y, z) => SHIRT.map(v => v * (0.8 + 0.07 * Math.sin(Math.atan2(x, z - 0.036) * 60))), [B.body]);
}

// Loose jersey shorts that end just over the knee
const hem = (x, z) => 0.238 + 0.05 * (z - 0.036);
const shortsWhole = (() => { const leg = column([[0.222, 0.0465, -0.029, 0.092], [0.28, 0.0475, -0.032, 0.098], [0.325, 0.0495, -0.0335, 0.103], [0.37, 0.054, -0.038, 0.11], [0.405, 0.05, -0.035, 0.107], [0.43, 0.042, -0.028, 0.099]]), hips = column([[0.385, 0.092, -0.036, 0.109], [0.43, 0.086, -0.029, 0.1]]); return (x, y, z) => { const a = Math.atan2(Math.abs(x) - 0.0525, z - 0.036), low = ease(0.38, 0.3, y); return soft(leg(Math.abs(x) - 0.0525, y, z), hips(x, y, z), 0.014) + 0.0011 * Math.sin(a * 6 + y * 40) + 0.0008 * low * Math.sin(y * 105 + 1.6 * Math.sin(a * 2 + 1)) * ease(0.24, 0.265, y); }; })();
const shortsShape = (x, y, z) => { const d = shortsWhole(x, y, z), h = hem(x, z); return Math.max(d, (h - y) * 0.8, -Math.max(d + 0.006, (y - h) * 0.8 - 0.024)); };
const shortsColour = (x, y, z) => { const up = y - hem(x, z), fleck = 0.035 * Math.sin(x * 910 + y * 370) * Math.sin(z * 830 - y * 610); return GREY.map(v => v * (1 + fleck - 0.2 * Math.exp(-(((up - 0.0155) / 0.0017) ** 2)))); }; // flecked, with a sewn hem
// Pale brush marks printed on the front of the shirt, pressed onto the cloth and fading out at their edges: [x, y, length, width, slant].
const MARKS = [[0.04, 0.662, 0.013, 0.0035, 0.1], [0.049, 0.655, 0.011, 0.003, 1.5], [0.044, 0.648, 0.008, 0.003, 1.4], [-0.022, 0.606, 0.016, 0.006, 0.7], [0.012, 0.588, 0.011, 0.0045, -0.5], [-0.05, 0.566, 0.009, 0.004, 0.4], [0.05, 0.56, 0.014, 0.005, 0.8], [0.006, 0.532, 0.017, 0.0065, 0.55], [-0.034, 0.51, 0.01, 0.005, -0.7], [0.036, 0.492, 0.012, 0.0045, 0.35], [-0.006, 0.466, 0.012, 0.005, 0.9], [-0.06, 0.462, 0.01, 0.004, 0.2]];
function marks(fig, shape, lift) {
  const n = 22, rings = 5; for (const [cx, cy, long, wide, slant] of MARKS) { const P = [], N = [], C = [], I = [], c = Math.cos(slant), s = Math.sin(slant); let k = 0;
    const add = (q, a) => { const rough = 1 + 0.16 * Math.sin(a * 3 + cx * 300) + 0.1 * Math.sin(a * 7 + cy * 200), u = Math.sin(a) * wide * 1.5 * q * rough, v = Math.cos(a) * long * q * rough, p = settle(shape, [cx + u * c + v * s, cy - u * s + v * c, -0.05], lift * (1 - q * 0.4), 5); P.push(...p); N.push(...slope(shape, ...p)); C.push(...mix(PRINT, SHIRT, 0.15 + 0.85 * ease(0.3, 1, q))); };
    add(0, 0); for (k = 1; k <= rings; k++) for (let i = 0; i < n; i++) add(k / rings, i / n * Math.PI * 2);
    for (let i = 0; i < n; i++) { const o = (i + 1) % n; I.push(0, 1 + o, 1 + i); for (k = 0; k < rings - 1; k++) { const a = 1 + k * n + i, b = 1 + k * n + o; I.push(a, b, a + n, b, b + n, a + n); } }
    const at = i => new THREE.Vector3().fromArray(P, i * 3), [a, b, d] = [at(I[0]), at(I[1]), at(I[2])]; if (b.sub(a).cross(d.sub(a)).z > 0) I.reverse();
    const g = new THREE.BufferGeometry(); for (const [name, q] of [['position', P], ['normal', N], ['color', C]]) g.setAttribute(name, new THREE.Float32BufferAttribute(q, 3)); g.setIndex(I); fig.put('cloth', g, null, [B.body]); }
}

const legShape = blend(0.03, limb(HIP, KNEE, 0.043, 0.0285), limb(KNEE, [ANKLE[0], 0.08, 0.046], 0.0275, 0.0195), egg(0.0405, 0.193, 0.0485, 0.0265, 0.052, 0.0255), ball(0.043, 0.256, 0.0215, 0.0155));
const legColour = (x, y, z) => mix(TONE, ROSE, 0.16 * Math.exp(-((y - 0.254) ** 2 + (z - 0.006) ** 2) / 5e-4));
// An open-toe sandal. t runs from heel (0) to toe (1).
const SHOE = { heel: 0.07, toe: -0.077, x: 0.038 }, half = t => 0.0275 * Math.min(1, Math.sqrt(clamp(1 - ((t - 0.2) / 0.2) ** 2 * (t < 0.2 ? 1 : 0))) * 0.96 + 0.04) * (1 + 0.1 * Math.exp(-(((t - 0.7) / 0.17) ** 2))) * Math.sqrt(clamp(1 - ((t - 0.74) / 0.26) ** 2 * (t > 0.74 ? 1 : 0)) + 1e-4);
const outline = (x, z, grow) => { const t = (SHOE.heel - z) / (SHOE.heel - SHOE.toe), T = clamp(t, 0.012, 0.988), w = half(T) + grow, bend = SHOE.x + 0.004 * Math.sin(T * 3); return Math.max(Math.abs(x - bend) - w, (Math.abs(t - T)) * 0.147 - 0.002 + (t === T ? -1 : 0)) * 0.7; };
const sole = (x, y, z) => { const a = outline(x, z, 0.0012) + 0.002, b = Math.abs(y - DECK - 0.0088) - 0.0066; return Math.min(Math.max(a, b), 0) + Math.hypot(Math.max(a, 0), Math.max(b, 0)) - 0.002; };
const last = (() => { const top = t => 0.0535 - 0.0145 * ease(0.42, 0.85, t) - 0.02 * ease(0.78, 1.02, t); return (x, y, z) => { const t = (SHOE.heel - z) / 0.147, h = clamp((y - DECK - 0.012) / (top(clamp(t)) - 0.012), 0, 1.4), side = outline(x, z, -0.001 - 0.0165 * h * h * h); return -soft(-side, -(y - DECK - top(clamp(t))) * 0.8, 0.012); }; })(); // the room inside the sandal
const upper = (() => { const open = egg(0.038, DECK + 0.066, 0.04, 0.0245, 0.028, 0.034); return (x, y, z) => { const d = last(x, y, z), toes = -0.044 + 0.35 * Math.abs(x - 0.036) - z; return Math.max(-soft(-Math.max(d, -d - 0.0042, toes * 0.9), open(x, y, z), 0.003), DECK + 0.008 - y); }; })();
const TOES = [[0.0245, -0.0605, 0.0078], [0.0345, -0.0625, 0.006], [0.0432, -0.0595, 0.0057], [0.0508, -0.0535, 0.0053], [0.0565, -0.0455, 0.005]], nail = (x, y, z) => Math.min(...TOES.map(([X, Z, q]) => Math.hypot((x - X) / 0.62, (z - Z + q * 0.55) / 0.55) - q));
const footShape = (() => { const toes = blend(0.0018, ...TOES.map(([x, z, q]) => limb([x + (0.038 - x) * 0.3, DECK + 0.0225, z + 0.024], [x, DECK + 0.0145 + q * 0.75, z], q * 1.05, q))); return (x, y, z) => Math.max(soft(Math.max(last(x, y, z) + 0.0024, -0.046 - z), toes(x, y, z), 0.005), DECK + 0.012 - y); })();
const footColour = (x, y, z) => mix(TONE, rgb('#e0b79a'), 0.7 * ease(0.0006, -0.0006, nail(x, y, z)) * ease(DECK + 0.019, DECK + 0.022, y) * ease(-0.05, -0.056, z));
const patch = (x, y, z) => { const a = Math.sin(x * 170 + 1.7 * Math.sin(z * 110)) + Math.sin(z * 150 + y * 60 + 1.3 * Math.sin(x * 190 + 2)), b = Math.sin(x * 140 + 4 + 1.5 * Math.sin(z * 130 + 1)) + Math.sin(z * 120 - y * 70 + 3); return mix(mix(KHAKI, ASH, ease(0.35, 0.6, b)), YELLOW, ease(0.4, 0.65, a)); };
const strap = () => { const g = new THREE.TorusGeometry(1, 0.12, 8, 44), P = g.attributes.position, N = g.attributes.normal; for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getY(i), q = P.getZ(i), l = Math.hypot(x, z), a = Math.atan2(z, x), R = (l - 1) / 0.12; P.setXYZ(i, 0.038 + Math.cos(a) * (0.0262 + R * 0.0022), DECK + 0.0475 - 0.004 * Math.sin(a) + q / 0.12 * 0.0068, 0.043 + Math.sin(a) * (0.0315 + R * 0.0022)); N.setXYZ(i, Math.cos(a) * R, q / 0.12 * 0.4, Math.sin(a) * R); } const I = g.index.array; for (let i = 0; i < I.length; i += 3) [I[i], I[i + 1]] = [I[i + 1], I[i]]; return g; };

// The arm begins inside the sleeve, so that it never shows through the cloth when it is raised.
function armShape({ elbow: E, wrist: H, shoulder: S }) { const at = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t); return blend(0.014, limb(at(S, E, 0.6), E, 0.023, 0.0215), limb(E, at(E, H, 0.35), 0.0215, 0.0218), limb(at(E, H, 0.35), H, 0.0218, 0.0165)); }
function handShape(pose) {
  if (pose === 'ride') { // closed on the grip, which runs along x at y 0.695, z -0.144
    const Y = 0.695, Z = -0.144, ring = (x, a, r) => [x, Y + Math.sin(a) * r, Z - Math.cos(a) * r], bits = [egg(0.0965, 0.7125, -0.128, 0.0245, 0.0125, 0.0195), limb([0.104, 0.695, -0.11], [0.099, 0.708, -0.122], 0.0175, 0.0145)];
    const fingers = [0, 1, 2, 3].map(i => { const x = 0.0775 + i * 0.0122, r = 0.0238 - (i === 3 ? 0.001 : 0), w = i === 3 ? 0.0058 : 0.0066; return blend(0.002, ...[1.75, 1.0, 0.2, -0.6].map((a, k) => limb(ring(x, a, r), ring(x, a - 0.78, r), w - k * 0.0002))); }), palm = blend(0.01, ...bits), thumb = limb([0.081, 0.7, -0.121], [0.0725, 0.68, -0.127], 0.0074, 0.0064);
    return (x, y, z) => { let f = 1; for (const g of fingers) f = soft(f, g(x, y, z), 0.0016); return soft(soft(palm(x, y, z), f, 0.006), thumb(x, y, z), 0.006); };
  }
  const [X, Y, Z] = ARMS.stand.wrist, palm = blend(0.01, egg(X + 0.002, Y - 0.026, Z - 0.006, 0.0125, 0.0235, 0.0205), limb([X, Y, Z], [X + 0.001, Y - 0.018, Z - 0.004], 0.0178, 0.013)), fingers = [0, 1, 2, 3].map(i => { const z = Z - 0.0215 + i * 0.0104, l = [0.9, 1, 0.95, 0.75][i]; return blend(0.002, limb([X + 0.003, Y - 0.042, z], [X + 0.0015, Y - 0.042 - 0.0155 * l, z - 0.001], 0.0061, 0.0057), limb([X + 0.0015, Y - 0.042 - 0.0155 * l, z - 0.001], [X - 0.0065, Y - 0.043 - 0.027 * l, z - 0.001], 0.0057, 0.005)); }), thumb = blend(0.003, limb([X - 0.002, Y - 0.017, Z - 0.02], [X - 0.0045, Y - 0.035, Z - 0.0315], 0.0072, 0.006), limb([X - 0.0045, Y - 0.035, Z - 0.0315], [X - 0.007, Y - 0.047, Z - 0.0335], 0.006, 0.0052));
  return (x, y, z) => { let f = 1; for (const g of fingers) f = soft(f, g(x, y, z), 0.0014); return soft(soft(palm(x, y, z), f, 0.006), thumb(x, y, z), 0.005); };
}

// The other shape of the hand, open for riding and a fist for standing, turned to go on from the forearm.
function otherHand(pose, h) {
  const from = pose === 'ride' ? 'stand' : 'ride', way = k => { const a = ARMS[k]; return new THREE.Vector3(...a.wrist).sub(new THREE.Vector3(...a.elbow)).normalize(); }, w = ARMS[from].wrist, f = handShape(from), lo = w.map((v, i) => v - (from === 'ride' ? [0.045, 0.045, 0.07][i] : [0.03, 0.085, 0.045][i])), hi = w.map((v, i) => v + (from === 'ride' ? [0.04, 0.045, 0.03][i] : 0.03));
  const wrist = limb(w, w.map((v, i) => v - way(from).getComponent(i) * 0.008), 0.0168, 0.0165), full = from === 'ride' ? limb([0.082, 0.697, -0.14], [0.112, 0.697, -0.14], 0.0165) : wrist, /* nothing to hold: the fist is closed */ g = sculpt(blend(0.006, f, wrist, full), [lo, hi], h); g.translate(...w.map(v => -v)); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(way(from), way(pose))); return g.translate(...ARMS[pose].wrist);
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
// One strand of hair lying along `pts`, flat, widest a third of the way along, lighter towards its tip.
function strand(pts, wide, shade) {
  const P = [], N = [], C = [], I = [], n = pts.length; pts.forEach((p, i) => { const up = slope(skull, ...p), a = pts[Math.min(n - 1, i + 1)], b = pts[Math.max(0, i - 1)], d = a.map((v, k) => v - b[k]), s = [up[1] * d[2] - up[2] * d[1], up[2] * d[0] - up[0] * d[2], up[0] * d[1] - up[1] * d[0]], l = Math.hypot(...s) || 1, t = i / (n - 1), w = wide * (t < 0.35 ? 0.7 + t * 0.86 : 1 - ((t - 0.35) / 0.65) ** 2 * 0.93), q = shade * (0.5 + 0.75 * t);
    for (const [u, v] of [[-1, -0.2], [0, 0.4], [1, -0.2]]) { P.push(...p.map((q, k) => q + s[k] / l * u * w + up[k] * v * w)); const m = up.map((q, k) => q + s[k] / l * u * 0.6), e = Math.hypot(...m); N.push(...m.map(q => q / e)); C.push(...HAIR.map(v => v * q)); } });
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < 2; k++) { const a = i * 3 + k, b = a + 1, c = a + 3, d = c + 1; I.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); for (const [k, q] of [['position', P], ['normal', N], ['color', C]]) g.setAttribute(k, new THREE.Float32BufferAttribute(q, 3)); g.setIndex(I); return g;
}
// Short tousled hair: tufts combed from the crown forwards and to one side, each one a bundle of strands that meet at the tip.
function hair(fig, detail) {
  const cap = (x, y, z) => Math.max(skull(x, y, z) - 0.0016 - 0.004 * ease(0.9, 0.945, y), (hairEdge(x, z) + 0.006 - y) * 0.7); fig.put('hair', sculpt(cap, [[-0.09, 0.8, -0.07], [0.09, 0.98, 0.135]], 0.0042 / Math.sqrt(Math.max(detail, 0.5))), HAIR.map(v => v * 0.45), [B.head]);
  const r = rand(11), crown = [0.012, 0.955, 0.072], tufts = detail < 0.5 ? 340 : 420, each = detail < 0.5 ? 6 : Math.round(3 + 12 * detail), steps = detail < 0.5 ? 5 : 7;
  const comb = (p, far, lean) => { const n = slope(skull, ...p), ahead = ease(0.07, 0.0, p[2]), top = ease(0.9, 0.94, p[1]); let d = p.map((v, j) => v - crown[j]); const l0 = Math.hypot(...d) || 1; d = d.map(v => v / l0); d = [d[0] + d[2] * 0.3, d[1], d[2] - d[0] * 0.3]; d[2] -= 0.55 * top + 0.25 * ahead; d[0] -= (0.62 * ahead + 0.25 * top) * ease(0.045, 0.0, Math.abs(p[0] + 0.01)); d[1] -= 0.35 * (1 - top); const s = d[0] * n[0] + d[1] * n[1] + d[2] * n[2]; d = d.map((v, j) => v - n[j] * s); const l = Math.hypot(...d) || 1, e = d.map(v => v / l), side = [n[1] * e[2] - n[2] * e[1], n[2] * e[0] - n[0] * e[2], n[0] * e[1] - n[1] * e[0]]; return p.map((v, j) => v + (e[j] + side[j] * lean) * far); };
  for (let i = 0; i < tufts; i++) { // roots spread evenly over the head
    const up = 1 - 1.85 * (i + 0.5) / tufts, a = i * 2.39996 + r() * 0.5, q = Math.sqrt(1 - up * up), root = settle(skull, [Math.cos(a) * q * 0.07, 0.889 + up * 0.0735, 0.035 + Math.sin(a) * q * 0.0845], 0, 2), over = root[1] - hairEdge(root[0], root[2]); if (over < 0.001) continue;
    const top = ease(0.895, 0.94, root[1]), front = ease(0.0, -0.035, root[2]) * ease(0.055, 0.035, Math.abs(root[0])), long = (0.011 + 0.008 * ease(0, 0.03, over) + 0.021 * top + 0.012 * front) * (0.8 + 0.45 * r()), lean = (r() - 0.5) * 0.55, tall = (0.002 + 0.0035 * ease(0, 0.03, over) + 0.0055 * top) * (0.7 + 0.6 * r()), shade = 0.75 + r() * 0.6;
    const path = [root]; for (let k = 1; k <= steps; k++) { let p = comb(path[k - 1], long / steps, lean * (0.4 + k / steps)); const t = k / steps; p = settle(skull, p, 0.002 + tall * Math.sin(Math.PI * Math.min(1, t * 0.72 + 0.1)), 1); path.push(p); }
    for (let s = 0; s < each; s++) { const b = r() * Math.PI * 2, spread = 0.0062 * Math.sqrt(r()), n = slope(skull, ...root), u = [n[1], -n[0], 0], l = Math.hypot(...u) || 1, v = u.map(k => k / l), w = [n[1] * v[2] - n[2] * v[1], n[2] * v[0] - n[0] * v[2], n[0] * v[1] - n[1] * v[0]], off = v.map((k, j) => (k * Math.cos(b) + w[j] * Math.sin(b)) * spread), short = 0.72 + 0.28 * r(), wave = (r() - 0.5) * 0.0016, hi = (r() - 0.4) * 0.0026;
      const pts = []; for (let k = 0; k <= steps; k++) { const t = k / steps * short * steps, j = Math.min(steps - 1, Math.floor(t)), c = t - j, close = 1 - 0.78 * (k / steps) ** 1.3; pts.push(path[j].map((q, m) => q + (path[j + 1][m] - q) * c + off[m] * close + v[m] * wave * Math.sin(k / steps * 4) + n[m] * hi * Math.sin(Math.PI * k / steps))); }
      const q0 = pts.map(p => { const d = skull(...p); return d < 0.0012 ? settle(skull, p, 0.0012, 1) : p; }); fig.put('hair', strand(q0, (0.00085 + 0.0005 * r()) / Math.max(detail, 0.3) ** 0.55, shade * (0.8 + 0.4 * r())), null, [B.head]); }
  }
}

const cache = {};
export function kidGeometry(pose = 'ride', detail = 1) { // detail 1 for the lobby, less for the copy that is ridden
  const key = pose + detail; if (cache[key]) return cache[key]; const fig = new Figure(), h = 0.0047 / Math.sqrt(detail), A = ARMS[pose], shirt = shirtShape(A, detail >= 0.5), arm = armShape(A), hand = handShape(pose);
  const sided = (x, l, r) => x < 0 ? l : r, thigh = (x, y) => [B.body, sided(x, B.thighL, B.thighR), ease(0.43, 0.352, y) * ease(0, 0.02, Math.abs(x))], knee = (x, y) => y > 0.315 ? thigh(x, y) : [sided(x, B.thighL, B.thighR), sided(x, B.shinL, B.shinR), ease(0.315, 0.195, y)], v = A.wrist.map((q, i) => q - A.elbow[i]), len = Math.hypot(...v), u = (() => { const a = A.elbow.map((q, i) => q - A.shoulder[i]), l = Math.hypot(...a), d = a.map((q, i) => q / l + v[i] / len), m = Math.hypot(...d); return d.map(q => q / m); })(), /* across the crook of the elbow */ elbow = (x, y, z) => { const t = ((Math.abs(x) - A.elbow[0]) * v[0] + (y - A.elbow[1]) * v[1] + (z - A.elbow[2]) * v[2]) / len; const w = (pose === 'stand' ? t : ((Math.abs(x) - A.elbow[0]) * u[0] + (y - A.elbow[1]) * u[1] + (z - A.elbow[2]) * u[2])); return t > len * 0.55 ? [sided(x, B.foreL, B.foreR), sided(x, B.handL, B.handR), ease(len - 0.022, len + 0.006, t)] : [sided(x, B.armL, B.armR), sided(x, B.foreL, B.foreR), ease(-0.022, 0.022, w)]; };
  fig.drop = DROP; fig.put('skin', sculpt(neckShape, [[-0.07, 0.7, -0.01], [0.07, 0.86, 0.09]], h * 0.8), (x, y, z) => mix(TONE, [0.22, 0.1, 0.06], 0.35 * ease(0.775, 0.8, y)), (x, y) => [B.body, B.head, ease(0.735, 0.785, y)]); const lobe = sculpt(earShape, [[0.05, 0.815, 0.018], [0.082, 0.87, 0.062]], h * (detail < 0.5 ? 0.3 : 0.2)); for (const s of [false, true]) fig.put('skin', lobe, earColour, [B.head], s); buildInside(fig, n => B[n], detail >= 0.5); hair(fig, detail); fig.drop = 0; // the head sits a little lower than it was sculpted
  fig.put('cloth', sculpt(shirt.shape, [[-0.2, 0.4, -0.07], [0.2, 0.765, 0.135]], h), SHIRT, (x, y, z) => [B.body, sided(x, B.armL, B.armR), shirt.share(x, y, z)]);
  collar(fig, detail < 0.5 ? 40 : 240, detail < 0.5 ? 5 : 10);
  fig.put('cloth', sculpt(shortsShape, [[-0.118, 0.216, -0.05], [0.118, 0.445, 0.125]], h * 0.85), shortsColour, knee); marks(fig, shirt.shape, detail < 0.5 ? 0.0016 : 0.0008);
  const lo = A.elbow.map((q, i) => Math.min(q, A.wrist[i], A.shoulder[i]) - 0.035), hi = A.elbow.map((q, i) => Math.max(q, A.wrist[i], A.shoulder[i]) + 0.035), limbS = sculpt(blend(0.008, arm, hand), [lo.map((q, i) => pose === 'ride' ? q - [0.02, 0, 0.045][i] : q - [0, 0.06, 0.02][i]), hi], h * 0.56), legS = sculpt(legShape, [[-0.01, 0.07, -0.02], [0.1, 0.43, 0.1]], h * 0.9), up = sculpt(upper, [[0.0, 0.055, -0.09], [0.076, 0.125, 0.082]], h * (detail < 0.5 ? 0.7 : 0.45)), feet = sculpt(footShape, [[0.0, 0.06, -0.09], [0.076, 0.12, 0.082]], h * (detail < 0.5 ? 0.7 : 0.45)), band = strap(), so = sculpt(sole, [[0.0, 0.05, -0.09], [0.076, 0.08, 0.084]], h * 0.6);
  const other = otherHand(pose, h * (detail < 0.5 ? 0.9 : 0.56));
  for (const s of [false, true]) { fig.put('skin', other, TONE, [s ? B.otherL : B.otherR], s); fig.put('skin', limbS, TONE, elbow, s); fig.put('skin', legS, legColour, knee, s); const shoe = [s ? B.footL : B.footR]; fig.put('cloth', up, patch, shoe, s); fig.put('skin', feet, footColour, shoe, s); fig.put('cloth', band, STRAP, shoe, s); fig.put('cloth', so, SOLE, shoe, s); }
  return cache[key] = fig.geometry();
}

// The painted skin of the face. Node, which runs the tests, has no pictures.
let painted, ready; const loaded = new Promise(f => ready = f), faceSkin = () => painted ??= (() => { const m = townMaterial(THREE.MeshStandardMaterial, { roughness: 0.56 }, 'skin'); if (typeof document !== 'undefined') { const t = new THREE.TextureLoader().load(new URL('./kid/skin.webp', import.meta.url).href, () => ready(), undefined, () => ready()); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; m.map = t; } else ready(); return m; })();
export const loadKid = () => { faceSkin(); return loaded; }; // awaited before the first frame, like loadMan
// The figure with its bones. Turn `bones[name].rotation` to move it.
export function makeKid(pose = 'ride', detail = 1) {
  const S = THREE.MeshStandardMaterial, mats = [townMaterial(S, { roughness: 0.58 }, 'skin'), townMaterial(S, { roughness: 0.9 }), townMaterial(S, { roughness: 0.42, side: THREE.DoubleSide }), townMaterial(S, { roughness: 0.08 })], mesh = new THREE.SkinnedMesh(kidGeometry(pose, detail), mats), J = JOINTS(pose), bones = {};
  const list = BONES.map((n, i) => { const b = new THREE.Bone(), p = PARENT[i]; b.name = n; b.position.set(...J[i].map((v, k) => v - (p < 0 ? 0 : J[p][k]))); bones[n] = b; if (p >= 0) bones[BONES[p]].add(b); return b; });
  mesh.add(list[0]); mesh.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(list)); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.name = 'person'; const root = new THREE.Group(); root.add(mesh); root.name = 'rider'; if (pose === 'stand') mesh.position.y = -DECK; const at = Object.fromEntries(BONES.map((n, i) => [n, new THREE.Vector3(...J[i])])), rig = { bones, J: at, hips: 'body', head: 'head', level: { o: mesh, y: -DECK }, ankle: s => new THREE.Vector3(s === 'R' ? ANKLE[0] : -ANKLE[0], ANKLE[1], ANKLE[2]), ground: ANKLE[1] - DECK, foot: 'foot', toe: -0.105, heel: 0.025, leg: 0.3 }; const head = new THREE.Mesh(headGeometry(), faceSkin()); head.receiveShadow = true; /* it throws no shadow: on a face this small that only leaves dark patches beside the nose */ head.frustumCulled = false; head.name = 'face'; head.position.set(-J[1][0], -J[1][1] - DROP, -J[1][2]); bones.head.add(head); const kid = { root, mesh, bones, mats, rig, pose, bike: [0, 0, 0, 0, 0], face: makeFace(head, bones, at) }; hands(kid, pose === 'stand' ? [1, 1] : [0, 0]); return kid;
}

const LIMBS = BONES.slice(0, 14);
// Walking, jogging and running: `far` is the angle of the stride, `much` 0 standing still to 1 moving, `run` 0 walking to 1 running.
export function walk(kid, far, much, pose = 'stand', run = 0) {
  const { bones: b, mesh, rig } = kid; hands(kid, [1 - run, 1 - run]); for (const n of LIMBS) b[n].rotation.set(0, 0, 0, 'XYZ');
  const s = Math.sin(far), c = Math.cos(far), swing = (0.72 + 0.26 * run) * much, side = (n, k, q) => { b['thigh' + n].rotation.x = k * swing + (0.1 + 0.18 * run) * much; b['shin' + n].rotation.x = -much * (0.12 + 0.12 * run + (1.05 + 0.6 * run) * Math.max(0, q) ** 1.5); b['foot' + n].rotation.x = -(b['thigh' + n].rotation.x * 0.75 + b['shin' + n].rotation.x * 0.55); b['arm' + n].rotation.set(-k * (0.75 + 0.2 * run) * much, 0, 0); b['fore' + n].rotation.set(much * (0.75 + 0.7 * run - k * 0.25), 0, 0); };
  b.body.position.copy(rig.J.body); b.body.rotation.z = b.head.rotation.z = 0; side('L', s, c); side('R', -s, -c); mesh.position.y = (pose === 'stand' ? -DECK : 0) - 0.012 * much + 0.016 * much * Math.abs(c) * (1 - run) + 0.035 * run * s * s; b.body.rotation.x = -(0.1 + 0.12 * run) * much; b.body.rotation.y = -0.07 * much * s; b.head.rotation.x = (0.07 + 0.1 * run) * much; b.head.rotation.y = 0.07 * much * s;
}

// ---- poses: see src/kidmoves.js ----
const basis = (along, side) => { const y = along.clone().normalize(), z = side.clone().addScaledVector(y, -side.dot(y)).normalize(); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(y.clone().cross(z), y, z)); };
// Two bones from S to T with the joint between them pushed towards `pole`; at rest they went from s over e to w. Returns how each is turned.
function bend(S, T, pole, s, e, w) {
  const a = e.clone().sub(s), b = w.clone().sub(e), A = a.length(), L = b.length(), to = T.clone().sub(S), d = clamp(to.length(), Math.abs(A - L) + 0.02, (A + L) * 0.9985), u = to.normalize(), side = pole.clone().addScaledVector(u, -pole.dot(u)).normalize(), c = (A * A + d * d - L * L) / (2 * d), out = Math.sqrt(Math.max(0, A * A - c * c)), rest = e.clone().sub(s).addScaledVector(w.clone().sub(s).normalize(), -e.clone().sub(s).dot(w.clone().sub(s).normalize())).normalize(), one = u.clone().multiplyScalar(c).addScaledVector(side, out), two = u.clone().multiplyScalar(d).sub(one);
  return [basis(one, side).multiply(basis(a, rest).invert()), basis(two, side).multiply(basis(b, rest).invert())];
}
const vec = p => new THREE.Vector3(p[0], p[1], p[2]);
export function strike(kid, p) {
  const { bones: b, rig: { J }, pose, mesh } = kid, lift = pose === 'stand' ? DECK : 0, at = q => { const v = vec(q); v.y += lift; return v; }, hip = at(p.hip), turned = new THREE.Quaternion().setFromEuler(new THREE.Euler(p.turn[0], p.turn[1], p.turn[2], 'YXZ')), back = turned.clone().invert(); mesh.position.y = -lift;
  b.body.position.copy(hip); b.body.quaternion.copy(turned); b.head.rotation.set(p.head[0], p.head[1], p.head[2], 'YXZ');
  const from = n => J[n].clone().sub(J.body).applyQuaternion(turned).add(hip);
  for (const [s, hand, elbow, foot, knee, i] of [['L', p.hl, p.el, p.fl, p.kl, 0], ['R', p.hr, p.er, p.fr, p.kr, 1]]) {
    const [a, f] = bend(from('arm' + s), at(hand), vec(elbow), J['arm' + s], J['fore' + s], J['hand' + s]), [t, k] = bend(from('thigh' + s), at(foot), vec(knee), J['thigh' + s], J['shin' + s], J['foot' + s]);
    b['arm' + s].quaternion.copy(back).multiply(a); b['fore' + s].quaternion.copy(a).invert().multiply(f); b['hand' + s].quaternion.identity().slerp(f.clone().invert(), p.grip[i]);
    b['thigh' + s].quaternion.copy(back).multiply(t); b['shin' + s].quaternion.copy(t).invert().multiply(k); b['foot' + s].quaternion.copy(k).invert().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(foot[3], foot[4], 0, 'YXZ')));
  }
  hands(kid, p.open); kid.bike = p.bike;
}
// open: 1 an open hand, 0 a fist, left and right
export function hands({ bones: b, pose }, open) { ['L', 'R'].forEach((s, i) => { const first = open[i] > 0.5 === (pose === 'stand'); b['hand' + s].scale.setScalar(first ? 1 : 1e-3); b['other' + s].scale.setScalar(first ? 1e-3 : 1); }); }
// Riding: both feet on the deck (much 0) or pushing (1); far: where in the push
export const kick = (kid, far, much) => strike(kid, much < 0.001 ? REST.ride : mixPose(REST.ride, pushing(far), much));
export const kidKit = { MOVES, FACES, pose(kid, id, t) { const on = kid.pose === 'stand' ? 'foot' : 'ride', p = poseOf(on, id, t); if (p) strike(kid, p); else onTheSpot(kid, id, t, walk); }, wear: (kid, id, dt) => kid.face.wear(id, dt) };
