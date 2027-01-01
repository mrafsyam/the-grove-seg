// What stands in The Grove's small park: tiled shelters, flower beds, bins, concrete benches and bollards.
import * as THREE from 'three';
import { Model } from './build.js';
import { crown } from './hills.js';

const CREAM = '#e9e4d6', TILE = '#51474a', DARK = '#2f2b2b';
export function shelter() { // four square posts, thick A-shaped gables and a steep tiled roof; the ridge runs side to side
  const m = new Model(), slope = Math.atan2(1.75, 1.85), long = Math.hypot(1.75, 1.85); m.box(0, 0, 0, 4.4, 0.1, 4, '#8f9192');
  for (const x of [-1.8, 1.8]) {
    for (const z of [-1.55, 1.55]) m.box(x, 0.1, z, 0.36, 2.35, 0.36, CREAM); m.box(x, 2.2, 0, 0.3, 0.25, 3.1, CREAM);
    for (const s of [-1, 1]) m.add(new THREE.BoxGeometry(0.4, 0.3, long + 0.32), CREAM, { x, y: 3.24, z: s * 0.9, rx: s * slope });
    m.slab([[-1.5, 2.45], [0, 3.85], [1.5, 2.45]], 0.08, DARK, { axis: 'x', x: x * 0.97 });
  }
  for (const s of [-1, 1]) { m.add(new THREE.BoxGeometry(3.2, 0.14, long + 0.4), TILE, { y: 3.27, z: s * 0.93, rx: s * slope }); for (let i = 0; i < 9; i++) { const t = (i + 0.5) / 9; m.add(new THREE.BoxGeometry(3.2, 0.05, 0.05), i % 2 ? '#5d5255' : '#453c3f', { y: 4.12 - t * 1.78 + 0.1, z: s * (t * 1.95 + 0.06), rx: s * slope }); } }
  m.box(0, 4.13, 0, 3.4, 0.12, 0.2, '#453c3f');
  for (const z of [-1.05, 1.05]) { m.box(0, 0.5, z, 2.6, 0.1, 0.45, DARK); for (const x of [-1.05, 1.05]) m.box(x, 0.1, z, 0.35, 0.4, 0.4, '#3a3636'); } return m.geometry();
}
const bollard = (m, x, y, z) => { m.cyl(x, y, z, 0.15, 0.15, 0.95, '#e6e1d3', {}, 16); m.cyl(x, y + 0.72, z, 0.157, 0.157, 0.03, '#a9a495', {}, 16); m.cyl(x, y + 0.95, z, 0.15, 0.12, 0.03, '#efeade', {}, 16); };
function furniture(P) {
  const m = new Model();
  for (const [x, z] of P.bins) { m.box(x, 0.05, z, 0.56, 0.95, 0.56, '#1f4fb0'); m.box(x, 1, z, 0.62, 0.12, 0.64, '#173f94'); m.box(x, 0, z, 0.5, 0.1, 0.5, '#1c1e22'); }
  P.benches.forEach(([x, z], i) => m.add(new THREE.BoxGeometry(1.7, 0.48, 0.55), '#cfcabd', { x, y: 0.24, z, ry: 0.5 - i * 0.6 }));
  for (const [x, z] of P.bollards) bollard(m, x, 0, z);
  return m.geometry();
}
const hash = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
export function bushes(beds) { // [x, y, z, radius, colour] for every bush and flower head
  const leaves = [], flowers = [], tones = { ixora: ['#3f7a2c', '#4d8a34', '#35692a'], purple: ['#5b3346', '#4a2a3c', '#6a3c4c'], russet: ['#7a4a35', '#6b5a34', '#84503a'], green: ['#39632f', '#476f38', '#2f5529'] }, reds = ['#e2492c', '#ee6a35', '#d93a30', '#f08a3c'];
  beds.forEach(([kind, p, w], b) => { for (let i = 1; i < p.length; i++) { const [ax, az] = p[i - 1], [bx, bz] = p[i], l = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(l / 0.42)), rows = Math.max(2, Math.round(w / 0.42)); for (let k = 0; k < n; k++) for (let j = 0; j < rows; j++) {
    const a = hash(k + i * 50, j + b * 20), c = hash(j + b * 9, k + i * 31), t = (k + a) / n, o = ((j + 0.5) / rows - 0.5) * w + (c - 0.5) * 0.15, x = ax + (bx - ax) * t - (bz - az) / l * o, z = az + (bz - az) * t + (bx - ax) / l * o, r = 0.3 + 0.09 * a, y = (kind === 'russet' || kind === 'green' ? 0.2 : 0.32) + 0.1 * c;
    leaves.push([x, y, z, r, tones[kind][Math.floor(a * 3)]]); if (kind === 'ixora') for (let f = 0; f < 3; f++) { const q = hash(k * 7 + f, j * 5 + i + b), u = hash(f + j, k + b * 3) * 6.28; if (q < 0.72) flowers.push([x + Math.cos(u) * r * 0.7, y + r * (0.75 + q * 0.35), z + Math.sin(u) * r * 0.7, 0.05 + q * 0.06, reds[Math.floor(q * 5.5) % 4]]); }
  } } });
  return { leaves, flowers };
}
export function makePark(scene, P, mat, leafMat, entry, high) { // entry: the main park's side entrance, on the bank; high: how high the ground is there
  const all = new THREE.Group(), at = new THREE.Object3D(), c = new THREE.Color(), add = o => { o.castShadow = o.receiveShadow = true; all.add(o); }, hut = shelter(); scene.add(all);
  for (const [x, z, h] of P.shelters) { const q = new THREE.Mesh(hut, mat); q.position.set(x, 0, z); q.rotation.y = -h; add(q); } add(new THREE.Mesh(furniture(P), mat));
  const many = (geo, list, tall = 1) => { const q = new THREE.InstancedMesh(geo, leafMat, list.length); list.forEach(([x, y, z, r, tone], i) => { at.position.set(x, y, z); at.rotation.y = hash(x, z) * 6.28; at.scale.set(r, r * tall, r); at.updateMatrix(); q.setMatrixAt(i, at.matrix); q.setColorAt(i, c.set(tone)); }); q.computeBoundingSphere(); add(q); };
  const { leaves, flowers } = bushes(P.beds); many(crown(70), leaves); many(crown(10), flowers, 0.7); many(crown(170), P.cypress.map(([x, z]) => [x, 1.35, z, 0.42, '#2f5a30']), 3.1);
  const more = new THREE.Group(); { const E = bushes(entry.beds), m = new Model(), up = l => l.map(([x, y, z, ...q]) => [x, y + high(x, z), z, ...q]); for (const [x, z] of entry.bollards) bollard(m, x, high(x, z), z); add(new THREE.Mesh(m.geometry(), mat)); many(crown(70), up(E.leaves)); many(crown(10), up(E.flowers), 0.7); more.add(...all.children.slice(-3)); scene.add(more); }
  const [mx, mz] = P.path[Math.floor(P.path.length / 2)]; return { group: all, update(x, z) { all.visible = Math.hypot(x - mx, z - mz) < 230; more.visible = Math.hypot(x - entry.path[0][0], z - entry.path[0][1]) < 230; } };
}
