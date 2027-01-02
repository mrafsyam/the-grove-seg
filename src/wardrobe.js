// Dresses the grown-up as a player's own character: another build, haircut, clothes and colours (look.js says what there is).
// The parts come from man/shape.js and man/wardrobe.js, both made by tools/sculpt-man.mjs.
import * as THREE from 'three';
import { CLOTH, HAIRS, SKINS, WRAPPED, idOf } from './look.js';
import { geometryOf, pictures } from './person.js';
import { partOf } from './skin.js';
import { colours, learn, likeFather, placing, shapeOf } from './likeness.js';
import { jointsOf, ownSkin } from './father.js';
import { clamp, ease } from './sculpt.js';

// How each build differs from the man's own. Across and to the front, 1 being his: chest, waist, hips, arms, legs, neck, head.
// out: arms further from the body; belly, bust: metres to the front; jaw: narrower by, the nose too; tall: the whole of it
const BUILD = {
  average: {}, slim: { chest: 0.9, waist: 0.84, hips: 0.92, arm: 0.86, leg: 0.88, neck: 0.92 }, athletic: { chest: 1.1, waist: 0.95, hips: 0.98, arm: 1.16, leg: 1.05, neck: 1.08, tall: 1.02 },
  big: { chest: 1.13, waist: 1.22, hips: 1.13, arm: 1.16, leg: 1.12, neck: 1.1, out: 0.022, belly: 0.045 }, curvy: { chest: 0.87, waist: 0.76, hips: 1.03, arm: 0.78, leg: 0.96, neck: 0.82, head: 0.97, jaw: 0.14, bust: 0.03, out: 0.012, tall: 0.95 },
  petite: { chest: 0.82, waist: 0.74, hips: 0.92, arm: 0.74, leg: 0.84, neck: 0.78, head: 0.98, jaw: 0.14, bust: 0.018, out: 0.008, tall: 0.91 }, teen: { chest: 0.83, waist: 0.82, hips: 0.87, arm: 0.78, leg: 0.84, neck: 0.8, head: 1.05, jaw: 0.05, tall: 0.86 },
};
// The men are made from the Father (likeness.js), and he is heavy already: 1 is his
const HIS = {
  average: {}, slim: { chest: 0.86, waist: 0.76, hips: 0.86, arm: 0.8, leg: 0.84, neck: 0.86, jaw: 0.07, belly: -0.03 }, athletic: { chest: 1.03, waist: 0.84, hips: 0.92, arm: 1.06, leg: 0.97, neck: 0.98, jaw: 0.03, belly: -0.035, tall: 1.03 },
  big: { chest: 1.1, waist: 1.17, hips: 1.1, arm: 1.12, leg: 1.1, neck: 1.08, out: 0.02, belly: 0.04 }, teen: { chest: 0.78, waist: 0.72, hips: 0.8, arm: 0.72, leg: 0.78, neck: 0.74, head: 1.04, jaw: 0.07, belly: -0.03, tall: 0.87 },
};
// The same figures as a woman
const HERS = {
  average: { chest: 0.86, waist: 0.76, hips: 0.98, arm: 0.76, leg: 0.91, neck: 0.8, head: 0.97, jaw: 0.16, bust: 0.026, out: 0.01, tall: 0.95 }, slim: { chest: 0.81, waist: 0.69, hips: 0.89, arm: 0.68, leg: 0.81, neck: 0.75, head: 0.97, jaw: 0.17, bust: 0.018, out: 0.008, tall: 0.96 },
  athletic: { chest: 0.92, waist: 0.78, hips: 0.98, arm: 0.88, leg: 0.97, neck: 0.85, head: 0.97, jaw: 0.14, bust: 0.022, out: 0.01, tall: 0.98 }, big: { chest: 1.02, waist: 1.06, hips: 1.16, arm: 1, leg: 1.1, neck: 0.93, head: 0.99, jaw: 0.06, bust: 0.036, belly: 0.024, out: 0.024, tall: 0.95 },
  curvy: BUILD.curvy, petite: BUILD.petite, teen: { chest: 0.78, waist: 0.72, hips: 0.86, arm: 0.68, leg: 0.81, neck: 0.74, head: 1.03, jaw: 0.1, bust: 0.01, out: 0.006, tall: 0.86 },
};
const PLAIN = { chest: 1, waist: 1, hips: 1, arm: 1, leg: 1, neck: 1, head: 1, jaw: 0, out: 0, belly: 0, bust: 0, legs: 1, tall: 1 }; // legs: how long they are
export const buildOf = look => ({ ...PLAIN, ...(likeFather(look) ? HIS : HERS)[idOf(look, 'body')] });
const mix = (a, b, t) => a + (b - a) * t, bell = (v, at, wide) => Math.exp(-(((v - at) / wide) ** 2));
// Moves a point of the man to where it is on somebody of another build. arm: how much it belongs to an arm, 0 to 1. Joints go the same way.
export function reshape(b, J) {
  const S = J.armR, E = J.foreR, H = J.handR, legX = y => y > J.shinR.y ? mix(J.shinR.x, J.thighR.x, clamp((y - J.shinR.y) / (J.thighR.y - J.shinR.y))) : mix(J.footR.x, J.shinR.x, clamp((y - J.footR.y) / (J.shinR.y - J.footR.y))), legZ = y => y > J.shinR.y ? mix(0.032, 0.018, clamp((y - J.shinR.y) / 0.36)) : mix(0.062, 0.032, clamp((y - 0.1) / 0.38)), away = S.x * (b.chest - 1) * 0.92 + b.out;
  const trunk = y => y < 1.08 ? mix(b.hips, b.waist, ease(0.93, 1.08, y)) : y < 1.3 ? mix(b.waist, b.chest, ease(1.08, 1.3, y)) : mix(b.chest, b.neck, ease(1.4, 1.475, y));
  return (x, y, z, arm, out) => {
    const s = x < 0 ? -1 : 1, X = x * s; let px, py = y, pz;
    if (y < 0.93) { const c = legX(y), cz = legZ(y), k = y < 0.11 ? 1 : b.leg, leg = c * mix(1, b.hips, ease(0.05, 0.8, y)) + (X - c) * k, near = ease(0, 0.05, X), up = ease(0.76, 0.93, y); px = mix(mix(X * b.hips, leg, near), X * b.hips, up); pz = mix(cz + (z - cz) * k, 0.02 + (z - 0.02) * b.hips, up); }
    else { const k = trunk(y); px = X * k; pz = mix(0.02 + (z - 0.02) * k, 0.03 + (z - 0.03) * mix(1, k, 0.85), ease(0.93, 1.05, y)); } // no step at 0.93, or the light would show it
    if (z < 0.1) { const f = ease(0.03, -0.06, z); if (b.belly) pz -= (b.belly > 0 ? f : ease(0.1, -0.16, z)) * b.belly * bell(y, 1.07, 0.15) * bell(X, 0, 0.17); if (b.bust) pz -= f * b.bust * bell(X, 0.072, 0.056) * bell(y, 1.262, 0.066) * 1.15; }
    if (y > 1.47) { const h = Math.max(ease(1.5, 1.55, y), ease(-0.02, -0.045, z) * ease(1.47, 1.498, y)), k = b.head * (1 - b.jaw * ease(1.625, 1.53, y)); px = mix(px, X * k, h); pz = mix(pz, 0.046 + (z - 0.046) * mix(b.head, k, 0.4), h); if (b.jaw && z < -0.06) { const n = bell(X, 0, 0.024) * bell(y, 1.592, 0.03) * ease(-0.064, -0.09, z); px *= 1 - 1.3 * b.jaw * n; pz += 0.03 * b.jaw * n; } py = mix(y, 1.51 + (y - 1.51) * b.head, h); }
    if (arm > 0) { // out from the line that runs through the arm
      const [A, B] = y > E.y ? [S, E] : [E, H], t = (y - A.y) / (B.y - A.y), cx = A.x + (B.x - A.x) * t, cz = A.z + (B.z - A.z) * t, k = mix(1 + (b.arm - 1) * 0.45, b.arm, ease(H.y - 0.02, H.y + 0.06, y)); px = mix(px, cx + away + (X - cx) * k, arm); pz = mix(pz, cz + (z - cz) * k, arm); py = mix(py, y, arm);
    }
    if (b.legs !== 1) py = py > 0.9 ? py - 0.8 * (1 - b.legs) : py > 0.1 ? 0.1 + (py - 0.1) * (1 - (1 - b.legs)) : py;
    out[0] = px * s; out[1] = py; out[2] = pz; return out;
  };
}

let shape, more, soft, wanted, base, extra;
// The parts, fetched once, when somebody first needs them
export const loadWardrobe = mine => wanted ??= (async () => { const [w, p] = await Promise.all([import('./man/wardrobe.js'), pictures({ map: new URL('./man/man-soft.webp', import.meta.url).href, roughnessMap: new URL('./man/man-soft-r.webp', import.meta.url).href })]); shape = mine; more = w.default; soft = p; base = geometryOf(shape); extra = geometryOf(more); learn(base, shape.bones); })().catch(e => { wanted = null; throw e; });
// Most haircuts are a file of their own, fetched when somebody wears them (tools/hairs.mjs)
export const CUT = new Set(['fringe', 'curly', 'bob', 'long', 'pony', 'bun', 'undercut', 'pompadour', 'crew', 'slick', 'curlyfade', 'waves', 'dreads', 'pixie', 'braids', 'bangs', 'half', 'lob', 'beanie', 'bucket', 'bandana']);
const cuts = {}, coming = {};
export const loadHair = look => { const id = idOf(look, 'hair'); return !CUT.has(id) || cuts[id] ? Promise.resolve() : coming[id] ??= import(`./man/hair/${id}.js`).then(m => { cuts[id] = { ...m.default, base: geometryOf(m.default) }; }).catch(e => { delete coming[id]; throw e; }); };
export const wardrobeReady = look => !!base && (!CUT.has(idOf(look, 'hair')) || !!cuts[idOf(look, 'hair')]);
// The same points with fewer triangles: the head more simply, and hair without its locks
export function lighter(g, o) {
  const I = [], x = g.index.array; let pack = 0; const { parts } = g.userData; parts.forEach(([name, , from], i) => { if (from === g.userData.pack) pack = I.length; const less = o.light[name]; if (less != null) for (const v of picked(less)) I.push(v); else for (let t = from, to = parts[i + 1]?.[2] ?? x.length; t < to; t++) I.push(x[t]); });
  const t = new THREE.BufferGeometry(); for (const n in g.attributes) t.setAttribute(n, g.attributes[n]); t.setIndex(new THREE.BufferAttribute(Uint16Array.from(I), 1)); t.userData.pack = pack; return t;
}
const unpacked = new Map(), picked = s => { if (!unpacked.has(s)) { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < a.length; i++) a[i] = b.charCodeAt(i); unpacked.set(s, new Uint16Array(a.buffer)); } return unpacked.get(s); };
const lin = hex => new THREE.Color(hex).toArray(), SKIN = lin('#ab704d'), OLD = lin('#15110f'), DENIM = lin('#263f66');
export const SHADED = 0.67; // how the plain colour is written in wardrobe.js
const range = (g, name) => { const { parts } = g.userData, i = parts.findIndex(p => p[0] === name), a = parts[i], b = parts[i + 1]; return { v0: a[1], i0: a[2], v1: b ? b[1] : Infinity, i1: b ? b[2] : Infinity }; };
const cutOf = hair => CUT.has(hair) ? cuts[hair].parts.map(([name]) => [cuts[hair], name]) : ['swept', 'bald', 'buzz'].includes(hair) ? [] : [[more, hair]];
export function wearing(look) { // the parts this look is made of, the backpack last
  if (likeFather(look)) { const hair = idOf(look, 'hair'), top = idOf(look, 'top'), list = cutOf(hair); if (top === 'hoodie') list.push([more, 'pocket'], ...(hair === 'scarf' ? [] : [[more, 'hood']])); if (look.glasses) list.push([more, 'glasses']); return { list, pack: list.length }; } // what the Father does not have himself
  const hair = idOf(look, 'hair'), top = idOf(look, 'top'), list = [[shape, 'head'], [shape, 'nape'], [shape, 'shirt'], [shape, 'skin'], [shape, 'jeans'], [shape, 'shoe'], [shape, 'sock']];
  if (hair === 'swept') list.push([shape, 'hair'], [shape, 'locks']); else if (CUT.has(hair)) for (const [name] of cuts[hair].parts) list.push([cuts[hair], name]); else if (hair !== 'bald') list.push([more, hair]); if (WRAPPED.has(hair) && hair !== 'scarf') list.push([more, 'buzz']);
  if (top === 'polo') list.push([more, 'collar']); if (top === 'hoodie') list.push([more, 'pocket'], ...(hair === 'scarf' ? [] : [[more, 'hood']])); // a headscarf covers it
  if (look.beard && !look.sex) list.push([more, 'beard']); if (look.glasses) list.push([more, 'glasses']); const n = list.length; if (look.pack) list.push([shape, 'pack'], [shape, 'strap']); return { list, pack: n };
}
// how: other parts, and where they go (src/kidlook.js)
export const partsOnHead = look => [...cutOf(idOf(look, 'hair')), ...(look.glasses ? [[more, 'glasses']] : [])];
export function makeShape(look, full = true, how) {
  const J = Object.fromEntries(shape.bones.map(b => [b, new THREE.Vector3(...shape.joints[b])])), b = buildOf(look), move = how ? how.move : likeFather(look) ? placing(look, reshape(b, jointsOf())) : reshape(b, J), { list, pack } = how ? { list: how.list, pack: how.list.length } : wearing(look), arms = new Set(shape.bones.map((n, i) => /^(arm|fore|hand|grip)/.test(n) ? i : -1));
  const hair = idOf(look, 'hair'), top = idOf(look, 'top'), sleeves = top === 'sleeves' || top === 'hoodie', short = idOf(look, 'legs') === 'shorts', cloth = i => lin(CLOTH[i][1]), tone = lin(SKINS[look.skin][1]), locks = lin(HAIRS[look.hairColour][1]), wrap = cloth(look.wrapColour), shirt = cloth(look.topColour), legs = cloth(look.legsColour), shoes = cloth(look.shoeColour), rate = tone.map((v, i) => v / SKIN[i]);
  const at = list.map(([o, name]) => { const g = o === shape ? base : o === more ? extra : o.base, r = range(g, name); r.v1 = Math.min(r.v1, g.attributes.position.count); r.i1 = Math.min(r.i1, g.index.count); return { ...r, g, name }; }), n = at.reduce((q, r) => q + r.v1 - r.v0, 0);
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3), U = new Uint16Array(n * 2), K = new Uint8Array(n), D = new Uint8Array(n), SI = new Uint8Array(n * 4), SW = new Uint8Array(n * 4), I = []; let v = 0, from = 0; const o = [0, 0, 0], q = [0, 0, 0], e = 1e-3, blank = [Math.round((460 / 2048) * 65535), Math.round((1920 / 2048) * 65535)]; // a white place in the picture
  at.forEach((r, i) => {
    if (i === pack) from = I.length; const a = r.g.attributes, x = r.g.index.array, d = v - r.v0; const less = full ? null : r.name === 'locks' ? '' : r.g === base ? shape.light[r.name] : null; if (less != null) for (const t of picked(less)) I.push(t + d); else for (let t = r.i0; t < r.i1; t++) I.push(x[t] + d);
    const paint = r.name === 'head' || r.name === 'nape' ? (c, j) => { const f = hair === 'bald' || hair === 'scarf' ? 0 : clamp((1 - c[0] / (r.name === 'nape' ? SKIN[0] : 1)) / (1 - OLD[0] / SKIN[0])); return j === undefined ? 0 : mix(r.name === 'nape' ? tone[j] : rate[j], locks[j] / (r.name === 'nape' ? 1 : SKIN[j]), f); }
      : r.name === 'hair' || r.name === 'locks' ? (c, j) => locks[j] * c[0] / OLD[0] : r.name === 'shirt' ? (c, j) => shirt[j] * (sleeves ? 1 : c[0] < 0.018 ? 0.62 : 0.94 + 0.12 * clamp((c[0] - 0.034) / 0.02)) : r.name === 'skin' ? (c, j) => tone[j] : r.name === 'jeans' ? (c, j) => idOf(look, 'legs') === 'jeans' ? legs[j] / DENIM[j] * 0.95 : legs[j] : r.name === 'shoe' ? (c, j) => shoes[j] : r.name === 'sock' && short ? () => 0.72
      : r.name === 'buzz' ? (c, j) => mix(tone[j], locks[j], 0.95) : r.name === 'collar' || r.name === 'hood' || r.name === 'pocket' ? (c, j) => shirt[j] * c[0] / SHADED : r.g !== base && r.name !== 'glasses' ? (c, j) => (WRAPPED.has(r.name) ? wrap : locks)[j] * c[0] / SHADED : (c, j) => c[j];
    const picture = r.name === 'head' || r.name === 'beard' || r.name === 'locks' || r.name === 'jeans' && idOf(look, 'legs') === 'jeans', id = partOf(r.name);
    for (let k = r.v0; k < r.v1; k++, v++) {
      let px = a.position.getX(k), py = a.position.getY(k), pz = a.position.getZ(k), nx = a.normal.getX(k), ny = a.normal.getY(k), nz = a.normal.getZ(k), arm = 0; for (let j = 0; j < 4; j++) { SI[v * 4 + j] = a.skinIndex.array[k * 4 + j]; const w = SW[v * 4 + j] = a.skinWeight.array[k * 4 + j]; if (arms.has(SI[v * 4 + j])) arm += w / 255; } if (id === 3 || id === 4) { if (Math.abs(px) < 0.13) arm = 0; } else arm = 0;
      if (id === 4 && sleeves && arm > 0.5) { const l = 0.0075 * ease(J.handR.y - 0.004, J.handR.y + 0.012, py); px += nx * l; pz += nz * l; py += ny * l; const up = ease(1.13, 1.2, py), s = px < 0 ? -1 : 1, lean = (J.foreR.x - J.armR.x) / (J.armR.y - J.foreR.y); if (up) { py += 0.08 * up; px -= s * 0.08 * up * lean; const cx = s * (J.armR.x + (J.armR.y - py) * lean), k = 1 - 0.3 * up; px = cx + (px - cx) * k; pz = 0.062 + (pz - 0.062) * k; } } // the sleeve is thicker than the arm, and goes on up inside the shirt's own
      if (id === 3 && sleeves && arm > 0.5) { const [A, B] = [J.armR, J.foreR], t = (py - A.y) / (B.y - A.y), s = px < 0 ? -1 : 1, k = 1 - 0.17 * ease(1.26, 1.19, py), cx = s * (A.x + (B.x - A.x) * t), cz = A.z + (B.z - A.z) * t; px = cx + (px - cx) * k; pz = cz + (pz - cz) * k; }
      if (id === 5 && short) { const g = ease(HEM - 0.004, HEM - 0.03, py); if (g) { const s = px < 0 ? -1 : 1, cx = mix(0.131, 0.112, clamp((py - 0.16) / 0.34)), cz = mix(0.06, 0.044, clamp((py - 0.16) / 0.16)), w = Math.atan2(pz - cz, px * s - cx), calf = 0.032 + 0.021 * bell(py, 0.33, 0.12) + 0.013 * ease(0.38, 0.5, py) + 0.006 * bell(py, 0.33, 0.1) * Math.sin(w); px = mix(px, s * (cx + Math.cos(w) * calf), g); pz = mix(pz, cz + Math.sin(w) * calf, g); const f = mix(0, 1, g); nx = mix(nx, s * Math.cos(w), f); nz = mix(nz, Math.sin(w), f); ny *= 1 - f; } }
      move(px, py, pz, arm, o); P.set(o, v * 3); // the slope of the new surface, from two steps along the old one
      const ax = Math.abs(ny) < 0.9 ? [nz, 0, -nx] : [0, -nz, ny], al = Math.hypot(...ax) || 1, tx = ax[0] / al, ty = ax[1] / al, tz = ax[2] / al, bx = ny * tz - nz * ty, by = nz * tx - nx * tz, bz = nx * ty - ny * tx; move(px + tx * e, py + ty * e, pz + tz * e, arm, q); const ux = q[0] - o[0], uy = q[1] - o[1], uz = q[2] - o[2]; move(px + bx * e, py + by * e, pz + bz * e, arm, q); const wx = q[0] - o[0], wy = q[1] - o[1], wz = q[2] - o[2]; let mx = uy * wz - uz * wy, my = uz * wx - ux * wz, mz = ux * wy - uy * wx; const ml = Math.hypot(mx, my, mz) || 1; N[v * 3] = mx / ml; N[v * 3 + 1] = my / ml; N[v * 3 + 2] = mz / ml;
      const c = [a.color.getX(k), a.color.getY(k), a.color.getZ(k)]; for (let j = 0; j < 3; j++) C[v * 3 + j] = paint(c, j); U[v * 2] = picture ? a.uv.array[k * 2] : blank[0]; U[v * 2 + 1] = picture ? a.uv.array[k * 2 + 1] : blank[1]; K[v] = id; D[v] = a.aShade.array[k];
    }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2, true)); g.setAttribute('aPart', new THREE.BufferAttribute(K, 1)); g.setAttribute('aShade', new THREE.BufferAttribute(D, 1, true)); g.setAttribute('aGlow', new THREE.BufferAttribute(new Float32Array(n), 1)); g.setAttribute('skinIndex', new THREE.BufferAttribute(SI, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(SW, 4, true)); g.setIndex(new THREE.BufferAttribute(n > 65535 ? Uint32Array.from(I) : Uint16Array.from(I), 1));
  const joints = {}; for (const k in J) { const p = J[k], arm = /^(arm|fore|hand|grip)/.test(k) ? 1 : 0; joints[k] = new THREE.Vector3(...move(p.x, p.y, p.z, arm, [0, 0, 0])); }
  const [ex, ey, ez, er] = shape.eye, eye = [...move(ex, ey, ez, 0, [0, 0, 0]), er * b.head];
  return { geometry: g, joints, eye, pack: pack < list.length ? from : Infinity, tall: b.tall };
}

// Somebody made from the Father: his body and head in this look, and apart from them what he does not have himself (null if that is nothing)
export function makeLikeness(look, full = true, mine) {
  const J = jointsOf(), b = buildOf(look), move = reshape(b, J), joints = {}; for (const k in J) { const p = J[k]; joints[k] = new THREE.Vector3(...move(p.x, p.y, p.z, /^(arm|fore|hand|grip)/.test(k) ? 1 : 0, [0, 0, 0])); }
  return { ...shapeOf(look, move, J, full), skin: ownSkin(mine, full, colours(look)), joints, more: wearing(look).list.length ? makeShape(look, full).geometry : null, tall: b.tall };
}

const HEM = 0.52;
// What is too fine for the triangles: the edges of sleeves and shorts, stripes, the soles of the shoes. The whites of the eyes keep their colour.
export function dye(m, look) {
  const top = idOf(look, 'top'), legs = idOf(look, 'legs'), hand = shape.joints.handR[1], u = { uTone: { value: new THREE.Color(SKINS[look.skin][1]) }, uTop: { value: new THREE.Color(CLOTH[look.topColour][1]) }, uCut: { value: new THREE.Vector4(top === 'sleeves' || top === 'hoodie' ? hand + 0.004 : 9, legs === 'shorts' ? HEM : -9, top === 'stripes' ? 1 : top === 'polo' ? 2 : 0, legs === 'track' ? 1 : 0) } }, before = m.onBeforeCompile, key = m.customProgramCacheKey?.() ?? '';
  if (idOf(look, 'face') === 'soft' && soft?.map && soft.roughnessMap) Object.assign(m, soft);
  m.onBeforeCompile = (s, r) => {
    before.call(m, s, r); Object.assign(s.uniforms, u);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uTone, uTop; uniform vec4 uCut;').replace('#include <color_fragment>', `vec3 bare = diffuseColor.rgb;
    #include <color_fragment>
    if (vPart < 0.5) { float most = max(bare.r, max(bare.g, bare.b)), least = min(bare.r, min(bare.g, bare.b)); diffuseColor.rgb = mix(bare, diffuseColor.rgb, smoothstep(0.22, 0.48, (most - least) / max(most, 1e-4))); diffuseColor.rgb = mix(bare, diffuseColor.rgb, smoothstep(0.02, 0.14, texture2D(roughnessMap, vMapUv).b)); } /* teeth stay white */
    else if (vPart > 2.5 && vPart < 3.5) {
      if (uCut.z > 0.5 && uCut.z < 1.5) { float w = abs(fract(vRest.y / 0.062) - 0.5) - 0.17; diffuseColor.rgb = mix(diffuseColor.rgb, dot(uTop, vec3(0.33)) > 0.45 ? vec3(0.05, 0.07, 0.12) : vec3(0.82, 0.8, 0.75), smoothstep(0.02, -0.02, w)); }
      if (uCut.z > 1.5 && vRest.z < 0.0 && vRest.y > 1.31) { float x = abs(vRest.x); diffuseColor.rgb *= 1.0 - 0.45 * smoothstep(0.0016, 0.0004, abs(x - 0.014)); float b = min(length(vec2(vRest.x, vRest.y - 1.34)), length(vec2(vRest.x, vRest.y - 1.39))); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.75, 0.73, 0.68), smoothstep(0.0055, 0.0042, b)); }
    }
    else if (vPart > 3.5 && vPart < 4.5) { if (abs(vRest.x) > 0.13 && vRest.y > uCut.x) cloth = 1.0, diffuseColor.rgb = uTop * (1.0 - 0.3 * smoothstep(0.0015, 0.0, abs(vRest.y - uCut.x - 0.032))); }
    else if (vPart > 4.5 && vPart < 5.5) {
      if (vRest.y < uCut.y) cloth = -1.0, diffuseColor.rgb = uTone; else diffuseColor.rgb *= 1.0 - 0.3 * smoothstep(0.0018, 0.0, abs(vRest.y - uCut.y - 0.022));
      if (uCut.w > 0.5 && abs(vRest.x) > 0.1) { float at = abs(vRest.z - mix(0.055, 0.012, clamp((vRest.y - 0.15) / 0.7, 0.0, 1.0))); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.82, 0.8, 0.75), smoothstep(0.0125, 0.0105, at) * (1.0 - smoothstep(0.0025, 0.0015, at)) * step(0.13, abs(vRest.x) + 0.0)); }
    }
    else if (vPart > 5.5 && vPart < 6.5) { if (vRest.y < 0.034) diffuseColor.rgb = vec3(0.78, 0.77, 0.73) * (vRest.y < 0.006 ? 0.3 : 1.0); else if (vRest.y > 0.066 && vRest.z < 0.03 && vRest.z > -0.085 && fract((vRest.z + 0.085) / 0.017) < 0.42 && abs(abs(vRest.x) - 0.135) < 0.026) diffuseColor.rgb = mix(diffuseColor.rgb, dot(diffuseColor.rgb, vec3(0.33)) > 0.3 ? vec3(0.22) : vec3(0.82), 0.8); }`);
  }; m.customProgramCacheKey = () => key + 'dyed'; return m;
}
