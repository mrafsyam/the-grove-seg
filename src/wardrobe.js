// Dresses the grown-up as a player's own character: another build, haircut, clothes and colours (look.js says what there is).
// The parts come from man/shape.js and man/wardrobe.js, both made by tools/sculpt-man.mjs.
import * as THREE from 'three';
import { CLOTH, HAIRS, SHOE_CLOTH, SKINS, WRAPPED, idOf } from './look.js';
import { below, unpack } from './bottoms.js';
import { geometryOf, pictures } from './person.js';
import { partOf } from './skin.js';
import { colours, learn, likeFather, placing, shapeOf, trousersOf } from './likeness.js';
import { jointsOf, ownSkin } from './father.js';
import { baseOf, carry, combed, eyeOf, headOf, herSkin, learnHer, light, loadHer, onHer, ROSE } from './her.js';
import { clamp, ease } from './sculpt.js';
import { WEAR, cutOf, tailored, thickOf, wearOf } from './garments.js';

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
  average: { chest: 0.86, waist: 0.76, hips: 0.98, arm: 0.76, leg: 0.91, neck: 0.8, head: 0.97, jaw: 0.16, cheek: 0.1, bust: 0.026, out: 0.01, tall: 0.95 }, slim: { chest: 0.81, waist: 0.69, hips: 0.89, arm: 0.68, leg: 0.81, neck: 0.75, head: 0.97, jaw: 0.17, bust: 0.018, out: 0.008, tall: 0.96 },
  athletic: { chest: 0.92, waist: 0.78, hips: 0.98, arm: 0.88, leg: 0.97, neck: 0.85, head: 0.97, jaw: 0.14, bust: 0.022, out: 0.01, tall: 0.98 }, big: { chest: 1.02, waist: 1.06, hips: 1.16, arm: 1, leg: 1.1, neck: 0.93, head: 0.99, jaw: 0.06, bust: 0.036, belly: 0.024, out: 0.024, tall: 0.95 },
  curvy: BUILD.curvy, petite: BUILD.petite, teen: { chest: 0.78, waist: 0.72, hips: 0.86, arm: 0.68, leg: 0.81, neck: 0.74, head: 1.03, jaw: 0.1, bust: 0.01, out: 0.006, tall: 0.86 },
};
const USUAL = { belly: 0, legs: 1, ...HERS.average }, BODILY = new Set(['shirt', 'skin', 'top', 'below', 'pack', 'strap']); // the woman everything of hers is written down for
const PLAIN = { chest: 1, waist: 1, hips: 1, arm: 1, leg: 1, neck: 1, head: 1, jaw: 0, cheek: 0, out: 0, belly: 0, bust: 0, legs: 1, tall: 1 }; // legs: how long they are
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
    if (y > 1.47) { const h = Math.max(ease(1.5, 1.55, y), ease(-0.02, -0.045, z) * ease(1.47, 1.498, y)), k = b.head * (1 - b.jaw * ease(1.625, 1.53, y)) * (1 - b.cheek * bell(y, 1.583, 0.04) * ease(0.062, 0.03, z)); px = mix(px, X * k, h); pz = mix(pz, 0.046 + (z - 0.046) * mix(b.head, k, 0.4), h); if (b.jaw && z < -0.06) { const n = bell(X, 0, 0.024) * bell(y, 1.592, 0.03) * ease(-0.064, -0.09, z); px *= 1 - 1.3 * b.jaw * n; pz += 0.03 * b.jaw * n; } py = mix(y, 1.51 + (y - 1.51) * b.head, h); }
    if (arm > 0) { // out from the line that runs through the arm
      const [A, B] = y > E.y ? [S, E] : [E, H], t = (y - A.y) / (B.y - A.y), cx = A.x + (B.x - A.x) * t, cz = A.z + (B.z - A.z) * t, k = mix(1 + (b.arm - 1) * 0.45, b.arm, ease(H.y - 0.02, H.y + 0.06, y)); px = mix(px, cx + away + (X - cx) * k, arm); pz = mix(pz, cz + (z - cz) * k, arm); py = mix(py, y, arm);
    }
    if (b.legs !== 1) py = py > 0.9 ? py - 0.8 * (1 - b.legs) : py > 0.1 ? 0.1 + (py - 0.1) * (1 - (1 - b.legs)) : py;
    out[0] = px * s; out[1] = py; out[2] = pz; return out;
  };
}

const jointsOfShape = () => Object.fromEntries(shape.bones.map(b => [b, new THREE.Vector3(...shape.joints[b])]));
let shape, more, wanted, base, extra, shoes, her; // her: what her tops are cut from
// The parts, fetched once, when somebody first needs them
export const loadWardrobe = mine => wanted ??= (async () => { const [w, s] = await Promise.all([import('./man/wardrobe.js'), import('./man/shoes.js'), loadHer(pictures)]); shape = mine; more = w.default; shoes = unpack(s.default); base = geometryOf(shape); extra = geometryOf(more); learn(base, shape.bones); her = { base: baseOf(base) }; learnHer(base, reshape(USUAL, jointsOfShape())); })().catch(e => { wanted = null; throw e; });
// Most haircuts are a file of their own, fetched when somebody wears them (tools/hairs.mjs)
export const CUT = new Set(['fringe', 'curly', 'bob', 'long', 'pony', 'bun', 'undercut', 'pompadour', 'crew', 'slick', 'curlyfade', 'waves', 'dreads', 'pixie', 'braids', 'bangs', 'half', 'lob', 'beanie', 'bucket', 'bandana']);
const cuts = {}, coming = {};
const loadCut = look => { const id = idOf(look, 'hair'); return !CUT.has(id) || cuts[id] || combed(look) ? Promise.resolve() : coming[id] ??= import(`./man/hair/${id}.js`).then(m => { cuts[id] = { ...m.default, base: geometryOf(m.default) }; }).catch(e => { delete coming[id]; throw e; }); };
export const loadHair = loadCut;
export const wardrobeReady = look => !!base && (!CUT.has(idOf(look, 'hair')) || !!cuts[idOf(look, 'hair')] || combed(look));
// The same points with fewer triangles: the head more simply, and hair without its locks
export function lighter(g, o) {
  const I = [], x = g.index.array; let pack = 0; const { parts } = g.userData; parts.forEach(([name, , from], i) => { if (from === g.userData.pack) pack = I.length; const less = o.light[name]; if (less != null) for (const v of picked(less)) I.push(v); else for (let t = from, to = parts[i + 1]?.[2] ?? x.length; t < to; t++) I.push(x[t]); });
  const t = new THREE.BufferGeometry(); for (const n in g.attributes) t.setAttribute(n, g.attributes[n]); t.setIndex(new THREE.BufferAttribute(Uint16Array.from(I), 1)); t.userData.pack = pack; return t;
}
const unpacked = new Map(), picked = s => { if (!unpacked.has(s)) { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < a.length; i++) a[i] = b.charCodeAt(i); unpacked.set(s, new Uint16Array(a.buffer)); } return unpacked.get(s); };
const lin = hex => new THREE.Color(hex).toArray(), SKIN = lin('#ab704d'), OLD = lin('#15110f'), DENIM = lin('#263f66');
export const SHADED = 0.67; // how the plain colour is written in wardrobe.js
const range = (g, name) => { const { parts } = g.userData, i = parts.findIndex(p => p[0] === name), a = parts[i], b = parts[i + 1]; return { v0: a[1], i0: a[2], v1: b ? b[1] : Infinity, i1: b ? b[2] : Infinity }; };
const hairOf = hair => CUT.has(hair) ? cuts[hair].parts.map(([name]) => [cuts[hair], name]) : ['swept', 'bald', 'buzz', 'plaits'].includes(hair) ? [] : [[more, hair]];
export function wearing(look, full = true) { // the parts this look is made of, the backpack last
  if (likeFather(look)) { const list = hairOf(idOf(look, 'hair')); if (look.glasses) list.push([more, 'glasses']); return { list, pack: list.length }; } // what the Father does not have himself
  const hair = idOf(look, 'hair'), top = idOf(look, 'top'), list = cutOf(top) ? [[herTop(top, full), 'top']] : [[her, 'shirt'], [her, 'skin']]; // her head comes apart (src/her.js)
  if (combed(look)) { /* part of her head */ } else if (hair === 'swept') list.push([shape, 'hair'], [shape, 'locks']); else if (CUT.has(hair)) for (const [name] of cuts[hair].parts) list.push([cuts[hair], name]); else if (hair !== 'bald') list.push([more, hair]); if (WRAPPED.has(hair) && hair !== 'scarf') list.push([more, 'buzz']);
  if (look.beard && !look.sex) list.push([more, 'beard']); if (look.glasses) list.push([more, 'glasses']); const n = list.length; if (look.pack) list.push([shape, 'pack'], [shape, 'strap']); return { list, pack: n };
}
// Her T-shirt and arms made into another top: these points only, as a list like those of the files
const tops = {}, herTop = (top, full) => tops[top + full] ??= (() => {
  const g = tailored(her.base.userData.uncut, top, [3, 4, 5], Object.fromEntries(shape.bones.map(b => [b, new THREE.Vector3(...shape.joints[b])])), shape.bones, full), part = g.attributes.aPart.array, at = new Map(), I = []; for (let t = 0; t < g.index.count; t += 3) { const q = [0, 1, 2].map(k => g.index.array[t + k]); if (part[q[0]] > 2.9 && part[q[0]] < 4.5) for (const v of q) { if (!at.has(v)) at.set(v, at.size); I.push(at.get(v)); } }
  const o = new THREE.BufferGeometry(), from = [...at.keys()]; for (const k in g.attributes) { const { array: a, itemSize: n, normalized } = g.attributes[k], b = new a.constructor(from.length * n); from.forEach((v, i) => { for (let d = 0; d < n; d++) b[i * n + d] = a[v * n + d]; }); o.setAttribute(k, new THREE.BufferAttribute(b, n, normalized)); } o.setIndex(I); o.userData.parts = [['top', 0, 0]]; return { base: o };
})();
export const boneNames = () => shape.bones;
// how: other parts, and where they go (src/kidlook.js); below: also what is worn below the waist, and cloth: where its cloth goes, if that is elsewhere
export const partsOnHead = look => [...hairOf(idOf(look, 'hair')), ...(look.glasses ? [[more, 'glasses']] : [])];
// What is worn below the waist (src/bottoms.js), made of the trousers of the one who wears it
let hers; function lower(look, child) { // child: made for the usual legs and moved over to the son's afterwards (src/kidlook.js)
  const man = !child && likeFather(look); if (!hers) { const r = range(base, 'jeans'); hers = { key: 'her', g: base, dx: 0, dz: 0, ok: (v, t) => t >= r.i0 && t < r.i1 }; }
  return below({ legs: idOf(look, 'legs'), shoe: idOf(look, 'shoes'), her: !!look.sex, from: man ? trousersOf(base, hers.ok) : hers, bones: shape.bones, shoes, size: look.sex && !child ? 0.93 : 1 }).map(({ g, id, dye }) => ({ v0: 0, i0: 0, v1: g.attributes.position.count, i1: g.index.count, g, id, dye, name: 'below', near: man }));
}
export const BLANK = [Math.round((460 / 2048) * 65535), Math.round((1920 / 2048) * 65535)]; // a white place in the picture
export function makeShape(look, full = true, how) {
  const J = Object.fromEntries(shape.bones.map(b => [b, new THREE.Vector3(...shape.joints[b])])), b = buildOf(look), plain = how ? how.move : likeFather(look) ? reshape(b, jointsOf()) : reshape(b, J), woman = !how && !likeFather(look), dressed = how ? plain : woman ? onHer(reshape(USUAL, J), carry(b, USUAL)) : placing(look, plain), { list, pack } = how ? { list: how.list, pack: how.list.length } : wearing(look, full), arms = new Set(shape.bones.map((n, i) => /^(arm|fore|hand|grip)/.test(n) ? i : -1));
  const hair = idOf(look, 'hair'), cloth = i => lin(CLOTH[i][1]), tone = lin(SKINS[look.skin][1]).map((v, j) => woman ? v * ROSE[j] : v), locks = lin(HAIRS[look.hairColour][1]), wrap = cloth(look.wrapColour), shirt = cloth(look.topColour), legs = cloth(look.legsColour), shod = lin(SHOE_CLOTH[look.shoeColour][1]), rate = tone.map((v, i) => v / SKIN[i]), denim = idOf(look, 'legs') === 'jeans';
  const at = list.map(([o, name]) => { const g = o === shape ? base : o === more ? extra : o.base, r = range(g, name); r.v1 = Math.min(r.v1, g.attributes.position.count); r.i1 = Math.min(r.i1, g.index.count); return { ...r, g, name }; }); if (!how || how.below) at.splice(pack, 0, ...lower(look, !!how)); const last = pack + at.length - list.length, n = at.reduce((q, r) => q + r.v1 - r.v0, 0);
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3), U = new Uint16Array(n * 2), K = new Float32Array(n), M = new Float32Array(n * 3).fill(1), D = new Uint8Array(n), SI = new Uint8Array(n * 4), SW = new Uint8Array(n * 4), I = []; let v = 0, from = 0; const over = thickOf(idOf(look, 'top')), o = [0, 0, 0], q = [0, 0, 0], e = 1e-3, blank = BLANK;
  at.forEach((r, i) => {
    const move = r.near || woman && BODILY.has(r.name) ? plain : r.id === 5 && how?.cloth || dressed; if (i === last) from = I.length; const a = r.g.attributes, x = r.g.index.array, d = v - r.v0; const less = full ? null : r.name === 'locks' ? '' : r.g === base ? shape.light[r.name] : r.g === her?.base ? light()[r.name] : null; if (less != null) for (const t of picked(less)) I.push(t + d); else for (let t = r.i0; t < r.i1; t++) I.push(x[t] + d);
    const paint = r.name === 'head' || r.name === 'nape' ? (c, j) => { const f = hair === 'bald' || hair === 'scarf' ? 0 : clamp((1 - c[0] / (r.name === 'nape' ? SKIN[0] : 1)) / (1 - OLD[0] / SKIN[0])); return j === undefined ? 0 : mix(r.name === 'nape' ? tone[j] : rate[j], locks[j] / (r.name === 'nape' ? 1 : SKIN[j]), f); }
      : r.name === 'hair' || r.name === 'locks' || r.name === 'tress' ? (c, j) => locks[j] * c[0] / OLD[0] : r.name === 'shirt' ? (c, j) => shirt[j] * (c[0] < 0.018 ? 0.62 : 0.94 + 0.12 * clamp((c[0] - 0.034) / 0.02)) : r.name === 'skin' ? r.g === her?.base ? (c, j) => tone[j] * c[j] : (c, j) => tone[j]
      : r.name === 'below' ? r.dye === 'skin' ? (c, j) => tone[j] * c[j] : r.dye === 'shoe' ? (c, j) => shod[j] * c[j] / SHADED : r.dye === 'legs' ? denim && r.id === 5 ? (c, j) => legs[j] / DENIM[j] * 0.95 * c[j] : (c, j) => legs[j] * c[j] : (c, j) => c[j]
      : r.name === 'buzz' ? (c, j) => mix(tone[j], locks[j], 0.95) : r.name === 'top' ? (c, j, k) => (k < 3.9 ? shirt : tone)[j] : r.g !== base && r.g !== her?.base && r.name !== 'glasses' ? (c, j) => (WRAPPED.has(r.name) ? wrap : locks)[j] * c[0] / SHADED : (c, j) => c[j];
    const picture = r.name === 'head' || r.name === 'beard' || r.name === 'locks' || r.name === 'tress' || r.id === 5 && denim, whole = r.id ?? partOf(r.name), tuck = r.near && r.id === 5;
    for (let k = r.v0; k < r.v1; k++, v++) {
      const id = r.name === 'top' ? a.aPart.array[k] : whole; let px = a.position.getX(k), py = a.position.getY(k), pz = a.position.getZ(k), nx = a.normal.getX(k), ny = a.normal.getY(k), nz = a.normal.getZ(k), arm = 0; for (let j = 0; j < 4; j++) { SI[v * 4 + j] = a.skinIndex.array[k * 4 + j]; const w = SW[v * 4 + j] = a.skinWeight.array[k * 4 + j]; if (arms.has(SI[v * 4 + j])) arm += w / 255; } if (id >= 3 && id <= 4) { if (Math.abs(px) < 0.13) arm = 0; } else arm = 0;
      if (tuck) { const l = 0.012 * ease(0.826, 0.845, py); px -= nx * l; pz -= nz * l; } // under the shirt
      if (over && i >= last) { const r = Math.hypot(px, pz - 0.03) || 1, k = 1 + over / r; px *= k; pz = 0.03 + (pz - 0.03) * k; py += over * ease(1.3, 1.42, py); } // over whatever they wear
      move(px, py, pz, arm, o); P.set(o, v * 3); // the slope of the new surface, from two steps along the old one
      const ax = Math.abs(ny) < 0.9 ? [nz, 0, -nx] : [0, -nz, ny], al = Math.hypot(...ax) || 1, tx = ax[0] / al, ty = ax[1] / al, tz = ax[2] / al, bx = ny * tz - nz * ty, by = nz * tx - nx * tz, bz = nx * ty - ny * tx; move(px + tx * e, py + ty * e, pz + tz * e, arm, q); const ux = q[0] - o[0], uy = q[1] - o[1], uz = q[2] - o[2]; move(px + bx * e, py + by * e, pz + bz * e, arm, q); const wx = q[0] - o[0], wy = q[1] - o[1], wz = q[2] - o[2]; let mx = uy * wz - uz * wy, my = uz * wx - ux * wz, mz = ux * wy - uy * wx; const ml = Math.hypot(mx, my, mz) || 1; N[v * 3] = mx / ml; N[v * 3 + 1] = my / ml; N[v * 3 + 2] = mz / ml;
      const c = [a.color.getX(k), a.color.getY(k), a.color.getZ(k)]; for (let j = 0; j < 3; j++) C[v * 3 + j] = paint(c, j, id); U[v * 2] = picture ? a.uv.array[k * 2] : blank[0]; U[v * 2 + 1] = picture ? a.uv.array[k * 2 + 1] : blank[1]; K[v] = id; if (a.aWear) for (let j = 0; j < 3; j++) M[v * 3 + j] = a.aWear.array[k * 3 + j]; D[v] = a.aShade.array[k];
    }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2, true)); g.setAttribute('aPart', new THREE.BufferAttribute(K, 1)); g.setAttribute('aWear', new THREE.BufferAttribute(M, 3)); g.setAttribute('aShade', new THREE.BufferAttribute(D, 1, true)); g.setAttribute('aGlow', new THREE.BufferAttribute(new Float32Array(n), 1)); g.setAttribute('skinIndex', new THREE.BufferAttribute(SI, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(SW, 4, true)); g.setIndex(new THREE.BufferAttribute(n > 65535 ? Uint32Array.from(I) : Uint16Array.from(I), 1));
  const move = woman ? plain : dressed, joints = {}; for (const k in J) { const p = J[k], arm = /^(arm|fore|hand|grip)/.test(k) ? 1 : 0; joints[k] = new THREE.Vector3(...move(p.x, p.y, p.z, arm, [0, 0, 0])); }
  const [ex, ey, ez, er] = shape.eye, eye = [...move(ex, ey, ez, 0, [0, 0, 0]), er * b.head];
  return { geometry: g, joints, eye, pack: last < at.length ? from : Infinity, tall: b.tall };
}

// Somebody made from the Father: his body and head in this look, and apart from them what he does not have himself
export function makeLikeness(look, full = true, mine) {
  const J = jointsOf(), b = buildOf(look), move = reshape(b, J), joints = {}; for (const k in J) { const p = J[k]; joints[k] = new THREE.Vector3(...move(p.x, p.y, p.z, /^(arm|fore|hand|grip)/.test(k) ? 1 : 0, [0, 0, 0])); }
  return { ...shapeOf(look, move, J, full), skin: ownSkin(mine, full, colours(look)), joints, more: makeShape(look, full).geometry, tall: b.tall };
}

// Her head in this look, with a skin of its own (src/her.js)
export const herHead = (look, mine, full) => ({ head: headOf(look, carry(buildOf(look), USUAL), full), face: herSkin(mine, full, look), eye: eyeOf() });

// What is too fine for the triangles: the edges of sleeves, and stripes. The whites of the eyes keep their colour.
export function dye(m, look) {
  const u = { uTone: { value: new THREE.Color(SKINS[look.skin][1]) }, ...wearOf(look) }, before = m.onBeforeCompile, key = m.customProgramCacheKey?.() ?? '';
  m.onBeforeCompile = (s, r) => {
    before.call(m, s, r); Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aWear; varying vec3 vWear;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWear = aWear;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uTone; float polished = 0.0;').replace('void main() {', WEAR + 'void main() {').replace('#include <color_fragment>', `vec3 bare = diffuseColor.rgb;
    #include <color_fragment>
    if (vPart < 0.5) { float most = max(bare.r, max(bare.g, bare.b)), least = min(bare.r, min(bare.g, bare.b)); diffuseColor.rgb = mix(bare, diffuseColor.rgb, smoothstep(0.22, 0.48, (most - least) / max(most, 1e-4))); diffuseColor.rgb = mix(bare, diffuseColor.rgb, smoothstep(0.02, 0.14, texture2D(roughnessMap, vMapUv).b)); } /* teeth stay white */
    else if (vPart > 2.9 && vPart < 3.5) { float fold = clamp(dot(vColor.rgb, vec3(1.0)) / max(dot(uCloth, vec3(1.0)), 1e-3), 0.6, 1.1); vec4 worn_ = dressed(uCloth * fold, fold, floor((vPart - 3.0) * 10.0 + 0.5) * 0.1, vRest, vWear); diffuseColor.rgb = worn_.rgb; if (worn_.a < 0.5) { cloth = -1.0; diffuseColor.rgb = uTone; } else if (worn_.a > 1.5) polished = 1.0; }`);
  }; m.customProgramCacheKey = () => key + 'dyed'; return m;
}
