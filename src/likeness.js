// A player's own character made from the Father (src/father.js): his body, head, hands and twelve faces in another build, with other clothes, hair and colours.
// Every man is made this way, and every child. What he does not have himself, such as other haircuts, a hood or glasses, comes from src/man/wardrobe.js, moved over from the
// head and shoulders it was made for to his. look.js says what there is, wardrobe.js how the builds differ.
import * as THREE from 'three';
import { CLOTH, HAIRS, SKINS, idOf } from './look.js';
import { bodyOf, headOf, restOf } from './father.js';
import { clamp, ease } from './sculpt.js';

const mix = (a, b, t) => a + (b - a) * t, bell = (v, at, wide) => Math.exp(-(((v - at) / wide) ** 2));
export const isChild = look => idOf(look, 'body') === 'kid', likeFather = look => !look.sex || isChild(look);
const HEM = 0.5, WRIST = 0.852, EYE = [0.039, 1.6175]; // how far down shorts and long sleeves go, and where his eyes are

// ---- a child's face ----
// Larger eyes, a small nose, a short round chin and a higher forehead. Moves a point of his head, in place
function young(o) {
  const s = o[0] < 0 ? -1 : 1; let x = o[0] * s, [, y, z] = o; const side = x; if (y < 1.45) return o; const front = ease(-0.045, -0.075, z), up = ease(1.44, 1.51, y);
  const dx = x - EYE[0], dy = y - EYE[1], w = front * Math.exp(-(dx * dx + dy * dy) / 0.00062) * ease(0, 0.014, x); x += dx * 0.42 * w; y += dy * 0.62 * w; y += 0.006 * front * (bell(side, 0.022, 0.016) + bell(side, -0.022, 0.016)) * bell(y, 1.648, 0.012); // and brows that are less stern
  const nose = front * bell(x, 0, 0.026) * bell(y, 1.583, 0.024); z += 0.014 * nose; x *= 1 - 0.3 * nose;
  const low = ease(1.6, 1.5, y); x *= 1 - 0.1 * low * up; x *= 1 - 0.14 * front * bell(y, 1.543, 0.02) * ease(0.055, 0.02, x); y += 0.13 * Math.max(0, 1.59 - y) * up * ease(0.03, -0.03, z); z += 0.006 * front * low; // the chin
  const high = Math.max(0, y - 1.645); y += high * 0.1; x *= 1 + 0.25 * Math.min(0.1, high) * 1.2; o[0] = x * s; o[1] = y; o[2] = z; return o;
}

// ---- from the one the clothes were made for to him ----
// How far each is from the middle of the head in every direction, and from the middle of the trunk at every height
const ACROSS = 32, DOWN = 20, HEAD = [[0, 1.62, 0.022], [0, 1.617, -0.004]], AXIS = 0.03, LOW = 0.95, HIGH = 1.5;
const even = a => { // fills the gaps from beside, then evens out
  const at = (b, x, y) => b[Math.min(DOWN - 1, Math.max(0, y)) * ACROSS + (x + ACROSS) % ACROSS];
  for (let k = 0; k < 60 && a.some(Number.isNaN); k++) a = a.map((v, i) => { if (!Number.isNaN(v)) return v; const x = i % ACROSS, y = Math.floor(i / ACROSS), q = [at(a, x - 1, y), at(a, x + 1, y), at(a, x, y - 1), at(a, x, y + 1)].filter(w => !Number.isNaN(w)); return q.length ? q.reduce((s, w) => s + w, 0) / q.length : NaN; });
  for (let k = 0; k < 2; k++) a = a.map((v, i) => { const x = i % ACROSS, y = Math.floor(i / ACROSS); return v * 0.4 + 0.15 * (at(a, x - 1, y) + at(a, x + 1, y) + at(a, x, y - 1) + at(a, x, y + 1)); }); return a;
};
const read = (a, u, v) => { u = (u + 1) % 1 * ACROSS - 0.5; v = clamp(v) * DOWN - 0.5; const x = Math.floor(u), y = Math.floor(v), s = u - x, t = v - y, at = (i, j) => a[Math.min(DOWN - 1, Math.max(0, j)) * ACROSS + (i + ACROSS) % ACROSS]; return mix(mix(at(x, y), at(x + 1, y), s), mix(at(x, y + 1), at(x + 1, y + 1), s), t); };
const round = (x, z) => Math.atan2(x, -z) / (Math.PI * 2) + 0.5, aside = (y, r) => Math.acos(clamp(y / r, -1, 1)) / Math.PI;
function measure(points, c) { // points: a function that hands each point of the skin and the shirt to another
  const h = new Array(ACROSS * DOWN).fill(0), hn = h.slice(), t = h.slice(), tn = h.slice(), put = (a, n, u, v, r) => { const i = Math.min(DOWN - 1, Math.floor(clamp(v) * DOWN)) * ACROSS + Math.min(ACROSS - 1, Math.floor(u * ACROSS)); a[i] += r; n[i]++; };
  points((x, y, z) => { if (y > 1.5) { const X = x, Y = y - c[1], Z = z - c[2], r = Math.hypot(X, Y, Z); put(h, hn, round(X, Z), aside(Y, r), r); } if (y > LOW && y < HIGH) put(t, tn, round(x, z - AXIS), (y - LOW) / (HIGH - LOW), Math.hypot(x, z - AXIS)); }); return { head: h.map((v, i) => hn[i] ? v / hn[i] : NaN), trunk: t.map((v, i) => tn[i] ? v / tn[i] : NaN) };
}
let was, his; // was: for the one the clothes were made for; his: how much further out it is on him
const each = (g, ok, f) => { const p = g.attributes.position, j = g.attributes.skinIndex.array, w = g.attributes.skinWeight.array; for (let i = 0; i < p.count; i++) { if (!ok(i)) continue; let arm = 0; for (let k = 0; k < 4; k++) if (ARM.has(j[i * 4 + k])) arm += w[i * 4 + k]; if (arm < 90) f(p.getX(i), p.getY(i), p.getZ(i)); } };
let ARM = new Set(), NAMES;
function over(x, y, z, o) { // a point of the clothes or the hair, to where it belongs on him
  const X = x, Y = y - HEAD[0][1], Z = z - HEAD[0][2], r = Math.hypot(X, Y, Z) || 1e-6, u = round(X, Z), v = aside(Y, r), k = (r + read(his.head, u, v)) / r, hx = X * k, hy = HEAD[1][1] + Y * k, hz = HEAD[1][2] + Z * k;
  const q = Math.hypot(x, z - AXIS) || 1e-6, a = round(x, z - AXIS), b = (y - LOW) / (HIGH - LOW), m = (q + 0.007 + read(his.trunk, a, b)) / q, t = ease(1.47, 1.56, y); o[0] = mix(x * m, hx, t); o[1] = mix(y, hy, t); o[2] = mix(AXIS + (z - AXIS) * m, hz, t); return o;
}
// base: the geometry the wardrobe was made for
export function learn(base, bones) { if (was) return; NAMES = bones; ARM = new Set(bones.map((n, i) => /^(arm|fore|hand|grip)/.test(n) ? i : -1)); const part = base.attributes.aPart.array, { body, head } = rest(true); was = measure(f => each(base, i => part[i] === 0 || part[i] === 1 || part[i] === 3, f), HEAD[0]); his = measure(f => { each(head, i => head.attributes.aPart.array[i] === 0, f); each(body, i => body.attributes.aPart.array[i] === 4, f); }, HEAD[1]); for (const k in his) { his[k] = even(his[k].map((v, i) => v - was[k][i])); was[k] = even(was[k]); } }

// ---- his shape ----
// Adds a round surface to what there is, `rings` by `round` points: at(i, j) says where they are, away(p) which way is out, hold(p) which bones it follows, [[bone, 0 to 1]]. It looks like the point `spot`
function plus(g, I, spot, round_, rings, at, away, hold) {
  const old = g.attributes, n = old.position.count, more = (rings + 1) * (round_ + 1), a = new THREE.BufferGeometry(), J = [...I];
  for (const k in old) { const b = old[k], size = b.itemSize, q = new b.array.constructor((n + more) * size); q.set(b.array); for (let v = 0; v < more; v++) for (let c = 0; c < size; c++) q[(n + v) * size + c] = b.array[spot * size + c]; a.setAttribute(k, new THREE.BufferAttribute(q, size, b.normalized)); }
  for (let j = 0, v = n; j <= rings; j++) for (let i = 0; i <= round_; i++, v++) {
    const p = at(i, j), near = Math.max(j, 0.3), e = at(i + 0.1, near), w = at(i - 0.1, near), s = at(i, near + 0.1), o = at(i, near - 0.1), x = e.map((q, c) => q - w[c]), y = s.map((q, c) => q - o[c]), m = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]], d = away(p), l = (Math.hypot(...m) || 1) * (m[0] * d[0] + m[1] * d[1] + m[2] * d[2] < 0 ? -1 : 1);
    a.attributes.position.setXYZ(v, ...p); a.attributes.normal.setXYZ(v, m[0] / l, m[1] / l, m[2] / l); hold?.(p).forEach(([b, k], c) => { a.attributes.skinIndex.array[v * 4 + c] = b; a.attributes.skinWeight.array[v * 4 + c] = Math.round(k * 255); });
    if (j < rings && i < round_) J.push(v, v + 1, v + round_ + 1, v + 1, v + round_ + 2, v + round_ + 1);
  }
  a.setIndex(J); return a;
}
const closest = (g, part, x, y, z, ok = () => true) => { const P = g.attributes.position, A = g.attributes.aPart.array; let spot = 0, best = 9; for (let i = 0; i < P.count; i++) { const d = Math.hypot(P.getX(i) - x, P.getY(i) - y, P.getZ(i) - z); if (A[i] === part && d < best && ok(P.getX(i), P.getY(i), P.getZ(i))) { best = d; spot = i; } } return spot; };
// Under his hair his head is open at the top. With any other hair it gets a skull
function crowned(g) {
  const part = g.attributes.aPart.array, was_ = g.index.array, c = HEAD[1], a = plus(g, was_.filter((_, i) => part[was_[i - i % 3]] !== 1), closest(g, 0, 0, 1.69, 0.085, (x, y, z) => y > 1.69 && z > 0.03), 40, 18,
    (i, j) => { const u = i / 40, v = j / 18 * (0.42 + 0.21 * ease(0.27, 0.4, Math.abs(u - 0.5))), turn = (u - 0.5) * Math.PI * 2, down = v * Math.PI, r = read(was.head, u, v) + read(his.head, u, v) - 0.001 - 0.0012 * ease(0.75, 1, j / 18), k = Math.sin(down); return [Math.sin(turn) * k * r, c[1] + Math.cos(down) * r, c[2] - Math.cos(turn) * k * r]; }, p => [p[0], p[1] - c[1], p[2] - c[2]]);
  const long = m => { const q = new Float32Array(a.attributes.position.count * 3); q.set(m.array); return new THREE.BufferAttribute(q, 3); }; a.morphTargetsRelative = true; for (const k in g.morphAttributes) a.morphAttributes[k] = g.morphAttributes[k].map(long); return a;
}
// His trousers cut off above the knee (the edge itself is cut by the material), and the legs that are in them
function shortened(g, J, bones) {
  const P = g.attributes.position, part = g.attributes.aPart.array, load = g.userData.pack, K = J.shinR, F = J.footR, spot = closest(g, 0, 0.27, 1.0, 0.1), id = n => bones.indexOf(n); let I = Array.from(g.index.array), pack = 0; const keep = [];
  for (let t = 0; t < I.length; t += 3) { if (t === load) pack = keep.length; if (part[I[t]] !== 5 || Math.max(P.getY(I[t]), P.getY(I[t + 1]), P.getY(I[t + 2])) > HEM - 0.004) keep.push(I[t], I[t + 1], I[t + 2]); }
  const bag = keep.splice(pack); I = keep; let a = g;
  for (const [s, n] of [[-1, 'L'], [1, 'R']]) { a = plus(a, I, spot, 28, 18, (i, j) => { const y = 0.6 - j / 18 * 0.505, t = (y - F.y) / (K.y - F.y), cx = mix(F.x, K.x, t), cz = mix(F.z, K.z, t) - 0.002, w = i / 28 * Math.PI * 2 * -s, out = Math.cos(w), back = Math.sin(w), r = 0.04 + 0.02 * bell(y, 0.33, 0.1) + 0.03 * ease(0.38, 0.58, y) + 0.01 * bell(y, 0.34, 0.09) * back + 0.004 * bell(y, 0.465, 0.03) * -back + 0.006 * bell(y, 0.115, 0.018) * Math.abs(out); return [s * (cx + out * r), y, cz + back * r]; },
    p => { const t = (p[1] - F.y) / (K.y - F.y); return [p[0] - s * mix(F.x, K.x, t), 0, p[2] - mix(F.z, K.z, t)]; }, p => { const k = ease(K.y - 0.05, K.y + 0.05, p[1]), f = ease(F.y + 0.03, F.y - 0.01, p[1]); return [[id('thigh' + n), k], [id('shin' + n), (1 - k) * (1 - f)], [id('foot' + n), (1 - k) * f], [0, 0]]; }); I = a.index.array; }
  a.setIndex([...a.index.array, ...bag]); a.userData.pack = a.index.count - bag.length; return a;
}
// The collar of a polo shirt: up round his neck, over, and down along the shirt
function collared(g, bones) {
  const P = g.attributes.position, part = g.attributes.aPart.array, load = g.userData.pack, T = [], ROUND = 44, lines = [], chest = bones.indexOf('chest'); for (let t = 0; t < load; t += 3) { const q = [0, 1, 2].map(k => g.index.array[t + k]); if (part[q[0]] === 4 && q.some(v => P.getY(v) > 1.33)) T.push(q.flatMap(v => [P.getX(v), P.getY(v), P.getZ(v)])); }
  const top = (x, z) => { let y = -1; for (const [ax, ay, az, bx, by, bz, cx, cy, cz] of T) { const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz); if (!d) continue; const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d, v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d; if (u >= 0 && v >= 0 && u + v <= 1) y = Math.max(y, u * ay + v * by + (1 - u - v) * cy); } return y; }; // how high the shirt is there
  for (let i = 0; i <= ROUND; i++) { const w = mix(0.03, Math.PI * 2 - 0.03, i / ROUND), dx = Math.sin(w), dz = -Math.cos(w); let r = 0.05; while (r < 0.14 && top(dx * r, AXIS + dz * r) < 1.3) r += 0.0015; r += 0.003; const y = top(dx * r, AXIS + dz * r), line = [[r, y]], far = 0.042 + 0.014 * ease(0.75, 0.2, Math.min(w, Math.PI * 2 - w)); let long = 0; while (long < far && r < 0.3) { const [a, b] = line[line.length - 1]; r += 0.002; const c = top(dx * r, AXIS + dz * r); long += Math.hypot(r - a, c - b); line.push([r, c]); } lines.push(line); }
  const level = lines.map((l, i) => { let s = 0; for (let k = -2; k <= 2; k++) s += lines[Math.min(ROUND, Math.max(0, i + k))][0][1] / 5; return s; });
  const at = (i, j) => { const e = Math.min(ROUND, Math.max(0, i)), a = Math.floor(e), b = Math.min(ROUND, a + 1), t = e - a, k = Math.min(10, j), spread = 0.05 + 0.2 * ease(3, 10, k), w = mix(spread, Math.PI * 2 - spread, i / ROUND), one = n => { const l = lines[n], [r, y] = [l[0][0], level[n]]; if (k <= 3) return [[r - 0.004, y - 0.006], [r - 0.003, y + 0.012], [r + 0.001, y + 0.0165], [r + 0.007, y + 0.0145]].reduce((s, q, m) => { const f = Math.max(0, 1 - Math.abs(k - m)); return [s[0] + q[0] * f, s[1] + q[1] * f]; }, [0, 0]); const d = (k - 3) / 7 * (l.length - 2) + 1, m = Math.min(l.length - 2, Math.floor(d)), f = d - m, off = 0.0065 + 0.006 * (1 - (k - 3) / 7); return [mix(l[m][0], l[m + 1][0], f) + off * 0.7, mix(l[m][1], l[m + 1][1], f) + off * 0.8]; }, A = one(a), B = one(b), r = mix(A[0], B[0], t); return [Math.sin(w) * r, mix(A[1], B[1], t), AXIS - Math.cos(w) * r]; };
  const I = Array.from(g.index.array), bag = I.splice(load), a = plus(g, I, closest(g, 4, 0.06, 1.25, -0.1), ROUND, 10, at, p => [p[0], 0.05, p[2] - AXIS], () => [[chest, 1], [0, 0], [0, 0], [0, 0]]); a.setIndex([...a.index.array, ...bag]); a.userData.pack = a.index.count - bag.length; return a;
}
const bare = {}, cut = {}, kept = {}, rest = full => kept[full] ??= { body: restOf(bodyOf(full)), head: headOf(full) };
// Where the parts of the wardrobe go: over to him, then to somebody of this build
export const placing = (look, move) => { const q = [0, 0, 0], child = isChild(look); return (x, y, z, arm, o) => { over(x, y, z, q); if (child) young(q); return move(q[0], q[1], q[2], arm, o); }; };
// J: his joints; move: reshape() of wardrobe.js for his joints
export function shapeOf(look, move, J, full) {
  const { body: usual, head: whole } = rest(full), polo = idOf(look, 'top') === 'polo', legs = idOf(look, 'legs') === 'shorts', long = polo ? cut['polo' + full] ??= collared(usual, NAMES) : usual, body = legs ? cut[polo + ' ' + full] ??= shortened(long, J, NAMES) : long, head = idOf(look, 'hair') === 'swept' ? whole : bare[full] ??= crowned(whole), child = isChild(look), top = idOf(look, 'top'), sleeves = top === 'sleeves' || top === 'hoodie', thin = idOf(look, 'body') !== 'average', S = J.armR, E = J.foreR, H = J.handR, soft = child || idOf(look, 'face') === 'soft' ? 1 : 0;
  function remade(g, head) {
    const a = g.attributes, n = a.position.count, part = a.aPart.array, P = new Float32Array(n * 3), N = new Float32Array(n * 3), o = [0, 0, 0], q = [0, 0, 0], r = [0, 0, 0], e = 1e-3, out = new THREE.BufferGeometry();
    const go = (x, y, z, arm, to) => { if (!head) return move(x, y, z, arm, to); r[0] = x; r[1] = y; r[2] = z; if (child) young(r); else if (soft && y < 1.6) r[0] *= 1 - 0.07 * ease(1.6, 1.52, y) * ease(1.46, 1.5, y); return move(r[0], r[1], r[2], 0, to); };
    for (let i = 0; i < n; i++) {
      let x = a.position.getX(i), y = a.position.getY(i), z = a.position.getZ(i), nx = a.normal.getX(i), ny = a.normal.getY(i), nz = a.normal.getZ(i), arm = 0; const id = part[i], s = x < 0 ? -1 : 1;
      if (!head) { for (let k = 0; k < 4; k++) if (ARM.has(a.skinIndex.array[i * 4 + k])) arm += a.skinWeight.array[i * 4 + k] / 255; if (id > 4.5) arm = 0;
        if (sleeves && arm > 0.3 && (id === 0 || id === 4)) { // the sleeve is thicker than the arm, and goes on up inside the shirt's own, which lies closer
          const [A, B] = y > E.y ? [S, E] : [E, H], t = clamp((y - A.y) / (B.y - A.y)), cx = s * mix(A.x, B.x, t), cz = mix(A.z, B.z, t); if (id === 0) { const l = 0.011 * ease(WRIST - 0.004, WRIST + 0.014, y) + 0.005 * ease(1.08, 1.16, y); x += nx * l; y += ny * l; z += nz * l; } else { const k = 1 - 0.2 * ease(1.3, 1.17, y); x = cx + (x - cx) * k; z = cz + (z - cz) * k; }
        }
        if (thin && id === 5) { const l = 0.012 * ease(0.826, 0.845, y); x -= nx * l; z -= nz * l; } if (thin && id === 4 && y < 1 && nx * x + nz * (z - AXIS) < 0) { x += nx * 0.005; z += nz * 0.005; } } // under the shirt, and the shirt's own inside, so that they stay there
      go(x, y, z, arm, o); P.set(o, i * 3); // the slope of the new surface, from two steps along the old one
      const ax = Math.abs(ny) < 0.9 ? [nz, 0, -nx] : [0, -nz, ny], al = Math.hypot(...ax) || 1, tx = ax[0] / al, ty = ax[1] / al, tz = ax[2] / al, bx = ny * tz - nz * ty, by = nz * tx - nx * tz, bz = nx * ty - ny * tx; go(x + tx * e, y + ty * e, z + tz * e, arm, q); const ux = q[0] - o[0], uy = q[1] - o[1], uz = q[2] - o[2]; go(x + bx * e, y + by * e, z + bz * e, arm, q); const wx = q[0] - o[0], wy = q[1] - o[1], wz = q[2] - o[2], mx = uy * wz - uz * wy, my = uz * wx - ux * wz, mz = ux * wy - uy * wx, ml = Math.hypot(mx, my, mz) || 1; N[i * 3] = mx / ml; N[i * 3 + 1] = my / ml; N[i * 3 + 2] = mz / ml;
    }
    for (const k in a) if (k !== 'position' && k !== 'normal') out.setAttribute(k, a[k]); out.setAttribute('aRest', a.position); out.setAttribute('position', new THREE.BufferAttribute(P, 3)); out.setAttribute('normal', new THREE.BufferAttribute(N, 3)); out.setIndex(g.index);
    if (head) { // his faces go along
      out.morphTargetsRelative = true; out.morphAttributes.normal = g.morphAttributes.normal; out.morphAttributes.position = g.morphAttributes.position.map(m => { const d = new Float32Array(n * 3), b = m.array; for (let i = 0; i < n; i++) { const j = i * 3; if (!b[j] && !b[j + 1] && !b[j + 2]) continue; go(a.position.getX(i) + b[j], a.position.getY(i) + b[j + 1], a.position.getZ(i) + b[j + 2], 0, q); d[j] = q[0] - P[j]; d[j + 1] = q[1] - P[j + 1]; d[j + 2] = q[2] - P[j + 2]; } return new THREE.BufferAttribute(d, 3); });
    } return out;
  }
  const g = remade(body, false), pack = body.userData.pack; if (!look.pack) g.setIndex(new THREE.BufferAttribute(body.index.array.slice(0, pack), 1)); return { body: g, head: remade(head, true), pack: look.pack ? pack : Infinity };
}

// ---- his colours ----
const lin = hex => new THREE.Color(hex);
// What src/father.js adds to his material: the same cloth, skin and hair with its folds, pores and strands, in the colours that were chosen
export function colours(look) {
  const top = idOf(look, 'top'), legs = idOf(look, 'legs'), hair = idOf(look, 'hair'), child = isChild(look), cloth = i => ({ value: lin(CLOTH[i][1]) });
  return { ...TINT, bare: legs === 'shorts', uniforms: { uTone: { value: lin(SKINS[look.skin][1]) }, uHair: { value: lin(HAIRS[look.hairColour][1]) }, uTop: cloth(look.topColour), uLegs: cloth(look.legsColour), uShoe: cloth(look.shoeColour),
    // uFace: what is on his head (0 his own hair, 1 nothing, 2 another cut), how even his skin is, how thick his brows are (0: his own), a beard
    uCut: { value: new THREE.Vector4(top === 'sleeves' || top === 'hoodie' ? WRIST : 9, legs === 'shorts' ? HEM : -9, top === 'stripes' ? 1 : top === 'polo' ? 2 : 0, legs === 'jeans' ? 0 : legs === 'track' ? 2 : 1) },
    uFace: { value: new THREE.Vector4(hair === 'swept' ? 0 : hair === 'bald' || hair === 'scarf' ? 1 : 2, child ? 1 : idOf(look, 'face') === 'soft' ? 0.8 : 0, child ? 0.0045 : idOf(look, 'face') === 'soft' ? 0.006 : 0, look.beard && !look.sex && !child ? 1 : 0) } } };
}
export const TINT = {
  common: `uniform vec3 uTone, uHair, uTop, uLegs, uShoe; uniform vec4 uCut, uFace; float smoothed = 0.0;
  float light(vec3 c) { return dot(c, vec3(0.3, 0.5, 0.2)); }`,
  surface: `
  { const vec3 SKIN = vec3(0.455, 0.210, 0.140); vec3 c = diffuseColor.rgb, tint = uTone / SKIN; float side = abs(vRest.x), much = light(c);
    if (vPart < 0.5 && vRest.y < 0.66 && side < 0.28 && uCut.y > 0.0) { c = uTone; vShade = 1.0; smoothed = 0.6; }
    else if (vPart < 0.5 && (side > 0.13 || vRest.y < 1.3)) { c *= tint; if (vRest.y > uCut.x) { c = uTop * (1.0 - 0.3 * smoothstep(0.0015, 0.0, abs(vRest.y - uCut.x - 0.03))); skinned = 0.0; touched = vec4(0.0); vShade = 1.0; smoothed = 1.0; } }
    else if (vPart < 0.5) {
      float front = smoothstep(-0.055, -0.07, vRest.z), ratio = c.r / SKIN.r, grain = texture2D(uPores, vec2(vRest.x * 30.0 + vRest.z * 22.0, vRest.y * 9.0)).b, temple = smoothstep(0.066, 0.076, side) * 0.045;
      float brow = smoothstep(1.6255, 1.6285, vRest.y) * (1.0 - smoothstep(1.652, 1.658, vRest.y)) * front * (1.0 - smoothstep(0.07, 0.075, side)), ear = smoothstep(0.094, 0.098, side) * (1.0 - smoothstep(1.636, 1.646, vRest.y)), crown = (1.0 - brow) * max(smoothstep(1.66, 1.68, vRest.y), smoothstep(-0.055, -0.04, vRest.z + temple) * smoothstep(1.5, 1.53, vRest.y));
      float dark = (1.0 - smoothstep(0.2, 0.75, ratio + ear * (uFace.x > 0.5 && uFace.x < 1.5 ? 0.1 : 0.45) * smoothstep(0.1, 0.3, ratio))) * max(brow, crown); vec3 even_ = texture2D(map, vMapUv, 4.5).rgb; even_ = mix(SKIN, even_, smoothstep(0.15, 0.3, even_.r));
      float lips = length(vec2(vRest.x / 0.031, (vRest.y - 1.5445) / 0.0105)), cheek = uFace.y * smoothstep(0.95, 1.35, lips) * (1.0 - smoothstep(1.596, 1.604, vRest.y - 0.035 * smoothstep(0.06, 0.066, side))) * smoothstep(0.03, 0.01, vRest.z) * (1.0 - smoothstep(0.088, 0.094, side) * smoothstep(-0.05, -0.035, vRest.z)) * smoothstep(0.02, 0.026, length(vec2(vRest.x * 0.8, vRest.y - 1.581))); // no stubble and no marks: one even colour, except on the lips, the nose and round the eyes
      c = mix(c, mix(even_, SKIN * mix(1.0, light(even_) / light(SKIN), 0.6), 0.9), cheek); vec3 own = c * tint, strands = uHair * (uFace.x > 1.5 ? 0.75 + 0.5 * grain : clamp(much / 0.006, 0.55, 1.6));
      if (uFace.x > 0.5 && crown > 0.0) { float all = crown * (1.0 - ear); touched *= 1.0 - dark; vShade = mix(vShade, 1.0, max(dark, all)); smoothed = max(dark, all * 0.9); if (uFace.x < 1.5) { own = mix(own, uTone * 0.97, max(dark, all)); skinned = mix(skinned, 1.0, max(dark, all)); dark *= 1.0 - crown; } }
      if (uFace.z > 0.0) { // thinner brows, drawn anew
        own = mix(own, uTone * 1.02, brow * (1.0 - smoothstep(0.75, 0.96, ratio))); skinned = mix(skinned, 1.0, brow); dark *= 1.0 - brow; float s = clamp((side - 0.016) / 0.047, 0.0, 1.0), middle = 1.6338 + 0.0065 * sin(3.14159 * 0.72 * pow(s, 0.85)), wide = uFace.z * (1.0 - 0.62 * s) * smoothstep(0.0, 0.16, s) * smoothstep(1.0, 0.9, s);
        float line = front * (1.0 - smoothstep(wide * 0.35, wide + 0.0004, abs(vRest.y - middle) + (grain - 0.5) * 0.0016)) * step(0.0001, wide); own = mix(own, uHair * 1.1 + uTone * 0.04, 0.85 * line); skinned *= 1.0 - line; }
      own = mix(own, strands, dark); c = own;
      if (uFace.w > 0.5) { // a short beard, along the jaw and round the mouth
        float rough = texture2D(uPores, vec2(vRest.x * 9.0 + vRest.z * 7.0, vRest.y * 9.0)).b - 0.5, out_ = smoothstep(0.03, 0.1, side), line = mix(1.532, 1.6, out_ * out_) + rough * 0.006, jaw = (1.0 - smoothstep(line - 0.005, line + 0.005, vRest.y)) * smoothstep(1.462, 1.486, vRest.y + 0.1 * min(0.0, -vRest.z - 0.04)) * smoothstep(0.024, 0.004, vRest.z), round_ = (1.0 - smoothstep(0.92, 1.08, length(vec2(vRest.x / 0.043, (vRest.y - 1.541) / 0.027)) + rough * 0.25)) * (1.0 - smoothstep(1.563, 1.568, vRest.y + rough * 0.006));
        float b = max(jaw, round_) * smoothstep(0.98, 1.16, lips); if (b > 0.0) { float n = grain; b *= smoothstep(0.1, 0.5, b + (n - 0.5) * 0.9); c = mix(c, uHair * (0.55 + 0.9 * n), 0.9 * b); skinned *= 1.0 - b; touched *= 1.0 - b; } }
    }
    else if (isHair) { c = uHair * pow(clamp(much / 0.0075, 0.12, 5.0), 0.6); sheen = c + 0.003; }
    else if (vPart > 3.5 && vPart < 4.5) { float fold = max(much / 0.0645, 0.8); vShade = max(vShade, 0.72); c = uTop * fold;
      if (uCut.z > 0.5 && uCut.z < 1.5) { float w = abs(fract(vRest.y / 0.062) - 0.5) - 0.17; c = mix(c, (light(uTop) > 0.45 ? vec3(0.05, 0.07, 0.12) : vec3(0.82, 0.8, 0.75)) * fold, smoothstep(0.02, -0.02, w)); }
      if (uCut.z > 1.5 && vRest.z < 0.0 && vRest.y > 1.3) { c *= 1.0 - 0.45 * smoothstep(0.0016, 0.0004, abs(side - 0.014)); float b = min(length(vec2(vRest.x, vRest.y - 1.33)), length(vec2(vRest.x, vRest.y - 1.38))); c = mix(c, vec3(0.75, 0.73, 0.68), smoothstep(0.0055, 0.0042, b)); } }
    else if (vPart > 4.5 && vPart < 5.5) {
      if (vRest.y < uCut.y) discard;
      { float fold = much / 0.0455; c = uLegs * (uCut.w < 0.5 ? clamp(0.25 + 0.8 * fold, 0.3, 2.2) : mix(1.0, clamp(fold, 0.4, 1.5), 0.3)); if (uCut.y > 0.0) c *= 1.0 - 0.3 * smoothstep(0.0018, 0.0, abs(vRest.y - uCut.y - 0.022));
        if (uCut.w > 1.5 && side > 0.1) { float at = abs(vRest.z - mix(0.066, 0.024, clamp((vRest.y - 0.15) / 0.7, 0.0, 1.0))); c = mix(c, vec3(0.82, 0.8, 0.75), smoothstep(0.0125, 0.0105, at) * (1.0 - smoothstep(0.0025, 0.0015, at)) * step(0.13, side)); } } }
    else if (vPart > 7.5 && vPart < 8.5) { float most = max(c.r, max(c.g, c.b)), least = min(c.r, min(c.g, c.b)), bright = (1.0 - smoothstep(0.3, 0.5, (most - least) / max(most, 1e-4))) * smoothstep(0.3, 0.5, much), accent = smoothstep(0.4, 0.6, (most - least) / max(most, 1e-4)) * smoothstep(0.1, 0.2, most); // the sole stays white, the laces dark, and the coloured pieces become a shade of the shoe
      c = mix(mix(uShoe * mix(0.3, clamp(0.75 + much * 5.0, 0.8, 1.08), smoothstep(0.008, 0.03, much)), uShoe * 0.62 + 0.02, accent), c, bright); }
    diffuseColor.rgb = c; }
`,
  rough: ` if (smoothed > 0.0) roughnessFactor = mix(roughnessFactor, uFace.x < 1.5 && vRest.y > 1.3 ? 0.52 : 0.85, smoothed);
`,
  normal: ` if (smoothed > 0.0) normal = normalize(mix(normal, normalize(vNormal) * faceDirection, smoothed));
`,
};
