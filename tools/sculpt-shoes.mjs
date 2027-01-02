// Makes the shoes of the character maker, and the bare feet in the open ones: src/man/shoes.js. Only the right one of each; src/bottoms.js mirrors it.
// Each shoe has a part in the colour the player chooses and one, its name with _ behind it, with colours of its own: soles, buckles and so on.
// Usage: npm i --no-save meshoptimizer && node tools/sculpt-shoes.mjs
import fs from 'node:fs';
import * as THREE from 'three';
import { MeshoptSimplifier as M } from 'meshoptimizer';
import { blend, clamp, ease, egg, limb, sculpt, settle, soft } from '../src/sculpt.js';
import { middle, skinAt } from '../src/leg.js';

const X0 = 0.131, { hypot, abs, max, min, sin, cos, atan2, PI } = Math, rgb = h => new THREE.Color(h).toArray(), bell = (v, at, wide) => Math.exp(-(((v - at) / wide) ** 2));
const cut = (a, b, k = 0.003) => -soft(-a, -b, k); // both at once, with a soft edge
// From the person to the shoe: x from its middle line, which points outwards a little; more than 0 is the outside of the foot
const local = f => (x, y, z) => f(x - X0 - 0.014 * ease(0.06, -0.17, z), y, z);
const shank = (x, y, z) => { const [cx, cz] = middle(y), a = x - (cx - X0), b = z - cz; return hypot(a, b) - skinAt(y, atan2(b, a)); };

// ---- the foot: its sole is at `low` ----
const toes = [[-0.0275, -0.143, 0.0125], [-0.0075, -0.1445, 0.0088], [0.008, -0.1365, 0.0082], [0.0215, -0.126, 0.0078], [0.0335, -0.112, 0.0074]];
const footAt = low => { const L = low;
  const sole = blend(0.03, egg(0.001, L + 0.032, 0.078, 0.031, 0.034, 0.036), egg(-0.014, L + 0.021, -0.078, 0.03, 0.022, 0.036), egg(0.018, L + 0.018, -0.066, 0.027, 0.019, 0.038), limb([0.012, L + 0.022, 0.06], [0.016, L + 0.02, -0.05], 0.022, 0.02)), instep = limb([-0.001, 0.082, 0.04], [-0.006, L + 0.027, -0.07], 0.031, 0.02);
  const each = toes.map(([x, z, r], i) => blend(0.004, limb([x * 1.02, L + r + 0.006, -0.085], [x, L + r + 0.0045, z + 0.028], r * 0.95, r * 0.86), limb([x, L + r + 0.004, z + 0.024], [x, L + r - 0.0005, z + r], r * 0.86, r)));
  return (x, y, z) => { let d = soft(sole(x, y, z), instep(x, y, z), 0.03); d = soft(d, shank(x, y, z) + 0.05 * ease(0.1, 0.06, y), 0.022 * ease(0.15, 0.12, y) + 1e-4); if (z < -0.05) d = soft(d, min(...each.map(f => f(x, y, z))), 0.007); return cut(d, L + 0.0005 - y, 0.006); }; };
const foot = footAt(0.02), lowFoot = footAt(0.009);

// ---- what shoes are made of ----
const inside = (f, by) => (x, y, z) => f(x, y, z) - by;
// How far a place is from the outline of a sole, seen from above. tip: how far the toes reach; wide: of the ball of the foot; point: how narrow it is in front
const outline = ({ tip = -0.16, wide = 0.047, heel = 0.0375, back = 0.113, point = 0.037, waist = 0.033 } = {}) => { const a = limb([-0.006, 0, tip + point], [0.001, 0, -0.068], point, wide), b = limb([0.001, 0, -0.068], [0.003, 0, 0.005], wide, waist), c = limb([0.003, 0, 0.005], [0, 0, back - heel], waist, heel); return (x, z) => soft(soft(a(x, 0, z), b(x, 0, z), 0.012), c(x, 0, z), 0.015); };
const slab = (plan, lo, hi, r = 0.004) => (x, y, z) => { const h = hi(x, z), l = lo(x, z); return cut(plan(x, z), abs(y - (h + l) / 2) - (h - l) / 2, r); };
// A closed shoe round the foot, from the outline of its sole, whose top is at `base`: full at the bottom, and following the foot higher up
const over = (plan, f, { base = 0.02, full = 0.006, toe = 0.045, lean = 0.3 } = {}) => (x, y, z) => { const side = plan(x, z) + 0.003 + lean * max(0, y - base - 0.014) ** 1.25, roof = y - base - toe + 0.014 * ease(-0.1, -0.16, z) + 2.2 * x * x * ease(0, -0.08, z) * 2; const front = ease(0.005, -0.055, z), skin = f(x, y, z) - full; const box = cut(side, roof, 0.018); const d = front ? skin + (soft(skin, box, 0.02) - skin) * front : soft(skin, cut(side, y - base - 0.02, 0.01), 0.014); const wall = cut(plan(x, z) + 0.0036, abs(y - base - 0.002) - 0.009, 0.006); return cut(soft(d, wall, 0.008), max(base - 0.005 - y, plan(x, z) + 0.0028 - 0.9 * max(0, y - base - 0.004)), 0.002); }; // it stands on its sole, a little inside the edge
const shell = (outer, f, base, gap = 0.0012) => (x, y, z) => cut(outer(x, y, z), gap - f(x, y, z) - 0.03 * ease(base + 0.02, base + 0.01, y), 0.0015); // hollow, but not down where it meets the sole
const ankleOf = f => (x, y, z) => min(f(x, y, z), y > 0.07 ? shank(x, y, z) : 9);
const on = (f, pts, lift) => pts.map(p => settle(f, p, lift, 8)), strand = (pts, r) => { const l = pts.slice(1).map((p, i) => limb(pts[i], p, r)); return (x, y, z) => min(...l.map(f => f(x, y, z))); }, arc = (a, b, n = 6) => Array.from({ length: n + 1 }, (_, i) => a.map((v, k) => v + (b[k] - v) * i / n));
// Laces that lie on the shoe, one behind the other; z from, to; half: how far to each side
const laces = (f, n, from, to, half, r = 0.0026) => { const all = Array.from({ length: n }, (_, i) => { const z = from + (to - from) * i / (n - 1), h = half * (1 + 0.15 * i / n); return strand(on(f, arc([-h, 0.14, z + 0.004], [h, 0.14, z - 0.004]).map(([x, , Z]) => { let y = 0.16; while (y > 0.03 && f(x, y, Z) > 0) y -= 0.0008; return [x, y, Z]; }), r * 0.45), r); }); return (x, y, z) => { let d = 9; for (const g of all) d = min(d, g(x, y, z)); return d; }; };
const grey = v => [v, v, v], PLAIN = 0.67, groove = d => grey(PLAIN * (1 - 0.45 * ease(0.0014, 0.0004, abs(d)))), WHITE = rgb('#e6e4dd'), line = (d, w = 0.0009) => 0.0011 * bell(d, 0, w); // a seam: a little dent

const parts = []; await M.ready;
function make(name, f, share, colour, { h = 0.0027, hi = 0.16, lo = -0.004, error = 1 } = {}) {
  const g = sculpt(local(f), [[0.06, lo, -0.19], [0.21, hi, 0.14]], h), a = g.attributes, n = a.position.count, tone = Array.from({ length: n }, (_, v) => { const x = a.position.getX(v), y = a.position.getY(v), z = a.position.getZ(v); return local(colour)(x, y, z); });
  const seen = Float32Array.from({ length: n * 6 }, (_, k) => k % 6 < 3 ? a.normal.array[Math.floor(k / 6) * 3 + k % 6] : tone[Math.floor(k / 6)][k % 6 - 3]), few = M.simplifyWithAttributes(Uint32Array.from(g.index.array), a.position.array, 3, seen, 6, [0.25, 0.25, 0.25, 0.8, 0.8, 0.8], null, Math.round(share) * 3, error)[0];
  const at = new Map(), P = [], N = [], C = [], I = Array.from(few, v => { if (!at.has(v)) { at.set(v, at.size); for (let k = 0; k < 3; k++) { P.push(a.position.array[v * 3 + k]); N.push(a.normal.array[v * 3 + k]); } C.push(...tone[v]); } return at.get(v); });
  parts.push({ name, P, N, C, I }); console.log(name, I.length / 3, 'triangles', P.length / 3, 'points');
}
const half = f => (x, y, z) => max(f(x, y, z), y - 0.152); // the leg goes on from there, as src/leg.js says
make('foot', half(foot), 2200, (x, y, z) => { let v = 1; for (const [tx, tz, r] of toes) { const d = hypot((x - tx) / (r * 0.62), (z - tz - r * 0.35) / (r * 0.75)); if (y > 0.02 + r * 1.1) v = max(v, 1 + 0.16 * ease(1, 0.85, d)); } return [v / 1.2, v / 1.2, v / 1.2]; }, { h: 0.0022 });
make('instep', (x, y, z) => max(half(foot)(x, y, z), 0.043 - y, -0.058 - z), 800, () => grey(1 / 1.2)); // what shows of it in loafers and slip-ons, and in ballet flats
make('lowfoot', (x, y, z) => max(half(lowFoot)(x, y, z), 0.022 - y + 0.25 * max(0, -0.07 - z), -0.1 - z), 1000, () => grey(1 / 1.2));

{ // plain white court shoes, flat sole
  const plan = outline({ tip: -0.161 }), last = over(plan, ankleOf(foot), { base: 0.0285, toe: 0.039, full: 0.0065 }), top = (x, z) => z > 0.005 ? 0.083 + 0.02 * ease(0.06, 0.1, z) + 0.022 * ease(0.035, 0.005, z) : 0.13, eyelet = (x, z) => abs(x + 0.002) - 0.0195 - 0.05 * max(0, -0.03 - z) * 0, facing = (x, y, z) => max(eyelet(x, z), -0.085 - z, z - 0.012);
  const dents = (x, y, z) => line(facing(x, y, z)) * 1.3 + line(hypot(x * 1.1, z + 0.085) - 0.0395) * ease(-0.085, -0.1, z) + line(z - 0.055 - 0.5 * (y - 0.05)) * ease(0.02, 0.03, abs(x));
  const body = (x, y, z) => last(x, y, z) + dents(x, y, z) - 0.0016 * ease(0.001, -0.002, facing(x, y, z)), tongue = (x, y, z) => cut(cut(abs(body(x, y, z) - 0.002) - 0.003, abs(x + 0.002) - 0.02), max(z - 0.03, -0.02 - z, y - 0.122), 0.004);
  const lace = laces(body, 6, -0.078, 0.004, 0.0205), upper = shell((x, y, z) => cut(body(x, y, z), y - top(x, z), 0.005), ankleOf(foot), 0.0285); make('sneakers', (x, y, z) => min(soft(upper(x, y, z), tongue(x, y, z), 0.002), lace(x, y, z)), 2700, (x, y, z) => lace(x, y, z) < 0.0008 ? grey(0.71) : facing(x, y, z) < 0 && abs(x + 0.002) < 0.014 && y > 0.05 ? grey(0.5) : groove(dents(x, y, z) > 0.0007 ? 0 : 1), { h: 0.0024 });
  make('sneakers_', slab((x, z) => plan(x, z) - 0.0015, () => 0, (x, z) => 0.0285 + 0.004 * ease(-0.12, -0.16, z), 0.006), 750, (x, y) => y < 0.003 ? rgb('#8d8b84') : abs(y - 0.0225) < 0.0012 ? WHITE.map(v => v * 0.6) : WHITE);
}
{ // running shoes: a thick, curved sole with a dark tread, and overlays on a knitted upper
  const plan = outline({ tip: -0.166, wide: 0.0475, heel: 0.0385, back: 0.118 }), up = z => 0.03 + 0.011 * ease(0.0, 0.09, z) + 0.008 * ease(-0.1, -0.165, z), last = over(plan, ankleOf(foot), { base: 0.031, toe: 0.036, full: 0.0075 }), top = (x, z) => z > 0 ? 0.083 + 0.032 * ease(0.07, 0.115, z) + 0.024 * ease(0.035, 0, z) : 0.13;
  const sweep = (x, y, z) => max(abs(z + 0.012 + 1.1 * (y - 0.055)) - 0.016 + 0.25 * max(0, y - 0.05), 0.02 - abs(x)), sweep2 = (x, y, z) => max(abs(z - 0.03 + 1.1 * (y - 0.055)) - 0.0055, 0.02 - abs(x)), cap = (x, y, z) => max(z + 0.118 - 0.9 * max(0, y - 0.045) + 2 * x * x, y - 0.07), counter = (x, y, z) => 0.07 - z + 0.35 * max(0, y - 0.04), panel = (x, y, z) => min(sweep(x, y, z), sweep2(x, y, z), cap(x, y, z), counter(x, y, z));
  const body = (x, y, z) => last(x, y, z) - 0.0016 * ease(0.0008, -0.0008, panel(x, y, z)), tongue = (x, y, z) => cut(cut(abs(body(x, y, z) - 0.002) - 0.0034, abs(x + 0.002) - 0.021), max(z - 0.03, -0.02 - z, y - 0.127), 0.004);
  const lace = laces(body, 6, -0.076, 0.004, 0.02, 0.0025), upper = shell((x, y, z) => cut(body(x, y, z), y - top(x, z), 0.006), ankleOf(foot), 0.031); make('running', (x, y, z) => min(soft(upper(x, y, z), tongue(x, y, z), 0.002), lace(x, y, z)), 4200, (x, y, z) => lace(x, y, z) < 0.0008 ? grey(0.74) : panel(x, y, z) < 0 ? grey(cap(x, y, z) < 0 ? 0.72 : 0.42) : grey(0.66), { h: 0.0021 });
  make('running_', (x, y, z) => { const wave = 0.0022 * sin(z * 95 + 1) * ease(0.01, 0.02, y), h = up(z); return slab((a, b) => plan(a, b) - 0.0045 - wave + 0.004 * bell(y, h * 0.62, 0.005), () => 0.009 * ease(-0.12, -0.168, z), () => h, 0.009)(x, y, z) + 0.002 * ease(0.0035, 0.001, y) * ease(0.3, 0.8, sin(z * 420)); }, 1500, (x, y, z) => y < 0.0085 + 0.009 * ease(-0.12, -0.168, z) ? rgb('#26282c') : abs(y - up(z) * 0.62) < 0.0022 ? rgb('#a3a6a8') : WHITE);
}
{ // loafers: low, a raised seam round the toes, a strap with a slot over the instep
  const plan = outline({ tip: -0.163, wide: 0.0445, point: 0.033, heel: 0.0355, back: 0.111 }), last = over(plan, ankleOf(foot), { base: 0.0235, toe: 0.0375, full: 0.0045 }), top = (x, z) => 0.0565 + 0.016 * ease(0.07, 0.108, z) + 0.05 * ease(0.0, -0.032, z) + 0.006 * ease(0.03, 0, z), apron = (x, y, z) => hypot(x * 1.02 + 0.003, max(0, -0.088 - z) * 0.78) - 0.0335;
  const strap = z => abs(z + 0.048) - 0.0125, body = (x, y, z) => last(x, y, z) - 0.0019 * bell(apron(x, y, z), 0, 0.0019) * ease(-0.05, -0.06, z) * ease(0.032, 0.042, y) - 0.0024 * ease(0.001, -0.001, strap(z)), slot = (x, y, z) => max(hypot(x / 0.0155, (z + 0.048) / 0.0042) - 1, 0.045 - y);
  make('loafers', shell((x, y, z) => cut(body(x, y, z), y - top(x, z), 0.0035), ankleOf(foot), 0.0235), 2300, (x, y, z) => slot(x, y, z) < 0 ? grey(0.12) : groove(min(abs(apron(x, y, z) + 0.0035) + (z > -0.055 ? 1 : 0), abs(strap(z) - 0.0006), abs(z - 0.082) + (y > 0.07 ? 1 : 0))), { h: 0.0024 });
  make('loafers_', (x, y, z) => min(slab((a, b) => plan(a, b) - 0.0022, () => 0.009 * ease(0.03, 0.022, z) * ease(-0.075, -0.045, z), () => 0.0235, 0.003)(x, y, z), 9), 700, (x, y) => y > 0.0185 ? rgb('#7a5234') : rgb('#3a2517'));
}
const shaft = (low, high, loose) => (x, y, z) => { const [cx, cz] = middle(min(y, 0.24)); return max(hypot(x - (cx - X0), (z - cz + 0.002) * 0.94) - loose(y), y - high, low - y); };
{ // laced boots with a heavy sole
  const plan = outline({ tip: -0.166, wide: 0.0485, point: 0.039, heel: 0.0395, back: 0.117 }), last = over(plan, ankleOf(foot), { toe: 0.0475, full: 0.0095, base: 0.0285 }), HIGH = 0.196, tube = shaft(0.0235, HIGH + 0.01, y => 0.0485 + 0.0035 * ease(0.17, 0.2, y)), facing = (x, y, z) => max(abs(x) - 0.0165, z - 0.06, -0.075 - z, 0.06 - y), capline = (x, y, z) => z + 0.108 - 2.5 * x * x;
  const body = (x, y, z) => soft(last(x, y, z), tube(x, y, z), 0.02) + line(capline(x, y, z)) * 1.2 + line(z - 0.045 - 0.25 * (y - 0.06)) * ease(0.02, 0.028, abs(x)) + line(facing(x, y, z)) * 1.3 - 0.003 * bell(y, HIGH - 0.008, 0.007) + 0.0009 * sin(y * 260 + x * 30) * bell(y, 0.1, 0.022) * ease(0.03, -0.01, z);
  const rows = []; for (let i = 0; i < 9; i++) { const t = i / 8, pts = arc([-0.0185, 0, 0], [0.0185, 0, 0]).map(([x]) => { let p = t < 0.5 ? [x, 0.17, -0.066 + 0.075 * t * 2] : [x, 0.1 + 0.085 * (t - 0.5) * 2, -0.06]; for (let k = 0; k < 400 && body(...p) > 0; k++) t < 0.5 ? p[1] -= 0.0005 : p[2] += 0.0005; return p; }); rows.push(strand(pts, 0.0027)); } const lace = (x, y, z) => { let d = 9; for (const g of rows) d = min(d, g(x, y, z)); return d; };
  make('boots', shell((x, y, z) => cut(body(x, y, z), max(y - HIGH, 0.0235 - y), 0.003), (x, y, z) => min(ankleOf(foot)(x, y, z), y > 0.12 ? shank(x, y, z) - 0.0065 : 9), 0.0285), 2600, (x, y, z) => groove(min(abs(capline(x, y, z)), abs(facing(x, y, z)), abs(z - 0.045 - 0.25 * (y - 0.06)) + (abs(x) < 0.024 ? 1 : 0), abs(y - HIGH + 0.016))), { hi: 0.21, h: 0.0027 });
  make('boots_', (x, y, z) => min(slab((a, b) => plan(a, b) - 0.0035 + 0.0016 * ease(0, 0.6, sin(b * 380)) * ease(0.018, 0.014, y), (a, b) => 0.008 * ease(0.036, 0.03, b) * ease(-0.06, -0.04, b), () => 0.0285, 0.003)(x, y, z), lace(x, y, z)), 1500, (x, y, z) => y > 0.035 ? rgb('#2b1d14') : y > 0.0225 ? rgb('#6a4a30') : rgb('#2a2019'), { hi: 0.21 });
}
const bed = (plan, h) => slab(plan, () => 0, () => h, 0.005);
// A strap that lies on the foot where `band` is below 0, and goes down to the sole beside it
const strapOn = (f, band, thick, plan) => (x, y, z) => { const d = f(x, y, z); return cut(max(d - thick, -d - 0.002), max(band(x, y, z), 0.014 - y), 0.0016); };
{ // sandals with two broad straps with buckles, and one round the heel
  const plan = outline({ tip: -0.161, wide: 0.0485, point: 0.04, heel: 0.0385, back: 0.114, waist: 0.036 }), wrapF = ankleOf((x, y, z) => soft(foot(x, y, z), limb([-0.02, 0.03, -0.1], [0.026, 0.028, -0.085], 0.014, 0.012)(x, y, z), 0.02));
  const b1 = (x, y, z) => abs(z + 0.082 - 0.35 * x) - 0.0165, b2 = (x, y, z) => abs(z + 0.021 - 0.25 * x + 0.35 * (y - 0.06)) - 0.0155, b3 = (x, y, z) => max(abs(y - 0.06 - 0.25 * (z - 0.06)) - 0.0075, -z - 0.005), straps = [strapOn(wrapF, b1, 0.0042, plan), strapOn(wrapF, b2, 0.0042, plan), strapOn(wrapF, b3, 0.0036, plan)];
  make('sandals', (x, y, z) => min(...straps.map(f => f(x, y, z))), 1900, (x, y, z) => groove(min(...[b1, b2, b3].map(f => abs(f(x, y, z) + 0.0028)))), { h: 0.0023 });
  const buckle = (bx, bz, f) => { const p = settle(wrapF, [bx, 0.06, bz], 0.0048, 10); return (x, y, z) => { const d = wrapF(x, y, z), a = max(abs(z - p[2]) - 0.0098, hypot(x - p[0], y - p[1]) - 0.0088), i = max(abs(z - p[2]) - 0.0066, hypot(x - p[0], y - p[1]) - 0.0054); return cut(abs(d - 0.0052) - 0.0018, max(a, -i), 0.001); }; }, B = [buckle(0.03, -0.072), buckle(0.026, -0.013)];
  make('sandals_', (x, y, z) => min(bed((a, b) => plan(a, b) - 0.002, 0.0225)(x, y, z), ...B.map(f => f(x, y, z))), 1100, (x, y, z) => y > 0.03 ? rgb('#b9a36a') : y > 0.0205 && plan(x, z) < -0.002 ? rgb('#8a6a4b') : y > 0.0095 ? rgb('#9b7650') : rgb('#2c2019'), { h: 0.0024 });
}
{ // canvas slip-ons with elastic at the sides and a flat white sole
  const plan = outline({ tip: -0.161, point: 0.039 }), last = over(plan, ankleOf(foot), { base: 0.03, toe: 0.031, full: 0.005 }), top = (x, z) => 0.067 + 0.013 * ease(0.07, 0.108, z) + 0.042 * ease(0.01, -0.022, z), gore = (x, y, z) => max(abs(z + 0.018 - 0.55 * (y - 0.06)) - 0.0125 - 0.3 * (y - 0.06), 0.022 - abs(x), 0.045 - y), vamp = (x, y, z) => z + 0.052 - 1.5 * x * x;
  const body = (x, y, z) => last(x, y, z) + 0.0012 * ease(0.0006, -0.0006, gore(x, y, z)) + line(vamp(x, y, z)) * 0 - 0.0014 * bell(y, top(x, z) - 0.002, 0.0025); make('slipons', shell((x, y, z) => cut(body(x, y, z), y - top(x, z), 0.003), ankleOf(foot), 0.03), 1900, (x, y, z) => gore(x, y, z) < 0 ? grey(0.3) : groove(min(abs(y - top(x, z) + 0.006), abs(z - 0.088) + (y > 0.075 ? 1 : 0))));
  make('slipons_', slab((x, z) => plan(x, z) - 0.0024, () => 0, (x, z) => 0.03 + 0.003 * ease(-0.13, -0.16, z), 0.003), 750, (x, y) => y < 0.003 ? rgb('#7d5a3c') : abs(y - 0.0235) < 0.0013 ? rgb('#22304f') : WHITE);
}
{ // ankle boots: smooth, a zip on the inside, a block heel
  const plan = outline({ tip: -0.166, wide: 0.0435, point: 0.029, heel: 0.0355, back: 0.111, waist: 0.03 }), last = over(plan, ankleOf(foot), { toe: 0.0395, full: 0.0058, base: 0.0235 }), top = (x, z) => 0.17 - 0.014 * bell(z, 0.055, 0.016), tube = shaft(0.0185, 0.19, y => 0.0435 + 0.004 * ease(0.14, 0.18, y)), side = (x, y, z) => z - 0.056 + 0.1 * (y - 0.1);
  const body = (x, y, z) => soft(last(x, y, z), tube(x, y, z), 0.03) + (x < 0 ? line(side(x, y, z), 0.0014) * ease(0.035, 0.05, y) * 1.3 : 0); make('ankle', shell((x, y, z) => cut(body(x, y, z), max(y - top(x, z), 0.019 - y), 0.003), (x, y, z) => min(ankleOf(foot)(x, y, z), y > 0.12 ? shank(x, y, z) - 0.004 : 9), 0.0235), 1900, (x, y, z) => x > 0 && y > 0.1 && abs(side(x, y, z)) < 0.011 - 0.05 * max(0, 0.14 - y) ? grey(0.46) : groove(min(abs(y - top(x, z) + 0.0045), x < 0 && y > 0.04 ? abs(side(x, y, z)) : 1)), { hi: 0.18 });
  make('ankle_', (x, y, z) => slab((a, b) => plan(a, b) - 0.0012 + 0.06 * max(0, 0.02 - y) * (b > 0.02 ? 1 : 0), (a, b) => 0.0145 * ease(0.05, 0.043, b) * ease(-0.085, -0.02, b), () => 0.0235, 0.0022)(x, y, z), 750, (x, y) => y > 0.019 ? rgb('#8a6244') : rgb('#4a3122'));
}
{ // sandals with thin straps
  const plan = outline({ tip: -0.159, wide: 0.0445, point: 0.036, heel: 0.0345, back: 0.11 }), f = ankleOf((x, y, z) => soft(foot(x, y, z), limb([-0.02, 0.03, -0.1], [0.026, 0.028, -0.085], 0.0135, 0.0115)(x, y, z), 0.018)), b1 = (x, y, z) => abs(z + 0.095 - 0.35 * x) - 0.0052, b2 = (x, y, z) => abs(z + 0.066 + 0.5 * x) - 0.0052, b3 = (x, y, z) => abs(y - 0.088 + 0.22 * (z - 0.06)) - 0.0048, b4 = (x, y, z) => max(abs(z - 0.064 - 0.15 * (0.09 - y)) - 0.0055, y - 0.09, 0.02 - abs(x)), list = [b1, b2, b3, b4];
  make('strappy', (x, y, z) => min(...list.map(b => strapOn(f, b, 0.0032, plan)(x, y, z))), 2000, () => grey(PLAIN), { h: 0.0021 });
  const at = settle(f, [0.06, 0.088, 0.06], 0.004, 10), pin = (x, y, z) => hypot(hypot(y - at[1], z - at[2]) - 0.0058, x - at[0]) - 0.0013;
  make('strappy_', (x, y, z) => min(slab((a, b) => plan(a, b) - 0.001, (a, b) => 0.009 * ease(0.048, 0.038, b) * ease(-0.08, -0.03, b), () => 0.0225, 0.003)(x, y, z), pin(x, y, z)), 900, (x, y, z) => y > 0.03 ? rgb('#c2a664') : y > 0.021 ? rgb('#b98a5f') : rgb('#8a5a36'), { h: 0.0024 });
}
{ // ballet flats: low, rounded in front, hardly a sole
  const plan = outline({ tip: -0.155, wide: 0.0425, point: 0.033, heel: 0.0345, back: 0.109, waist: 0.029 }), last = over(plan, lowFoot, { toe: 0.0305, full: 0.0046, base: 0.0105, lean: 0.4 }), top = (x, z) => 0.038 + 0.02 * ease(0.06, 0.1, z) + 0.03 * ease(-0.045, -0.1, z), mouth = (x, y, z) => max(z > -0.066 ? abs(x + 0.002) - 0.031 - 0.06 * (z + 0.066) : hypot((x + 0.002) / 0.031, (z + 0.066) / 0.03) * 0.031 - 0.031, 0.02 - y);
  const body = (x, y, z) => last(x, y, z) - 0.0011 * bell(mouth(x, y, z), 0.0015, 0.0018) * ease(0.03, 0.01, z); make('flats', (x, y, z) => cut(shell((a, b, c) => cut(body(a, b, c), b - top(a, c), 0.0025), lowFoot, 0.006, 0.0009)(x, y, z), z < 0.0 ? -mouth(x, y, z) : -1, 0.0015), 1900, (x, y, z) => groove(z < 0 ? mouth(x, y, z) - 0.0035 : y - top(x, z) + 0.0035), { h: 0.0021 });
  make('flats_', slab((x, z) => plan(x, z) - 0.0006, (x, z) => 0.003 * ease(0.055, 0.045, z) * ease(-0.08, -0.04, z), () => 0.0105, 0.002), 420, (x, y) => rgb(y > 0.0075 ? '#a07a58' : '#5b3f2b'), { h: 0.0024 });
}

{ // a little girl's trainers: two straps across, and pale patches in three colours
  const plan = outline({ tip: -0.163, wide: 0.0475, point: 0.041 }), last = over(plan, ankleOf(foot), { base: 0.0285, toe: 0.041, full: 0.0072 }), top = (x, z) => z > 0.005 ? 0.085 + 0.02 * ease(0.06, 0.1, z) + 0.022 * ease(0.035, 0.005, z) : 0.13;
  const cap = (x, y, z) => z + 0.104 - 1.6 * x * x, heel = (x, y, z) => 0.066 - z + 0.3 * (y - 0.05), side = (x, y, z) => max(abs(z - 0.028 - 0.5 * (y - 0.05)) - 0.0165, 0.024 - abs(x), y - 0.078), patch = (x, y, z) => min(cap(x, y, z), heel(x, y, z), side(x, y, z)), straps = [[-0.060, 0.0125], [-0.022, 0.0125]].map(([at, w]) => (x, y, z) => max(abs(z - at - 0.18 * x + 0.35 * (y - 0.07)) - w, 0.046 - y, x - 0.036));
  const body = (x, y, z) => last(x, y, z) + line(patch(x, y, z)), upper = shell((x, y, z) => cut(body(x, y, z), y - top(x, z), 0.006), ankleOf(foot), 0.0285), band = (x, y, z) => min(...straps.map(f => cut(max(last(x, y, z) - 0.0052, 0.001 - last(x, y, z)), f(x, y, z), 0.0016)));
  make('velcro', (x, y, z) => min(upper(x, y, z), band(x, y, z)), 3200, (x, y, z) => band(x, y, z) < 0.0006 ? groove(max(...straps.map(f => -abs(f(x, y, z) + 0.0026))) * -1) : groove(patch(x, y, z)), { h: 0.0023 });
  const sole = slab((x, z) => plan(x, z) - 0.002, () => 0, (x, z) => 0.0285 + 0.005 * ease(-0.12, -0.16, z), 0.006), cloth = (x, y, z) => cut(cut(abs(body(x, y, z)) - 0.0021, patch(x, y, z) + 0.0016, 0.0008), max(y - top(x, z) + 0.004, 0.030 - y), 0.0008);
  make('velcro_', (x, y, z) => min(sole(x, y, z), cloth(x, y, z)), 4200, (x, y, z) => sole(x, y, z) < 0.0006 ? y < 0.003 ? rgb('#8d8b84') : abs(y - 0.0225) < 0.0012 ? WHITE.map(v => v * 0.62) : WHITE : cap(x, y, z) < 0 ? rgb('#e6e1e2') : heel(x, y, z) < 0 ? rgb('#e5b3c4') : rgb('#a9c0e2'), { h: 0.0019 });
}

const b64 = (T, a) => Buffer.from(T.from(a).buffer).toString('base64'), all = k => parts.flatMap(p => p[k]), SCALE = 32767 / 0.25; let v = 0, i = 0;
const list = parts.map(p => { const o = [p.name, v, i]; v += p.P.length / 3; i += p.I.length; return o; }); if (v > 65535) throw Error('too many points');
fs.writeFileSync(new URL('../src/man/shoes.js', import.meta.url), '// Made by tools/sculpt-shoes.mjs: the shoes and bare feet of the character maker, the right ones\nexport default ' + JSON.stringify({ parts: list, position: b64(Int16Array, all('P').map(q => Math.round(q * SCALE))), normal: b64(Int8Array, all('N').map(q => Math.round(clamp(q, -1, 1) * 127))), color: b64(Uint8Array, all('C').map(q => Math.round(clamp(Math.sqrt(q)) * 255))), index: b64(Uint16Array, parts.flatMap(p => p.I)) }) + ';\n');
console.log(v, 'points', i / 3, 'triangles', Math.round(fs.statSync(new URL('../src/man/shoes.js', import.meta.url)).size / 1024), 'KB');
