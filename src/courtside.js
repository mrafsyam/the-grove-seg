// The things around the basketball court of the main park, built from a film taken from the bench beside it. Each faces -z and stands on y = 0.
import * as THREE from 'three';
import { Model } from './build.js';

const K = '#1c1e21', STEEL = '#b9bec1', CONC = '#b8ab9c';
const hash = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
const V = (x, y, z) => new THREE.Vector3(x, y, z), tone = new THREE.Color();
// One pointed leaf, seen from both sides: from p along dir, `long` and `wide` in metres, lit as if it faced `out`.
export function leaf(m, p, dir, out, long, wide, color, shade = 1) {
  const side = V().crossVectors(dir, out).normalize().multiplyScalar(wide / 2), mid = p.clone().addScaledVector(dir, long * 0.45), tip = p.clone().addScaledVector(dir, long), L = mid.clone().add(side), R = mid.clone().sub(side); tone.set(color).multiplyScalar(shade);
  for (const t of [[p, L, tip], [p, tip, R], [p, tip, L], [p, R, tip]]) for (const q of t) { m.pos.push(q.x, q.y, q.z); m.nor.push(out.x, out.y, out.z); m.col.push(tone.r, tone.g, tone.b); m.glow.push(0); }
}
export function needle(m, p, dir, out, long, wide, color, shade) { // the same in half the triangles, for trees with very many
  const s = V().crossVectors(dir, out).normalize().multiplyScalar(wide / 2), a = p.clone().add(s), b = p.clone().sub(s), tip = p.clone().addScaledVector(dir, long); tone.set(color).multiplyScalar(shade); for (const q of [a, b, tip, b, a, tip]) { m.pos.push(q.x, q.y, q.z); m.nor.push(out.x, out.y, out.z); m.col.push(tone.r, tone.g, tone.b); m.glow.push(0); }
}
function cloud(m, [x, y, z], [a, b, c], n, tones, seed, size = 0.3) { // a loose, flat cloud of feathery leaves
  for (let i = 0; i < n; i++) { const t = i * 2.39996 + seed, r = Math.sqrt((i + 0.5) / n), h = (hash(i, seed) - 0.5) * 2 * Math.sqrt(Math.max(0.1, 1 - r * r)), out = V(Math.cos(t) * r * 0.6, 0.75 + h * 0.3, Math.sin(t) * r * 0.6).normalize(), dir = V(Math.cos(t + hash(i, seed + 1) * 2 - 1), (hash(i, seed + 2) - 0.62) * 0.9, Math.sin(t + hash(i, seed + 1) * 2 - 1)).normalize(); leaf(m, V(x + Math.cos(t) * r * a, y + h * b, z + Math.sin(t) * r * c), dir, out, size * (0.75 + hash(i, seed + 3) * 0.6), size * 0.42, tones[i % tones.length], 0.7 + 0.35 * (h + 1) / 2); }
}
// ---- trees ----
const split = (m, from, dir, long, thick, depth, bark, seed, ends, wide = 0.3) => { // a limb that forks into two or three, each bending up again
  const to = from.map((p, i) => p + dir[i] * long); m.limb(from, to, thick, thick * 0.72, bark, depth > 2 ? 8 : depth ? 5 : 3); if (!depth) { ends.push(to); return; }
  const n = depth > 1 && hash(seed, 3) < 0.4 ? 3 : 2, turn = hash(seed, 1) * 6.28; for (let i = 0; i < n; i++) { const a = turn + i / n * 6.283 + hash(seed, i + 5) * 0.7, w = wide * (0.75 + hash(seed, i + 9) * 0.7), d = V(dir[0] + Math.cos(a) * w, dir[1] + 0.16, dir[2] + Math.sin(a) * w).normalize(); split(m, to, d.toArray(), long * (wide < 0.28 && depth === 3 ? 0.46 : 0.56 + hash(seed, i + 13) * 0.2), thick * 0.66, depth - 1, bark, seed * 1.7 + i * 3.1 + 1, ends, wide * 1.12); }
};
export function tallTree() { // a slim park tree: pale, peeling stems that part high up, and feathery leaves in a few loose clouds
  const m = new Model(), ends = [], bark = '#b9aa88', G = ['#3f6231', '#4b7139', '#35552a', '#5c8444']; split(m, [0, 0, 0], [0.02, 1, 0.03], 4.5, 0.075, 3, bark, 4, ends, 0.27); for (let i = 0; i < 26; i++) { const y = 0.1 + i * 0.165, t = i * 2.39996, r = 0.076 - 0.0046 * y, o = V(Math.cos(t), 0, Math.sin(t)); leaf(m, V(0.02 * y + o.x * r, y, 0.03 * y + o.z * r), V(0.02, 1, 0.03).normalize(), o, 0.24 + 0.2 * hash(i, 9), 0.07, i % 3 ? '#7d7a58' : '#d8cba9'); } // peeling bark m.limb([0.04, 3.1, 0.06], [-0.7, 4.7, 0.35], 0.035, 0.02, bark, 5); ends.push([-0.75, 4.8, 0.38]);
  ends.forEach(([x, y, z], i) => { const r = 0.6 + hash(i, 2) * 0.35; cloud(m, [x + (hash(i, 3) - 0.5) * 0.4, y + 0.05, z + (hash(i, 4) - 0.5) * 0.4], [r, 0.34, r], 62, G, i * 7 + 1, 0.27); cloud(m, [x * 0.82, y - 0.55, z * 0.82], [r * 0.8, 0.25, r * 0.8], 30, G, i * 7 + 4, 0.27); if (i % 2) cloud(m, [x * 0.9, y - 1.1, z * 0.9], [r * 0.6, 0.2, r * 0.6], 22, G, i * 7 + 5, 0.25); }); return m.geometry();
}
export function bareTree() { // the same tree with its leaves dropped: a fan of grey twigs with a few dark pods
  const m = new Model(), ends = [], B = '#9b958a'; split(m, [0, 0, 0], [0.03, 1, -0.02], 3.1, 0.1, 4, B, 11, ends, 0.31);
  ends.forEach(([x, y, z], i) => { for (let k = 0; k < 3; k++) { const a = i * 2.4 + k * 2.1, l = 0.35 + hash(i, k) * 0.45; m.limb([x, y - k * 0.14, z], [x + Math.cos(a) * l * 0.5, y + l, z + Math.sin(a) * l * 0.5], 0.01, 0.004, B, 3); } if (hash(i, 6) < 0.5) cloud(m, [x, y + 0.3, z], [0.14, 0.1, 0.14], 7, ['#4b4f3a', '#5d5a44'], i, 0.13); }); return m.geometry();
}
export function mulchRing(m, r, seed) { // a low heap of reddish mulch round a stem
  const n = 18, edge = Array.from({ length: n }, (_, i) => { const a = i / n * 6.28319, k = r * (0.82 + 0.3 * hash(i, seed)); return V(Math.cos(a) * k, 0.012, Math.sin(a) * k); }), top = V(0, 0.07, 0), up = V(0, 1, 0); for (let i = 0; i < n; i++) { const a = edge[i], b = edge[(i + 1) % n], ia = a.clone().multiplyScalar(0.55).setY(0.05), ib = b.clone().multiplyScalar(0.55).setY(0.05); tone.set(['#6b4433', '#7a4f3c', '#5f3b2d'][i % 3]); for (const q of [a, ib, b, a, ia, ib, ia, top, ib]) { m.pos.push(q.x, q.y, q.z); m.nor.push(0, 1, 0); m.col.push(tone.r, tone.g, tone.b); m.glow.push(0); } }
  for (let i = 0; i < 46; i++) { const a = i * 2.39996, k = r * Math.sqrt((i + 0.5) / 46) * 1.04; leaf(m, V(Math.cos(a) * k, 0.075 - 0.05 * k / r, Math.sin(a) * k), V(Math.cos(i * 1.7), 0.14, Math.sin(i * 1.7)).normalize(), up, 0.1, 0.03, ['#8a5a45', '#55362a', '#9a6b53'][i % 3]); }
}
export const mulch = () => { const m = new Model(); mulchRing(m, 0.55, 2); return m.geometry(); };
export function norfolk() { // a young Norfolk pine: flat storeys of long fronds that lift at their tips, round one straight stem
  const m = new Model(), H = 4.5, N = 11; mulchRing(m, 0.62, 8); m.limb([0, 0, 0], [0.02, H, 0], 0.06, 0.014, '#4b3d33', 8);
  for (let i = 0; i < N; i++) { const t = i / N, y = 0.95 + (H - 1.1) * t ** 0.94, r = (i ? 1.4 : 1.15) * (1 - t) ** 0.78 + 0.14, n = i > 8 ? 5 : 6; for (let k = 0; k < n; k++) { const a = k / n * 6.28319 + i * 0.61 + hash(i, k) * 0.25, c = Math.cos(a), s = Math.sin(a), R = r * (0.86 + 0.24 * hash(k, i)), lift = 0.08 + 0.34 * t, P = q => V(c * R * q, y + R * (lift * q + 0.2 * q * q - 0.06 * Math.sin(q * 3.1)), s * R * q), side = V(-s, 0, c), S = Math.max(4, Math.round(R * 11));
    m.limb(P(0).toArray(), P(0.55).toArray(), 0.02, 0.016, '#43402c', 4); m.limb(P(0.55).toArray(), P(0.98).toArray(), 0.016, 0.008, '#3d4a2c', 3);
    for (const [q0, q1, w0, w1] of [[0.08, 0.4, 0.05, 0.13], [0.4, 0.75, 0.13, 0.11], [0.75, 1.04, 0.11, 0.01]]) for (const e of [-1, 1]) { const A = P(q0), B = P(q1), a0 = A.clone().addScaledVector(side, e * w0).add(V(0, 0.05, 0)), b0 = B.clone().addScaledVector(side, e * w1).add(V(0, 0.05, 0)), n = V(c * 0.3, 1, s * 0.3).normalize(); tone.set('#2b4a31').multiplyScalar(0.7 + 0.35 * q1); for (const v of [A, a0, B, a0, b0, B, A, B, a0, a0, B, b0]) { m.pos.push(v.x, v.y, v.z); m.nor.push(n.x, n.y, n.z); m.col.push(tone.r, tone.g, tone.b); m.glow.push(0); } }
    for (let j = 0; j < S; j++) { const q = 0.12 + 0.88 * (j + 0.5) / S, o = P(q), f = P(Math.min(1, q + 0.05)).sub(P(q - 0.05)).normalize(), wide = 0.25 * (1.12 - 0.5 * q) * (0.7 + 0.5 * R), shade = 0.62 + 0.5 * q, color = ['#2a4a31', '#345639', '#24402b', '#3d6140'][(i + j + k) % 4]; for (const e of [-1, 1]) needle(m, o, f.clone().multiplyScalar(0.8).addScaledVector(side, e).add(V(0, 0.18, 0)).normalize(), V(c * 0.25, 1, s * 0.25).normalize(), wide * 1.15, 0.085, color, shade); needle(m, o, f.clone().add(V(0, 0.45, 0)).normalize(), V(c * 0.6, 0.7, s * 0.6).normalize(), 0.17, 0.06, color, shade * 1.06); } } }
  for (let k = 0; k < 6; k++) { const a = k * 1.047; leaf(m, V(0, H - 0.14, 0), V(Math.cos(a) * 0.5, 1, Math.sin(a) * 0.5).normalize(), V(Math.cos(a), 0.5, Math.sin(a)).normalize(), 0.26, 0.05, '#4a7742'); } return m.geometry();
}
export function stakes() { // the wooden frame that holds a young tree: three stakes, a bar at chest height and one lower down
  const m = new Model(), A = [-0.42, 0, 0.3], B = [0.45, 0, 0.26], C = [-0.3, 0, -0.42], W = '#8a7f63', up = ([x, , z], y, k = 1) => [x * (1 - 0.16 * y / 1.6) * k, y, z * (1 - 0.16 * y / 1.6) * k]; for (const q of [A, B, C]) m.limb(up(q, 0), up(q, 1.62), 0.045, 0.045, W, 6); m.limb(up(A, 1.45, 1.5), up(B, 1.5, 1.5), 0.04, 0.04, '#978b6c', 6); m.limb(up(C, 1.45), up(B, 1.4), 0.035, 0.035, W, 6); for (const [p, q] of [[A, B], [B, C], [C, A]]) m.limb(up(p, 0.55, 1.05), up(q, 0.58, 1.05), 0.034, 0.034, W, 6); m.limb(up(A, 1.42), up(C, 1.5), 0.035, 0.035, W, 6); return m.geometry();
}
export function oldFrame() { const m = new Model(), W = '#8d8371'; for (const [a, b] of [[[-0.9, 0.05, -0.3], [0.8, 0.05, -0.45]], [[-0.8, 0.06, 0.4], [0.9, 0.16, 0.3]], [[-0.7, 0.1, -0.5], [-0.6, 0.12, 0.6]], [[0.5, 0.1, -0.6], [0.7, 0.2, 0.5]]]) m.limb(a, b, 0.035, 0.035, W, 5); return m.geometry(); } // one that has fallen over in the grass
export const balls = () => { const m = new Model(); m.ball(0, 0.12, 0, 0.12, '#8e3b30', {}, 16); m.add(new THREE.TorusGeometry(0.1205, 0.004, 4, 24), '#d9c9b4', { y: 0.12, rx: 0.6 }); m.add(new THREE.TorusGeometry(0.1205, 0.004, 4, 24), '#d9c9b4', { y: 0.12, ry: 1.2 }); m.ball(0.95, 0.1, 0.25, 0.1, '#8fae54', {}, 14); return m.geometry(); };
// ---- hedges, 2 m a piece ----
const hedge = (tones, high, deep, { n, long, wide, up, flower }) => { // a dark heart with leaves standing out all over it: slender and upright, or broad
  const m = new Model(); m.box(0, 0, 0, 2, high * 0.88, deep * 0.82, new THREE.Color(tones[0]).multiplyScalar(0.8)); m.box(0, 0, 0, 2, 0.03, deep * 1.25, '#5b4636');
  for (let i = 0; i < n; i++) { const a = hash(i, 1), b = hash(i, 2), c = hash(i, 3), face = c < 0.4 ? 0 : c < 0.86 ? (i % 2 ? 1 : -1) : (i % 2 ? 2 : -2), lump = 0.03 * Math.sin(a * 19) * Math.cos(b * 11), out = face === 0 ? V(0, 1, (b - 0.5) * 0.8) : Math.abs(face) === 1 ? V(0, 0.35, face) : V(Math.sign(face), 0.35, 0); out.normalize();
    const p = face === 0 ? V(a * 2 - 1, high * 0.88 + lump, (b - 0.5) * deep * 0.9) : Math.abs(face) === 1 ? V(a * 2 - 1, high * (0.06 + 0.84 * b), face * (deep * 0.42 + lump)) : V(Math.sign(face) * 1, high * (0.06 + 0.84 * b), (a - 0.5) * deep * 0.85);
    const dir = V((hash(i, 4) - 0.5) * 1.3, up + (hash(i, 5) - 0.5) * 0.7, (hash(i, 6) - 0.5) * 1.3).addScaledVector(out, 0.55).normalize(); leaf(m, p, dir, out.clone().lerp(dir, 0.25).normalize(), long * (0.7 + hash(i, 7) * 0.6), wide, tones[Math.floor(hash(i, 8) * tones.length)], face === 0 ? 1.05 : 0.55 + 0.5 * p.y / high); }
  if (flower) for (let i = 0; i < 4; i++) { const s = i % 2 ? 1 : -1, x = (hash(i, 21) - 0.5) * 1.8, y = high * (0.45 + hash(i, 22) * 0.5); for (let k = 0; k < 5; k++) { const a = k / 5 * 6.283; leaf(m, V(x, y, s * deep * 0.53), V(Math.cos(a), Math.sin(a), s * 0.5).normalize(), V(0, 0.2, s).normalize(), 0.055, 0.05, '#c21f45'); } } return m.geometry();
};
export function topiary() { // a round shrub on a stem, its new leaves orange at the top
  const m = new Model(); mulchRing(m, 0.42, 5); m.cyl(0, 0, 0, 0.025, 0.018, 0.75, '#6a5746', {}, 6); m.add(new THREE.IcosahedronGeometry(1, 1), '#39421f', { y: 1.08, s: [0.27, 0.42, 0.27] });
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
export function blueBin() { // a bright blue bin with eight sides: a flared foot, panels, open windows all round, and a stepped lid with a steel dish
  const m = new Model(), B = '#2350d6', D = '#1a3fb4', T = Math.PI / 8, eight = (y, r0, r1, h, color) => m.cyl(0, y, 0, r0, r1, h, color, { ry: T }, 8); eight(0, 0.36, 0.35, 0.05, B); eight(0.05, 0.35, 0.29, 0.07, B); eight(0.12, 0.27, 0.27, 0.6, D); eight(0.7, 0.305, 0.305, 0.06, B); eight(0.76, 0.2, 0.2, 0.26, '#0f1830'); eight(1, 0.31, 0.36, 0.07, B); eight(1.07, 0.36, 0.345, 0.07, B); eight(1.14, 0.3, 0.18, 0.06, B); m.cyl(0, 1.19, 0, 0.13, 0.13, 0.02, '#c9cdd0', {}, 16); m.cyl(0, 1.2, 0, 0.1, 0.1, 0.014, '#7d8286', {}, 16);
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, c = Math.cos(a), s = Math.sin(a); m.box(c * 0.285, 0.12, s * 0.285, 0.05, 0.9, 0.05, B, { ry: -a }); } return m.geometry();
}
export function firPosts() { // two dark posts with flat green fir trees on top, and a tall white board of lines between them
  const m = new Model(), G = '#157a5c', fir = (x, y, z, k) => { for (let i = 0; i < 3; i++) m.slab([[-0.42 * k * (1 - i * 0.2), y + i * 0.27 * k], [0.42 * k * (1 - i * 0.2), y + i * 0.27 * k], [0, y + (i * 0.27 + 0.48) * k]], 0.05, G, { axis: 'z', x, z }); };
  m.cyl(-0.22, 0, 0, 0.045, 0.045, 3.5, K, {}, 8); m.cyl(0.22, 0, 0.1, 0.045, 0.045, 2.95, K, {}, 8); fir(-0.22, 3.3, -0.05, 1.05); fir(0.22, 2.75, 0.05, 1); m.box(0, 0.75, 0.03, 0.32, 2, 0.03, '#cfe3df'); for (let i = 0; i < 9; i++) m.box(-0.02, 0.92 + i * 0.2, 0.01, 0.2, 0.05, 0.008, i % 3 ? '#6f8f8a' : '#3f6c66'); return m.geometry();
}
export const roundSign = () => { const m = new Model(); m.cyl(0, 0, 0, 0.03, 0.03, 1.5, '#8b9196', {}, 8); m.add(new THREE.CylinderGeometry(0.34, 0.34, 0.03, 24), '#8a8f92', { y: 1.5, rx: Math.PI / 2 }); m.add(new THREE.CylinderGeometry(0.31, 0.31, 0.036, 24), '#e7ebea', { y: 1.5, rx: Math.PI / 2 }); m.box(0, 1.48, -0.02, 0.44, 0.03, 0.006, '#5a6064'); return m.geometry(); };
export function tapeRed() { const m = new Model(), W = 5; for (let i = 0; i < 16; i++) { const t = (i + 0.5) / 16, s = 1 - (2 * t - 1) ** 2; m.box((t - 0.5) * W, 1.05 - s * 0.12, 0, W / 16, 0.07, 0.008, i % 2 ? '#f2eeea' : '#d3324a'); } return m.geometry(); }
// ---- slippers (the bicycles there can be ridden: src/cycles.js) ----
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
// ---- the second exercise corner ----
const PALE = '#cfcdc4';
export function armWheels() { // a dark post with two pairs of pale wheels to turn, and a bench with bent handles in front of it
  const m = new Model(), wheel = (x, y, z, lean) => { m.add(new THREE.TorusGeometry(0.27, 0.02, 7, 26), PALE, { x, y, z, ry: 0.5, rx: lean }); const e = new THREE.Euler(lean, 0.5, 0, 'YXZ'); for (let i = 0; i < 3; i++) { const a = i * 1.047, q = V(Math.cos(a) * 0.27, Math.sin(a) * 0.27, 0).applyEuler(e); m.limb([x - q.x, y - q.y, z - q.z], [x + q.x, y + q.y, z + q.z], 0.011, 0.011, PALE, 5); } }; m.limb([0, 0, 0], [0, 1.75, 0], 0.07, 0.07, K, 10);
  for (const s of [-1, 1]) { m.limb([0, 1.62, 0], [s * 0.72, 1.86, 0.02], 0.045, 0.035, K, 8); wheel(s * 0.66, 1.9, -0.17, -0.25); wheel(s * 0.76, 1.9, 0.2, 0.25); m.limb([s * 0.68, 1.86, -0.14], [s * 0.74, 1.86, 0.17], 0.022, 0.022, K, 6); }
  m.limb([0, 0.62, 0], [-1.15, 0.28, -0.2], 0.05, 0.05, K, 9); m.limb([-1.15, 0.28, -0.2], [-1.25, 0, -0.22], 0.05, 0.05, K, 9); m.box(-0.1, 0.84, -0.3, 0.75, 0.05, 0.34, '#33373c', { rz: 0.03 }); m.limb([-0.1, 0.84, -0.3], [0, 0.55, 0], 0.035, 0.035, K, 7); for (const s of [-1, 1]) { m.limb([-0.75, 0.52, s * 0.2 - 0.25], [-1.15, 1.12, s * 0.2 - 0.25], 0.02, 0.02, PALE, 7); m.limb([-1.15, 1.12, s * 0.2 - 0.25], [-0.85, 1.14, s * 0.2 - 0.25], 0.02, 0.02, PALE, 7); m.limb([-0.85, 1.14, s * 0.2 - 0.25], [-0.55, 0.52, s * 0.2 - 0.25], 0.02, 0.02, PALE, 7); } m.limb([-1.0, 0.74, -0.5], [-1.0, 0.74, 0], 0.04, 0.04, K, 8); return m.geometry();
}
export function rower() { // two crossed dark legs, a seat, and pale handles to push
  const m = new Model(); m.limb([-0.45, 0, 0.05], [0.42, 1.18, 0.05], 0.065, 0.05, K, 9); m.limb([0.62, 0, -0.1], [-0.3, 0.86, -0.1], 0.05, 0.05, K, 9); m.limb([-0.45, 0, 0.05], [-0.2, 0.34, 0.05], 0.09, 0.075, K, 10); m.box(-0.32, 0.86, -0.02, 0.5, 0.06, 0.36, '#33373c'); m.box(0.5, 1.18, 0.05, 0.07, 0.34, 0.3, '#33373c', { rz: -0.2 });
  for (const z of [-0.22, 0.28]) { m.limb([-0.15, 0.84, z], [0.38, 0.72, z], 0.024, 0.024, PALE, 7); m.limb([0.38, 0.72, z], [0.46, 1.5, z], 0.024, 0.024, PALE, 7); m.limb([0.46, 1.5, z], [0.6, 1.72, z], 0.022, 0.022, PALE, 7); m.limb([0.38, 0.72, z], [0.42, 0.36, z], 0.022, 0.022, PALE, 7); m.limb([0.42, 0.36, z], [0.58, 0.28, z], 0.022, 0.022, PALE, 7); } return m.geometry();
}
export function twister() { // a leaning post with a bar to hold, and three round plates to stand on
  const m = new Model(); m.limb([0.12, 0, 0], [-0.32, 1.72, 0], 0.085, 0.085, K, 12); m.limb([-0.58, 1.6, 0], [-0.02, 1.64, 0], 0.02, 0.02, K, 7); m.limb([-0.3, 1.58, -0.24], [-0.3, 1.58, 0.24], 0.02, 0.02, K, 7); m.box(-0.1, 1.2, 0, 0.05, 0.24, 0.16, '#33373c', { rz: 0.25 }); for (const [x, z] of [[-0.95, -0.05], [0.72, -0.35], [0.45, 0.72]]) { m.limb([0.06, 0.26, 0], [x, 0.26, z], 0.035, 0.035, K, 7); m.cyl(x, 0, z, 0.045, 0.045, 0.34, K, {}, 9); m.cyl(x, 0.34, z, 0.05, 0.05, 0.06, '#8a7f74', {}, 9); m.cyl(x, 0.4, z, 0.2, 0.2, 0.03, '#a3a8a6', {}, 20); } return m.geometry();
}
// ---- round the power building ----
export function bollard() { const m = new Model(), C = '#d3c8b2'; m.cyl(0, 0, 0, 0.085, 0.08, 0.86, C, {}, 12); m.cyl(0, 0.86, 0, 0.08, 0.05, 0.05, C, {}, 12); m.cyl(0, 0.6, 0, 0.086, 0.086, 0.1, '#e2b32c', {}, 12); m.cyl(0, 0.7, 0, 0.0865, 0.0865, 0.045, '#b5452f', {}, 12); return m.geometry(); }
export const lowWall = () => { const m = new Model(); m.box(0, 0, 0, 2, 0.34, 0.2, '#dcd8cf'); m.box(0, 0.34, 0, 2, 0.03, 0.24, '#c6c1b6'); return m.geometry(); };
export function switchgear() { // a tall green cabinet on a concrete foot
  const m = new Model(), G = '#2f6a3f'; m.box(0, 0, 0, 1.7, 0.16, 1.2, '#a9a49a'); m.box(0, 0.16, 0, 1.3, 1.85, 0.85, G); m.box(0, 2.01, 0, 1.38, 0.05, 0.93, '#27583a'); m.box(0, 0.2, -0.43, 0.02, 1.75, 0.015, '#1d452b'); for (const s of [-1, 1]) { for (let i = 0; i < 5; i++) m.box(s * 0.33, 1.5 + i * 0.06, -0.435, 0.42, 0.02, 0.015, '#1d452b'); m.box(s * 0.09, 0.95, -0.44, 0.03, 0.16, 0.03, '#b8bbb6'); } m.box(0.35, 1.12, -0.432, 0.16, 0.16, 0.01, '#e2c02c'); return m.geometry();
}
export function skip() { // a dark green open trailer full of sacks and builders' rubbish
  const m = new Model(), G = '#2f4a3c'; m.box(0, 0.45, 0, 1.7, 0.06, 3, G); for (const s of [-1, 1]) { m.box(s * 0.85, 0.45, 0, 0.05, 0.62, 3, G); m.box(0, 0.45, s * 1.5, 1.7, 0.62, 0.05, G); for (const z of [-0.45, 0.45]) m.add(new THREE.CylinderGeometry(0.3, 0.3, 0.18, 14), K, { x: s * 0.72, y: 0.3, z, rz: Math.PI / 2 }); } m.limb([0, 0.45, -1.5], [0, 0.42, -2.3], 0.04, 0.04, K, 6);
  for (let i = 0; i < 11; i++) { const r = 0.24 + hash(i, 1) * 0.16; m.add(new THREE.IcosahedronGeometry(r, 1), ['#ece7dd', '#d9cfc0', '#c5b49c', '#e9c9bd'][i % 4], { x: (hash(i, 2) - 0.5) * 1.2, y: 0.95 + hash(i, 3) * 0.28, z: (i / 10 - 0.5) * 2.5, s: [1.2, 0.75, 1.1] }); } return m.geometry();
}
export const SIDE = { gable, bench, cube, blueBin, firPosts, roundSign, tapeRed, slippers, walker, wheels, legPress, armWheels, rower, twister, skip, topiary, norfolk, mulch, stakes, oldFrame, balls, bollard, lowWall, switchgear, hedgeLight: () => hedge(['#4f7a26', '#6c9a33', '#86b545', '#9cc857'], 0.78, 1.05, { n: 760, long: 0.1, wide: 0.07, up: 0.4 }), hedgeDark: () => hedge(['#465038', '#55613f', '#3b452f', '#66704a'], 0.66, 1.05, { n: 620, long: 0.17, wide: 0.028, up: 1.1 }), hedgeRed: () => hedge(['#6b3a41', '#7d474a', '#565338', '#5a3138'], 0.5, 0.9, { n: 380, long: 0.13, wide: 0.06, up: 0.3 }), hedgeGreen: () => hedge(['#3f7a2f', '#549240', '#33662a', '#68a24c'], 0.98, 1, { n: 620, long: 0.15, wide: 0.085, up: 0.1, flower: 1 }) };
export const SIDE_LEAFY = ['hedgeDark', 'hedgeRed', 'hedgeGreen', 'hedgeLight', 'topiary', 'norfolk', 'mulch'];
