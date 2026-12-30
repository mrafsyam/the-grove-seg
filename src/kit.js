// Tools for building smooth, detailed models: curved panels, lofts, tubes and realistic materials.
// Vehicles use metres, with x to the rider's right, y up and z towards the back.
import * as THREE from 'three';
import { pair, RECIPES } from './maps.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
const spline = (p, u) => { // smooth curve through a list of numbers or points, u 0..1
  const n = p.length - 1, s = Math.min(n - 1e-6, Math.max(0, u * n)), i = Math.floor(s), t = s - i, one = Array.isArray(p[0]);
  const at = k => k < 0 ? (one ? p[0].map((v, j) => 2 * v - p[1][j]) : 2 * p[0] - p[1]) : k > n ? (one ? p[n].map((v, j) => 2 * v - p[n - 1][j]) : 2 * p[n] - p[n - 1]) : p[k];
  const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)]; return one ? b.map((_, j) => cr(a[j], b[j], c[j], d[j], t)) : cr(a, b, c, d, t);
};
export { spline };
// A panel is a function (u, v) -> point. This one passes through a grid of points: rows run along v, columns along u.
// `crease` 0..1 sharpens the body lines along the rows; `fold` does the same across them.
const straight = (p, u) => { const n = p.length - 1, s = Math.min(n - 1e-6, Math.max(0, u * n)), i = Math.floor(s), t = s - i; return p[i].map((a, j) => a + (p[i + 1][j] - a) * t); };
const mix = (a, b, t) => t ? a.map((n, i) => n + (b[i] - n) * t) : a;
export const panel = (rows, crease = 0, fold = 0) => (u, v) => { const r = rows.map(q => mix(spline(q, u), fold ? straight(q, u) : [], fold)); return mix(spline(r, v), crease ? straight(r, v) : [], crease); };
let detail = 1; // 1 for the lobby; lower for the copy that is ridden
export const setDetail = d => { detail = d; };
const seg = (n, least = 2) => Math.max(least, Math.round(n * detail));
export const mirrored = S => (u, v) => { const p = S(u, v); return [-p[0], p[1], p[2]]; };
const normalAt = (S, u, v) => { const e = 1e-3, a = S(Math.max(0, u - e), v), b = S(Math.min(1, u + e), v), c = S(u, Math.max(0, v - e)), d = S(u, Math.min(1, v + e)); return new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).cross(new THREE.Vector3(d[0] - c[0], d[1] - c[1], d[2] - c[2])).normalize(); };

export function sheet(S, nu = 28, nv = 16, off = 0, out = null) { // mesh a panel; `out` is a point the front must face away from
  nu = seg(nu); nv = seg(nv); const pos = [], nor = [], uv = [], idx = []; let flip = 1;
  if (out) { const p = S(0.5, 0.5), n = normalAt(S, 0.5, 0.5); flip = n.x * (p[0] - out[0]) + n.y * (p[1] - out[1]) + n.z * (p[2] - out[2]) < 0 ? -1 : 1; }
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv, p = S(u, v), n = normalAt(S, u, v).multiplyScalar(flip); pos.push(p[0] + n.x * off, p[1] + n.y * off, p[2] + n.z * off); nor.push(n.x, n.y, n.z); uv.push(u, 1 - v); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; flip > 0 ? idx.push(a, b, c, b, d, c) : idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
}
// Part of a panel between two edges, for lamps, trims and lettering that follow the bodywork. Edges are lists of [u, v].
export const part = (S, top, bottom, sharp = false) => (s, t) => { const f = sharp ? straight : spline, a = f(top, s), b = f(bottom, s); return S(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t); };

// Closed body along z. Each section: [z, half width, bottom, top, squareness, centre x].
export const loftFn = sections => (u, v) => { const [z, w, b, t, q, cx = 0] = spline(sections.map(s => s.length < 6 ? [...s, 0] : s), u), a = v * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), k = 2 / Math.max(1.6, q); return [cx + Math.sign(c) * Math.abs(c) ** k * Math.max(0.001, w), (t + b) / 2 + Math.sign(s) * Math.abs(s) ** k * Math.max(0.001, (t - b) / 2), z]; };
export function loft(sections, nz = 32, na = 28) {
  nz = seg(nz); na = seg(na, 8); const S = loftFn(sections);
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= nz; i++) for (let j = 0; j < na; j++) { pos.push(...S(i / nz, j / na)); uv.push(i / nz, j / na); }
  for (let i = 0; i < nz; i++) for (let j = 0; j < na; j++) { const a = i * na + j, b = i * na + (j + 1) % na, c = a + na, d = b + na; idx.push(a, b, c, b, d, c); }
  for (const i of [0, nz]) { let y = 0, x = 0; for (let j = 0; j < na; j++) { x += pos[(i * na + j) * 3] / na; y += pos[(i * na + j) * 3 + 1] / na; } const m = pos.length / 3; pos.push(x, y, pos[i * na * 3 + 2]); uv.push(0, 0); for (let j = 0; j < na; j++) { const a = i * na + j, b = i * na + (j + 1) % na; i ? idx.push(a, b, m) : idx.push(b, a, m); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
export const tube = (pts, r, n = 10, closed = false, smooth = true) => new THREE.TubeGeometry(smooth ? new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), closed, 'catmullrom', 0.4) : new THREE.LineCurve3(new THREE.Vector3(...pts[0]), new THREE.Vector3(...pts[1])), pts.length < 3 ? 1 : seg(pts.length * 6), r, seg(n, 6), closed);
export const rod = (a, b, r0, r1 = r0, n = 14) => { const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), g = new THREE.CylinderGeometry(r1, r0, d.length(), seg(n, 6)); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())); return g.translate(...A.addScaledVector(d, 0.5).toArray()); };
// Flat outline of [z, y] points with rounded edges, `t` thick, its outer face at x.
export function plate(pts, t, x, bevel = 0.006, smooth = false) {
  const s = new THREE.Shape(); if (smooth) { s.moveTo(-pts[0][0], pts[0][1]); s.splineThru([...pts.slice(1), pts[0]].map(p => new THREE.Vector2(-p[0], p[1]))); } else pts.forEach(([z, y], i) => i ? s.lineTo(-z, y) : s.moveTo(-z, y));
  const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.0005, t - bevel * 2), bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 8 });
  g.rotateY(Math.PI / 2); return g.translate(x > 0 ? x - t + bevel : x + bevel, 0, 0); // shape x (= -z) becomes z
}
export const ring = (profile, n = 48) => { const g = new THREE.LatheGeometry(profile.map(p => new THREE.Vector2(...p)), seg(n, 10)); return g.rotateZ(Math.PI / 2); }; // profile: [radius, offset along the axle]

// Collects geometry by material, then merges each material into one mesh.
export class Kit {
  constructor() { this.parts = new Map(); }
  add(mat, geo, { at = [0, 0, 0], rot = [0, 0, 0], scale = 1, both = false } = {}) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone(); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    const m = new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot, 'YXZ')), Array.isArray(scale) ? new THREE.Vector3(...scale) : new THREE.Vector3(scale, scale, scale)); g.applyMatrix4(m);
    if (!this.parts.has(mat)) this.parts.set(mat, []); this.parts.get(mat).push(g);
    if (both) { const f = g.clone(), P = f.attributes.position, N = f.attributes.normal, U = f.attributes.uv; for (let i = 0; i < P.count; i++) { P.setX(i, -P.getX(i)); N.setX(i, -N.getX(i)); } for (let i = 0; i < P.count; i += 3) for (const A of [P, N, U]) for (let k = 0; k < A.itemSize; k++) { const a = A.array, x = a[(i + 1) * A.itemSize + k]; a[(i + 1) * A.itemSize + k] = a[(i + 2) * A.itemSize + k]; a[(i + 2) * A.itemSize + k] = x; } this.parts.get(mat).push(f); }
    return this;
  }
  build(mats) { const g = new THREE.Group(); for (const [k, list] of this.parts) { if (!mats[k]) throw Error('no material ' + k); const m = new THREE.Mesh(mergeGeometries(list), mats[k]); m.name = k; m.castShadow = !mats[k].transparent; m.receiveShadow = true; g.add(m); } return g; }
}

let env; // photo studio for reflections: dark walls, long softboxes. Made once.
export function studioLight(renderer) {
  if (env) return env; const p = new THREE.PMREMGenerator(renderer), room = new THREE.Scene();
  const put = (w, h, x, y, z, power, tint = [1, 1, 1]) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(...tint).multiplyScalar(power), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0.6, 0); room.add(m); };
  room.add(new THREE.Mesh(new THREE.BoxGeometry(16, 9, 16), new THREE.MeshBasicMaterial({ color: '#2b2e33', side: THREE.BackSide }))); const floor = new THREE.Mesh(new THREE.PlaneGeometry(16, 16), new THREE.MeshBasicMaterial({ color: '#4a4d50' })); floor.rotation.x = -Math.PI / 2; floor.position.y = -1; room.add(floor);
  put(2.2, 7, -1.9, 4.2, 0, 7); put(1.2, 7, 2.4, 4.2, 0, 5); put(1.1, 5, -7, 2, -3.5, 7, [1, 0.97, 0.92]); put(0.8, 5, -7, 2, 3, 5); put(1.1, 5, 7, 2, -3.5, 6, [0.9, 0.96, 1]); put(0.8, 5, 7, 2, 3.4, 5); put(4, 1.2, 0, 3, -7, 6); put(4, 1.2, 0, 3, 7, 4);
  env = p.fromScene(room, 0.004).texture; room.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); p.dispose(); return env;
}

export const lettering = (text, { w = 512, h = 128, font = '700 90px "Barlow Condensed", Arial', color = '#fff', draw } = {}) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.fillStyle = color; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; if (draw) draw(g, w, h); else g.fillText(text, w / 2, h / 2, w - 12); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const std = (color, roughness, metalness = 0, o = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...o });
export function materials() {
  const leather = pair(RECIPES.leather, [4, 4]), grain = pair(RECIPES.plastic, [4, 4]);
  const tread = lettering('', { w: 512, h: 128, draw: (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.strokeStyle = '#000'; g.lineWidth = 6; for (let i = -1; i < 9; i++) for (const s of [-1, 1]) { g.beginPath(); g.moveTo(i * 64 + 10, h / 2 + s * 6); g.quadraticCurveTo(i * 64 + 40, h / 2 + s * 18, i * 64 + 78, h / 2 + s * 26); g.stroke(); } } });
  const px = tread.image.getContext('2d').getImageData(0, 0, 512, 128).data, grooves = pair({ bend: 2.5, rough: h => 0.95 - 0.2 * h, height: (u, v) => px[(Math.round(v * 128) % 128 * 512 + Math.round(u * 512) % 512) * 4] / 255 }, [5, 1], 512, 128);
  return {
    paint: new THREE.MeshPhysicalMaterial({ color: '#050506', roughness: 0.28, metalness: 0.15, clearcoat: 1, clearcoatRoughness: 0.02, side: THREE.DoubleSide }),
    satin: std('#101113', 0.46, 0.05, { side: THREE.DoubleSide }), plastic: std('#151618', 1, 0, { side: THREE.DoubleSide, ...grain, normalScale: new THREE.Vector2(0.45, 0.45) }), dark: std('#08090a', 0.85, 0, { side: THREE.DoubleSide }),
    seat: std('#1b1c1f', 1, 0, { ...leather, normalScale: new THREE.Vector2(0.6, 0.6) }), stitch: std('#54565c', 0.8), rubber: std('#101113', 1, 0, { ...grain, normalScale: new THREE.Vector2(0.3, 0.3) }), tyre: std('#141517', 1, 0, { ...grooves }),
    gold: std('#b98a45', 0.34, 0.95), steel: std('#b9bdc2', 0.28, 1), chrome: std('#e6e8ea', 0.1, 1), alloy: std('#85898e', 0.42, 0.9), accent: std('#7a2ad0', 0.3, 0.7, { side: THREE.DoubleSide }),
    lens: new THREE.MeshPhysicalMaterial({ color: '#dfe7ec', roughness: 0.04, metalness: 0, transparent: true, opacity: 0.2, clearcoat: 1, clearcoatRoughness: 0, side: THREE.DoubleSide, depthWrite: false }),
    smoke: new THREE.MeshPhysicalMaterial({ color: '#0c0e10', roughness: 0.03, transparent: true, opacity: 0.74, clearcoat: 1, clearcoatRoughness: 0, side: THREE.DoubleSide, depthWrite: false }),
    lamp: std('#ffffff', 0.3, 0, { emissive: '#f4f8ff', emissiveIntensity: 1.5, side: THREE.DoubleSide }), amber: std('#ffb000', 0.25, 0, { emissive: '#ff9a00', emissiveIntensity: 0.35, side: THREE.DoubleSide }), yellow: std('#ffe11a', 0.3, 0, { emissive: '#ffd800', emissiveIntensity: 0.6 }), tail: std('#c0120c', 0.2, 0, { emissive: '#ff1a0c', emissiveIntensity: 0.7, side: THREE.DoubleSide }), red: std('#c21d25', 0.42), white: std('#eceeee', 0.4), mirror: std('#cfd8de', 0.02, 1),
  };
}
export const decal = (map, o = {}) => new THREE.MeshStandardMaterial({ map, transparent: true, roughness: 0.3, metalness: 0.1, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, side: THREE.DoubleSide, ...o });
