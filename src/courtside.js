// The things around the basketball court of the main park, built from a film taken from the bench beside it. Each faces -z and stands on y = 0.
import * as THREE from 'three';
import { Model } from './build.js';

const K = '#1c1e21', STEEL = '#b9bec1', CONC = '#b8ab9c';
const hash = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
const V = (x, y, z) => new THREE.Vector3(x, y, z), tone = new THREE.Color();
// One pointed leaf, seen from both sides: from p along dir, `long` and `wide` in metres, lit as if it faced `out`.
function leaf(m, p, dir, out, long, wide, color, shade = 1) {
  const side = V().crossVectors(dir, out).normalize().multiplyScalar(wide / 2), mid = p.clone().addScaledVector(dir, long * 0.45), tip = p.clone().addScaledVector(dir, long), L = mid.clone().add(side), R = mid.clone().sub(side); tone.set(color).multiplyScalar(shade);
  for (const t of [[p, L, tip], [p, tip, R], [p, tip, L], [p, R, tip]]) for (const q of t) { m.pos.push(q.x, q.y, q.z); m.nor.push(out.x, out.y, out.z); m.col.push(tone.r, tone.g, tone.b); m.glow.push(0); }
}
function cloud(m, [x, y, z], [a, b, c], n, tones, seed, size = 0.3) { // a loose, flat cloud of feathery leaves
  for (let i = 0; i < n; i++) { const t = i * 2.39996 + seed, r = Math.sqrt((i + 0.5) / n), h = (hash(i, seed) - 0.5) * 2 * Math.sqrt(Math.max(0.1, 1 - r * r)), out = V(Math.cos(t) * r * 0.6, 0.75 + h * 0.3, Math.sin(t) * r * 0.6).normalize(), dir = V(Math.cos(t + hash(i, seed + 1) * 2 - 1), (hash(i, seed + 2) - 0.62) * 0.9, Math.sin(t + hash(i, seed + 1) * 2 - 1)).normalize(); leaf(m, V(x + Math.cos(t) * r * a, y + h * b, z + Math.sin(t) * r * c), dir, out, size * (0.75 + hash(i, seed + 3) * 0.6), size * 0.42, tones[i % tones.length], 0.7 + 0.35 * (h + 1) / 2); }
}
// ---- trees ----
const split = (m, from, dir, long, thick, depth, bark, seed, ends, wide = 0.3) => { // a limb that forks into two or three, each bending up again
  const to = from.map((p, i) => p + dir[i] * long); m.limb(from, to, thick, thick * 0.72, bark, depth > 2 ? 8 : depth ? 5 : 3); if (!depth) { ends.push(to); return; }
  const n = depth > 1 && hash(seed, 3) < 0.4 ? 3 : 2, turn = hash(seed, 1) * 6.28; for (let i = 0; i < n; i++) { const a = turn + i / n * 6.283 + hash(seed, i + 5) * 0.7, w = wide * (0.75 + hash(seed, i + 9) * 0.7), d = V(dir[0] + Math.cos(a) * w, dir[1] + 0.16, dir[2] + Math.sin(a) * w).normalize(); split(m, to, d.toArray(), long * (wide < 0.28 && depth === 3 ? 0.46 : 0.56 + hash(seed, i + 13) * 0.2), thick * 0.66, depth - 1, bark, seed * 1.7 + i * 3.1 + 1, ends, wide * 1.12); }
};
export function tallTree() { // a slim park tree: pale stems that part high up, and feathery leaves in a few loose clouds
  const m = new Model(), ends = [], bark = '#9a8f7d', G = ['#3f6231', '#4b7139', '#35552a', '#5c8444']; split(m, [0, 0, 0], [0.02, 1, 0.03], 4.5, 0.075, 3, bark, 4, ends, 0.27); m.limb([0.04, 3.1, 0.06], [-0.7, 4.7, 0.35], 0.035, 0.02, bark, 5); ends.push([-0.75, 4.8, 0.38]);
  ends.forEach(([x, y, z], i) => { const r = 0.6 + hash(i, 2) * 0.35; cloud(m, [x + (hash(i, 3) - 0.5) * 0.4, y + 0.05, z + (hash(i, 4) - 0.5) * 0.4], [r, 0.34, r], 62, G, i * 7 + 1, 0.27); cloud(m, [x * 0.82, y - 0.55, z * 0.82], [r * 0.8, 0.25, r * 0.8], 30, G, i * 7 + 4, 0.27); if (i % 2) cloud(m, [x * 0.9, y - 1.1, z * 0.9], [r * 0.6, 0.2, r * 0.6], 22, G, i * 7 + 5, 0.25); }); return m.geometry();
}
export function bareTree() { // the same tree with its leaves dropped: a fan of grey twigs with a few dark pods
  const m = new Model(), ends = [], B = '#9b958a'; split(m, [0, 0, 0], [0.03, 1, -0.02], 3.1, 0.1, 4, B, 11, ends, 0.31);
  ends.forEach(([x, y, z], i) => { for (let k = 0; k < 3; k++) { const a = i * 2.4 + k * 2.1, l = 0.35 + hash(i, k) * 0.45; m.limb([x, y - k * 0.14, z], [x + Math.cos(a) * l * 0.5, y + l, z + Math.sin(a) * l * 0.5], 0.01, 0.004, B, 3); } if (hash(i, 6) < 0.5) cloud(m, [x, y + 0.3, z], [0.14, 0.1, 0.14], 7, ['#4b4f3a', '#5d5a44'], i, 0.13); }); return m.geometry();
}
// ---- hedges, 2 m a piece ----
const hedge = (tones, high, deep, { n, long, wide, up, flower }) => { // a dark heart with leaves standing out all over it: slender and upright, or broad
  const m = new Model(); m.box(0, 0, 0, 2, high * 0.88, deep * 0.82, new THREE.Color(tones[0]).multiplyScalar(0.62)); m.box(0, 0, 0, 2, 0.03, deep * 1.25, '#5b4636');
  for (let i = 0; i < n; i++) { const a = hash(i, 1), b = hash(i, 2), c = hash(i, 3), face = c < 0.4 ? 0 : c < 0.86 ? (i % 2 ? 1 : -1) : (i % 2 ? 2 : -2), lump = 0.03 * Math.sin(a * 19) * Math.cos(b * 11), out = face === 0 ? V(0, 1, (b - 0.5) * 0.8) : Math.abs(face) === 1 ? V(0, 0.35, face) : V(Math.sign(face), 0.35, 0); out.normalize();
    const p = face === 0 ? V(a * 2 - 1, high * 0.88 + lump, (b - 0.5) * deep * 0.9) : Math.abs(face) === 1 ? V(a * 2 - 1, high * (0.06 + 0.84 * b), face * (deep * 0.42 + lump)) : V(Math.sign(face) * 1, high * (0.06 + 0.84 * b), (a - 0.5) * deep * 0.85);
    const dir = V((hash(i, 4) - 0.5) * 1.3, up + (hash(i, 5) - 0.5) * 0.7, (hash(i, 6) - 0.5) * 1.3).addScaledVector(out, 0.55).normalize(); leaf(m, p, dir, out.clone().lerp(dir, 0.25).normalize(), long * (0.7 + hash(i, 7) * 0.6), wide, tones[Math.floor(hash(i, 8) * tones.length)], face === 0 ? 1.05 : 0.55 + 0.5 * p.y / high); }
  if (flower) for (let i = 0; i < 4; i++) { const s = i % 2 ? 1 : -1, x = (hash(i, 21) - 0.5) * 1.8, y = high * (0.45 + hash(i, 22) * 0.5); for (let k = 0; k < 5; k++) { const a = k / 5 * 6.283; leaf(m, V(x, y, s * deep * 0.53), V(Math.cos(a), Math.sin(a), s * 0.5).normalize(), V(0, 0.2, s).normalize(), 0.055, 0.05, '#c21f45'); } } return m.geometry();
};
export function topiary() { // a round shrub on a stem, its new leaves orange at the top
  const m = new Model(); m.cyl(0, 0, 0, 0.025, 0.018, 0.75, '#6a5746', {}, 6); m.add(new THREE.IcosahedronGeometry(1, 1), '#39421f', { y: 1.08, s: [0.27, 0.42, 0.27] });
  for (let i = 0; i < 620; i++) { const y = 1 - 2 * (i + 0.5) / 620, r = Math.sqrt(1 - y * y), a = i * 2.39996, out = V(Math.cos(a) * r, y, Math.sin(a) * r), t = (y + 1) / 2 + (hash(i, 1) - 0.5) * 0.35; leaf(m, V(out.x * 0.29, 1.08 + y * 0.45, out.z * 0.29), V(out.x + (hash(i, 2) - 0.5) * 1.2, out.y + 0.6, out.z + (hash(i, 3) - 0.5) * 1.2).normalize(), out, 0.12, 0.042, t > 1 ? '#a8523c' : t > 0.8 ? '#94763c' : t > 0.45 ? '#6d7636' : '#4c6130'); } return m.geometry();
}
// ---- the gable shelter at the far side of the court: you look right through it ----
export const GABLE = { w: 4.6, d: 3.4, eaves: 3.05, top: 5.35 }; // wide along the court, deep away from it
export function gable() {
  const m = new Model(), { w, d, eaves, top } = GABLE, C = '#dccbbd', T = 0.5, half = w / 2; m.box(0, 0, 0, d + 0.7, 0.16, w + 0.7, '#37373b'); m.box(0, 0.16, 0, d + 0.3, 0.02, w - 1, '#c3b7a9');
  const slope = Math.atan2(top - eaves, half), inner = T / Math.cos(slope);
  for (const x of [-d / 2 + 0.25, d / 2 - 0.25]) { // a frame at each end, in one piece
    const s = new THREE.Shape([[-half, 0.16], [-half, eaves], [0, top], [half, eaves], [half, 0.16], [half - T, 0.16], [half - T, eaves - T * 0.35], [0, top - inner], [-half + T, eaves - T * 0.35], [-half + T, 0.16]].map(q => new THREE.Vector2(...q)));
    const g = new THREE.ExtrudeGeometry(s, { depth: T, bevelEnabled: false }); g.rotateY(Math.PI / 2); m.add(g.index ? g.toNonIndexed() : g, C, { x: x - T / 2 });
  }
  for (const s of [-1, 1]) { const long = Math.hypot(half, top - eaves); m.add(new THREE.BoxGeometry(d - 0.5, 0.1, long), '#2c2d31', { y: (eaves + top) / 2 - 0.42, z: s * half * 0.5, rx: s * slope }); m.add(new THREE.BoxGeometry(d - 1, 0.12, long + 0.5), '#4a4244', { y: (eaves + top) / 2 - 0.08, z: s * (half * 0.5 + 0.12), rx: s * slope }); m.box(0, 0.16, s * (half - 0.95), 1.9, 0.46, 0.5, '#2a2b2f'); }
  return m.geometry();
}
// ---- seats, bins and signs ----
export const bench = () => { const m = new Model(); m.box(0, 0, 0, 1.9, 0.4, 0.42, CONC); m.box(0, 0.4, 0, 1.96, 0.06, 0.48, '#c6b9a9'); return m.geometry(); };
export const cube = () => { const m = new Model(); m.box(0, 0, 0, 0.95, 0.45, 0.45, '#c3b19c'); return m.geometry(); };
export function blueBin() { // a bright blue bin with a window on each side and a stepped lid
  const m = new Model(), B = '#1f55c4', D = '#1846a6'; m.box(0, 0, 0, 0.5, 0.06, 0.5, K); m.box(0, 0.06, 0, 0.52, 0.52, 0.52, B); for (const x of [-1, 1]) for (const z of [-1, 1]) m.box(x * 0.21, 0.58, z * 0.21, 0.13, 0.3, 0.13, B); m.box(0, 0.58, 0, 0.36, 0.3, 0.36, '#16233f'); m.box(0, 0.88, 0, 0.62, 0.09, 0.62, B); m.box(0, 0.97, 0, 0.5, 0.06, 0.5, D); m.box(0, 1.03, 0, 0.36, 0.05, 0.36, B); for (const s of [-1, 1]) { m.box(s * 0.262, 0.16, 0, 0.012, 0.3, 0.3, D); m.box(0, 0.16, s * 0.262, 0.3, 0.3, 0.012, D); } return m.geometry();
}
export function firPosts() { // two dark posts with flat green fir trees on top, and a tall white board of lines between them
  const m = new Model(), G = '#157a5c', fir = (x, y, z, k) => { for (let i = 0; i < 3; i++) m.slab([[-0.42 * k * (1 - i * 0.2), y + i * 0.27 * k], [0.42 * k * (1 - i * 0.2), y + i * 0.27 * k], [0, y + (i * 0.27 + 0.48) * k]], 0.05, G, { axis: 'z', x, z }); };
  m.cyl(-0.22, 0, 0, 0.045, 0.045, 3.5, K, {}, 8); m.cyl(0.22, 0, 0.1, 0.045, 0.045, 2.95, K, {}, 8); fir(-0.22, 3.3, -0.05, 1.05); fir(0.22, 2.75, 0.05, 1); m.box(0, 0.75, 0.03, 0.32, 2, 0.03, '#cfe3df'); for (let i = 0; i < 9; i++) m.box(-0.02, 0.92 + i * 0.2, 0.01, 0.2, 0.05, 0.008, i % 3 ? '#6f8f8a' : '#3f6c66'); return m.geometry();
}
export const roundSign = () => { const m = new Model(); m.cyl(0, 0, 0, 0.03, 0.03, 1.5, '#8b9196', {}, 8); m.add(new THREE.CylinderGeometry(0.34, 0.34, 0.03, 24), '#8a8f92', { y: 1.5, rx: Math.PI / 2 }); m.add(new THREE.CylinderGeometry(0.31, 0.31, 0.036, 24), '#e7ebea', { y: 1.5, rx: Math.PI / 2 }); m.box(0, 1.48, -0.02, 0.44, 0.03, 0.006, '#5a6064'); return m.geometry(); };
export function tapeRed() { const m = new Model(), W = 5; for (let i = 0; i < 16; i++) { const t = (i + 0.5) / 16, s = 1 - (2 * t - 1) ** 2; m.box((t - 0.5) * W, 1.05 - s * 0.12, 0, W / 16, 0.07, 0.008, i % 2 ? '#f2eeea' : '#d3324a'); } return m.geometry(); }
// ---- bicycles and slippers ----
function bike({ frame, fork, guard, basket, hub }) { // a child's bicycle with training wheels, the front to -z
  const m = new Model(), R = 0.215, F = -0.42, B = 0.34, wheel = z => { m.add(new THREE.TorusGeometry(R, 0.028, 8, 26), K, { y: R + 0.028, z, ry: Math.PI / 2 }); m.add(new THREE.TorusGeometry(R - 0.03, 0.008, 5, 26), '#a9aeb2', { y: R + 0.028, z, ry: Math.PI / 2 }); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; m.limb([0, R + 0.028, z], [0, R + 0.028 + Math.sin(a) * (R - 0.03), z + Math.cos(a) * (R - 0.03)], 0.003, 0.003, '#90969b', 3); } m.cyl(0, R, z, 0.022, 0.022, 0.05, hub, { rz: Math.PI / 2 }, 8); }; wheel(F); wheel(B);
  const ax = R + 0.028, head = [0, 0.62, -0.25], crank = [0, 0.25, 0.02], seat = [0, 0.56, 0.16]; m.limb(head, crank, 0.026, 0.026, frame, 8); m.limb([0, 0.52, -0.28], [0, 0.34, 0.06], 0.02, 0.02, frame, 8); m.limb(crank, seat, 0.022, 0.018, frame, 8); m.limb(seat, [0, 0.66, 0.19], 0.014, 0.014, STEEL, 6);
  for (const s of [-1, 1]) { m.limb([s * 0.045, 0.5, -0.29], [s * 0.05, ax, F], 0.016, 0.013, fork, 6); m.limb([s * 0.02, 0.5, 0.15], [s * 0.05, ax, B], 0.01, 0.01, frame, 5); m.limb([s * 0.02, 0.25, 0.03], [s * 0.05, ax, B], 0.01, 0.01, frame, 5); m.limb([0, 0.77, -0.24], [s * 0.25, 0.83, -0.17], 0.011, 0.011, K, 6); m.limb([s * 0.17, 0.81, -0.19], [s * 0.27, 0.835, -0.165], 0.019, 0.019, K, 7); m.limb([s * 0.05, ax, B], [s * 0.2, 0.1, B + 0.06], 0.009, 0.009, K, 4); m.add(new THREE.CylinderGeometry(0.062, 0.062, 0.028, 12), K, { x: s * 0.215, y: 0.062, z: B + 0.06, rz: Math.PI / 2 }); m.cyl(s * 0.215, 0.045, B + 0.06, 0.03, 0.03, 0.034, hub, { rz: Math.PI / 2 }, 8); m.box(s * 0.11, 0.18 + (s > 0 ? 0.1 : 0), 0.02 + s * 0.05, 0.08, 0.018, 0.05, K); }
  m.limb(head, [0, 0.78, -0.24], 0.018, 0.016, STEEL, 7); m.add(new THREE.SphereGeometry(0.1, 10, 6), K, { y: 0.68, z: 0.2, s: [0.75, 0.34, 1.25] }); m.add(new THREE.CylinderGeometry(0.075, 0.075, 0.014, 14), frame, { x: 0.045, y: 0.25, z: 0.02, rz: Math.PI / 2 });
  for (const [z, a] of [[F, 0.5], [B, -0.5]]) m.add(new THREE.BoxGeometry(0.06, 0.012, 0.26), guard, { y: ax + R + 0.05, z: z + a * 0.16, rx: a * 0.7 });
  if (basket) { for (let i = 0; i < 4; i++) m.add(new THREE.TorusGeometry(0.13 + i * 0.008, 0.005, 4, 16), K, { y: 0.55 + i * 0.05, z: -0.5, rx: Math.PI / 2, s: [1.1, 0.8, 1] }); for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283; m.limb([Math.cos(a) * 0.14, 0.55, -0.5 + Math.sin(a) * 0.1], [Math.cos(a) * 0.17, 0.71, -0.5 + Math.sin(a) * 0.125], 0.003, 0.003, K, 3); } m.box(0, 0.54, -0.5, 0.26, 0.008, 0.18, K); m.ball(-0.12, 0.85, -0.2, 0.025, '#2aa06a', {}, 8); } return m.geometry();
}
export const slippers = () => { const m = new Model(); for (const [x, z, a] of [[-0.07, 0, 0.1], [0.08, 0.05, -0.25]]) { m.box(x, 0, z, 0.085, 0.018, 0.24, '#d9cdbb', { ry: a }); m.limb([x - 0.035, 0.02, z + 0.01], [x, 0.05, z - 0.06], 0.008, 0.008, '#efe8dc', 4); m.limb([x + 0.035, 0.02, z + 0.01], [x, 0.05, z - 0.06], 0.008, 0.008, '#efe8dc', 4); } return m.geometry(); };
// ---- the exercise corner ----
export function walker() { // two dark leaning frames and hanging foot rails
  const m = new Model(); for (const x of [-0.62, 0.62]) { m.limb([x, 0, -0.42], [x, 1.5, 0], 0.06, 0.06, K, 10); m.limb([x, 0, 0.42], [x, 1.5, 0], 0.06, 0.06, K, 10); } m.limb([-0.75, 1.45, 0], [0.75, 1.45, 0], 0.045, 0.045, K, 9);
  for (const [x, a] of [[-0.25, 0.25], [0.25, -0.25]]) { m.limb([x, 1.42, 0], [x, 0.24, a], 0.024, 0.024, STEEL, 7); m.box(x, 0.18, a, 0.16, 0.05, 0.42, '#2a2c2f'); m.limb([x, 1.42, 0], [x, 1.65, -a * 0.6], 0.018, 0.018, STEEL, 6); } return m.geometry();
}
export function wheels() { // a big pale wheel on each side of a leaning dark post
  const m = new Model(); m.limb([0, 0, 0.35], [0, 1.95, -0.2], 0.065, 0.065, K, 10); m.limb([0, 0, -0.45], [0, 1.1, 0.04], 0.05, 0.05, K, 9); for (const s of [-1, 1]) { m.add(new THREE.TorusGeometry(0.46, 0.022, 8, 30), '#d9dddf', { x: s * 0.22, y: 1.35, z: -0.05, ry: Math.PI / 2 }); for (let i = 0; i < 3; i++) { const a = i * 1.047; m.limb([s * 0.22, 1.35 - Math.sin(a) * 0.46, -0.05 - Math.cos(a) * 0.46], [s * 0.22, 1.35 + Math.sin(a) * 0.46, -0.05 + Math.cos(a) * 0.46], 0.012, 0.012, '#d9dddf', 5); } m.limb([0, 1.35, -0.05], [s * 0.26, 1.35, -0.05], 0.03, 0.03, K, 7); } return m.geometry();
}
export function legPress() { // a seat with a back on a bent frame, and two foot plates
  const m = new Model(); for (const x of [-0.2, 0.2]) { m.limb([x, 0, 0.42], [x, 0.5, 0.25], 0.03, 0.03, K, 8); m.limb([x, 0.5, 0.25], [x, 0.48, -0.25], 0.03, 0.03, K, 8); m.limb([x, 0.48, -0.25], [x, 0, -0.34], 0.03, 0.03, K, 8); m.limb([x, 0.3, -0.3], [x, 0.16, -0.78], 0.022, 0.022, STEEL, 6); m.box(x, 0.1, -0.84, 0.16, 0.24, 0.04, '#9aa0a3', { rx: -0.4 }); } m.box(0, 0.5, 0, 0.46, 0.05, 0.46, '#2b2d31'); m.box(0, 0.62, 0.24, 0.44, 0.5, 0.05, '#2b2d31', { rx: 0.14 }); return m.geometry();
}
export function skip() { // a dark green open trailer full of sacks and builders' rubbish
  const m = new Model(), G = '#2f4a3c'; m.box(0, 0.45, 0, 1.7, 0.06, 3, G); for (const s of [-1, 1]) { m.box(s * 0.85, 0.45, 0, 0.05, 0.62, 3, G); m.box(0, 0.45, s * 1.5, 1.7, 0.62, 0.05, G); for (const z of [-0.45, 0.45]) m.add(new THREE.CylinderGeometry(0.3, 0.3, 0.18, 14), K, { x: s * 0.72, y: 0.3, z, rz: Math.PI / 2 }); } m.limb([0, 0.45, -1.5], [0, 0.42, -2.3], 0.04, 0.04, K, 6);
  for (let i = 0; i < 11; i++) { const r = 0.24 + hash(i, 1) * 0.16; m.add(new THREE.IcosahedronGeometry(r, 1), ['#ece7dd', '#d9cfc0', '#c5b49c', '#e9c9bd'][i % 4], { x: (hash(i, 2) - 0.5) * 1.2, y: 0.95 + hash(i, 3) * 0.28, z: (i / 10 - 0.5) * 2.5, s: [1.2, 0.75, 1.1] }); } return m.geometry();
}
export const PINK = { frame: '#eda0e6', fork: '#bcabf0', guard: '#26282b', hub: '#3a3d40' }, BLUE = { frame: '#1f8fc4', fork: '#ef4f6e', guard: '#ef4f6e', hub: '#e8512f', basket: 1 };
export const SIDE = { gable, bench, cube, blueBin, firPosts, roundSign, tapeRed, slippers, walker, wheels, legPress, skip, topiary, bikePink: () => bike(PINK), bikeBlue: () => bike(BLUE), hedgeDark: () => hedge(['#465038', '#55613f', '#3b452f', '#66704a'], 0.66, 1.05, { n: 620, long: 0.17, wide: 0.028, up: 1.1 }), hedgeRed: () => hedge(['#6b3a41', '#7d474a', '#565338', '#5a3138'], 0.5, 0.9, { n: 380, long: 0.13, wide: 0.06, up: 0.3 }), hedgeGreen: () => hedge(['#3f7a2f', '#549240', '#33662a', '#68a24c'], 0.98, 1, { n: 620, long: 0.15, wide: 0.085, up: 0.1, flower: 1 }) };
export const SIDE_LEAFY = ['hedgeDark', 'hedgeRed', 'hedgeGreen', 'topiary'];
