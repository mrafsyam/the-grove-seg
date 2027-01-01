// The things along the way in, built from a film of the real drive: what stands at the entrance, by the kerb, on the verges and on the raised park. Each faces -z and stands on y = 0.
import * as THREE from 'three';
import { Model } from './build.js';
import { SIDE, SIDE_LEAFY } from './courtside.js';
import { playset } from './playground.js';
import { crown, tuft } from './hills.js';
import { KIT, KIT_LEAFY } from './riverside.js';
import { shelter } from './park.js';

const DARK = '#2b2e33', STEEL = '#9aa0a3', CONC = '#b9b4aa', GLASS = '#33434f', BEIGE = '#d2c5a2';
const hash = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
// ---- bins, rubbish and things left at the kerb ----
function bin(full, G = '#858b8d', top = '#787e80') { // a grey two-wheeled bin, its dark green lid towards the house
  const m = new Model(); m.slab([[-0.24, 0.1], [0.24, 0.1], [0.31, 0.98], [-0.31, 0.98]], 0.52, G); m.box(0, 0.93, 0, 0.6, 0.07, 0.68, top); m.box(0, 0.4, -0.285, 0.26, 0.3, 0.02, '#a9aeb0', { rx: -0.08 });
  for (const s of [-1, 1]) m.add(new THREE.CylinderGeometry(0.1, 0.1, 0.06, 12), '#17191b', { x: s * 0.27, y: 0.1, z: 0.24, rz: Math.PI / 2 }); m.box(0, 0.94, 0.36, 0.46, 0.04, 0.05, '#2c3a36');
  if (full) { m.add(new THREE.SphereGeometry(0.27, 9, 6), '#1fa37a', { y: 1.02, s: [1, 0.55, 1.05] }); m.add(new THREE.ConeGeometry(0.07, 0.14, 6), '#23b287', { y: 1.2 }); m.box(0, 1.1, 0.1, 0.6, 0.045, 0.66, '#2c3a36', { rx: 0.42 }); } else { m.box(0, 1.0, 0, 0.6, 0.05, 0.68, '#2c3a36'); m.box(0, 1.045, 0, 0.44, 0.025, 0.5, '#35453f'); } return m.geometry();
}
export function bag() { const m = new Model(); for (const [x, z, r, c] of [[0, 0, 0.26, '#22262a'], [0.33, 0.14, 0.2, '#2f6f5d']]) { m.add(new THREE.IcosahedronGeometry(r, 1), c, { x, y: r * 0.72, z, s: [1, 0.8, 1] }); m.add(new THREE.ConeGeometry(0.05, 0.12, 5), c, { x, y: r * 1.5, z }); } return m.geometry(); }
export function planks() { // old boards taken out of a house, thrown on a heap
  const m = new Model(), tones = ['#8a7a66', '#6f6252', '#a39178', '#5c5246', '#94866f']; for (let i = 0; i < 17; i++) m.box((hash(i, 1) - 0.5) * 0.6, 0.02 + i * 0.024, (hash(i, 2) - 0.5) * 0.55, 1.4 + hash(i, 3) * 1.1, 0.035, 0.11 + hash(i, 4) * 0.07, tones[i % 5], { ry: (hash(i, 5) - 0.5) * 0.6, rz: (hash(i, 6) - 0.5) * 0.09 }); return m.geometry();
}
export function rubble() { const m = new Model(); for (let i = 0; i < 13; i++) { const r = 0.05 + hash(i, 1) * 0.08, a = hash(i, 2) * 6.28, d = hash(i, 3) * 0.55; m.box(Math.cos(a) * d, 0, Math.sin(a) * d * 0.7, r * 2, r, r * 1.5, ['#b9b4aa', '#8f8a80', '#8f6350', '#cdc8bd'][i % 4], { ry: a }); } return m.geometry(); }
export function litter() { const m = new Model(); for (let i = 0; i < 6; i++) m.box((hash(i, 7) - 0.5) * 1.5, 0.004, (hash(i, 8) - 0.5) * 0.8, 0.09 + hash(i, 9) * 0.09, 0.02, 0.08, ['#e9e6dc', '#c8452f', '#8fb7cf', '#a5573d', '#dcd7c9', '#7d7466'][i], { ry: hash(i, 3) * 3 }); return m.geometry(); }
export function hydrant() { const m = new Model(), R = '#a3242a'; m.box(0, 0, 0, 0.34, 0.06, 0.34, CONC); m.cyl(0, 0.05, 0, 0.1, 0.09, 0.62, R, {}, 12); m.cyl(0, 0.64, 0, 0.13, 0.13, 0.05, R, {}, 12); m.ball(0, 0.69, 0, 0.1, R, { s: [1, 0.7, 1] }); m.add(new THREE.CylinderGeometry(0.055, 0.055, 0.46, 10), R, { y: 0.5, rz: Math.PI / 2 }); for (const s of [-1, 1]) m.add(new THREE.CylinderGeometry(0.075, 0.075, 0.05, 10), '#7d1b20', { x: s * 0.23, y: 0.5, rz: Math.PI / 2 }); return m.geometry(); }
export function tap() { const m = new Model(), B = '#b98a4a'; m.box(0, 0, 0, 0.5, 0.16, 0.4, CONC); for (const x of [-0.13, 0.13]) m.cyl(x, 0.1, 0, 0.014, 0.014, 0.52, '#c7ccce', {}, 6); m.box(0, 0.6, 0, 0.34, 0.035, 0.035, '#c7ccce'); m.box(-0.02, 0.58, -0.05, 0.07, 0.08, 0.1, B); m.box(-0.02, 0.66, -0.05, 0.13, 0.02, 0.03, '#c0392b'); return m.geometry(); }
export function rack() { // washing on a rack in front of a house
  const m = new Model(); for (const x of [-0.75, 0.75]) { m.limb([x, 0, -0.25], [x, 1.5, 0], 0.014, 0.014, STEEL, 5); m.limb([x, 0, 0.25], [x, 1.5, 0], 0.014, 0.014, STEEL, 5); } m.box(0, 1.49, 0, 1.6, 0.025, 0.025, STEEL); ['#8d2436', '#d8d4cc', '#a92e45', '#2c3350', '#c2425a', '#3d3f46', '#9c2b3f'].forEach((c, i) => m.box(-0.63 + i * 0.21, 0.72 + hash(i, 2) * 0.2, 0, 0.19, 0.76 - hash(i, 2) * 0.2, 0.05, c)); return m.geometry();
}
export function pot() { const m = new Model(); m.cyl(0, 0, 0, 0.14, 0.2, 0.34, '#7b4a33', {}, 10); tuft(m, crown(40), '#5c8a35', [0, 0.58, 0], [0.34, 0.36, 0.34]); return m.geometry(); }
// ---- road furniture ----
export function plasticBarrier(color) { // a water-filled barrier, 1.5 m long
  const m = new Model(), D = '#' + new THREE.Color(color).multiplyScalar(0.72).getHexString(); m.slab([[-0.23, 0], [0.23, 0], [0.2, 0.16], [0.08, 0.34], [0.065, 0.78], [-0.065, 0.78], [-0.08, 0.34], [-0.2, 0.16]], 1.46, color); for (const x of [-0.5, 0, 0.5]) { m.box(x, 0.3, 0, 0.2, 0.36, 0.2, D); m.box(x, 0, 0, 0.24, 0.07, 0.47, D); } return m.geometry();
}
export function pole() { const m = new Model(); for (let i = 0; i < 6; i++) m.cyl(0, i * 0.3, 0, 0.05, 0.05, 0.3, i % 2 ? '#f1f1ee' : '#1f2225', {}, 10); m.ball(0, 1.82, 0, 0.055, '#f1f1ee'); return m.geometry(); }
export function roadSign() { // two blue arrows on a striped pole; the lettering is added in world.js
  const m = new Model(); for (let i = 0; i < 8; i++) m.cyl(0, i * 0.3, 0, 0.045, 0.045, 0.3, i % 2 ? '#f1f1ee' : '#1f2225', {}, 10); m.cyl(0, 2.4, 0, 0.04, 0.04, 0.42, STEEL, {}, 10);
  for (const s of [-1, 1]) m.slab([[s * 0.08, 2.48], [s * 1.0, 2.48], [s * 1.18, 2.64], [s * 1.0, 2.8], [s * 0.08, 2.8]], 0.04, '#1d5d9e', { axis: 'z' }); m.box(0, 2.46, 0, 0.3, 0.36, 0.055, '#b02c3c'); return m.geometry();
}
export function tape(w) { const m = new Model(); for (let i = 0, n = Math.round(w / 0.28); i < n; i++) { const t = (i + 0.5) / n, s = 1 - (2 * t - 1) ** 2; m.box((t - 0.5) * w, 0.95 - s * 0.09, 0, w / n, 0.07, 0.008, i % 2 ? '#f2f0ea' : '#1f2225'); } for (const e of [-1, 1]) { m.cyl(e * w / 2, 0, 0, 0.17, 0.05, 1.05, '#d8562b', {}, 10); m.cyl(e * w / 2, 0.5, 0, 0.115, 0.1, 0.16, '#f2f0ea', {}, 10); } return m.geometry(); }
export function generator() { const m = new Model(), G = '#47614a', D = '#3a513d'; m.box(0, 0, 0, 2, 0.22, 1.15, CONC); m.box(0, 0.22, 0, 1.75, 1.75, 0.95, G); m.box(0, 1.97, 0, 1.9, 0.09, 1.08, D); for (const x of [-0.44, 0.44]) { m.box(x, 0.32, -0.485, 0.82, 1.56, 0.03, '#4f6b52'); for (let i = 0; i < 6; i++) m.box(x, 1.2 + i * 0.09, -0.505, 0.6, 0.03, 0.02, D); } m.box(-0.06, 0.95, -0.51, 0.04, 0.24, 0.04, '#c9ccce'); m.box(0.44, 0.7, -0.506, 0.24, 0.18, 0.01, '#e0b52c'); return m.geometry(); }
export function telecom() { const m = new Model(), G = '#8f979c', D = '#7b8388'; m.box(0, 0, 0, 1.35, 0.16, 0.65, CONC); m.box(0, 0.16, 0, 1.2, 1.28, 0.48, G); m.box(0, 1.44, 0, 1.32, 0.09, 0.6, D); m.box(0, 0.2, -0.245, 0.02, 1.2, 0.01, D); for (const x of [-0.3, 0.3]) for (let i = 0; i < 4; i++) m.box(x, 1.16 + i * 0.05, -0.245, 0.4, 0.02, 0.012, D); m.box(0.3, 0.72, -0.246, 0.15, 0.2, 0.01, '#d9a62c'); m.box(0, 0.42, 0, 1.21, 0.03, 0.49, '#a33b35'); return m.geometry(); }
// ---- the entrance ----
export function signWall() { // a long beige-pink wall with slanted grooves, a white board, and a dark slatted fin; the lettering is added in world.js
  const m = new Model(), P = '#ead4bf'; m.box(0.9, 0, 0, 11, 0.1, 0.5, CONC); m.box(0.9, 0, 0, 11, 2.3, 0.3, P); for (const [x, t] of [[5.3, 0.5], [3.4, 0.9]]) m.box(x, 1.0, -0.152, 0.025, 2.1 / Math.cos(t) * 0.55, 0.012, '#a98f78', { rz: t }); m.box(-1.9, 0.95, -0.17, 4.3, 1.05, 0.05, '#f4f3ef');
  m.box(-5.9, 0, 0.02, 1.9, 2.55, 0.28, '#3f464d'); for (let i = 0; i < 9; i++) m.box(-5.1 - i * 0.2, 0.05, -0.16, 0.07, 2.5, 0.1, '#323940'); return m.geometry();
}
export function cornerWall() { const m = new Model(); m.slab([[-2, 0], [2, 0], [2, 2.25], [-2, 2.75]], 0.34, '#ead4bf', { axis: 'z' }); for (const [x, t] of [[-0.9, 0.24], [-0.3, 0.32]]) m.box(x, 0.15, -0.172, 0.025, 2.1, 0.012, '#a98f78', { rz: t }); return m.geometry(); }
export function hoarding() { const m = new Model(); m.box(0, 0.04, 0, 2.44, 2.05, 0.05, '#d8cfae'); for (const x of [-0.6, 0, 0.6]) m.box(x, 0.04, -0.028, 0.03, 2.05, 0.01, '#c3b995'); m.box(-1.22, 0, 0.03, 0.07, 2.15, 0.09, '#54524a'); m.box(0, 2.07, 0, 2.5, 0.04, 0.07, '#a8a187'); return m.geometry(); }
export function weeds() { const m = new Model(), g = crown(26); for (let i = 0; i < 7; i++) tuft(m, g, ['#5f7f3a', '#4c6c30', '#7b8f46'][i % 3], [(i - 3) * 0.38, 0.3 + hash(i, 4) * 0.3, (hash(i, 5) - 0.5) * 0.3], [0.32, 0.38 + hash(i, 6) * 0.4, 0.28]); return m.geometry(); }
export function container() { // the site office behind the hoarding: two rows of blue containers
  const m = new Model(), B = '#2d7d93', D = '#256a7e'; for (const y of [0.2, 3.0]) { m.box(0, y, 0, 13, 2.7, 3.1, B); for (let i = 0; i < 43; i++) for (const s of [-1, 1]) m.box(-6.35 + i * 0.302, y + 0.12, s * 1.56, 0.12, 2.45, 0.03, D); m.box(0, y + 2.62, 0, 13.1, 0.12, 3.2, D); for (const x of [-4.6, -1.6, 1.9, 4.8]) { m.box(x, y + 1.1, -1.58, 1.05, 0.95, 0.06, '#dfe3e4'); m.box(x, y + 1.17, -1.61, 0.92, 0.8, 0.04, GLASS, { glow: 0.5 }); } } m.box(0, 5.82, 0, 13.3, 0.1, 3.5, '#4a90a3'); return m.geometry();
}
export function pedestal() { const m = new Model(); m.box(0, 0, 0, 0.46, 0.06, 0.46, CONC); m.box(0, 0.06, 0, 0.34, 0.98, 0.36, '#c9cdce'); m.box(0, 0.98, 0, 0.37, 0.16, 0.39, '#3d4a52'); m.box(0, 0.5, -0.185, 0.05, 0.42, 0.01, '#2b2e33'); m.box(0, 0.93, -0.185, 0.1, 0.06, 0.01, '#c0392b'); return m.geometry(); }
export function reader() { const m = new Model(); m.cyl(0, 0, 0, 0.035, 0.035, 2.35, '#6d757a', {}, 8); m.box(0, 1.75, -0.06, 0.42, 0.26, 0.16, '#e9ebea'); m.box(0, 2.25, -0.1, 0.13, 0.12, 0.34, '#dfe1e0', { rx: 0.25 }); m.box(0, 2.27, -0.275, 0.09, 0.08, 0.03, '#15171a', { rx: 0.25 }); m.box(0, 1.2, -0.06, 0.16, 0.24, 0.1, '#3a4046'); return m.geometry(); }
export const ARM = 3.1;
export function arm() { const m = new Model(); m.box(0, -0.05, 0, 0.3, 0.16, 0.14, '#3d4a52'); m.box(ARM / 2, -0.035, 0, ARM, 0.07, 0.045, '#f0efeb'); for (let i = 0; i < 4; i++) { const x = [0.45, 1.0, 2.35, 2.85][i]; m.box(x, -0.036, 0, 0.3, 0.072, 0.048, '#c62a3f'); } m.box(1.66, -0.12, 0, 0.92, 0.24, 0.05, '#2b2e33'); return m.geometry(); } // turns about its own origin; the two small boards get their words in world.js
export function wallPanel(kind) { // 2.5 m of the solid walls beside the two roads behind the guardhouse
  const m = new Model(), c = kind === 'white' ? '#f1f0ec' : BEIGE, H = kind === 'white' ? 1.55 : 1.9; m.box(0, 0, 0, 2.5, H, 0.15, c); m.box(0, H, 0, 2.5, 0.07, 0.2, kind === 'white' ? '#dedcd5' : '#bfae88'); if (kind === 'framed') { for (const x of [-1.25, 0]) m.box(x, 0, 0, 0.16, H + 0.12, 0.22, DARK); for (const y of [0.5, 1.02, 1.54]) m.box(0, y, 0, 2.5, 0.045, 0.19, '#f4f3ee'); } return m.geometry();
}
// ---- the raised park ----
const BANK = d => { const t = Math.min(1, Math.max(0, (d - 3.4) / 7)); return 1.524 * t * t * (3 - 2 * t); }; // the height of the bank, this far in from its foot
export function steps() { // up the bank from the kerb: brown treads between pale side walls, a rail in the middle
  const m = new Model(), N = 9, A = 3.9, L = 5.9; m.box(0, 0, -1.8, 2.5, 0.05, 4.4, '#bdb7aa'); for (let i = 0; i < N; i++) { const z = A + (i + 0.5) * L / N, y = (i + 1) * 1.56 / N + 0.1; m.box(0, 0, -z, 2.3, y, L / N, '#6a4d49'); m.box(0, y - 0.03, -z + L / N / 2 - 0.03, 2.3, 0.035, 0.05, '#9a7a70'); }
  for (const s of [-1, 1]) m.slab([[-A + 0.5, 0], [-A + 0.5, 0.32], [-A - L, 1.92], [-A - L - 0.5, 1.92], [-A - L - 0.5, 0]], 0.2, '#dccfb8', { x: s * 1.25 }); for (const d of [A + 0.1, A + L / 2, A + L]) m.cyl(0, (d - A) / L * 1.56, -d, 0.025, 0.025, 0.95, '#26282b', {}, 7); m.limb([0, 0.93, -A - 0.1], [0, 2.5, -A - L], 0.025, 0.025, '#26282b', 7); return m.geometry();
}
export function stepHedge() { const m = new Model(), g = crown(18), low = crown(24); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { for (let j = 0; j < 9; j++) { const d = 4.4 + j * 0.62 + hash(i, j) * 0.2, x = s * (1.75 + i * 0.56 + hash(j, i) * 0.15); tuft(m, g, ['#36522f', '#2f4a29', '#3f5b35'][(i + j) % 3], [x, BANK(d) + 0.34 + (i < 3 ? 0.12 : 0), -d], [0.46, 0.5, 0.46]); } tuft(m, low, ['#557a35', '#60863b'][i % 2], [s * (1.75 + i * 0.56), 0.26, -3.55], [0.42, 0.36, 0.4]); } return m.geometry(); }
export function bed(kind) { // a flower bed on the slope: a purple mass behind a clipped green edge; or a plain dark hedge
  const m = new Model(), g = crown(18), purple = kind === 'purple'; for (let i = 0; i < 15; i++) for (let j = 0; j < 4; j++) { const a = hash(i, j), edge = purple && (j === 0 || i < 3); tuft(m, g, purple ? edge ? a < 0.1 ? '#a8503a' : '#66853a' : ['#4b2b3c', '#553246', '#402433'][(i + j) % 3] : ['#2f4d28', '#38582f'][(i + j) % 2], [(i - 7) * 0.48 + a * 0.15, 0.2 + j * 0.02, -(j - 1.5) * 0.5], [0.36, purple && !edge ? 0.34 : 0.3, 0.36]); } return m.geometry();
}
export function creamPost() { const m = new Model(); m.box(0, 0, 0, 0.32, 0.78, 0.32, '#e6dcc4'); m.box(0, 0.78, 0, 0.37, 0.07, 0.37, '#efe7d3'); m.box(0, 0.52, 0, 0.335, 0.03, 0.335, '#c8bda3'); return m.geometry(); }
export function flood() { const m = new Model(); m.cyl(0, 0, 0, 0.12, 0.07, 8.4, STEEL, {}, 8); m.box(0, 8.35, 0, 1.9, 0.08, 0.08, '#7b8288'); for (const x of [-0.8, 0, 0.8]) { m.box(x, 8.42, -0.1, 0.42, 0.3, 0.16, '#3a3f44', { rx: 0.5 }); m.box(x, 8.45, -0.19, 0.34, 0.22, 0.02, '#e8ecee', { rx: 0.5, glow: 1 }); } return m.geometry(); }
export function cypress() { const m = new Model(); m.cyl(0, 0, 0, 0.09, 0.07, 0.5, '#5d4b39', {}, 6); tuft(m, crown(230), '#3a5a3c', [0, 2.05, 0], [0.56, 2.0, 0.56], y => (y < 0 ? 1.1 + 0.55 * -y : 1.1 - 0.5 * y)); return m.geometry(); }
export function pine() { // a young Norfolk pine: storeys of flat arms round a straight stem
  const m = new Model(), N = 13; m.cyl(0, 0, 0, 0.11, 0.02, 6.6, '#5a4b3b', {}, 7); for (let i = 0; i < N; i++) { const y = 0.9 + i * 0.44, r = 1.75 * (1 - i / N) ** 0.8 + 0.16; for (let k = 0; k < 6; k++) { const a = k / 6 * 6.283 + i * 0.5, c = Math.cos(a), s = Math.sin(a), tone = ['#35563a', '#2f4d33', '#3f6343'][(i + k) % 3]; m.limb([c * 0.05, y, s * 0.05], [c * r, y + 0.1 + r * 0.16, s * r], 0.05, 0.03, tone, 4); m.add(new THREE.BoxGeometry(r * 0.72, 0.09, 0.07 + r * 0.17), tone, { x: c * r * 0.62, y: y + 0.13 + r * 0.1, z: s * r * 0.62, ry: -a, rz: 0.16 }); } } return m.geometry();
}
export function layered() { // a tree with its leaves in flat storeys
  const m = new Model(), g = crown(90), bark = '#7b6b58'; m.cyl(0, 0, 0, 0.13, 0.04, 6.4, bark, {}, 8); [[2.7, 2.1], [4.1, 1.75], [5.3, 1.15], [6.3, 0.6]].forEach(([y, r], i) => { for (let k = 0; k < 6; k++) { const a = k / 6 * 6.283 + i, c = Math.cos(a) * r, s = Math.sin(a) * r; m.limb([0, y - 0.15, 0], [c * 0.85, y, s * 0.85], 0.03, 0.012, bark, 4); tuft(m, g, ['#4f7340', '#5b8049', '#47693a'][(i + k) % 3], [c * 0.62, y + 0.06, s * 0.62], [r * 0.46, 0.17, r * 0.46]); } }); return m.geometry();
}
export function parkBin() { const m = new Model(); m.box(0, 0, 0, 0.56, 0.98, 0.56, '#1f4fb0'); m.box(0, 0.98, 0, 0.62, 0.1, 0.64, '#173f94'); return m.geometry(); }
export const LEAFY = ['cypress', 'stepHedge', 'bedPurple', 'bedGreen', 'weeds', 'layered', 'pine', ...SIDE_LEAFY, ...KIT_LEAFY];
export const MAKE = { bin: () => bin(false), binFull: () => bin(true), bag, planks, rubble, litter, hydrant, tap, rack, pot, barrierRed: () => plasticBarrier('#b04a55'), barrierWhite: () => plasticBarrier('#eae7dd'), divider: () => plasticBarrier('#a83c50').rotateY(Math.PI / 2).scale(1, 1.1, 0.68), pole, roadSign, tape: () => tape(3.2), generator, telecom, signWall, cornerWall, hoarding, weeds, container, pedestal, reader, wallBeige: () => wallPanel('beige'), wallFramed: () => wallPanel('framed'), wallWhite: () => wallPanel('white'), steps, stepHedge, bedPurple: () => bed('purple'), bedGreen: () => bed('green'), creamPost, flood, cypress, pine, layered, playset, hut: shelter, parkBin, ...SIDE, ...KIT, binGreen: () => bin(false, '#2f5b41', '#274c37') };
