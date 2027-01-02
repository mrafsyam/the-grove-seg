// The kid's T-shirt and shorts: their shapes, folds, seams and the print on the chest, measured on Raf's full-body sheet.
// Metres, facing -z, feet at y = 0.056. Seams are drawn by the material, so they stay thin and sharp: every point of the cloth
// carries its distance to the nearest seams (aSeam), and uv holds [which cloth, how much of the fourth seam to show].
import * as THREE from 'three';
import { townMaterial } from './build.js';
import { WEAR, is as near } from './garments.js';
import { poreTexture } from './skin.js';
import { clamp, column, ease, limb, soft } from './sculpt.js';

const rgb = hex => new THREE.Color(hex).toArray();
export const SHIRT = rgb('#c43234'), GREY = rgb('#bdbcb8');
const FAR = 1;

// Folds: [front 1 or back -1, from x, y, to x, y, half width, depth]; a depth below 0 is a ridge. Both halves of the body get them, a little apart in height.
const pressed = (lines, mid) => (x, y, z) => { const s = Math.abs(x), front = ease(mid + 0.02, mid - 0.02, z), Y = y + 0.008 * ease(0, 0.03, s) * Math.sign(x); let d = 0;
  for (const [way, ax, ay, bx, by, w, deep] of lines) { const much = way > 0 ? front : 1 - front; if (much < 0.02 || Y < by - 2.6 * w && Y < ay - 2.6 * w || Y > ay + 2.6 * w && Y > by + 2.6 * w) continue; const X = bx - ax, Z = by - ay, t = clamp(((s - ax) * X + (Y - ay) * Z) / (X * X + Z * Z)), u = s - ax - X * t, v = Y - ay - Z * t, q = (u * u + v * v) / (w * w); if (q < 6.8) d += much * deep * Math.exp(-q); } return d; };

const shirtFolds = pressed([[1, 0.086, 0.626, 0.052, 0.585, 0.008, 0.0016], [1, 0.094, 0.6, 0.07, 0.545, 0.007, 0.0013], [1, 0.108, 0.5, 0.07, 0.474, 0.009, 0.0014], [1, 0.11, 0.47, 0.082, 0.45, 0.007, 0.001], [1, 0.03, 0.452, 0.034, 0.431, 0.008, 0.0012], [1, 0.072, 0.468, 0.078, 0.431, 0.009, 0.0016],
  [-1, 0.088, 0.63, 0.04, 0.575, 0.009, 0.0016], [-1, 0.096, 0.6, 0.066, 0.53, 0.008, 0.0014], [-1, 0.088, 0.545, 0.02, 0.508, 0.011, 0.0024], [-1, 0.1, 0.52, 0.03, 0.486, 0.009, 0.0018], [-1, 0.07, 0.49, 0.0, 0.478, 0.008, 0.0012], [-1, 0.06, 0.462, 0.066, 0.431, 0.009, 0.0014], [-1, 0.1, 0.48, 0.095, 0.431, 0.009, 0.0016]], 0.028);
export const shirtBody = column([[0.431, 0.1125, -0.0665, 0.1215], [0.4446, 0.1135, -0.0665, 0.1213], [0.475, 0.1115, -0.0662, 0.1195], [0.505, 0.1085, -0.0648, 0.1152], [0.535, 0.105, -0.0632, 0.112], [0.566, 0.101, -0.061, 0.1112], [0.6, 0.0975, -0.0568, 0.108], [0.6245, 0.0965, -0.0535, 0.1068], [0.655, 0.0965, -0.0485, 0.106], [0.685, 0.096, -0.0402, 0.1028], [0.7154, 0.0905, -0.027, 0.0975], [0.7456, 0.079, -0.0085, 0.085], [0.7575, 0.066, 0.002, 0.0772], [0.7685, 0.049, 0.012, 0.0675], [0.778, 0.034, 0.02, 0.057]], 2.25);
export const NECK = { z: 0.0268, x: 0.05, r: 0.0395 }; // the neckline, seen from above
const hole = (x, z) => (Math.hypot(x / NECK.x, (z - NECK.z) / NECK.r) - 1) * 0.0435;

// shoulder and cuff: the middle of the sleeve where it starts and where it ends
export function shirtShape(shoulder, cuff, hollow) {
  const d = cuff.map((v, i) => v - shoulder[i]), L = Math.hypot(...d), n = d.map(v => v / L), on = (x, y, z) => (x - shoulder[0]) * n[0] + (y - shoulder[1]) * n[1] + (z - shoulder[2]) * n[2], far = shoulder.map((v, i) => v + d[i] * 1.3), out = limb(shoulder, far, 0.0365, 0.0362), inside = limb(shoulder, far, 0.029, 0.0313);
  const cut = (x, y, z) => { const a = on(x, y, z) - L, o = out(x, y, z) + 0.0011 * Math.sin((a + L) * 80 + 30 * z) * ease(0.02, 0.05, a + L); const tube = -soft(-o, -a, 0.006); return hollow ? -soft(-tube, Math.max(inside(x, y, z), -a - 0.01), 0.003) : tube; };
  // The body and the sleeves are two pieces, as on a real shirt, so that a raised arm takes only its sleeve along. They meet at the armhole.
  const made = (x, y, z, sleeve) => { const s = Math.abs(x), b = shirtBody(x, y, z); if (b < -0.012 && y < 0.68 && y > 0.45 && sleeve === stub) return b; /* deep inside */ const body = Math.abs(b) < 0.01 ? b + shirtFolds(x, y, z) : b; let q = soft(body, sleeve(s, y, z), 0.018); q = -soft(-q, y - 0.432 - 0.0016 * Math.sin(x * 40 + z * 25), 0.006); return -soft(-q, Math.max(hole(x, z), 0.69 - y) * 0.9, 0.003); }, armhole = (x, y) => Math.abs(x) - (0.0945 + 0.13 * (y - 0.62) + 2.2 * (y - 0.672) ** 2);
  const stub = (x, y, z) => Math.max(out(x, y, z) + 0.0022, on(x, y, z) - L * 0.34), shape = (x, y, z) => made(x, y, z, stub), sleeve = (x, y, z) => x < 0 ? 1 : Math.max(made(x, y, z, cut) + 0.005 * ease(-0.001, -0.007, armhole(x, y)), cut(x, y, z) - 0.003, -armhole(x, y) - 0.03); // it goes on a little inside the body, so that no gap opens
  const pull = (x, y, z) => ease(-L * 0.1, L * 0.45, on(Math.abs(x), y, z)), share = (x, y, z) => (0.3 + 0.6 * ease(0.625, 0.665, y)) * pull(x, y, z) * ease(0.016, 0, out(Math.abs(x), y, z)) * ease(-0.03, 0, armhole(x, y)); // how much the cloth goes with the arm: pull for the sleeve, all of it from where the arm begins; share for the body
  const seam = (x, y, z) => [y - 0.4445, z - 0.034, FAR, armhole(x, y) + 0.0009], cuffSeam = (x, y, z) => [L - on(Math.abs(x), y, z) - 0.0125, FAR, FAR, FAR];
  // The hem of the sleeve: a band of its own round the end, so that the edge is clean
  const band = (n, m) => { const A = new THREE.Vector3(...d).normalize(), U = new THREE.Vector3(0, 0, 1).addScaledVector(A, -A.z).normalize(), W = new THREE.Vector3().crossVectors(A, U), P = [], I = [], edge = [[-0.0132, -0.0012], [-0.0122, 0.0006], [-0.006, 0.0009], [-0.001, 0.0008], [0.0004, 0.0001], [0.0009, -0.0013], [0.0006, -0.003], [-0.003, 1], [-0.009, 1]];
    const spot = (a, t, r) => shoulder.map((v, i) => v + A.getComponent(i) * t + (U.getComponent(i) * Math.cos(a) + W.getComponent(i) * Math.sin(a)) * r);
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; let r = 0.0392; for (let k = 0; k < 14; k++) r -= clamp(sleeve(...spot(a, L - 0.006, r)), 0, 0.01) * 0.8; for (const [t, o] of edge) P.push(...spot(a, L + t, o === 1 ? 0.0302 : r + o)); }
    const w = edge.length; for (let i = 0; i < n; i++) for (let j = 0; j < w - 1; j++) { const a = i * w + j, b = a + 1, c = (i + 1) % n * w + j, e = c + 1; I.push(a, c, b, b, c, e); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g; };
  return { shape, share, sleeve, pull, band, seam, cuffSeam, mask: (x, y) => [1, ease(0.606, 0.624, y)] };
}
// A band lying on the shirt round the neckline
export function collar(n, m) {
  const P = [], I = [], wide = 0.0128, at = (a, u) => { const q = clamp(u), r = 1 - 0.02 + wide / 0.0435 * q, x = Math.sin(a) * r * NECK.x, z = NECK.z - Math.cos(a) * r * NECK.r; let y = 0.8; for (let i = 0; i < 40; i++) y -= shirtBody(x, y, z) * 0.7; return [x, y + 0.0022 * Math.sin(Math.PI * clamp(q * 0.9 + 0.1)) ** 0.5 - (u < 0 ? 0.009 : 0) + (u === 1 ? -0.0008 : 0), z]; };
  for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) P.push(...at(i / n * Math.PI * 2, j ? (j - 1) / (m - 1) : -1)); for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1; I.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); const N = g.attributes.normal; for (let j = 0; j <= m; j++) for (const [k, l] of [[0, n], [n, 0]]) N.setXYZ(j * (n + 1) + k, 0, N.getY(j * (n + 1) + l), N.getZ(j * (n + 1) + l)); return g;
}

// Straight shorts that end over the knee
export const HEM = 0.2645, hem = (x, z) => HEM + 0.03 * (z - 0.03);
const LEG = 0.0592, shortsFolds = pressed([[1, 0.02, 0.376, 0.055, 0.4, 0.007, 0.0026], [1, 0.022, 0.361, 0.07, 0.374, 0.0065, 0.0022], [1, 0.026, 0.346, 0.06, 0.346, 0.0055, 0.0013], [1, 0.02, 0.398, 0.07, 0.416, 0.0065, 0.0014], [1, 0.09, 0.33, 0.05, 0.305, 0.009, 0.0014], [1, 0.03, 0.31, 0.034, 0.27, 0.01, 0.0012], [1, 0.085, 0.3, 0.08, 0.266, 0.009, 0.0012],
  [-1, 0.022, 0.368, 0.055, 0.384, 0.008, 0.003], [-1, 0.026, 0.352, 0.075, 0.357, 0.007, 0.0024], [-1, 0.028, 0.336, 0.065, 0.33, 0.0065, 0.0014], [-1, 0.02, 0.385, 0.075, 0.402, 0.008, 0.0015], [-1, 0.085, 0.33, 0.06, 0.29, 0.009, 0.0016], [-1, 0.035, 0.31, 0.03, 0.27, 0.01, 0.0014]], 0.032);
const wholeTo = (...low) => { const leg = column([...low, [0.25, 0.0562, -0.0275, 0.0885], [0.2915, 0.056, -0.0305, 0.0905], [0.322, 0.0552, -0.0352, 0.095], [0.352, 0.054, -0.0402, 0.1], [0.382, 0.051, -0.0437, 0.108], [0.4126, 0.04, -0.04, 0.104], [0.43, 0.03, -0.02, 0.085]], 2.4), hips = column([[0.355, 0.05, 0.004, 0.06], [0.3605, 0.088, -0.02, 0.086], [0.3665, 0.103, -0.0345, 0.099], [0.3735, 0.1085, -0.0415, 0.1065], [0.3826, 0.1105, -0.0441, 0.1106], [0.4126, 0.1095, -0.0505, 0.1165], [0.4265, 0.1075, -0.053, 0.1155], [0.445, 0.095, -0.045, 0.1]], 2.4); return (x, y, z) => { const a = leg(Math.abs(x) - LEG, y, z), d = y < 0.335 ? a : soft(a, hips(x, y, z), 0.016); return Math.abs(d) < 0.01 ? d + shortsFolds(x, y, z) : d; }; }, shortsWhole = wholeTo();
const ended = (d, over) => -soft(-d, over, 0.003); export const shortsSolid = (x, y, z) => ended(shortsWhole(x, y, z), y - hem(x, z)), shortsShape = (x, y, z) => { const d = shortsWhole(x, y, z), over = y - hem(x, z); return Math.max(ended(d, over), -Math.max(d + 0.0066, over - 0.02)); }, /* hollow at the end of the legs */ shortsPlain = (x, y, z) => Math.max(shortsSolid(x, y, z), -Math.max(Math.abs(x) - 0.0046, y - 0.352)); // for a coarse mesh: the legs further apart, or they grow together
// Long trousers, for a child that a player made: the same hips, with legs down to the ankle
const ANKLE = 0.113, trousersWhole = wholeTo([0.105, 0.0415, -0.01, 0.079], [0.135, 0.0425, -0.012, 0.079], [0.18, 0.046, -0.017, 0.082], [0.215, 0.05, -0.0225, 0.0855]);
export const trousersShape = (x, y, z) => { const d = trousersWhole(x, y, z), over = y - ANKLE; return Math.max(ended(d, over), -Math.max(d + 0.0066, over - 0.02)); }, trousersPlain = (x, y, z) => Math.max(ended(trousersWhole(x, y, z), y - ANKLE), -Math.max(Math.abs(x) - 0.0046, y - 0.352)), trousersSeam = (x, y, z) => [y - ANKLE - 0.0125, ...shortsSeam(x, y, z).slice(1)];
// The hem of each leg: a band of its own round the end, so that the edge is clean
export function shortsBand(n) { const P = [], I = [], edge = [[0.0142, -0.0012], [0.0132, 0.0005], [0.0065, 0.0007], [0.001, 0.0006], [-0.0005, 0], [-0.0009, -0.0012], [-0.0005, -0.0026], [0.004, -0.0036], [0.01, -0.0036]];
  for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), y0 = 0.276; let r = s < -0.5 ? LEG / -s - 0.0006 : 0.075; r = Math.min(r, 0.085); for (let k = 0; k < 24; k++) r -= clamp(shortsShape(LEG + s * r, y0, 0.0305 + c * r), 0, 0.01) * 0.8; for (const [t, o] of edge) { const x = LEG + s * (r + o), z = 0.0305 + c * (r + o); P.push(x, hem(x, z) + t, z); } }
  const w = edge.length; for (let i = 0; i < n; i++) for (let j = 0; j < w - 1; j++) { const a = i * w + j, b = a + 1, c = (i + 1) % n * w + j, e = c + 1; I.push(a, b, c, b, e, c); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g; }
const pocket = (x, y) => { const X = Math.abs(x) - 0.071, Y = y - 0.436, a = Math.atan2(0.05, 0.034); return X * Math.sin(a) + Y * Math.cos(a) - 0.1 * Math.max(0, X) * 0.1; }; // the slanted opening at the front
const patch = (x, y) => { const X = Math.abs(Math.abs(x) - 0.054) - 0.025, Y = Math.abs(y - 0.418) - 0.027; return Math.max(X, Y + 0.25 * Math.max(0, 0.4 - y) * Math.abs(Math.abs(x) - 0.054) * 20); }; // the pocket sewn on behind
export const shortsSeam = (x, y, z) => [y - hem(x, z) - 0.0135, z - 0.032, x, z < 0.032 ? pocket(x, y) : patch(x, y)], shortsMask = (x, y, z) => [2, z < 0.032 ? 0.34 * ease(0.372, 0.385, y) * ease(0.062, 0.07, Math.abs(x)) * ease(0.025, 0.01, z) : 0.32 * ease(0.06, 0.08, z)];

// The print: pale spots, each a closed outline of [x, y] in tenths of a millimetre, as they sit on the sheet. They become a small map of distances.
const SPOTS = [[398,6746,364,6716,390,6673,398,6623,408,6573,447,6541,490,6566,519,6603,484,6631,436,6627,440,6673,441,6720],[-135,6264,-186,6264,-236,6258,-277,6234,-306,6194,-311,6144,-311,6093,-306,6043,-266,6042,-230,6076,-197,6115,-160,6149,-129,6186,-107,6229],[90,6082,53,6055,73,6012,84,5964,100,5920,140,5894,176,5924,179,5974,163,6018,130,6055],[-482,5827,-519,5818,-530,5782,-547,5749,-558,5713,-529,5693,-497,5713,-465,5734,-446,5766,-451,5804],[527,5804,495,5775,459,5745,418,5721,401,5678,430,5644,478,5639,512,5666,526,5711,533,5758],[137,5569,89,5557,50,5523,11,5489,-23,5450,-42,5405,-42,5356,-2,5328,50,5325,97,5340,125,5380,137,5428,143,5479,157,5527],[-353,5291,-399,5286,-440,5269,-422,5238,-390,5214,-380,5169,-339,5151,-306,5177,-305,5221,-318,5264],[384,5106,342,5087,317,5050,317,5003,322,4955,342,4924,371,4961,392,5002,427,5034,421,5077],[-17,4882,-61,4861,-97,4825,-136,4793,-157,4749,-134,4711,-88,4725,-37,4731,6,4754,25,4798,17,4845],[-586,4848,-611,4820,-611,4781,-633,4748,-656,4717,-627,4696,-590,4701,-575,4736,-569,4776,-566,4816]];
const MAP = { x: -0.072, y: 0.462, w: 0.144, h: 0.22, n: 144, m: 220, far: 0.004 };
let map; export function spotMap() {
  if (map) return map; const { n, m, far } = MAP, D = new Uint8Array(n * m).fill(255);
  for (const s of SPOTS) { const X = s.filter((_, i) => !(i % 2)).map(v => v / 1e4), Y = s.filter((_, i) => i % 2).map(v => v / 1e4), k = X.length, i0 = Math.floor((Math.min(...X) - far - MAP.x) / MAP.w * n), i1 = Math.ceil((Math.max(...X) + far - MAP.x) / MAP.w * n), j0 = Math.floor((Math.min(...Y) - far - MAP.y) / MAP.h * m), j1 = Math.ceil((Math.max(...Y) + far - MAP.y) / MAP.h * m);
    for (let j = Math.max(0, j0); j <= Math.min(m - 1, j1); j++) for (let i = Math.max(0, i0); i <= Math.min(n - 1, i1); i++) { const x = MAP.x + (i + 0.5) / n * MAP.w, y = MAP.y + (j + 0.5) / m * MAP.h; let d = 1, inside = false; for (let a = 0, b = k - 1; a < k; b = a++) { const ex = X[b] - X[a], ey = Y[b] - Y[a], t = clamp(((x - X[a]) * ex + (y - Y[a]) * ey) / (ex * ex + ey * ey)); d = Math.min(d, Math.hypot(x - X[a] - ex * t, y - Y[a] - ey * t)); if (Y[a] > y !== Y[b] > y && x < ex * (y - Y[a]) / ey + X[a]) inside = !inside; } const v = Math.round(clamp(0.5 + (inside ? -d : d) / far / 2) * 255), q = j * n + i; if (v < D[q]) D[q] = v; } }
  map = new THREE.DataTexture(D, n, m, THREE.RedFormat); map.magFilter = map.minFilter = THREE.LinearFilter; map.unpackAlignment = 1; map.needsUpdate = true; return map;
}

// The cloth of the kid: seams as fine grooves, a trace of the weave, and the print on the shirt
// style: what is printed on the shirt (0 the son's spots, 1 what a player chose, see garments.js), and 1 for a line down the side of the trousers
// What is drawn on the tops of the grown-ups goes by where it is on them, so a place on the child is first taken over to a man: 1.862 times as high up, 1.7 times as wide
export const manly = y => 0.85 + (y - 0.432) * 1.862;
export function clothMaterial() {
  const style = { value: new THREE.Vector2(0, 0) }, worn = { uWear: { value: new THREE.Vector2() }, uCloth: { value: new THREE.Color() }, uOpen: { value: new THREE.Vector4() } }; // uOpen: half of how wide it is open, at four heights, or -1
  const m = townMaterial(THREE.MeshPhysicalMaterial, { roughness: 0.86, specularIntensity: 0.25, sheen: 0.06, sheenRoughness: 0.6, sheenColor: new THREE.Color('#ffffff') }), before = m.onBeforeCompile, key = m.customProgramCacheKey();
  m.onBeforeCompile = (s, r) => { before.call(m, s, r); s.uniforms.uSpots = { value: spotMap() }; s.uniforms.uStyle = style; if (m.defines?.WORN !== undefined) Object.assign(s.uniforms, worn, { uPores: { value: poreTexture() } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aSeam; varying vec4 vSeam; varying vec3 vRest; varying vec2 vPiece;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSeam = aSeam; vRest = position; vPiece = uv;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vSeam; varying vec3 vRest; varying vec2 vPiece; uniform sampler2D uSpots; uniform vec2 uStyle;\n#ifdef WORN\nuniform sampler2D uPores; uniform vec4 uOpen;' + WEAR.replace('varying vec3 vWear;', '') + '\n#endif\n')
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec4 seamPx = fwidth(vSeam) + 1e-6, seamOn = vec4(1.0, vSeam.w < 0.0 || vPiece.y < 0.5 || vPiece.x > 1.5 ? 1.0 : 0.0, 1.0, vPiece.y);
        vec4 seamLine = seamOn * (1.0 - smoothstep(vec4(0.00022), vec4(0.0005) + seamPx, abs(vSeam))) * min(vec4(1.0), 0.0009 / seamPx), seamShade = seamOn * exp(-vSeam * vSeam / 4.5e-6);
        diffuseColor.rgb *= (1.0 - 0.42 * max(max(seamLine.x, seamLine.y), max(seamLine.z, seamLine.w))) * (1.0 - 0.09 * max(max(seamShade.x, seamShade.y), max(seamShade.z, seamShade.w)));
        float threadPx = max(max(fwidth(vRest.x), fwidth(vRest.y)), fwidth(vRest.z)), threads = sin(vRest.x * 3600.0) * sin(vRest.y * 3600.0) + sin(vRest.z * 3600.0) * sin(vRest.y * 3100.0); diffuseColor.rgb *= 1.0 + 0.035 * threads * smoothstep(0.0007, 0.0002, threadPx);
        bool isShirt = vPiece.x > 0.9 && vPiece.x < 1.1;
        #ifdef WORN
        if (isShirt) { float side = abs(vRest.x), up = vRest.y, past = side - 0.0945 - 0.13 * (up - 0.62) - 2.2 * (up - 0.672) * (up - 0.672), high = 0.85 + (up - 0.432) * 1.862; bool band = vPiece.x < 0.98, trim = vPiece.x > 1.02, arm = !band && !trim && past > 0.0, open = uOpen.x > 0.0; vec3 r = vec3(vRest.x * 1.7, high, 0.055 + (vRest.z - 0.03) * 1.7), w = vec3(0.0, 1.0, (up - 0.432) * 1.862); float layer = 0.1;
          if (arm) { vec2 axis = up > 0.588 ? mix(vec2(0.1325, 0.046), vec2(0.086, 0.045), (up - 0.588) / 0.128) : mix(vec2(0.1555, 0.011), vec2(0.1325, 0.046), (up - 0.481) / 0.107); r.x = sign(vRest.x) * (mix(0.19, 0.266, clamp((1.36 - high) / 0.28, 0.0, 1.0)) + max(0.0, 1.06 - high) * 0.23 + (side - axis.x) * 1.7); r.z = 0.055 + (vRest.z - axis.y) * 1.7; w = vec3(1.0, 1.0, vSeam.x < 0.9 ? (vSeam.x + 0.0125) * 1.8 : 1.0); }
          else if (trim) { layer = 0.2; w = vec3(0.0, 0.03, 7.0); } else if (band) { if (open) layer = 0.0; else w.y = 0.005; }
          if (open && !arm && !trim && !band && vRest.z < 0.02) { float t = clamp((high - 0.85) / 0.2, 0.0, 2.999), a = t < 1.0 ? mix(uOpen.x, uOpen.y, t) : t < 2.0 ? mix(uOpen.y, uOpen.z, t - 1.0) : mix(uOpen.z, uOpen.w, t - 2.0); w.y = abs(r.x) - a; if (w.y < 0.0) layer = 0.0; else diffuseColor.rgb *= 1.0 - 0.35 * exp(-w.y * 260.0); }
          if (uWear.y > 2.5 && arm) layer = 0.0; // a vest has no sleeves: those are of the T-shirt under it
          float shade = layer < 0.05 && !arm && !band ? 1.0 - 0.3 * exp(w.y * 160.0) : 1.0; vec3 plain = diffuseColor.rgb; diffuseColor.rgb = dressed(plain, shade, layer, r, w).rgb; if (!band && !trim && abs(past) < 1.6 * fwidth(past)) diffuseColor.rgb = (layer < 0.05 ? vec3(0.8, 0.79, 0.76) : ${near('stripes', 'linen')} ? diffuseColor.rgb : plain) * 0.8; } // the seam at the armhole
        #endif
        if (uStyle.y > 0.5 && vPiece.x > 1.9 && vPiece.x < 2.1 && abs(vRest.x) > 0.07) { float at = abs(vRest.z - 0.032); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.82, 0.8, 0.75), smoothstep(0.008, 0.007, at) * (1.0 - smoothstep(0.0018, 0.001, at))); }
        if (uStyle.x < 0.5 && isShirt && vRest.z < 0.01) { vec2 at = (vRest.xy - vec2(${MAP.x}, ${MAP.y})) / vec2(${MAP.w}, ${MAP.h}); if (all(greaterThan(at, vec2(0.0))) && all(lessThan(at, vec2(1.0)))) { float d = texture2D(uSpots, at).r - 0.5, px = fwidth(d) + 0.02; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.72, 0.44, 0.35), smoothstep(px, -px, d)); } }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec4 dent = seamOn * 0.00042 * 2.0 * vSeam / 1.2e-6 * exp(-vSeam * vSeam / 1.2e-6) * clamp(0.0016 / seamPx, 0.0, 1.0); // the slope of each groove
          vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition), r1 = cross(py, normal), r2 = cross(normal, px); float det = dot(px, r1); vec2 h = vec2(dot(dent, dFdx(vSeam)), dot(dent, dFdy(vSeam)));
          normal = normalize(abs(det) * normal - sign(det) * (h.x * r1 + h.y * r2)); }`); };
  m.customProgramCacheKey = () => key + 'kidcloth'; m.userData.style = style; m.userData.worn = worn; return m;
}
