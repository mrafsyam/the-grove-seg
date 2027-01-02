// The renovated corner home, #313, from Raf's two sheets of pictures: a concrete wall with railings, half a basketball court, a pool,
// and a loft of two storeys with a grill, a lounge and stairs outside. Places are in metres from the middle of the home:
// u to the right when you look out of its front door (so its garden is at -u), z towards the back lane.
import { Model, night, townMaterial } from './build.js';
import * as THREE from 'three';
import { forward, right } from './geo.js';
import { EAVES, LOT, R, UP } from './plans.js';
import { time } from './noise.js';
import { bump } from './ride.js';

export const VILLA = 1024; // in the number of a home
export const SIDE_DOOR = { z: 8.72, w: 0.86 }; // the back door, from the longer kitchen to the loft
const FACE = -3.015, STEP = 0.16; // the end wall of the home; the floor under the loft
export const LOFT = { u0: -8.3, u1: FACE, z0: 4.9, z1: 9.68 }, PAD = { u0: -8.75, u1: FACE, z0: 4.66, z1: 9.74 };
export const STAIR = { top: -3.95, foot: -7.05, z0: 8.6, z1: 9.58 }; // along u, down towards the pool
export const POOL = { u0: -14.2, u1: -10.6, z0: 1.9, z1: 9.05, deep: 1.1, steps: [0.55, 0.95, 1.35] }, COPING = 0.36;
export const COURT = { u0: -16.55, u1: -8.3, z0: -7.45, z1: 0.05, mid: -3.7, ring: -14.9, post: -17.15 };
export const RIM = { u0: POOL.u0 - COPING, u1: POOL.u1 + COPING, z0: POOL.z1, z1: 9.72, h: 0.12 }, FALL = { u: (POOL.u0 + POOL.u1) / 2, wide: 0.52, z: 9.1, y: 0.74, lip: [8.62, 1.17], lands: 8.16 }; // the dark stone edge at the back wall, and the steel waterfall on it
export const TILE = 0.9, HUT = { u0: -17.25, u1: -14.95, z0: 0.25, z1: 2.55, floor: 0.42, eaves: 2.5, ridge: 3.95, over: 0.45, rail: 0.5, seat: 0.36, door: [0.85, 1.95], step: 0.34 }; // the wooden gazebo (wakaf) between the court, the pool and the wall: open towards the home, with one step up
export const GRILL = { u0: -7.75, u1: -4.3, z0: 4.98, z1: 5.62 }, BAR = { u0: -8.52, u1: -7.92, z0: 7.35, z1: 9.5 }, SHELF = { u0: -5.0, u1: -4.0, z0: 8.85, z1: 9.5 }, TABLE = { u: -5.75, z: 6.95 };
const flight = u => STEP + (u - STAIR.foot) / (STAIR.top - STAIR.foot) * (UP - STEP);

export function villaOf(W) { // the one home that has all this, and its frame
  const house = W.houses.find(h => h[6] & VILLA); if (!house) return null; const [, x, z, h] = house, [rx, rz] = right(h), [fx, fz] = forward(h);
  return { x, z, h, house, at: (u, q) => [x + rx * u - fx * q, z + rz * u - fz * q], local: (a, b) => [(a - x) * rx + (b - z) * rz, -(a - x) * fx - (b - z) * fz] };
}
const within = (r, u, z, pad = 0) => u > r.u0 - pad && u < r.u1 + pad && z > r.z0 - pad && z < r.z1 + pad;
const poolDepth = (u, z) => { const m = Math.max(POOL.u1 - u, z - POOL.z0), i = POOL.steps.findIndex(s => m < s); return i < 0 ? POOL.deep : POOL.deep * (i + 1) / 4; };

// Height of the floor at a place, from where you are now (y): the terrace, the stairs, the upper deck, or the bottom of the pool; null on plain ground. low: a child stays afloat
export function floorAt(u, z, y, low = false) {
  if (within(POOL, u, z)) return -Math.min(low ? 0.42 : 9, poolDepth(u, z)); const all = [];
  if (within(HUT, u, z)) return HUT.floor; if (u >= HUT.u1 && u < HUT.u1 + HUT.step && z > HUT.door[0] && z < HUT.door[1]) return HUT.floor / 2;
  if (within(PAD, u, z)) all.push(STEP); if (within(RIM, u, z)) all.push(RIM.h); const hole = u > STAIR.foot && u < STAIR.top && z > STAIR.z0 && z < STAIR.z1;
  if (hole) all.push(flight(u)); else if (within(LOFT, u, z)) all.push(UP);
  if (!all.length) return null; const reach = all.filter(h => h <= y + 0.5); return reach.length ? Math.max(...reach) : Math.min(...all);
}
// What you bump into in the garden: [u0, u1, z0, z1, from, to]
const box = (r, y0, y1) => [r.u0, r.u1, r.z0, r.z1, y0, y1], post = (u, z, r, y0, y1) => [u - r, u + r, z - r, z + r, y0, y1];
export const BUMPS = (() => {
  const out = [box(GRILL, 0, 1.1), box(BAR, 0, 1.05), box(SHELF, 0, 1.1), [TABLE.u - 1.15, TABLE.u + 1.15, TABLE.z - 0.75, TABLE.z + 0.75, 0, 1], post(-8.15, 5.05, 0.22, 0, 6), post(-8.15, 9.53, 0.16, 0, 6), post(-3.2, 9.53, 0.12, 0, 6), post(COURT.post, COURT.mid, 0.2, 0, 3), [FALL.u - 0.3, FALL.u + 0.3, 9.1, 9.55, 0, 1.4], [FALL.u - 0.62, FALL.u + 0.62, 9.5, 9.75, 0, 2]];
  const rail = (a, b, c, d) => out.push([a, b, c, d, UP - 0.15, UP + 1.1]); rail(LOFT.u0 - 0.05, LOFT.u0 + 0.06, LOFT.z0, LOFT.z1); rail(LOFT.u0, LOFT.u1, LOFT.z0 - 0.05, LOFT.z0 + 0.06); rail(LOFT.u0, LOFT.u1, LOFT.z1 - 0.06, LOFT.z1 + 0.05); rail(STAIR.foot - 0.1, STAIR.top, STAIR.z0 - 0.06, STAIR.z0); rail(STAIR.foot - 0.12, STAIR.foot - 0.05, STAIR.z0, STAIR.z1); rail(FACE - 0.1, FACE + 0.1, R, LOFT.z1); // round the deck and the stairs
  for (let u = STAIR.foot + 0.1; u < STAIR.top; u += 0.3) { const y = flight(u); for (const z of [STAIR.z0, STAIR.z1]) out.push([u - 0.16, u + 0.16, z - 0.04, z + 0.02, y - 1.2, y + 0.95]); } out.push([-5.1, -5.02, STAIR.z0, STAIR.z1, 0, 1.75]); // the sides of the stairs, and under them where you would hit your head
  out.push([-6.75, -4.5, 5.1, 5.95, UP, UP + 0.8], [-6.15, -5.05, 6.55, 7.15, UP, UP + 0.4], post(-7.35, 6.0, 0.4, UP, UP + 0.8), post(-7.35, 7.5, 0.4, UP, UP + 0.8), post(-4.35, 7.95, 0.3, UP, UP + 0.8)); // the lounge upstairs
  { const h = HUT, top = h.floor + h.rail, b = h.seat + 0.06; out.push([h.u0, h.u0 + b, h.z0, h.z1, 0, top], [h.u0, h.u1, h.z0, h.z0 + b, 0, top], [h.u0, h.u1, h.z1 - b, h.z1, 0, top], [h.u1 - 0.1, h.u1, h.z0, h.door[0], 0, top], [h.u1 - 0.1, h.u1, h.door[1], h.z1, 0, top]); for (const u of [h.u0 + 0.09, h.u1 - 0.09]) for (const z of [h.z0 + 0.09, h.z1 - 0.09]) out.push(post(u, z, 0.09, 0, 3)); } // the gazebo: its rails with the benches behind them, and its posts
  const p = POOL, e = 0.14; out.push([p.u0 - e, p.u0, p.z0 - e, p.z1 + e, -2, -0.05], [p.u1, p.u1 + e, p.z0 - e, p.z1 + e, -2, -0.05], [p.u0 - e, p.u1 + e, p.z0 - e, p.z0, -2, -0.05], [p.u0 - e, p.u1 + e, p.z1, p.z1 + e, -2, -0.05]); return out; // out of the deep end only by the steps
})(), WHEELS = [box(POOL, -1, 2), box(PAD, -1, 2), [HUT.u0, HUT.u1 + HUT.step, HUT.z0, HUT.z1, -1, 2]]; // and where nothing on wheels goes
export function bumpInto(V, s, r, walking) {
  let [u, z] = V.local(s.x, s.z); if (u > 0 || u < -22 || Math.abs(z) > 12) return;
  for (const [u0, u1, z0, z1, y0, y1] of walking ? BUMPS : [...BUMPS, ...WHEELS]) {
    if (!(y0 < s.y + 0.8 && y1 > s.y + 0.25)) continue; const cu = Math.min(u1, Math.max(u0, u)), cz = Math.min(z1, Math.max(z0, z)); let nu = u - cu, nz = z - cz, d = Math.hypot(nu, nz), deep; if (d >= r) continue;
    if (d > 1e-6) { nu /= d; nz /= d; deep = r - d; } else { const q = [[u - u0, -1, 0], [u1 - u, 1, 0], [z - z0, 0, -1], [z1 - z, 0, 1]].sort((a, b) => a[0] - b[0])[0]; [deep, nu, nz] = q; deep += r; }
    u += nu * deep; z += nz * deep; const [X, Z] = V.at(u, z), dx = X - s.x, dz = Z - s.z, l = Math.hypot(dx, dz) || 1, [fx, fz] = forward(s.h), into = -(fx * dx + fz * dz) / l * s.v; s.x = X; s.z = Z; if (into > 0) bump(s, into, walking);
  }
}
// Keeps the camera on the same side of the deck and the roof as you are
export function cameraUnder(V, s, eye) {
  const [u, z] = V.local(s.x, s.z); let [a, b] = V.local(eye.x, eye.z); if (within(HUT, u, z, 0.3) || within(HUT, a, b, 0.55)) eye.y = Math.min(eye.y, HUT.eaves - 0.15); if (within(LOFT, u, z)) { const da = a - u, db = b - z, d = Math.hypot(da, db) || 1; for (let t = 1; t > 1.5 / d && !within(LOFT, a, b, 0.4); t -= 0.05) { a = u + da * t; b = z + db * t; } [eye.x, eye.z] = V.at(a, b); } if (u > -2.5 || u < -25 || !within(LOFT, a, b, 0.35) && !within(LOFT, u, z)) return; if (s.y < 1.6) { if (within(LOFT, a, b, 0.35)) eye.y = Math.min(eye.y, 2.55); } else eye.y = Math.min(eye.y, 5.35);
}

// ---- what stands there ----
const CONC = '#b7b2a8', CAP = '#55565a', IRON = '#1d2024', STEEL = '#2f343b', OAK = ['#8f6549', '#82593f', '#98704f', '#885f44'], STONE = ['#8f8a80', '#a29c90', '#7c7871', '#b0a999', '#96877a'], CREAM = '#e4ddd0', GLASS = '#33434f', PALE = '#c9c2b2';
const CEILING = ['#c39a74', '#b88d66', '#cba37c'], spots = (a, b, n) => Array.from({ length: n }, (_, i) => a + (b - a) * (i + 0.5) / n), rnd = i => { const v = Math.sin(i * 91.7 + 3.1) * 43758.5; return v - Math.floor(v); };
// The wall on the line of the old fence. Every run: [from, to, its bays], a bay being 'rail' (open over its whole width), 'slot' (a short opening) or 'plain'; 'start' and 'end' are open on one side.
export const GATE_END = -4.25, ARCH = { u: -3.615, r: 0.615, out: 0.84, y: 1.87, z: -8.13 }; // the small gate, between the porch and the first pillar of the wall, and the arch over it
export function runs(p) { const [a, b, c, d, e, f] = p; return [[[GATE_END - 0.2, a[1]], b, ['start', 'rail', 'end']], [b, c, ['slot']], [c, d, ['slot', 'slot']], [d, e, ['slot', 'slot', 'slot']], [e, f, ['rail', 'rail', 'rail', 'rail']]]; }
function wall(m, iron, p) {
  const LOW = 1.0, HIGH = 1.62, T = 0.22;
  const pillar = (u, z, ry, lamp) => { m.box(u, 0, z, 0.44, 1.78, 0.44, CONC, { ry }); m.box(u, 1.78, z, 0.54, 0.09, 0.54, CAP, { ry }); if (!lamp || Math.abs(u - FALL.u) < 0.8 && z > 9) return; for (const s of [-1, 1]) { const du = Math.sin(ry) * s * 0.25, dz = Math.cos(ry) * s * 0.25; iron.box(u + du, 1.28, z + dz, 0.11, 0.2, 0.09, IRON, { ry }); for (const y of [1.255, 1.48]) m.box(u + du * 1.02, y, z + dz * 1.02, 0.08, 0.03, 0.07, '#ffe2ad', { ry, glow: 2 }); } };
  runs(p).forEach(([[u0, z0], [u1, z1], bays], n) => {
    const L = Math.hypot(u1 - u0, z1 - z0), du = (u1 - u0) / L, dz = (z1 - z0) / L, ry = -Math.atan2(dz, du), put = (M, t, y, w, h, d, c, o = {}) => M.box(u0 + du * t, y, z0 + dz * t, w, h, d, c, { ry, ...o }), w = L / bays.length;
    bays.forEach((kind, i) => {
      const a = i * w, mid = a + w / 2, hole = kind === 'rail' ? [a + 0.18, a + w - 0.18] : kind === 'end' ? [a + 0.18, a + w * 0.6] : kind === 'start' ? [a + w * 0.38, a + w - 0.18] : kind === 'slot' ? [mid - w * (n === 1 ? 0.19 : 0.28), mid + w * (n === 1 ? 0.19 : 0.28)] : null;
      put(m, mid, 0, w + (i ? 0 : 0.0), LOW, T, CONC); put(m, mid, 0, w, 0.09, T + 0.05, '#9d988e'); put(m, mid, HIGH, w + 0.02, 0.075, T + 0.08, CAP);
      for (const [l, r] of hole ? [[a, hole[0]], [hole[1], a + w]] : [[a, a + w]]) { if (r - l < 0.02) continue; put(m, (l + r) / 2, LOW, r - l, HIGH - LOW, T, CONC); if (r - l > 0.5) for (const y of [1.14, 1.3, 1.46]) put(m, (l + r) / 2, y, r - l, 0.018, T + 0.008, '#7f7b73'); }
      if (hole) { const [l, r] = hole, k = Math.round((r - l) / 0.115); for (const y of [LOW + 0.06, HIGH - 0.09]) put(iron, (l + r) / 2, y, r - l, 0.035, 0.035, IRON); for (const t of spots(l, r, k)) put(iron, t, LOW, 0.02, HIGH - LOW, 0.02, IRON); put(m, (l + r) / 2, LOW, r - l, 0.03, T + 0.04, CAP); }
      if (i || n === 0) pillar(u0 + du * a, z0 + dz * a, ry, n === 0 || n === 4 || i % 2);
    });
    if (n === 1 || n === 2) m.box(u0, 0, z0, 0.3, HIGH, 0.3, CONC, { ry: ry + 0.4 }); if (n >= 3) pillar(u0, z0, ry, true);
  });
  const A = ARCH, ring = (r0, r1, deep, c, z = A.z) => { const s = new THREE.Shape(); s.absarc(0, 0, r1, 0, Math.PI, false); s.absarc(0, 0, r0, Math.PI, 0, true); m.add(new THREE.ExtrudeGeometry(s, { depth: deep, bevelEnabled: false, curveSegments: 28 }), c, { x: A.u, y: A.y, z: z - deep / 2 }); };
  ring(A.r, A.out, 0.36, CONC); ring(A.out - 0.005, A.out + 0.045, 0.46, CAP); ring(A.r - 0.02, A.r + 0.035, 0.4, '#8f8a80'); ring(A.r + 0.1, A.r + 0.112, 0.368, '#7f7b73'); // the arch of concrete: a dark cap that follows its curve, a raised inner edge and a fine groove
  m.box(-3.06, 1.78, A.z, 0.2, 0.09, 0.5, CAP); m.box(A.u, A.y + A.r - 0.01, A.z, 0.16, A.out - A.r + 0.08, 0.43, '#cbc5b8'); m.box(A.u, A.y + A.r - 0.055, A.z, 0.13, 0.04, 0.13, IRON); m.box(A.u, A.y + A.r - 0.075, A.z, 0.1, 0.022, 0.1, '#ffe2ad', { glow: 2 }); // where it starts, its keystone, and a lamp
}
function court(iron) { // a black post with a bent arm, a white frame round a clear board, a red ring
  const { post: u, mid: z, ring } = COURT, B = ring - 0.42, K = '#17191c'; iron.box(u, 0, z, 0.6, 0.05, 0.6, '#6d6f71'); iron.box(u, 0.05, z, 0.24, 2.75, 0.24, K); for (const s of [-1, 1]) { iron.limb([u, 2.72, z + s * 0.07], [B - 0.1, 3.42, z + s * 0.2], 0.05, 0.045, K, 6); iron.limb([u, 2.1, z + s * 0.07], [B - 0.1, 2.98, z + s * 0.2], 0.04, 0.035, K, 6); } iron.box(B - 0.1, 2.95, z, 0.06, 0.55, 0.55, K);
  iron.box(B, 2.9, z, 0.03, 1.05, 1.8, '#dfe5e6'); const W = '#ffffff'; for (const y of [2.88, 3.9]) iron.box(B, y, z, 0.07, 0.07, 1.86, W); for (const s of [-1, 1]) { iron.box(B, 2.88, z + s * 0.9, 0.07, 1.09, 0.07, W); iron.box(B + 0.02, 3.06, z + s * 0.29, 0.02, 0.46, 0.045, '#c4342c'); } for (const y of [3.06, 3.48]) iron.box(B + 0.02, y, z, 0.02, 0.045, 0.6, '#c4342c');
  iron.box(B + 0.08, 2.98, z, 0.16, 0.12, 0.18, '#c4342c'); iron.add(new THREE.TorusGeometry(0.23, 0.015, 8, 24), '#d0402c', { x: ring, y: 3.05, z, rx: Math.PI / 2 });
  for (let i = 0; i < 12; i++) { const a = i / 12 * 6.2832, b = (i + 1) / 12 * 6.2832, c = (i - 1) / 12 * 6.2832, q = (t, r, y) => [ring + Math.cos(t) * r, y, z + Math.sin(t) * r]; iron.limb(q(a, 0.23, 3.04), q(b, 0.15, 2.66), 0.006, 0.006, '#eef0ee', 4); iron.limb(q(a, 0.23, 3.04), q(c, 0.15, 2.66), 0.006, 0.006, '#eef0ee', 4); } // its net
}
const boards = (m, n, put) => { for (let i = 0; i < n; i++) put(i, OAK[Math.floor(rnd(i + n) * 4)]); };
function loft(m, t) { // m: plaster, stone and concrete; t: timber, steel and furniture
  const { u0, u1, z0, z1 } = LOFT, U = (u0 + u1) / 2, Z = (z0 + z1) / 2, w = u1 - u0, d = z1 - z0, MET = '#86684a';
  // the floor below: paving on a step
  m.box((PAD.u0 + PAD.u1) / 2, 0, (PAD.z0 + PAD.z1) / 2, PAD.u1 - PAD.u0, STEP, PAD.z1 - PAD.z0, '#aaa092'); m.box((PAD.u0 + PAD.u1) / 2 - 0.16, 0, (PAD.z0 + PAD.z1) / 2 - 0.14, PAD.u1 - PAD.u0 + 0.3, STEP / 2, PAD.z1 - PAD.z0 + 0.28, '#9c9285');
  for (let u = PAD.u0 + 0.6; u < PAD.u1; u += 0.6) m.box(u, STEP, (PAD.z0 + PAD.z1) / 2, 0.012, 0.002, PAD.z1 - PAD.z0, '#7d766b'); for (let z = PAD.z0 + 0.45; z < PAD.z1; z += 0.45) m.box((PAD.u0 + PAD.u1) / 2, STEP, z, PAD.u1 - PAD.u0, 0.002, 0.012, '#7d766b');
  // posts, two of them on concrete
  for (const [u, z, base] of [[u0 + 0.15, z0 + 0.15, 1], [u0 + 0.15, z1 - 0.15, 1], [u1 - 0.17, z0 + 0.15, 0], [u1 - 0.17, z1 - 0.15, 0]]) { if (base) { m.box(u, STEP, z, 0.46, 0.78, 0.46, CONC); m.box(u, STEP + 0.78, z, 0.5, 0.05, 0.5, '#9d988e'); } t.box(u, STEP, z, 0.25, 5.62, 0.25, OAK[0]); for (const s of [-0.06, 0.05]) { t.box(u + s, STEP + 0.85, z, 0.006, 4.9, 0.254, '#6b4731'); t.box(u, STEP + 0.85, z + s, 0.254, 4.9, 0.006, '#6b4731'); } }
  // the upper deck: a steel edge, joists, planks and lamps in the ceiling. The stairs come up through a gap
  const S = STAIR, gap = z => z > S.z0 && z < S.z1; for (const [u, z, a, b] of [[u0, Z, 0.12, d + 0.12], [U, z0, w, 0.12], [U, z1, w, 0.12]]) t.box(u, 2.84, z, a, 0.34, b, STEEL); for (const [u, z, a, b] of [[(S.foot + S.top) / 2, S.z0, S.top - S.foot, 0.07], [S.top, (S.z0 + S.z1) / 2, 0.07, S.z1 - S.z0], [S.foot, (S.z0 + S.z1) / 2, 0.07, S.z1 - S.z0]]) t.box(u, 2.9, z, a, 0.28, b, STEEL);
  const n = 34; boards(t, n, (i, c) => { const z = z0 + (i + 0.5) * d / n; for (const [a, b] of gap(z) ? [[u0, S.foot], [S.top, u1]] : [[u0, u1]]) t.box((a + b) / 2, UP - 0.05, z, b - a, 0.05, d / n - 0.008, CEILING[i % 3], { glow: 0.07 }); }); for (const u of spots(u0, u1, 7)) { const z = gap(0) ? 0 : u > S.foot - 0.05 && u < S.top + 0.05 ? [z0, S.z0] : [z0, z1]; t.box(u, 2.93, (z[0] + z[1]) / 2, 0.09, 0.2, z[1] - z[0], OAK[1]); }
  const spot = (u, y, z) => t.cyl(u, y - 0.03, z, 0.06, 0.06, 0.03, '#ffe7bd', { glow: 2 }, 14); for (const u of [-7.2, -5.6, -4.0]) for (const z of [5.9, 7.7]) spot(u, 2.94, z);
  // the roof: beams, planks above them, a dark edge that hangs over
  const a0 = u0 - 0.35, a1 = u1 + 0.02, b0 = z0 - 0.35, b1 = z1 + 0.3, A = (a0 + a1) / 2, B = (b0 + b1) / 2; for (const u of spots(u0, u1, 6)) t.box(u, 5.72, B, 0.1, 0.2, b1 - b0 - 0.1, OAK[1]); for (const z of [z0 + 0.15, z1 - 0.15]) t.box(U, 5.6, z, w + 0.3, 0.2, 0.14, OAK[0]); for (const u of [u0 + 0.15, u1 - 0.1]) t.box(u, 5.6, Z, 0.14, 0.2, d, OAK[0]);
  boards(t, 26, (i, c) => t.box(A, 5.92, b0 + (i + 0.5) * (b1 - b0) / 26, a1 - a0, 0.05, (b1 - b0) / 26 - 0.01, CEILING[i % 3], { glow: 0.07 })); m.box(A, 5.97, B, a1 - a0, 0.1, b1 - b0, '#3b3e43'); for (const [u, z, p, q] of [[a0, B, 0.07, b1 - b0 + 0.07], [A, b0, a1 - a0, 0.07], [A, b1, a1 - a0, 0.07]]) t.box(u, 5.88, z, p, 0.26, q, STEEL); for (const u of [-7.2, -5.6, -4.0]) for (const z of [5.9, 7.9]) spot(u, 5.74, z);
  // railings of flat bars
  const rail = (p, q, y0 = UP, y1 = UP, step = 1.2) => { const L = Math.hypot(q[0] - p[0], q[1] - p[1]), k = Math.max(1, Math.round(L / step)); for (let i = 0; i <= k; i++) { const f = i / k, y = y0 + (y1 - y0) * f; t.box(p[0] + (q[0] - p[0]) * f, y - 0.1, p[1] + (q[1] - p[1]) * f, 0.05, 1.1, 0.05, IRON); } for (let i = 0; i < 7; i++) { const h = 0.14 + i * 0.142, r = i === 6 ? 0.026 : 0.011; t.limb([p[0], y0 + h, p[1]], [q[0], y1 + h, q[1]], r, r, IRON, 5); } };
  rail([u0, z0], [u0, z1]); rail([u0, z0], [u1, z0]); rail([u0, z1], [u1, z1]); rail([S.foot - 0.08, S.z0 - 0.03], [S.top, S.z0 - 0.03]); rail([S.foot - 0.08, S.z0], [S.foot - 0.08, S.z1]); rail([u1 - 0.04, 8.3], [u1 - 0.04, z1]);
  // the stairs
  const steps = 16; for (let i = 1; i < steps; i++) { const f = i / steps, u = S.foot + (S.top - S.foot) * f; t.box(u, flight(u) - 0.05, (S.z0 + S.z1) / 2, 0.27, 0.05, S.z1 - S.z0 - 0.08, OAK[i % 4]); } const A1 = Math.atan2(UP - STEP, S.top - S.foot), L1 = Math.hypot(UP - STEP, S.top - S.foot); for (const z of [S.z0 + 0.03, S.z1 - 0.03]) { t.add(new THREE.BoxGeometry(L1, 0.26, 0.05), STEEL, { x: (S.foot + S.top) / 2, y: (UP + STEP) / 2 - 0.1, z, rz: A1 }); rail([S.foot, z], [S.top, z], STEP, UP, 1.0); }
  // the end wall of the home behind it: plaster, a strip of timber, sliding doors, lamps
  const x = u1, face = (M, y, z, h, q, c, o = 0.05, more = {}) => M.box(x - o / 2, y, z, o, h, q, c, more); face(t, STEP, (4.95 + LOT) / 2, 2.72, LOT - 4.95, CREAM, 0.04, { glow: 0.11 }); face(t, UP, (4.95 + R) / 2, 2.55, R - 4.95, CREAM, 0.05, { glow: 0.11 }); t.box(x - 0.02, UP - 0.1, (R + 8.3) / 2, 0.14, 2.66, 8.3 - R, CREAM, { glow: 0.11 }); // the glow is the light of the lamps at night
  for (const y of [STEP, UP]) { for (let i = 0; i < 20; i++) face(t, y + i * 0.128, 5.28, 0.12, 0.72, OAK[Math.floor(rnd(i + y) * 4)], 0.08);
    const z = 6.72, W = 1.42; face(t, y, z, 2.25, W, IRON, 0.09); for (const s of [-1, 0, 1]) face(m, y + 0.09, z + s * (W / 3 - 0.01), 2.05, W / 3 - 0.07, GLASS, 0.11, { glow: 0.5 }); face(t, y + 0.5, z, 0.03, W - 0.1, IRON, 0.13); face(t, y + 1.0, z + 0.2, 0.3, 0.03, '#b9bdbf', 0.17);
    for (const q of [5.82, 7.66]) { face(t, y + 1.72, q, 0.24, 0.1, IRON, 0.12); for (const e of [1.69, 1.96]) face(t, y + e, q, 0.03, 0.07, '#ffe2ad', 0.11, { glow: 2 }); } }
  // the grill at the street side, clad in rough stone, and a timber counter that runs on to the wall
  const G = GRILL, top = (r, y, c = '#8d8b86') => m.box((r.u0 + r.u1) / 2, y, (r.z0 + r.z1) / 2, r.u1 - r.u0 + 0.08, 0.07, r.z1 - r.z0 + 0.08, c), cut = -4.85; m.box((G.u0 + cut) / 2, STEP, (G.z0 + G.z1) / 2, cut - G.u0, 0.8, G.z1 - G.z0, '#85807a');
  for (let row = 0; row < 6; row++) { let u = G.u0 - 0.02, i = row * 17; while (u < cut - 0.02) { const l = Math.min(cut + 0.02 - u, 0.16 + rnd(i) * 0.24); for (const [z, s] of [[G.z0, -1], [G.z1, 1]]) m.box(u + l / 2, STEP + row * 0.133 + 0.004, z + s * 0.015, l - 0.014, 0.122, 0.05 + rnd(i + 5) * 0.03, STONE[Math.floor(rnd(i + 2) * 5)]); u += l; i++; } for (const u2 of [G.u0, cut]) { let z = G.z0; while (z < G.z1 - 0.02) { const l = Math.min(G.z1 - z, 0.16 + rnd(i) * 0.2); m.box(u2, STEP + row * 0.133 + 0.004, z + l / 2, 0.05 + rnd(i + 5) * 0.03, 0.122, l - 0.014, STONE[Math.floor(rnd(i + 2) * 5)]); z += l; i++; } } }
  top({ ...G, u1: cut }, STEP + 0.8); t.box((cut + G.u1) / 2, STEP + 0.8, (G.z0 + G.z1) / 2, G.u1 - cut, 0.06, G.z1 - G.z0, OAK[2]); for (let i = 0; i < 6; i++) t.box((cut + G.u1) / 2, STEP + 0.06 + i * 0.12, G.z0 + 0.06, G.u1 - cut, 0.11, 0.03, OAK[i % 4]); for (let i = 0; i < 6; i++) t.box((cut + G.u1) / 2, STEP + 0.06 + i * 0.12, G.z1 - 0.06, G.u1 - cut, 0.11, 0.03, OAK[(i + 1) % 4]);
  const grill = (u, y, z, turn) => { const q = (a, b, c, e, f, g, col) => turn ? t.box(u + c, y + b, z + a, g, f, e, col) : t.box(u + a, y + b, z + c, e, f, g, col); q(0, 0, 0, 0.72, 0.2, 0.5, '#8f9497'); q(0, 0.02, -0.255, 0.66, 0.12, 0.01, '#55595c'); for (const s of [-1, 0, 1]) q(s * 0.2, 0.05, -0.27, 0.05, 0.05, 0.03, '#1b1d1f'); t.add(new THREE.CylinderGeometry(0.24, 0.24, 0.7, 18, 1, false, 0, Math.PI), '#a3a8ab', turn ? { x: u, y: y + 0.2, z, rx: Math.PI / 2, rz: 0, ry: 0 } : { x: u, y: y + 0.2, z, rz: Math.PI / 2, ry: 0 }); q(0, 0.3, -0.27, 0.5, 0.025, 0.03, '#d4d8d9'); };
  grill(-6.55, STEP + 0.87, 5.3, false);
  const C = BAR; m.box((C.u0 + C.u1) / 2, STEP, (C.z0 + C.z1) / 2, C.u1 - C.u0, 0.78, C.z1 - C.z0, CONC); top(C, STEP + 0.78, '#a39e94'); grill(-8.2, STEP + 0.85, 7.95, true); t.box(-8.2, STEP + 0.853, 8.95, 0.4, 0.008, 0.6, '#3f4447'); t.box(-8.38, STEP + 0.85, 8.95, 0.03, 0.26, 0.03, '#c8ccce'); t.box(-8.3, STEP + 1.1, 8.95, 0.18, 0.025, 0.03, '#c8ccce'); // the counter at the pool, with a grill and a sink
  const H = SHELF; m.box((H.u0 + H.u1) / 2, STEP, (H.z0 + H.z1) / 2, H.u1 - H.u0, 0.8, H.z1 - H.z0, '#9a958b'); top(H, STEP + 0.8, '#6f6d69'); t.box(-4.75, STEP + 0.87, 9.2, 0.2, 0.26, 0.2, '#c9b48a'); t.cyl(-4.3, STEP + 0.87, 9.2, 0.09, 0.12, 0.16, '#5f7a68');
  // the dining table with six chairs
  const q = (u, y, z, a, b, c, col) => t.box(TABLE.u + u, STEP + y, TABLE.z + z, a, b, c, col); for (let i = 0; i < 6; i++) q(0, 0.72, -0.37 + i * 0.148, 1.9, 0.045, 0.14, OAK[i % 4]); for (const s of [-1, 1]) { for (const r of [-1, 1]) q(s * 0.85, 0, r * 0.34, 0.06, 0.72, 0.06, IRON); q(s * 0.85, 0.62, 0, 0.05, 0.06, 0.7, IRON); }
  const chair = (u, z, du, dz) => { q(u, 0.43, z, 0.44, 0.04, 0.44, MET); for (const s of [-1, 1]) for (const r of [-1, 1]) q(u + s * 0.19, 0, z + r * 0.19, 0.03, r * dz + s * du > 0 ? 0.88 : 0.43, 0.03, IRON); for (let i = 0; i < 3; i++) q(u + du * 0.2, 0.55 + i * 0.13, z + dz * 0.2, du ? 0.03 : 0.42, 0.07, du ? 0.42 : 0.03, MET); }; for (const u of [-0.55, 0.55]) for (const s of [-1, 1]) chair(u, s * 0.62, 0, s); for (const s of [-1, 1]) chair(s * 1.2, 0, s, 0);
  q(0, 0.765, 0, 0.3, 0.06, 0.3, '#e8e2d4'); t.ball(TABLE.u, STEP + 0.86, TABLE.z, 0.09, '#5f8a4a', {}, 8);
  // the lounge upstairs
  const seat = (u, z, W2, ry) => { const o = (a, y, b, e, h, f, c, more = {}) => t.box(u + Math.cos(ry) * a + Math.sin(ry) * b, UP + y, z - Math.sin(ry) * a + Math.cos(ry) * b, e, h, f, c, { ry, ...more }); o(0, 0.08, 0, W2, 0.24, 0.78, MET); o(0, 0.3, -0.36, W2, 0.46, 0.07, MET); for (const s of [-1, 1]) { o(s * (W2 / 2 - 0.05), 0.3, 0, 0.09, 0.3, 0.78, MET); for (const r of [-1, 1]) o(s * (W2 / 2 - 0.05), 0, r * 0.33, 0.06, 0.1, 0.06, IRON); } const k = Math.max(1, Math.round((W2 - 0.2) / 0.68)); for (const c of spots(-W2 / 2 + 0.1, W2 / 2 - 0.1, k)) { o(c, 0.32, 0.03, (W2 - 0.2) / k - 0.02, 0.14, 0.66, PALE); o(c, 0.44, -0.25, (W2 - 0.2) / k - 0.05, 0.36, 0.14, PALE, { rx: -0.18 }); } };
  seat(-5.62, 5.5, 2.2, 0); seat(-7.35, 6.0, 0.8, Math.PI / 2); seat(-7.35, 7.5, 0.8, Math.PI / 2); seat(-4.35, 7.95, 0.8, Math.PI); t.box(-5.6, UP + 0.32, 6.85, 1.1, 0.05, 0.6, OAK[2]); for (const s of [-1, 1]) for (const r of [-1, 1]) t.box(-5.6 + s * 0.48, UP, 6.85 + r * 0.24, 0.05, 0.32, 0.05, IRON); t.cyl(-5.5, UP + 0.37, 6.85, 0.05, 0.08, 0.14, '#d8d2c4');
}
export function side(m, t) { // the end wall of the home towards its garden: dark olive boards over pale plaster, white fins, a tall slit window and a wide sliding door
  const x = FACE, H = 2.93, b = (y, z, h, d, c, o = 0.1, more = {}, M = m) => M.box(x - o / 2, y, z, o, h, d, c, more), OLIVE = '#5d4f31', W = '#ffffff', INK = '#23262b';
  for (const [z, d] of [[-2.5, 0.56], [(-1.48 + 3.72) / 2, 5.2]]) { b(3.42, z, H, d, OLIVE, 0.1); for (let i = 1; i < 8; i++) b(3.42 + i * H / 8, z, 0.022, d, '#3c3320', 0.108); }
  b(3.42, -1.96, H, 0.5, INK, 0.12); for (const y of [0.29, 0.52]) b(3.42 + H * y, -1.96, H * 0.21, 0.4, GLASS, 0.15, { glow: 0.5 }); b(3.42, -1.59, H, 0.18, W, 0.3); b(3.42, 3.8, H, 0.18, W, 0.3); b(6.32, 0.55, 0.2, 6.7, W, 0.34); b(3.22, (EAVES.z + 3.9) / 2, 0.18, 3.9 - EAVES.z, W, 0.3);
  b(4.75, 2.55, 0.66, 1.1, INK, 0.14); for (const z of [2.28, 2.82]) b(4.81, z, 0.54, 0.46, GLASS, 0.16, { glow: 0.5 });
  b(0.05, 2.35, 2.62, 2.4, INK, 0.1); for (const z of [1.57, 2.35, 3.13]) { b(0.13, z, 1.9, 0.7, GLASS, 0.13, { glow: 0.5 }); b(2.1, z, 0.48, 0.7, GLASS, 0.13, { glow: 0.5 }); } for (const z of [1.36, 1.5, 3.2, 3.34]) b(0.13, z, 2.42, 0.12, '#b9b6ad', 0.138); b(2.84, 2.35, 0.13, 3.0, '#f3f3f0', 0.75); b(0, 0.6, 0.1, 8.1, '#9d988e', 0.05);
}
// The gazebo, from Raf's picture of a Malaysian wakaf: a square deck on stone pads, four posts with carved brackets, benches with a
// pierced rail behind them, and a steep gable roof of clay tiles with lattice in the gables
function gazebo(m, t) {
  const H = HUT, U = (H.u0 + H.u1) / 2, Z = (H.z0 + H.z1) / 2, w = H.u1 - H.u0, d = H.z1 - H.z0, y = H.floor, DARK = '#5a3623', WOOD = ['#6e4329', '#754930', '#68402a', '#7c4f35'], CLAY = ['#b8705b', '#c07a64', '#ad6753', '#b57460'], at = [[H.u0 + 0.09, H.z0 + 0.09], [H.u1 - 0.09, H.z0 + 0.09], [H.u0 + 0.09, H.z1 - 0.09], [H.u1 - 0.09, H.z1 - 0.09]];
  for (const [u, z] of at) { m.box(u, 0, z, 0.34, 0.12, 0.34, '#a39c90'); t.box(u, 0.12, z, 0.16, H.eaves - 0.12, 0.16, DARK); t.box(u, y + 0.62, z, 0.19, 0.04, 0.19, WOOD[1]); t.box(u, H.eaves - 0.2, z, 0.2, 0.05, 0.2, WOOD[1]); }
  // the deck
  for (const z of [H.z0 + 0.04, H.z1 - 0.04]) t.box(U, y - 0.2, z, w, 0.17, 0.08, DARK); for (const u of [H.u0 + 0.04, H.u1 - 0.04]) t.box(u, y - 0.2, Z, 0.08, 0.17, d, DARK); const n = 16; for (let i = 0; i < n; i++) t.box(H.u0 + (i + 0.5) * w / n, y - 0.035, Z, w / n - 0.008, 0.035, d + 0.05, WOOD[Math.floor(rnd(i + 3) * 4)]);
  // one broad step between two cheeks
  const S = (H.door[0] + H.door[1]) / 2, sw = H.door[1] - H.door[0]; for (const k of [0, 1]) t.box(H.u1 + 0.09 + k * 0.155, y / 2 - 0.04, S, 0.148, 0.04, sw - 0.08, WOOD[k + 1]); for (const s of [-1, 1]) { t.box(H.u1 + H.step / 2, 0.03, S + s * (sw / 2 - 0.02), H.step, y / 2 - 0.03, 0.05, DARK); m.box(H.u1 + H.step - 0.08, 0, S + s * (sw / 2 - 0.02), 0.2, 0.03, 0.14, '#a39c90'); }
  // a pierced rail and a bench behind it. (u, z) to (u, z), and which way the inside lies
  const rail = (a, b, [iu, iz], bench) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), du = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L, put = (s, h0, l, h, k, c, off = 0) => t.box(a[0] + du * s + iu * off, y + h0, a[1] + dz * s + iz * off, du ? l : k, h, du ? k : l, c), N = Math.max(2, Math.round(L / 0.125));
    put(L / 2, H.rail - 0.05, L, 0.05, 0.09, DARK); put(L / 2, 0.04, L, 0.045, 0.06, DARK); for (let i = 0; i < N; i++) { const s = (i + 0.5) * L / N; put(s, 0.085, 0.07, 0.11, 0.024, WOOD[i % 4]); put(s, 0.195, 0.038, 0.13, 0.024, WOOD[i % 4]); put(s, 0.325, 0.07, 0.125, 0.024, WOOD[i % 4]); }
    if (!bench) return; for (let i = 0; i < 4; i++) put(L / 2, 0.36, L, 0.03, H.seat / 4 - 0.008, WOOD[(i + 1) % 4], 0.07 + (i + 0.5) * H.seat / 4); for (const s of [0.1, L / 2, L - 0.1]) put(s, 0, 0.05, 0.36, 0.05, DARK, H.seat - 0.03); put(L / 2, 0.3, L, 0.06, 0.03, DARK, H.seat + 0.02); };
  const e = 0.04; rail([H.u0 + e, H.z0 + 0.17], [H.u0 + e, H.z1 - 0.17], [1, 0], true); rail([H.u0 + 0.17, H.z0 + e], [H.u1 - 0.17, H.z0 + e], [0, 1], true); rail([H.u0 + 0.17, H.z1 - e], [H.u1 - 0.17, H.z1 - e], [0, -1], true); rail([H.u1 - e, H.z0 + 0.17], [H.u1 - e, H.door[0]], [-1, 0]); rail([H.u1 - e, H.door[1]], [H.u1 - e, H.z1 - 0.17], [-1, 0]); for (const z of H.door) { t.box(H.u1 - e, y, z, 0.09, H.rail + 0.1, 0.09, DARK); t.ball(H.u1 - e, y + H.rail + 0.13, z, 0.05, WOOD[1], {}, 8); }
  // beams on the posts, and the carved brackets under them
  for (const z of [at[0][1], at[2][1]]) t.box(U, H.eaves - 0.15, z, w + 0.5, 0.15, 0.1, DARK); for (const u of [at[0][0], at[1][0]]) t.box(u, H.eaves - 0.15, Z, 0.1, 0.15, d + 0.1, DARK);
  const carve = new THREE.Shape(); carve.moveTo(0, 0); carve.lineTo(0.42, 0); carve.quadraticCurveTo(0.36, -0.06, 0.3, -0.05); carve.quadraticCurveTo(0.27, -0.16, 0.17, -0.15); carve.quadraticCurveTo(0.15, -0.28, 0.07, -0.29); carve.quadraticCurveTo(0.06, -0.4, 0, -0.44); carve.closePath(); for (const [x, q, k] of [[0.12, -0.085, 0.042], [0.245, -0.052, 0.024], [0.05, -0.2, 0.022]]) { const h = new THREE.Path(); h.absarc(x, q, k, 0, Math.PI * 2, true); carve.holes.push(h); }
  for (const [u, z] of at) { const su = u < U ? 1 : -1, sz = z < Z ? 1 : -1, g = () => new THREE.ExtrudeGeometry(carve, { depth: 0.035, bevelEnabled: false, curveSegments: 8 }); t.add(g(), WOOD[1], { x: u + su * 0.08, y: H.eaves - 0.15, z: z + (su > 0 ? -0.017 : 0.017), ry: su > 0 ? 0 : Math.PI }); t.add(g(), WOOD[1], { x: u + (sz > 0 ? 0.017 : -0.017) * -1, y: H.eaves - 0.15, z: z + sz * 0.08, ry: sz > 0 ? -Math.PI / 2 : Math.PI / 2 }); }
  // the roof: its ridge runs from the step to the wall
  const half = d / 2 + H.over, rise = H.ridge - H.eaves, tilt = Math.atan2(rise, half), long = Math.hypot(half, rise), lu = w + H.over * 2, rows = 9, out = [Math.sin(tilt), Math.cos(tilt)];
  for (const s of [-1, 1]) {
    const on = (f, up) => [H.ridge - rise * f + out[1] * up, Z + s * (half * f + out[0] * up)], slab = (f, up, l, h, W, c, u = U, o = {}) => { const [Y, q] = on(f, up); t.add(new THREE.BoxGeometry(W, h, l), c, { x: u, y: Y, z: q, rx: s * tilt, ...o }); };
    slab(0.5, 0.02, long, 0.03, lu - 0.04, CEILING[1], U, { glow: 0.07 }); for (const u of spots(H.u0 - 0.3, H.u1 + 0.3, 6)) slab(0.5, -0.04, long - 0.04, 0.09, 0.06, WOOD[0], u);
    for (let i = 0; i < rows; i++) { const f = (i + 0.5) / rows; for (let k = 0, c = 15, W = lu / c; k < c; k++) { const u = U - lu / 2 + (k + 0.5) * W, tone = CLAY[Math.floor(rnd(i * 31 + k * 7 + s) * 4)]; slab(f, 0.05 + 0.006 * (i % 2), long / rows + 0.02, 0.022, W - 0.004, tone, u); const [y0, z0] = on(i / rows, 0.064), [y1, z1] = on((i + 1) / rows, 0.082); t.limb([u - W / 2, y0, z0], [u - W / 2, y1, z1], 0.03, 0.036, tone, 6); } }
    const [ye, ze] = on(1, 0.02); t.box(U, ye - 0.11, ze, lu, 0.14, 0.03, DARK); for (let k = 0, c = 24; k < c; k++) t.cyl(U - lu / 2 + (k + 0.5) * lu / c, ye - 0.15, ze, 0.006, lu / c / 2 - 0.004, 0.05, WOOD[1], {}, 6);
    for (const u of [U - lu / 2, U + lu / 2]) slab(0.5, 0.01, long + 0.05, 0.17, 0.035, DARK, u); // the boards along the gables
  }
  for (let k = 0; k < 9; k++) { const u0 = U - lu / 2 + k * lu / 9; t.limb([u0, H.ridge + 0.09, Z], [u0 + lu / 9 + 0.015, H.ridge + 0.1, Z], 0.075, 0.085, CLAY[k % 4], 8); }
  for (const u of [at[0][0], at[1][0]]) { // the lattice in the gables, round a king post
    const top = H.ridge - 0.08, low = H.eaves, r = half - H.over * 0.55, slope = (top - low) / r; t.box(u, low, Z, 0.07, top - low - 0.02, 0.07, DARK); const roof = z => top - Math.abs(z) * slope; for (const s of [-1, 1]) for (let c = -2 * r; c < 2 * r; c += 0.12) { let a = null, b = null; for (let z = -r; z <= r + 1e-6; z += 0.01) { const h = low + s * (z - c); if (h < low || h > roof(z)) continue; a ??= [z, h]; b = [z, h]; } if (a && Math.hypot(b[0] - a[0], b[1] - a[1]) > 0.06) t.limb([u + s * 0.008, a[1], Z + a[0]], [u + s * 0.008, b[1], Z + b[0]], 0.011, 0.011, WOOD[2], 4); }
  }
  t.box(U, H.eaves - 0.02, Z, 0.08, 0.1, d, DARK); t.limb([U, H.eaves, Z], [U, H.eaves - 0.22, Z], 0.008, 0.008, IRON, 5); t.box(U, H.eaves - 0.42, Z, 0.15, 0.2, 0.15, '#ffe2ad', { glow: 1.6 }); for (const v of [-0.02, -0.2]) t.box(U, H.eaves - 0.22 + v, Z, 0.19, 0.03, 0.19, DARK); for (const a of [-1, 1]) for (const b of [-1, 1]) t.box(U + a * 0.08, H.eaves - 0.42, Z + b * 0.08, 0.018, 0.2, 0.018, DARK); // a lantern
}
// The waterfall of the pool, from Raf's picture: a band of polished steel that rises from the stone edge, curls over and lets a sheet of water fall
export const curve = (n = 30) => { const at = Array.from({ length: n + 1 }, (_, i) => { const a = -1.25 + (i / n) * 3.35; return [FALL.z + 0.4 * Math.cos(a), FALL.y + 0.6 * Math.sin(a)]; }); return [...at, FALL.lip]; };
const STACK = ['#7d6154', '#96796a', '#6a5047', '#a58d7e', '#8a6c5d', '#5d4a44'];
function spout(m, t) {
  const r = RIM, W = FALL.wide, c = curve(), sheen = ['#5c656c', '#8f9aa1', '#3a4249', '#c6ced3', '#eef2f4', '#aab4ba', '#dfe5e8', '#f6f8f9', '#8d979d'];
  m.box((r.u0 + r.u1) / 2, 0, (r.z0 + r.z1) / 2, r.u1 - r.u0, r.h, r.z1 - r.z0, '#4b4a4c'); m.box((r.u0 + r.u1) / 2, r.h, r.z0 + 0.02, r.u1 - r.u0, 0.012, 0.05, '#77767a');
  for (let y = 0, i = 0; y < 31; y++) for (let u = FALL.u - 0.6, j = 0; u < FALL.u + 0.595; j++) { const w = Math.min(0.13 + rnd(y * 17 + j * 5) * 0.2, FALL.u + 0.6 - u), d = 0.13 + rnd(i++ * 3 + 7) * 0.035; m.box(u + w / 2, r.h + y * 0.06, 9.7 - d / 2, w - 0.006, 0.055, d, STACK[Math.floor(rnd(i * 7) * 6)]); u += w; }
  m.box(FALL.u, r.h, 9.67, 1.19, 1.86, 0.12, '#3d332f'); m.box(FALL.u, r.h + 1.86, 9.62, 1.3, 0.06, 0.28, CAP);
  c.slice(1).forEach(([z1, y1], i) => { // the band, in short flat pieces, each with the tone of what it mirrors
    const [z0, y0] = c[i], l = Math.hypot(z1 - z0, y1 - y0), k = i / (c.length - 2), tone = sheen[Math.min(8, Math.floor(k * 9))], g = new THREE.BoxGeometry(W, 0.022, l + 0.012), o = { x: FALL.u, y: (y0 + y1) / 2, z: (z0 + z1) / 2, rx: Math.atan2(y0 - y1, z1 - z0) }; t.add(g, tone, o);
    for (const s of [-1, 1]) t.add(new THREE.BoxGeometry(0.016, 0.05, l + 0.014), '#dce2e5', { ...o, x: FALL.u + s * W / 2 });
  });
  t.box(FALL.u, r.h, c[0][0], W + 0.12, 0.03, 0.2, '#b9c1c6'); for (const s of [-1, 1]) t.cyl(FALL.u + s * (W / 2 + 0.02), r.h + 0.03, c[0][0], 0.016, 0.016, 0.015, '#7d868b', {}, 8); m.box(FALL.u, FALL.lip[1] - 0.05, FALL.lip[0] + 0.07, W - 0.1, 0.02, 0.03, '#d8f4ff', { glow: 1 }); // a strip of light under the lip
}
// Its water: the sheet that falls from the lip, and the foam where it lands
export function falling() {
  const [z0, y0] = FALL.lip, n = 18, sheet = new THREE.PlaneGeometry(1, 1, 10, n), p = sheet.attributes.position, uv = sheet.attributes.uv;
  for (let i = 0; i < p.count; i++) { const k = 1 - uv.getY(i), w = FALL.wide * (0.94 - 0.16 * k); p.setXYZ(i, FALL.u + (uv.getX(i) - 0.5) * w, y0 + 0.012 - (y0 - 0.02) * k * k, z0 - (z0 - FALL.lands) * k); } sheet.computeVertexNormals();
  const foam = new THREE.PlaneGeometry(1.5, 1.3).rotateX(-Math.PI / 2).translate(FALL.u, 0.07, FALL.lands - 0.1);
  const wet = (name, code, o) => { const m = new THREE.MeshStandardMaterial({ color: '#ffffff', transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: 0.12, ...o }); m.defines = { ...m.defines, USE_UV: '' };
    m.onBeforeCompile = s => { s.uniforms.uTime = time; s.uniforms.uDark = night; const put = (at, text) => { if (!s.fragmentShader.includes(at)) throw Error('no place for the waterfall'); s.fragmentShader = s.fragmentShader.replace(at, text); };
      put('void main() {', 'uniform float uTime, uDark; float wHash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); } float wNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(wHash(i), wHash(i + vec2(1, 0)), f.x), mix(wHash(i + vec2(0, 1)), wHash(i + 1.0), f.x), f.y); }\nvoid main() {'); put('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${code}`); }; m.customProgramCacheKey = () => name; return m; };
  const a = new THREE.Mesh(sheet, wet('fall-sheet', `{ float down = 1.0 - vUv.y, run = sqrt(down) * 3.2 - uTime * 2.6, line = wNoise(vec2(vUv.x * 46.0, run * 0.9)) * 0.6 + wNoise(vec2(vUv.x * 17.0 + 5.0, run * 1.7)) * 0.4, rim = smoothstep(0.1, 0.0, min(vUv.x, 1.0 - vUv.x)); diffuseColor.rgb = mix(vec3(0.55, 0.78, 0.86), vec3(1.0), smoothstep(0.45, 0.8, line) + rim * 0.5); diffuseColor.a = clamp(0.2 + 0.5 * smoothstep(0.42, 0.85, line) + 0.35 * rim + 0.25 * down * down, 0.0, 0.85); totalEmissiveRadiance += diffuseColor.rgb * uDark * vec3(0.16, 0.25, 0.28); }`));
  const b = new THREE.Mesh(foam, wet('fall-foam', `{ vec2 q = (vUv - vec2(0.5, 0.42)) * vec2(1.5, 1.3), e = vec2(max(0.0, abs(q.x) - 0.17), q.y); float d = length(e), froth = wNoise(q * 21.0 + vec2(0.0, uTime * 1.6)) * 0.55 + wNoise(q * 43.0 - uTime * 1.1) * 0.45, ring = smoothstep(0.75, 1.0, sin(d * 34.0 - uTime * 7.0 + froth * 2.0)) * 0.3; diffuseColor.a = clamp(smoothstep(0.24, 0.02, d + (froth - 0.5) * 0.24) * (0.45 + 0.7 * froth) + ring, 0.0, 0.9) * smoothstep(0.62, 0.25, d); totalEmissiveRadiance += uDark * vec3(0.12, 0.2, 0.23); }`, { roughness: 0.5 }));
  b.renderOrder = 1; a.renderOrder = 2; const g = new THREE.Group(); g.add(a, b); return g;
}
export function parts(fence) { // [plaster and stone, timber and steel] of everything in the garden; fence: its corners
  const m = new Model(), t = new Model(); wall(m, t, fence); court(t); loft(m, t); side(m, t); gazebo(m, t); spout(m, t); return [m.geometry(), t.geometry()];
}
export const timber = () => townMaterial(THREE.MeshStandardMaterial, { roughness: 0.72, metalness: 0 });

// ---- what lies on the ground ----
// The apron in front of the gate: one block of plain square tiles, from the electricity box to the far side of the small gate. [u0, u1, z0, z1]
export const APRON = [-4.2, 3.0, -12.64, -8.44], SQUARE = 0.6;
function apron(quad, ground) {
  const [u0, u1, z0, z1] = APRON, S = SQUARE, nu = Math.round((u1 - u0) / S), nz = Math.round((z1 - z0) / S), tones = [[], [], []], joint = [], g = 0.006;
  for (let i = 0; i < nu; i++) for (let j = 0; j < nz; j++) tones[Math.floor(rnd(i * 13 + j * 29) * 3)].push(...quad(u0 + i * S, z0 + j * S, u0 + (i + 1) * S, z0 + (j + 1) * S));
  for (let i = 0; i <= nu; i++) joint.push(...quad(u0 + i * S - g, z0, u0 + i * S + g, z1)); for (let j = 0; j <= nz; j++) joint.push(...quad(u0, z0 + j * S - g, u1, z0 + j * S + g));
  ground(quad(u0, z0 - 0.22, u1, z1 + 0.2), '#a8a196', 'slab'); ['#c9c2b5', '#c4bdb0', '#cec7bb'].forEach((c, i) => ground(tones[i], c, 'slab')); ground(joint, '#6f695f', 'slab');
}
export function lay(V, fence, ground, dress) { // ground(triangles, colour, kind): one layer over another
  const at = V.at, quad = (u0, z0, u1, z1) => { const [a, b, c, d] = [at(u0, z0), at(u1, z0), at(u1, z1), at(u0, z1)]; return [a, b, c, a, c, d]; }, fan = p => p.slice(2).flatMap((q, i) => [at(...p[0]), at(...p[i + 1]), at(...q)]), rect = (r, e = 0) => quad(r.u0 - e, r.z0 - e, r.u1 + e, r.z1 + e);
  const arc = (u, z, r, a0, a1, w = 0.05, n = 28) => Array.from({ length: n }, (_, i) => { const p = k => a0 + (a1 - a0) * k / n, q = (k, e) => at(u + Math.cos(p(k)) * (r + e), z + Math.sin(p(k)) * (r + e)), [a, b, c, d] = [q(i, -w / 2), q(i, w / 2), q(i + 1, w / 2), q(i + 1, -w / 2)]; return [a, b, c, a, c, d]; }).flat(), sector = (u, z, r, a0, a1, n = 28) => Array.from({ length: n }, (_, i) => [at(u, z), ...[i, i + 1].map(k => { const a = a0 + (a1 - a0) * k / n; return at(u + Math.cos(a) * r, z + Math.sin(a) * r); })]).flat();
  apron(quad, ground); const yard = [...fence, [FACE, 9.83], [FACE, -8.1]]; ground(fan(yard), '#aaa59b', 'slab');
  { const t = [], cut = (k, v) => { const q = yard.flatMap((a, i) => { const b = yard[(i + 1) % yard.length], d = b[k] - a[k]; return (a[k] - v) * (b[k] - v) < 0 ? [a[1 - k] + (b[1 - k] - a[1 - k]) * (v - a[k]) / d] : []; }); return q.length > 1 && [Math.min(...q), Math.max(...q)]; }, g = 0.008; // where a straight joint meets the walls
    for (let u = FACE - TILE; u > -22; u -= TILE) { const q = cut(0, u); if (q) t.push(...quad(u - g, q[0], u + g, q[1])); } for (let z = -9.9 + TILE; z < 9.9; z += TILE) { const q = cut(1, z); if (q) t.push(...quad(q[0], z - g, q[1], z + g)); } ground(t, '#6f6b65', 'slab'); const e = COPING + 0.32, w = 0.05, p = POOL; ground([quad(p.u0 - e, p.z0 - e, p.u1 + e, p.z0 - e + w), quad(p.u0 - e, p.z1 + e - w, p.u1 + e, p.z1 + e), quad(p.u0 - e, p.z0 - e, p.u0 - e + w, p.z1 + e), quad(p.u1 + e - w, p.z0 - e, p.u1 + e, p.z1 + e)].flat(), '#3a3836', 'slab'); } // joints, and the drain round the pool
  const C = COURT, H = 3.3, GREEN = '#587553', BLUE = '#3b5472', K = 1.3, FREE = C.ring + 2.5, BASE = C.u0 + 0.35, r = 5.1, turn = Math.asin(H / r), from = C.ring + Math.cos(turn) * r;
  ground(rect(C), GREEN, 'court'); ground([...quad(BASE, C.mid - H, from, C.mid + H), ...sector(C.ring, C.mid, r, -turn, turn)], BLUE, 'court'); ground(quad(BASE, C.mid - K, FREE, C.mid + K), GREEN, 'court');
  const w = 0.05, line = (a, b, c, d) => quad(Math.min(a, c) - w / 2, Math.min(b, d) - w / 2, Math.max(a, c) + w / 2, Math.max(b, d) + w / 2), END = C.u1 - 0.3, E = 3.55;
  ground([line(BASE, C.mid - E, END, C.mid - E), line(BASE, C.mid + E, END, C.mid + E), line(BASE, C.mid - E, BASE, C.mid + E), line(END, C.mid - E, END, C.mid + E), line(BASE, C.mid - H, from, C.mid - H), line(BASE, C.mid + H, from, C.mid + H), arc(C.ring, C.mid, r, -turn, turn), line(BASE, C.mid - K, FREE, C.mid - K), line(BASE, C.mid + K, FREE, C.mid + K), line(FREE, C.mid - K, FREE, C.mid + K), arc(FREE, C.mid, K, -Math.PI / 2, Math.PI / 2), arc(C.ring, C.mid, 1.15, -Math.PI / 2, Math.PI / 2), line(BASE, C.mid - 1.15, C.ring, C.mid - 1.15), line(BASE, C.mid + 1.15, C.ring, C.mid + 1.15)].flat(), '#eef0ea', 'court');
  ground(rect(POOL, COPING), '#cfc8bb', 'slab'); { const t = [], p = POOL; for (let u = p.u0; u <= p.u1 + 0.01; u += (p.u1 - p.u0) / 7) for (const [a, b] of [[p.z0 - COPING, p.z0], [p.z1, p.z1 + COPING]]) t.push(...quad(u - 0.006, a, u + 0.006, b)); for (let z = p.z0; z <= p.z1 + 0.01; z += (p.z1 - p.z0) / 10) for (const [a, b] of [[p.u0 - COPING, p.u0], [p.u1, p.u1 + COPING]]) t.push(...quad(a, z - 0.006, b, z + 0.006)); ground(t, '#8d877c', 'slab'); }
  return dress(ground(rect(POOL), '#3fb0b6', 'water'));
}
// Looking down into the pool: for every point of the surface, where the bent line of sight meets the tiles on the sides, the steps or the bottom
export function clear(V, mesh) {
  const mat = mesh.material, base = mat.onBeforeCompile, [rx, rz] = right(V.h), [fx, fz] = forward(V.h), p = POOL, n = v => v.toFixed(4);
  mat.onBeforeCompile = s => { base(s); s.uniforms.uDark = night; const at = '#include <roughnessmap_fragment>'; if (!s.fragmentShader.includes(at)) throw Error('no place for the pool'); s.fragmentShader = s.fragmentShader.replace('void main() {', `
    uniform float uDark; vec2 poolAt(vec2 w) { w -= vec2(${n(V.x)}, ${n(V.z)}); return vec2(dot(w, vec2(${n(rx)}, ${n(rz)})), -dot(w, vec2(${n(fx)}, ${n(fz)}))); }
    float poolNet(vec2 q, float t) { float v = 1.0; for (int i = 0; i < 2; i++) { vec2 g = q * (1.9 + float(i) * 1.1) + vec2(t * 0.13, -t * 0.1) * (i == 0 ? 1.0 : -1.3); g += 0.45 * vec2(nValue(g * 1.3 + t * 0.2), nValue(g * 1.3 + 9.0 - t * 0.17)); vec2 c = floor(g), f = fract(g); float a = 9.0, b = 9.0; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 o = vec2(x, y), h = vec2(nHash(c + o), nHash(c + o + 31.7)); float d = length(o + 0.5 + 0.4 * sin(t * 0.5 + 6.28 * h) - f); if (d < a) { b = a; a = d; } else b = min(b, d); } v *= smoothstep(0.0, 0.22, b - a); } return pow(1.0 - v, 3.0); }
    void main() {`).replace(at, `
    { vec2 q = poolAt(vNoise), ripple = vec2(nValue(vNoise * 2.3 + uTime * 0.5), nValue(vNoise * 2.3 + 17.0 - uTime * 0.45)) - 0.5; vec3 eye = normalize(vec3(vNoise.x, 0.0, vNoise.y) - cameraPosition); vec2 e2 = vec2(dot(eye.xz, vec2(${n(rx)}, ${n(rz)})), -dot(eye.xz, vec2(${n(fx)}, ${n(fz)})));
      vec3 d = vec3(e2.x, 0.0, e2.y) / 1.33 + vec3(ripple.x, 0.0, ripple.y) * 0.07; d.y = -sqrt(max(0.05, 1.0 - dot(d.xz, d.xz))); float DEEP = ${n(p.deep + 0.25)}; vec3 o = vec3(q.x, 0.0, q.y);
      float tx = abs(d.x > 0.0 ? ${n(p.u1)} - q.x : ${n(p.u0)} - q.x) / max(abs(d.x), 1e-4), tz = abs(d.z > 0.0 ? ${n(p.z1)} - q.y : ${n(p.z0)} - q.y) / max(abs(d.z), 1e-4), ty = DEEP / -d.y, t = min(ty, min(tx, tz)); int face = t == ty ? 0 : t == tx ? 1 : 2; float lip = 0.0, stair = 0.0;
      for (int i = 0; i < 3; i++) { float m = i == 0 ? ${n(p.steps[0])} : i == 1 ? ${n(p.steps[1])} : ${n(p.steps[2])}, h = ${n(p.deep / 4)} * float(i + 1), a = h / -d.y; vec3 hit = o + d * a; float k = max(${n(p.u1)} - hit.x, hit.z - ${n(p.z0)}); if (a < t && k < m) { t = a; face = 0; stair = 1.0; lip = smoothstep(m - 0.09, m - 0.07, k); break; }
        float bx = (${n(p.u1)} - m - q.x) / (abs(d.x) < 1e-4 ? 1e-4 : d.x); vec3 hx = o + d * bx; if (d.x > 0.0 && bx > 0.0 && bx < t && -hx.y > h && hx.z - ${n(p.z0)} < m) { t = bx; face = 1; break; } float bz = (${n(p.z0)} + m - q.y) / (abs(d.z) < 1e-4 ? 1e-4 : d.z); vec3 hz = o + d * bz; if (d.z < 0.0 && bz > 0.0 && bz < t && -hz.y > h && ${n(p.u1)} - hz.x < m) { t = bz; face = 2; break; } }
      vec3 P = o + d * t; vec2 g = (face == 0 ? P.xz : face == 1 ? P.zy : P.xy); float px = max(length(dFdx(vNoise)), length(dFdy(vNoise))) * 1.6, grid = 1.0 - smoothstep(0.03, 0.05 + px * 8.0, min(min(fract(g.x * 8.0), fract(-g.y * 8.0)), 0.5)); grid *= 1.0 - smoothstep(0.02, 0.07, px);
      vec3 tile = mix(vec3(0.46, 0.68, 0.79), vec3(0.55, 0.76, 0.85), nHash(floor(g * 8.0)) * 0.7) * (1.0 - 0.16 * grid); if (face != 0) { tile *= 0.72; if (-P.y < 0.17) tile = mix(vec3(0.10, 0.27, 0.42), vec3(0.2, 0.45, 0.58), nHash(floor(g * 16.0))); } tile = mix(tile, vec3(0.86, 0.95, 0.93), stair * 0.5 + lip * 0.35);
      float net = poolNet(face == 0 ? P.xz : face == 1 ? vec2(P.z, P.y) : vec2(P.x, P.y), uTime) * (1.0 - smoothstep(0.03, 0.14, px)); vec3 c = tile * (0.7 + 0.38 * net + 0.1 * smoothstep(0.03, 0.14, px)); float far = t * 1.0 - P.y * 0.6; c *= exp(-vec3(0.42, 0.13, 0.1) * far); diffuseColor.rgb = pow(c, vec3(1.35)) * 0.72; totalEmissiveRadiance += diffuseColor.rgb * uDark * vec3(0.3, 0.42, 0.45); }
    ${at}`); }; mat.customProgramCacheKey = () => 'ground-pool'; mat.needsUpdate = true; mesh.name = 'pool'; return mesh;
}
// Where wild grass does not grow, and where it is mown. For scatter.js
export const cover = (V, fence) => { const a = p => p.map(q => V.at(...q)); return ['#000', [{ area: a([...fence, [FACE, 9.83], [FACE, -8.1]]) }, { line: a(fence), width: 0.7 }, ...[APRON].map(([u0, u1, z0, z1]) => ({ area: a([[u0 - 0.15, z0], [u1 + 0.15, z0], [u1 + 0.15, z1], [u0 - 0.15, z1]]) }))]]; }; // nothing grows between the tiles
