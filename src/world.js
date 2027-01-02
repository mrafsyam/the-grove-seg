import { PLANS } from './plans.js';
import { broken, flicker, flickering, nightOf } from './streetlights.js';
import * as THREE from 'three';
import { lit, night, townMaterial } from './build.js';
import { windowsOf } from './windows.js';
import { loadScans } from './surfaces.js';
import { groundNoise, paved, time } from './noise.js';
import { litAt, lookAt, sunAt } from './day.js';
import SKIES from './skies.json' with { type: 'json' };
import { SKY, hazeOf, paintSky, skyLight, skyMirror, shade, shineOf, skyUniforms, turned } from './sky.js';
import { FLAT, sunSize } from './fx.js';
import { PARK, VARIANTS as PLANT, makeStreetTrees, streetTree } from './streettree.js';
import { bedMesh, riverOf, riverPlants } from './river.js';
import { makeHills, toEdge } from './hills.js';
import { moundGeometry, moundOf } from './mound.js';
import { makeParticles } from './particles.js';
import { makeCarpark } from './carpark.js';
import { KINDS, allCars, carKind, inPorch, porchOf } from './cars.js';
import { makeHomes } from './homes.js';
import { piece } from './pieces.js';
import { makePark } from './park.js';
import { crownTops } from './crows.js';
import { makeScatter } from './scatter.js';
import { ARM, LEAFY, MAKE, arm } from './roadside.js';
import { meshFirs } from './playground.js';
import { bareTree, tallTree } from './courtside.js';
import { HOOP, PLAY, courtPlace, driveways, parkPaths } from './props.js';
import * as M from './models.js';
import * as V from './villa.js';
import { closestOnSegment, inPolygon, forward, headingOf, right } from './geo.js';

export const SIGNS = [['KEDAI KARI', '#b3261e'], ['KEDAI RUNCIT', '#0e6b45'], ['KEDAI 24 JAM', '#d9581c'], ['DOBI 29', '#1f5fa8'], ['RESTORAN', '#8a1f3d'], ['PASAR MINI', '#1b7a6e'], ['KLINIK', '#0f7f9c'], ['KOPITIAM', '#6b3f22'], ['FARMASI', '#2d8a3e'], ['BAKERI', '#c4802a'], ['MANIS BAGUS', '#a83a6b'], ['ROTI CANAI', '#d08a12'], ['GUNTING RAMBUT', '#39414a'], ['ALAT TULIS', '#3b4fa0'], ['TOM YAM', '#c23a22']];
const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };

// The town is flat, so the ground is a stack of layers at the same height. They are drawn after everything
// that stands up, top layer first, and the stencil marks what is done: each pixel is shaded only once,
// junctions stay clean and surfaces never flicker against each other. The sky fills whatever is left.
let layer = 0;
const once = { stencilWrite: true, stencilRef: 1, stencilFuncMask: 1, stencilFunc: THREE.NotEqualStencilFunc, stencilZPass: THREE.ReplaceStencilOp, stencilZFail: THREE.ReplaceStencilOp };
function ground(scene, tris, color, kind, extra = {}, y = 0) {
  const pos = [], nor = [];
  for (let i = 0; i < tris.length; i += 3) { // every triangle must face up
    const [a, b, c] = [tris[i], tris[i + 1], tris[i + 2]];
    if ((b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]) < 0) { tris[i + 1] = c; tris[i + 2] = b; }
  }
  const at = typeof y === 'function' ? y : () => y; for (const [x, z] of tris) { pos.push(x, at(x, z), z); nor.push(0, 1, 0); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  const m = new THREE.Mesh(g, groundNoise(new THREE.MeshStandardMaterial({ color, depthWrite: false, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 40, ...once, ...extra }), kind));
  m.renderOrder = 1000 - layer++; m.receiveShadow = true; m.frustumCulled = false; m.layers.set(FLAT); scene.add(m); return m;
}
const RIVERBED = ['longGrass', 'bush', 'rocks']; // what stands on the bed of the dry river
const quad = (a, b, c, d) => [a, b, c, a, c, d];
function ribbon(p, half, shift = 0) {
  const side = p.map((q, i) => { // mitred normal at each point
    const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], n = (u, v) => right(headingOf(v[0] - u[0], v[1] - u[1])), n0 = i ? n(a, q) : n(q, b), n1 = i < p.length - 1 ? n(q, b) : n0;
    const x = n0[0] + n1[0], z = n0[1] + n1[1], l = Math.hypot(x, z) || 1, k = 1 / Math.max(0.5, (x * n0[0] + z * n0[1]) / l); return [x / l * k, z / l * k];
  });
  const at = (i, o) => [p[i][0] + side[i][0] * o, p[i][1] + side[i][1] * o], out = [];
  for (let i = 1; i < p.length; i++) out.push(...quad(at(i - 1, shift - half), at(i, shift - half), at(i, shift + half), at(i - 1, shift + half)));
  return out;
}
const disc = ([x, z], r, n = 14) => { const o = []; for (let i = 0; i < n; i++) o.push([x, z], ...[i, i + 1].map(k => [x + Math.cos(k / n * 6.28319) * r, z + Math.sin(k / n * 6.28319) * r])); return o; };
const fill = p => { const pts = p.slice(0, -1); return THREE.ShapeUtils.triangulateShape(pts.map(q => new THREE.Vector2(...q)), []).flatMap(t => t.map(i => pts[i])); };
// The dry river lies below the level ground. Its outline is marked first, its bed is drawn only where the eye looks in through that hole, and the level ground then leaves those pixels alone.
function sunken(scene, river) {
  const hole = ground(scene, river.beds.flatMap(b => fill([...b.ring, b.ring[0]])), '#000', 'grass', { colorWrite: false, stencilRef: 3, stencilFuncMask: 255, stencilFunc: THREE.AlwaysStencilFunc, stencilZFail: THREE.KeepStencilOp }); hole.renderOrder = 100; layer--;
  const show = (pos, idx, color, kind, order) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); const m = new THREE.Mesh(g, groundNoise(new THREE.MeshStandardMaterial({ color, stencilWrite: true, stencilRef: 2, stencilFuncMask: 2, stencilWriteMask: 2, stencilFunc: THREE.EqualStencilFunc, stencilZPass: THREE.ZeroStencilOp, stencilZFail: THREE.ZeroStencilOp }), kind)); m.renderOrder = order; m.receiveShadow = true; m.layers.set(FLAT); m.name = 'river'; scene.add(m); };
  for (const b of river.beds) {
    const strip = (half, up) => { const line = [...along(b.stones, 1, 0)], pos = [], idx = []; line.forEach(([x, z], i) => { const [ax, az] = line[Math.max(0, i - 1)], [bx, bz] = line[Math.min(line.length - 1, i + 1)], l = Math.hypot(bx - ax, bz - az), w = half * (0.72 + 0.3 * Math.sin(i * 0.6) + 0.16 * Math.sin(i * 1.7)); for (let k = -2; k <= 2; k++) { const u = x - (bz - az) / l * w * k / 2, v = z + (bx - ax) / l * w * k / 2; pos.push(u, river.at(u, v) + up, v); } if (i) for (let k = 0; k < 4; k++) { const q = i * 5 + k; idx.push(q - 5, q - 4, q, q - 4, q + 1, q); } }); return [pos, idx]; };
    show(...strip(b.wide * 0.16, 0.07), '#5d5647', 'dirt', 101); show(...strip(b.wide, 0.05), '#b59a85', 'dirt', 102); const { pos, idx } = bedMesh(river, b); show(pos, idx, '#6d9a40', 'grass', 103);
  }
}
const tipsOf = g => { const p = g.attributes.position, out = []; for (let a = 0; a < 9; a++) { let best = null; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), t = ((Math.atan2(z, x) + 6.28319) % 6.28319) / 6.28319 * 9; if (Math.floor(t) === a && y > (best?.[1] ?? 5)) best = [x, y, z]; } if (best) out.push(best); } return out; }; // the highest point on each side of a tree
function* along(p, gap, from = gap / 2) { let left = from; for (let i = 1; i < p.length; i++) { const [ax, az] = p[i - 1], [bx, bz] = p[i], l = Math.hypot(bx - ax, bz - az), h = headingOf(bx - ax, bz - az); for (; left < l; left += gap) yield [ax + (bx - ax) * left / l, az + (bz - az) * left / l, h]; left -= l; } }
const dash = (x, z, h, len, w) => { const [fx, fz] = forward(h), [rx, rz] = right(h), c = (u, v) => [x + rx * u + fx * v, z + rz * u + fz * v]; return quad(c(-w, -len), c(w, -len), c(w, len), c(-w, len)); };

export function buildWorld(scene, W, roadIndex, opts) {
  if (typeof document !== 'undefined') loadScans();
  const B = 2600;
  const river = riverOf(W.river, W.areas.water); sunken(scene, river);
  ground(scene, quad([-B, -B], [B, -B], [B, B], [-B, B]), '#6f9a4a', 'grass');
  ground(scene, W.areas.forest.flatMap(fill), '#4f7a38', 'grass'); ground(scene, W.areas.orchard.flatMap(fill), '#62883c', 'grass');
  ground(scene, W.areas.bare.flatMap(fill), '#c2a177', 'dirt');
  ground(scene, W.areas.park.flatMap(fill), '#82b454', 'grass'); ground(scene, W.areas.shop.flatMap(fill), '#a9a59c', 'paved');
  const wet = W.areas.water.filter(p => !river.dry(p)); ground(scene, wet.flatMap(p => [...ribbon(p, 2.2)]), '#a99a70', 'dirt');
  const water = ground(scene, wet.flatMap(fill), '#4f93a8', 'water');
  const of = (...k) => W.roads.filter(r => k.includes(r.k)), meets = ([x, z], r) => of('street').some(o => o !== r && o.p.slice(1).some((q, i) => closestOnSegment(x, z, ...o.p[i], ...q).d < 1.3) && [o.p[0], o.p.at(-1)].every(q => Math.hypot(q[0] - x, q[1] - z) > 12)), caps = (r, e) => [...ribbon(r.p, r.w / 2 + e), ...[r.p[0], r.p.at(-1)].flatMap(q => r.kerb && meets(q, r) ? [] : disc(q, r.w / 2 + e))]; // a street that ends in the middle of another one does not bulge out on its far side
  { const n = {}; for (const [, , , h] of W.houses) { const k = Math.round((h % (Math.PI / 2) + Math.PI / 2) % (Math.PI / 2) * 50) / 50; n[k] = (n[k] ?? 0) + 1; } paved.value = +Object.keys(n).sort((a, b) => n[b] - n[a])[0]; }
  ground(scene, of('street').filter(r => !r.kerb).flatMap(r => caps(r, 1.7)), '#b9b4a8', 'paved'); ground(scene, of('street').filter(r => r.kerb).flatMap(r => caps(r, 0.34)), '#c9c4b6', 'slab'); ground(scene, of('primary', 'main').flatMap(r => caps(r, 1.1)), '#a8a294', 'paved');
  if (W.way) { const [a, b, c, d] = W.way, far = (p, q, k) => [q[0] + (q[0] - p[0]) * k, q[1] + (q[1] - p[1]) * k], verge = [[far(b, a, 0.55), far(a, b, 1)], [c, far(c, d, 0.15)]]; ground(scene, verge.flatMap(p => [1, -1].flatMap(s => ribbon(p, 0.75, s * 4.3))), '#82b454', 'grass'); ground(scene, verge.flatMap(p => [1, -1].flatMap(s => ribbon(p, 0.17, s * 3.42))), '#c9c4b6', 'slab'); // along the way in the grass comes up to the kerb
    ground(scene, ribbon([b, c], 2.95), '#c9c4b6', 'slab'); ground(scene, ribbon([b, c], 2.7), '#85868a', 'tar'); } // and its lane is as wide as the real one
  ground(scene, of('track').flatMap(r => caps(r, 0)), '#a5885c', 'dirt'); ground(scene, of('lane').filter(r => r.b).flatMap(r => ribbon(r.p, 3)), '#a5a298', 'slab'); ground(scene, of('lane').flatMap(r => caps(r, 0)), '#85868a', 'tar');
  ground(scene, of('street').flatMap(r => caps(r, 0)), '#66696e', 'tar'); ground(scene, of('main').flatMap(r => caps(r, 0)), '#5b5e64', 'tar'); ground(scene, of('primary').flatMap(r => caps(r, 0)), '#54575d', 'tar');
  ground(scene, driveways(W, roadIndex).flatMap(q => quad(...q)), '#c6c1b6', 'slab');
  const villa = V.villaOf(W); if (villa) { villa.fence = W.gardens.find(g => g.villa).p.map(q => villa.local(...q)); V.lay(villa, villa.fence, (tris, color, kind) => ground(scene, tris, color, kind), m => V.clear(villa, m)); }
  const paint = [];
  for (const r of of('street')) { // dashes down the middle of the streets of The Grove
    const clear = (x, z) => inPolygon(x, z, W.outline) || r.o; for (const [x, z, h] of along(r.p, 3.4)) if (clear(x, z) && ((roadIndex.nearest(x, z, 14, o => o !== r && o.k === 'street')?.edge ?? 9) > 1.4)) paint.push(...dash(x, z, h, 0.62, 0.055));
    if (r.o) for (const [x, z, h] of along(r.p, 2)) for (const s of [-1, 1]) { const [rx, rz] = right(h), o = s * (r.w / 2 - 0.22), px = x + rx * o, pz = z + rz * o; if ((roadIndex.nearest(px, pz, 14, o => o !== r)?.edge ?? 9) > 0.3) paint.push(...dash(px, pz, h, 1.02, 0.05)); }
  }
  const boxed = [];
  for (const [kind, x, z, h, side] of W.marks ?? []) { // arrows, the line to stop at, and a yellow box to keep clear
    const [fx, fz] = forward(h), [rx, rz] = right(h), at = (u, v) => [x + rx * u * side + fx * v, z + rz * u * side + fz * v], bar = (u0, v0, u1, v1) => quad(at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)), tip = (u, v, a, b) => [at(u + a * 1.0, v + b * 1.0), at(u - b * 0.42, v + a * 0.42), at(u + b * 0.42, v - a * 0.42)];
    if (kind === 'straight') paint.push(...bar(-0.08, -1.7, 0.08, 0.7), ...tip(0, 0.7, 0, 1)); if (kind === 'turn') paint.push(...bar(-0.08, -1.7, 0.08, 0.6), ...bar(-0.08, 0.44, 0.5, 0.6), ...tip(0.5, 0.52, 1, 0)); if (kind === 'tee') paint.push(...bar(-0.08, -1.6, 0.08, 0.5), ...bar(-0.9, 0.36, 0.9, 0.5), ...tip(0.9, 0.43, 1, 0), ...tip(-0.9, 0.43, -1, 0));
    if (kind === 'stop') paint.push(...bar(-3.0, -0.1, 0.1, 0.1), ...bar(0, -5, 0.1, 0)); if (kind === 'box') { const w = 3.1; for (const [a, b, c, d] of [[-w, -w, w, 0.14 - w], [-w, w - 0.14, w, w], [-w, -w, 0.14 - w, w], [w - 0.14, -w, w, w]]) boxed.push(...bar(a, b, c, d)); for (let i = -2; i <= 2; i++) for (const s of [-1, 1]) { const o = i * 1.5, l = w - Math.abs(o) / 2, p = 0.07, c = (u, v) => at(u * s, v), m = o / 2; boxed.push(...quad(c(m - l + p, -m - l - p), c(m - l - p, -m - l + p), c(m + l - p, -m + l + p), c(m + l + p, -m + l - p))); } }
  }
  ground(scene, boxed, '#d9a92c', 'paint');
  for (const r of of('primary', 'main')) {
    const clear = (x, z) => { const n = roadIndex.nearest(x, z, 14, o => o !== r && o.k !== 'lane' && o.k !== 'track' && !(o.n === r.n && o.o === r.o)); return !n || n.edge > 0.3; };
    for (const [x, z, h] of along(r.p, 9)) if (clear(x, z)) paint.push(...dash(x, z, h, 1.9, 0.07));
    for (const [x, z, h] of along(r.p, 4)) for (const s of [-1, 1]) { const [rx, rz] = right(h), o = s * (r.w / 2 - 0.35), px = x + rx * o, pz = z + rz * o; if (clear(px, pz)) paint.push(...dash(px, pz, h, 2.02, 0.06)); }
  }
  ground(scene, paint, '#ebe8dc', 'paint');

  const hill = moundOf(W.mound); { const m = new THREE.Mesh(moundGeometry(hill), groundNoise(new THREE.MeshStandardMaterial({ color: '#82b454' }), 'grass')); m.receiveShadow = true; m.layers.set(FLAT); scene.add(m); }
  { // the park's basketball court: one hoop, painted lines
    const C = W.court, c = courtPlace(C), bar = (u0, v0, u1, v1) => quad(c(u0, v0), c(u1, v0), c(u1, v1), c(u0, v1)), L = 0.035, K = W.park, high = (x, z) => hill.at(x, z) + 0.045, END = -8.2, MID = -6, FREE = 2.2, RING = 7.14, lines = [], thin = [];
    const lay = (tris, color, kind) => ground(scene, tris, color, kind, { polygonOffset: false }, high), blob = (u, v, a, b) => { const o = []; for (let i = 0; i < 14; i++) o.push(c(u, v), ...[i, i + 1].map(k => { const t = k / 14 * 6.28319, r = 1 + 0.16 * Math.sin(t * 3 + u * 5) + 0.08 * Math.sin(t * 5 + v); return c(u + Math.cos(t) * a * r, v + Math.sin(t) * b * r); })); return o; };
    const paths = parkPaths(W).map(([p, w]) => [[...along(p, 0.5, 0)].map(q => [q[0], q[1]]).concat([p.at(-1)]), w]); // in short pieces, so that they follow the bank down to the road
    const pave = K.paved.flatMap(([a, b, d, e]) => quad(c(...a), c(...b), c(...d), c(...e))), concrete = '#d3cac6'; lay([...pave, ...paths.flatMap(([p, w]) => ribbon(p, w / 2))], concrete, 'slab');
    for (const [p, w] of paths) for (const [x, z, h] of along(p, 2.9)) thin.push(...dash(x, z, h, 0.012, w / 2)); for (const v of [-5.3, -2.3, 0.7, 3.7, 6.7]) thin.push(...bar(-9.15, v - 0.012, -7.55, v + 0.012)); for (let u = -6; u < 8; u += 2.9) thin.push(...bar(u - 0.012, -9.6, u + 0.012, END)); lay(thin, '#6d655c', 'slab');
    { const E = K.entry, bit = p => [...along(p, 0.5, 0)].map(q => [q[0], q[1]]).concat([p.at(-1)]); lay(E.beds.flatMap(([, p, w]) => [...ribbon(bit(p), w / 2 + 0.2), ...disc(p[0], w / 2 + 0.2), ...disc(p.at(-1), w / 2 + 0.2)]), '#a5804f', 'dirt'); const [a, b] = E.path, l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = (b[1] - a[1]) / l * 1.17, nz = -(b[0] - a[0]) / l * 1.17; for (const s of [-1, 1]) lay(ribbon(bit(E.path.map(([x, z]) => [x + nx * s, z + nz * s])), 0.07), '#aaa391', 'slab'); lay(ribbon(bit(E.strip), 0.17), '#d8c07a', 'slab'); } // the side entrance, like the small park's: soil under the beds, edges and a yellow guiding strip
    lay(K.stains.flatMap(q => blob(...q)), '#9c8a74', 'slab');
    for (const floor of [K.rubber, K.gym]) { // the soft floor of each exercise corner: red, with a green and an orange wave
      const [a, b, d, e] = floor, mix = (s, t) => { const q = k => (a[k] + (b[k] - a[k]) * s) * (1 - t) + (e[k] + (d[k] - e[k]) * s) * t; return c(q(0), q(1)); }, wave = (from, to) => { const o = []; for (let i = 0; i < 12; i++) { const s = i / 12, n = (i + 1) / 12, y = (v, k) => Math.min(1, Math.max(0, v + 0.05 * Math.sin(k * 7))); o.push(...quad(mix(s, y(from, s)), mix(n, y(from, n)), mix(n, y(to, n)), mix(s, y(to, s)))); } return o; };
      lay(wave(-0.1, 1.1), '#9d4547', 'slab'); lay(wave(0.3, 0.78), '#c17a3c', 'slab'); lay(wave(0.42, 0.68), '#3c7a60', 'slab'); }
    { // the playground's soft floor, the guiding strips along the ring path, and the pebbles to walk on barefoot
      const small = t => { const o = []; for (let i = 0; i < t.length; i += 3) { const [a, b, d] = [t[i], t[i + 1], t[i + 2]], l = [[a, b, d], [b, d, a], [d, a, b]].map(([p, q, r]) => [Math.hypot(p[0] - q[0], p[1] - q[1]), p, q, r]).sort((x, y) => y[0] - x[0])[0]; if (l[0] < 1.6) o.push(a, b, d); else { const m = [(l[1][0] + l[2][0]) / 2, (l[1][1] + l[2][1]) / 2]; o.push(...small([l[1], m, l[3]]), ...small([m, l[2], l[3]])); } } return o; }; // in small pieces, so that it follows the ground
      const shape = p => { const q = p.map(t => c(...t)); return small(fill([...q, q[0]])); }, Y = K.play; { const [a, b, , d] = K.pebbles, dots = [], under = [], n = 46, r = 18, on = (s, t) => [0, 1].map(k => a[k] + (b[k] - a[k]) * s + (d[k] - a[k]) * t); for (let i = 0; i < n; i++) for (let j = 0; j < r; j++) { if (i % 9 && j % 9) dots.push(...disc(c(...on((i + 0.5) / n, (j + 0.5) / r)), 0.036, 5)); } for (let i = 0; i < 9; i++) for (let j = 0; j < 6; j++) under.push(...quad(c(...on(i / 9, j / 6)), c(...on((i + 1) / 9, j / 6)), c(...on((i + 1) / 9, (j + 1) / 6)), c(...on(i / 9, (j + 1) / 6)))); lay(under, '#c9c4bb', 'slab'); lay(dots, '#f0ede6', 'paint'); }
      lay(shape(Y.edge), '#375549', 'slab'); lay(shape(Y.blue), '#33586a', 'slab'); for (const p of Y.clay) lay(shape(p), '#7d4a42', 'slab'); lay(Y.bands.flatMap(([p, w]) => ribbon(p.map(t => c(...t)), w / 2)), '#a67c38', 'slab'); lay(Y.rings.flatMap(q => blob(...q)), '#874740', 'slab'); lay(Y.worn.flatMap(([u, v, a, b]) => Array.from({ length: 9 }, (_, i) => { const t = i * 2.4 + u, k = Math.sqrt(i / 9); return blob(u + Math.cos(t) * k * a, v + Math.sin(t) * k * b, a * (0.5 - 0.035 * i), b * (0.5 - 0.035 * i)); }).flat()), '#94605a', 'slab');
      const strips = K.strips.map(([p, w]) => [p.map(t => c(...t)), w]); lay(strips.flatMap(([p, w]) => ribbon(p, w / 2)), '#c9a04e', 'slab'); lay(strips.flatMap(([p, w]) => [...along(p, 0.3)].flatMap(([x, z, h]) => dash(x, z, h, 0.012, w / 2))), '#9c7a39', 'slab'); }
    lay(bar(-7.5, END, 7.5, 8), '#64887a', 'slab'); lay(K.worn.flatMap(q => blob(...q)), '#7c9d90', 'slab'); lay([...disc(c(0, MID), 1.8, 40), ...disc(c(0, FREE), 1.8, 40)], '#783452', 'slab');
    const line = (a, b, d, e) => lines.push(...bar(Math.min(a, d) - L, Math.min(b, e) - L, Math.max(a, d) + L, Math.max(b, e) + L)), arc = (v, r, a0, a1, n, gap = 1) => { for (let i = 0; i < n; i++) { const p = a0 + (a1 - a0) * i / n, q = a0 + (a1 - a0) * (i + gap) / n, at = (a, k) => c(Math.cos(a) * k, v - Math.sin(a) * k); lines.push(...quad(at(p, r - L), at(q, r - L), at(q, r + L), at(p, r + L))); } };
    for (const s of [-1, 1]) { line(s * 7.5, END, s * 7.5, 8); line(s * 2.45, FREE, s * 2.45, 8); line(s * 6.6, RING - 1.41, s * 6.6, 8); } line(-7.5, 8, 7.5, 8); line(-7.5, END, 7.5, END); line(-7.5, MID, 7.5, MID); line(-2.45, FREE, 2.45, FREE);
    arc(RING, 6.75, 0.2106, 2.931, 44); arc(MID, 1.8, 0, 6.28319, 44); arc(FREE, 1.8, 0, 3.14159, 22); arc(FREE, 1.8, 3.14159, 6.28319, 9, 0.55); // the half towards the hoop is dashed
    lay(lines, '#ece8dd', 'paint');
  }
  { // the small park's winding path, its yellow guiding strips and the soil under the flower beds
    const P = W.garden.path; ground(scene, W.garden.beds.flatMap(([, p, w]) => [...ribbon(p, w / 2 + 0.2), ...disc(p[0], w / 2 + 0.2), ...disc(p.at(-1), w / 2 + 0.2)]), '#a5804f', 'dirt');
    ground(scene, W.garden.shelters.flatMap(([x, z, h]) => { const [fx, fz] = forward(h), [rx, rz] = right(h), c = (u, v) => [x + rx * u + fx * v, z + rz * u + fz * v]; return quad(c(-2.3, -2.1), c(2.3, -2.1), c(2.3, 2.1), c(-2.3, 2.1)); }), '#8d8f90', 'slab');
    ground(scene, ribbon(P, 1.05), '#aaa391', 'slab'); ground(scene, ribbon(P, 0.92), '#d3ccba', 'slab');
    ground(scene, [[0, 7], [16, 27], [38, 50], [58, 66], [74, 81]].flatMap(([a, b]) => ribbon(P.slice(a, b), 0.17)), '#d8c07a', 'slab');
  }


  // ---- everything that stands up, in 250 m cells so far ones can be skipped ----
  const mat = townMaterial(THREE.MeshStandardMaterial, {}, 'wall'), leafMat = townMaterial(THREE.MeshStandardMaterial, {}, 'leaf'), CELL = 120, cells = new Map();
  const cell = (x, z) => { const k = Math.floor(x / CELL) + ',' + Math.floor(z / CELL); if (!cells.has(k)) { const g = new THREE.Group(); g.userData = { x: (Math.floor(x / CELL) + 0.5) * CELL, z: (Math.floor(z / CELL) + 0.5) * CELL, kinds: new Map() }; cells.set(k, g); scene.add(g); } return cells.get(k); };
  const put = (kind, x, z, h, s = 1, tint = null, home = null) => { const m = cell(x, z).userData.kinds; if (!m.has(kind)) m.set(kind, []); m.get(kind).push([x, z, h, s, tint, home]); };
  const rand = (x, z, k = 1) => { const v = Math.sin(x * 12.9898 * k + z * 78.233) * 43758.5453; return v - Math.floor(v); };
  const pick = (a, r) => a[Math.floor(r * a.length)];
  const PLASTER = ['#f4efe4', '#efe6d2', '#f1ead9', '#e8e6df', '#f3e2cb', '#e6ebe6', '#f0dccb'], TIMBER = ['#d9b98a', '#8fc0b2', '#e8d9a8', '#c98d6a', '#a8c4d6', '#efe8da'];
  const homes = [];
  for (const [n, [t, x, z, h, w, d, v]] of W.houses.entries()) {
    const r = rand(x, z), zs = d / (t === 1 ? 10 : t === 3 ? 17 : 14);
    if (t === 3) { const at = [x, z, h, [w / 7, 1, 1]]; const long = v & 16; const home = { n, x, z, h, w, v, car: inPorch(x, z) && !(v & 768) && { ...KINDS[carKind(x, z)], ...porchOf(v) }, y: hill.at(x, z) }; homes.push(home); put(W.looks?.[n] ? 'grove#' + n : v & 128 ? 'lot' + (v & ~64) : long ? 'long' + (v & 1) + (v & 32 ? 'B' : 'A') : 'grove' + (v & 3), ...at, null, home); if (W.looks?.[n]) home.look = W.looks[n]; if (!(v & V.VILLA)) put('end' + (v & 1) + (v & 64 ? 'gate' : 'wall') + (long ? 'P' : 'M'), ...at, null, home); if (v & 4 && !(v & V.VILLA)) put(v & 128 ? long ? 'sideLP' : 'sideLM' : long ? 'longL' : W.looks?.[n]?.side ? 'side#' + n : 'endL', ...at); if (v & 8) put(v & 128 ? long ? 'sideRP' : 'sideRM' : long ? 'longR' : W.looks?.[n]?.side ? 'side#' + n : 'endR', ...at); continue; }
    put(t === 1 ? 'kampung' + v : t === 2 ? 'semi' : 'terrace' + v, x, z, h, [1, 1, zs], pick(t === 1 ? TIMBER : t === 2 ? PLASTER.slice(0, 4) : PLASTER, r));
  }
  for (const g of W.gardens) { // fenced lawns of the corner lots
    if (g.villa) continue; if (g.p) { g.p.slice(1).forEach(([x1, z1], i) => { const [x0, z0] = g.p[i], L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / 2.5)), a = Math.atan2(z1 - z0, x1 - x0); for (let j = 0; j < n; j++) { const t = (j + 0.5) / n; put(g.wall && i >= g.wall[1] && i < g.wall[2] ? g.wall[0] : 'brc', x0 + (x1 - x0) * t, z0 + (z1 - z0) * t, a, [L / n / 2.5, 1, 1]); } }); continue; } // as in the photos: along the verge, with the corner cut off
    const [fx, fz] = forward(g.h), [rx, rz] = right(g.h), run = (u0, v0, u1, v1) => { const L = Math.hypot(u1 - u0, v1 - v0), n = Math.max(1, Math.round(L / 2.5)), a = g.h + Math.atan2(-(v1 - v0), u1 - u0); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, u = u0 + (u1 - u0) * t, v = v0 + (v1 - v0) * t; put('fence', g.x + rx * u + fx * v, g.z + rz * u + fz * v, a, [L / n / 2.5, 1, 1]); } };
    const w = g.w / 2, d = g.d / 2, o = g.s * w; run(-w, d, w, d); run(o, d, o, -d); run(w, -d, -w, -d);
  }
  for (const [kind, x, z, h, s] of [...W.items, ...W.props ?? []]) put(kind, x, z, h, s);
  for (const [x, z, h, w, kind] of W.fence) put(kind ?? 'railing', x, z, h, [w / 2.5, 1, 1]);
  for (const [kind, x, z, h, s] of riverPlants(river)) put(kind, x, z, h, s);
  for (const b of W.shops) put('shop', b.x, b.z, b.h, [1, 1, b.d / 14], pick(['#efe3c8', '#dfe6e2', '#f0d9c4', '#e9e7e0'], rand(b.x, b.z)));
  for (const b of W.blocks) { const [rx, rz] = right(b.h), n = Math.round(b.w) + 2; for (let i = 0; i < n; i++) { const o = i - (n - 1) / 2; put('block', b.x + rx * o, b.z + rz * o, b.h, 1, i % 2 ? '#d6322a' : '#f4f2ea'); } }
  W.lamps.forEach(([x, z, h], i) => { put(W.lamps[i][3] === 2 ? 'lamp2' : 'lamp', x, z, h); put('lampHead', x, z, h, 1, '#ffffff'); });
  const byOpen = (x, z) => roadIndex.nearest(x, z, 60, r => !r.s && r.k !== 'track') !== null;
  for (const [t, x, z, s] of W.trees) if (t !== 3 && t !== 5) put(t < 4 && !byOpen(x, z) ? 'far' : ['tree', 'oil', 'coco', , 'shade', , 'tall', 'bare'][t], x, z, rand(x, z) * 6.28, s, pick(['#ffffff', '#e4efd8', '#f7f3d6', '#d6e8cf'], rand(x, z, 2)));
  const geo = { ...Object.fromEntries(['longGrass', 'bush', 'rocks', ...new Set(W.fence.flatMap(f => f[4] ? [f[4]] : []))].map(k => [k, MAKE[k]()])), tall: tallTree(), bare: bareTree(), grove0: M.grove(0, 1), grove1: M.grove(0, -1), grove2: M.grove(1, 1), grove3: M.grove(1, -1), endL: M.sideOf(-1), endR: M.sideOf(1), ...Object.fromEntries(Object.entries(W.looks ?? {}).flatMap(([n, look]) => { const v = W.houses[n][6], f = v & 1 ? -1 : 1; return [['grove#' + n, M.grove(v >> 1 & 1, f, null, 0, false, look)], ...(look.side ? [['side#' + n, M.sideOf(v & 4 ? -1 : 1, look.side)]] : [])]; })), ...Object.fromEntries([...new Set([...(W.props ?? []).map(q => q[0]), ...W.gardens.flatMap(g => g.wall ? [g.wall[0]] : [])])].map(k => [k, MAKE[k]()])), lamp2: M.lamp(2), ...Object.fromEntries([...new Set(W.houses.filter(h => h[0] === 3 && h[6] & 128).map(h => h[6] & ~64))].map(v => ['lot' + v, M.lot(v)])), sideLM: M.cornerSide(-1), sideRM: M.cornerSide(1), sideLP: M.pineCorner(-1), sideRP: M.pineCorner(1), brc: M.brc(), stop: M.stopPole(), cabinet: M.cabinet(), marker: M.marker(), planter: M.planter(), cover: M.cover(), long0A: M.longRoof(1, PLANS[1]), long1A: M.longRoof(-1, PLANS[1]), long0B: M.longRoof(1, PLANS[2]), long1B: M.longRoof(-1, PLANS[2]), ...Object.fromEntries([0, 1].flatMap(f => ['gate', 'wall'].flatMap(e => ['M', 'P'].map((t, i) => [`end${f}${e}${t}`, M.yardEnd(PLANS[i], e === 'gate', f ? -1 : 1)])))), longL: M.longRoofSide(-1), longR: M.longRoofSide(1), fence: M.fence(), railing: M.railing(), block: M.block(), shop: M.shop(), semi: M.semi(), lamp: M.lamp(), lampHead: M.lampHead(), tree: M.rainTree(), shade: M.shadeTree(), far: M.farTree(), oil: M.palm(true), coco: M.palm(false), terrace0: M.terrace(0), terrace1: M.terrace(1), terrace2: M.terrace(2), kampung0: M.kampung(0), kampung1: M.kampung(1), kampung2: M.kampung(2) };
  const pool = new THREE.CircleGeometry(9, 24); pool.rotateX(-Math.PI / 2);
  const poolMat = new THREE.MeshBasicMaterial({ map: canvas(64, 64, g => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, '#fff'); r.addColorStop(0.45, '#9a9a9a'); r.addColorStop(1, '#000'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }), color: '#ffc983', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0, fog: false });
  const dummy = new THREE.Object3D(), c = new THREE.Color(), pools = [], haunts = [], perches = [], tips = { tall: tipsOf(geo.tall), bare: tipsOf(geo.bare) }, crowns = crownTops(geo.shade, [[0, 0], [1.9, 0.6], [-1.8, -0.8], [0.4, -2], [-0.5, 1.9]]); // perches: where the crows of the main park sit
  const highest = g => { const p = g.attributes.position; let k = 0; for (let i = 1; i < p.count; i++) if (p.getY(i) > p.getY(k)) k = i; return [p.getX(k), p.getY(k), p.getZ(k)]; }, roofs = {}, lampTop = highest(geo.lamp), on = (kind, { x, y, z }) => ({ kind, x, y, z }); // haunts: where the ghost sits at night
  const bulbs = W.lamps.map(() => ({ power: 1, head: null, pool: null })), bulbAt = new Map(W.lamps.map(([x, z], i) => [`${x},${z}`, i])), ours = W.lamps.flatMap(([x, z], i) => inPolygon(x, z, W.outline) ? [i] : []); let night_ = null, shaky = [], blinking = null; // the street lights: see streetlights.js
  const shineAt = (i, power) => { const b = bulbs[i]; if (Math.abs(b.power - power) < 0.02) return; b.power = power; const k = 0.35 + 0.65 * power; for (const [part, v] of [[b.head, k], [b.pool, power]]) if (part) { part[0].setColorAt(part[1], c.setRGB(v, v, v)); part[0].instanceColor.needsUpdate = true; } };
  const dressed = (g, list) => { // the same shape, with each home's own curtains and bulbs
    const q = new THREE.BufferGeometry(), cloth = [], bulb = []; for (const n in g.attributes) q.setAttribute(n, g.attributes[n]);
    for (const [,,,,, home] of list) { if (!home) { cloth.push(0, 0, 0, 0); bulb.push(0, 0, 0, 0); continue; } const o = windowsOf(home.n); c.set(o.cloth); cloth.push(c.r, c.g, c.b, home.v & 256 ? 0 : o.blinds ? 2 : 1); c.set(o.bulb).multiplyScalar(o.power); bulb.push(c.r, c.g, c.b, o.seed); }
    q.setAttribute('aCloth', new THREE.InstancedBufferAttribute(new Float32Array(cloth), 4)); q.setAttribute('aBulb', new THREE.InstancedBufferAttribute(new Float32Array(bulb), 4)); return q;
  };
  for (const g of cells.values()) {
    for (const [kind, list] of g.userData.kinds) {
      const leafy = ['tree', 'oil', 'coco', 'far', 'shade', 'tall', 'bare', ...LEAFY].includes(kind), im = new THREE.InstancedMesh(geo[kind].attributes.aPane && list.some(q => q[5]) ? dressed(geo[kind], list) : geo[kind], leafy ? leafMat : mat, list.length);
      list.forEach(([x, z, h, s, tint, home], i) => { dummy.position.set(x, hill.at(x, z) + (RIVERBED.includes(kind) ? river.at(x, z) : 0), z); dummy.rotation.y = -h; Array.isArray(s) ? dummy.scale.set(...s) : dummy.scale.setScalar(s); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); if ((kind === 'tall' || kind === 'bare') && toEdge(x, z, W.mound.p) > -8) perches.push(...tips[kind].map(q => new THREE.Vector3(...q).applyMatrix4(dummy.matrix).toArray())); if (kind === 'shade' && toEdge(x, z, W.mound.p) > -8) perches.push(...crowns.map(q => new THREE.Vector3(...q).applyMatrix4(dummy.matrix).toArray())); if (roofs[kind] ??= home && /^(grove|long|lot)/.test(kind) && highest(geo[kind])) haunts.push(on('roof', new THREE.Vector3(...roofs[kind]).applyMatrix4(dummy.matrix))); if (kind === 'lamp' || kind === 'lamp2') haunts.push(on('lamp', new THREE.Vector3(...lampTop).applyMatrix4(dummy.matrix))); if (kind === 'shade') haunts.push(on('tree', new THREE.Vector3(...crowns[0]).applyMatrix4(dummy.matrix))); if (home) (home.parts ??= []).push({ im, i, matrix: dummy.matrix.clone() }); if (tint) im.setColorAt(i, c.set(tint)); });
      im.castShadow = im.receiveShadow = true; im.userData.small = ['lamp', 'lamp2', 'bin', 'binFull', 'bag', 'rubble', 'litter', 'tap', 'pot', 'rack', 'pole', 'reader', 'pedestal', 'weeds', 'hydrant', 'creamPost', 'lampHead', 'fence', 'railing', 'brc', 'stop', 'marker', 'riverFence', 'riverWall', 'oldFence', 'longGrass', 'rocks', 'nameSign', 'markerTall'].includes(kind); if (RIVERBED.includes(kind) || kind === 'culvert') im.layers.set(FLAT); g.add(im); if (kind === 'lampHead') list.forEach(([x, z], i) => { bulbs[bulbAt.get(`${x},${z}`)].head = [im, i]; });
      if (kind === 'lamp' || kind === 'lamp2') { const p = new THREE.InstancedMesh(pool, poolMat, list.length); list.forEach(([x, z, h], i) => { const [rx, rz] = right(h); dummy.position.set(x + rx * 2, 0.03, z + rz * 2); dummy.rotation.y = 0; dummy.scale.setScalar(1); dummy.updateMatrix(); p.setMatrixAt(i, dummy.matrix); p.setColorAt(i, c.set('#ffffff')); bulbs[bulbAt.get(`${x},${z}`)].pool = [p, i]; }); p.visible = false; p.layers.set(FLAT); pools.push(p); g.add(p); }
    }
    delete g.userData.kinds;
  }
  const single = (g, b) => { const m = new THREE.Mesh(g, mat); m.position.set(b.x, hill.at(b.x, b.z), b.z); m.rotation.y = -b.h; m.castShadow = m.receiveShadow = true; scene.add(m); return m; };
  for (const b of W.cafes) single(M.cafe(b.w, b.d), b); single(M.pylon(), W.mercanto);
  { const [x, z] = courtPlace(W.court)(...PLAY), m = new THREE.Mesh(meshFirs(), new THREE.MeshStandardMaterial({ color: '#2a6667', transparent: true, opacity: 0.8, side: THREE.DoubleSide, roughness: 0.7 })); m.position.set(x, hill.at(x, z), z); m.rotation.y = -W.court.h; m.castShadow = true; scene.add(m); } // the see-through fir trees of the playground
  if (villa) { const [walls, rest] = V.parts(villa.fence); single(walls, villa); const m = new THREE.Mesh(rest, V.timber()); m.position.set(villa.x, hill.at(villa.x, villa.z), villa.z); m.rotation.y = -villa.h; m.castShadow = m.receiveShadow = true; scene.add(m); const fall = V.falling(); fall.position.copy(m.position); fall.rotation.copy(m.rotation); scene.add(fall); villa.spring = villa.at(V.FALL.u, V.FALL.lands); } // the garden of #313
  const [tb] = W.landmarks; single(M.school(tb.w, tb.d, '#9b3b32'), tb); single(M.gate(), W.grove);
  const box = M.substation(); for (const b of W.substations) single(box, b); { const C = W.court, [fx, fz] = forward(C.h); single(M.hoop(), { x: C.x + fx * HOOP, z: C.z + fz * HOOP, h: C.h }); }

  // ---- signs: one texture shared by all shopfronts, plus one board each for the landmarks ----
  const rows = SIGNS.length, atlas = canvas(1024, 128 * rows, (g, w) => SIGNS.forEach(([t, bg], i) => { g.fillStyle = bg; g.fillRect(0, i * 128, w, 128); g.fillStyle = '#fff'; g.font = '800 82px "Arial Narrow", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, w / 2, i * 128 + 67, w - 80); }));
  const P = [], U = [];
  for (const b of W.shops) { const [fx, fz] = forward(b.h), [rx, rz] = right(b.h), o = b.d / 2 + 0.12, q = (u, y) => [b.x + fx * o + rx * u, y, b.z + fz * o + rz * u], v1 = 1 - b.s / rows, v0 = v1 - 1 / rows; const a = q(3.15, 3.42), e = q(-3.15, 3.42), f = q(-3.15, 4.4), d = q(3.15, 4.4); P.push(...a, ...e, ...f, ...a, ...f, ...d); U.push(0, v0, 1, v0, 1, v1, 0, v0, 1, v1, 0, v1); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); sg.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  const signMats = [new THREE.MeshBasicMaterial({ map: atlas })]; scene.add(new THREE.Mesh(sg, signMats[0]));
  const board = (text, sub, bg, fg, w, h, b, along_, y, back = false) => {
    const t = canvas(1024, Math.round(1024 * h / w), (g, cw, ch) => { g.fillStyle = bg; g.fillRect(0, 0, cw, ch); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${ch * (sub ? 0.5 : 0.62)}px Georgia, serif`; g.fillText(text, cw / 2, ch * (sub ? 0.38 : 0.54), cw - 60); if (sub) { g.font = `600 ${ch * 0.2}px Arial, sans-serif`; g.fillText(sub, cw / 2, ch * 0.8, cw - 60); } });
    const mt = new THREE.MeshBasicMaterial({ map: t }), m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mt), [fx, fz] = forward(b.h); m.position.set(b.x + fx * along_, y, b.z + fz * along_); m.rotation.y = (back ? 0 : Math.PI) - b.h; signMats.push(mt); scene.add(m);
  };
  // the words on the things along the way in: [sideways, height, forwards] on the thing, size, and how to draw them
  const words = (parent, w, h, px, [u, y, v], turn, draw) => { const t = canvas(px, Math.round(px * h / w), (g, W_, H) => { g.textAlign = 'center'; g.textBaseline = 'middle'; draw(g, W_, H); }), mt = new THREE.MeshBasicMaterial({ map: t, transparent: true, alphaTest: 0.35 }), q = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mt); q.position.set(u, y, v); q.rotation.y = turn; signMats.push(mt); parent.add(q); }, stand = (x, z, h) => { const g = new THREE.Group(); g.position.set(x, hill.at(x, z), z); g.rotation.y = -h; scene.add(g); return g; };
  const NAME = '"Arial Narrow", Arial, sans-serif', plate = (bg, text) => (g, w, h) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = '#f1f0ea'; g.lineWidth = h * 0.05; g.strokeRect(h * 0.07, h * 0.07, w - h * 0.14, h - h * 0.14); g.fillStyle = '#f4f3ee'; g.font = `700 ${h * 0.56}px ${NAME}`; g.fillText(text, w / 2, h * 0.54, w * 0.86); };
  for (const [kind, x, z, h] of W.props ?? []) {
    if (kind === 'signWall') { const g = stand(x, z, h); words(g, 4.3, 1.05, 1024, [-1.9, 1.475, -0.2], Math.PI, (c, w, H) => { c.fillStyle = '#23262a'; c.font = `800 ${H * 0.4}px Arial, sans-serif`; c.fillText('THE GROVE', w / 2, H * 0.36, w * 0.8); c.font = `500 ${H * 0.19}px Arial, sans-serif`; c.fillText('Precinct', w / 2, H * 0.74); }); words(g, 2.6, 0.3, 512, [-2.6, 0.62, -0.17], Math.PI, (c, w, H) => { c.fillStyle = '#23262a'; c.font = `800 ${H * 0.66}px ${NAME}`; c.fillText('RIMBUNAN HIJAU', w / 2, H / 2, w * 0.95); }); words(g, 0.72, 0.72, 128, [-5.9, 1.55, -0.23], Math.PI, (c, w, H) => { c.strokeStyle = '#d8dcdd'; c.lineWidth = 7; c.beginPath(); c.arc(w / 2, H / 2, w * 0.38, 0, 7); c.stroke(); c.fillStyle = '#d8dcdd'; c.font = '700 64px Georgia, serif'; c.fillText('G', w / 2, H * 0.54); }); }
    if (kind === 'roadSign') { const g = stand(x, z, h); for (const [v, turn] of [[-0.035, Math.PI], [0.035, 0]]) for (const s of [-1, 1]) words(g, 0.84, 0.22, 256, [s * 0.58, 2.64, v], turn, (c, w, H) => { c.fillStyle = '#f3f2ec'; c.font = `700 ${H * 0.5}px ${NAME}`; c.fillText('JALAN THE GROVE', w / 2, H * 0.54, w * 0.94); }); }
  }
  const G = W.grove, arms = [[163.2, -1053.6, 1, 'RESIDENT', '#57793a', '#c98a35'], [171.0, -1055.0, -1, 'VISITOR', '#2c6b8f', '#b8452f'], [186.95, -1046.6, -1, '', '', '']].map(([x, z, way, text, a, b]) => { // the three barriers; the one on the way out stands open
    const g = new THREE.Group(), turn = new THREE.Group(), m = new THREE.Mesh(arm(), mat); m.castShadow = m.receiveShadow = true; g.position.set(x, 0.96, z + 0.24); g.rotation.y = way > 0 ? 0 : Math.PI; turn.add(m); g.add(turn); scene.add(g); if (text) for (const [v, t] of [[0.028, 0], [-0.028, Math.PI]]) for (const s of [0, 1]) words(turn, 0.44, 0.22, 192, [1.66 + (v > 0 ? 1 : -1) * (s ? 0.23 : -0.23), 0, v], t, plate(s ? b : a, s ? 'STOP' : text));
    return { x: x + way * ARM / 2, z, turn, lift: text ? 0 : 1, open: !text };
  });
  for (const back of [false, true]) board('MERCANTO', '', '#33373b', '#f3e7cf', 4.7, 1.3, W.mercanto, back ? -0.22 : 0.22, 4.6, back);
  for (const b of W.cafes) board('PANDU LALU', '', '#a5673a', '#ffffff', 4, 0.6, b, b.d / 2 + 0.28, 4.25);
  board('SEKOLAH ANTARABANGSA', '', '#9b3b32', '#ffffff', 9, 1, tb, tb.d * 0.42 + 2.7, 3.7);

  for (const [kind, x, z, h] of W.items) { // the faces of the stop sign and the electricity cabinet
    const q = { stop: [0.78, 0.78, 2.45, 0.07], cabinet: [0.56, 0.4, 0.83, 0.237] }[kind]; if (!q) continue;
    const t = canvas(256, kind === 'stop' ? 256 : 183, (g, w, H) => { g.textAlign = 'center'; g.textBaseline = 'middle'; if (kind === 'stop') { const ring = (r, c) => { g.fillStyle = c; g.beginPath(); for (let i = 0; i < 8; i++) { const a = (i + 0.5) * Math.PI / 4; g.lineTo(128 + Math.cos(a) * r, 128 + Math.sin(a) * r); } g.fill(); }; ring(134, '#f2f0ea'); ring(122, '#b3202a'); g.fillStyle = '#f2f0ea'; g.font = '800 50px "Arial Narrow", Arial, sans-serif'; g.fillText('BERHENTI', 128, 131, 206); } else { g.fillStyle = '#a5382f'; for (const k of [0, 1, 2]) { const X = 84 + k * 36; g.beginPath(); [[14, 4], [0, 34], [11, 34], [2, 62], [24, 26], [12, 26], [24, 4]].forEach(p => g.lineTo(X + p[0], 8 + p[1])); g.fill(); } g.font = '800 40px Arial, sans-serif'; g.fillText('BAHAYA', w / 2, 106); g.fillText('DANGER', w / 2, 152); } });
    const mt = new THREE.MeshBasicMaterial({ map: t, transparent: true, alphaTest: 0.5 }), m = new THREE.Mesh(new THREE.PlaneGeometry(q[0], q[1]), mt), [fx, fz] = forward(h); m.position.set(x + fx * q[3], hill.at(x, z) + q[2], z + fz * q[3]); m.rotation.y = Math.PI - h; signMats.push(mt); scene.add(m);
  }
  const streetTrees = makeStreetTrees(scene, W.trees.filter(t => t[0] === 3).map(([, x, z, s, h]) => [x, z, h, s, hill.at(x, z)]), { near: opts.trees, far: opts.far, shade: opts.shade + 8 });
  const parkTrees = makeStreetTrees(scene, W.trees.filter(t => t[0] === 5).map(([, x, z, s, h]) => [x, z, h, s, hill.at(x, z)]), { near: opts.trees, far: opts.far, shade: opts.shade + 8, variants: PARK }), park = makePark(scene, W.garden, mat, leafMat, W.park.entry, (x, z) => hill.at(x, z));
  makeHills(scene, W.hills, opts.crowns ?? 90);
  const scatter = makeScatter(scene, W, opts.scatter ?? 1);

  const carpark = makeCarpark(scene, allCars(W), (x, z) => hill.at(x, z), { near: opts.shade, far: opts.far * 0.6 });
  const indoors = makeHomes(scene, homes, mat, (opts.scatter ?? 1) < 1 ? 3 : 5, piece); indoors.all = homes;
  const particles = makeParticles(scene, W, (opts.scatter ?? 1) < 1 ? 0.5 : 1);
  // ---- sky and light ----
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1500, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, ...once, uniforms: skyUniforms,
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = (projectionMatrix * modelViewMatrix * vec4(position, 1.0)).xyww; }', // always furthest away
    fragmentShader: `varying vec3 d; ${SKY} void main(){ gl_FragColor = vec4(skyAt(normalize(d)), 1.0); }` }));
  sky.renderOrder = 2000; sky.frustumCulled = false; scene.add(sky);
  const sun = new THREE.DirectionalLight('#fff', 2); scene.add(sun, sun.target);
  sun.castShadow = opts.shadows; sun.shadow.mapSize.set(opts.shadowMap, opts.shadowMap); Object.assign(sun.shadow.camera, { left: -opts.shade, right: opts.shade, top: opts.shade, bottom: -opts.shade, near: 10, far: 320 }); sun.shadow.bias = -0.0002; sun.shadow.normalBias = 0.06; sunSize(sun.shadow, 0.022);
  scene.fog = new THREE.FogExp2('#fff', 1.6 / opts.far);
  const TIMES = {
    day: { top: '#2f7fc8', sunC: '#fff3d0', light: 3.3, shade: 1.1, bounce: [0.12, 0.13, 0.08], night: 0, sign: 1, water: '#2f7d8c' },
    dusk: { top: '#40558f', sunC: '#ffb469', light: 2.9, shade: 0.9, bounce: [0.12, 0.1, 0.07], night: 0.65, sign: 0.95, water: '#6d7a86' },
    night: { top: '#040918', sunC: '#8fa6d8', light: 0.5, shade: 0.36, bounce: [0.06, 0.07, 0.1], night: 1, sign: 0.85, water: '#38567a' } };
  // For the finishing passes. air: how strongly the sun and the lamps light up the haze; grade: the colours of the film
  const AIR = { day: { sun: 0.18, lamps: 0 }, dusk: { sun: 0.36, lamps: 0.4 }, night: { sun: 0.35, lamps: 0.8 } };
  const GRADE = {
    day: { shadow: [0.95, 1.0, 1.04], light: [1.01, 1.0, 0.99], sat: 1.18, contrast: 0.94, rim: 0.26, curve: 0.12, exposure: 0.95 },
    dusk: { shadow: [0.95, 0.95, 1.1], light: [1.08, 0.985, 0.89], sat: 1.14, contrast: 0.87, rim: 0.28, curve: 0.06, exposure: 1 },
    night: { shadow: [0.86, 0.98, 1.16], light: [1.06, 1.0, 0.9], sat: 0.92, contrast: 0.84, rim: 0.3, curve: 0, exposure: 1.25 } };
  const heads = W.lamps.map(([x, z, h]) => { const [rx, rz] = right(h); return [x + rx * 2.1, 7.2, z + rz * 2.1]; }), air = { sun, dir: new THREE.Vector3(), color: new THREE.Color(), lamps: Array.from({ length: 6 }, () => new THREE.Vector3(0, -999, 0)), glow: 0, grade: GRADE.day };
  const dir = new THREE.Vector3(); let snap = 0, env = null, painted = '', mirrored = 9;
  const blend = (a, b, k) => typeof a === 'number' ? a + (b - a) * k : typeof a === 'string' ? new THREE.Color(a).lerp(new THREE.Color(b), k) : Array.isArray(a) ? a.map((v, i) => blend(v, b[i], k)) : Object.fromEntries(Object.keys(a).map(n => [n, blend(a[n], b[n], k)]));
  { const tops = PLANT.map(v => crownTops(streetTree(v, false), [[0, 0]])[0]?.[1] ?? 0); for (const [i, t] of streetTrees.list.entries()) { const [, x, z, s] = W.trees.filter(t => t[0] === 3)[i]; if (tops[t.kind]) haunts.push({ kind: 'tree', x, y: hill.at(x, z) + tops[t.kind] * s - 0.02, z }); if (tops[t.kind] && toEdge(x, z, W.mound.p) > -8) perches.push([x, hill.at(x, z) + tops[t.kind] * s - 0.01, z]); } }
  return {
    villa, hill, perches, haunts, cells, scatter, streetTrees, parkTrees, particles, air, homes: indoors, carpark,
    lights: bulbs, get shaky() { return shaky; },
    blink() { blinking = { from: null }; }, // the lights of The Grove go out for a moment, one after the other, away from the camera
    setTime(hour, day = 0) { // cheap enough to call many times a second: the photographs are only mixed again when it shows
      const { a, b, k } = lookAt(hour), T = blend(TIMES[a], TIMES[b], k), haze = blend(hazeOf(a), hazeOf(b), k), { az, el } = sunAt(hour), A = blend(AIR[a], AIR[b], k), power = T.shade; T.dark = T.night > 0.8;
      skyUniforms.uTop.value.copy(T.top); skyUniforms.uLow.value.setRGB(...haze); skyUniforms.uSkyTurn.value = az / (2 * Math.PI); scene.fog.color.setRGB(...haze); dir.set(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el)); air.dir.copy(dir); air.color.copy(T.sunC).multiplyScalar(T.light * A.sun); air.glow = A.lamps; air.grade = blend(GRADE[a], GRADE[b], k); particles.setTime(T, dir);
      const from = n => turned(skyLight(n, TIMES[n].shade, TIMES[n].bounce), az - SKIES[n].sun[0]), L = from(a), M = b === a ? L : from(b); shade.uShade.value.forEach((v, i) => v.copy(L[i]).lerp(M[i], k)); sun.color.copy(T.sunC); sun.intensity = T.light; night.value = T.night; lit.value = litAt(hour); poolMat.opacity = T.night * 0.2;
      { const n = nightOf(day, hour); if (n !== night_) { night_ = n; shaky = flickering(ours, n); bulbs.forEach((_, i) => shineAt(i, broken(i, n) ? 0 : 1)); } }
      for (const p of pools) p.visible = T.night > 0.02; for (const m of signMats) m.color.setScalar(T.sign); water.material.color.copy(T.water);
      const key = `${a}${b}${Math.round(k * 24)}`, shine = shineOf(a, power) + (shineOf(b, power) - shineOf(a, power)) * k, soon = lookAt(hour + 0.8), reflect = () => { const old = env; mirrored = az; env = skyMirror(opts.renderer, haze.map(v => v * 0.3), old); carpark.setSky(env.texture, shine); opts.onSky?.(env.texture, shine); };
      if (key !== painted) { painted = key; paintSky(opts.renderer, { a, b, k }, [soon.a, soon.b], () => { painted = ''; }); reflect(); } else if (Math.abs(az - mirrored) > 0.12) reflect();
      return T;
    },
    barriers(dt, people) { // each arm goes up for whoever comes near, and down behind them
      for (const a of arms) { if (a.open) { a.turn.rotation.z = 1.2; continue; } const to = people.some(p => p && Math.hypot(p.x - a.x, p.z - a.z) < 7.5) ? 1 : 0; if (a.lift === to) continue; a.lift += Math.sign(to - a.lift) * Math.min(Math.abs(to - a.lift), dt * (to ? 1.5 : 0.55)); a.turn.rotation.z = 1.35 * a.lift * a.lift * (3 - 2 * a.lift); }
    },
    update(x, z, cam, t) {
      sky.position.copy(cam.position); time.value = t % 3600; scatter.update(cam); streetTrees.update(x, z); parkTrees.update(x, z); park.update(x, z); carpark.update(x, z);
      const s = 2 * opts.shade / opts.shadowMap * 4; sun.target.position.set(Math.round(x / s) * s, 0, Math.round(z / s) * s); sun.position.copy(sun.target.position).addScaledVector(dir, 150);
      if (night.value > 0.02) for (const i of shaky) shineAt(i, flicker(i, t));
      if (blinking) { const B = blinking; if (B.from === null) { B.from = t; B.list = ours.filter(i => bulbs[i].power > 0.5).map(i => [i, Math.hypot(W.lamps[i][0] - x, W.lamps[i][1] - z) / 28]); } const age = t - B.from; let busy = false; for (const [i, at] of B.list) { const q = age - at; if (q < 1.1) busy = true; shineAt(i, q > 0 && q < 0.45 || q > 0.6 && q < 0.8 ? 0.05 : 1); } if (!busy) blinking = null; }
      if (snap++ % 10) return;
      if (air.glow) heads.filter((p, i) => bulbs[i].power > 0.6 && Math.abs(p[0] - x) < 70 && Math.abs(p[2] - z) < 70).sort((a, b) => Math.hypot(a[0] - x, a[2] - z) - Math.hypot(b[0] - x, b[2] - z)).slice(0, 6).forEach((p, i) => air.lamps[i].set(...p));
      for (const g of cells.values()) { const d = Math.hypot(g.userData.x - x, g.userData.z - z) - CELL * 0.71; g.visible = d < opts.far; const near = d < 60; if (g.visible) for (const m of g.children) { m.castShadow = near && !m.material.transparent; if (m.userData.small) m.visible = d < opts.far * 0.6; } }
    },
  };
}
