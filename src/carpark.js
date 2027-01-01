// Draws the parked cars: CC0 models (see tools/pack-cars.py), detailed close by and light further off.
import * as THREE from 'three';
import { townMaterial } from './build.js';
import { pictures } from './person.js';

const FROM = {
  sedan: [() => import('./cars/sedan.js'), { map: new URL('./cars/sedan.webp', import.meta.url).href, roughnessMap: new URL('./cars/sedan-r.webp', import.meta.url).href }],
  saloon: [() => import('./cars/saloon.js'), { map: new URL('./cars/saloon.webp', import.meta.url).href, roughnessMap: new URL('./cars/saloon-r.webp', import.meta.url).href }],
  hatch: [() => import('./cars/hatch.js'), { map: new URL('./cars/hatch.webp', import.meta.url).href, roughnessMap: new URL('./cars/hatch-r.webp', import.meta.url).href }],
  mpv: [() => import('./cars/mpv.js'), { map: new URL('./cars/mpv.webp', import.meta.url).href, roughnessMap: new URL('./cars/mpv-r.webp', import.meta.url).href }],
  suv: [() => import('./cars/suv.js'), { map: new URL('./cars/suv.webp', import.meta.url).href, roughnessMap: new URL('./cars/suv-r.webp', import.meta.url).href }],
  crossover: [() => import('./cars/crossover.js'), { map: new URL('./cars/crossover.webp', import.meta.url).href, roughnessMap: new URL('./cars/crossover-r.webp', import.meta.url).href }],
};
const raw = (s, T) => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < a.length; i++) a[i] = b.charCodeAt(i); return new T(a.buffer); };
export const loadShape = async k => (await FROM[k][0]()).default;
export function carGeometry(part) {
  const g = new THREE.BufferGeometry(), p = Float32Array.from(raw(part.position, Int16Array), v => v * 3 / 32767), n = p.length / 3;
  for (const [name, a, size, norm] of [['position', p, 3], ['normal', Float32Array.from(raw(part.normal, Int8Array), v => v / 127), 3], ...(part.uv ? [['uv', raw(part.uv, Uint16Array), 2, true]] : []), ['color', part.color ? Float32Array.from(raw(part.color, Uint8Array), v => (v / 255) ** 2.2) : new Float32Array(n * 3).fill(1), 3], ['aGlow', new Float32Array(n), 1]]) g.setAttribute(name, new THREE.BufferAttribute(a, size, norm));
  g.setIndex(new THREE.BufferAttribute(raw(part.index, Uint16Array), 1)); return g;
}
export function makeCarpark(scene, cars, yAt, { near, far }) {
  const plain = townMaterial(THREE.MeshStandardMaterial, { roughness: 0.35, metalness: 0.15 }), sets = [], mats = [plain]; let sky = null, last = null; const all = [], o = new THREE.Object3D();
  const ready = Promise.all(Object.keys(FROM).map(async kind => {
    const list = cars.map((c, i) => [c, i]).filter(([c]) => c[0] === kind).map(([[, x, z, h, tint], i]) => { o.position.set(x, yAt(x, z), z); o.rotation.y = -h; o.updateMatrix(); return all[i] = { x, z, m: o.matrix.clone(), tint: new THREE.Color(tint ?? '#ffffff') }; }); if (!list.length) return;
    const [shape, pics] = await Promise.all([loadShape(kind), pictures(FROM[kind][1])]), mat = townMaterial(THREE.MeshStandardMaterial, { ...pics, roughness: pics.roughnessMap ? 1 : 0.35, metalness: 0.15 }); if (sky) Object.assign(mat, sky); mats.push(mat);
    const mesh = part => { const m = new THREE.InstancedMesh(carGeometry(shape[part]), part === 'near' ? mat : plain, list.length); m.count = 0; m.frustumCulled = false; m.castShadow = part === 'near'; m.receiveShadow = true; m.name = 'cars'; scene.add(m); return m; }; sets.push({ kind, list, near: mesh('near'), far: mesh('far') }); last = null;
  }));
  return {
    ready, sets,
    take(i) { all[i].out = true; last = null; }, // somebody drives it
    put(i, { x, y, z, h, climb = 0, tilt = 0 }) { o.position.set(x, y, z); o.rotation.set(climb, -h, -tilt, 'YXZ'); o.updateMatrix(); Object.assign(all[i], { x, z, out: false }); all[i].m.copy(o.matrix); o.rotation.set(0, 0, 0, 'XYZ'); last = null; },
    body(kind) { const s = sets.find(s => s.kind === kind); return s && [s.near.geometry, s.near.material]; },
    setSky(envMap, envMapIntensity) { sky = { envMap, envMapIntensity }; for (const m of mats) Object.assign(m, sky); },
    update(x, z) { // sorted out again after every few metres
      if (last && Math.hypot(x - last[0], z - last[1]) < 4) return; last = [x, z];
      for (const s of sets) { let a = 0, b = 0; for (const c of s.list) { if (c.out) continue; const d = Math.hypot(c.x - x, c.z - z); if (d < near) { s.near.setColorAt(a, c.tint); s.near.setMatrixAt(a++, c.m); } else if (d < far) { s.far.setColorAt(b, c.tint); s.far.setMatrixAt(b++, c.m); } } s.near.count = a; s.far.count = b; for (const m of [s.near, s.far]) { m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; } }
    },
  };
}
