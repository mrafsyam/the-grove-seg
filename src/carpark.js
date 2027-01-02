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
  police: [() => import('./cars/police.js'), { map: new URL('./cars/police.webp', import.meta.url).href, roughnessMap: new URL('./cars/police-r.webp', import.meta.url).href }], // made in Blender, see tools/police
};
const raw = (s, T) => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < a.length; i++) a[i] = b.charCodeAt(i); return new T(a.buffer); };
export const loadShape = async k => (await FROM[k][0]()).default;
export function carGeometry(part) {
  const g = new THREE.BufferGeometry(), p = Float32Array.from(raw(part.position, Int16Array), v => v * 3 / 32767), n = p.length / 3;
  for (const [name, a, size, norm] of [['position', p, 3], ['normal', Float32Array.from(raw(part.normal, Int8Array), v => v / 127), 3], ...(part.uv ? [['uv', raw(part.uv, Uint16Array), 2, true]] : []), ['color', part.color ? Float32Array.from(raw(part.color, Uint8Array), v => (v / 255) ** 2.2) : new Float32Array(n * 3).fill(1), 3], ['aGlow', part.glow ? Float32Array.from(raw(part.glow, Uint8Array)) : new Float32Array(n), 1]]) g.setAttribute(name, new THREE.BufferAttribute(a, size, norm));
  g.setIndex(new THREE.BufferAttribute(raw(part.index, Uint16Array), 1)); return g;
}
// The blue lights on the roof: the left and the right half take turns, two short flashes each. t in seconds; the same for everybody who looks.
export const beacon = (t, side) => { const q = ((t * 0.9 + side * 0.5) % 1 + 1) % 1; return q < 0.13 || q > 0.2 && q < 0.33 ? 1 : 0.06; };
function flashing(mat) { // corners marked 3 are on the left lamp, 4 on the right one. A lamp stays blue when dim, and is not the cream of a window
  const beat = { value: new THREE.Vector2(1, 1) }, before = mat.onBeforeCompile, key = mat.customProgramCacheKey();
  mat.onBeforeCompile = (s, r) => { before.call(mat, s, r); s.uniforms.uBeat = beat; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec2 uBeat;').replace('#include <project_vertex>', 'if (aGlow > 2.5) vGlow = 2.2 * (aGlow > 3.5 ? uBeat.y : uBeat.x);\n#include <project_vertex>'); s.fragmentShader = s.fragmentShader.replace('mix(vec3(1.0, 0.72, 0.36), diffuseColor.rgb, step(0.95, vGlow))', '(abs(vGlow - 1.0) < 0.01 ? diffuseColor.rgb : diffuseColor.rgb * diffuseColor.rgb * vec3(0.5, 0.8, 1.5))'); };
  mat.customProgramCacheKey = () => key + '-flash'; const calm = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  return t => calm ? beat.value.set(0.8, 0.8) : beat.value.set(beacon(t, 0), beacon(t, 1));
}
export function makeCarpark(scene, cars, yAt, { near, far }) {
  const plain = townMaterial(THREE.MeshStandardMaterial, { roughness: 0.35, metalness: 0.15 }), sets = [], mats = [plain]; let flash = null, sky = null, last = null; const all = [], o = new THREE.Object3D();
  const ready = Promise.all(Object.keys(FROM).map(async kind => {
    const list = cars.map((c, i) => [c, i]).filter(([c]) => c[0] === kind).map(([[, x, z, h, tint], i]) => { o.position.set(x, yAt(x, z), z); o.rotation.y = -h; o.updateMatrix(); return all[i] = { x, z, m: o.matrix.clone(), tint: new THREE.Color(tint ?? '#ffffff') }; }); if (!list.length) return;
    const [shape, pics] = await Promise.all([loadShape(kind), pictures(FROM[kind][1])]), mat = townMaterial(THREE.MeshStandardMaterial, { ...pics, roughness: pics.roughnessMap ? 1 : 0.35, metalness: 0.15 }); if (sky) Object.assign(mat, sky); mats.push(mat); if (kind === 'police') flash = flashing(mat);
    const mesh = part => { const m = new THREE.InstancedMesh(carGeometry(shape[part]), part === 'near' ? mat : plain, list.length); m.count = 0; m.frustumCulled = false; m.castShadow = part === 'near'; m.receiveShadow = true; m.name = 'cars'; scene.add(m); return m; }; sets.push({ kind, list, near: mesh('near'), far: mesh('far') }); last = null;
  }));
  return {
    ready, sets,
    take(i) { all[i].out = true; last = null; }, // somebody drives it
    put(i, { x, y, z, h, climb = 0, tilt = 0 }) { o.position.set(x, y, z); o.rotation.set(climb, -h, -tilt, 'YXZ'); o.updateMatrix(); Object.assign(all[i], { x, z, out: false }); all[i].m.copy(o.matrix); o.rotation.set(0, 0, 0, 'XYZ'); last = null; },
    body(kind) { const s = sets.find(s => s.kind === kind); return s && [s.near.geometry, s.near.material]; },
    setSky(envMap, envMapIntensity) { sky = { envMap, envMapIntensity }; for (const m of mats) Object.assign(m, sky); },
    update(x, z) { flash?.(Date.now() / 1000 % 1000); // sorted out again after every few metres
      if (last && Math.hypot(x - last[0], z - last[1]) < 4) return; last = [x, z];
      for (const s of sets) { let a = 0, b = 0; for (const c of s.list) { if (c.out) continue; const d = Math.hypot(c.x - x, c.z - z); if (d < near) { s.near.setColorAt(a, c.tint); s.near.setMatrixAt(a++, c.m); } else if (d < far) { s.far.setColorAt(b, c.tint); s.far.setMatrixAt(b++, c.m); } } s.near.count = a; s.far.count = b; for (const m of [s.near, s.far]) { m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; } }
    },
  };
}
