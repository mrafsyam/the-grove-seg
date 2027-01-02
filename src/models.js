// Every model faces -z (its front) and stands on y = 0.
import * as THREE from 'three';
import { crown } from './hills.js';
import { Model } from './build.js';
import { POST, dress, upstairs, endWall } from './dressup.js';
import { EAVES, WICKET, F, LOT, PLANS, R, lawnOf, planOf } from './plans.js';
const GLASS = '#33434f', TRIM = '#f2efe8', CONC = '#b9b4aa';

function window_(m, x, y, z, w, h, side = -1) { m.box(x, y - 0.06, z, w + 0.16, h + 0.12, 0.1, TRIM); m.box(x, y, z + side * 0.04, w, h, 0.1, GLASS, { glow: 0.5 }); m.box(x, y, z + side * 0.07, 0.05, h, 0.1, TRIM); }

export function terrace(style) { // 6.6 wide, 14 deep: a two-storey link house with a covered car porch
  const m = new Model(), roof = ['#a4553c', '#5b5f66', '#7d4a3a'][style], accent = ['#d8c7a8', '#8f9aa0', '#c98f5e'][style];
  m.box(0, 0, 2.5, 6.56, 6.3, 9, '#ffffff');
  m.box(0, 0, -4.5, 6.56, 0.06, 5, '#c9c2b4');
  m.slab([[-2.5, 6.2], [2.5, 8.1], [7.5, 6.2]], 6.6, roof); m.slab([[-2.6, 6.1], [2.5, 8.05], [7.6, 6.1], [7.6, 6.25], [2.5, 8.25], [-2.6, 6.25]], 6.6, roof);
  m.box(0, 2.95, -4.1, 6.5, 0.22, 4.4, accent); m.box(-3.1, 0, -6, 0.32, 3, 0.32, accent); m.box(3.1, 0, -6, 0.32, 3, 0.32, accent);
  if (style !== 1) m.box(-2.3, 3.2, -2.15, 1.9, 3, 0.35, accent);
  window_(m, 1.2, 3.9, -2.02, 2.6, 1.5); if (style === 1) window_(m, -1.9, 3.9, -2.02, 1.4, 1.5);
  m.box(0.9, 0.05, -2.05, 3, 2.3, 0.1, GLASS, { glow: 0.5 }); m.box(-1.9, 0.05, -2.05, 1.05, 2.2, 0.12, '#6b4630');
  m.box(3.2, 0, -4.5, 0.12, 1.3, 5, '#e9e4d8'); m.box(-2.75, 0, -6.95, 1, 1.25, 0.16, '#e9e4d8');
  for (let i = 0; i < 9; i++) m.box(-1.9 + i * 0.6, 0.1, -6.95, 0.05, 1.15, 0.05, '#3a3d42'); m.box(0.5, 1.1, -6.95, 5, 0.06, 0.06, '#3a3d42');
  window_(m, -1.5, 3.9, 7.0, 1.3, 1.2, 1); window_(m, 1.6, 3.9, 7.0, 1.3, 1.2, 1); m.box(1.6, 0.05, 7.02, 0.95, 2.1, 0.1, '#777b80');
  m.box(-2, 4.1, 7.35, 0.9, 0.6, 0.35, '#e4e4e0');
  return m.geometry();
}
export function semi() { // 8 wide, 14 deep: a modern semi-detached house, used in The Grove
  const m = new Model(), dark = '#4d5054', wood = '#9a6a44';
  m.box(0, 0, 2.4, 7.9, 6.8, 9.1, '#ffffff'); m.box(-1.8, 3.2, -2.9, 4.2, 3.6, 1.8, '#ffffff'); m.box(2.2, 3.2, -2.3, 3.2, 3.6, 0.3, wood);
  m.slab([[-3.4, 6.8], [7.4, 8.3], [7.4, 6.8]], 8, dark); m.box(0, 6.7, 1.6, 8.3, 0.22, 10.6, dark);
  m.box(0, 3.0, -4.3, 7.6, 0.24, 4.4, dark); m.box(3.5, 0, -6.2, 0.4, 3, 0.4, dark); m.box(0, 0, -4.6, 7.9, 0.06, 4.9, '#c4beb2');
  window_(m, -1.8, 4.1, -3.82, 2.9, 1.8); window_(m, 2.3, 4.0, -2.48, 1.5, 2);
  m.box(1.4, 0.05, -2.2, 3.8, 2.4, 0.1, GLASS, { glow: 0.5 }); m.box(-2.3, 0.05, -2.2, 1.2, 2.4, 0.14, wood);
  m.box(-3.88, 0, -4.6, 0.14, 1.5, 4.9, '#e6e2d9'); m.box(-3.2, 0, -6.95, 1.4, 1.5, 0.18, '#e6e2d9'); m.box(0.8, 0.12, -6.95, 6, 1.2, 0.07, '#3f4347');
  m.ball(-3.2, 0.5, -5.9, 0.6, '#3f7a35', {}, 7); window_(m, -1.8, 4, 7, 1.6, 1.3, 1); window_(m, 2, 4, 7, 1.6, 1.3, 1);
  return m.geometry();
}
// The Grove, from photos: two-storey terraces, 7 wide and 17 deep, one dark gable each, built in mirrored pairs.
const OLIVE = '#bfb296', TILE = '#4b4d54', BLACK = '#23262b', KHAKI = '#6c6a36';
export const GATES = { grove: [-3.42, 1.44], long: [-3.2, 1.74], }; export const gatesOf = v => { if (planOf(v).long) return EAVES.gate; const g = v & 16 ? GATES.long : GATES.grove; return lawnOf(v) < 0 ? [-g[1], -g[0]] : g; };
// The back of a home, and its walled yard. H: a hollow home, whose back door opens. The way out to the lane is a part of its own, see yardEnd().
const YARD = 2.05, OUT = 0.9; export const YARD_END = { high: YARD, wide: OUT };
function behind(P, b, win, H, lawn = 0, paint = '#f1efe9') { // lawn: the side of a corner lot, where only the fence of the lawn goes round the yard
  for (const [x, y, w, h] of P.rear) { win(x, y, R, w, h, 1); if (y > 3) b(x, y + h + 0.08, R + 0.2, w + 0.3, 0.07, 0.4, '#f3f3f0'); } const [x, w] = P.back; if (H) H.back(x, w); else b(x, 0.05, R + 0.02, w, 2.15, 0.08, '#dfe3e4'); b(x, 2.45, R + 0.35, w + 0.5, 0.08, 0.7, '#f3f3f0');
  b(0, 0, (R + LOT) / 2, 7, 0.08, LOT - R, '#a9a8a3'); for (const s of [-1, 1]) if (s !== lawn) b(s * 3.44, 0, (R + LOT) / 2, 0.12, YARD, LOT - R, paint); for (const [l, r] of [[-3.5, P.yard - OUT / 2], [P.yard + OUT / 2, 3.5]].filter((q, i) => i * 2 - 1 !== lawn)) { b((l + r) / 2, 0, LOT - 0.07, r - l, YARD, 0.14, paint); b((l + r) / 2, YARD, LOT - 0.07, r - l, 0.06, 0.2, '#d9d6cd'); }
  b(-2.2, 2.75, R + 0.2, 0.95, 0.62, 0.34, '#e6e8e6'); b(-2.2, 2.83, R + 0.38, 0.6, 0.46, 0.02, '#8d9296'); b(3.2, 0, R + 0.08, 0.09, 6.1, 0.09, '#dcdcd6'); b(P.back[0] + 0.95, 0.5, R + 0.06, 0.05, 0.05, 0.1, '#8d9296');
}
function meterBox(b, W) { // half as wide as the others, against the wall of the neighbour: the meter window, a door below it, and two water pipes
  const [x0, x1] = EAVES.box, x = (x0 + x1) / 2, w = x1 - x0; b(x, 0, -7.95, w, 2.05, 0.95, W); b(x, 2.05, -7.95, w + 0.1, 0.12, 1.1, '#f3f3f0'); b(x, 0, -7.95, w + 0.03, 0.1, 0.98, '#8d8a84');
  b(x, 1.05, -8.4, 0.74, 0.72, 0.1, '#d9dadb'); b(x, 1.12, -8.42, 0.62, 0.58, 0.1, BLACK); b(x, 0.22, -8.4, 0.74, 0.74, 0.08, '#b9bbbb'); b(x, 0.28, -8.42, 0.62, 0.62, 0.08, '#a6a9aa');
  for (const s of [-1, 1]) { b(x + s * 0.44, 0, -8.5, 0.04, 0.66, 0.04, '#8d9296'); b(x + s * 0.44 - s * 0.05, 0.64, -8.5, 0.14, 0.04, 0.04, '#8d9296'); }
}
export function wicket(q) { // the small gate under the arch: slim bars whose tops follow a curve. q(x from the hinge, y, width, height, depth, colour)
  const K = '#1d2024', w = WICKET.w - 0.04, top = x => 1.52 + 0.24 * Math.sin(Math.PI * x / w), n = 13; for (const y of [0.1, 0.92]) q(w / 2, y, w, 0.05, 0.045, K); for (let i = 0; i < n; i++) { const x = 0.03 + i * (w - 0.06) / (n - 1); q(x, 0.1, i % (n - 1) ? 0.022 : 0.05, top(x) - 0.1, i % (n - 1) ? 0.022 : 0.045, K); }
  for (let i = 0; i < 16; i++) { const x = (i + 0.5) * w / 16; q(x, top(x) - 0.03, w / 16 + 0.01, 0.05, 0.045, K); } q(w / 2, 0.2, w - 0.12, 0.34, 0.016, '#2b2f35'); q(w - 0.13, 0.86, 0.1, 0.2, 0.075, '#b08a4e');
}
function longer(P, b, win, H, lawn) { // no yard: the kitchen runs on to the back lane under a flat roof, with a wide window and an awning at the back, and a door with an awning at the side
  const Z = (R + LOT) / 2, W = '#ffffff', DARK = '#3b3e43'; if (!H) { b(0, 0, Z, 7, 3.1, LOT - R, W); }
  for (const [x, y, w, h] of P.rear) { if (y > 3) { win(x, y, R, w, h, 1); b(x, y + h + 0.08, R + 0.2, w + 0.3, 0.07, 0.4, '#f3f3f0'); } else win(x, y, LOT, w, h, 1); }
  b(0, 3.06, Z + 0.06, 7.06, 0.12, LOT - R + 0.16, '#c9c6bd'); for (const x of [-3.45, 3.45]) b(x, 3.1, Z + 0.06, 0.16, 0.26, LOT - R + 0.16, W); b(0, 3.1, LOT + 0.06, 7.06, 0.26, 0.16, W); b(0, 3.36, LOT + 0.06, 7.1, 0.04, 0.22, DARK);
  const awning = (x, z, w, deep, along) => { for (let i = 0; i < 9; i++) { const q = -w / 2 + (i + 0.5) * w / 9; along ? b(x + lawn * deep / 2, 2.42, z + q, deep, 0.035, w / 9 - 0.006, i % 2 ? '#c8bda6' : '#8a6a45') : b(x + q, 2.5, z + deep / 2, w / 9 - 0.006, 0.035, deep, i % 2 ? '#c8bda6' : '#8a6a45'); } along ? b(x + lawn * deep, 2.38, z, 0.05, 0.1, w, DARK) : b(x, 2.46, z + deep, w, 0.1, 0.05, DARK); for (const s of [-1, 1]) along ? b(x + lawn * deep / 2, 2.38, z + s * w / 2, deep, 0.08, 0.04, DARK) : b(x + s * w / 2, 2.46, z + deep / 2, 0.04, 0.08, deep, DARK); };
  if (H) H.wicket(); else wicket((x, y, w, h, d, c) => b(WICKET.x + x, y, WICKET.z, w, h, d, c));
  awning(0.75, LOT, 3.4, 0.62, false); awning(lawn * 3.5, P.side, 1.35, 0.72, true); b(0, 0, LOT + 0.01, 7, 0.14, 0.03, '#9d988e'); b(3.1, 0, LOT + 0.05, 0.09, 3.1, 0.09, '#dcdcd6');
  const x = lawn * 3.5, w = P.back[1]; for (const s of [-1, 1]) b(x, 0.05, P.side + s * (w / 2 + 0.03), 0.1, 2.2, 0.06, DARK); b(x, 2.2, P.side, 0.1, 0.06, w + 0.12, DARK); if (H) H.side(P.side, w); else { b(x, 0.1, P.side, 0.06, 2.1, w, '#8a5a38'); b(x, 1.15, P.side, 0.08, 0.8, w * 0.62, GLASS, { glow: 0.5 }); }
}
export function yardEnd(P, open, f) { // the end of a yard at the back lane: a gate, or a closed wall
  const m = new Model(), b = (x, y, z, w, h, d, c) => m.box(x * f, y, z, w, h, d, c), x = P.yard, z = LOT - 0.07; if (!open) { b(x, 0, z, OUT, YARD, 0.14, '#f1efe9'); b(x, YARD, z, OUT, 0.06, 0.2, '#d9d6cd'); return m.geometry(); }
  backGate((u, y, w, h, d, c) => b(x - OUT / 2 + u, y, z, w, h, d, c)); return m.geometry();
}
export function backGate(q) { const c = '#5b6166'; for (const y of [0.1, 1.0, 1.88]) q(OUT / 2, y, OUT - 0.02, 0.06, 0.05, c); q(OUT / 2, 0.12, OUT - 0.06, 0.9, 0.025, '#6f767b'); for (let i = 0; i < 8; i++) q(0.04 + i * (OUT - 0.08) / 7, 0.1, 0.035, 1.84, 0.035, c); q(OUT - 0.1, 0.98, 0.1, 0.14, 0.09, '#b9bbbb'); }
export function grove(front, f, H = null, lawn = 0, ajar = false, look = null, P = PLANS[0]) { // lawn: the side of a corner lot, as in the photos: the meter pillar stands on that side and no wall between porch and lawn. ajar: its windows stand open. look: what its people changed, see dressup.js. front 0: olive panels and charcoal frames, 1: white fins. f: 1 or -1 mirrors it
  const m = new Model(), open = lawn < 0, O = P.over, deep = R - O, mid = (R + O) / 2, W = look?.wall ?? '#ffffff', PANEL = look?.panel ?? OLIVE, b = (x, y, z, w, h, d, c, o) => m.box(x * f, y, z, w, h, d, c, o);
  const win = (x, y, z, w, h, side = -1, bar = BLACK) => { if (H) return H.win(m, x, y, z, w, h, side, bar, Math.ceil(h / 0.55), 1); b(x, y, z, w, h, 0.1, BLACK); b(x, y + 0.07, z + side * 0.03, w - 0.14, h - 0.14, 0.1, GLASS, { glow: 0.5, pane: { at: x * f, y, w, h, id: m.panes++ } }); for (let i = 1; i < h / 0.55; i++) b(x, y + i * 0.55, z + side * 0.07, w, 0.06, 0.1, bar); };
  if (!H) { b(0, 0, (F + R) / 2, 7, 3.2, R - F, W); b(0, 3.2, mid, 7, 3.3, deep, W); } b(0, 0, -5.6, 7, 0.07, 5.8, '#cfcbc2');
  { const z = H ? O : F; const end = P.long ? EAVES.z : -6.35; b(0, 3.05, (z + end) / 2, 7, 0.3, z - end, '#f3f3f0'); } b(3.3, 0, P.long ? EAVES.post : -6.05, 0.34, 3.1, 0.34, W); if (open) b(-3.31, 0, P.long ? EAVES.post : -6.05, 0.34, 3.1, 0.34, W);
  m.slab([[-2.8, 6.4], [0, 8.55], [2.8, 6.4]], deep, W, { axis: 'z', x: -0.35 * f, z: mid }); for (const e of [-1, 1]) m.slab([[0, 8.5], [3.1 * e, 6.2], [3.1 * e, 6.7], [0, 8.98]], deep + 0.9, TILE, { axis: 'z', x: -0.35 * f, z: mid - 0.1 }); // two slopes: slab() needs convex outlines
  for (const e of [-1, 1]) m.box(-0.35 * f + e * 2.95, 6.05, O - 0.35, 0.34, 0.62, 0.34, BLACK);
  b(0, 6.45, mid - 0.1, 7, 0.16, deep + 0.3, '#f3f3f0');
  if (look?.front) upstairs(b, win, O, W, look); else if (front) { // white fins
    b(0, 6.2, O - 0.30, 7, 0.22, 0.7, W); for (const x of [-3.4, -0.75, -0.15, 1.75, 2.35, 3.4]) b(x, 3.35, O - 0.25, 0.18, 2.9, 0.55, look?.panel ?? W);
    win(-2.1, 3.7, O - 0.04, 1.7, 2.3); win(1.1, 4.7, O - 0.04, 0.5, 1); for (let i = 1; i < 4; i++) b(2.9, 3.4 + i * 0.7, O - 0.02, 0.9, 0.04, 0.05, '#cfcfca');
  } else { // olive panels
    for (const x of [-3.2, 2.55]) b(x, 3.35, O - 0.25, 0.42, 3.3, 0.5, BLACK); b(0.55, 3.35, O - 0.05, 1.5, 3.05, 0.14, PANEL); for (const x of [-0.35, 1.45, 1.95]) b(x, 3.35, O - 0.25, 0.16, 3.05, 0.5, W);
    win(-1.7, 3.5, O - 0.04, 2.2, 2.75); b(-1.7, 3.5, O - 0.14, 0.07, 2.75, 0.1, BLACK); win(1.7, 3.5, O - 0.04, 0.34, 2.75);
  }
  win(-1.75, 0.5, -2.74, 2.4, 1.9); if (H) H.door(0.75, 0.07, -2.76, 1.05, 2.35, BLACK); else b(0.75, 0.07, -2.76, 1.05, 2.35, 0.12, BLACK); win(2.1, 1.1, -2.74, 0.55, 1.35);
  // gate, meter pillar and party wall
  const e = open ? -1 : 1, bar = look?.bar ?? (front ? KHAKI : '#3a3c40'), gate = P.long ? EAVES.gate : open ? [-GATES.grove[1], -GATES.grove[0]] : look?.post ? [POST, GATES.grove[1]] : GATES.grove, span = gate[1] - gate[0]; if (!P.long) { b(2.45 * e, 0, -7.95, 2, 2.05, 0.95, W); b(2.45 * e, 2.05, -7.95, 2.16, 0.12, 1.1, '#f3f3f0'); }
  if (P.long) meterBox(b, W); else if (open) { b(-2.1, 1.05, -8.4, 0.86, 0.72, 0.1, '#d9dadb'); b(-2.1, 1.12, -8.42, 0.72, 0.58, 0.1, BLACK); b(-2.1, 0.22, -8.4, 0.86, 0.74, 0.08, '#b9bbbb'); b(-2.1, 0.28, -8.42, 0.72, 0.62, 0.08, '#a6a9aa'); b(-3.02, 0.9, -8.43, 0.6, 0.03, 0.03, '#d3d2cd'); for (const x of [-1.75, -2.85]) { b(x, 0, -8.72, 0.045, 0.72, 0.045, '#8d9296'); b(x + 0.06, 0.7, -8.72, 0.16, 0.045, 0.045, '#8d9296'); } } // the meter window and two water pipes
  else if (!look) { b(2.05, 0.1, -8.4, 0.75, 1.35, 0.08, '#8d9092'); b(2.95, 1.05, -8.4, 0.62, 0.65, 0.08, BLACK); b(2.95, 0.3, -8.4, 0.62, 0.6, 0.08, '#b9bbbb'); }
  if (H) H.gate(...gate, bar, 0.12, look ? 1.72 : 1.6, look?.solid ? 16 : 8, look?.solid);
  else { const n = Math.round(span / 0.285), top = look ? 1.72 : 1.6; for (let i = 0; i < n; i++) b(gate[0] + 0.12 + i * (span - 0.24) / (n - 1), 0.12, -8.25, 0.045, top - 0.1, 0.045, bar); for (const y of [0.12, 0.55, top]) b((gate[0] + gate[1]) / 2, y, -8.25, span - 0.12, 0.08, 0.07, bar); if (look?.solid) b((gate[0] + gate[1]) / 2, 0.16, -8.24, span - 0.14, top - 0.14, 0.03, look.solid); }
  if (open) { b(3.44, 0, -5.6, 0.12, 0.85, 5.6, W); for (let i = 0; i < 38; i++) b(3.44, 0.85, -8.35 + i * 0.148, 0.014, 0.75, 0.014, '#9aa1a6'); for (const y of [0.95, 1.25, 1.55]) b(3.44, y, -5.6, 0.018, 0.018, 5.6, '#9aa1a6'); } else b(-3.44, 0, -5.6, 0.12, 1.15, 5.6, W);
  if (ajar) { const sash = (x, top, z, w, h) => { const t = 0.55; for (const [W_, H_, d, c, g] of [[w, h, 0.035, BLACK, 0], [w - 0.1, h - 0.1, 0.05, '#7f919b', 0]]) m.box(x * f, top - h / 2 * Math.cos(t) - H_ / 2, z - h / 2 * Math.sin(t), W_, H_, d, c, { rx: t, glow: g }); }; // top-hung panes, standing open
    for (const i of [1, 2, 3]) { if (front) sash(-2.1, 3.7 + (i + 1) * 0.46 + 0.46 * 0.96, O - 0.1, 1.6, 0.44); sash(-1.15, 0.5 + (i + 1) * 0.475 - 0.02, -2.82, 1.14, 0.45); } }
  if (look) dress(m, f, look);
  P.long ? longer(P, b, win, H, lawn) : behind(P, b, win, H, lawn, look?.wall);
  H?.finish(m); return m.geometry();
}
export function sideOf(f, S) { const m = new Model(); endWall(f, S)(m); return m.geometry(); }
export function cornerSide(f, pine = false) { // the end wall of a corner lot, measured from photos: a tall slit window beside the wide beige panel, a glass sliding door, windows round the back corner. pine: under the long roof, whose upper floor is lower and comes further forward
  const m = new Model(), x = 3.5 * f, PALE = '#aea68f', WHITE = '#ffffff', b = (y, z, h, d, c, t = 0.12, o = {}) => m.box(x + f * t / 2, y, z, t, h, d, c, o), s = pine ? -0.87 : 0, H = pine ? 2.5 : 2.93, top = 3.42 + H, a = -1.48 + s, band = H / 5;
  b(3.42, -2.5 + s, H, 0.56, PALE, 0.1); b(3.42, (a + 3.72) / 2, H, 3.72 - a, PALE, 0.1); for (let i = 1; i < 5; i++) { b(3.42 + i * band, (a + 3.72) / 2, 0.025, 3.72 - a, '#8d8467', 0.108); b(3.42 + i * band, -2.5 + s, 0.025, 0.56, '#8d8467', 0.108); }
  b(3.42, -1.96 + s, H, 0.5, BLACK, 0.12); for (const y of [0.29, 0.52]) b(3.42 + H * y, -1.96 + s, H * 0.21, 0.4, GLASS, 0.15, { glow: 0.5 }); b(3.42, -1.59 + s, H, 0.18, WHITE, 0.3);
  b(3.42, 3.8, H, 0.18, WHITE, 0.3); b(top - 0.03, (3.9 - 2.8 + s) / 2, 0.2, 6.7 - s, WHITE, 0.34); b(3.24, -0.9 + s / 4, 0.18, 9.6 - s / 2, WHITE, 0.4); // the frame, and the ledge that runs on into the canopy of the porch
  b(4.95, 2.65, 0.72, 0.5, BLACK, 0.16); m.box(x + f * 0.3, 4.98, 2.65, 0.035, 0.66, 0.46, '#7f919b', { rz: f * 0.5 }); // a small window, ajar
  b(0.07, 2.45, 2.6, 2.1, BLACK, 0.1); b(2.2, 2.45, 0.38, 1.96, GLASS, 0.13, { glow: 0.5 }); for (const z of [1.95, 2.95]) b(0.14, z, 1.98, 0.9, GLASS, z < 2 ? 0.13 : 0.16, { glow: 0.5 }); b(2.78, 2.45, 0.12, 2.5, '#f3f3f0', 0.8);
  for (const y of [1, 4.1]) { b(y, 7.08, 1.45, 0.68, BLACK, 0.1); b(y + 0.07, 7.08, 1.0, 0.56, GLASS, 0.13, { glow: 0.5 }); b(y + 1.13, 7.08, 0.25, 0.56, GLASS, 0.13, { glow: 0.5 }); m.box(x - f * 0.55, y, R + 0.05, 1.1, 1.45, 0.1, BLACK); m.box(x - f * 0.55, y + 0.07, R + 0.07, 0.98, 1.3, 0.1, GLASS, { glow: 0.5 }); m.box(x - f * 0.4, y + 1.5, R - 0.1, 1.5, 0.1, 1.0, '#f3f3f0'); }
  m.box(x + f * 0.5, 0, 1.2, 1, 0.06, 17.2, '#bdbab1'); m.box(x + f * 1.06, 0, 1.2, 0.14, 0.03, 17.2, '#8b8880'); m.box(x + f * 1.18, 0, 1.2, 0.1, 0.07, 17.2, '#cfccc3'); // a concrete apron and its drain
  if (pine) { slope(m, x + f * 0.08, 0.24, EAVE, RIDGE, 0.06, 0.2, SLATE); slope(m, x + f * 0.08, 0.24, STEP, BACK, 0.06, 0.2, SLATE); } return m.geometry();
}
export function brc() { // 2.5 m of the welded mesh in the photos: rolled along the top and the bottom, on a low wall with a white cap. Three-sided wires, because there is a lot of it
  const m = new Model(), S = '#a3a9ac', up = new THREE.CylinderGeometry(0.0085, 0.0085, 1, 3, 1, true), along = up.clone().rotateZ(Math.PI / 2), wire = (x, y, z, l, rx = 0) => m.add(up, S, { x, y, z, rx, s: [1, l, 1] }); m.box(0, 0, 0, 2.5, 0.27, 0.15, '#c9b795'); m.box(0, 0.27, 0, 2.5, 0.05, 0.17, '#f4f3ee'); m.box(-1.25, 0.1, 0, 0.075, 1.58, 0.075, '#7b8288');
  for (let i = 0; i < 25; i++) { const x = -1.2 + i * 0.1; wire(x, 0.995, 0, 1.27); wire(x, 1.58, -0.045, 0.135, -0.75); wire(x, 0.41, -0.045, 0.135, 0.75); }
  for (const [y, z] of [[0.5, 0], [0.75, 0], [1.0, 0], [1.25, 0], [1.49, 0], [1.63, 0], [1.53, -0.09], [0.36, 0], [0.46, -0.09]]) m.add(along, S, { y, z, s: [2.5, 1, 1] }); return m.geometry();
}
// Small things on the verge of a corner, from the same photos.
export function stopPole() { const m = new Model(); for (let i = 0; i < 7; i++) m.cyl(0, i * 0.3, 0, 0.045, 0.045, 0.3, i % 2 ? '#f1f1ee' : '#1f2225', {}, 12); m.cyl(0, 2.1, 0, 0.045, 0.045, 0.75, '#9aa0a3', {}, 12); m.add(new THREE.CylinderGeometry(0.4, 0.4, 0.02, 8), '#7e868a', { y: 2.45, z: -0.055, rx: Math.PI / 2, ry: 0 }); return m.geometry(); }
export function cabinet() { // a green electricity cabinet on a concrete foot
  const m = new Model(), G = '#3f5b43', D = '#35503a'; m.box(0, 0, 0, 1.0, 0.2, 0.66, '#b9b5aa'); m.box(0, 0.2, 0, 0.8, 1.25, 0.44, G); m.box(0, 1.45, 0, 0.9, 0.07, 0.54, D); m.box(0.02, 0.62, -0.225, 0.68, 0.76, 0.02, '#456449'); m.box(0, 0.27, -0.225, 0.72, 0.3, 0.015, '#456449'); m.box(0.34, 0.72, -0.25, 0.2, 0.13, 0.06, D); m.box(0.27, 1.0, -0.25, 0.02, 0.14, 0.03, '#b9bbbb'); m.box(0.16, 1.03, -0.24, 0.24, 0.2, 0.012, '#15191c');
  for (const s of [-1, 1]) for (const y of [0.55, 1.1]) for (let i = 0; i < 4; i++) m.box(s * 0.405, y + i * 0.06, 0, 0.012, 0.022, 0.2, D); return m.geometry();
}
export function marker() { const m = new Model(); m.box(0, 0, 0, 0.42, 0.08, 0.42, '#c9c5ba'); m.box(0, 0.06, 0, 0.16, 0.62, 0.16, '#f0eee8'); m.add(new THREE.CylinderGeometry(0.08, 0.08, 0.16, 12), '#f0eee8', { y: 0.68, rx: Math.PI / 2 }); return m.geometry(); } // a white concrete post
export function planter() { const m = new Model(), c = '#a9a79f'; m.box(0, 0, 0, 0.7, 0.12, 0.7, c); for (const s of [-1, 1]) { m.box(s * 0.31, 0, 0, 0.08, 0.5, 0.7, c); m.box(0, 0, s * 0.31, 0.7, 0.5, 0.08, c); } return m.geometry(); } // an open concrete box
export function cover() { const m = new Model(); m.box(0, 0, 0, 1.1, 0.045, 0.66, '#9b9a94'); m.box(0, 0.045, 0, 0.66, 0.012, 0.46, '#6f7275'); for (let i = 0; i < 5; i++) m.box(-0.24 + i * 0.12, 0.055, 0, 0.03, 0.01, 0.36, '#3d4043'); return m.geometry(); } // a drain cover
// The estate's other type, also from a photo: one long tiled roof over the whole row, with dark dividers between the homes.
const BROWN = '#685852', SLATE = '#343b44', ROOF = '#77787a', EAVE = [-4.4, 6.12], RIDGE = [2.1, 9.15], STEP = [2.1, 7.95], BACK = [R + 0.35, 6.02];
const slope = (m, x, w, [z0, y0], [z1, y1], lift, thick, color) => { const l = Math.hypot(z1 - z0, y1 - y0), a = Math.atan2(y1 - y0, z1 - z0); m.add(new THREE.BoxGeometry(w, thick, l), color, { x, y: (y0 + y1) / 2 + Math.cos(a) * lift, z: (z0 + z1) / 2 - Math.sin(a) * lift, rx: -a }); };
export function longRoof(f, P, H = null, lawn = 0) { // 7 wide like grove(); f mirrors it; P: which of the two Pines; lawn as in grove()
  const m = new Model(), e = lawn < 0 ? -1 : 1, O = P.over, deep = R - O, mid = (R + O) / 2, far = P.door > 2, W = '#ffffff', b = (x, y, z, w, h, d, c, o) => m.box(x * f, y, z, w, h, d, c, o);
  const win = (x, y, z, w, h, side = -1, bars = 2) => { if (H) return H.win(m, x, y, z, w, h, side, '#d9dadb', 1, bars); b(x, y, z, w, h, 0.1, '#d9dadb'); const pane = { at: x * f, y, w, h, id: m.panes++ }; for (let i = 0; i < bars; i++) { const p = w / bars; b(x - w / 2 + p * (i + 0.5), y + 0.06, z + side * 0.03, p - 0.09, h - 0.12, 0.1, GLASS, { glow: 0.5, pane }); } };
  if (!H) { b(0, 0, (F + R) / 2, 7, 3.2, R - F, W); b(0, 3.2, mid, 7, 3, deep, W); }
  m.slab([[EAVE[0] + 0.7, 6.15], [RIDGE[0], 9.05], [RIDGE[0], 6.15]], 7, W); m.slab([[STEP[0], 6.15], [STEP[0], 7.85], [BACK[0] - 0.3, 6.15]], 7, W);
  slope(m, 0, 7, EAVE, RIDGE, 0.05, 0.14, ROOF); slope(m, 0, 7, [RIDGE[0] - 0.1, RIDGE[1] + 0.02], [RIDGE[0] + 0.55, RIDGE[1] - 0.24], 0.05, 0.14, ROOF); slope(m, 0, 7, STEP, BACK, 0.05, 0.14, ROOF);
  b(0, 6.0, O - 0.82, 7, 0.14, 0.14, '#5c5e61'); b(0, 6.0, R + 0.4, 7, 0.14, 0.14, '#5c5e61');
  slope(m, 3.36, 0.28, [-3.45, 6.55], [2.25, 9.23], 0.2, 0.34, SLATE); slope(m, 3.36, 0.28, STEP, [R - 0.2, 6.22], 0.2, 0.3, SLATE); // the divider towards the next home
  for (const [x, z, y] of [[-1.7, -2.6, 7.05], [0.6, 0.9, 8.6]]) m.cyl(x * f, y, z, 0.055, 0.055, 0.75, '#e8e8e6', {}, 7);
  // upstairs: a white-framed bay on a brown panel, a small window, and a brown pier shared with the next home
  if (H) H.panel(1.15, 3.45, O - 0.06, 3.95, 2.72, 0.16, BROWN); else b(1.15, 3.45, O - 0.06, 3.95, 2.72, 0.16, BROWN); for (const [x, y, w, h] of [[1.15, 5.58, 3.14, 0.24], [1.15, 3.62, 3.14, 0.68], [-0.29, 3.62, 0.26, 2.2], [2.59, 3.62, 0.26, 2.2]]) b(x, y, O - 0.35, w, h, 0.62, W);
  b(1.15, 4.3, O - 0.15, 2.62, 1.3, 0.1, SLATE); win(0.96, 4.3, O - 0.20, 2.0, 1.2, -1, 3); b(3.36, 3.35, O - 0.20, 0.28, 2.85, 0.5, W);
  win(-1.75, 4.75, O - 0.04, 0.95, 0.95); b(-3.22, 3.35, O - 0.22, 0.56, 2.85, 0.56, BROWN);
  // porch: a flat canopy the full width, dark floor tiles, then a pale drive
  { const z = H ? O : F; b(0, 3.05, (z - 6.85) / 2, 7, 0.3, z + 6.85, '#f1f1ee'); b(0, 3.35, (O - 6.85) / 2, 6.96, 0.03, O + 6.75, '#b7b9b9'); } b(3.3, 0, -6.5, 0.4, 3.1, 0.4, W); b(-3.42, 0, -6.5, 0.16, 3.1, 0.4, W);
  b(0, 0, -(4.7), 7, 0.09, 4, '#62666a'); b(0, 0, -7.5, 7, 0.06, 1.9, '#d6d2c6');
  if (H) H.door(P.door, 0.09, -2.76, 1.1, 2.3, '#4e2f25'); else b(P.door, 0.09, -2.76, 1.1, 2.3, 0.12, '#4e2f25'); for (const x of [far ? 1.4 : 0.1, -3]) b(x, 0.09, -2.78, x < 0 ? 0.5 : 0.7, 2.85, 0.16, SLATE); if (far) win(-0.9, 0.75, -2.76, 3.1, 1.65, -1, 4); else { win(-1.5, 0.75, -2.76, 2.2, 1.65, -1, 3); win(2.5, 1.2, -2.76, 0.6, 1.2, -1, 1); } b(-3.44 * e, 0, -5.9, 0.12, 1.05, 5, W);
  // grey gate, white post, meter pillar
  b(2.55 * e, 0, -7.95, 1.8, 1.95, 0.95, W); b(1.9 * e, 0, -8.05, 0.3, 1.6, 0.7, W); b(2.25 * e, 0.95, -8.44, 0.5, 0.6, 0.06, '#6f7478'); b(3.02 * e, 0.1, -8.44, 0.66, 1.5, 0.06, '#9b9fa1'); b(-3.35 * e, 0, -8.25, 0.3, 1.75, 0.34, W);
  if (H) H.gate(...(e < 0 ? [-GATES.long[1], -GATES.long[0]] : GATES.long), '#5d6368', 0.15, 1.38, 9);
  else { for (let i = 0; i < 19; i++) b((-3.08 + i * 0.262) * e, 0.15, -8.25, 0.05, 1.3, 0.04, '#6b7176'); for (const y of [0.15, 1.38]) b(-0.72 * e, y, -8.25, 4.85, 0.08, 0.07, '#5d6368'); b(-0.72 * e, 0.1, -8.25, 0.1, 1.42, 0.08, '#5d6368'); }
  behind(P, b, win, H, lawn); H?.finish(m); return m.geometry();
}
export function pineCorner(f) { // the end wall of a corner lot under the long roof, from photos of one: a wide brown panel with fine joints, a white ledge over it that runs back, a slit window at the rear, and dark panels at the side door
  const m = new Model(), x = 3.5 * f, W = '#f3f3f0', J = '#4b3e39', b = (y, z, h, d, c, t = 0.12, o = {}) => m.box(x + f * t / 2, y, z, t, h, d, c, o), F0 = -2.95, F1 = 3.6, mid = (F0 + F1) / 2, L = F1 - F0;
  b(3.42, mid, 2.66, L, BROWN, 0.1); for (const [y, z, h, d] of [[4.72, mid, 0.03, L], [3.42, -1.75, 1.3, 0.03], [4.72, -0.9, 1.36, 0.03], [3.42, 0.85, 1.3, 0.03], [5.4, 1.7, 0.03, 3.8], [4.72, 2.5, 0.68, 0.03], [3.95, -2.35, 0.03, 1.2]]) b(y, z, h, d, J, 0.112);
  b(5.98, 4.6, 0.17, 4.6, W, 0.5); b(5.18, 2.85, 0.5, 0.72, '#d9dadb', 0.13); b(5.23, 2.85, 0.4, 0.6, GLASS, 0.15, { glow: 0.5 }); m.box(x + f * 0.34, 5.2, 2.85, 0.035, 0.46, 0.66, '#7f919b', { rz: f * 0.55 });
  b(3.85, 4.7, 1.9, 0.5, '#d9dadb', 0.1); b(3.91, 4.7, 1.78, 0.4, GLASS, 0.12, { glow: 0.5 }); b(4.85, 4.7, 0.04, 0.4, '#d9dadb', 0.135); b(3.02, -0.3, 0.2, 9.9, W, 0.55);
  for (const z of [-2.1, 0.4]) b(0.05, z, 2.9, 0.95, SLATE, 0.16); b(0.3, -0.85, 2.5, 1.45, '#d9dadb', 0.08); for (const z of [-1.2, -0.5]) b(0.36, z, 2.36, 0.62, GLASS, 0.12, { glow: 0.5 }); b(2.2, -3.9, 0.12, 1.9, W, 0.4); b(0.9, 4.6, 1.5, 0.95, '#d9dadb', 0.1); b(0.96, 4.6, 1.38, 0.82, GLASS, 0.13, { glow: 0.5 }); b(1.9, 6.4, 0.42, 0.34, '#3a3e44', 0.06);
  m.box(x + f * 0.5, 0, 1.2, 1, 0.06, 17.2, '#bdbab1'); slope(m, x + f * 0.08, 0.24, EAVE, RIDGE, 0.06, 0.2, SLATE); slope(m, x + f * 0.08, 0.24, STEP, BACK, 0.06, 0.2, SLATE); return m.geometry();
}
export function longRoofSide(f) { // its end wall: a jointed brown panel, a ledge, a side door between dark panels
  const m = new Model(), x = 3.5 * f, b = (y, z, h, d, c, t = 0.12, o = {}) => m.box(x + f * t / 2, y, z, t, h, d, c, o);
  b(3.42, -0.55, 2.62, 6.1, BROWN, 0.1); for (const [y, z, h, d] of [[4.75, -0.55, 0.03, 6.1], [3.42, -2.2, 1.35, 0.03], [4.75, 0.6, 1.29, 0.03], [3.42, 1.1, 1.35, 0.03], [4.75, -2.9, 1.29, 0.03]]) b(y, z, h, d, '#503b34', 0.115);
  b(3.02, 1.2, 0.16, 9.6, '#eceae4', 0.7); b(5.95, 1.7, 0.14, 1.3, '#f3f3f0', 0.55); b(5.05, 1.7, 0.75, 0.6, GLASS, 0.14, { glow: 0.5 }); b(3.9, 4.9, 1.9, 0.5, GLASS, 0.08, { glow: 0.5 });
  for (const z of [2.0, 4.6]) b(0.05, z, 2.75, 0.55, SLATE, 0.2); b(0.05, 3.3, 2.3, 2.05, '#d9dadb', 0.08); for (const z of [2.8, 3.8]) b(0.12, z, 2.15, 0.88, GLASS, 0.12, { glow: 0.5 }); b(0.05, -2, 2.9, 1.35, SLATE, 0.2); b(0.7, -0.7, 1.7, 0.6, GLASS, 0.1, { glow: 0.5 });
  slope(m, x + f * 0.08, 0.24, EAVE, RIDGE, 0.06, 0.2, SLATE); slope(m, x + f * 0.08, 0.24, STEP, BACK, 0.06, 0.2, SLATE); return m.geometry();
}
export function fence() { // 2.5 m of galvanised mesh on a low white wall
  const m = new Model(), S = '#9aa1a6'; m.box(0, 0, 0, 2.5, 0.42, 0.16, '#f0eee8'); m.box(-1.25, 0.3, 0, 0.09, 1.65, 0.09, '#7b8288');
  for (let i = 0; i < 19; i++) m.box(-1.18 + i * 0.131, 0.45, 0, 0.014, 1.4, 0.014, S); for (let i = 0; i < 6; i++) m.box(0, 0.5 + i * 0.26, 0, 2.5, 0.018, 0.018, S); return m.geometry();
}
export function substation() { // the grey switch house: a flat roof that hangs over, a band of air bricks under it, and a red and a blue stripe
  const m = new Model(), G = '#a5a6a7', W = 8.4, D = 6.6, H = 3; m.box(0, 0, 0, 9, 0.12, 7.6, '#a9a59d'); m.box(0, 0.12, 0, W, H, D, G); m.box(0, H + 0.12, 0, 9, 0.62, 7.4, '#b0b1b1'); m.box(0, H + 0.74, 0, 8.7, 0.05, 7.1, '#85868a'); m.box(0, H + 0.08, 0, 8.9, 0.05, 7.3, '#76777a');
  for (const s of [-1, 1]) { for (const [y, c] of [[1.34, '#a53338'], [1.22, '#2b3f86']]) { m.box(0, y, s * (D / 2 + 0.012), W + 0.05, 0.11, 0.02, c); m.box(s * (W / 2 + 0.012), y, 0, 0.02, 0.11, D + 0.05, c); }
    for (let i = 0; i < 4; i++) { const x = (i - 1.5) * 2.02; m.box(x, 2.28, s * (D / 2 + 0.01), 1.86, 0.56, 0.03, '#a7a8a8'); for (let r = 0; r < 3; r++) for (let k = 0; k < 9; k++) m.box(x + (k - 4) * 0.2, 2.33 + r * 0.17, s * (D / 2 + 0.028), 0.15, 0.1, 0.012, '#4f5154'); }
    for (const z of [-1.6, 1.6]) { m.box(s * (W / 2 + 0.01), 2.28, z, 0.03, 0.56, 2.2, '#a7a8a8'); for (let r = 0; r < 3; r++) for (let k = 0; k < 10; k++) m.box(s * (W / 2 + 0.028), 2.33 + r * 0.17, z + (k - 4.5) * 0.21, 0.012, 0.1, 0.16, '#4f5154'); } m.box(s * (W / 2 - 0.9), 2.94, -D / 2 - 0.12, 1.1, 0.07, 0.1, '#d8d9d6'); }
  m.box(0, 0.12, D / 2 + 0.02, 2.2, 2.05, 0.05, '#6f7274'); return m.geometry();
}
export const RING_OUT = 2.25; // from the post to the middle of the ring
export function hoop() { // a thick yellow post that bends over, a white board with a black edge, and a red ring without a net
  const m = new Model(), P = '#dda24a', Y = 3.22, R = 0.42, B = 1.84; m.box(0, 0, 0, 0.8, 0.05, 0.8, '#c3b7a8'); m.cyl(0, 0.04, 0, 0.125, 0.125, Y - R, P, {}, 18);
  let was = [0, Y - R, 0]; for (let i = 1; i <= 7; i++) { const a = i / 7 * Math.PI / 2, q = [0, Y - R + Math.sin(a) * R, R - Math.cos(a) * R]; m.limb(was, q, 0.125, 0.125, P, 18); was = q; } m.limb(was, [0, Y, B - 0.08], 0.125, 0.12, P, 18);
  m.box(0, 2.9, B - 0.05, 1.8, 1.05, 0.07, P); m.box(0, 2.9, B, 1.8, 1.05, 0.03, '#f6f5f3'); const E = '#26272b', z = B + 0.018; for (const y of [2.9, 3.9]) m.box(0, y, z, 1.8, 0.05, 0.01, E); for (const x of [-0.875, 0.875]) m.box(x, 2.9, z, 0.05, 1.05, 0.01, E);
  for (const y of [3.08, 3.49]) m.box(0, y, z, 0.59, 0.045, 0.01, E); for (const x of [-0.275, 0.275]) m.box(x, 3.08, z, 0.045, 0.455, 0.01, E); m.box(0, 2.95, B + 0.05, 0.2, 0.16, 0.08, '#b5283a'); m.limb([0, 3.0, B + 0.05], [0, 3.05, RING_OUT - 0.22], 0.03, 0.02, '#b5283a', 6);
  for (const s of [-1, 1]) m.limb([s * 0.09, 2.97, B + 0.06], [s * 0.14, 3.04, RING_OUT - 0.18], 0.012, 0.012, '#b5283a', 5); m.add(new THREE.TorusGeometry(0.23, 0.013, 8, 28), '#c22c40', { y: 3.05, z: RING_OUT, rx: Math.PI / 2 }); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; m.ball(Math.cos(a) * 0.23, 3.03, RING_OUT + Math.sin(a) * 0.23, 0.012, '#c22c40', {}, 5); } return m.geometry();
}
export function railing() { // 2.5 m of the estate's boundary fence, plainer than the garden one because there is a lot of it
  const m = new Model(), S = '#8c9499'; m.box(0, 0, 0, 2.5, 0.35, 0.16, '#e6e3da'); m.box(-1.25, 0, 0, 0.1, 2.35, 0.1, '#6f777d');
  for (let i = 0; i < 9; i++) m.box(-1 + i * 0.25, 0.35, 0, 0.025, 1.85, 0.025, S); for (const y of [0.6, 1.4, 2.1]) m.box(0, y, 0, 2.5, 0.04, 0.03, S); return m.geometry();
}
export function kampung(v) { // 9 wide, 10 deep: timber house on posts, zinc roof
  const m = new Model(), roof = ['#a8b0b3', '#9c5040', '#5f7f8d'][v], trim = ['#7a4b2c', '#e9e2cf', '#33584a'][v];
  for (const x of [-3.6, 0, 3.6]) for (const z of [-2.6, 1, 4.4]) m.box(x, 0, z, 0.35, 0.9, 0.35, CONC);
  m.box(0, 0.85, 1.2, 8.2, 3, 7.4, '#ffffff'); m.box(0, 0.8, -3.4, 5, 0.15, 2, '#8d6a47');
  m.slab([[-4.7, 3.7], [0, 6.1], [4.7, 3.7], [4.7, 3.86], [0, 6.3], [-4.7, 3.86]], 8.6, roof, { axis: 'z', z: 1.1 }); m.slab([[-4.1, 3.8], [0, 6], [4.1, 3.8]], 7.4, trim, { axis: 'z', z: 1.2 });
  m.box(0, 3.35, -3.6, 5.4, 0.12, 2.6, roof, { rx: 0.16 }); for (const x of [-2.4, 2.4]) m.box(x, 0.9, -4.3, 0.14, 2.5, 0.14, trim);
  for (let i = 0; i < 11; i++) m.box(-2.4 + i * 0.48, 0.95, -4.35, 0.05, 0.8, 0.05, trim); m.box(0, 1.7, -4.35, 5, 0.07, 0.08, trim);
  for (let i = 0; i < 4; i++) m.box(3.1, i * 0.22, -4.4 + i * 0.3, 1.1, 0.22, 0.32, CONC);
  m.box(0, 0.95, -2.52, 1.1, 2.1, 0.12, trim); window_(m, -2.6, 1.8, -2.5, 1.4, 1.2); window_(m, 2.6, 1.8, -2.5, 1.4, 1.2); window_(m, 0, 1.8, 4.9, 1.6, 1.2, 1);
  return m.geometry();
}
export function shop() { // 6.6 wide, 14 deep: three-storey shoplot with a five-foot way
  const m = new Model();
  m.box(0, 3.4, 0, 6.56, 7, 14, '#ffffff'); m.box(0, 0, 1.2, 6.56, 3.4, 11.6, '#ffffff'); m.box(0, 0, -5.8, 6.6, 0.15, 2.4, '#a65f4a');
  for (const x of [-3.05, 3.05]) m.box(x, 0, -6.75, 0.5, 3.4, 0.5, TRIM);
  m.box(0, 0.15, -4.65, 5.6, 2.8, 0.1, '#56616a', { glow: 1 }); m.box(-1.9, 0.15, -4.72, 0.08, 2.8, 0.08, TRIM); m.box(1.9, 0.15, -4.72, 0.08, 2.8, 0.08, TRIM);
  for (const y of [5.0, 7.8]) for (const x of [-1.6, 1.6]) window_(m, x, y, -7.0, 2.3, 1.4);
  m.box(0, 10.3, 0, 6.6, 0.8, 14.2, '#d8d2c6'); m.box(-2, 7.6, -7.3, 0.9, 0.6, 0.45, '#e4e4e0'); m.box(2, 4.8, -7.3, 0.9, 0.6, 0.45, '#e4e4e0');
  for (const y of [4.6, 7.4]) for (const x of [-1.6, 1.6]) window_(m, x, y, 7, 1.4, 1.2, 1);
  return m.geometry();
}
export function lampHead() { const m = new Model(); m.box(2.1, 7.25, 0, 0.62, 0.05, 0.2, '#fff0cf', { glow: 1 }); return m.geometry(); }
export function lot(v) { const f = v & 1 ? -1 : 1; return v & 16 ? longRoof(f, PLANS[v & 32 ? 2 : 1], null, lawnOf(v)) : grove(v >> 1 & 1, f, null, lawnOf(v), !!(v & 256), null, planOf(v)); } // the plain copy of an open corner lot
export function lamp(arms = 1) { // a slim mast that bends over in a wide curve, with a flat dark head; on the strip between the two carriageways it has an arm each way
  const m = new Model(), C = '#8b9296'; m.cyl(0, 0, 0, 0.17, 0.17, 0.04, '#77797b', {}, 8); m.cyl(0, 0, 0, 0.1, 0.07, 5.7, C, {}, 8); for (const s of arms > 1 ? [1, -1] : [1]) { let a = [0, 5.65, 0]; for (let i = 1; i <= 7; i++) { const t = i / 7 * 1.5, q = [s * 1.75 * (1 - Math.cos(t)), 5.65 + 1.68 * Math.sin(t), 0]; m.limb(a, q, 0.066 - i * 0.003, 0.063 - i * 0.003, C, 6); a = q; } m.box(s * 2.08, 7.3, 0, 0.78, 0.09, 0.26, '#3b4046', { rz: s * 0.06 }); if (s < 0) m.box(-2.1, 7.25, 0, 0.62, 0.05, 0.2, '#fff0cf', { glow: 1 }); } return m.geometry();
}
export function rainTree() { // broad roadside tree
  const m = new Model(); m.cyl(0, 0, 0, 0.24, 0.14, 3.2, '#6d5640', {}, 6); m.limb([0, 2.4, 0], [1.1, 4, 0.4], 0.1, 0.06, '#6d5640', 5); m.limb([0, 2.6, 0], [-1, 4.1, -0.5], 0.1, 0.06, '#6d5640', 5);
  for (const [x, y, z, r, c] of [[0, 5, 0, 1.9, '#467a34'], [1.5, 4.4, 0.6, 1.45, '#3c6e2e'], [-1.4, 4.5, -0.6, 1.5, '#51883a'], [0.2, 4.4, -1.5, 1.35, '#3f7331']]) m.add(new THREE.IcosahedronGeometry(r, 1), c, { x, y, z, s: [1, 0.72, 1] });
  return m.geometry();
}
export function shadeTree() { // a big park tree with leafy crowns
  const m = new Model(), bark = '#6a5743', arms = [[0, 5.1, 0, 1.8], [1.5, 4.5, 0.5, 1.45], [-1.4, 4.6, -0.6, 1.5], [0.3, 4.5, -1.5, 1.35], [-0.4, 4.4, 1.4, 1.3]]; m.cyl(0, 0, 0, 0.27, 0.16, 2.4, bark, {}, 9);
  const g = crown(110), p = g.attributes.position, n = g.attributes.normal, k = g.attributes.color, c = new THREE.Color();
  arms.forEach(([x, y, z, r], a) => { m.limb([0, 2.1, 0], [x * 0.8, y - 0.4, z * 0.8], 0.13, 0.05, bark, 6); const t = a * 1.9, s = Math.sin(t), q = Math.cos(t); for (let i = 0; i < p.count; i++) { const u = p.getX(i) * r, w = p.getZ(i) * r, e = n.getX(i), f = n.getZ(i); m.pos.push(x + u * q - w * s, y + p.getY(i) * r * 0.72, z + u * s + w * q); m.nor.push(e * q - f * s, n.getY(i), e * s + f * q); c.set(['#4f7f38', '#47752f', '#5b8a40', '#436f33', '#527f36'][a]).multiplyScalar(k.getX(i)); m.col.push(c.r, c.g, c.b); m.glow.push(0); } }); return m.geometry();
}
export function farTree() { // the same tree for places you only see from a distance
  const m = new Model(); m.cyl(0, 0, 0, 0.26, 0.18, 4, '#6d5640', {}, 3);
  for (const [x, y, z, r, c] of [[0.5, 5, 0.2, 2.3, '#467a34'], [-1.2, 4.5, -0.6, 1.9, '#3f7331']]) m.add(new THREE.IcosahedronGeometry(r, 0), c, { x, y, z, s: [1, 0.72, 1] }); return m.geometry();
}
export function palm(oil) { // oil palm (squat) or coconut (tall)
  const m = new Model(), h = oil ? 3.4 : 7.5, bend = oil ? 0 : 0.9;
  if (oil) m.cyl(0, 0, 0, 0.38, 0.3, h, '#5d4c38', {}, 7); else { m.limb([0, 0, 0], [bend * 0.35, h * 0.5, 0], 0.17, 0.13, '#8b7457', 6); m.limb([bend * 0.35, h * 0.5, 0], [bend, h, 0], 0.13, 0.1, '#8b7457', 6); }
  const n = oil ? 13 : 10, L = oil ? 3.1 : 2.9;
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2, lift = i % 2 ? 0.75 : 0.25, P = [], q = (r, y, w) => [[bend + Math.cos(a) * r - Math.sin(a) * w, h + y - 0.18, Math.sin(a) * r + Math.cos(a) * w], [bend + Math.cos(a) * r, h + y, Math.sin(a) * r], [bend + Math.cos(a) * r + Math.sin(a) * w, h + y - 0.18, Math.sin(a) * r - Math.cos(a) * w]];
    const S = [q(0.1, 0, 0.08), q(L * 0.45, lift, 0.42), q(L * 0.8, lift * 0.45, 0.36), q(L, lift * 0.45 - 0.75, 0.04)];
    for (let k = 1; k < 4; k++) for (const e of [0, 1]) { const [a0, b0, a1, b1] = [S[k - 1][e], S[k - 1][e + 1], S[k][e], S[k][e + 1]]; for (const t of [[a0, a1, b1], [a0, b1, b0], [a0, b1, a1], [a0, b0, b1]]) t.forEach(p => P.push(...p)); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, j) => j % 3 === 1 ? 1 : 0), 3));
    m.add(g, i % 3 ? '#4d8036' : '#659443');
  }
  if (!oil) for (const [x, z] of [[0.25, 0.1], [-0.2, 0.2], [0, -0.25]]) m.ball(bend + x, h - 0.25, z, 0.17, '#87923f', {}, 6);
  return m.geometry();
}
export function mosque() { // 30 x 32
  const m = new Model(), dome = '#2f8f83', wall = '#f6f3ea';
  m.box(0, 0, 0, 30, 0.4, 32, '#d9d3c5'); m.box(0, 0.4, 3, 20, 6, 20, wall); m.box(0, 6.4, 3, 21, 0.5, 21, '#e3dccb'); m.cyl(0, 6.9, 3, 5.4, 5.4, 1.8, wall, {}, 20);
  m.add(new THREE.SphereGeometry(5.6, 24, 12, 0, 6.2832, 0, Math.PI / 2), dome, { y: 8.6, z: 3, s: [1, 1.1, 1] }); m.cyl(0, 14.6, 3, 0.12, 0.05, 1.8, '#d9b24a', {}, 6);
  for (const x of [-9, 9]) for (const z of [-6, 12]) { m.cyl(x, 6.9, z, 1.1, 1.1, 0.8, wall, {}, 10); m.add(new THREE.SphereGeometry(1.2, 12, 6, 0, 6.2832, 0, Math.PI / 2), dome, { x, y: 7.7, z }); }
  m.box(0, 0.4, -9.5, 14, 4.6, 5, wall); m.box(0, 5, -9.5, 15, 0.4, 6, dome);
  for (let i = -2; i <= 2; i++) { m.box(i * 2.7, 0.4, -12.06, 1.7, 2.7, 0.12, '#3c5a58', { glow: 0.5 }); m.cyl(i * 2.7, 3.04, -12.06, 0.85, 0.85, 0.12, '#3c5a58', { rx: Math.PI / 2, glow: 0.5 }, 16); }
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) m.box(s * 10.05, 1.6, -4.5 + i * 3, 0.12, 3.2, 1.3, '#3c5a58', { glow: 0.5 });
  m.cyl(12.4, 0, -12, 1.3, 1.1, 17, wall, {}, 10); m.cyl(12.4, 13, -12, 1.8, 1.8, 0.5, '#e3dccb', {}, 10); m.cyl(12.4, 17, -12, 1.3, 0, 3.4, dome, {}, 10); m.ball(12.4, 20.7, -12, 0.25, '#d9b24a');
  return m.geometry();
}
export function school(w, d, tone) { // two linked wings with open corridors
  const m = new Model(), wing = (z, f) => {
    m.box(0, 0, z, w, 10.5, d * 0.34, '#f4efe2'); m.box(0, 10.5, z, w + 1.4, 0.5, d * 0.34 + 3.4, tone);
    for (let l = 0; l < 3; l++) { m.box(0, l * 3.5, z + f * (d * 0.17 + 0.9), w, 0.25, 1.8, '#d9d3c5'); m.box(0, l * 3.5 + 0.25, z + f * (d * 0.17 + 1.75), w, 0.9, 0.1, l % 2 ? '#f4efe2' : tone); for (let i = 0; i < w / 4 - 1; i++) { const x = -w / 2 + 4 + i * 4; m.box(x, l * 3.5 + 1.2, z + f * d * 0.171, 2.4, 1.5, 0.12, GLASS, { glow: 0.5 }); m.box(x - 1.9, l * 3.5, z + f * (d * 0.17 + 1.75), 0.28, 3.5, 0.28, '#f4efe2'); } }
  };
  wing(-d * 0.25, -1); wing(d * 0.3, 1); for (const x of [-w / 2 + 4, w / 2 - 4]) m.box(x, 0, 0, 7, 9.5, d * 0.5, '#e9e2d0');
  m.box(0, 0, -d * 0.42, 10, 4.2, 5, tone); m.box(0, 0, -d * 0.42 - 2.55, 7, 3.2, 0.1, GLASS, { glow: 0.5 }); m.cyl(w * 0.3, 0, -d * 0.48, 0.08, 0.05, 9, '#c9ccce', {}, 6);
  return m.geometry();
}
export function gate() { // The Grove's guardhouse, from a film: a beige booth with a glazed corner on a concrete island, under a long slim charcoal canopy on leaning columns. Its front faces the estate, its back the main road
  const m = new Model(), C = '#3b434b', BEIGE = '#cfc3a4', W = '#eeeeea', K = '#c3bfb5', SOFFIT = '#767977', L = 27.4, D = 6.6, Y = 4.95, frame = '#c9ced0';
  m.box(0, Y, 0, L, 0.56, D, C); m.box(0, Y + 0.56, 0, L - 0.3, 0.05, D - 0.3, '#525a61'); m.box(0, Y - 0.03, 0, L - 0.36, 0.05, D - 0.36, SOFFIT, { glow: 2 }); for (let i = 1; i < 14; i++) m.box(-L / 2 + i * L / 14, Y - 0.036, 0, 0.022, 0.01, D - 0.36, '#70767a'); for (const z of [-1.1, 1.1]) m.box(0, Y - 0.036, z, L - 0.36, 0.01, 0.022, '#70767a');
  for (const x of [-10.8, -8.8, -6.8, -4.9, 4.9, 6.8, 8.8, 10.8]) for (const z of [-2, 2]) { m.box(x, Y - 0.05, z, 0.5, 0.03, 0.5, '#e9ebea'); m.box(x, Y - 0.058, z, 0.38, 0.02, 0.38, '#fff0cf', { glow: 1 }); }
  for (const s of [-1, 1]) { m.box(s * 12.5, 0, 0, 2.1, 0.12, 5.6, K); for (const [a, z, t, u] of [[12.1, -2.1, 12.5, -2.5], [12.45, -0.9, 11.9, -1.6], [12.75, 0.5, 12.3, 1.1], [12.2, 1.9, 12.7, 2.5]]) m.limb([s * a, 0.1, z], [s * t, Y, u], 0.125, 0.125, C, 14); m.box(s * 12.9, 0.12, 3.6, 0.06, 2.1, 0.06, '#8c9499'); m.box(s * 14.6, 0, 0.6, 3.1, 0.3, 0.14, '#e6e3da'); for (let i = 0; i < 13; i++) m.box(s * (13.15 + i * 0.24), 0.3, 0.6, 0.02, 1.7, 0.02, '#8c9499'); for (const y of [0.4, 1.2, 1.95]) m.box(s * 14.6, y, 0.6, 3.1, 0.03, 0.03, '#8c9499'); }
  m.box(0, 0, 0.1, 5.6, 0.2, 8.2, K); for (const z of [-4, 4.2]) m.cyl(0, 0, z, 2.8, 2.8, 0.2, K, { s: [1, 1, 0.35] }, 20); m.box(0, 0.2, 0.1, 5.2, 0.02, 7.9, '#cfccc3'); // the island, rounded at both ends
  // the white room at the back, with its door, then the beige booth: a low wall, glass all round the corner, a high lintel
  m.box(0, 0.2, -1.95, 2.6, 3.35, 2.5, W); m.box(0, 3.55, -1.95, 2.75, 0.1, 2.65, '#dddcd6'); for (const s of [-1, 1]) { m.box(s * 1.31, 0.22, -1.25, 0.05, 2.1, 0.9, '#2f2724'); m.box(s * 1.33, 1.2, -0.92, 0.05, 0.14, 0.04, '#c9ccce'); m.box(s * 1.31, 2.42, -1.25, 0.05, 0.4, 0.9, '#b9c3c6'); }
  m.box(0, 0.2, 0.75, 2.9, 1.0, 3.0, BEIGE); m.box(0, 3.0, 0.75, 3.05, 1.1, 3.15, BEIGE); m.box(0, 4.1, 0.75, 3.1, 0.06, 3.2, '#b9ad8e'); for (const x of [-1.05, 1.05]) m.box(x, 1.2, -0.45, 0.8, 1.8, 0.6, BEIGE); m.box(0, 1.2, -0.68, 2.9, 1.8, 0.14, BEIGE);
  m.box(0, 1.22, 0.9, 2.66, 1.78, 2.66, '#4d5d66', { glow: 1 }); for (const s of [-1, 1]) for (const z of [0.02, 0.75, 1.48, 2.2]) m.box(s * 1.37, 1.2, z, 0.07, 1.8, 0.06, frame); for (const x of [-1.37, -0.46, 0.46, 1.37]) m.box(x, 1.2, 2.24, 0.06, 1.8, 0.07, frame); for (const y of [1.18, 2.32, 2.94]) { for (const s of [-1, 1]) m.box(s * 1.37, y, 1.12, 0.08, 0.06, 2.24, frame); m.box(0, y, 2.24, 2.78, 0.06, 0.08, frame); } m.box(0, 2.98, 2.42, 1.6, 0.05, 0.3, '#e0ddd2');
  m.box(-0.5, 1.2, 1.5, 0.9, 0.5, 0.4, '#20262b'); m.box(-1.47, 1.5, -0.2, 0.02, 0.4, 0.3, '#f4f3ee'); // a screen on the desk, and a notice
  for (const [x, z] of [[-0.9, -2.6], [0.9, -2.6], [-1.1, 0], [1.1, 0], [-1.1, 1.9], [1.1, 1.9]]) m.box(x, 3.5, z, 0.16, Y - 3.5, 0.16, C);
  m.box(2.35, 0.2, 1.6, 0.5, 1.0, 0.5, '#5d666b'); m.box(2.35, 1.2, 1.6, 0.54, 0.08, 0.54, '#3d4a52'); return m.geometry();
}

export function cafe(w, d) { // single-storey drive-through with a pick-up window down one side
  const m = new Model(), W = '#f2efe8', D = '#33373b';
  m.box(0, 0, 0, w, 3.9, d, W); m.box(0, 3.9, 0, w + 0.5, 0.7, d + 0.5, D); m.box(w * 0.22, 4.6, d * 0.15, w * 0.35, 0.9, d * 0.3, '#b9bbb8');
  m.box(0, 0.4, -d / 2, w * 0.86, 2.7, 0.14, D); const n = Math.round(w / 2); for (let i = 0; i < n; i++) m.box((i - (n - 1) / 2) * w * 0.86 / n, 0.5, -d / 2 - 0.04, w * 0.86 / n - 0.14, 2.5, 0.14, GLASS, { glow: 0.9 });
  for (const e of [-1, 1]) { m.box(e * w / 2, 1.1, -d * 0.18, 0.14, 1.7, d * 0.36, GLASS, { glow: 0.9 }); m.box(e * w / 2, 1.2, d * 0.25, 0.2, 1.2, 1.4, GLASS, { glow: 0.9 }); m.box(e * (w / 2 + 0.2), 2.75, d * 0.25, 0.5, 0.14, 2.4, '#c98b3a'); }
  m.box(-w * 0.3, 0, -d / 2 - 0.05, w * 0.18, 5.6, 0.5, '#a5673a'); return m.geometry();
}
export function pylon() { const m = new Model(); for (const x of [-2, 2]) m.box(x, 0, 0, 0.35, 5.6, 0.4, '#33373b'); m.box(0, 3.4, 0, 5, 2.4, 0.4, '#33373b'); m.box(0, 0, 0, 5, 0.5, 0.5, '#b9b4a8'); return m.geometry(); }
export function block() { // one metre of red and white road barrier
  const m = new Model(); m.slab([[-0.3, 0], [-0.12, 0.85], [0.12, 0.85], [0.3, 0]], 0.98, '#ffffff'); return m.geometry();
}

// ---- riders ----
