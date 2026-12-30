// The one place that is not level: The Grove's main park stands about 1.5 m above the streets, on grassy banks.
import * as THREE from 'three';
import { closestOnSegment, inPolygon } from './geo.js';

export function moundOf({ p, top, foot, bank }) { // foot: level verge around it, bank: how wide the slope is
  const xs = p.map(q => q[0]), zs = p.map(q => q[1]), box = { x0: Math.floor(Math.min(...xs)), z0: Math.floor(Math.min(...zs)), x1: Math.ceil(Math.max(...xs)), z1: Math.ceil(Math.max(...zs)) };
  const at = (x, z) => { // height of the ground, in metres
    if (x < box.x0 || x > box.x1 || z < box.z0 || z > box.z1 || !inPolygon(x, z, p)) return 0;
    let d = Infinity; for (let i = 0; i < p.length; i++) d = Math.min(d, closestOnSegment(x, z, ...p.at(i - 1), ...p[i]).d);
    const t = Math.min(1, Math.max(0, (d - foot) / bank)); return top * t * t * (3 - 2 * t);
  };
  return { at, box, top, slope: (x, z, e = 0.3) => [(at(x + e, z) - at(x - e, z)) / (2 * e), (at(x, z + e) - at(x, z - e)) / (2 * e)] }; // rise per metre towards east and south
}
export function moundGeometry(m, step = 1) {
  const { x0, z0, x1, z1 } = m.box, w = Math.ceil((x1 - x0) / step) + 1, d = Math.ceil((z1 - z0) / step) + 1, pos = [], nor = [], idx = [];
  for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) { const x = x0 + i * step, z = z0 + j * step, y = m.at(x, z), [a, b] = m.slope(x, z), l = Math.hypot(a, 1, b); pos.push(x, y, z); nor.push(-a / l, 1 / l, -b / l); }
  for (let j = 1; j < d; j++) for (let i = 1; i < w; i++) { const a = (j - 1) * w + i - 1, q = [a, a + w, a + 1, a + 1, a + w, a + w + 1]; if (q.some(k => pos[k * 3 + 1] > 0)) idx.push(...q); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g;
}
export function moundMap(m) { // the same heights as a small picture, for the plants; texel centres lie on whole metres
  const { x0, z0, x1, z1 } = m.box, w = x1 - x0 + 1, d = z1 - z0 + 1, px = new Uint8Array(w * d * 4); for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) px[(j * w + i) * 4] = Math.round(m.at(x0 + i, z0 + j) / m.top * 255);
  const t = new THREE.DataTexture(px, w, d); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return { uHill: { value: t }, uHillBox: { value: new THREE.Vector4(x0 - 0.5, z0 - 0.5, w, d) }, uHillTop: { value: m.top } };
}
