// The Father: his shape, his skin and clothes, and his twelve faces. Made by tools/father from three reference sheets; src/man.js gives him his bones and poses.
import * as THREE from 'three';
import { townMaterial } from './build.js';
import { PIECES, lit, poreTexture } from './skin.js';

const raw = (s, T) => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < a.length; i++) a[i] = b.charCodeAt(i); return new T(a.buffer); }, V = p => new THREE.Vector3(...p);
const url = { map: new URL('./man/father.webp', import.meta.url).href, normalMap: new URL('./man/father-n.jpg', import.meta.url).href, roughnessMap: new URL('./man/father-r.webp', import.meta.url).href };
let him, pics;
export async function loadFather(pictures) { const p = pictures(url); him ??= (await import('./man/father.js')).default; pics = await p; for (const t of Object.values(pics)) if (t) t.anisotropy = 8; return him; }

// ---- shape ----
const fromOcta = a => { const n = new Float32Array(a.length / 2 * 3); for (let i = 0, k = 0; i < a.length; i += 2, k += 3) { let x = a[i] / 32767, y = a[i + 1] / 32767; const z = 1 - Math.abs(x) - Math.abs(y); if (z < 0) { const u = x; x = (1 - Math.abs(y)) * Math.sign(u || 1); y = (1 - Math.abs(u)) * Math.sign(y || 1); } const l = Math.hypot(x, y, z); n[k] = x / l; n[k + 1] = y / l; n[k + 2] = z / l; } return n; };
const steps = (s, T, k = 1) => { const b = raw(s, Uint8Array), two = T.BYTES_PER_ELEMENT > 1, n = two ? b.length / 2 : b.length, m = n / k, a = new T(n); for (let c = 0, j = 0; c < k; c++) for (let i = 0, v = 0; i < m; i++, j++) a[i * k + c] = v = v + (two ? b[j] | b[n + j] << 8 : b[j]) & 65535; return a; }; // written as steps from one point to the next, which packs better
export function build(s) {
  const g = new THREE.BufferGeometry(), n = s.count, set = (name, a, size, whole) => g.setAttribute(name, new THREE.BufferAttribute(a, size, whole));
  set('position', Float32Array.from(steps(s.position, Int16Array, 3), v => v * 2 / 32767), 3); set('normal', fromOcta(steps(s.normal, Int16Array, 2)), 3); set('uv', steps(s.uv, Uint16Array, 2), 2, true); set('skinIndex', raw(s.skinIndex, Uint8Array), 4); set('skinWeight', raw(s.skinWeight, Uint8Array), 4, true);
  set('aPart', raw(s.part, Uint8Array), 1); set('color', s.color ? Float32Array.from(raw(s.color, Uint8Array), v => (v / 255) ** 2) : new Uint8Array(n * 3).fill(255), 3, !s.color); g.setIndex(new THREE.BufferAttribute(steps(s.index, Uint16Array), 1)); g.userData.pack = s.pack; return g;
}
// The faces: for each, how far every point moves from the calm one, and how the skin turns with it
export function faces(g, s) {
  g.setAttribute('aAlong', new THREE.BufferAttribute(steps(s.along, Int8Array, 3), 3, true));
  const p = g.attributes.position.array, n = p.length / 3, moved = steps(s.moved, Uint16Array), d = steps(s.morph, Int8Array, 3), m = moved.length, index = g.index.array, same = new Map(), home = new Uint32Array(n);
  for (let i = 0; i < n; i++) { const k = `${Math.round(p[i * 3] * 2e4)},${Math.round(p[i * 3 + 1] * 2e4)},${Math.round(p[i * 3 + 2] * 2e4)},${g.attributes.aPart.array[i]}`; if (!same.has(k)) same.set(k, i); home[i] = same.get(k); }
  const flag = new Uint8Array(n); for (const i of moved) flag[i] = 1; const tri = []; for (let i = 0; i < index.length; i += 3) if (flag[index[i]] || flag[index[i + 1]] || flag[index[i + 2]]) tri.push(index[i], index[i + 1], index[i + 2]);
  const slope = q => { const o = new Float32Array(n * 3); for (let i = 0; i < tri.length; i += 3) { const a = tri[i] * 3, b = tri[i + 1] * 3, c = tri[i + 2] * 3, ux = q[b] - q[a], uy = q[b + 1] - q[a + 1], uz = q[b + 2] - q[a + 2], vx = q[c] - q[a], vy = q[c + 1] - q[a + 1], vz = q[c + 2] - q[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (let k = 0; k < 3; k++) { const h = home[tri[i + k]] * 3; o[h] += x; o[h + 1] += y; o[h + 2] += z; } } for (let i = 0; i < o.length; i += 3) { const l = Math.hypot(o[i], o[i + 1], o[i + 2]) || 1; o[i] /= l; o[i + 1] /= l; o[i + 2] /= l; } return o; };
  const calm = slope(p), P = [], N = [];
  him.faces.forEach((name, f) => { const a = new Float32Array(n * 3), q = Float32Array.from(p), b = new Float32Array(n * 3); moved.forEach((i, j) => { for (let k = 0; k < 3; k++) q[i * 3 + k] += a[i * 3 + k] = d[(f * m + j) * 3 + k] / 127 * s.reach[f]; }); const t = slope(q); for (const i of moved) for (let k = 0; k < 3; k++) b[i * 3 + k] = t[home[i] * 3 + k] - calm[home[i] * 3 + k]; P.push(new THREE.BufferAttribute(a, 3)); N.push(new THREE.BufferAttribute(b, 3)); });
  g.morphAttributes.position = P; g.morphAttributes.normal = N; g.morphTargetsRelative = true; return g;
}
// Where his trouser legs meet, points side by side followed one leg or the other, and the cloth crumpled there as soon as he stood with his feet apart. Here each follows what those around it do
const MEET = [0, 0.7, 0.01], ROUND = 0.13, LEGS = ['hips', 'thighL', 'thighR', 'shinL', 'shinR'];
function eased(g) {
  const { position: P, aPart: { array: part }, skinIndex: { array: J }, skinWeight: { array: W } } = g.attributes, I = g.index.array, id = LEGS.map(b => him.bones.indexOf(b)), B = id.length, same = new Map(), home = new Map(), first = [], beside = [], share = [];
  for (let i = 0; i < P.count; i++) { if (part[i] !== 5) continue; const x = P.getX(i), y = P.getY(i), z = P.getZ(i), far = Math.hypot(x - MEET[0], y - MEET[1], (z - MEET[2]) * 0.6); if (far > ROUND) continue; const k = [x, y, z].map(v => Math.round(v * 5000)).join();
    if (!same.has(k)) { const w = new Array(B).fill(0); for (let c = 0; c < 4; c++) { const b = id.indexOf(J[i * 4 + c]); w[b < 0 ? 0 : b] += W[i * 4 + c] / 255; } same.set(k, beside.length); first.push(...w); beside.push(new Set()); share.push(Math.min(1, (1 - far / ROUND) * 2.5)); } home.set(i, same.get(k)); }
  for (let t = 0; t < I.length; t += 3) for (let c = 0; c < 3; c++) { const a = home.get(I[t + c]), b = home.get(I[t + (c + 1) % 3]); if (a !== undefined && b !== undefined && a !== b) { beside[a].add(b); beside[b].add(a); } }
  const n = beside.length, from = new Uint32Array(n + 1), list = Uint32Array.from(beside.flatMap((q, i) => { from[i + 1] = from[i] + q.size; return [...q]; })); let now = Float32Array.from(first), next = now.slice();
  for (let r = 0; r < 90; r++) { for (let i = 0; i < n; i++) { const a = from[i], z = from[i + 1], k = z > a ? share[i] * 0.8 : 0; for (let b = 0; b < B; b++) { let sum = 0; for (let q = a; q < z; q++) sum += now[list[q] * B + b]; next[i * B + b] = now[i * B + b] * (1 - k) + (k && sum * k / (z - a)); } } [now, next] = [next, now]; }
  for (const [i, h] of home) { const l = now[h * B + 1], r = now[h * B + 2], y = P.getY(i); P.setY(i, y + 0.028 * Math.min(l, r) / Math.max(l, r, 0.05) * Math.min(1, Math.max(0, (0.76 - y) / 0.05))); } // and the seam between the legs sits a little higher
  for (const [i, h] of home) { const top = id.map((b, c) => [now[h * B + c], b]).sort((a, b) => b[0] - a[0]).slice(0, 4), all = top.reduce((a, [v]) => a + v, 0); let left = 255; for (let c = 3; c >= 0; c--) { const v = c ? Math.round(top[c][0] / all * 255) : left; J[i * 4 + c] = top[c][1]; W[i * 4 + c] = v; left -= v; } }
  return g;
}
const kept = {}, once = (k, f) => kept[k] ??= f();
// full: with all that shows up close; otherwise fewer triangles, for people further away
export const bodyOf = full => once('body' + full, () => { const g = eased(build(him.body)); if (!full) { g.setIndex(new THREE.BufferAttribute(steps(him.body.light.index, Uint16Array), 1)); g.userData.pack = him.body.light.pack; } return g; });
export const headOf = full => once('head' + full, () => { const s = full ? him.head : him.small; return faces(build(s), s); });

// ---- bones ----
// He was made standing as on the sheets, arms hanging and feet turned out; the game's poses start from straight limbs. `stand`: where his joints were then,
// `turn`: how each bone turns from there to the game's rest, `joints`: where the joints are in that rest.
export const jointsOf = () => Object.fromEntries(him.bones.map(b => [b, V(him.joints[b])]));
export function bind(skeleton) { him.bones.forEach((b, i) => skeleton.boneInverses[i].makeRotationFromQuaternion(new THREE.Quaternion(...him.turn[b])).multiply(new THREE.Matrix4().makeTranslation(...him.stand[b].map(v => -v)))); }
// His body standing as the game's poses expect it, limbs straight, for making somebody else of it (src/likeness.js)
export function restOf(g) {
  const M = him.bones.map(b => new THREE.Matrix4().makeTranslation(...him.joints[b]).multiply(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion(...him.turn[b]))).multiply(new THREE.Matrix4().makeTranslation(...him.stand[b].map(v => -v))).elements), { position: p, normal: q, skinIndex: { array: j }, skinWeight: { array: w } } = g.attributes, n = p.count, P = new Float32Array(n * 3), N = new Float32Array(n * 3), o = new THREE.BufferGeometry();
  for (let i = 0; i < n; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = q.getX(i), b = q.getY(i), c = q.getZ(i); for (let k = 0; k < 4; k++) { const v = w[i * 4 + k] / 255, m = M[j[i * 4 + k]]; if (v) for (let r = 0; r < 3; r++) { P[i * 3 + r] += v * (m[r] * x + m[r + 4] * y + m[r + 8] * z + m[r + 12]); N[i * 3 + r] += v * (m[r] * a + m[r + 4] * b + m[r + 8] * c); } } const l = Math.hypot(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]) || 1; for (let r = 0; r < 3; r++) N[i * 3 + r] /= l; }
  for (const k in g.attributes) o.setAttribute(k, g.attributes[k]); o.setAttribute('position', new THREE.BufferAttribute(P, 3)); o.setAttribute('normal', new THREE.BufferAttribute(N, 3)); o.setIndex(g.index); o.userData.pack = g.userData.pack; return o;
}
// Exactly as on the sheets
export function asDrawn(bones) { const Q = {}; for (const b of him.bones) { const q = new THREE.Quaternion(...him.turn[b]).invert(), up = him.parents[b]; Q[b] = q; bones[b].quaternion.copy(up ? Q[up].clone().invert().multiply(q) : q); } bones.hips.position.set(...him.joints.hips); }

// ---- skin, hair and cloth ----
const { FRAGMENT, EYE, NORMAL } = PIECES;
const SURFACE = `
  vec3 restX = normalize(vAcross), restY = normalize(vUp), restZ = normalize(cross(restX, restY)), toEye = normalize(vViewPosition); float strand = 0.0, slopeAcross = 0.0;
  vec4 about = vec4(1.0); vec3 worn = texture2D(roughnessMap, vMapUv).rgb; vShade = worn.r; bool isHair = vPart > 0.5 && vPart < 1.5 || vPart > 8.5, isEye = vPart > 1.5 && vPart < 2.5, isMouth = vPart > 2.5 && vPart < 3.5;
  if (vPart < 0.5) { skinned = smoothstep(0.02, 0.11, max(diffuseColor.r, diffuseColor.g));
    #ifdef CLOSE
      float front = smoothstep(0.45, 0.75, abs(dot(normalize(vNormal), restZ))); vec3 a = texture2D(uPores, vRest.xy * 42.0).rgb - 0.502, b = texture2D(uPores, vRest.zy * 42.0).rgb - 0.502;
      touched = vec4(a.x * front, a.y * front + b.y * (1.0 - front), b.x * (1.0 - front), mix(b.z, a.z, front)) * skinned * 0.8; diffuseColor.rgb *= 1.0 + touched.w * 0.16;
    #endif
    { vec2 at = vec2(abs(vRest.x), 1.621 - vRest.y) * 1000.0; float t = (at.y - 34.0) / 36.0, away = at.x - 24.8 - 24.5 * pow(clamp(t, 0.0, 1.2), 0.85); away /= away > 0.0 ? 4.6 : 2.4; float line = uFold * exp(-away * away) * smoothstep(-0.06, 0.12, t) * (1.0 - smoothstep(0.7, 1.08, t)) * smoothstep(-0.05, -0.07, vRest.z); // from the nose to the corners of the mouth, when he smiles
      diffuseColor.rgb *= mix(vec3(1.0), vec3(0.60, 0.49, 0.45), line); touched.x += sign(vRest.x) * away * line * 0.9; }
  }
  if (isMouth && vColor.b < 0.99) diffuseColor.rgb = vColor.rgb; // teeth and gums carry their own colour
  #ifdef CLOSE
    if (vPart > 3.5 && vPart < 8.5) diffuseColor.rgb *= 1.0 + 0.5 * (texture2D(uPores, vMapUv * 46.0).b - 0.5) * (vPart < 4.5 ? 0.6 : 0.35); // the grain of the cloth
  #endif
  if (isHair) { haired = vPart > 8.5 ? 0.2 : 0.55; vec3 n = normalize(vNormal), t = vAlong - n * dot(n, vAlong); along = normalize(t + 1e-5 * restY); sheen = diffuseColor.rgb + 0.003; }
  if (isEye) { const float cover = 1.0; float under = smoothstep(0.0085, -0.001, vRest.y - uEye.y) * smoothstep(-0.0125, -0.007, vRest.y - uEye.y); about.r = 0.5 + 0.3 * mix(0.35, 1.0, under);
${EYE}  vec2 at = vec2(abs(vRest.x) - uEye.x, vRest.y - uEye.y) * 1000.0; float above = 3.7 - (at.x < 0.0 ? 0.030 : 0.0155) * at.x * at.x - at.y; // the lids throw a soft shadow, and the corners lie deep
    diffuseColor.rgb *= mix(vec3(0.34, 0.27, 0.25), vec3(1.0), smoothstep(-0.6, 3.4, above)) * mix(vec3(0.30, 0.17, 0.14), vec3(0.90, 0.79, 0.74), smoothstep(17.0, 9.5, at.x) * smoothstep(-17.5, -10.0, at.x)); vShade = 0.72; }
`;
const ROUGH = `
  roughnessFactor = mix(roughnessFactor - touched.w * 0.35, 0.07, eyed); if (isMouth) roughnessFactor = 0.24;
`;
function material(mine, full, own) { // own: for somebody made from him, { uniforms, bare } from src/likeness.js
  const { map, normalMap, roughnessMap } = pics, m = townMaterial(THREE.MeshStandardMaterial, { map, normalMap, roughnessMap, roughness: roughnessMap ? 1 : 0.8, metalness: 0, vertexColors: true, alphaTest: 0.45, alphaToCoverage: true, side: THREE.DoubleSide, shadowSide: THREE.BackSide }), before = m.onBeforeCompile, key = m.customProgramCacheKey?.() ?? '';
  m.defines = { ...m.defines, IRIS: '0.345', BROWN: '0.32', WHITE: '0.60' }; if (full) m.defines.CLOSE = ''; const eye = { value: new THREE.Vector4(...him.eye) };
  m.onBeforeCompile = (s, r) => { before.call(m, s, r); Object.assign(s.uniforms, { uEye: eye, uGaze: mine.gaze, uPores: { value: poreTexture() }, uLoose: mine.loose, uFold: mine.fold }, own?.uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aPart; attribute vec3 aAlong;' + (own ? ' attribute vec3 aRest, aWear; varying vec3 vWear;' : '') + ' uniform vec3 uLoose; varying float vPart; varying vec3 vRest, vAcross, vUp, vAlong;').replace('#include <skinnormal_vertex>', `#include <skinnormal_vertex>
  #ifdef USE_SKINNING
    mat3 turned = normalMatrix * mat3(skinMatrix);
  #else
    mat3 turned = normalMatrix;
  #endif
  vAcross = turned * vec3(1.0, 0.0, 0.0); vUp = turned * vec3(0.0, 1.0, 0.0); vAlong = turned * aAlong;`).replace('#include <begin_vertex>', `#include <begin_vertex>
  vPart = aPart; vRest = ${own ? 'aRest; vWear = aWear' : 'position'};
  if (aPart > 3.5 && aPart < 5.5) { float y = vRest.y, cuff = aPart > 4.5 ? smoothstep(0.1, 0.14, y) * (1.0 - smoothstep(0.14, 0.44, y)) : 0.0, hem = smoothstep(0.76, 0.82, y) * (1.0 - smoothstep(0.84, 1.0, y)) * step(abs(vRest.x), 0.21); transformed.z += ${own?.bare ? '0.0 * ' : ''}cuff * (position.x < 0.0 ? uLoose.x : uLoose.y) + hem * uLoose.z; } // cloth lags a little behind`);
    s.fragmentShader = lit(s.fragmentShader.replace('#include <common>', '#include <common>\n' + FRAGMENT.replace('vPart, vShade;', 'vPart; varying vec3 vAlong; uniform float uFold; float vShade = 1.0;') + (own?.common ?? '')).replace('#include <roughnessmap_fragment>', (roughnessMap ? SURFACE : SURFACE.replace('texture2D(roughnessMap, vMapUv).rgb', 'vec3(1.0, 0.8, 0.0)')) + (own?.surface ?? '') + '#include <roughnessmap_fragment>' + ROUGH + (own?.rough ?? '')).replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>' + NORMAL + (own?.normal ?? ''))).replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n  if (haired > 0.0) material.specularF90 = 0.15;');
  }; m.customProgramCacheKey = () => key + 'father' + (own ? own.bare ? 'bare' : 'own' : ''); return m;
}
export const ownSkin = (mine, full, own) => pics?.map ? material(mine, full, own) : new THREE.MeshStandardMaterial({ color: '#77675c' });
let usual; export const skinOf = (mine, full, own) => pics?.map ? own ? material(mine, full) : usual ??= material(mine, full) : new THREE.MeshStandardMaterial({ color: '#77675c' }); // without the pictures he is one plain colour
