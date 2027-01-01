// What people have changed on their homes, from a film of the real street: awnings, balconies, gates, paint, air conditioners and one home that is being renovated.
// The same parts go on the plain copy and on the hollow home you can enter. Sizes as in models.js: 7 wide, the front at -8.5, f mirrors it.
import * as THREE from 'three';
import { LOT, R } from './plans.js';

const DARK = '#2b2e33', WHITE = '#f6f5f1', GLASS = '#33434f', RAIL = { green: '#5f8f80', dark: '#353b42', pale: '#a9c4bb' }, TAN = '#bfb296', CEMENT = '#a69e93';
export const POST = -2.62; // where a gate begins that hangs on a letter box pillar of its own
// look: { wall, panel, bar, solid, post, pillar, globe, awning, under, up, upUnder, slats, box, rail, band, rack, pot, fan, side }
export function dress(m, f, L) {
  const b = (x, y, z, w, h, d, c, o) => m.box(x * f, y, z, w, h, d, c, o);
  if (L.pillar) { b(2.45, 0, -8.02, 2.06, 2.08, 0.9, L.pillar); }
  { b(1.95, 0.25, -8.49, 0.72, 1.25, 0.05, '#dcdcd7'); for (let i = 0; i < 9; i++) b(1.95, 0.3 + i * 0.13, -8.52, 0.64, 0.045, 0.03, '#f7f6f2', { rx: 0.5 }); b(2.95, 1.35, -8.49, 0.52, 0.36, 0.05, '#4a4f54'); b(2.95, 1.4, -8.52, 0.4, 0.24, 0.03, '#a9b2b6'); } // the louvred meter door and a small window
  if (L.post) { b(-3.06, 0, -8.0, 0.84, 2.0, 0.6, L.post); b(-3.06, 2.0, -8.0, 0.92, 0.09, 0.7, L.post); for (const s of [-1, 1]) { b(-3.06 + s * 0.2, 1.22, -8.32, 0.3, 0.4, 0.05, '#c6cacc'); b(-3.06 + s * 0.2, 1.28, -8.34, 0.24, 0.26, 0.04, '#6f777c'); for (let i = 0; i < 4; i++) b(-3.06 + s * 0.2, 0.72 + i * 0.1, -8.32, 0.28, 0.04, 0.04, '#e9e8e3'); } } // letter boxes
  for (const [x, c] of L.globe ?? []) { m.cyl(x * f, 2.05, -8.0, 0.08, 0.06, 0.08, '#cfcac0', {}, 8); m.add(new THREE.SphereGeometry(0.19, 14, 9), c, { x: x * f, y: 2.3, z: -8.0, glow: 1 }); }
  if (L.awning) { // dark steel over the porch, out to the gate, with slats below
    const c = L.awning, far = -9.0, near = -5.3, mid = (far + near) / 2, slope = 0.075, y = 3.5; m.add(new THREE.BoxGeometry(7.02, 0.05, near - far), c, { y, z: mid, rx: -slope }); for (let i = 0; i < 8; i++) { const z = far + 0.2 + i * 0.5; b(0, y - 0.13 + (z - mid) * slope, z, 6.9, 0.09, 0.055, L.under ?? '#3b3f45'); } for (const x of [-3.42, 0, 3.42]) m.add(new THREE.BoxGeometry(0.07, 0.13, near - far), c, { x: x * f, y: y - 0.05, z: mid, rx: -slope }); b(0, y - 0.28, far + 0.02, 7.02, 0.18, 0.06, c);
    b(3.3, 2.1, -7.9, 0.11, 1.28, 0.11, c); b(L.post ? -3.3 : -3.38, L.post ? 2.05 : 0, -7.9, 0.1, L.post ? 1.33 : 3.35, 0.1, c);
  }
  if (L.fan) { b(-0.6, 2.72, -5.2, 0.03, 0.34, 0.03, '#33373b'); for (const a of [0, 2.094, 4.189]) m.add(new THREE.BoxGeometry(0.55, 0.012, 0.11), '#3b2f28', { x: -0.6 * f + Math.cos(a) * 0.32, y: 2.72, z: -5.2 + Math.sin(a) * 0.32, ry: -a }); m.cyl(-0.6 * f, 2.68, -5.2, 0.08, 0.08, 0.09, '#33373b', {}, 9); }
  const Z = -5.5; // how far a balcony comes forward, on the roof of the porch
  if (L.box) { b(L.box * 3.42, 3.35, (Z - 2.8) / 2, 0.15, 2.95, -Z - 2.8, WHITE); b(L.box * 3.42, 6.3, (Z - 2.8) / 2, 0.2, 0.06, -Z - 2.75, '#e3e1da'); } // a white wall beside it, as high as the room
  if (L.rail) { const c = RAIL[L.rail], z = L.box ? Z : -3.62; b(0, 3.42, z, 6.8, 0.95, 0.04, c); b(0, 4.36, z, 6.84, 0.05, 0.07, DARK); for (const x of [-3.4, -1.7, 0, 1.7, 3.4]) b(x, 3.35, z, 0.05, 1.02, 0.06, DARK); if (!L.box) for (const s of [-1, 1]) b(s * 3.4, 3.42, -3.2, 0.04, 0.95, 0.84, c); }
  if (L.slats) { for (let i = 0; i < 9; i++) b(-L.slats * (3.36 - i * 0.16), 3.4, Z + 0.06, 0.06, 2.75, 0.09, DARK); b(-L.slats * 2.7, 6.1, Z + 0.06, 1.45, 0.08, 0.1, DARK); }
  if (L.up) { const c = L.up, far = Z - 0.35, near = -2.95, mid = (far + near) / 2, y = 6.28; m.add(new THREE.BoxGeometry(6.9, 0.05, near - far), c, { y, z: mid, rx: -0.07 }); m.add(new THREE.BoxGeometry(6.7, 0.03, near - far - 0.15), L.upUnder ?? '#3b3f45', { y: y - 0.05, z: mid, rx: -0.07 }); for (let i = 0; i < 5; i++) b(0, y - 0.16 + (i - 2) * 0.035, far + 0.25 + i * 0.58, 6.7, 0.08, 0.05, c); b(0, y - 0.24, far, 6.9, 0.16, 0.05, c); for (const s of [-1, 1]) if (s !== L.box) b(s * 3.35, 3.35, Z + 0.05, 0.08, 2.8, 0.08, L.upUnder ? '#d5d6d4' : c); }
  if (L.rack) { const y = 1.55; b(-1.0, y, -8.0, 2.5, 0.03, 0.03, '#8d9296'); ['#8d2436', '#a92e45', '#d8d4cc', '#c2425a', '#2c3350', '#9c2b3f', '#b83a52', '#3d3f46', '#8d2436'].forEach((c, i) => b(-2.1 + i * 0.27, y - 0.85 + (i * 7 % 5) * 0.05, -8.0, 0.24, 0.84 - (i * 7 % 5) * 0.05, 0.05, c)); }
  if (L.cloth) b(-1.9, 0.95, -8.3, 0.5, 0.62, 0.05, L.cloth);
}
// The upper fronts that face the main park, from the film taken at its court. look.front: 'boards' (coloured boards between white fins, a tall window with white bars), 'balcony' (a deep room behind a glass rail, slats at one side), 'wide' (one wide window)
export function upstairs(b, win, O, W, L) {
  const P = L.panel ?? '#c9b58c', BAR = '#eceae4', S = '#3a3e44', wall = (x, w, c, t = 0.1) => b(x, 3.35, O - 0.05, w, 2.95, t, c), fin = x => b(x, 3.35, O - 0.22, 0.16, 3.0, 0.5, W);
  for (const x of [-3.16, 3.12]) b(x, 3.35, O - 0.25, 0.36, 3.1, 0.5, L.front === 'boards' && x < 0 ? S : DARK);
  if (L.front === 'boards') {
    wall(-2.75, 0.46, P); fin(-2.45); wall(-2.16, 0.42, S); win(-2.16, 4.55, O - 0.1, 0.36, 0.95, -1, BAR); fin(-1.87); wall(-1.1, 1.38, P, 0.16);
    wall(0.6, 2.02, S); win(0.66, 3.75, O - 0.1, 1.6, 1.9, -1, BAR); fin(1.7); wall(2.02, 0.48, S); wall(2.6, 0.68, P); b(0, 6.24, O - 0.28, 7, 0.24, 0.66, W);
  } else {
    wall(0, 5.9, L.front === 'wide' ? P : '#85868a'); win(L.front === 'wide' ? 0 : 0.3, 3.45, O - 0.1, L.front === 'wide' ? 3 : 1.7, 2.35); b(0, 6.28, O - 0.3, 7, 0.2, 0.7, DARK);
    if (L.front === 'balcony') for (let i = 0; i < 8; i++) b(-2.85 + i * 0.16, 3.4, O - 0.62, 0.07, 2.85, 0.07, S);
  }
}
const ac = (m, x, y, z, s) => { m.box(x + s * 0.2, y, z, 0.32, 0.6, 0.86, '#e4e5e1'); m.add(new THREE.CylinderGeometry(0.22, 0.22, 0.02, 16), '#7e8588', { x: x + s * 0.365, y: y + 0.3, z: z + 0.12, rz: Math.PI / 2 }); for (const d of [-0.3, 0.3]) m.box(x + s * 0.2, y - 0.05, z + d, 0.42, 0.05, 0.05, '#8d9296'); m.box(x + s * 0.03, y - 1.1, z - 0.36, 0.05, 1.15, 0.05, '#d6d6d0'); };
// The end wall of a row without a lawn, beside a lane. S: { panel, wall, band, ledge, glass, solid, upper, renovate }
export function endWall(f, S = {}) {
  return m => {
    const x = 3.5 * f, P = S.panel ?? TAN, J = '#' + new THREE.Color(P).multiplyScalar(0.55).getHexString(), LEDGE = S.ledge ?? WHITE, G = S.glass ?? GLASS, b = (y, z, h, d, c, t = 0.12, o = {}) => m.box(x + f * t / 2, y, z, t, h, d, c, o);
    if (S.wall) { b(0, (LOT - 2.75) / 2 + 0.1, 6.5, LOT - 2.5 - 2.6, S.wall, 0.03); b(0, 2.35, 6.5, 10.1, S.wall, 0.04); }
    b(3.42, 0.55, 2.98, 6.6, P, 0.08); for (const y of [4.16, 4.9, 5.65]) b(y, 0.55, 0.03, 6.6, J, 0.088); b(6.4, 2.2, 0.14, 10.1, WHITE, 0.14); // flat boards with fine joints
    for (const [y, z, h, w] of [[4.5, -0.9, 1.15, 0.26], [4.85, 2.7, 0.62, 0.36], [1.05, 4.9, 1.25, 0.95], [1.3, 1.4, 0.95, 0.34]]) { b(y, z, h, w, '#d5d6d3', 0.13); b(y + 0.05, z, h - 0.1, w - 0.09, G, 0.15, { glow: 0.5 }); if (w > 0.5) for (const q of [0.33, 0.66]) b(y + h * q, z, 0.03, w, '#d5d6d3', 0.165); b(y + h, z, 0.1, w + 0.24, LEDGE, 0.34); }
    ac(m, x, 4.3, 6.1, f); if (S.aircon) { ac(m, x, 2.3, 6.5, f); ac(m, x, 4.3, 5.0, f); }
    if (S.solid) { b(0, -6.95, 1.5, 2.9, S.wall ?? WHITE, 0.14); m.box(x - f * 0.05, 0, -6.95, 0.16, 1.52, 2.9, S.wall ?? WHITE); m.box(x - f * 0.02, 0, -4.1, 0.2, 3.3, 2.9, S.wall ?? WHITE); b(1.5, -6.95, 0.07, 2.95, '#e3e1da', 0.2); }
    if (S.band) b(0.02, 0.7, 1.02, 18.3, S.band, 0.19);
    if (S.breeze) { m.box(x - f * 0.05, 1.5, -6.95, 0.14, 0.62, 2.9, S.ledge); for (let i = 0; i < 10; i++) for (let j = 0; j < 2; j++) m.box(x - f * 0.05, 1.57 + j * 0.27, -8.2 + i * 0.28, 0.17, 0.16, 0.16, '#2b1e22'); m.box(x - f * 0.05, 2.12, -6.95, 0.24, 0.08, 3, S.ledge); }
    if (S.rear) { for (const y of [2.55, 5.95]) { m.box(x - f * 1.5, y, R + 0.45, 3.1, 0.2, 0.95, S.rear); b(y, R + 0.1, 0.2, 1.5, S.rear, 0.5); } m.box(x - f * 1.1, 4.1, R + 0.06, 1.9, 1.6, 0.1, '#dfe3e1'); m.box(x - f * 1.1, 4.17, R + 0.08, 1.76, 1.46, 0.1, G, { glow: 0.5 }); for (const u of [0.55, 1.65]) m.box(x - f * u, 4.17, R + 0.1, 0.05, 1.46, 0.1, '#dfe3e1'); }
    if (S.renovate) { // a bare cement room over the yard, a door still in its plastic, patches round new windows, an unpainted front wall
      const q = (X, y, z, w, h, d, c, o) => m.box(X * f, y, z, w, h, d, c, o); q(3.46, 0, (R + LOT) / 2, 0.14, 3.25, LOT - R + 0.3, CEMENT); q(-3.4, 2.0, (R + LOT) / 2, 0.14, 1.25, LOT - R + 0.1, CEMENT); q(0, 0, LOT + 0.02, 7.04, 3.25, 0.16, CEMENT); q(0, 3.25, (R + LOT) / 2 + 0.1, 7.3, 0.16, LOT - R + 0.5, '#e6e4de'); for (const [X, y, w, h] of [[1, 2.1, 3.4, 1.1], [-2.2, 0.4, 1.6, 1.9]]) q(X, y, LOT + 0.09, w, h, 0.03, '#b3aca1');
      q(2.0, 0.42, LOT + 0.11, 1.08, 2.16, 0.07, '#17191b'); q(2.0, 0.47, LOT + 0.14, 0.9, 2.04, 0.05, '#2b3034'); for (let i = 0; i < 6; i++) q(1.64 + i * 0.145, 0.5 + (i * 3 % 4) * 0.05, LOT + 0.175, 0.07, 1.85, 0.012, i % 2 ? '#a9b4b8' : '#737d82', { rz: (i % 3 - 1) * 0.05 }); q(1.62, 1.45, LOT + 0.2, 0.05, 0.2, 0.05, '#c9ccce'); q(1.9, 0, LOT + 0.42, 1.7, 0.2, 0.7, '#b6afa4'); q(1.9, 0.2, LOT + 0.3, 1.4, 0.2, 0.4, '#b6afa4'); m.limb([2.0 * f, 2.75, LOT + 0.11], [2.06 * f, 3.15, LOT + 0.24], 0.012, 0.012, '#3a3d40', 5); // step, and a wire where the lamp will be
      for (const [z, h, w] of [[4.9, 1.95, 1.75], [1.4, 1.75, 1.15]]) b(0.7, z, h, w, CEMENT, 0.06); for (const [z, w, y, h] of [[4.9, 0.95, 1.05, 1.25], [1.4, 0.34, 1.3, 0.95]]) { b(y - 0.04, z, h + 0.08, w + 0.1, '#15171a', 0.17); b(y + 0.03, z, h - 0.06, w - 0.06, '#1f4a47', 0.185, { glow: 0.5 }); b(y + h, z, 0.1, w + 0.3, CEMENT, 0.345); }
      b(0.1, -2.4, 2.3, 0.9, CEMENT, 0.05); m.box(x - f * 0.03, 0, -6.1, 0.2, 2.0, 4.9, '#cfc9bd'); m.box(x - f * 0.03, 2.0, -6.1, 0.26, 0.05, 4.95, '#c2bbae'); b(0, -4, 0.4, 3, '#bdb5a8', 0.085);
    }
    m.box(x + f * 0.45, 0, 1.0, 0.9, 0.06, 18.6, '#bdbab1'); m.box(x + f * 0.98, 0, 1.0, 0.16, 0.03, 18.6, '#8b8880'); m.box(x + f * 1.12, 0, 1.0, 0.12, 0.08, 18.6, '#cfccc3'); // the apron and its drain
  };
}
