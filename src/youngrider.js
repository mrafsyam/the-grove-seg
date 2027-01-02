// The kid: a small child about 90 cm tall, sculpted in one of two poses, on the kick scooter or standing on their own.
// Short dark hair, a red T-shirt with pale spots, light grey shorts and sandals with two straps; the body follows Raf's full-body sheet.
// Metres, facing -z, feet at y = 0.056 (the height of the scooter's deck). The head comes from src/kid/, see kidface.js.
import { stanceOf, standAs } from './stance.js';
import * as THREE from 'three';
import { townMaterial } from './build.js';
import { earColour, earGeometry } from './kidear.js';
import { FACE_BONES, FACES, buildInside, corneaMaterial, faceJoints, headGeometry, makeFace, shapeOf } from './kidface.js';
import { SHIRT, GREY, clothMaterial, collar, shirtShape, shortsBand, shortsMask, shortsSeam, shortsPlain, shortsShape, shortsSolid } from './kidclothes.js';
import { hairCards, hairEdge, hairMaterial, loadHair } from './kidhair.js';
import { DECK, LEGS, ROSE, TONE, ankleShape, armShape, footColour, grippingHand, hangingHand, legColour, legShape, soleColour, soleShape, strapColour, strapSeam, strapShape } from './kidlimbs.js';
import { dressed } from './kidlook.js';
import { fists, knows, strikeLike } from './kidlike.js';
import { FACES as LOOKS_OF_ALL } from './manmoves.js';
import { LOOKS, MOVES, REST, mixPose, onTheSpot, poseOf, pushing } from './kidmoves.js';
import { blend, clamp, ease, egg, limb, sculpt, soft } from './sculpt.js';

export { DECK };
const rgb = hex => new THREE.Color(hex).toArray(), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const HAIR = rgb('#33231a');
export const BONES = ['body', 'head', 'armL', 'foreL', 'armR', 'foreR', 'thighL', 'shinL', 'thighR', 'shinR', 'footL', 'footR', 'handL', 'handR', 'otherL', 'otherR', ...FACE_BONES]; // other: the hand in its second shape, a fist or open, which takes the place of the first // L is x < 0
const B = Object.fromEntries(BONES.map((n, i) => [n, i])), MATS = ['skin', 'cloth', 'hair', 'eye', 'lock', 'clear'];
const LEG = { ride: 0.04, stand: LEGS }, lean = (pose, y) => (LEG[pose] - LEGS) * ease(0.3, 0.12, y), legs = pose => ({ hip: [LEGS, 0.4, 0.04], knee: [LEGS + lean(pose, 0.25), 0.25, 0.036], ankle: [LEG[pose], 0.1, 0.045] }); // riding, the legs lean in and the feet stand close together on the deck
const ARMS = { ride: { shoulder: [0.086, 0.716, 0.045], elbow: [0.1575, 0.625, -0.0294], wrist: [0.104, 0.693, -0.108] }, stand: { shoulder: [0.086, 0.718, 0.045], elbow: [0.1325, 0.588, 0.046], wrist: [0.1555, 0.481, 0.011], oval: 1.17, cuff: [0.1319, 0.627, 0.0471], sleeve: [0.08, 0.704, 0.045] } }; Object.assign(ARMS.ride, { sleeve: [0.08, 0.705, 0.045], cuff: ARMS.ride.shoulder.map((v, i) => v + (ARMS.ride.elbow[i] - v) * 0.72) });
const HEAD = 1.18; // a small child's head is big for the body: the head is sculpted at 1 and worn at this size
export const JOINTS = pose => { const a = ARMS[pose], l = legs(pose), f = p => [-p[0], p[1], p[2]]; return [[0, 0.4, 0.045], [0, 0.745, 0.04], f(a.shoulder), f(a.elbow), a.shoulder, a.elbow, f(l.hip), f(l.knee), l.hip, l.knee, f(l.ankle), l.ankle, f(a.wrist), a.wrist, f(a.wrist), a.wrist, ...faceJoints(DROP)]; };
const PARENT = [-1, 0, 0, 2, 0, 4, 0, 6, 0, 8, 7, 9, 3, 5, 3, 5, ...FACE_BONES.map(() => 1)], DROP = 0.018;

// ---- shapes ----
export const skull = blend(0.012, egg(0, 0.89, 0.0325, 0.0670, 0.0700, 0.0750), egg(0, 0.893, 0.0045, 0.0620, 0.0640, 0.0535), egg(0, 0.848, 0.022, 0.0596, 0.0560, 0.0490)); // as in tools/sculpt-kid-head.py, and a little over the skin
const throat = blend(0.02, limb([0, 0.722, 0.0365], [0, 0.850, 0.0315], 0.0322, 0.0312), egg(0, 0.726, 0.033, 0.049, 0.045, 0.035)), neckShape = (x, y, z) => throat(x * 0.84, y, z); // wider than it is deep

// The other shape of the hand, open for riding and a fist for standing, turned to go on from the forearm.
function otherHand(pose, h) {
  const from = pose === 'ride' ? 'stand' : 'ride', way = k => { const a = ARMS[k]; return new THREE.Vector3(...a.wrist).sub(new THREE.Vector3(...a.elbow)).normalize(); }, w = ARMS[from].wrist, f = (from === 'ride' ? grippingHand : hangingHand(ARMS.stand)).shape, lo = w.map((v, i) => v - (from === 'ride' ? [0.045, 0.045, 0.07][i] : [0.045, 0.095, 0.062][i])), hi = w.map((v, i) => v + (from === 'ride' ? [0.04, 0.045, 0.03][i] : 0.035));
  const wrist = limb(w, w.map((v, i) => v - way(from).getComponent(i) * 0.008), 0.0205, 0.021), full = from === 'ride' ? limb([0.082, 0.697, -0.14], [0.112, 0.697, -0.14], 0.0165) : wrist, /* nothing to hold: the fist is closed */ g = sculpt(blend(0.006, f, wrist, full), [lo, hi], h); g.translate(...w.map(v => -v)); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(way(from), way(pose))); return g.translate(...ARMS[pose].wrist);
}

// The fist of the standing kid, as it rests: which way the knuckles and the thumb's side go, and the middle of what it holds, from the wrist (see src/gunhold.js)
export const KID_FIST = (() => { const way = k => new THREE.Vector3(...ARMS[k].wrist).sub(new THREE.Vector3(...ARMS[k].elbow)).normalize(), q = new THREE.Quaternion().setFromUnitVectors(way('ride'), way('stand')), hold = new THREE.Vector3(0.0965, 0.695, -0.144).sub(new THREE.Vector3(...ARMS.ride.wrist)).applyQuaternion(q), thumb = new THREE.Vector3(-1, 0, 0).applyQuaternion(q), R = { hold, thumb, along: hold.clone().addScaledVector(thumb, -hold.dot(thumb)).normalize() }, left = v => v.clone().setX(-v.x); return { R, L: { hold: left(hold), thumb: left(thumb), along: left(R.along) } }; })();

const ear = (x, y, z) => { const a = 0.2, X = x - 0.066, Y = (y - 0.843) * 0.95; return [0.0645 + X * Math.cos(a) + Y * Math.sin(a), 0.8492 + Y * Math.cos(a) - X * Math.sin(a), z - 0.009]; }; // higher, further forward, and standing out at the top

// What lies round the neck of a polo shirt and of a hoodie: a ring that is higher behind, open at the front, or a hood hanging down the back
const ringed = (r, R, flat, y, tilt, wide) => (x, Y, z) => { const Z = z - 0.03, d = Math.hypot(x / wide, Z) || 1e-6, a = Y - y - tilt * Z; return Math.hypot((d - R) * 0.95, a / flat) - r; };
const polo = ringed(0.0052, 0.0485, 2.1, 0.768, 0.2, 1.16), hoodie = blend(0.014, ringed(0.0125, 0.054, 1.0, 0.765, 0.28, 1.14), egg(0, 0.735, 0.098, 0.062, 0.05, 0.026));
const NECKS = { polo: (x, y, z) => Math.max(polo(x, y, z), 0.9 * Math.min(0.02, -Math.abs(x) + 0.009 + 0.7 * Math.max(0, 0.775 - y)) - 9 * Math.max(0, z + 0.005)), hood: hoodie };

// ---- meshes ----
class Figure { // gathers parts by material, each vertex tied to one or two bones
  constructor() { this.drop = 0; this.form = null; this.parts = MATS.map(() => ({ p: [], n: [], c: [], u: [], s: [], b: [], w: [], i: [] })); }
  put(mat, g, colour, tie, flip = false, seam, piece) { // flip: the same part on the other side of the body; seam, piece: see kidclothes.js
    const q = this.parts[MATS.indexOf(mat)], P = g.attributes.position, N = g.attributes.normal, C = g.attributes.color, U = C && g.attributes.uv, base = q.p.length / 3, m = flip ? -1 : 1;
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), c = C ? [C.getX(i), C.getY(i), C.getZ(i)] : typeof colour === 'function' ? colour(x, y, z) : colour, [a, b = a, t = 0] = typeof tie === 'function' ? tie(x * m, y, z) : tie; const [X, Y, Z] = this.form ? this.form(x, y, z) : [x, y, z]; q.p.push(X * m, Y - this.drop, Z); q.n.push(N.getX(i) * m, N.getY(i), N.getZ(i)); q.c.push(...c); q.u.push(...(U ? [U.getX(i), U.getY(i)] : piece?.(x, y, z) ?? [0, 0])); q.s.push(...(seam?.(x, y, z) ?? [1, 1, 1, 1])); q.b.push(a, b, 0, 0); q.w.push(1 - t, t, 0, 0); }
    const I = g.index?.array ?? Array.from({ length: P.count }, (_, i) => i); for (let i = 0; i < I.length; i += 3) flip ? q.i.push(base + I[i], base + I[i + 2], base + I[i + 1]) : q.i.push(base + I[i], base + I[i + 1], base + I[i + 2]);
  }
  geometry() {
    const g = new THREE.BufferGeometry(), all = k => this.parts.flatMap(q => q[k]), idx = []; let base = 0;
    this.parts.forEach((q, m) => { g.addGroup(idx.length, q.i.length, m); for (const i of q.i) idx.push(base + i); base += q.p.length / 3; });
    g.setAttribute('position', new THREE.Float32BufferAttribute(all('p'), 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(all('n'), 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(all('c'), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(all('u'), 2)); g.setAttribute('aSeam', new THREE.Float32BufferAttribute(all('s'), 4)); g.setAttribute('aGlow', new THREE.BufferAttribute(new Float32Array(base), 1)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(all('b'), 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(all('w'), 4)); g.setIndex(idx); return g;
  }
}
const scalp = (x, y, z) => Math.max(skull(x, y, z) - 0.0008 - 0.0022 * ease(0, 0.03, y - hairEdge(x, z)), (hairEdge(x, z) + 0.009 - y) * 0.7); // the dark layer under the locks
const nape = blend(0.01, skull, egg(0, 0.848, 0.036, 0.0605, 0.05, 0.052)); // behind the ears the locks hang a little away from the neck
function hair(fig, detail) { fig.put('hair', sculpt(scalp, [[-0.09, 0.8, -0.07], [0.09, 0.98, 0.135]], 0.0042 / Math.sqrt(Math.max(detail, 0.5))), (x, y, z) => mix(HAIR.map(v => v * 1.35), TONE, 0.07 * ease(0.007, 0.002, Math.hypot(x - 0.003, y - 0.9385, z - 0.093))), [B.head]); for (const g of hairCards(nape, detail)) fig.put('lock', g, null, [B.head]); }

const cache = {}, pieces = {};
export function kidGeometry(pose = 'ride', detail = 1, { sleeves = false, bare = false, neck = '', girl = false } = {}) { // sleeves: long ones; bare: nothing below the waist, not even legs, which then come from kidlook.js; neck: a 'polo' collar or a 'hood'
  // detail 1 for the lobby, less for the copy that is ridden
  const size = pose + detail, key = [size, sleeves, bare, neck, girl].join(); if (cache[key]) return cache[key]; const once = (name, make) => pieces[size + name] ??= make(); /* a piece is sculpted once, whatever it is worn with */ const fig = new Figure(), fine = detail >= 0.5, fit = (a, b) => fine ? a * (detail > 0.9 ? 1 : 1.22) : b, /* cell size: lobby on a computer, lobby on a phone, in the game */ h = 0.0047 / Math.sqrt(detail), A = ARMS[pose], shirt = shirtShape(A.sleeve, sleeves ? A.elbow : A.cuff, fine), arm = armShape(A), hand = pose === 'ride' ? grippingHand : hangingHand(A), slide = y => lean(pose, y);
  const sided = (x, l, r) => x < 0 ? l : r, /* in the middle the shorts stay with the body */ thigh = (x, y) => [B.body, sided(x, B.thighL, B.thighR), ease(0.43, 0.352, y) * ease(0, 0.003 + 0.019 * ease(0.343, 0.372, y), Math.abs(x))], knee = (x, y) => y > 0.315 ? thigh(x, y) : [sided(x, B.thighL, B.thighR), sided(x, B.shinL, B.shinR), ease(0.315, 0.195, y)], v = A.wrist.map((q, i) => q - A.elbow[i]), len = Math.hypot(...v), u = (() => { const a = A.elbow.map((q, i) => q - A.shoulder[i]), l = Math.hypot(...a), d = a.map((q, i) => q / l + v[i] / len), m = Math.hypot(...d); return d.map(q => q / m); })(), /* across the crook of the elbow */ elbow = (x, y, z) => { const t = ((Math.abs(x) - A.elbow[0]) * v[0] + (y - A.elbow[1]) * v[1] + (z - A.elbow[2]) * v[2]) / len; const w = (pose === 'stand' ? t : ((Math.abs(x) - A.elbow[0]) * u[0] + (y - A.elbow[1]) * u[1] + (z - A.elbow[2]) * u[2])); return t > len * 0.55 ? [sided(x, B.foreL, B.foreR), sided(x, B.handL, B.handR), ease(len - 0.022, len + 0.006, t)] : [sided(x, B.armL, B.armR), sided(x, B.foreL, B.foreR), ease(-0.022, 0.022, w)]; };
  fig.drop = DROP; fig.put('skin', once('neck', () => sculpt(neckShape, [[-0.07, 0.7, -0.01], [0.07, 0.86, 0.09]], h * 0.8)), (x, y, z) => mix(TONE, [0.22, 0.1, 0.06], 0.14 * ease(0.74, 0.785, y)), (x, y) => [B.body, B.head, ease(0.735, 0.785, y)]); fig.form = ear; const lobe = once('ear', () => earGeometry(detail)); for (const s of [false, true]) fig.put('skin', lobe, earColour(TONE, ROSE), [B.head], s); fig.form = shapeOf(girl); buildInside(fig, n => B[n], detail >= 0.5, girl); fig.form = shapeOf(false); hair(fig, detail); fig.form = null; fig.drop = 0; // the head sits a little lower than it was sculpted
  fig.put('cloth', once('shirt' + sleeves, () => sculpt(shirt.shape, [[-0.22, 0.41, -0.085], [0.22, 0.785, 0.135]], h * fit(0.7, 0.9))), SHIRT, (x, y, z) => [B.body, sided(x, B.armL, B.armR), shirt.share(x, y, z)], false, shirt.seam, shirt.mask);
  const end = sleeves ? A.elbow : A.cuff, sleeve = once('sleeve' + sleeves, () => sculpt(shirt.sleeve, [end.map((v, i) => Math.min(v, A.sleeve[i]) - 0.05), end.map((v, i) => Math.max(v, A.sleeve[i]) + 0.055)], h * fit(0.6, 0.9))), cuff = shirt.band(fine ? 96 : 30), pulled = (x, y, z) => [B.body, sided(x, B.armL, B.armR), shirt.pull(x, y, z)];
  for (const s of [false, true]) { fig.put('cloth', sleeve, SHIRT, pulled, s, sleeves ? undefined : shirt.cuffSeam, sleeves ? () => [1, 0] : shirt.mask); if (!sleeves) fig.put('cloth', cuff, SHIRT, pulled, s, shirt.cuffSeam, () => [1, 0]); }
  fig.put('cloth', collar(fine ? 160 : 48, fine ? 9 : 5), SHIRT.map(v => v * 0.97), [B.body], false, undefined, () => [0.96, 0]); if (neck) fig.put('cloth', once(neck, () => sculpt(NECKS[neck], [[-0.11, 0.66, -0.07], [0.11, 0.84, 0.15]], h * fit(0.5, 0.8))), SHIRT.map(v => v * 0.95), [B.body], false, undefined, () => [1.04, 0]); // 0.96 and 1.04: what lies round the neck, for the patterns
  if (sleeves) { const at = t => A.elbow.map((q, i) => q + v[i] * t), lower = (x, y, z) => -soft(-limb(at(0), at(1.1), 0.0378, 0.0248)(x, y, z), 0.9 * len - ((x - A.elbow[0]) * v[0] + (y - A.elbow[1]) * v[1] + (z - A.elbow[2]) * v[2]) / len, 0.004), ends = [A.elbow, A.wrist], piece = once('lower', () => sculpt(lower, [[0, 1, 2].map(i => Math.min(...ends.map(e => e[i])) - 0.045), [0, 1, 2].map(i => Math.max(...ends.map(e => e[i])) + 0.045)], h * fit(0.6, 0.8))); for (const s of [false, true]) fig.put('cloth', piece, SHIRT, x => [x < 0 ? B.foreL : B.foreR], s, (x, y, z) => [0.9 * len - 0.012 - ((Math.abs(x) - A.elbow[0]) * v[0] + (y - A.elbow[1]) * v[1] + (z - A.elbow[2]) * v[2]) / len, 1, 1, 1], () => [1, 0]); }
  if (!bare) fig.put('cloth', once('shorts', () => sculpt(!fine ? shortsPlain : pose === 'stand' ? shortsShape : shortsSolid, [[-0.125, 0.25, -0.065], [0.125, 0.46, 0.125]], h * fit(0.7, 0.85))), GREY, knee, false, shortsSeam, shortsMask);
  if (!bare) for (const s of [false, true]) fig.put('cloth', once('band', () => shortsBand(fine ? 110 : 32)), GREY, knee, s, undefined, () => [2, 0]);
  const shifted = f => (x, y, z) => f(x - slide(y), y, z), shift = g => { const P = g.attributes.position; for (let i = 0; i < P.count; i++) P.setX(i, P.getX(i) + slide(P.getY(i))); return g; };
  const lo = A.elbow.map((q, i) => Math.min(q, A.wrist[i], A.shoulder[i]) - 0.04), hi = A.elbow.map((q, i) => Math.max(q, A.wrist[i], A.shoulder[i]) + 0.04), limbS = once('arm', () => sculpt(blend(0.012, arm, hand.shape), [lo.map((q, i) => pose === 'ride' ? q - [0.02, 0, 0.045][i] : q - [0, 0.06, 0.02][i]), hi], h * fit(0.42, 0.5))), legS = once('leg', () => shift(sculpt(legShape, [[0.01, 0.11, -0.03], [0.106, 0.33, 0.095]], h * 0.85))), feet = once('feet', () => shift(sculpt(ankleShape, [[0.02, 0.06, -0.085], [0.112, 0.132, 0.09]], h * fit(0.46, 0.6)))), straps = once('straps', () => shift(sculpt(strapShape(fine ? 1 : 1.25), [[0.02, 0.064, -0.085], [0.112, 0.15, 0.095]], h * fit(0.32, 0.55)))), so = once('soles', () => shift(sculpt(soleShape, [[0.015, 0.05, -0.085], [0.115, 0.078, 0.092]], h * fit(0.42, 0.6))));
  const other = once('other', () => otherHand(pose, h * fit(0.44, 0.8))), armColour = (x, y, z) => hand.shape(x, y, z) < 0.004 ? hand.colour(x, y, z) : TONE;
  for (const s of [false, true]) { fig.put('skin', other, TONE, [s ? B.otherL : B.otherR], s); fig.put('skin', limbS, armColour, elbow, s); if (bare) continue; fig.put('skin', legS, shifted(legColour), knee, s); const shoe = [s ? B.footL : B.footR]; fig.put('skin', feet, shifted(footColour), (x, y) => [s ? B.shinL : B.shinR, shoe[0], ease(0.128, 0.1, y)], s); fig.put('cloth', straps, shifted(strapColour), shoe, s, shifted(strapSeam), () => [3, 0]); fig.put('cloth', so, soleColour, shoe, s); }
  return cache[key] = fig.geometry();
}

// The face of a girl has a picture of its own, fetched for the first girl: true once it is there, until then a promise
let girlSeen = false; const girlPicture = () => { const t = new THREE.TextureLoader(); return girlMap ??= (girlComing = new Promise((done, no) => { girlMap = t.load(new URL('./kid/girl.webp', import.meta.url).href, () => { girlSeen = true; done(); }, undefined, no); girlMap.anisotropy = 8; girlMap.colorSpace = THREE.SRGBColorSpace; }), girlMap); };
let girlComing = null; const girlFace = () => { if (girlSeen || typeof document === 'undefined') return true; girlPicture(); return girlComing; };
// Skin: a fine bump, oilier on the nose and forehead than on the cheeks, darker where it folds, and soft as peach fuzz at the edges.
const SKIN = { sheen: 0.25, sheenColor: new THREE.Color('#ffd6c2'), sheenRoughness: 0.8 }, skinOf = more => townMaterial(THREE.MeshPhysicalMaterial, { ...SKIN, ...more }, 'skin');
// The painted skin of the face. Node, which runs the tests, has no pictures.
let maps, painted, ready, girlMap = null; const loaded = new Promise(f => ready = f), faceSkin = () => painted ??= paintedSkin(), paintedSkin = girl => { if (typeof document === 'undefined') { ready(); return skinOf({ roughness: 0.58 }); } maps ??= (() => { let left = 3; const load = url => { const t = new THREE.TextureLoader().load(url, () => --left || ready(), undefined, () => --left || ready()); t.anisotropy = 8; return t; }, map = load(new URL('./kid/skin.webp', import.meta.url).href), normalMap = load(new URL('./kid/skin-n.webp', import.meta.url).href), both = load(new URL('./kid/skin-r.webp', import.meta.url).href); map.colorSpace = THREE.SRGBColorSpace; return { map, normalMap, both }; })(); const { map, normalMap, both } = maps, m = skinOf({ map: girl ? girlPicture() : map, normalMap, roughnessMap: both, aoMap: both, aoMapIntensity: girl ? 0.3 : 0.65, roughness: 1, ...(girl ? { normalScale: new THREE.Vector2(0.35, 0.35) } : {}) }), before = m.onBeforeCompile, key = m.customProgramCacheKey(); m.onBeforeCompile = (s, r) => { before.call(m, s, r); s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.sheenColor *= vColor.rgb; material.specularF90 *= vColor.r; material.specularColor *= vColor.rgb; material.specularColorBlended *= vColor.rgb;'); }; /* no shine deep in the mouth */ m.customProgramCacheKey = () => key + 'face'; return m; }; // skin-r: red the shade in the folds, green the roughness
export const loadKid = () => { faceSkin(); return Promise.all([loaded, loadHair()]); }; // awaited before the first frame, like loadMan
const shaded = ([, , , , , depth, group], on) => { if (['eye', 'clear'].includes(MATS[group?.materialIndex])) depth.depthWrite = depth.colorWrite = on; }; // eyes throw no shadow: on the lids and behind the cornea it only leaves dark patches
// The figure with its bones. Turn `bones[name].rotation` to move it.
export function makeKid(pose = 'ride', detail = 1) {
  const mats = [skinOf({ roughness: 0.6 }), clothMaterial(), townMaterial(THREE.MeshPhysicalMaterial, { roughness: 0.9, specularIntensity: 0.1 }), townMaterial(THREE.MeshPhysicalMaterial, { roughness: 0.2, specularIntensity: 0.35 }), hairMaterial('#806a60'), corneaMaterial()], mesh = new THREE.SkinnedMesh(kidGeometry(pose, detail), mats), J = JOINTS(pose), bones = {};
  const list = BONES.map((n, i) => { const b = new THREE.Bone(), p = PARENT[i]; b.name = n; b.position.set(...J[i].map((v, k) => v - (p < 0 ? 0 : J[p][k]))); bones[n] = b; if (p >= 0) bones[BONES[p]].add(b); return b; });
  mesh.add(list[0]); mesh.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(list)); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.name = 'person'; Object.assign(mesh, { onBeforeShadow: (...a) => shaded(a, false), onAfterShadow: (...a) => shaded(a, true) }); const root = new THREE.Group(); root.add(mesh); root.name = 'rider'; if (pose === 'stand') mesh.position.y = -DECK; const at = Object.fromEntries(BONES.map((n, i) => [n, new THREE.Vector3(...J[i])])), rig = { bones, J: at, hips: 'body', head: 'head', level: { o: mesh, y: -DECK }, ankle: s => new THREE.Vector3(s === 'R' ? LEG[pose] : -LEG[pose], 0.1, 0.045), ground: 0.1 - DECK, foot: 'foot', toe: -0.118, heel: 0.036, leg: 0.3 }; const head = new THREE.Mesh(headGeometry(), faceSkin()); head.receiveShadow = true; /* it throws no shadow: on a face this small that only leaves dark patches beside the nose */ head.frustumCulled = false; head.name = 'face'; head.position.set(-J[1][0], -J[1][1] - DROP, -J[1][2]); bones.head.add(head); bones.head.scale.setScalar(HEAD); const kid = { root, mesh, bones, mats, rig, pose, bike: [0, 0, 0, 0, 0], face: makeFace(head, bones, at) }; kid.head = head; dressed(kid, { geometry: style => kidGeometry(pose, detail, style), faceSkin, paintedSkin, girlFace, skull, mats: MATS, bones: BONES, lean: y => lean(pose, y), hair: HAIR, full: detail > 0.5 }); hands(kid, pose === 'stand' ? [1, 1] : [0, 0]); return kid;
}

const LIMBS = BONES.slice(0, 14);
// Walking, jogging and running: `far` is the angle of the stride, `much` 0 standing still to 1 moving, `run` 0 walking to 1 running.
export function walk(kid, far, much, pose = 'stand', run = 0) {
  const { bones: b, mesh, rig } = kid; hands(kid, [1 - run, 1 - run]); for (const n of LIMBS) b[n].rotation.set(0, 0, 0, 'XYZ');
  const s = Math.sin(far), c = Math.cos(far), swing = (0.72 + 0.26 * run) * much, side = (n, k, q) => { b['thigh' + n].rotation.x = k * swing + (0.1 + 0.18 * run) * much; b['shin' + n].rotation.x = -much * (0.12 + 0.12 * run + (1.05 + 0.6 * run) * Math.max(0, q) ** 1.5); b['foot' + n].rotation.x = -(b['thigh' + n].rotation.x * 0.75 + b['shin' + n].rotation.x * 0.55); b['arm' + n].rotation.set(-k * (0.75 + 0.2 * run) * much, 0, 0); b['fore' + n].rotation.set(much * (0.75 + 0.7 * run - k * 0.25), 0, 0); };
  b.body.position.copy(rig.J.body); b.body.rotation.z = b.head.rotation.z = 0; side('L', s, c); side('R', -s, -c); mesh.position.y = (pose === 'stand' ? -DECK : 0) - 0.012 * much + 0.016 * much * Math.abs(c) * (1 - run) + 0.035 * run * s * s; b.body.rotation.x = -(0.1 + 0.12 * run) * much; b.body.rotation.y = -0.07 * much * s; b.head.rotation.x = (0.07 + 0.1 * run) * much; b.head.rotation.y = 0.07 * much * s;
  if (pose === 'stand' && much < 1) standAs(kid.stance ??= stanceOf(rig.J, { hips: 'body', chest: '' }), b, 1 - much); // he stands as his father does
}

// ---- poses: see src/kidmoves.js ----
const basis = (along, side) => { const y = along.clone().normalize(), z = side.clone().addScaledVector(y, -side.dot(y)).normalize(); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(y.clone().cross(z), y, z)); };
// Two bones from S to T with the joint between them pushed towards `pole`; at rest they went from s over e to w. Returns how each is turned.
function bend(S, T, pole, s, e, w) {
  const a = e.clone().sub(s), b = w.clone().sub(e), A = a.length(), L = b.length(), to = T.clone().sub(S), d = clamp(to.length(), Math.abs(A - L) + 0.02, (A + L) * 0.9985), u = to.normalize(), side = pole.clone().addScaledVector(u, -pole.dot(u)).normalize(), c = (A * A + d * d - L * L) / (2 * d), out = Math.sqrt(Math.max(0, A * A - c * c)), rest = e.clone().sub(s).addScaledVector(w.clone().sub(s).normalize(), -e.clone().sub(s).dot(w.clone().sub(s).normalize())).normalize(), one = u.clone().multiplyScalar(c).addScaledVector(side, out), two = u.clone().multiplyScalar(d).sub(one);
  return [basis(one, side).multiply(basis(a, rest).invert()), basis(two, side).multiply(basis(b, rest).invert())];
}
const vec = p => new THREE.Vector3(p[0], p[1], p[2]);
export function strike(kid, p) {
  const { bones: b, rig: { J }, pose, mesh } = kid, lift = pose === 'stand' ? DECK : 0, at = q => { const v = vec(q); v.y += lift; return v; }, hip = at(p.hip), turned = new THREE.Quaternion().setFromEuler(new THREE.Euler(p.turn[0], p.turn[1], p.turn[2], 'YXZ')), back = turned.clone().invert(); mesh.position.y = -lift;
  b.body.position.copy(hip); b.body.quaternion.copy(turned); b.head.rotation.set(p.head[0], p.head[1], p.head[2], 'YXZ');
  const from = n => J[n].clone().sub(J.body).applyQuaternion(turned).add(hip);
  for (const [s, hand, elbow, foot, knee, i] of [['L', p.hl, p.el, p.fl, p.kl, 0], ['R', p.hr, p.er, p.fr, p.kr, 1]]) {
    const [a, f] = bend(from('arm' + s), at(hand), vec(elbow), J['arm' + s], J['fore' + s], J['hand' + s]), [t, k] = bend(from('thigh' + s), at(foot), vec(knee), J['thigh' + s], J['shin' + s], J['foot' + s]);
    b['arm' + s].quaternion.copy(back).multiply(a); b['fore' + s].quaternion.copy(a).invert().multiply(f); b['hand' + s].quaternion.identity().slerp(f.clone().invert(), p.grip[i]);
    b['thigh' + s].quaternion.copy(back).multiply(t); b['shin' + s].quaternion.copy(t).invert().multiply(k); b['foot' + s].quaternion.copy(k).invert().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(foot[3], foot[4], 0, 'YXZ')));
  }
  hands(kid, p.open); kid.bike = p.bike;
}
// open: 1 an open hand, 0 a fist, left and right
export function hands({ bones: b, pose }, open) { ['L', 'R'].forEach((s, i) => { const first = open[i] > 0.5 === (pose === 'stand'); b['hand' + s].scale.setScalar(first ? 1 : 1e-3); b['other' + s].scale.setScalar(first ? 1e-3 : 1); }); }
// Riding: both feet on the deck (much 0) or pushing (1); far: where in the push
export const kick = (kid, far, much) => strike(kid, much < 0.001 ? REST.ride : mixPose(REST.ride, pushing(far), much));
// The expressions have the names of the grown-ups', and so has the menu
export const kidKit = { MOVES, FACES: LOOKS_OF_ALL, pose(kid, id, t) { const on = kid.pose === 'stand' ? 'foot' : 'ride', p = poseOf(on, id, t); if (p) strike(kid, p); else if (on === 'foot' && knows(id)) { kid.mesh.position.y = -DECK; strikeLike(kid, id, t, DECK); hands(kid, fists(id) ? [0, 0] : [1, 1]); } else onTheSpot(kid, id, t, walk); }, wear: (kid, id, dt) => kid.face.wear(LOOKS[id] ?? id, dt) };
export const footKit = { ...kidKit, MOVES: MOVES.filter(m => m.on === 'foot') }, rideKit = { ...kidKit, MOVES: MOVES.filter(m => m.on === 'ride') }; // on foot; on the scooter
