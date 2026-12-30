// The young street trees of The Grove: a slim mottled trunk, a tall narrow column of pointed glossy leaves,
// two timber stakes with crossbars, and a ring of dark mulch. Every leaf is real geometry. Trees close to the
// rider are drawn in full; the rest use a version with fewer, bigger leaves.
import * as THREE from 'three';
import { Model, townMaterial } from './build.js';
import { leafGlow } from './glow.js';
import { time } from './noise.js';
import { FLAT, MIRRORED } from './fx.js';

export const VARIANTS = [ // height, width of the column, how bushy it is low down, colour of the stakes
  { seed: 11, tall: 6.1, wide: 1, low: 1, wood: ['#c9a97c', '#b8966a'] }, { seed: 47, tall: 5.4, wide: 1.12, low: 1.25, wood: ['#c4a274', '#a98a62'] }, { seed: 83, tall: 6.6, wide: 0.9, low: 0.85, wood: ['#a8653f', '#6b4632'] },
];
export const PARK = [ // park trees: a clear trunk, a loose rounded crown, three stakes in a tripod
  { seed: 23, tall: 5.8, wide: 1.5, low: 0, foot: 2.3, round: true, wood: ['#8b7d6a', '#a08f77'] }, { seed: 61, tall: 5, wide: 1.25, low: 0, foot: 2.1, round: true, wood: ['#9a8a72', '#83745f'] }, { seed: 97, tall: 7, wide: 1.7, low: 0, foot: 2.6, round: true, wood: ['#857663', '#9b8a70'] },
];
const mix = (a, b, t) => a + (b - a) * t;
export function streetTree(v, full = true) {
  const FOOT = v.foot ?? 1.35; // where the leaves begin
  let seed = v.seed; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, m = new Model(), c = new THREE.Color(), d = new THREE.Color();
  const tri = (pts, nor, col, sway) => { for (let i = 0; i < 3; i++) { m.pos.push(...pts[i]); m.nor.push(...nor); m.col.push(col.r, col.g, col.b); m.glow.push(0); sways.push(sway); } }, sways = [], settle = () => { while (sways.length < m.glow.length) sways.push(0); }, done = () => { const g = m.geometry(); g.setAttribute('sway', new THREE.Float32BufferAttribute(sways, 1)); return g; };
  const lean = y => [Math.sin(y * 1.1 + v.seed) * 0.035 * Math.min(1, y), Math.cos(y * 0.9 + v.seed * 2) * 0.035 * Math.min(1, y)]; // the trunk is never quite straight
  // width of the column: fullest near the bottom, a slight waist, then nearly as wide until it rounds off at the top
  const reach = y => { const t = (y - FOOT) / (v.tall - FOOT); if (v.round) return v.wide * Math.sqrt(Math.max(0.05, 1 - (1.9 * t - 0.85) ** 2)) * (0.86 + 0.2 * Math.sin(t * 9 + v.seed)); return v.wide * (0.72 + 0.17 * v.low * Math.exp(-(((t - 0.12) / 0.13) ** 2)) + 0.08 * Math.sin(t * 12 + v.seed)) * Math.min(1, Math.max(0.2, 1.06 - t) ** 0.6 * 1.9) * Math.min(1, 0.6 + t * 6); };

  // trunk, in short lengths so that the pale lichen patches show
  const N = full ? 22 : 4, seg = full ? 9 : 4, girth = y => (v.stout ?? 1) * (mix(0.062, 0.014, Math.min(1, y / v.tall)) + 0.025 * Math.exp(-y * 9));
  const ring = y => { const [x, z] = lean(y); return Array.from({ length: seg }, (_, i) => { const a = i / seg * Math.PI * 2, r = girth(y) * (1 + 0.1 * Math.sin(i * 2.7 + y * 9)); return [x + Math.cos(a) * r, y, z + Math.sin(a) * r, Math.cos(a), Math.sin(a)]; }); };
  for (let k = 0; k < N; k++) { const y0 = v.tall * 0.95 * (k / N) ** 1.25, y1 = v.tall * 0.95 * ((k + 1) / N) ** 1.25, a = ring(y0), b = ring(y1); for (let i = 0; i < seg; i++) { const j = (i + 1) % seg, n = [a[i][3], 0, a[i][4]]; c.set('#6f6353').lerp(d.set(rnd() < 0.3 ? '#a3a08c' : '#4d4236'), rnd() * 0.75); tri([a[i], b[i], b[j]].map(p => p.slice(0, 3)), n, c, 0); tri([a[i], b[j], a[j]].map(p => p.slice(0, 3)), n, c, 0); } }

  // leaves: pointed ovals, folded along the middle, fanned out along the branches
  const up = new THREE.Vector3(0, 1, 0), out = new THREE.Vector3(), side = new THREE.Vector3(), face = new THREE.Vector3(), nor = new THREE.Vector3();
  const leaf = (x, y, z, dir, size, edge) => {
    side.crossVectors(dir, up).normalize().applyAxisAngle(dir, (rnd() - 0.5) * 2.4); face.crossVectors(side, dir).normalize(); const w = size * (0.19 + rnd() * 0.05), at = (l, s, h) => [x + dir.x * l + side.x * s + face.x * h, y + dir.y * l + side.y * s + face.y * h, z + dir.z * l + side.z * s + face.z * h];
    nor.set(x, 0.25, z).normalize().multiplyScalar(0.85).addScaledVector(face, face.y < 0 ? -0.75 : 0.75).normalize(); const r = rnd(), young = edge > 0.75 && r < 0.2; // new leaves at the tips are yellow-green
    c.set(young ? '#7d9a3c' : r < 0.55 ? '#2f5227' : r < 0.85 ? '#3b632c' : '#4a7434').multiplyScalar(mix(0.38, 0.9, edge) * (0.85 + rnd() * 0.3)); const n = nor.toArray(), k = 0.12 * w, sway = 0.4 + edge;
    const A = at(0, 0, 0), T = at(size, 0, -size * 0.14);
    if (full) { const M = at(size * 0.5, 0, -k); for (const q of [1, -1]) { const P = at(size * 0.24, w * 0.86 * q, w * 0.3), Q = at(size * 0.62, w * 0.88 * q, w * 0.24); tri([A, P, M], n, c, sway); tri([P, Q, M], n, c, sway); tri([Q, T, M], n, c, sway); c.multiplyScalar(0.86); } }
    else { const L = at(size * 0.45, w, 0), R = at(size * 0.45, -w, 0); tri([A, T, L], n, c, sway); tri([A, R, T], n, c, sway); }
  };
  const branches = full ? 92 : 46, each = full ? 27 : 10, big = full ? [0.16, 0.25] : [0.36, 0.5]; let turn = v.seed;
  for (let b = 0; b < branches; b++) {
    const t = (b + rnd() * 0.8) / branches, y = mix(FOOT + 0.05, v.tall - 0.22, t), long = reach(y) * (0.8 + rnd() * 0.35), rise = mix(0.12, 0.62, t) + rnd() * 0.25; turn += 2.39996 + (rnd() - 0.5) * 0.6; const [x0, z0] = lean(y - long * rise * 0.6), y0 = y - long * rise * 0.6;
    const point = s => [x0 + Math.cos(turn) * long * s, y0 + long * rise * s - 0.1 * v.low * s * s * (1 - t), z0 + Math.sin(turn) * long * s];
    if (full && b % 2 === 0) { m.limb([x0, y0, z0], point(0.8), 0.012, 0.005, '#54483a', 3); settle(); }
    for (let i = 0; i < each; i++) {
      const s = Math.min(1, 0.22 + 0.8 * Math.sqrt((i + rnd()) / each)), [x, h, z] = point(s), puff = 0.17 * long + 0.05, a = turn + (rnd() - 0.5) * 2.6;
      out.set(Math.cos(a), (rnd() - 0.42) * 1.1, Math.sin(a)).normalize(); leaf(x + (rnd() - 0.5) * puff * 1.8, h + (rnd() - 0.5) * puff * 2, z + (rnd() - 0.5) * puff * 1.8, out, mix(big[0], big[1], rnd()) * (t > 0.92 ? 0.8 : 1), Math.min(1, s * 0.85 + rnd() * 0.25));
    }
  }
  // a tuft at the very top
  for (let i = 0; i < (full ? 34 : 8); i++) { const a = i * 2.4, [x, z] = lean(v.tall); out.set(Math.cos(a) * 0.7, 0.35 + rnd() * 0.7, Math.sin(a) * 0.7).normalize(); leaf(x + Math.cos(a) * 0.05, v.tall - 0.36 * rnd(), z + Math.sin(a) * 0.05, out, mix(...big, rnd()) * 0.85, 1); }

  // two stakes leaning in a little, one crossbar at the top and one half way, and the strap round the trunk
  const post = (a, b, w, color) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), dir = B.clone().sub(A), q = new THREE.BoxGeometry(w, dir.length(), w * 0.62); q.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, dir.normalize())); A.add(B).multiplyScalar(0.5); m.add(q, color, { x: A.x, y: A.y, z: A.z }); };
  if (v.bare) { settle(); return done(); } // no stakes and no mulch: a grown tree
  if (v.round) { const foot = [0, 1, 2].map(i => i * 2.094 + 0.4), at = (i, r, y) => [Math.cos(foot[i % 3]) * r, y, Math.sin(foot[i % 3]) * r]; for (let i = 0; i < 3; i++) { post(at(i, 0.72, 0), at(i, 0.24, 2.05), 0.075, v.wood[0]); post(at(i, 0.27, 1.98), at(i + 1, 0.27, 1.98), 0.07, v.wood[1]); if (full) post(at(i, 0.47, 1.1), at(i + 1, 0.47, 1.1), 0.06, v.wood[1]); } settle(); return done(); }
  for (const s of [-1, 1]) post([s * 0.43, 0, 0.04 * s], [s * 0.355, 1.56, 0], 0.085, v.wood[0]);
  if (full) { post([-0.4, 1.47, 0.05], [0.4, 1.5, 0.05], 0.06, v.wood[1]); post([-0.42, 0.84, 0.045], [0.42, 0.86, 0.045], 0.055, v.wood[1]); const [x, z] = lean(1.45); m.cyl(x, 1.42, z + 0.012, 0.072, 0.072, 0.07, '#23211f', {}, 9); } else post([-0.4, 1.47, 0.05], [0.4, 1.5, 0.05], 0.07, v.wood[1]);
  settle();
  // mulch: a low, ragged heap
  const rim = full ? 18 : 7; let last; for (let i = 0; i <= rim; i++) { const a = i / rim * Math.PI * 2, r = 0.52 + 0.09 * Math.sin(a * 3 + v.seed) + 0.05 * Math.sin(a * 7), p = [Math.cos(a) * r, 0.012, Math.sin(a) * r], q = [p[0] * 0.55, 0.055, p[2] * 0.55]; if (last) { c.set('#2b2019').multiplyScalar(0.8 + rnd() * 0.5); tri([last[0], last[1], p], [0, 1, 0], c, 0); tri([p, last[1], q], [0, 1, 0], c, 0); tri([last[1], [0, 0.08, 0], q], [0, 1, 0], c, 0); } last = [p, q]; }
  if (full) { for (let i = 0; i < 70; i++) { const a = rnd() * 6.283, r = Math.sqrt(rnd()) * 0.6, x = Math.cos(a) * r, z = Math.sin(a) * r, y = 0.075 * (1 - r) + 0.02, b = rnd() * 6.28, l = 0.03 + rnd() * 0.05; c.set(rnd() < 0.5 ? '#3d2c20' : '#1f1713'); tri([[x, y, z], [x + Math.sin(b) * l * 0.4, y + 0.022, z - Math.cos(b) * l * 0.4], [x + Math.cos(b) * l, y + 0.008, z + Math.sin(b) * l]], [0, 1, 0], c, 0); } }
  return done();
}

function treeMaterial() {
  const m = townMaterial(THREE.MeshStandardMaterial, { roughness: 0.52, side: THREE.DoubleSide }), base = m.onBeforeCompile;
  m.onBeforeCompile = s => {
    base(s); s.uniforms.uTime = time; const put = (k, at, text) => { if (!s[k].includes(at)) throw Error(`shader has no ${at}`); s[k] = s[k].replace(at, `${at}\n${text}`); };
    put('vertexShader', '#include <common>', 'attribute float sway; uniform float uTime;');
    put('vertexShader', '#include <begin_vertex>', `{ vec2 root = instanceMatrix[3].xz; float gust = 0.5 + 0.5 * sin(uTime * 0.7 + root.x * 0.05 + root.y * 0.04); transformed += sway * vec3(0.012, 0.008, 0.012) * (0.4 + gust) * sin(uTime * vec3(3.1, 4.3, 2.7) + position.yzx * 7.0 + root.x); transformed.xz += 0.0016 * position.y * position.y * gust; }`);
    put('fragmentShader', '#include <normal_fragment_begin>', 'normal = normalize(vNormal);'); leafGlow(s, 1.1); // a leaf is lit the same on both sides, and the sun shines through
  };
  m.customProgramCacheKey = () => 'street-tree'; return m;
}

// Each tree is drawn in full only for the picture itself. Its shadow and its reflection come from the light version.
export function makeStreetTrees(scene, list, { near = 30, far = 380, shade = 60, variants = VARIANTS } = {}) { // list: [x, z, heading, size, height of the ground]
  const at = list.map(([x, z, h, s, y = 0], i) => ({ x, z, kind: Math.abs(Math.round(x * 7 + z * 13)) % variants.length, m: new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -h + Math.PI / 2 + (i % 2) * Math.PI), new THREE.Vector3(1, 1, 1).multiplyScalar(s)) }));
  const material = treeMaterial(), unseen = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide }), sets = variants.map((v, kind) => {
    const n = Math.max(1, at.filter(t => t.kind === kind).length), light = streetTree(v, false), make = (geo, mat, layer, test) => { const q = new THREE.InstancedMesh(geo, mat, n); q.name = 'street-tree'; q.count = 0; q.frustumCulled = false; q.receiveShadow = true; q.layers.set(layer); q.userData.test = test; scene.add(q); return q; };
    const all = [make(streetTree(v, true), material, FLAT, d => d < near), make(light, material, FLAT, d => d >= near && d < far), make(light, material, MIRRORED, d => d < 130), make(light, unseen, FLAT, d => d < shade)]; all[3].castShadow = true; return all;
  }); let px = Infinity, pz = 0;
  return { sets, list: at, thin() { near = 9; px = Infinity; }, update(x, z) {
    if (Math.hypot(x - px, z - pz) < 3) return; px = x; pz = z; for (const s of sets) for (const q of s) q.count = 0;
    for (const t of at) { const d = Math.hypot(t.x - x, t.z - z); for (const q of sets[t.kind]) if (q.userData.test(d)) q.setMatrixAt(q.count++, t.m); }
    for (const s of sets) for (const q of s) { q.visible = q.count > 0; q.instanceMatrix.needsUpdate = true; }
  } };
}
