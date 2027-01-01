// Forested hills: a height field that rises from the edge of an outline, bare rock and red earth where the
// slope is scarred, and a canopy of leafy tree crowns over the rest. Scenery only: nobody rides here.
import * as THREE from 'three';
import { townMaterial } from './build.js';
import { inPolygon } from './geo.js';

const hash = (x, z) => { const v = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return v - Math.floor(v); }, ease = t => t * t * (3 - 2 * t), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), step = (a, b, v) => ease(clamp((v - a) / (b - a), 0, 1));
const value = (x, z) => { const i = Math.floor(x), j = Math.floor(z), u = ease(x - i), v = ease(z - j); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; };
const rough = (x, z) => value(x, z) * 0.55 + value(x * 2.1 + 7, z * 2.1) * 0.3 + value(x * 4.3, z * 4.3 + 3) * 0.15;
export function toEdge(x, z, p) { // metres to the outline, negative outside
  let d = Infinity; for (let i = 0; i < p.length; i++) { const [ax, az] = p[i], [bx, bz] = p[(i + 1) % p.length], ux = bx - ax, uz = bz - az, t = clamp(((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz || 1), 0, 1); d = Math.min(d, Math.hypot(x - ax - ux * t, z - az - uz * t)); }
  return inPolygon(x, z, p) ? d : -d;
}
export function heightAt(x, z, { p, top, bare }) { // 0 on the outline, about `top` along the ridge
  const d = toEdge(x, z, p); if (d <= 0) return Math.max(-4, d);
  if (bare) { const k = step(3, 46, d); return top * k * (0.94 + 0.16 * rough(x / 50, z / 50)) + (rough(x / 9, z / 9) - 0.5) * 3.2 * Math.min(1, d / 14) + Math.sin(k * 19) * 0.55; } // steep worn sides in low steps, flat on top
  const rise = 1 - Math.exp(-((d / 38) ** 1.25)); return top * rise * (0.95 + 1.3 * (rough(x / 58 + 3, z / 58) - 0.5)) + (rough(x / 15, z / 15) - 0.5) * 5 * Math.min(1, d / 14);
}
export const scar = (x, z, d) => step(0.57, 0.64, rough(x / 34 + 20, z / 34)) * step(3, 9, d) * (1 - step(30, 42, d)); // bare patches, on the lower slopes only
const cut = (hill, x, z, d) => hill.bare ? step(5, 13, d) * step(0.2, 0.42, rough(x / 17 + 4, z / 17)) : scar(x, z, d); // a hill that was dug away: red-brown earth all over, a fringe of green at its foot

export function hillMesh(hill, gap = 4) {
  const xs = hill.p.map(q => q[0]), zs = hill.p.map(q => q[1]), x0 = Math.min(...xs) - gap * 2, z0 = Math.min(...zs) - gap * 2, nx = Math.ceil((Math.max(...xs) - x0) / gap) + 2, nz = Math.ceil((Math.max(...zs) - z0) / gap) + 2;
  const pos = [], col = [], idx = [], inside = [], c = new THREE.Color(), d2 = new THREE.Color();
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const x = x0 + i * gap, z = z0 + j * gap, d = toEdge(x, z, hill.p), y = heightAt(x, z, hill), s = d > 0 ? cut(hill, x, z, d) : 0, n = value(x / 3, z / 3); pos.push(x, y, z); inside.push(d > -gap * 1.5);
    c.set('#4d6b33').lerp(d2.set('#33491f'), n).lerp(d2.set(hill.bare ? ['#6a3c2c', '#7c4b37', '#553024', '#8a5a43'][Math.floor((y * 0.21 + value(x / 13, z / 13) * 1.6 + 8) % 4)] : value(x / 11, z / 11) > 0.52 ? '#a8714b' : '#8d8177').multiplyScalar(0.8 + n * 0.35), s); col.push(c.r, c.g, c.b);
  }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, e = a + nx + 1, f = e + 1; if (inside[a] || inside[b] || inside[e] || inside[f]) idx.push(a, e, b, b, e, f); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('aGlow', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3), 1)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
export function crowns(hill, gap = 4.7) { // [x, y, z, radius, turn, shade], one per tree, thinning out over bare ground
  const xs = hill.p.map(q => q[0]), zs = hill.p.map(q => q[1]), out = [];
  for (let x = Math.min(...xs); x < Math.max(...xs); x += gap) for (let z = Math.min(...zs); z < Math.max(...zs); z += gap) {
    const u = x + (hash(x, z) - 0.5) * gap, v = z + (hash(z, x) - 0.5) * gap, d = toEdge(u, v, hill.p); if (d < 4 || !(hill.bare && d > 15) && cut(hill, u, v, d) > 0.3 + hash(u, v) * 0.5 || hill.bare && d > 15 && hash(u, v + 2) > (d > 42 ? 0.16 : 0.03)) continue;
    const r = 2.2 + hash(u + 3, v) * 1.9 * Math.min(1, d / 16) + (hash(u, v + 9) > 0.93 ? 1.3 : 0); out.push([u, heightAt(u, v, hill) + r * 0.62, v, r, hash(v, u) * 6.28, hash(u + 1, v + 1)]);
  }
  return out;
}
export function crown(tufts) { // one tree top: a dark lumpy heart with tufts of leaves standing out all over it
  const g = new THREE.IcosahedronGeometry(1, 1), q = g.attributes.position, pos = [], nor = [], col = [], a = new THREE.Vector3(), u = new THREE.Vector3(), v = new THREE.Vector3(), t = new THREE.Vector3(), lump = () => 0.76 + 0.46 * rough(a.x * 2.3 + a.y + 9, a.z * 2.3 - a.y + 9);
  const add = (p, n, s) => { pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z); col.push(s, s, s); };
  for (let i = 0; i < q.count; i++) { a.fromBufferAttribute(q, i).normalize(); add(t.copy(a).multiplyScalar(lump() * 0.86), a, 0.3 + 0.25 * step(-0.4, 0.9, a.y)); }
  const size = 2.1 / Math.sqrt(tufts);
  for (let i = 0; i < tufts; i++) {
    const y = 1 - 1.5 * (i + 0.5) / tufts, w = Math.sqrt(1 - y * y), k = i * 2.39996; a.set(Math.cos(k) * w, y, Math.sin(k) * w); const far = lump() * (0.92 + 0.2 * hash(i, 1)), tone = (0.55 + 0.45 * step(-0.5, 0.6, y)) * (0.72 + 0.56 * hash(i, 2));
    u.set(hash(i, 3) - 0.5, hash(i, 4) - 0.7, hash(i, 5) - 0.5).cross(a).normalize(); v.crossVectors(a, u).addScaledVector(a, (hash(i, 6) - 0.35) * 1.1).normalize(); const l = size * (0.8 + hash(i, 7) * 0.7), at = (x, z) => t.copy(a).multiplyScalar(far).addScaledVector(u, x * l).addScaledVector(v, z * l).clone(), A = at(0, -1), B = at(0.62, 0), C = at(0, 1.15), D = at(-0.62, 0.1);
    for (const m of [A, B, C, A, C, D]) add(m, a, tone);
  }
  const o = new THREE.BufferGeometry(); for (const [n, d, k] of [['position', pos, 3], ['normal', nor, 3], ['color', col, 3], ['aGlow', new Float32Array(pos.length / 3), 1]]) o.setAttribute(n, new THREE.Float32BufferAttribute(d, k)); return o;
}
const seenFromAfar = m => { // hills stay visible through the haze that hides the edge of the town
  const base = m.onBeforeCompile, key = m.customProgramCacheKey(); m.onBeforeCompile = s => { base(s); const at = '#include <fog_fragment>'; if (!s.fragmentShader.includes(at)) throw Error('shader has no fog'); s.fragmentShader = s.fragmentShader.replace(at, 'gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, 0.72 * (1.0 - exp(-vFogDepth / 700.0)));'); };
  m.customProgramCacheKey = () => 'hill-' + key; return m;
};
export function makeHills(scene, hills, tufts = 90) {
  const leaf = seenFromAfar(townMaterial(THREE.MeshStandardMaterial, {}, 'leaf')), geo = crown(tufts), at = new THREE.Object3D(), c = new THREE.Color(), tones = ['#4a7834', '#3f6d30', '#557f38', '#365f2c', '#4c7440', '#71904a'];
  return hills.map(hill => {
    const land = new THREE.Mesh(hillMesh(hill), leaf), list = crowns(hill), wood = new THREE.InstancedMesh(geo, leaf, list.length);
    list.forEach(([x, y, z, r, turn, tone], i) => { at.position.set(x, y, z); at.rotation.y = turn; at.scale.setScalar(r); at.updateMatrix(); wood.setMatrixAt(i, at.matrix); wood.setColorAt(i, c.set(tones[Math.floor(tone * tones.length)])); });
    wood.computeBoundingSphere(); land.name = wood.name = 'hill'; scene.add(land, wood); return { land, wood };
  });
}
export function tuft(m, g, color, [x, y, z], [a, b, c], shape = null) { // a clump of leaves, with the light and shade it was made with
  const p = g.attributes.position, n = g.attributes.normal, k = g.attributes.color, t = new THREE.Color(color);
  for (let i = 0; i < p.count; i++) { const w = shape ? shape(p.getY(i)) : 1; m.pos.push(x + p.getX(i) * a * w, y + p.getY(i) * b, z + p.getZ(i) * c * w); m.nor.push(n.getX(i), n.getY(i), n.getZ(i)); const q = k.getX(i); m.col.push(t.r * q, t.g * q, t.b * q); m.glow.push(0); m.pane.push(0, 0, 0, 0); }
}
