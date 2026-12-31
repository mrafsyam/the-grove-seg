// Makes the grown-up: the body of tools/man-body.json (from "A-pose male character", mint.gg/free-3d-models/a-pose-male-character, CC0; see
// tools/pack-man-body.py) in a charcoal T-shirt and blue jeans, with a head, black trainers and a black backpack that are sculpted here.
// Writes src/man/shape.js. The pictures on him are painted by tools/paint-man.py, which has the same TILES.
// Usage: npm i --no-save meshoptimizer && node tools/sculpt-man.mjs && python3 tools/paint-man.py
import fs from 'node:fs';
import * as THREE from 'three';
import { MeshoptSimplifier as M } from 'meshoptimizer';
import { ball, blend, carve, clamp, column, ease, egg, limb, sculpt, settle, soft } from '../src/sculpt.js';

// Metres, facing -z, feet at 0. Everything is made for the right side (x > 0) and mirrored.
const BONES = ['hips', 'chest', 'head'], UP = { chest: 'hips', head: 'chest' }, J = { hips: [0, 0.8805, 0.0093], chest: [0, 1.0008, 0.0185], head: [0, 1.5096, 0.0463] };
const TURN = { arm: -8 * Math.PI / 180, fore: -13 * Math.PI / 180 }, FROM = { arm: [0.19, 1.385, 0.058], fore: [0.299, 1.13, 0.066], hand: [0.388, 0.947, 0.041], grip: [0.411, 0.86, 0.022] }; // the model holds its arms out; here they are let down
const swung = ([x, y, z], [cx, cy], a) => [cx + (x - cx) * Math.cos(a) - (y - cy) * Math.sin(a), cy + (x - cx) * Math.sin(a) + (y - cy) * Math.cos(a), z], plus = (a, b, c) => a.map((v, i) => v + b[i] - c[i]);
const ELBOW = swung(FROM.fore, FROM.arm, TURN.arm), lower = p => plus(swung(p, FROM.fore, TURN.fore), ELBOW, FROM.fore);
const SIDE = { arm: FROM.arm, fore: ELBOW, hand: lower(FROM.hand), grip: lower(FROM.grip), thigh: [0.1, 0.835, 0.02], shin: [0.115, 0.475, 0.034], foot: [0.131, 0.1034, 0.066] }, OVER = { arm: 'chest', fore: 'arm', hand: 'fore', grip: 'hand', thigh: 'hips', shin: 'thigh', foot: 'shin' };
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
const neck = blend(0.03, limb([0, 1.4, 0.042], [0, 1.545, 0.036], 0.07, 0.069), egg(0, 1.42, 0.03, 0.07, 0.03, 0.05));
const headShape = (x, y, z) => { let d = soft(face(x, y, z), nose(x, y, z), 0.012); d = soft(d, ear(Math.abs(x), y, z), 0.008); d = soft(d, neck(x, y, z), 0.03); return Math.max(d, 1.452 + Math.max(0, z - 0.03) * 0.3 - y); }; // below that, the neck is the model's
const hairline = (x, z) => { const s = Math.abs(x); return 1.691 - 0.009 * ease(0.035, 0.065, s) - 0.045 * ease(-0.045, -0.012, z) - 0.075 * ease(0.03, 0.09, z); };
const headColour = (x, y, z) => { const e = hairline(x, z), fade = ease(e - 0.02, e + 0.012, y) * ease(-0.05, -0.025, z) * ease(0.001, 0.007, ear(Math.abs(x), y, z)); return mix(WHITE, HAIR.map((v, i) => v / SKIN[i]), 0.85 * fade); };
// short at the sides, longer on top and swept up and across from the parting on his left
const strand = (x, y, z) => { const c = x * 0.8 - z * 0.55 + (y - 1.7) * 0.5 + 0.006 * Math.sin(z * 38 + x * 20); return 0.0021 * Math.sin(c * 150) + 0.0012 * Math.sin(c * 390 + 1) + 0.005 * Math.exp(-(((x + 0.05 + 0.1 * (z - 0.03)) / 0.0055) ** 2)) * ease(0.1, 0.04, z); }; // locks, and the parting
const cap = egg(0, 1.65, 0.028, 0.0845, 0.0925, 0.1045), top = blend(0.045, egg(0.004, 1.697, 0.014, 0.078, 0.056, 0.092), egg(0.01, 1.715, -0.034, 0.057, 0.035, 0.048));
const hairShape = (x, y, z) => { const high = ease(1.665, 1.71, y) * ease(0.074, 0.05, x), d = soft(cap(x, y, z), top(x, y, z) + strand(x, y, z) * high, 0.012); return -soft(-d, y - hairline(x, z) - 0.002 * Math.sin(x * 160), 0.008); };
const hairColour = (x, y, z) => mix(HAIR, rgb('#2b2421'), 0.5 * ease(0.0004, 0.002, -strand(x, y, z)) * ease(1.67, 1.71, y));

// ---- the body: read from the model ----
const raw = (t, T) => { const b = Buffer.from(t, 'base64'); return Array.from(new T(b.buffer.slice(b.byteOffset, b.byteOffset + b.length))); }, [SHIRT_, SKIN_, JEANS_] = JSON.parse(fs.readFileSync(new URL('./man-body.json', import.meta.url))).parts.map(q => ({ P: raw(q.position, Int16Array).map(v => v * 2 / 32767), N: raw(q.normal, Int8Array).map(v => v / 127), I: raw(q.index, Uint16Array) }));
const edgeOf = ({ I }) => { const n = new Map(); for (let t = 0; t < I.length; t += 3) for (let k = 0; k < 3; k++) { const a = I[t + k], b = I[t + (k + 1) % 3], key = Math.min(a, b) * 65536 + Math.max(a, b); n.set(key, (n.get(key) ?? 0) + 1); } const e = new Set(); for (const [k, v] of n) if (v === 1) { e.add(k % 65536); e.add(Math.floor(k / 65536)); } return e; };
// How far a point is from the shirt, negative inside: from the nearest few of its points
const NEAR = 0.04, bins = new Map(), bin = (x, y, z) => `${Math.floor(x / NEAR)},${Math.floor(y / NEAR)},${Math.floor(z / NEAR)}`; for (let i = 0; i < SHIRT_.P.length; i += 3) { const k = bin(...SHIRT_.P.slice(i, i + 3)); bins.get(k)?.push(i) ?? bins.set(k, [i]); }
const body = (x, y, z) => { let s = 0, w = 0; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) for (const i of bins.get(bin(x + a * NEAR, y + b * NEAR, z + c * NEAR)) ?? []) { const { P, N } = SHIRT_, X = x - P[i], Y = y - P[i + 1], Z = z - P[i + 2], q = Math.exp(-(X * X + Y * Y + Z * Z) / 0.00016); s += q * (X * N[i] + Y * N[i + 1] + Z * N[i + 2]); w += q; } return w > 1e-9 ? s / w : 0.05; };

// ---- shoes ----
const inRow = (x, z) => x - 0.131 - 0.016 * ease(0.06, -0.17, z); // they point outwards a little
const upper = blend(0.03, egg(0, 0.04, -0.112, 0.045, 0.04, 0.069), egg(0, 0.052, -0.035, 0.042, 0.056, 0.08), egg(0, 0.055, 0.068, 0.0405, 0.062, 0.052), limb([0, 0.07, 0.046], [0, 0.128, 0.056], 0.045, 0.043));
const plan = (x, z) => soft(limb([0, 0, -0.123], [0, 0, -0.06], 0.052, 0.049)(x, 0, z), limb([0, 0, -0.06], [0, 0, 0.076], 0.047, 0.046)(x, 0, z), 0.02);
const shoe = (x, y, z) => { z -= 0.01; x = inRow(x, z); const lift = 0.012 * ease(-0.11, -0.19, z), sole = -soft(-plan(x, z), 0.016 - Math.abs(y - 0.016 - lift), 0.008), d = Math.max(upper(x, y, z), 0.012 + lift - y) - 0.0035 * ease(0.03, 0.022, Math.abs(x)) * Math.max(0, Math.sin((z + 0.085) * 370)) * ease(-0.09, -0.082, z) * ease(-0.002, -0.012, z) * ease(0.06, 0.07, y); return soft(d, sole, 0.004); };

// ---- backpack ----
const box = (cx, cy, cz, a, b, c, r) => (x, y, z) => { x = Math.abs(x - cx) - a + r; y = Math.abs(y - cy) - b + r; z = Math.abs(z - cz) - c + r; return Math.hypot(Math.max(x, 0), Math.max(y, 0), Math.max(z, 0)) + Math.min(Math.max(x, y, z), 0) - r; };
const packBody = blend(0.02, box(0, 1.2, 0.215, 0.15, 0.225, 0.075, 0.06), box(0, 1.11, 0.285, 0.12, 0.115, 0.035, 0.032)), zip = (x, y, z) => Math.abs(z - 0.235 - 0.02 * ease(1.3, 1.1, y)) - 0.0035;
const packShape = (x, y, z) => { let d = packBody(x, y, z) + 0.003 * ease(0.003, 0, zip(x, y, z)) * ease(1.05, 1.1, y); d = soft(d, pair(box(0.153, 1.075, 0.215, 0.014, 0.08, 0.05, 0.013))(x, y, z), 0.01); return soft(d, blend(0.004, pair(limb([0.03, 1.415, 0.18], [0.025, 1.452, 0.185], 0.007)), limb([-0.025, 1.452, 0.185], [0.025, 1.452, 0.185], 0.007))(x, y, z), 0.006); };
const packColour = (x, y, z) => { const s = Math.abs(x); if (zip(x, y, z) < 0.003 && y > 1.05) return GREY; if (z > 0.3 && Math.abs(y - 1.19) < 0.006 && s < 0.1) return GREY; if (z > 0.3 && Math.abs(y - 1.125) < 0.013 && s < 0.03) return rgb('#80848b'); return s > 0.155 && y < 1.15 ? rgb('#26282c') : PACK; };
const WAY_ = [[0.1, 1.4, 0.16], [0.112, 1.44, 0.09], [0.118, 1.42, 0.0], [0.122, 1.35, -0.09], [0.125, 1.25, -0.115], [0.135, 1.15, -0.1], [0.16, 1.08, -0.07], [0.18, 1.03, 0], [0.19, 1.0, 0.09], [0.14, 0.99, 0.17]], WAY = WAY_.slice(1).flatMap((q, i) => [0, 1, 2, 3].map(k => WAY_[i].map((v, d) => v + (q[d] - v) * k / 4))).concat([WAY_.at(-1)]).map(p => settle(body, p, 0.002, 8)), band = blend(0.01, ...WAY.slice(1).map((p, i) => limb(WAY[i], p, 0.031 - 0.016 * ease(16, 20, i), 0.031 - 0.016 * ease(16, 20, i + 1))));
const strapShape = (x, y, z) => { const b = body(x, y, z); return -soft(-band(Math.abs(x), y, z), Math.min(0.012 - b, b + 0.02), 0.005); };

// ---- what follows which bone ----
const add = (w, b, v) => { if (v > 0.002) w[ix[b]] = (w[ix[b]] ?? 0) + v; };
const trunkW = (w, x, y, k, z) => { const chest = ease(0.9, 1.18, y), low = ease(0.88, 0.72, y), l = ease(0.02, -0.02, x); add(w, 'chest', k * chest); add(w, 'hips', k * (1 - chest) * (1 - low)); add(w, 'thighL', k * (1 - chest) * low * l); add(w, 'thighR', k * (1 - chest) * low * (1 - l)); };
const SA = FROM.arm, L1 = Math.hypot(...plus(FROM.fore, [0, 0, 0], SA)), U1 = plus(FROM.fore, [0, 0, 0], SA).map(v => v / L1), L2 = Math.hypot(...plus(FROM.hand, [0, 0, 0], FROM.fore)), U2 = plus(FROM.hand, [0, 0, 0], FROM.fore).map(v => v / L2), dot = (p, o, u) => (p[0] - o[0]) * u[0] + (p[1] - o[1]) * u[1] + (p[2] - o[2]) * u[2];
// In the model's own pose. How much a point of the shirt belongs to the arm; and which part of the arm it is
const isArm = p => { const t = dot(p, SA, U1), off = Math.hypot(...p.map((v, i) => v - SA[i] - U1[i] * t)); return ease(-0.035, 0.075, t) * ease(0.125, 0.075, off); };
const armW = (w, x, y, z, k) => { const s = x < 0 ? 'L' : 'R', p = [Math.abs(x), y, z], el = ease(-0.05, 0.05, dot(p, FROM.fore, U1)), wr = ease(-0.03, 0.03, dot(p, FROM.hand, U2)), gr = ease(-0.012, 0.03, dot(p, FROM.grip, U2)); add(w, 'arm' + s, k * (1 - el)); add(w, 'fore' + s, k * el * (1 - wr)); add(w, 'hand' + s, k * el * wr * (1 - gr)); add(w, 'grip' + s, k * el * wr * gr); };
const W = {
  head: (w, x, y, z) => { const h = ease(1.475, 1.55, y - 0.12 * z); add(w, 'head', h); add(w, 'chest', 1 - h); }, hair: w => add(w, 'head', 1),
  jeans: (w, x, y) => { const l = ease(0.02, -0.02, x), kn = ease(0.54, 0.41, y); for (const [s, k] of [['L', l], ['R', 1 - l]]) { const low = ease(0.88, 0.72, y); add(w, 'thigh' + s, k * low * (1 - kn)); add(w, 'shin' + s, k * kn); if (s === 'L') add(w, 'hips', 1 - low); } },
  shoe: (w, x) => add(w, x < 0 ? 'footL' : 'footR', 1), sock: (w, x, y) => { const s = x < 0 ? 'L' : 'R', a = ease(0.15, 0.1, y); add(w, 'foot' + s, a); add(w, 'shin' + s, 1 - a); },
  pack: w => add(w, 'chest', 1), strap: (w, x, y, z) => trunkW(w, x, y, 1, z),
};
// One part of the model: weighed, evened out, arms let down, fewer triangles
function dress(name, { P, N, I }, share, colour, uv, weigh, even = 0) {
  const n = P.length / 3, pt = i => P.slice(i * 3, i * 3 + 3); let w = Array.from({ length: n }, (_, i) => { const o = {}; weigh(o, ...pt(i)); return o; }); const next = Array.from({ length: n }, () => new Set()); for (let t = 0; t < I.length; t += 3) for (let a = 0; a < 3; a++) { next[I[t + a]].add(I[t + (a + 1) % 3]); next[I[t + (a + 1) % 3]].add(I[t + a]); }
  for (let r = 0; r < even; r++) w = w.map((o, i) => { const q = {}, all = [...next[i]]; for (const b in o) q[b] = o[b] * 0.5; for (const j of all) for (const b in w[j]) q[b] = (q[b] ?? 0) + w[j][b] * 0.5 / all.length; return q; });
  const p2 = [], n2 = []; for (let i = 0; i < n; i++) { let sum = 0; const p = pt(i), m = N.slice(i * 3, i * 3 + 3), o = [0, 0, 0], q = [0, 0, 0], k = p[0] < 0 ? -1 : 1, R = v => [v[0] * k, v[1], v[2]]; for (const b in w[i]) { const v = w[i][b], bone = BONES[b]; sum += v; const at = /^arm/.test(bone) ? R(swung(R(p), FROM.arm, TURN.arm)) : /^(fore|hand|grip)/.test(bone) ? R(lower(R(p))) : p, a = /^arm/.test(bone) ? TURN.arm : /^(fore|hand|grip)/.test(bone) ? TURN.fore : 0, nn = R(swung(R(m), [0, 0], a)); for (let d = 0; d < 3; d++) { o[d] += v * at[d]; q[d] += v * nn[d]; } } const l = Math.hypot(...q); p2.push(...o.map(v => v / sum)); n2.push(...q.map(v => v / l)); }
  const edge = edgeOf({ I }), tone = Array.from({ length: n }, (_, i) => colour(...pt(i), edge.has(i))), few = Array.from(M.simplifyWithAttributes(Uint32Array.from(I), Float32Array.from(p2), 3, Float32Array.from({ length: n * 3 }, (_, i) => n2[i]), 3, [0.4, 0.4, 0.4], null, Math.round(I.length * share / 3) * 3, 1, ['LockBorder'])[0]);
  const used = [...new Set(few)]; let v = 0; put(p2, n2, few, () => tone[used[v - 1]], (...p) => uv(...p), o => Object.assign(o, w[used[v++]])); console.log(name, few.length / 3);
}
let moving = null; const out = { p: [], n: [], u: [], c: [], si: [], sw: [], i: [] };
function put(P, N, I, colour, uv, weigh, flip = 1) {
  { const at = new Map(), p = [], n = []; I = Array.from(I, v => { if (!at.has(v)) { at.set(v, at.size); for (let k = 0; k < 3; k++) { p.push(P[v * 3 + k]); n.push(N[v * 3 + k]); } } return at.get(v); }); P = p; N = n; } // only the points in use
  const base = out.p.length / 3; for (let v = 0; v < P.length; v += 3) { const p = [P[v] * flip, P[v + 1], P[v + 2]], w = {}, at = moving ? moving(p) : p; weigh(w, ...at); const list = Object.entries(w).sort((a, b) => b[1] - a[1]).slice(0, 4), sum = list.reduce((a, b) => a + b[1], 0), q = list.map(e => Math.round(e[1] / sum * 255)); q[0] += 255 - q.reduce((a, b) => a + b, 0); while (q.length < 4) { q.push(0); list.push([0]); } out.p.push(...at); out.n.push(N[v] * flip, N[v + 1], N[v + 2]); out.c.push(...colour(...p)); out.u.push(...uv(...p)); out.si.push(...list.map(e => +e[0])); out.sw.push(...q); }
  for (let t = 0; t < I.length; t += 3) out.i.push(I[t] + base, I[t + (flip < 0 ? 2 : 1)] + base, I[t + (flip < 0 ? 1 : 2)] + base);
}
const BIG = 1.04, moved = { head: 1, nape: 1, hair: 1 }, place = p => [p[0] * BIG, 1.46 + (p[1] - 1.46) * BIG - 0.006, 0.035 + (p[2] - 0.035) * BIG]; // the head: a little larger than sculpted
await M.ready;
function make(name, f, lo, hi, h, share, colour, uv = plain, weigh = W[name], both = false, pick = null) { // share: how many of the triangles stay
  const g = sculpt(f, [lo, hi], h), a = g.attributes; if (pick) { const I = [], Z = a.position; for (let i = 0; i < g.index.count; i += 3) { const t = [0, 1, 2].map(k => g.index.getX(i + k)); if (pick(t.reduce((q, v) => q + Z.getZ(v), 0) / 3)) I.push(...t); } g.setIndex(I); }
  const seen = Float32Array.from({ length: a.position.count * 6 }, (_, k) => { const v = Math.floor(k / 6), j = k % 6; return j < 3 ? a.normal.array[v * 3 + j] : colour(...[0, 1, 2].map(q => a.position.array[v * 3 + q]))[j - 3]; });
  g.setIndex(Array.from(M.simplifyWithAttributes(Uint32Array.from(g.index.array), a.position.array, 3, seen, 6, [0.3, 0.3, 0.3, 0.6, 0.6, 0.6], null, Math.round(g.index.count * share / 3) * 3, 1, pick ? ['LockBorder'] : [])[0])); if (moved[name]) moving = place; put(a.position.array, a.normal.array, g.index.array, colour, uv, weigh); if (both) put(a.position.array, a.normal.array, g.index.array, colour, uv, weigh, -1); moving = null; console.log(name, g.index.count / 3 * (both ? 2 : 1)); }
make('head', headShape, [-0.12, 1.4, -0.13], [0.12, 1.76, 0.15], 0.0048, 0.34, headColour, (x, y) => on('face', x, y), W.head, false, z => z < 0.015); // the picture is on the front only
make('nape', headShape, [-0.12, 1.4, -0.13], [0.12, 1.76, 0.15], 0.0048, 0.2, (...p) => headColour(...p).map((v, i) => v * SKIN[i]), plain, W.head, false, z => z >= 0.015);
make('hair', hairShape, [-0.11, 1.53, -0.11], [0.11, 1.78, 0.15], 0.0036, 0.3, hairColour);
dress('shirt', SHIRT_, 0.8, (x, y, z, edge) => edge ? rgb('#1f2125') : mix(SHIRT, rgb('#3e4249'), 0.5 * ease(1.2, 1.42, y)), plain, (w, x, y, z) => { const k = isArm([Math.abs(x), y, z]); armW(w, x, y, z, k); trunkW(w, x, y, 1 - k, z); }, 6);
dress('skin', SKIN_, 0.85, () => SKIN, plain, (w, x, y, z) => Math.abs(x) < 0.13 ? W.head(w, x, y, z) : armW(w, x, y, z, 1), 2);
const through = (y, list) => { let i = 0; while (i < list.length - 2 && y > list[i + 1][0]) i++; const [a, b] = [list[i], list[i + 1]], t = clamp((y - a[0]) / (b[0] - a[0])); return [1, 2].map(k => a[k] + (b[k] - a[k]) * t); };
const wrap = (x, y, z) => { const [cx, cz] = through(y, [[0.1, 0.129, 0.055], [0.3, 0.129, 0.063], [0.5, 0.115, 0.03], [0.7, 0.1, 0.017], [0.9, 0.09, 0.02]]); return on('denim', Math.sign(x) * (0.174 - 0.15 * Math.abs(Math.atan2(z - cz, Math.abs(x) - cx)) / Math.PI), y); }; // the cloth goes round each leg
dress('jeans', JEANS_, 0.6, () => WHITE, wrap, W.jeans, 4);
make('shoe', shoe, [0.05, -0.01, -0.21], [0.21, 0.19, 0.15], 0.0045, 0.17, () => WHITE, (x, y, z) => on('shoe', z, y), W.shoe, true);
make('sock', limb([0.131, 0.1, 0.062], [0.131, 0.2, 0.06], 0.039, 0.042), [0.07, 0.04, 0], [0.19, 0.26, 0.13], 0.015, 0.6, () => SOCK, plain, W.sock, true);
const packFrom = out.i.length; // the backpack comes last, so that it can be taken off
make('pack', packShape, [-0.2, 0.95, 0.1], [0.2, 1.49, 0.35], 0.0075, 0.2, packColour);
make('strap', strapShape, [-0.27, 0.94, -0.2], [0.27, 1.53, 0.22], 0.0065, 0.18, () => PACK);

// ---- written in the same way as the other people ----
let lo = 9, hi = -9; for (let i = 1; i < out.p.length; i += 3) { lo = Math.min(lo, out.p[i]); hi = Math.max(hi, out.p[i]); } console.log('from', lo, 'to', hi, 'points', out.p.length / 3, 'triangles', out.i.length / 3); if (out.p.length / 3 > 65535) throw Error('too many points');
const TALL = 1.76, k = TALL / (hi - lo), b64 = (T, a) => Buffer.from(T.from(a).buffer).toString('base64'), high = (v, i) => i % 3 === 1 ? (v - lo) * k : v;
fs.writeFileSync(new URL('../src/man/shape.js', import.meta.url), '// Made by tools/sculpt-man.mjs; positions are in units of 2 m / 32767\nexport default ' + JSON.stringify({ tall: TALL, bones: BONES, parents: UP, joints: Object.fromEntries(BONES.map(b => [b, J[b].map((v, i) => +high(v, i).toFixed(4))])), position: b64(Int16Array, out.p.map((v, i) => Math.round(high(v, i) / 2 * 32767))), normal: b64(Int8Array, out.n.map(v => Math.round(v * 127))), uv: b64(Uint16Array, out.u.map(v => Math.round(v * 65535))), color: b64(Uint8Array, out.c.map(v => Math.round(clamp(Math.sqrt(v)) * 255))), pack: packFrom, skinIndex: b64(Uint8Array, out.si), skinWeight: b64(Uint8Array, out.sw), index: b64(Uint16Array, out.i) }) + ';\n');
