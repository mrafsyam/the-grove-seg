// Homes you can go into. Every home in The Grove starts as a plain copy; the moment its gate is opened it is swapped
// for a hollow one with a gate, doors, rooms, a staircase and light switches that work.
import * as THREE from 'three';
import { Model, nearLamp } from './build.js';
import { forward, right } from './geo.js';
import * as M from './models.js';
import { WICKET, BATH1, BATH2, BATH3, BED2, BED3, BED4, EAVES, F, GATE, HALL, KITCHEN, LIVING, LOT, LOW, MASTER, PORCH, R, RISE, ROOMS, SIDE, UP, YARD, beside, inside, lawnOf, planOf, slopeAt, treads } from './plans.js';
import { PIECES, deepOf, fittings, realSize } from './fittings.js';
import { bump } from './ride.js';
import { skyShade } from './sky.js';
import { NARROW, covered, windowsOf } from './windows.js';

export { ROOMS }; export const PLAN = { side: SIDE, floor: LOW, up: UP, front: F, rear: R, lot: LOT, gate: GATE };
const WALL = '#f3eee3', CEIL = '#faf8f3', OAK = '#b98d5f', DARK = '#5b4030', SKIRT = '#ffffff', TILE = '#cfd9db', BATHS = [BATH1, BATH2, BATH3], N = ROOMS.length, OUTDOORS = [PORCH, YARD];
const PAINT = { [LIVING]: WALL, [HALL]: WALL, [MASTER]: '#dfe6e4', [BED2]: '#e9e0cc', [BED3]: '#e6dfea', [BED4]: '#dfe7dc', [KITCHEN]: '#f4f1ea', [BATH1]: '#f3f4f2', [BATH2]: '#f3f4f2', [BATH3]: '#f3f4f2' }, FLOOR = { [LIVING]: '#d8d0c1', [KITCHEN]: '#c9c4b9', [BATH1]: '#9ea7a9', [BATH2]: '#9ea7a9', [BATH3]: '#9ea7a9' };
const OWN = { bed1: MASTER, bed2: BED2, bed3: BED3, bed4: BED4, bath1: BATH1, bath2: BATH2, bath3: BATH3 };
const without = (rects, holes) => holes.reduce((all, [a, b, c, d]) => all.flatMap(([x0, x1, z0, z1]) => { const l = Math.max(a, x0), r = Math.min(b, x1), n = Math.max(c, z0), m = Math.min(d, z1); return l >= r || n >= m ? [[x0, x1, z0, z1]] : [[x0, l, z0, z1], [r, x1, z0, z1], [l, r, z0, n], [l, r, m, z1]].filter(q => q[1] - q[0] > 0.01 && q[3] - q[2] > 0.01); }), rects);

// A flat wall with openings. axis 'z': runs along x at z = at; axis 'x': runs along z at x = at.
export function pierced(put, a0, a1, y0, y1, holes) {
  const cut = holes.map(h => [Math.max(a0, h[0]), Math.min(a1, h[1]), Math.max(y0, h[2]), Math.min(y1, h[3])]).filter(h => h[1] > h[0] && h[3] > h[2]), xs = [...new Set([a0, a1, ...cut.flatMap(h => [h[0], h[1]])])].sort((a, b) => a - b);
  if (cut.length) { const lo = Math.min(...cut.map(h => h[2])), hi = Math.max(...cut.map(h => h[3])); if (lo > y0) put(a0, a1, y0, lo); if (hi < y1) put(a0, a1, hi, y1); y0 = lo; y1 = hi; } // whole strips above and below, so few joints show
  for (let i = 1; i < xs.length; i++) { const l = xs[i - 1], r = xs[i], here = cut.filter(h => h[0] < r - 1e-6 && h[1] > l + 1e-6).sort((a, b) => a[2] - b[2]); let y = y0; for (const h of here) { if (h[2] > y) put(l, r, y, h[2]); y = Math.max(y, h[3]); } if (y < y1) put(l, r, y, y1); }
}

export class Home { // builds one hollow home; the outside comes from the same code as the plain copies
  constructor(v, wide, car = false, seed = v, way, away = false, look = null) { // away: its car has been driven off
    this.away = away; this.changed = look; this.plan = planOf(v); this.exit = !!(v & 64); this.long = !!(v & 16); this.lawn = lawnOf(v); this.bare = !!(v & 256); this.f = v & 1 ? -1 : 1; this.k = wide / 7; this.fit = fittings(this.plan, seed, this.k, way); this.pieces = this.fit.pieces; this.top = this.long ? 5.95 : 6.12; this.holes = { low: [], high: [], rear: [], rearUp: [], side: [] }; this.panels = []; this.glass = new Model(); this.rooms = ROOMS.map(() => new Model()); this.leaves = []; this.rects = []; this.acts = []; this.car = car; this.look = windowsOf(seed);
    this.shell = this.long ? M.longRoof(this.f, this.plan, this, this.lawn) : M.grove(v >> 1 & 1, this.f, this, this.lawn, this.bare, look, this.plan); this.inside();
  }
  // ---- called by the outside models ----
  win(m, x, y, z, w, h, side, color, rows, cols) {
    const f = this.f, b = (X, Y, W, H, d = 0.1) => m.box(X * f, Y, z, W, H, d, color), t = 0.07; b(x, y, w, t); b(x, y + h - t, w, t); for (const s of [-1, 1]) b(x + s * (w - t) / 2, y, t, h); for (let i = 1; i < rows; i++) b(x, y + i * h / rows, w, 0.045); for (let i = 1; i < cols; i++) b(x - w / 2 + i * w / cols, y, 0.06, h);
    this.glass.box(x * f, y, z, w, h, 0.012, '#ffffff'); this.curtain(m.panes++, x, y, z, w, h, side); this.holes[z > 0 ? y > 3 ? 'rearUp' : 'rear' : y > 3 ? 'high' : 'low'].push([x - w / 2 + 0.03, x + w / 2 - 0.03, y + 0.03, y + h - 0.03]);
  }
  curtain(pane, x, y, z, w, h, side) { // hangs just inside the glass, the same as on the plain copy of this home
    if (w <= NARROW || this.bare) return; const { cloth, blinds, seed } = this.look, cover = covered(seed, pane), at = z - side * 0.17, room = this.rooms[this.room(x, z - side * 0.4, y)], f = this.f, q = (X, Y, W, H, d, c, o) => room.box(X * f, Y, at + d, W, H, 0.02, c, o), dark = '#' + new THREE.Color(cloth).multiplyScalar(0.8).getHexString(), GLOW = { glow: 0.3 };
    if (blinds) { q(x, y + h - 0.02, w, 0.07, 0, '#e8e6e0'); q(x, y + h * (1 - cover), w - 0.03, h * cover, 0, cloth, GLOW); q(x, y + h * (1 - cover) - 0.02, w - 0.03, 0.025, 0, '#e8e6e0'); return; }
    q(x, y + h + 0.03, w + 0.16, 0.025, 0, '#6b6259'); const half = cover * w / 2, n = Math.max(3, Math.round(half / 0.075));
    for (const s of [-1, 1]) for (let i = 0; i < n; i++) q(x + s * (w / 2 - (i + 0.5) * half / n), y - 0.05, half / n + 0.004, h + 0.09, i % 2 ? 0.018 : -0.012, i % 2 ? cloth : dark, GLOW);
  }
  panel(x, y, z, w, h, d, color) { this.panels.push([x, y, z, w, h, d, color]); }
  door(x, y, z, w, h, color) { this.front = { x, w, h, y }; this.holes.low.push([x - w / 2, x + w / 2, 0, y + h]); this.leaf('door', [x + w / 2, z + 0.02], [-w, 0], [0, 1], (b) => { b(w / 2, y, 0, w, h, 0.06, color); for (const s of [-1, 1]) { b(w - 0.09, y + 0.98, s * 0.045, 0.05, 0.2, 0.03, '#c9ccce'); b(w - 0.15, y + 1.06, s * 0.075, 0.16, 0.03, 0.03, '#c9ccce'); } for (let i = 0; i < 3; i++) b(w / 2, y + 0.35 + i * 0.65, -0.035, w * 0.7, 0.02, 0.02, '#3b3f45'); }); }
  back(x, w) { // the kitchen door, and the gate from the yard to the lane
    this.holes.rear.push([x - w / 2, x + w / 2, 0, 2.2]); this.leaf('back', [x + w / 2, R - 0.03], [-w, 0], [0, 1], b => { b(w / 2, 0.1, 0, w, 2.08, 0.05, '#e4e8e8'); for (const s of [-1, 1]) { b(w / 2, 1.15, s * 0.03, w * 0.7, 0.8, 0.012, '#aebcc0'); b(w / 2, 0.3, s * 0.03, w * 0.7, 0.65, 0.012, '#d3d9d9'); b(w - 0.09, 1.0, s * 0.055, 0.12, 0.03, 0.03, '#8d9296'); } });
    const u = this.plan.yard, o = M.YARD_END.wide; this.wayOut = [u - o / 2, u + o / 2]; if (this.exit) this.leaf('yard', [u - o / 2, LOT - 0.07], [o, 0], [0, -1], b => M.backGate((a, y, w, h, d, c) => b(a, y, 0, w, h, d, c)));
  }
  wicket() { this.leaf('wicket', [WICKET.x + 0.02, WICKET.z], [WICKET.w, 0], [0, 1], b => M.wicket((x, y, w, h, d, c) => b(x, y, 0, w, h, d, c))); }
  side(z, w) { // the back door of a long kitchen, in the end wall
    const s = this.lawn; this.holes.side.push([z - w / 2, z + w / 2, 0, 2.2]); this.leaf('back', [s * 3.46, z + w / 2], [0, -w], [-s, 0], b => { b(w / 2, 0.1, 0, w - 0.02, 2.08, 0.05, '#8a5a38'); for (const e of [-1, 1]) { b(w / 2, 1.15, e * 0.03, w * 0.62, 0.8, 0.012, '#aebcc0'); b(w / 2, 0.3, e * 0.03, w * 0.66, 0.65, 0.012, '#75492c'); b(w - 0.09, 1.0, e * 0.055, 0.12, 0.03, 0.03, '#8d9296'); } });
  }
  gate(x0, x1, color, low, high, bars, sheet) {
    this.gateAt = [x0, x1]; const w = (x1 - x0) / 2, out = this.car ? -1 : 1; // swings out where a car is parked behind it
    for (const s of [0, 1]) this.leaf('gate', [s ? x1 : x0, PLAN.gate], [s ? -w : w, 0], [0, out], b => { for (let i = 0; i <= bars; i++) b(0.03 + i * (w - 0.06) / bars, low, 0, 0.045, high - low, 0.04, color); for (const y of [low, low + 0.42, high]) b(w / 2, y, 0, w - 0.01, 0.075, 0.06, color); if (sheet) b(w / 2, low + 0.03, 0, w - 0.02, high - low, 0.025, sheet); b(w - 0.1, low + 0.75, 0, 0.12, 0.16, 0.08, color); });
  }
  finish(m) { // walls, now that the openings are known
    const f = this.f, wall = (z, d, y0, y1, holes, c = '#ffffff') => pierced((l, r, a, b) => m.box((l + r) / 2 * f, a, z, r - l + 0.004, b - a + 0.004, d, c), -3.5, 3.5, y0, y1, holes), O = this.plan.over, H = this.long ? 6.2 : 6.5;
    wall(F + 0.05, 0.1, 0, 3.09, this.holes.low); wall(O + 0.05, 0.1, 3.02, H, this.holes.high); if (this.plan.long) { wall(LOT - 0.05, 0.1, 0, 3.1, this.holes.rear); for (const s of [-1, 1]) pierced((l, r, a, b) => m.box(s * 3.47, a, (l + r) / 2, 0.06, b - a + 0.004, r - l + 0.004, '#ffffff'), R, LOT, 0, 3.1, s * f === this.lawn ? this.holes.side : []); m.box(0, 3.0, R - 0.05, 7, 0.2, 0.1, '#ffffff'); } else wall(R - 0.05, 0.1, 0, 3.2, this.holes.rear); wall(R - 0.05, 0.1, 3.2, H, this.holes.rearUp);
    for (const s of [-1, 1]) { m.box(s * 3.47, 0, (F + R) / 2, 0.06, 3.2, R - F, '#ffffff'); m.box(s * 3.47, 3.02, (O + R) / 2, 0.06, H - 3.02, R - O, '#ffffff'); } m.box(0, 3.02, (F + O) / 2, 7, 0.08, F - O, '#ffffff'); m.box(0, H - 0.06, (O + R) / 2, 7, 0.06, R - O, '#ffffff');
    for (const [x, y, z, w, h, d, c] of this.panels) pierced((l, r, a, b) => m.box((l + r) / 2 * f, a, z, r - l, b - a, d, c), x - w / 2, x + w / 2, y, y + h, this.holes.high);
  }
  leaf(kind, hinge, shut, open, draw, room = -1) { // draw(b) in its own frame: x along the leaf from the hinge, z across it
    const m = new Model(), { f, k } = this, a = ([x, z]) => Math.atan2(-z, x * f), L = Math.hypot(...shut), turn = a(shut), alongX = Math.abs(shut[0]) > 0; draw((x, y, z, w, h, d, c, o) => m.box(alongX ? x * k : x, y, z, alongX ? w * k : w, h, d, c, o)); let by = a(open) - turn; by = Math.atan2(Math.sin(by), Math.cos(by)); this.leaves.push({ kind, model: m, x: hinge[0] * f * k, z: hinge[1], from: turn, by, room, L });
  }
  // ---- rooms ----
  block(x0, x1, z0, z1, y0, y1, o = {}) { const { f, k } = this, a = x0 * f * k, b = x1 * f * k, r = { x0: Math.min(a, b), x1: Math.max(a, b), z0, z1, y0, y1, ...o }; this.rects.push(r); return r; }
  act(kind, x, y, z, o = {}) { this.acts.push({ kind, x: x * this.f * this.k, y, z, ...o }); }
  inside() {
    const { f, k, top, holes, rooms: M3, plan: P } = this, O = P.over, D = this.front, b = (r, x, y, z, w, h, d, c, o) => M3[r].box(x * f, y, z, w, h, d, c, o), T = 0.05, up = r => [HALL, MASTER, BED2, BED3, BATH1, BATH2].includes(r);
    const put = (r, axis, at, thick, l, q, y0, y1, c) => axis === 'x' ? b(r, (l + q) / 2, y0, at, q - l + 0.004, y1 - y0 + 0.004, thick, c) : b(r, at, y0, (l + q) / 2, thick, y1 - y0 + 0.004, q - l + 0.004, c);
    // one side of a wall, in the colours of its room: tiles up to 1.5 m in the bathrooms and the kitchen
    const face = (r, axis, at, thick, a0, a1, y0, y1, hs) => { const base = up(r) ? UP : LOW, tiled = BATHS.includes(r) || r === KITCHEN; pierced((l, q, u, v) => put(r, axis, at, thick, l, q, u, v, tiled && v <= base + 1.501 ? TILE : PAINT[r]), a0, a1, y0, tiled ? Math.min(y1, base + 1.5) : y1, hs); if (tiled && y1 > base + 1.5) pierced((l, q, u, v) => put(r, axis, at, thick, l, q, u, v, PAINT[r]), a0, a1, base + 1.5, y1, hs); };
    const blocks = (axis, at, half, a0, a1, y0, y1, open, o) => pierced((l, q) => axis === 'x' ? this.block(l, q, at - half, at + half, y0, y1, o) : this.block(at - half / k, at + half / k, l, q, y0, y1, o), a0, a1, 0, 1, open.map(h => [h[0], h[1], 0, 1]));
    // floors, ceilings and the inside of the outer walls
    for (const [room, rects] of Object.entries(P.rooms)) {
      const r = +room, u = up(r), y0 = u ? UP : LOW, y1 = u ? top : 2.94, c = FLOOR[r] ?? '#c39a6c'; for (const [x0, x1, z0, z1] of u ? rects : without(rects, P.stairs.filter(q => q[4]?.[1] === 'z').map(q => q.slice(0, 4)))) { const h = r === HALL ? 0.21 : u ? 0.1 : 0.05; b(r, (x0 + x1) / 2, y0 - h, (z0 + z1) / 2, x1 - x0, h, z1 - z0, c); const step = u && r !== HALL && !BATHS.includes(r) ? 0.18 : BATHS.includes(r) ? 0.3 : 0.6, line = u && step === 0.18 ? '#a37d52' : '#a7a294'; for (let z = z0 + step; z < z1 - 0.05; z += step) b(r, (x0 + x1) / 2, y0, z, x1 - x0, 0.0015, 0.008, line); if (step > 0.2) for (let x = x0 + step / k; x < x1 - 0.05; x += step / k) b(r, x, y0, (z0 + z1) / 2, 0.009, 0.0015, z1 - z0, line); }
      for (const [x0, x1, z0, z1] of u ? rects : without(rects, P.well)) b(r, (x0 + x1) / 2, y1, (z0 + z1) / 2, x1 - x0, 0.05, z1 - z0, CEIL);
    }
    for (const [x0, x1, z0, z1] of P.well) b(HALL, (x0 + x1) / 2, top, (z0 + z1) / 2, x1 - x0, 0.05, z1 - z0, CEIL);
    for (const [r, u, rects] of [...Object.entries(P.rooms).map(([r, q]) => [+r, up(+r), q]), [HALL, 2, P.well]]) for (const [x0, x1, z0, z1] of rects) {
      const y0 = u === 2 ? 2.94 : u ? UP : LOW, y1 = u ? top : 2.99, front = u ? O : F; for (const s of [-1, 1]) if (Math.abs((s > 0 ? x1 : x0) - s * SIDE) < 0.02) face(r, 'z', s * (SIDE + 0.02), 0.04, z0, z1, y0, y1, P.long && !u && z1 === LOT && s === this.lawn ? holes.side : []);
      if (Math.abs(z0 - front) < 0.02) face(r, 'x', front + 0.12, 0.04, x0, x1, y0, y1, u ? holes.high : holes.low); if (P.long && !u) { if (z1 === LOT) face(r, 'x', LOT - 0.12, 0.04, x0, x1, y0, y1, holes.rear); } else if (Math.abs(z1 - R) < 0.02) face(r, 'x', R - 0.12, 0.04, x0, x1, y0, y1, u ? holes.rearUp : holes.rear);
    }
    // walls between the rooms, with their doors
    const leaf = (y, w) => q => { q(w / 2, y + 0.01, 0, w - 0.02, 2.07, 0.045, '#f2efe8'); for (const [v, h] of [[0.2, 0.7], [1.1, 0.75]]) for (const s of [-1, 1]) q(w / 2, y + v, s * 0.024, w * 0.62, h, 0.012, '#dcd6ca'); for (const s of [-1, 1]) q(w - 0.1, y + 0.98, s * 0.05, 0.13, 0.03, 0.03, '#a9adb0'); };
    for (const [base, ceil, list] of [[LOW, 2.94, P.down], [UP, top, P.up]]) for (const [axis, at, a0, a1, n, p, doors = [], o = {}] of list) {
      const t = axis === 'z' ? T / k : T, y0 = o.well ? 2.9 : base, y1 = o.high ? UP + o.high : ceil, hs = doors.map(d => [d[0], d[1], base, base + 2.1]); face(n, axis, at - t / 2, t, a0, a1, y0, y1, hs); face(p, axis, at + t / 2, t, a0, a1, y0, y1, hs);
      if (o.high) put(HALL, axis, at, axis === 'z' ? 0.14 / k : 0.14, a0, a1, y1, y1 + 0.04, DARK); blocks(axis, at, 0.06, a0, a1, o.well ? 2.9 : base === UP ? UP : 0, o.high ? y1 : base === UP ? 7 : 2.9, doors, o.high ? { thin: true } : {});
      for (const [d0, d1, name, hinge, side] of doors) { // casing, leaf, latch and switch
        const w = d1 - d0, mid = (d0 + d1) / 2, room = OWN[name] ?? (n === LIVING ? n : p), rim = axis === 'z' ? 0.13 / k : 0.13, h = hinge ? d1 : d0, sg = hinge ? -1 : 1; for (const e of [d0, d1]) put(p, axis, at, rim, e - 0.03, e + 0.03, base, base + 2.13, SKIRT); put(p, axis, at, rim, d0 - 0.03, d1 + 0.03, base + 2.1, base + 2.16, SKIRT);
        if (axis === 'x') this.leaf(name, [h, at], [sg * w, 0], [0, side], leaf(base, w), room); else this.leaf(name, [at, h], [0, sg * w], [side, 0], leaf(base, w), room);
        if (axis === 'x') { this.block(d0, d1, at - 0.04, at + 0.04, base === UP ? UP : 0, base + 2.6, { shut: name }); this.act(name, mid, base === UP ? UP : 0, at); } else { this.block(at - 0.04, at + 0.04, d0, d1, base === UP ? UP : 0, base + 2.6, { shut: name }); this.act(name, at, base === UP ? UP : 0, mid); }
        if (OWN[name] !== undefined) { const s = n === room ? -1 : 1, e = hinge ? (d0 - 0.16 > a0 + 0.05 ? d0 - 0.16 : d1 + 0.16) : d1 + 0.16 < a1 - 0.05 ? d1 + 0.16 : d0 - 0.16, q = at + s * t; axis === 'x' ? this.switch(b, room, room, e, base + 1.05, q, 0, s) : this.switch(b, room, room, q, base + 1.05, e, s, 0); }
      }
    }
    for (const [axis, at, a, r, s, room = r] of P.beside) { const y = (up(r) ? UP : LOW) + 1.05; axis === 'x' ? this.switch(b, r, room, a, y, at, 0, s) : this.switch(b, r, room, at, y, a, s, 0); } this.switch(b, PORCH, PORCH, D.x - D.w / 2 - 0.14, 1.15, F, 0, -1); P.long ? this.switch(b, KITCHEN, YARD, this.lawn * SIDE, 1.15, P.side - P.back[1] / 2 - 0.14, -this.lawn, 0) : this.switch(b, KITCHEN, YARD, P.back[0] + P.back[1] / 2 + 0.13, 1.15, R - 0.14, 0, -1);
    this.climb(b, blocks); this.lights(b); this.furnish(b);
    // ---- what you bump into ----
    const g = [0, 2.9], u = [UP, 7]; for (const s of [-1, 1]) this.block(s * SIDE, s * 3.5, ...(s === this.lawn ? [F, R] : [GATE - 0.2, LOT]), 0, 7); blocks('x', F + 0.08, 0.08, -3.5, 3.5, ...g, [[D.x - D.w / 2, D.x + D.w / 2]]); this.block(-3.5, 3.5, O, O + 0.16, ...u); const [bx, bw] = P.back; if (P.long) { const a = this.lawn * SIDE, c = this.lawn * 3.5, d0 = P.side - bw / 2, d1 = P.side + bw / 2; this.block(a, c, R, d0, 0, 3.15); this.block(a, c, d1, LOT, 0, 3.15); this.block(a, c, d0, d1, 0, 2.2, { shut: 'back' }); this.block(a, c, d0, d1, 0, 2.2, { ridden: true, thin: true }); this.block(-3.5, 3.5, LOT - 0.14, LOT, 0, 3.15); this.act('back', this.lawn * 3.45, 0, P.side); } else blocks('x', R - 0.08, 0.08, -3.5, 3.5, ...g, [[bx - bw / 2, bx + bw / 2]]); this.block(-3.5, 3.5, R - 0.16, R, ...u); if (!P.long) blocks('x', LOT - 0.07, 0.07, -3.5, 3.5, 0, M.YARD_END.high, this.exit ? [this.wayOut] : []);
    this.block(...(P.long ? [EAVES.box[0], 3.5] : this.lawn < 0 ? [-3.5, -1.45] : [1.45, 3.5]), -8.43, -7.47, 0, 2.1); if (P.long) { this.block(-3.49, -3.13, EAVES.post - 0.18, EAVES.post + 0.18, 0, 3); this.block(WICKET.x, -3.49, WICKET.z - 0.05, WICKET.z + 0.05, 0, 1.6, { shut: 'wicket', thin: true }); this.act('wicket', WICKET.x + WICKET.w / 2, 0, WICKET.z); } else { if (this.lawn < 0) this.block(-3.5, -3.1, -6.25, -5.85, 0, 3); this.block(3.1, 3.5, -6.7, -5.88, 0, 3); } if (this.changed?.post) this.block(-3.5, -2.62, -8.3, -7.7, 0, 2.05);
    this.block(...this.gateAt, GATE - 0.05, GATE + 0.05, 0, 1.6, { shut: 'gate', thin: true }); this.block(D.x - D.w / 2, D.x + D.w / 2, F, F + 0.1, ...g, { shut: 'door' }); this.block(D.x - D.w / 2, D.x + D.w / 2, F, F + 0.1, ...g, { ridden: true, thin: true }); if (!P.long) { this.block(bx - bw / 2, bx + bw / 2, R - 0.1, R, ...g, { shut: 'back' }); this.block(bx - bw / 2, bx + bw / 2, R - 0.1, R, ...g, { ridden: true, thin: true }); } if (this.exit) this.block(...this.wayOut, LOT - 0.11, LOT - 0.03, 0, M.YARD_END.high, { shut: 'yard', thin: true });
    if (this.car && !this.away) { const { u, v, w, d } = this.car, c = -u * f; this.rects.push({ x0: c - w / 2, x1: c + w / 2, z0: -v - d / 2, z1: -v + d / 2, y0: 0, y1: 1.4, thin: true, car: true }); }
    this.act('gate', (this.gateAt[0] + this.gateAt[1]) / 2, 0, GATE, { wide: (this.gateAt[1] - this.gateAt[0]) / 2 * k }); this.act('door', D.x, 0, F); if (!P.long) this.act('back', bx, 0, R - 0.05); if (this.exit) this.act('yard', P.yard, 0, LOT - 0.07);
  }
  switch(b, r, room, x, y, z, nx, nz) { // at a height a child can reach
    const p = (o, w, h, d, c, g) => b(r, x + nx * o / this.k, y - h / 2, z + nz * o, nx ? d / this.k : w / this.k, h, nx ? w : d, c, g); p(0.006, 0.12, 0.12, 0.012, '#ffffff'); p(0.015, 0.05, 0.075, 0.012, '#e8e8e4'); p(0.022, 0.012, 0.012, 0.004, '#e0532f', { glow: 2 }); this.act('switch', x, y - 1.05, z, { room });
  }
  climb(b, blocks) { // solid steps with a timber tread, a landing, and a rail where the side is open
    const { plan: P } = this, main = P.stairs.find(q => q[4]?.[1] === 'z'), wall = P.down.find(q => q[0] === 'z' && Math.abs(q[1] - main[0]) < 0.1), rail = (x, y, z, s = 0.025) => b(y > 1.7 ? HALL : LIVING, x, y, z, s, 0.86, s, '#2b2e33');
    for (const t of treads(P)) { const r = t.y > 1.7 ? HALL : LIVING, w = t.x1 - t.x0, d = t.z1 - t.z0, x = (t.x0 + t.x1) / 2, z = (t.z0 + t.z1) / 2, low = t.landing ? t.y < 1.2 ? LOW : t.y - 0.16 : t.z0 >= main[3] - 0.01 && t.y > 2 ? 2.42 : LOW; b(r, x, low, z, w, t.y - low - 0.04, d, '#eee8dc'); b(r, x, t.y - 0.04, z, w + 0.02, 0.04, d + 0.02, DARK); if (!t.landing && t.y < 2 && (t.x0 >= main[0] ? t.z1 <= wall[2] + 0.01 : true)) t.x0 >= main[0] ? rail(t.x0 + 0.03, t.y, z) : rail(x, t.y, t.z0 + 0.03); }
    if (wall[2] > main[2]) { const n = Math.min(1, (wall[2] - main[2]) / (main[3] - main[2])), rise = n * (main[5] * RISE), L = Math.hypot(wall[2] - main[2], rise), m = this.rooms[LIVING]; m.add(new THREE.BoxGeometry(0.07, 0.06, L), DARK, { x: (main[0] + 0.03) * this.f, y: LOW + rise / 2 + 0.99, z: (main[2] + wall[2]) / 2, rx: -Math.atan2(rise, wall[2] - main[2]) }); b(LIVING, main[0] + 0.03, LOW, main[2] + 0.03, 0.09, 1.12, 0.09, DARK); blocks('z', main[0], 0.05, main[2] + 0.25, wall[2], 0, 2.9, [], { thin: true }); }
    else { const [x0, x1, z0, , , n] = P.stairs[0], rise = (n - 1) * RISE, w = x1 - x0; b(LIVING, x0 + 0.04, LOW, z0 + 0.03, 0.09, 1.12, 0.09, DARK); this.rooms[LIVING].add(new THREE.BoxGeometry(Math.hypot(w, rise), 0.06, 0.07), DARK, { x: (x0 + x1) / 2 * this.f, y: LOW + rise / 2 + 1.05, z: z0 + 0.03, rz: Math.atan2(rise, w) * this.f }); blocks('x', z0, 0.05, x0 + 0.25, x1, 0, 1.9, [], { thin: true }); }
  }
  lights(b) { // a disc on each ceiling, a small one on the porch and one over the back door
    const { plan: P, f, k, top } = this, disc = (r, x, y, z) => this.rooms[r].cyl(x * f, y - 0.07, z, 0.17, 0.2, 0.07, '#fff6e2', { glow: 1, s: [1 / k, 1, 1] }, 24), high = r => ![LIVING, KITCHEN, BED4, BATH3].includes(r); for (const [r, x, z] of P.lamps) disc(r, x, high(r) ? top : 2.94, z); disc(PORCH, 0.4, 3.05, -4.6); if (P.long) disc(PORCH, 0.4, 3.05, -7.1); const by = P.long ? [this.lawn * 3.56, P.side + 0.75, this.lawn * 3.95, P.side] : [P.back[0], R + 0.06, P.back[0], R + 0.45]; b(YARD, by[0], 2.05, by[1], ...(P.long ? [0.1, 0.16, 0.12] : [0, 0, 0]), '#fff6e2', { glow: 1 }); if (!P.long) b(YARD, by[0], 2.3, by[1], 0.22, 0.1, 0.1, '#fff6e2', { glow: 1 });
    this.lamps = [...P.lamps.map(([r, x, z]) => [r, x, high(r) ? top - 0.35 : 2.6, z]), [PORCH, 0.4, 2.7, -4.6], [YARD, by[2], 2.3, by[3]]].map(([r, x, y, z]) => [r, x * f * k, y, z]);
  }
  furnish(b) { // things stand against a wall and are drawn from the middle of their back: u along it, v into the room, in real metres
    const { k, f } = this, up = r => [HALL, MASTER, BED2, BED3, BATH1, BATH2].includes(r);
    const { tv, kitchen } = this.fit; for (const p of this.pieces) if (p.hard) { const w = PIECES[p.kind].size[0], d = deepOf(p.kind), odd = p.turn % 2, a = (odd ? d : w) / k / 2, c = (odd ? w : d) / 2, slim = p.kind === 'modern-floor-lamp' || p.kind === 'potted-rubber-plant' ? 0.7 : 1; this.block(p.x - a * slim, p.x + a * slim, p.z - c * slim, p.z + c * slim, up(p.room) ? UP : 0, (up(p.room) ? UP : LOW) + (p.kind.includes('shelf') || p.kind.includes('refrig') ? 1.8 : 0.7), { thin: true }); }
    for (let [kind, r, X, Z, turn, ...more] of this.plan.things) {
      if (kind === 'sofa' || kind === 'table' || kind === 'fridge' || kind === 'plant') continue; if (kind === 'tv' && r === LIVING) [X, Z, turn] = tv;
      const L = up(r) ? UP : LOW, odd = turn % 2, q = (u, y, v, w, h, d, c, o) => { const [x, z] = beside(X, Z, turn, u, v, k); b(r, x, L + y, z, (odd ? d : w) / k, h, odd ? w : d, c, o); }, round = (u, y, v, r0, r1, h, c, seg = 20, o = {}) => { const [x, z] = beside(X, Z, turn, u, v, k); this.rooms[r].cyl(x * f, L + y, z, r0, r1, h, c, { s: [1 / k, 1, 1], ...o }, seg); }, ball = (u, y, v, rad, c, s = [1, 1, 1]) => { const [x, z] = beside(X, Z, turn, u, v, k); this.rooms[r].ball(x * f, L + y, z, rad, c, { s: [(odd ? s[2] : s[0]) / k, s[1], odd ? s[0] : s[2]] }, 16); };
      const solid = (u, v, w, d, h) => { const [x, z] = beside(X, Z, turn, u, v, k), a = (odd ? d : w) / k / 2, c = (odd ? w : d) / 2; this.block(x - a, x + a, z - c, z + c, up(r) ? UP : 0, L + h, { thin: true }); };
      ({
        tv: () => { q(0, 0.8, 0.06, 1.24, 0.72, 0.05, '#0b0c0e'); if (r === LIVING) { const t = this.pieces.find(p => p.kind.includes('coffee-table')), [w, d] = t.turn % 2 ? [1.7, 2.1] : [2.1, 1.7]; for (const [e, y, c] of [[0, 0.012, '#7f9299'], [0.18, 0.016, '#d9d3c4']]) b(LIVING, t.x, LOW, t.z, (w - e) / k, y, d - e, c); } },
        shoes: () => { q(0, 0, 0.15, 0.7, 0.8, 0.3, '#e9e4da'); for (const y of [0.27, 0.53]) q(0, y, 0.302, 0.66, 0.012, 0.006, '#b9ae9a'); solid(0, 0.15, 0.7, 0.3, 0.8); },
        dining: () => { q(0, 0.69, 0, 1.3, 0.05, 0.8, OAK); for (const s of [-1, 1]) for (const t of [-1, 1]) { q(s * 0.57, 0, t * 0.33, 0.06, 0.69, 0.06, DARK); const u = s * 0.32, v = t * 0.6; q(u, 0.42, v, 0.4, 0.05, 0.4, '#e9e4da'); q(u, 0.47, v + t * 0.18, 0.4, 0.44, 0.04, '#e9e4da'); for (const a of [-1, 1]) for (const c of [-1, 1]) q(u + a * 0.17, 0, v + c * 0.16, 0.035, 0.42, 0.035, DARK); } round(0, 0.74, 0, 0.07, 0.15, 0.08, '#8fae9b'); ball(0.04, 0.84, 0, 0.05, '#e08a2e'); ball(-0.05, 0.84, 0.03, 0.05, '#b8433a'); solid(0, 0, 1.3, 1.55, 0.8); },
        kitchen: () => { const [w] = more, { parts, doors, top } = kitchen, over = parts.find(p => p.is === 'stove' || p.is === 'hob'); solid(0, 0.31, w, 0.62, 0.9);
          for (const { is, u, w } of parts) { if (is === 'stove' || is === 'cabinet') continue; const deep = is === 'sink' || is === 'plain' ? 0.56 : 0.05; q(u, 0.1, 0.01 + deep / 2, w, is === 'sink' ? 0.6 : 0.76, deep, doors); if (is === 'sink') { q(u, 0.7, 0.565, w, 0.16, 0.012, doors); for (const s of [-1, 1]) q(u + s * (w / 2 - 0.01), 0.7, 0.29, 0.02, 0.16, 0.56, doors); } q(u, 0, 0.27, w, 0.1, 0.48, '#5b5f63'); if (deep > 0.1) { const n = w > 0.6 ? 2 : 1; for (let i = 0; i < n; i++) { const c = u - w / 2 + (i + 0.5) * w / n; if (i) q(c - w / n / 2, 0.12, 0.573, 0.008, 0.72, 0.006, '#7f8583'); q(c, 0.78, 0.58, Math.min(0.16, w / n * 0.5), 0.015, 0.02, '#8d9296'); } }
            if (is === 'sink') { q(u, 0.86, 0.045, w, 0.04, 0.09, top); q(u, 0.86, 0.565, w, 0.04, 0.09, top); for (const s of [-1, 1]) q(u + s * (w / 2 - 0.03), 0.86, 0.3, 0.06, 0.04, 0.46, top); } else q(u, 0.86, 0.3, w, 0.04, 0.62, top); if (is === 'hob') { q(u, 0.9, 0.3, 0.56, 0.012, 0.44, '#121315'); for (const s of [-1, 1]) round(u + s * 0.13, 0.912, 0.36, 0.08, 0.07, 0.012, '#3b3f42'); } }
          for (const [l, h] of [[-w / 2, over.u - over.w / 2], [over.u + over.w / 2, w / 2]]) { const m = h - l; if (m < 0.15) continue; q((l + h) / 2, 1.45, 0.17, m, 0.7, 0.34, doors); const n = Math.max(1, Math.round(m / 0.42)); for (let i = 1; i < n; i++) q(l + i * m / n, 1.47, 0.343, 0.008, 0.66, 0.006, '#7f8583'); for (let i = 0; i < n; i++) q(l + (i + 0.5) * m / n, 1.5, 0.35, 0.1, 0.012, 0.018, '#8d9296'); } },
        worktop: () => { const [w] = more, { doors, top } = kitchen, n = Math.round(w / 0.58); solid(0, 0.31, w, 0.62, 0.9); q(0, 0.1, 0.29, w, 0.76, 0.56, doors); q(0, 0, 0.27, w, 0.1, 0.48, '#5b5f63'); q(0, 0.86, 0.3, w, 0.04, 0.62, top); q(0, 0.9, 0.012, w, 0.16, 0.02, top); for (let i = 0; i < n; i++) { const c = -w / 2 + (i + 0.5) * w / n; if (i) q(c - w / n / 2, 0.12, 0.573, 0.008, 0.72, 0.006, '#7f8583'); q(c, 0.78, 0.58, 0.2, 0.015, 0.02, '#8d9296'); } // the long counter under the window
          q(0.2, 0.9, 0.3, 0.72, 0.012, 0.42, '#b9bec1'); q(0.2, 0.913, 0.3, 0.64, 0.004, 0.34, '#6f777b'); q(0.2, 0.9, 0.09, 0.03, 0.28, 0.03, '#c8ccce'); q(0.2, 1.17, 0.18, 0.025, 0.025, 0.2, '#c8ccce'); round(-1.5, 0.9, 0.2, 0.09, 0.12, 0.2, '#5f7a68'); ball(-1.5, 1.22, 0.2, 0.16, '#4f8a45'); q(-0.95, 0.9, 0.2, 0.34, 0.02, 0.24, OAK); ball(-1.0, 0.95, 0.2, 0.045, '#e08a2e'); ball(-0.9, 0.95, 0.22, 0.045, '#b8433a'); for (const [u, c] of [[1.2, '#e6dfd0'], [1.36, '#c9b48a'], [1.52, '#8fae9b']]) round(u, 0.9, 0.14, 0.055, 0.055, 0.17, c, 14); },
        bar: () => { const [w] = more; solid(0, 0.3, w, 0.6, 1); q(0, 0.98, 0.3, w, 0.05, 0.58, OAK); q(0, 0, 0.06, w - 0.1, 0.98, 0.08, kitchen.doors); for (const s of [-1, 1]) q(s * (w / 2 - 0.06), 0, 0.3, 0.06, 0.98, 0.5, '#33373b'); for (const s of [-1, 0, 1]) { const u = s * 0.52; round(u, 0.68, 0.82, 0.17, 0.17, 0.05, '#8a5a38', 18); round(u, 0, 0.82, 0.16, 0.03, 0.04, '#33373b', 16); round(u, 0.04, 0.82, 0.022, 0.022, 0.64, '#33373b', 8); } round(-0.45, 1.03, 0.3, 0.1, 0.13, 0.07, '#f4f1ea'); ball(-0.45, 1.12, 0.3, 0.06, '#7fa23c'); for (const s of [-1, 1]) { round(s * 0.45, 1.95, 0.35, 0.16, 0.05, 0.14, '#2b2e33', 18, { glow: 0 }); round(s * 0.45, 1.93, 0.35, 0.12, 0.12, 0.02, '#fff6e2', 18, { glow: 1 }); q(s * 0.45, 2.09, 0.35, 0.012, 0.75, 0.012, '#2b2e33'); } }, // a breakfast bar
        double: () => { const [c1, c2] = more; this.bed(q, 1.66, c1, c2); solid(0, 0.98, 1.72, 1.98, 0.6); for (const s of [-1, 1]) { q(s * 1.07, 0, 0.21, 0.38, 0.46, 0.4, OAK); solid(s * 1.07, 0.2, 0.38, 0.4, 0.5); } },
        single: () => { const [c1, c2] = more; this.bed(q, 0.96, c1, c2); solid(0, 0.98, 1, 1.98, 0.6); },
        robe: () => { const [w] = more; q(0, 0, 0.28, w, 2.15, 0.55, '#efe9dd'); const n = w > 1.3 ? 4 : 2; for (let i = 1; i < n; i++) q(-w / 2 + i * w / n, 0.05, 0.557, 0.01, 2.05, 0.006, '#b9ae9a'); for (let i = 1; i < n; i += 2) for (const s of [-1, 1]) q(-w / 2 + i * w / n + s * 0.05, 0.95, 0.565, 0.02, 0.24, 0.02, '#8d9296'); solid(0, 0.28, w, 0.56, 2.2); },
        desk: () => { const [w] = more; q(0, 0.7, 0.27, w, 0.04, 0.52, OAK); for (const s of [-1, 1]) q(s * (w / 2 - 0.02), 0, 0.27, 0.04, 0.7, 0.5, '#e9e4da'); if (r === MASTER) { q(0, 1.0, 0.03, 0.55, 0.75, 0.03, '#d8dfe0'); round(w * 0.3, 0.74, 0.2, 0.03, 0.03, 0.14, '#c98f9e'); } else { q(0, 0.74, 0.18, 0.44, 0.28, 0.03, '#22262a'); q(0, 0.74, 0.34, 0.4, 0.015, 0.14, '#3a3f44'); q(0, 1.45, 0.1, w, 0.03, 0.2, OAK); ['#c8463c', '#2f6db0', '#f2c94c', '#3f7a55', '#e07f3a'].forEach((c, i) => q(-w * 0.35 + i * 0.06, 1.48, 0.1, 0.045, 0.2 + i % 3 * 0.03, 0.14, c)); } solid(0, 0.27, w, 0.54, 0.8); },
        rug: () => { q(0, 0, 0, 1.3, 0.012, 1.7, '#b9a48a'); q(0, 0.004, 0, 1.12, 0.012, 1.52, '#cbb99f'); },
        picture: () => { q(0, 1.2, 0.02, 0.62, 0.5, 0.03, '#2b2e33'); q(0, 1.24, 0.04, 0.54, 0.42, 0.01, '#7fa8a0'); q(0.08, 1.24, 0.046, 0.2, 0.26, 0.006, '#d98d4a'); },
        wc: () => { q(0, 0.4, 0.09, 0.38, 0.38, 0.17, '#fbfbf8'); q(0, 0.78, 0.09, 0.4, 0.035, 0.19, '#f0f0ec'); q(0, 0.815, 0.09, 0.05, 0.012, 0.05, '#aab0b3'); q(0, 0, 0.33, 0.2, 0.32, 0.4, '#f7f7f3'); round(0, 0.16, 0.42, 0.11, 0.185, 0.24, '#fbfbf8', 24); q(0, 0.3, 0.24, 0.34, 0.1, 0.16, '#fbfbf8'); round(0, 0.4, 0.42, 0.19, 0.19, 0.022, '#ffffff', 24); round(0, 0.422, 0.42, 0.125, 0.125, 0.003, '#7f8a8e', 20); q(0, 0.42, 0.2, 0.3, 0.34, 0.03, '#ffffff'); round(0.33, 0.45, 0.1, 0.012, 0.012, 0.3, '#b9bec1', 8); q(-0.3, 0.68, 0.05, 0.12, 0.11, 0.1, '#ffffff'); solid(0, 0.31, 0.4, 0.62, 0.8); },
        basin: () => { q(0, 0.72, 0.2, 0.5, 0.13, 0.38, '#fbfbf8'); q(0, 0.851, 0.21, 0.4, 0.004, 0.26, '#c9d2d4'); q(0, 0, 0.14, 0.16, 0.72, 0.16, '#f4f4f0'); q(0, 0.85, 0.06, 0.03, 0.15, 0.03, '#b9bec1'); q(0, 0.98, 0.12, 0.03, 0.025, 0.13, '#b9bec1'); q(0, 1.2, 0.015, 0.5, 0.66, 0.025, '#9aa3a6'); q(0, 1.23, 0.03, 0.44, 0.6, 0.008, '#dbe7ea'); solid(0, 0.2, 0.48, 0.38, 0.9); },
        shower: () => { q(0, 0, 0.4, 0.78, 0.025, 0.78, '#e8ecec'); q(0, 0.025, 0.4, 0.1, 0.004, 0.1, '#8f979b'); round(0, 0.95, 0.05, 0.012, 0.012, 1.1, '#c3c8cb', 8); q(0, 2.02, 0.17, 0.02, 0.02, 0.26, '#c3c8cb'); round(0, 1.98, 0.3, 0.09, 0.03, 0.04, '#d3d8da'); q(0, 1.0, 0.05, 0.2, 0.05, 0.06, '#c3c8cb'); q(0.22, 1.12, 0.06, 0.26, 0.015, 0.1, '#d7dcdc'); round(0.16, 1.135, 0.06, 0.025, 0.02, 0.17, '#5b9ab0', 10); round(0.27, 1.135, 0.06, 0.025, 0.02, 0.14, '#e0a03a', 10); for (const s of [-1, 1]) this.glass.box(...(([x, z]) => [x * f, L + 0.02, z])(beside(X, Z, turn, s * 0.39, 0.4, k)), (odd ? 0.78 : 0.012) / k, 1.85, odd ? 0.012 : 0.78, '#ffffff'); },
      })[kind]();
    }
    if (this.plan.long) return; const [bx] = this.plan.back, out = bx > 0 ? -1.4 : 0.9; for (const s of [-1, 1]) { b(YARD, out + s * 0.75, 0.08, 9.0, 0.03, 1.3, 0.03, '#b9bec1'); b(YARD, out + s * 0.75, 0.08, 9.0, 0.03, 0.03, 0.5, '#b9bec1'); } for (const z of [8.8, 9.0, 9.2]) b(YARD, out, 1.36, z, 1.6, 0.018, 0.018, '#c9ced0'); // the washing
    [['#e9e4da', -0.55, 0.42, 0.62], ['#5b8fb0', -0.12, 0.34, 0.55], ['#c8463c', 0.3, 0.3, 0.5], ['#7a9a6a', 0.6, 0.22, 0.72]].forEach(([c, x, w, h], i) => b(YARD, out + x, 1.37 - h, 8.8 + (i % 3) * 0.2, w, h, 0.012, c)); this.block(out - 0.8, out + 0.8, 8.75, 9.25, 0, 1.4, { thin: true });
    { const x = bx + (bx > 0 ? -0.95 : 0.95); this.rooms[YARD].cyl(x * f, 0.08, R + 0.3, 0.16, 0.16, 0.5, '#3f8f5a', { s: [1 / k, 1, 1] }, 18); this.rooms[YARD].cyl(x * f, 0.58, R + 0.3, 0.1, 0.05, 0.12, '#3f8f5a', { s: [1 / k, 1, 1] }, 14); this.block(x - 0.25, x + 0.25, R, R + 0.5, 0, 0.8, { thin: true }); }
  }
  bed(q, w, c1, c2) { q(0, 0.08, 1.0, w, 0.24, 1.9, DARK); q(0, 0.3, 1.0, w - 0.05, 0.2, 1.86, '#f4f1ea'); q(0, 0.34, 1.29, w + 0.02, 0.2, 1.3, c1); q(0, 0.35, 0.72, w + 0.03, 0.205, 0.26, c2); q(0, 0.08, 0.04, w + 0.08, 0.95, 0.07, DARK); for (const s of w > 1.3 ? [-1, 1] : [0]) q(s * w * 0.25, 0.5, 0.33, 0.55, 0.13, 0.38, '#ffffff'); }
  geometry() { // everything fitted to the width of the lot
    const fit = g => g.scale(this.k, 1, 1), parts = this.rooms.map(m => fit(m.geometry())), join = n => { const out = new Float32Array(parts.reduce((s, g) => s + g.attributes[n].array.length, 0)); let i = 0; for (const g of parts) { out.set(g.attributes[n].array, i); i += g.attributes[n].array.length; } return new THREE.BufferAttribute(out, parts[0].attributes[n].itemSize); }, inside = new THREE.BufferGeometry();
    for (const n of ['position', 'normal', 'color', 'aGlow']) inside.setAttribute(n, join(n)); inside.setAttribute('aRoom', new THREE.Float32BufferAttribute(parts.flatMap((g, r) => Array(g.attributes.position.count).fill(r)), 1)); return { shell: fit(this.shell), inside, glass: fit(this.glass.geometry()) };
  }
  // Height of the floor under a point: the highest one that a step up can reach.
  floor(x, z, y) {
    const a = x * this.f / this.k, P = this.plan; if (Math.abs(a) > 3.5 || z < -8.5 || z > LOT + 0.05) return null; const climb = slopeAt(P, a, z), all = []; if (climb !== null) all.push(climb); if (climb === null || climb > 2.2 && climb > y + 0.5) all.push(LOW);
    if (z > P.over && z < R && !inside(P.well, a, z, -0.02)) all.push(UP); const reach = all.filter(h => h <= y + 0.5); return reach.length ? Math.max(...reach) : Math.min(...all);
  }
  room(a, z, y) { // which room a point of the plan is in
    if (y <= 2) { if (z < F) return PORCH; if (z > R) return this.plan.long ? KITCHEN : YARD; } const { rooms } = this.plan, on = y > 2 ? [MASTER, BED2, BED3, BATH1, BATH2, HALL] : [KITCHEN, BATH3, BED4, LIVING]; return on.find(r => rooms[r] && inside(rooms[r], a, z)) ?? on.at(-1);
  }
}

// Indoors there is no open sky: some daylight near the windows, and whatever lamps are switched on.
function indoorMaterial(home, level, thing) { // thing: { room, place, map, from, tint, glow, shine } for a piece of furniture, otherwise the rooms themselves
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, map: thing?.map ?? null, roughness: thing?.shine ?? (thing ? 0.9 : 0.75), stencilWrite: true, stencilRef: 1, stencilZPass: THREE.ReplaceStencilOp }) /* marked as done, so that the ground, drawn later, never covers a floor just above it */, lamps = home.lamps.map(([r, x, y, z]) => new THREE.Vector4(x, y, z, r));
  m.onBeforeCompile = s => {
    skyShade(s); s.uniforms.uLamps = { value: lamps }; s.uniforms.uLevel = { value: level }; s.uniforms.uBulb = { value: new THREE.Color(home.look.bulb).multiplyScalar(home.look.power) }; const put = (k, at, text) => { if (!s[k].includes(at)) throw Error('shader has no ' + at); s[k] = s[k].replace(at, text); };
    put('vertexShader', '#include <common>', '#include <common>\nattribute float aRoom, aGlow; varying float vRoom, vShine; varying vec3 vIn, vFace;'); put('vertexShader', '#include <begin_vertex>', '#include <begin_vertex>\nvRoom = aRoom; vShine = aGlow; vIn = position; vFace = normal;');
    put('fragmentShader', '#include <common>', `#include <common>\nuniform vec4 uLamps[${lamps.length}]; uniform float uLevel[${N}]; uniform vec3 uBulb; varying float vRoom, vShine; varying vec3 vIn, vFace;`);
    put('fragmentShader', 'irradiance += shadeAt(inverseTransformDirection(geometryNormal, viewMatrix));', `{ float front = -2.8, open = abs(vRoom - ${PORCH}.0) < 0.5 || abs(vRoom - ${YARD}.0) < 0.5 ? 0.9 : 0.62 + 0.75 * exp(-max(vIn.z - front, 0.0) * 0.4) + 0.5 * exp(-max(7.4 - vIn.z, 0.0) * 0.55); irradiance += (shadeAt(vec3(0.0, 0.2, 0.0)) * 0.6 + shadeAt(inverseTransformDirection(geometryNormal, viewMatrix)) * 0.4) * open; }
    for (int i = 0; i < ${lamps.length}; i++) if (abs(uLamps[i].w - vRoom) < 0.5) { float on = uLevel[int(vRoom + 0.5)]; vec3 to = uLamps[i].xyz - vIn; float d = length(to); irradiance += on * mix(vec3(dot(uBulb, vec3(0.3, 0.6, 0.1))), uBulb, 0.75) * 1.15 * (7.5 * max(dot(normalize(vFace), to / d), 0.0) / (1.2 + d * d) + 0.75 / (1.0 + 0.08 * d * d)); }`);
    put('fragmentShader', '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vShine > 1.5 ? diffuseColor.rgb * (1.0 - 0.8 * uLevel[int(vRoom + 0.5)]) * 0.6 : uLevel[int(vRoom + 0.5)] * (vShine > 0.25 && vShine < 0.35 ? diffuseColor.rgb * uBulb * 0.55 : vShine * uBulb * 2.6);');
    if (thing) { // its own room and place, and its cloth, wood or paint in the colour that this home has
      Object.assign(s.uniforms, { uRoom: { value: thing.room }, uPlace: { value: thing.place }, uFrom: { value: new THREE.Color(thing.from ?? '#ffffff') }, uTint: { value: new THREE.Color(thing.tint ?? '#ffffff') }, uDye: { value: new THREE.Vector2(thing.tint ? 1 : 0, thing.glow ?? 0) } });
      put('vertexShader', 'attribute float aRoom, aGlow;', 'uniform float uRoom; uniform mat4 uPlace;'); put('vertexShader', 'vRoom = aRoom; vShine = aGlow; vIn = position; vFace = normal;', 'vRoom = uRoom; vShine = 0.0; vIn = (uPlace * vec4(position, 1.0)).xyz; vFace = normalize(mat3(uPlace) * normal);');
      put('fragmentShader', '#include <common>', '#include <common>\nuniform vec3 uFrom, uTint; uniform vec2 uDye; float dyed = 0.0;');
      put('fragmentShader', '#include <map_fragment>', `#include <map_fragment>
        { vec3 c = diffuseColor.rgb, W = vec3(0.2126, 0.7152, 0.0722); float l = dot(c, W) / dot(uFrom, W), off = distance(c / (c.r + c.g + c.b + 0.004), uFrom / (uFrom.r + uFrom.g + uFrom.b + 0.004)); dyed = (1.0 - smoothstep(0.07, 0.13, off)) * smoothstep(0.12, 0.3, l); diffuseColor.rgb = mix(c, uTint * min(l, 1.5), dyed * uDye.x); }`);
      put('fragmentShader', '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += dyed * uDye.y * uLevel[int(vRoom + 0.5)] * diffuseColor.rgb * vec3(1.5, 1.2, 0.8);');
    }
  };
  m.customProgramCacheKey = () => 'indoor' + lamps.length + (thing ? thing.map ? 'thing' : 'bare' : ''); return m;
}

function furnishWith(l, p, { g, size, map }) { // stands one piece in its room
  const { home, level } = l, { f, k } = home, { from, glow, shine } = PIECES[p.kind], [w, h, d] = p.size ?? realSize(p.kind, size), o = new THREE.Object3D(), up = [HALL, MASTER].includes(p.room);
  o.position.set(p.x * f * k, (up ? UP : LOW) + p.y, p.z); o.rotation.y = [0, 1, 2, 3][p.turn] * Math.PI / 2 * f + p.twist; o.scale.set(w / size[0], h / size[1], d / size[2]); o.updateMatrix();
  const mat = indoorMaterial(home, level, { room: p.room, place: o.matrix.clone(), map, from, tint: p.tint, glow, shine }), m = new THREE.Mesh(g, mat); m.matrixAutoUpdate = false; m.matrix.copy(o.matrix); m.castShadow = h > 0.35 && !glow; m.receiveShadow = true; m.name = p.kind; l.mats.push(mat); l.things.add(m);
}

const glassMat = new THREE.MeshStandardMaterial({ color: '#a9c0cc', transparent: true, opacity: 0.2, roughness: 0.05, depthWrite: false });
const SAY = { gate: ['Open gate', 'Close gate'], yard: ['Open gate', 'Close gate'], wicket: ['Open gate', 'Close gate'], switch: ['Light on', 'Light off'] }, DOOR = ['Open door', 'Close door'];

export function makeHomes(scene, homes, mat, most = 4, piece = null) { // piece(kind): a promise of its shape and picture
  const live = [], grid = new Map(), key = (x, z) => Math.floor(x / 20) + ',' + Math.floor(z / 20); homes.forEach(h => { const [rx, rz] = right(h.h), [fx, fz] = forward(h.h); Object.assign(h, { rx, rz, bx: -fx, bz: -fz }); const k = key(h.x, h.z); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(h); });
  const local = (h, x, z) => { const dx = x - h.x, dz = z - h.z; return [dx * h.rx + dz * h.rz, dx * h.bx + dz * h.bz]; }, close = (x, z) => { const out = [], i = Math.floor(x / 20), k = Math.floor(z / 20); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) out.push(...grid.get((i + a) + ',' + (k + b)) ?? []); return out; };
  const nowhere = new THREE.Matrix4().makeScale(0, 0, 0), show = (h, on) => { for (const { im, i, matrix } of h.parts) { im.setMatrixAt(i, on ? matrix : nowhere); im.instanceMatrix.needsUpdate = true; } }; // the plain copy: the home, and the end of its yard
  let lights = () => ROOMS.map(() => false); // which rooms have a light on, unless you have touched a switch there
  function wake(h) { // swap the plain copy for the hollow one
    if (h.live) return h.live; if (live.length >= most) { const old = live.filter(l => l !== here).sort((a, b) => b.away - a.away)[0]; if (old) sleep(old); }
    const home = new Home(h.v, h.w, h.car, h.n ?? h.v, h.way, h.away, h.look), geo = home.geometry(), level = ROOMS.map(() => 0), lit = h.lit ?? lights(h), inner = indoorMaterial(home, level), g = new THREE.Group(), add = (q, m, cast = true) => { const o = new THREE.Mesh(q, m); o.castShadow = cast; o.receiveShadow = true; g.add(o); return o; };
    lit.forEach((v, i) => { level[i] = v ? 1 : 0; }); add(geo.shell, mat); add(geo.inside, inner); add(geo.glass, glassMat, false).renderOrder = 3; const leaves = home.leaves.map(l => { const q = l.model.geometry(); if (l.room >= 0) q.setAttribute('aRoom', new THREE.Float32BufferAttribute(new Float32Array(q.attributes.position.count).fill(l.room), 1)); const o = add(q, l.room >= 0 ? inner : mat); o.position.set(l.x, 0, l.z); o.rotation.y = l.from; return { ...l, o, t: 0 }; });
    g.position.set(h.x, h.y, h.z); g.rotation.y = -h.h; scene.add(g); show(h, false); if (h.box) h.box.off = true; const l = { h, home, g, inner, leaves, level, lit, open: {}, away: 0, things: new THREE.Group(), mats: [] }; g.add(l.things); if (piece) l.filled = Promise.allSettled(home.pieces.map(p => piece(p.kind).then(q => { if (h.live === l) furnishWith(l, p, q); }))); h.live = l; live.push(l); return l;
  }
  function sleep(l) { const { h } = l; h.live = null; live.splice(live.indexOf(l), 1); scene.remove(l.g); l.g.remove(l.things); l.g.traverse(o => o.geometry?.dispose()); l.inner.dispose(); for (const m of l.mats) m.dispose(); /* their shapes and pictures are shared with other homes */ show(h, true); if (h.box) h.box.off = false; }
  let here = null, room = -1; const within = (l, x, z, pad = 0) => { const [u, v] = local(l.h, x, z); return Math.abs(u) < l.h.w / 2 + pad && v > -8.5 - pad && v < LOT + pad ? [u, v] : null; };
  const stops = (l, r, y, walking) => r.y0 < y + 0.8 && r.y1 > y + 0.25 && !(r.shut && l.open[r.shut]) && !(r.ridden && walking);
  const api = {
    live, wake, get inside() { return room >= 0 && !OUTDOORS.includes(room); }, get room() { return room; },
    lighting(f) { lights = f; for (const l of live) if (!l.h.lit) lights(l.h).forEach((v, i) => { l.lit[i] = v; }); }, get here() { return here?.h ?? null; }, ajar: (l, kind) => Math.min(...l.leaves.filter(q => q.kind === kind).map(q => q.t)),
    // The gate, door or switch you would use from here: { say, use() }
    offer(s, walking) {
      let best = null, score = 1e9; const [fx, fz] = forward(s.h); for (const h of close(s.x, s.z)) {
        const [u, v] = local(h, s.x, s.z), acts = h.live ? h.live.home.acts : h.ways ??= plainGates(h); if (Math.abs(u) > h.w / 2 + 2 || Math.abs(v) > 12) continue;
        for (const a of acts) { if (!walking && a.kind !== 'gate') continue; if (Math.abs(a.y - (s.y - h.y)) > 1) continue; const du = a.x - u, dv = a.z - v, d = Math.hypot(Math.max(0, Math.abs(du) - (a.wide ?? 0)), dv), reach = a.kind === 'gate' ? walking ? 1.8 : 3.4 : a.kind === 'switch' ? 0.95 : 1.15; if (d > reach) continue; const wx = du * h.rx + dv * h.bx, wz = du * h.rz + dv * h.bz, q = d - 0.55 * (wx * fx + wz * fz) / (Math.hypot(wx, wz) || 1); if (q < score) { score = q; best = { h, a }; } }
      }
      if (!best) return null; const { h, a } = best, on = h.live && (a.kind === 'switch' ? h.live.lit[a.room] : h.live.open[a.kind]); return { kind: a.kind, on: !on, say: (SAY[a.kind] ?? DOOR)[on ? 1 : 0], use() { const l = wake(h); if (a.kind === 'switch') { l.lit[a.room] = !l.lit[a.room]; h.lit = l.lit; } else l.open[a.kind] = !l.open[a.kind]; } };
    },
    resolve(s, r, walking) { // keep out of walls, furniture and closed doors
      for (const l of live) { const at = within(l, s.x, s.z, 1); if (!at) continue; let [u, v] = at; const y = s.y - l.h.y;
        for (const b of l.home.rects) { if (!stops(l, b, y, walking)) continue; const cx = Math.min(b.x1, Math.max(b.x0, u)), cz = Math.min(b.z1, Math.max(b.z0, v)); let nx = u - cx, nz = v - cz, d = Math.hypot(nx, nz), deep; if (d >= r) continue;
          if (d > 1e-6) { nx /= d; nz /= d; deep = r - d; } else { const q = [[u - b.x0, -1, 0], [b.x1 - u, 1, 0], [v - b.z0, 0, -1], [b.z1 - v, 0, 1]].sort((a, c) => a[0] - c[0])[0]; [deep, nx, nz] = q; deep += r; }
          u += nx * deep; v += nz * deep; const X = nx * l.h.rx + nz * l.h.bx, Z = nx * l.h.rz + nz * l.h.bz; s.x += X * deep; s.z += Z * deep; const [fx, fz] = forward(s.h), into = -(fx * X + fz * Z) * s.v; if (into > 0) bump(s, into, walking); } }
    },
    floor(s) { for (const l of live) { const at = within(l, s.x, s.z); if (at) { const y = l.home.floor(...at, s.y - l.h.y); if (y !== null) return l.h.y + y; } } return null; },
    // Where a camera looking at `from` can stand without going through a wall or ceiling
    // The home you are in and what you opened and lit there; again() makes it so once more
    get kept() { return here && { n: here.h.n, open: here.open, lit: here.lit }; },
    again({ n, open, lit }) { const h = homes.find(h => h.n === n); if (!h) return; const l = wake(h); for (const q of l.leaves) if (open[q.kind] === true) { l.open[q.kind] = true; q.t = 1; } if (lit.length === l.lit.length) { l.lit = h.lit = lit.map(Boolean); l.lit.forEach((on, i) => { l.level[i] = on ? 1 : 0; }); } },
    camera(from, eye) {
      const l = here; if (!l) return; const [u0, v0] = local(l.h, from.x, from.z), [u1, v1] = local(l.h, eye.x, eye.z), y0 = from.y - l.h.y, y1 = eye.y - l.h.y; let t = 1;
      for (let i = 1; i <= 24; i++) { const k = i / 24, u = u0 + (u1 - u0) * k, v = v0 + (v1 - v0) * k, y = y0 + (y1 - y0) * k; if (l.home.rects.some(b => !b.thin && !(b.shut && l.open[b.shut]) && b.y0 < y && b.y1 > y && u > b.x0 - 0.14 && u < b.x1 + 0.14 && v > b.z0 - 0.14 && v < b.z1 + 0.14)) { t = (i - 1) / 24; break; } } eye.lerpVectors(from, eye.clone(), t);
      const v = v0 + (v1 - v0) * t, u = (u0 + (u1 - u0) * t) * l.home.f / l.home.k, y = eye.y - l.h.y, P = l.home.plan, well = inside(P.well, u, v); if (v > F && v < R && !well && y > 2.8 && y < UP + 0.2) eye.y = l.h.y + (y0 < 2.6 ? 2.8 : UP + 0.2); if (v > P.over && y0 > 2.6) eye.y = Math.min(eye.y, l.h.y + l.home.top - 0.12);
    },
    update(s, dt) {
      here = null; room = -1;
      for (const l of [...live]) {
        l.away = Math.hypot(l.h.x - s.x, l.h.z - s.z); l.things.visible = l.away < 26; const at = within(l, s.x, s.z); if (at) { here = l; const [u, v] = at, a = u * l.home.f / l.home.k, y = s.y - l.h.y; room = l.home.room(a, v, y); }
        for (const q of l.leaves) { const to = l.open[q.kind] ? 1 : 0; q.t += Math.sign(to - q.t) * Math.min(Math.abs(to - q.t), dt * (q.kind === 'gate' ? 0.8 : 1.7)); q.o.rotation.y = q.from + q.by * 0.97 * q.t * q.t * (3 - 2 * q.t); }
        l.lit.forEach((on, i) => { l.level[i] += ((on ? 1 : 0) - l.level[i]) * Math.min(1, dt * 14); }); if (l.away > 160) sleep(l);
      }
      const lamp = nearLamp.uNearLamp.value; lamp.w = 0; if (here) { const { h, home, level } = here; if (level[room] > 0.01) { const [, v] = local(h, s.x, s.z), [, x, y, z] = home.lamps.filter(q => q[0] === room).sort((a, b) => Math.abs(a[3] - v) - Math.abs(b[3] - v))[0]; lamp.set(h.x + h.rx * x + h.bx * z, h.y + y, h.z + h.rz * x + h.bz * z, level[room]); } }
    },
  };
  return api;
}
const plainGates = h => { const k = h.w / 7, f = h.v & 1 ? -1 : 1, [a, b] = M.gatesOf(h.v), out = [{ kind: 'gate', x: (a + b) / 2 * f * k, y: 0, z: GATE, wide: (b - a) / 2 * k }]; if (planOf(h.v).long) out.push({ kind: 'wicket', x: (WICKET.x + WICKET.w / 2) * k, y: 0, z: WICKET.z }, { kind: 'back', x: lawnOf(h.v) * 3.45 * f * k, y: 0, z: planOf(h.v).side }); if (h.v & 64) out.push({ kind: 'yard', x: planOf(h.v).yard * f * k, y: 0, z: LOT - 0.07 }); return out; };
