// The things along the almost dry river and at the corner beside it, from photos and a short film. Each faces -z and stands on y = 0; what belongs in the river may reach below it.
import * as THREE from 'three';
import { Model } from './build.js';
import { leaf, mulchRing, needle } from './courtside.js';
import { crown, tuft } from './hills.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), hash = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
const STEEL = '#a7adb0', POST = '#7d848a', OLD = '#55534b', MOSS = '#454a3a', WHITE = '#efeee9', K = '#1f2124';
// ---- fences: 2.5 m a piece ----
function mesh(m, y, high) { // welded mesh with a rolled top edge, one steel post a piece
  const up = new THREE.CylinderGeometry(0.0085, 0.0085, 1, 3, 1, true), flat = up.clone().rotateZ(Math.PI / 2); m.box(-1.25, y - 0.1, 0, 0.085, high + 0.24, 0.085, POST);
  for (let i = 0; i < 25; i++) { const x = -1.2 + i * 0.1; m.add(up, STEEL, { x, y: y + 0.06 + high / 2, s: [1, high - 0.08, 1] }); m.add(up, STEEL, { x, y: y + high + 0.05, z: -0.045, rx: -0.75, s: [1, 0.135, 1] }); }
  for (const [h, z] of [[0.06, 0], [0.34, 0], [0.64, 0], [0.94, 0], [1.24, 0], [high - 0.02, 0], [high + 0.1, 0], [high, -0.09]]) m.add(flat, STEEL, { y: y + h, z, s: [2.5, 1, 1] });
}
function stained(m, high, deep, seed) { // old concrete, darker and green in patches
  m.box(0, -0.4, 0, 2.5, high + 0.4, deep, high > 0.5 ? OLD : '#8b877b'); m.box(0, high, 0, 2.5, 0.05, deep + 0.05, high > 0.5 ? '#6b695f' : '#a39f92');
  for (let i = 0; i < 9; i++) { const w = 0.15 + hash(i, seed) * 0.35, h = high * (0.25 + hash(i, seed + 1) * 0.7); for (const s of [-1, 1]) m.box((hash(i, seed + 2 + s) - 0.5) * 2.1, high - h, s * (deep / 2 + 0.003), w, h, 0.006, high > 0.5 ? i % 3 ? '#4c4b40' : '#43423a' : i % 3 ? '#7f7b6d' : '#746f62'); }
}
export function riverFence() { const m = new Model(); stained(m, 0.26, 0.2, 3); mesh(m, 0.3, 1.55); return m.geometry(); }
export function riverWall() { const m = new Model(); stained(m, 1.0, 0.24, 7); mesh(m, 1.04, 1.0); return m.geometry(); }
export function oldFence() { // the edge of the estate: a bank of grass, a dark old kerb on it, a tall mesh, and here and there a climber
  const m = new Model(); stained(m, 0.62, 0.2, 5); mesh(m, 0.66, 1.75); return m.geometry();
}
export function wallTaupe() { // a smooth rendered garden wall on a white foot, a fine joint at each piece
  const m = new Model(); m.box(0, 0, 0, 2.5, 0.34, 0.17, '#e3e1da'); m.box(0, 0.34, 0, 2.5, 1.36, 0.14, '#c2b7ac'); m.box(0, 1.7, 0, 2.5, 0.03, 0.15, '#c5beb5'); for (const s of [-1, 1]) m.box(-1.25, 0.34, s * 0.071, 0.02, 1.36, 0.004, '#857e77'); return m.geometry();
}
// ---- the crash barrier ----
const WAVE = [[-0.04, 0], [0.04, 0.045], [0.04, 0.095], [-0.035, 0.13], [-0.035, 0.18], [0.04, 0.215], [0.04, 0.265], [-0.04, 0.31]]; // across the steel: two waves
export function crash() { // 4 m of it, with two posts
  const m = new Model(), y = 0.42; for (let i = 1; i < WAVE.length; i++) { const [z0, h0] = WAVE[i - 1], [z1, h1] = WAVE[i], l = Math.hypot(z1 - z0, h1 - h0); m.add(new THREE.BoxGeometry(4, l + 0.006, 0.01), i % 2 ? STEEL : '#b4babd', { y: y + (h0 + h1) / 2, z: -(z0 + z1) / 2, rx: -Math.atan2(z1 - z0, h1 - h0) }); }
  for (const x of [-1.2, 1.2]) { m.box(x, 0, 0.14, 0.11, 0.78, 0.14, '#8f9599'); for (const q of [0.5, 0.64]) m.ball(x, q, -0.055, 0.016, '#6d7478', {}, 6); } return m.geometry();
}
export function crashEnd(f = 1) { // its flared, rounded end: a wide band of steel bent back on itself. f 1: it continues a rail that lies towards +x, -1: towards -x
  const m = new Model(), up = V(0, 1, 0), N = 14, pts = [[0, 0.03, 0.42, 0.73], [-0.35, 0.01, 0.35, 0.79]]; for (let i = 0; i <= N; i++) { const a = -Math.PI / 2 - i / N * Math.PI * 1.02; pts.push([-0.55 + Math.cos(a) * 0.22, 0.22 + Math.sin(a) * 0.22, 0.3, 0.84]); }
  for (const p of pts) p[0] *= f; for (let i = 1; i < pts.length; i++) { const [x0, z0, a0, b0] = pts[i - 1], [x1, z1, a1, b1] = pts[i], n = V(z1 - z0, 0, -(x1 - x0)).normalize().multiplyScalar(f); const c = new THREE.Color(i % 3 ? '#a9afb2' : '#9ba1a5'); for (const s of [1, -1]) { const q = [[x0, a0, z0], [x1, a1, z1], [x1, b1, z1], [x0, a0, z0], [x1, b1, z1], [x0, b0, z0]]; if (s * f > 0) q.reverse(); for (const p of q) { m.pos.push(...p); m.nor.push(n.x * s, n.y, n.z * s); m.col.push(c.r, c.g, c.b); m.glow.push(0); m.pane.push(0, 0, 0, 0); } } }
  m.box(-0.35 * f, 0, 0.16, 0.11, 0.7, 0.12, '#84898d'); return m.geometry();
}
export function markerTall() { // a white concrete post with a rounded, wider head
  const m = new Model(); m.box(0, 0, 0, 0.3, 0.1, 0.24, '#d9d7cf'); m.slab([[-0.1, 0.08], [0.1, 0.08], [0.115, 0.5], [0.15, 0.72], [0.13, 0.86], [-0.13, 0.86], [-0.15, 0.72], [-0.115, 0.5]], 0.11, WHITE, { axis: 'z' }); for (const x of [-0.06, 0.06]) m.ball(x, 0.72, -0.056, 0.022, '#2b2d30', { s: [1.3, 1, 0.2] }, 7); return m.geometry();
}
export function coverBlue() { const m = new Model(); m.cyl(0, 0, 0, 0.36, 0.36, 0.016, '#6f8fa3', {}, 20); m.cyl(0, 0.008, 0, 0.3, 0.3, 0.014, '#3f6f96', {}, 20); for (let i = 0; i < 5; i++) m.box(-0.2 + i * 0.1, 0.018, 0, 0.025, 0.008, 0.36, '#345f83'); return m.geometry(); }
export function nameSign() { // a blue arrow with a red end on a striped pole. No lettering: only pale lines where it is
  const m = new Model(); for (let i = 0; i < 6; i++) m.cyl(0, i * 0.34, 0, 0.042, 0.042, 0.34, i % 2 ? '#1f2225' : '#f1f1ee', {}, 10); m.cyl(0, 2.04, 0, 0.042, 0.042, 0.62, K, {}, 10); m.slab([[0.06, 2.2], [0.98, 2.2], [1.14, 2.37], [0.98, 2.54], [0.06, 2.54]], 0.035, '#1f62a8', { axis: 'z' }); m.box(0.17, 2.2, 0, 0.24, 0.34, 0.042, '#b5303a');
  for (const s of [-1, 1]) for (const [y, w, h] of [[2.44, 0.34, 0.035], [2.34, 0.58, 0.06], [2.255, 0.4, 0.03]]) m.box(0.64, y, s * 0.019, w, h, 0.004, '#cfdbe6'); for (const y of [2.6, 2.66]) m.box(0.5, y, 0, 1.0, 0.025, 0.025, K); m.box(1.0, 2.5, 0, 0.025, 0.18, 0.025, K); return m.geometry();
}
export function culvert() { // where the river goes on under the edge: a dark old wall with a low arch
  const m = new Model(), W = 21, H = 3.4, R = 2.3, s = new THREE.Shape(); s.moveTo(-W / 2, -H); s.lineTo(-R, -H); s.lineTo(-R, -1.7); s.absellipse(0, -1.7, R, 0.85, Math.PI, 0, true); s.lineTo(R, -H); s.lineTo(W / 2, -H); s.lineTo(W / 2, 0.16); s.lineTo(-W / 2, 0.16); m.add(new THREE.ExtrudeGeometry(s, { depth: 0.35, bevelEnabled: false, curveSegments: 14 }), '#5f5c52', { z: -0.1 });
  m.box(0, 0.16, 0.08, W, 0.1, 0.5, '#7a776c'); m.box(0, -H, 0.9, R * 2 + 0.3, H, 0.1, '#0e0f0e'); for (let i = 0; i < 26; i++) { const x = (i - 12.5) * 0.8 + hash(i, 1) * 0.3, h = 0.3 + hash(i, 2) * 0.9; if (Math.abs(x) > R + 0.2 || h < 0.5) m.box(x, 0.14 - h, -0.104, 0.16 + hash(i, 3) * 0.4, h, 0.008, i % 2 ? MOSS : '#3c3a33'); } return m.geometry();
}
// ---- what grows ----
export function longGrass() { // a loose tussock: blades that bend outwards, some of them dry
  const m = new Model(), G = ['#5f8a33', '#739b3f', '#4f782b', '#87a24d', '#9c9a58']; for (let i = 0; i < 30; i++) { const a = i * 2.39996, r = 0.34 * Math.sqrt(i / 30), c = Math.cos(a), s = Math.sin(a), h = 0.42 + hash(i, 1) * 0.5, lean = 0.25 + hash(i, 2) * 0.5; needle(m, V(c * r, 0, s * r), V(c * lean, 1, s * lean).normalize(), V(c * 0.4, 0.8, s * 0.4).normalize(), h, 0.05, G[Math.floor(hash(i, 3) * 4.3)], 0.95); } return m.geometry();
}
export function bush() { // broad leaves round a dark heart, lower than it is wide
  const m = new Model(), G = ['#4c7330', '#5e8738', '#3f6329', '#729545']; tuft(m, crown(20), '#35502a', [0, 0.42, 0], [0.62, 0.42, 0.56]); tuft(m, crown(16), '#3b5a2c', [0.5, 0.3, 0.2], [0.42, 0.32, 0.4]);
  for (let i = 0; i < 130; i++) { const y = 1 - (i + 0.5) / 130 * 1.05, r = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.39996, side = i % 3 === 0, o = V(Math.cos(a) * r, y, Math.sin(a) * r), k = side ? [0.5, 0.45, 0.5] : [0.72, 0.56, 0.66]; leaf(m, V((side ? 0.5 : 0) + o.x * k[0], 0.34 + y * k[1], (side ? 0.2 : 0) + o.z * k[2]), V(o.x + hash(i, 1) - 0.5, o.y + 0.25, o.z + hash(i, 2) - 0.5).normalize(), o.clone().add(V(0, 0.4, 0)).normalize(), 0.2 + hash(i, 4) * 0.1, 0.1, G[i % 4], 0.6 + 0.45 * (y + 0.05)); } return m.geometry();
}
export function rocks() { const m = new Model(), C = ['#c4ab98', '#b39682', '#a58a78', '#d0bcab', '#8f7c6e']; for (let i = 0; i < 11; i++) { const r = 0.035 + hash(i, 1) ** 2 * 0.12, a = i * 2.4, d = 0.55 * Math.sqrt(i / 11); m.add(new THREE.IcosahedronGeometry(r, 0), C[i % 5], { x: Math.cos(a) * d, y: r * 0.45 + 0.04, z: Math.sin(a) * d, ry: i, s: [1.3, 0.75, 1] }); } return m.geometry(); }
function stems(m, high, n, r, size, tones, shape, seed) { // an upright tree of several stems, leaves pointing up all round it
  for (let k = 0; k < 4; k++) { const a = k * 1.7 + seed; m.limb([0, 0, 0], [Math.cos(a) * r * 0.45, high * (0.45 + k * 0.1), Math.sin(a) * r * 0.45], 0.028, 0.012, '#5d5240', 5); } m.limb([0, 0, 0], [0, high * 0.95, 0], 0.035, 0.008, '#5d5240', 6);
  const low = high * 0.2, step = 12; for (let i = 0; i < step; i++) { const t = (i + 0.5) / step; tuft(m, crown(5), new THREE.Color(tones[0]).multiplyScalar(0.62), [0, low + t * (high - low) * 0.95, 0], [r * shape(t) * 0.62, high / step * 0.75, r * shape(t) * 0.62]); }
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, a = i * 2.39996, lump = 0.72 + 0.5 * hash(Math.floor(a * 1.3 % 6), Math.floor(t * 9) + seed), R = r * shape(t) * lump, o = V(Math.cos(a), 0.25, Math.sin(a)).normalize(); leaf(m, V(Math.cos(a) * R, low + t * (high - low), Math.sin(a) * R), V(Math.cos(a) * 0.55 + hash(i, 1) - 0.5, 0.95, Math.sin(a) * 0.55 + hash(i, 2) - 0.5).normalize(), o, size * (0.8 + hash(i, 3) * 0.5), size * 0.42, tones[i % tones.length], 0.62 + 0.45 * hash(i, 4)); }
}
function poles(m, high) { for (const s of [-1, 1]) m.limb([s * 0.34, 0, 0.06], [s * 0.26, high, 0.02], 0.028, 0.028, '#5a4737', 6); m.box(0, high * 0.55, 0.05, 0.66, 0.05, 0.04, '#5a4737'); }
export function boxTree() { const m = new Model(); mulchRing(m, 0.4, 4); poles(m, 1.05); stems(m, 2.35, 620, 0.5, 0.17, ['#3d6130', '#4d7438', '#31502a', '#5f8742'], t => 0.5 + 1.1 * Math.sin(Math.min(1, t * 1.05) * 2.9) ** 0.8 * (1 - 0.35 * t), 1); return m.geometry(); }
export function slimTree() { const m = new Model(); mulchRing(m, 0.5, 6); poles(m, 1.5); stems(m, 4.3, 900, 0.6, 0.2, ['#33542b', '#416633', '#294524', '#4f783a'], t => t < 0.28 ? 0.5 + 1.8 * t : 1.02 - (t - 0.28) * 1.28, 2); return m.geometry(); }
export function calathea() { // big upright paddle leaves, as high as a garden wall and more
  const m = new Model(), G = ['#7c9a72', '#8ba67f', '#6b8a62', '#94ae86']; for (let i = 0; i < 15; i++) { const a = i * 2.39996, c = Math.cos(a), s = Math.sin(a), k = Math.sqrt(i / 15), foot = V(c * 0.18, 0, s * 0.18), top = V(c * (0.25 + k * 0.6), 1.55 - k * 0.55, s * (0.25 + k * 0.6)), dir = V(c * (0.2 + k * 0.5), 1, s * (0.2 + k * 0.5)).normalize(), out = V(-s, 0.25, c).normalize(), long = 0.75 + hash(i, 1) * 0.35, wide = 0.38 + hash(i, 2) * 0.12; m.limb(foot.toArray(), top.toArray(), 0.016, 0.011, '#6f8a55', 4);
    const side = V().crossVectors(dir, out).normalize(), nor = V(c * 0.3, 0.6, s * 0.3).addScaledVector(out, 0.5).normalize(), col = new THREE.Color(G[i % 4]), at = (t, e) => top.clone().addScaledVector(dir, t * long).addScaledVector(side, e * wide / 2 * Math.sin(Math.PI * Math.min(1, t * 0.92 + 0.06)) ** 0.7).addScaledVector(V(c, -0.6, s), t * t * 0.22); // a leaf in strips, its middle lighter
    for (let j = 0; j < 5; j++) for (const e of [-1, 1]) for (const q of [[at(j / 5, 0), at(j / 5, e), at((j + 1) / 5, e)], [at(j / 5, 0), at((j + 1) / 5, e), at((j + 1) / 5, 0)]]) for (const t of [q, [q[0], q[2], q[1]]]) for (const p of t) { const b = (j % 2 ? 1 : 0.92) * (e > 0 ? 1.06 : 0.9); m.pos.push(p.x, p.y, p.z); m.nor.push(nor.x, nor.y, nor.z); m.col.push(col.r * b, col.g * b, col.b * b); m.glow.push(0); m.pane.push(0, 0, 0, 0); } } return m.geometry();
}
// ---- in the garden ----
function roofed(w, d, high) { const m = new Model(); for (const x of [-1, 1]) for (const z of [-1, 0, 1]) m.box(x * (w / 2 - 0.05), 0, z * (d / 2 - 0.05), 0.09, high, 0.09, K); m.box(0, high, 0, w + 0.3, 0.1, d + 0.3, K); for (let i = 0; i < 6; i++) m.box(0, high - 0.08, (i - 2.5) * d / 6, w, 0.08, 0.05, '#303338'); m.box(0, high + 0.1, 0, w + 0.36, 0.025, d + 0.36, '#2b2e33'); return m.geometry(); }
export const pergola = () => roofed(2.9, 4.6, 2.75), pergolaLow = () => roofed(4.2, 3.0, 2.5);
export function clothesTree() { const m = new Model(); m.cyl(0, 0, 0, 0.022, 0.022, 2.0, STEEL, {}, 7); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, c = Math.cos(a), s = Math.sin(a); m.limb([0, 1.35, 0], [c * 0.95, 1.75, s * 0.95], 0.011, 0.011, STEEL, 5); for (const k of [0.45, 0.7, 0.95]) m.limb([c * k, 1.35 + 0.42 * k, s * k], [-s * k, 1.35 + 0.42 * k, c * k], 0.004, 0.004, '#d9dcdd', 3); } return m.geometry(); }
export function planterDark() { const m = new Model(), C = '#5d5b55'; m.box(0, 0, 0, 0.9, 0.1, 0.62, C); for (const s of [-1, 1]) { m.box(s * 0.41, 0, 0, 0.08, 0.36, 0.62, C); m.box(0, 0, s * 0.27, 0.9, 0.36, 0.08, '#66645d'); } m.box(0, 0.1, 0, 0.74, 0.1, 0.46, '#33322e'); m.limb([0.1, 0.2, 0], [0.2, 0.52, 0.05], 0.008, 0.008, '#3a3d40', 4); return m.geometry(); }
export const KIT = { riverFence, riverWall, oldFence, wallTaupe, crash, crashEnd: () => crashEnd(1), crashEndB: () => crashEnd(-1), markerTall, coverBlue, nameSign, culvert, longGrass, bush, rocks, boxTree, slimTree, calathea, pergola, pergolaLow, clothesTree, planterDark }, KIT_LEAFY = ['longGrass', 'bush', 'boxTree', 'slimTree', 'calathea'];
