// Sculpts the grown-up: broad and heavy-set, in a charcoal T-shirt, blue jeans and black trainers, with a black backpack and short dark hair.
// Writes src/man/shape.js. The hands (tools/man-hands.json) are from "Brazilian Man" (mint.gg/free-3d-models/brazilian-man, CC0), the rest is made here.
// The pictures on him are painted by tools/paint-man.py, which has the same TILES.
// Usage: npm i --no-save meshoptimizer && node tools/sculpt-man.mjs && python3 tools/paint-man.py
import fs from 'node:fs';
import * as THREE from 'three';
import { MeshoptSimplifier as M } from 'meshoptimizer';
import { ball, blend, carve, clamp, column, ease, egg, limb, sculpt, soft } from '../src/sculpt.js';

// Metres, facing -z, feet at 0. Everything is made for the right side (x > 0) and mirrored.
const BONES = ['hips', 'chest', 'head'], UP = { chest: 'hips', head: 'chest' }, J = { hips: [0, 0.8805, 0.0093], chest: [0, 1.0008, 0.0185], head: [0, 1.5096, 0.0463] };
const SIDE = { arm: [0.205, 1.372, 0.06], fore: [0.283, 1.1, 0.05], hand: [0.3307, 0.8805, 0.0046], grip: [0.3381, 0.8047, 0], thigh: [0.1018, 0.8158, 0.0185], shin: [0.1064, 0.4365, 0.0416], foot: [0.1203, 0.1034, 0.0555] }, OVER = { arm: 'chest', fore: 'arm', hand: 'fore', grip: 'hand', thigh: 'hips', shin: 'thigh', foot: 'shin' };
for (const s of 'LR') for (const b in SIDE) { BONES.push(b + s); const up = OVER[b]; UP[b + s] = up === 'chest' || up === 'hips' ? up : up + s; J[b + s] = SIDE[b].map((v, i) => i || s === 'R' ? v : -v); }
const ix = Object.fromEntries(BONES.map((b, i) => [b, i])), rgb = h => new THREE.Color(h).toArray(), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), WHITE = [1, 1, 1];
const SKIN = rgb('#ab704d'), SHIRT = rgb('#34373d'), HAIR = rgb('#15110f'), PACK = rgb('#1b1c1f'), GREY = rgb('#303237'), SOCK = rgb('#151517');
const TILES = { face: [0, 0, 512, 512, -0.13, 0.13, 1.47, 1.73], denim: [0, 1536, 384, 512, -0.25, 0.25, 0.04, 1.0], shoe: [384, 1536, 640, 256, -0.2, 0.14, 0, 0.136], plain: [460, 1920, 0, 0, 0, 1, 0, 1] }; // in a picture of 2048 by 2048; the other faces stand beside the first
const on = (tile, a, b) => { const [x, y, w, h, a0, a1, b0, b1] = TILES[tile]; return [(x + clamp((a - a0) / (a1 - a0), 0.003, 0.997) * w) / 2048, (y + clamp((b1 - b) / (b1 - b0), 0.003, 0.997) * h) / 2048]; }, plain = () => on('plain', 0, 0);

// ---- head ----
const pair = f => (x, y, z) => f(Math.abs(x), y, z);
const skull = blend(0.03, egg(0, 1.648, 0.026, 0.081, 0.088, 0.1), egg(0, 1.592, -0.01, 0.083, 0.07, 0.078), pair(egg(0.044, 1.58, -0.034, 0.043, 0.04, 0.042)), egg(0, 1.531, -0.044, 0.044, 0.027, 0.036), egg(0, 1.531, 0, 0.06, 0.032, 0.055), pair(egg(0.03, 1.647, -0.052, 0.032, 0.013, 0.026)));
const face = blend(0.012, carve(skull, pair(egg(0.036, 1.624, -0.101, 0.021, 0.0125, 0.021)), 0.014), egg(0, 1.5555, -0.069, 0.03, 0.0135, 0.0165)); // eyes set in, lips forward
const nose = blend(0.009, limb([0, 1.63, -0.07], [0, 1.6, -0.0845], 0.0075, 0.011), ball(0, 1.5945, -0.0865, 0.0145), pair(ball(0.016, 1.5915, -0.0785, 0.0105)));
const ear = blend(0.008, carve(egg(0.088, 1.606, 0.03, 0.011, 0.031, 0.02), egg(0.098, 1.609, 0.026, 0.009, 0.02, 0.012), 0.005), egg(0.084, 1.584, 0.022, 0.009, 0.012, 0.01));
const neck = blend(0.03, limb([0, 1.4, 0.052], [0, 1.545, 0.036], 0.074, 0.069), egg(0, 1.405, 0.03, 0.115, 0.045, 0.062));
const headShape = (x, y, z) => { let d = soft(face(x, y, z), nose(x, y, z), 0.012); d = soft(d, ear(Math.abs(x), y, z), 0.008); d = soft(d, neck(x, y, z), 0.03); return Math.max(d, 1.395 - y); };
const hairline = (x, z) => { const s = Math.abs(x); return 1.691 - 0.009 * ease(0.035, 0.065, s) - 0.045 * ease(-0.045, -0.012, z) - 0.075 * ease(0.03, 0.09, z); };
const headColour = (x, y, z) => { const e = hairline(x, z), fade = ease(e - 0.02, e + 0.012, y) * ease(-0.05, -0.025, z) * ease(0.001, 0.007, ear(Math.abs(x), y, z)); return mix(WHITE, HAIR.map((v, i) => v / SKIN[i]), 0.85 * fade); };
// short at the sides, longer on top and swept up and across from the parting on his left
const strand = (x, y, z) => { const c = x * 0.8 - z * 0.55 + (y - 1.7) * 0.5 + 0.006 * Math.sin(z * 38 + x * 20); return 0.0021 * Math.sin(c * 150) + 0.0012 * Math.sin(c * 390 + 1) + 0.005 * Math.exp(-(((x + 0.05 + 0.1 * (z - 0.03)) / 0.0055) ** 2)) * ease(0.1, 0.04, z); }; // locks, and the parting
const cap = egg(0, 1.65, 0.028, 0.0845, 0.0925, 0.1045), top = blend(0.045, egg(0.004, 1.697, 0.014, 0.078, 0.056, 0.092), egg(0.01, 1.715, -0.034, 0.057, 0.035, 0.048));
const hairShape = (x, y, z) => { const high = ease(1.665, 1.71, y) * ease(0.074, 0.05, x), d = soft(cap(x, y, z), top(x, y, z) + strand(x, y, z) * high, 0.012); return -soft(-d, y - hairline(x, z) - 0.002 * Math.sin(x * 160), 0.008); };
const hairColour = (x, y, z) => mix(HAIR, rgb('#2b2421'), 0.5 * ease(0.0004, 0.002, -strand(x, y, z)) * ease(1.67, 1.71, y));

// ---- T-shirt and arms ----
const HEM = 0.825, trunk = column([[0.8, 0.2, -0.166, 0.16], [0.87, 0.208, -0.182, 0.162], [0.96, 0.213, -0.191, 0.158], [1.06, 0.21, -0.185, 0.151], [1.16, 0.206, -0.168, 0.151], [1.26, 0.207, -0.152, 0.157], [1.33, 0.197, -0.124, 0.157], [1.385, 0.168, -0.088, 0.15], [1.425, 0.131, -0.058, 0.138], [1.455, 0.102, -0.04, 0.125], [1.485, 0.083, -0.028, 0.114], [1.5, 0.077, -0.024, 0.11]]);
const folds = (x, y, z) => 0.0028 * ease(1.1, 0.88, y) * Math.sin(Math.atan2(x, z) * 9 + 2.4 * Math.sin(y * 17)) + 0.0026 * Math.sin(y * 52 + Math.abs(x) * 38) * ease(0.09, 0.19, Math.abs(x)) * ease(1.02, 1.1, y) * ease(1.34, 1.25, y);
const A = SIDE.arm, E = SIDE.fore, H = SIDE.hand, len = Math.hypot(...E.map((v, i) => v - A[i])), dir = E.map((v, i) => (v - A[i]) / len), along = (x, y, z) => (x - A[0]) * dir[0] + (y - A[1]) * dir[1] + (z - A[2]) * dir[2], END = len * 0.74, to = t => A.map((v, i) => v + dir[i] * t);
const sleeveOut = limb(to(0), to(len), 0.07, 0.076), sleeve = (x, y, z) => { const t = along(x, y, z), d = sleeveOut(x, y, z) + 0.0022 * Math.sin(t * 75 + z * 30) * ease(0.03, 0.09, t) + 0.0012 * ease(END - 0.02, END - 0.023, t); return -soft(-d, END - t, 0.006); };
const body = (x, y, z) => trunk(x, y, z) + folds(x, y, z);
const cut = (y, z) => y - 1.452 - (z - 0.036) * 0.42; // the neckline: lower in front
const collarShape = (x, y, z) => -soft(-(Math.abs(cut(y, z) + 0.004) - 0.0085), 0.0055 - Math.abs(trunk(x, y, z)), 0.004);
const shirtShape = (x, y, z) => { const d = soft(body(x, y, z), sleeve(Math.abs(x), y, z), 0.035); return Math.max(-soft(-d, y - HEM - 0.004 * Math.sin(Math.atan2(x, z) * 5), 0.008), cut(y, z)); };
const shirtColour = (x, y, z) => { const s = Math.abs(x), t = along(s, y, z), seam = Math.max(ease(0.004, 0.0015, Math.abs(y - HEM - 0.022)), s > 0.2 ? ease(0.004, 0.0015, Math.abs(t - END + 0.022)) : 0); return mix(mix(SHIRT, rgb('#3e4249'), 0.5 * ease(1.2, 1.42, y)), rgb('#1d1f23'), 0.6 * seam); };
const armShape = (f => (x, y, z) => Math.max(f(x, y, z), END - 0.03 - along(x, y, z), 0.862 - y))(blend(0.03, limb(to(END - 0.05), E, 0.055, 0.047), limb(E, [H[0], H[1], 0.001], 0.047, 0.0265), limb(E, [H[0], H[1], 0.0175], 0.047, 0.0265), egg(0.297, 1.045, 0.036, 0.05, 0.08, 0.051)));

// ---- jeans: loose and straight, bunched a little over the shoes ----
const leg = column([[0.06, 0.074, -0.05, 0.12], [0.12, 0.074, -0.044, 0.122], [0.26, 0.078, -0.044, 0.128], [0.44, 0.087, -0.062, 0.127], [0.6, 0.098, -0.092, 0.127], [0.74, 0.106, -0.122, 0.14], [0.86, 0.106, -0.14, 0.148]]), seat = column([[0.76, 0.186, -0.13, 0.146], [0.84, 0.192, -0.15, 0.148], [0.92, 0.19, -0.155, 0.145]]);
const jeans = (x, y, z) => { const s = Math.abs(x), c = 0.119 - 0.019 * ease(0.1, 0.75, y), crease = 0.0045 * Math.sin(y * 88 + z * 16 + 1.5 * Math.sin(z * 30)) * ease(0.24, 0.09, y) + 0.003 * Math.sin(y * 58 + (z + s) * 26) * ease(0.34, 0.42, y) * ease(0.56, 0.47, y) + 0.003 * Math.sin(y * 45 - s * 60) * ease(0.64, 0.74, y); return soft(leg(s - c, y, z) + crease, seat(x, y, z), 0.03) + 0.022 * ease(0.81, 0.86, y); };

// ---- shoes ----
const inRow = (x, z) => x - 0.119 - 0.016 * ease(0.06, -0.17, z); // they point outwards a little
const upper = blend(0.03, egg(0, 0.04, -0.112, 0.045, 0.04, 0.069), egg(0, 0.052, -0.035, 0.042, 0.056, 0.08), egg(0, 0.055, 0.068, 0.0405, 0.062, 0.052), limb([0, 0.07, 0.046], [0, 0.128, 0.056], 0.045, 0.043));
const plan = (x, z) => soft(limb([0, 0, -0.123], [0, 0, -0.06], 0.052, 0.049)(x, 0, z), limb([0, 0, -0.06], [0, 0, 0.076], 0.047, 0.046)(x, 0, z), 0.02);
const shoe = (x, y, z) => { x = inRow(x, z); const lift = 0.012 * ease(-0.11, -0.19, z), sole = -soft(-plan(x, z), 0.016 - Math.abs(y - 0.016 - lift), 0.008), d = Math.max(upper(x, y, z), 0.012 + lift - y) - 0.0035 * ease(0.03, 0.022, Math.abs(x)) * Math.max(0, Math.sin((z + 0.085) * 370)) * ease(-0.09, -0.082, z) * ease(-0.002, -0.012, z) * ease(0.06, 0.07, y); return soft(d, sole, 0.004); };

// ---- backpack ----
const box = (cx, cy, cz, a, b, c, r) => (x, y, z) => { x = Math.abs(x - cx) - a + r; y = Math.abs(y - cy) - b + r; z = Math.abs(z - cz) - c + r; return Math.hypot(Math.max(x, 0), Math.max(y, 0), Math.max(z, 0)) + Math.min(Math.max(x, y, z), 0) - r; };
const packBody = blend(0.02, box(0, 1.2, 0.215, 0.15, 0.225, 0.075, 0.06), box(0, 1.11, 0.285, 0.12, 0.115, 0.035, 0.032)), zip = (x, y, z) => Math.abs(z - 0.235 - 0.02 * ease(1.3, 1.1, y)) - 0.0035;
const packShape = (x, y, z) => { let d = packBody(x, y, z) + 0.003 * ease(0.003, 0, zip(x, y, z)) * ease(1.05, 1.1, y); d = soft(d, pair(box(0.153, 1.075, 0.215, 0.014, 0.08, 0.05, 0.013))(x, y, z), 0.01); return soft(d, blend(0.004, pair(limb([0.03, 1.415, 0.18], [0.025, 1.452, 0.185], 0.007)), limb([-0.025, 1.452, 0.185], [0.025, 1.452, 0.185], 0.007))(x, y, z), 0.006); };
const packColour = (x, y, z) => { const s = Math.abs(x); if (zip(x, y, z) < 0.003 && y > 1.05) return GREY; if (z > 0.3 && Math.abs(y - 1.19) < 0.006 && s < 0.1) return GREY; if (z > 0.3 && Math.abs(y - 1.125) < 0.013 && s < 0.03) return rgb('#80848b'); return s > 0.155 && y < 1.15 ? rgb('#26282c') : PACK; };
const WAY = [[0.1, 1.4, 0.16], [0.112, 1.44, 0.09], [0.118, 1.42, 0.0], [0.122, 1.35, -0.09], [0.13, 1.25, -0.14], [0.148, 1.15, -0.15], [0.18, 1.08, -0.11], [0.205, 1.03, -0.02], [0.19, 1.0, 0.09], [0.14, 0.99, 0.17]], band = blend(0.01, ...WAY.slice(1).map((p, i) => limb(WAY[i], p, i > 4 ? 0.015 : 0.031, i > 3 ? 0.015 : 0.031)));
const strapShape = (x, y, z) => { const b = body(x, y, z); return -soft(-band(Math.abs(x), y, z), Math.min(0.012 - b, b + 0.02), 0.005); };

// ---- what follows which bone ----
const add = (w, b, v) => { if (v > 0.002) w[ix[b]] = (w[ix[b]] ?? 0) + v; };
const trunkW = (w, x, y, k, z) => { const chest = ease(0.9, 1.18, y), low = ease(0.88, 0.72, y), l = ease(0.02, -0.02, x); add(w, 'chest', k * chest); add(w, 'hips', k * (1 - chest) * (1 - low)); add(w, 'thighL', k * (1 - chest) * low * l); add(w, 'thighR', k * (1 - chest) * low * (1 - l)); };
const armW = (w, x, y, z, k) => { const s = x < 0 ? 'L' : 'R', el = ease(1.145, 1.055, y - 0.25 * (Math.abs(x) - 0.283)), wr = ease(0.912, 0.857, y); add(w, 'arm' + s, k * (1 - el)); add(w, 'fore' + s, k * el * (1 - wr)); add(w, 'hand' + s, k * el * wr); };
const W = {
  head: (w, x, y, z) => { const h = ease(1.475, 1.55, y - 0.12 * z); add(w, 'head', h); add(w, 'chest', 1 - h); }, hair: w => add(w, 'head', 1),
  shirt: (w, x, y, z) => { const k = ease(-0.035, 0.035, trunk(x, y, z) - sleeveOut(Math.abs(x), y, z)); armW(w, x, y, z, k); trunkW(w, x, y, 1 - k, z); }, arm: (w, x, y, z) => armW(w, x, y, z, 1),
  jeans: (w, x, y) => { const l = ease(0.02, -0.02, x), kn = ease(0.5, 0.37, y); for (const [s, k] of [['L', l], ['R', 1 - l]]) { const low = ease(0.88, 0.72, y); add(w, 'thigh' + s, k * low * (1 - kn)); add(w, 'shin' + s, k * kn); if (s === 'L') add(w, 'hips', 1 - low); } },
  shoe: (w, x) => add(w, x < 0 ? 'footL' : 'footR', 1), sock: (w, x, y) => { const s = x < 0 ? 'L' : 'R', a = ease(0.15, 0.1, y); add(w, 'foot' + s, a); add(w, 'shin' + s, 1 - a); },
  pack: w => add(w, 'chest', 1), strap: (w, x, y, z) => trunkW(w, x, y, 1, z),
};
let moving = null; const out = { p: [], n: [], u: [], c: [], si: [], sw: [], i: [] };
function put(P, N, I, colour, uv, weigh, flip = 1) {
  { const at = new Map(), p = [], n = []; I = Array.from(I, v => { if (!at.has(v)) { at.set(v, at.size); for (let k = 0; k < 3; k++) { p.push(P[v * 3 + k]); n.push(N[v * 3 + k]); } } return at.get(v); }); P = p; N = n; } // only the points in use
  const base = out.p.length / 3; for (let v = 0; v < P.length; v += 3) { const p = [P[v] * flip, P[v + 1], P[v + 2]], w = {}, at = moving ? moving(p) : p; weigh(w, ...at); const list = Object.entries(w).sort((a, b) => b[1] - a[1]).slice(0, 4), sum = list.reduce((a, b) => a + b[1], 0), q = list.map(e => Math.round(e[1] / sum * 255)); q[0] += 255 - q.reduce((a, b) => a + b, 0); while (q.length < 4) { q.push(0); list.push([0]); } out.p.push(...at); out.n.push(N[v] * flip, N[v + 1], N[v + 2]); out.c.push(...colour(...p)); out.u.push(...uv(...p)); out.si.push(...list.map(e => +e[0])); out.sw.push(...q); }
  for (let t = 0; t < I.length; t += 3) out.i.push(I[t] + base, I[t + (flip < 0 ? 2 : 1)] + base, I[t + (flip < 0 ? 1 : 2)] + base);
}
const BIG = 1.1, moved = { head: 1, nape: 1, hair: 1 }, place = p => [p[0] * BIG, 1.46 + (p[1] - 1.46) * BIG - 0.022, 0.035 + (p[2] - 0.035) * BIG]; // the head: a size larger than sculpted, and low on the shoulders
await M.ready;
function make(name, f, lo, hi, h, share, colour, uv = plain, weigh = W[name], both = false, pick = null) { // share: how many of the triangles stay
  const g = sculpt(f, [lo, hi], h), a = g.attributes; if (pick) { const I = [], Z = a.position; for (let i = 0; i < g.index.count; i += 3) { const t = [0, 1, 2].map(k => g.index.getX(i + k)); if (pick(t.reduce((q, v) => q + Z.getZ(v), 0) / 3)) I.push(...t); } g.setIndex(I); }
  const seen = Float32Array.from({ length: a.position.count * 6 }, (_, k) => { const v = Math.floor(k / 6), j = k % 6; return j < 3 ? a.normal.array[v * 3 + j] : colour(...[0, 1, 2].map(q => a.position.array[v * 3 + q]))[j - 3]; });
  g.setIndex(Array.from(M.simplifyWithAttributes(Uint32Array.from(g.index.array), a.position.array, 3, seen, 6, [0.3, 0.3, 0.3, 0.6, 0.6, 0.6], null, Math.round(g.index.count * share / 3) * 3, 1, pick ? ['LockBorder'] : [])[0])); if (moved[name]) moving = place; put(a.position.array, a.normal.array, g.index.array, colour, uv, weigh); if (both) put(a.position.array, a.normal.array, g.index.array, colour, uv, weigh, -1); moving = null; console.log(name, g.index.count / 3 * (both ? 2 : 1)); }
make('head', headShape, [-0.12, 1.4, -0.13], [0.12, 1.76, 0.15], 0.0048, 0.34, headColour, (x, y) => on('face', x, y), W.head, false, z => z < 0.015); // the picture is on the front only
make('nape', headShape, [-0.12, 1.4, -0.13], [0.12, 1.76, 0.15], 0.0048, 0.2, (...p) => headColour(...p).map((v, i) => v * SKIN[i]), plain, W.head, false, z => z >= 0.015);
make('hair', hairShape, [-0.11, 1.53, -0.11], [0.11, 1.78, 0.15], 0.0036, 0.3, hairColour);
make('shirt', shirtShape, [-0.4, 0.79, -0.23], [0.4, 1.52, 0.2], 0.0085, 0.14, shirtColour);
make('collar', collarShape, [-0.16, 1.38, -0.12], [0.16, 1.52, 0.17], 0.004, 0.14, () => rgb('#2b2e33'), plain, W.head);
make('arm', armShape, [0.13, 0.87, -0.06], [0.38, 1.42, 0.14], 0.009, 0.4, () => SKIN, plain, W.arm, true);
make('jeans', (x, y, z) => Math.max(jeans(x, y, z), y - 0.9), [-0.24, 0.045, -0.19], [0.24, 0.93, 0.19], 0.0095, 0.2, () => WHITE, (x, y) => on('denim', x, y));
make('shoe', shoe, [0.05, -0.01, -0.21], [0.21, 0.19, 0.15], 0.0045, 0.17, () => WHITE, (x, y, z) => on('shoe', z, y), W.shoe, true);
make('sock', limb([0.119, 0.11, 0.05], [0.119, 0.2, 0.045], 0.039, 0.042), [0.06, 0.05, -0.02], [0.18, 0.26, 0.12], 0.015, 0.6, () => SOCK, plain, W.sock, true);
{ const h = JSON.parse(fs.readFileSync(new URL('./man-hands.json', import.meta.url))), P = h.position.map((v, i) => i % 3 ? v : v + 0.03); for (const k of [1, -1]) { let v = 0; const grips = [...new Set(h.index)].map(i => h.grip[i]); put(P, h.normal, h.index, () => SKIN, plain, (w, x, y) => { const g = grips[v++], s = x < 0 ? 'L' : 'R', wr = ease(0.912, 0.857, y); add(w, 'grip' + s, wr * g); add(w, 'hand' + s, wr * (1 - g)); add(w, 'fore' + s, 1 - wr); }, k); } }
const packFrom = out.i.length; // the backpack comes last, so that it can be taken off
make('pack', packShape, [-0.2, 0.95, 0.1], [0.2, 1.49, 0.35], 0.0075, 0.2, packColour);
make('strap', strapShape, [-0.27, 0.94, -0.22], [0.27, 1.5, 0.21], 0.0065, 0.18, () => PACK);

// ---- written in the same way as the other people ----
let lo = 9, hi = -9; for (let i = 1; i < out.p.length; i += 3) { lo = Math.min(lo, out.p[i]); hi = Math.max(hi, out.p[i]); } console.log('from', lo, 'to', hi, 'points', out.p.length / 3, 'triangles', out.i.length / 3); if (out.p.length / 3 > 65535) throw Error('too many points');
const TALL = 1.76, k = TALL / (hi - lo), b64 = (T, a) => Buffer.from(T.from(a).buffer).toString('base64'), high = (v, i) => i % 3 === 1 ? (v - lo) * k : v;
fs.writeFileSync(new URL('../src/man/shape.js', import.meta.url), '// Made by tools/sculpt-man.mjs; positions are in units of 2 m / 32767\nexport default ' + JSON.stringify({ tall: TALL, bones: BONES, parents: UP, joints: Object.fromEntries(BONES.map(b => [b, J[b].map((v, i) => +high(v, i).toFixed(4))])), position: b64(Int16Array, out.p.map((v, i) => Math.round(high(v, i) / 2 * 32767))), normal: b64(Int8Array, out.n.map(v => Math.round(v * 127))), uv: b64(Uint16Array, out.u.map(v => Math.round(v * 65535))), color: b64(Uint8Array, out.c.map(v => Math.round(clamp(Math.sqrt(v)) * 255))), pack: packFrom, skinIndex: b64(Uint8Array, out.si), skinWeight: b64(Uint8Array, out.sw), index: b64(Uint16Array, out.i) }) + ';\n');
