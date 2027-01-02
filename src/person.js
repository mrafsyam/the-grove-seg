// A person made from a packed CC0 model (tools/sculpt-man.mjs, tools/pack-neighbour.py): shape, pictures and bones.
import * as THREE from 'three';
import { TILE } from './faces.js';
import { grow } from './locks.js';
import { partOf } from './skin.js';
import { townMaterial } from './build.js';

const raw = (s, T) => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < a.length; i++) a[i] = b.charCodeAt(i); return new T(a.buffer); }, V = p => new THREE.Vector3(...p);
export async function pictures(url) { // a picture that does not load is left out
  const L = new THREE.TextureLoader(); return Object.fromEntries(await Promise.all(Object.entries(url).map(async ([k, f]) => { try { const t = await L.loadAsync(f); t.flipY = false; t.anisotropy = 4; if (k === 'map') t.colorSpace = THREE.SRGBColorSpace; return [k, t]; } catch { return [k, null]; } })));
}
let faces; const facePictures = () => faces ??= Object.assign(new THREE.TextureLoader().load(new URL('./faces.webp', import.meta.url).href), { colorSpace: THREE.SRGBColorSpace, flipY: false, generateMipmaps: false, minFilter: THREE.LinearFilter });
// `mouth`: from faces.js, for somebody who can smile; how much is material.userData.smile.value. The smile moves the person's own face, straight on,
// the way portraits show it: the corners go out and up, the lips thin, the cheeks rise and a soft fold runs from the nose to beside the mouth.
export function clothes(pics, mouth, eyes) { // eyes: from faces.js too, for closing them; material.userData.shut.value
  const m = townMaterial(THREE.MeshStandardMaterial, { ...pics, roughness: pics.roughnessMap ? 1 : 0.82, metalness: 0 }); if (!mouth) return m;
  const smile = m.userData.smile = { value: 0 }, shut = m.userData.shut = { value: 0 }, before = m.onBeforeCompile, key = m.customProgramCacheKey?.() ?? '';
  m.onBeforeCompile = (s, r) => {
    before.call(m, s, r); Object.assign(s.uniforms, { uSmile: smile, uShut: shut, uEyes: { value: new THREE.Vector3(...(eyes ?? [0, 9, 9])) }, uFaces: { value: facePictures() }, uMouth: { value: new THREE.Vector4(...mouth) }, uTile: { value: new THREE.Vector2(mouth[4], mouth[5]) } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest, vRound; uniform vec4 uMouth;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position;')
      .replace('#include <skinnormal_vertex>', `#include <skinnormal_vertex>
    vec3 round = normalize((position - uMouth.xyz - vec3(0.0, 0.025, 0.085)) * vec3(1.0, 0.45, 1.0)); // as if the face were a smooth egg
    #ifdef USE_SKINNING
      round = (skinMatrix * vec4(round, 0.0)).xyz;
    #endif
    vRound = normalMatrix * round;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
    varying vec3 vRest, vRound; uniform float uSmile, uShut; uniform vec3 uEyes; uniform vec4 uMouth; uniform vec2 uTile; uniform sampler2D uFaces;
    float bump(vec2 d, vec2 r) { d /= r; return exp(-dot(d, d)); }`).replace('#include <map_fragment>', `#include <map_fragment>
    if (vRest.z < uMouth.z + 0.05) {
      vec2 p = vRest.xy - uMouth.xy, q = p / uMouth.w; float side = abs(q.x), part = 1.0 - smoothstep(0.036, 0.05, length(p * vec2(1.0, 0.85) - vec2(0.0, 0.008)));
      if (part > 0.0) {
        float corner = bump(vec2(side - 1.1, q.y - 0.16), vec2(0.62, 0.55)), middle = bump(q, vec2(0.6, 0.5)), cheek = bump(vec2(side - 1.55, q.y - 1.25), vec2(0.75, 0.7));
        vec2 move = vec2(sign(q.x) * (0.2 * corner + 0.05 * cheek), 0.23 * corner - 0.06 * middle + 0.2 * cheek); // towards where things go, in half mouths
        vec2 from = q - move * uSmile; from.y *= 1.0 + 0.16 * uSmile * bump(q, vec2(1.4, 0.45)); from *= uMouth.w;
        vec2 at = vec2((from.x + ${TILE.reach.toFixed(4)}) / ${(2 * TILE.reach).toFixed(4)}, 1.0 - (from.y + ${TILE.under.toFixed(4)}) / ${(2 * TILE.reach).toFixed(4)}); vec3 face = texture2D(uFaces, (uTile + clamp(at, 0.01, 0.99)) / vec2(${TILE.cols}.0, ${TILE.rows}.0)).rgb;
        float t = clamp((1.15 - q.y) / 1.35, 0.0, 1.0), fold = side - (0.72 + 0.78 * t - 0.12 * t * t), line = exp(-fold * fold / (fold > 0.0 ? 0.012 : 0.05)) * smoothstep(0.0, 0.3, t) * smoothstep(1.0, 0.6, t) * smoothstep(-0.35, 0.1, q.y); // the fold: crisp towards the cheek, soft towards the lips
        face *= 1.0 - uSmile * (vec3(0.2, 0.26, 0.27) * line + vec3(0.26, 0.3, 0.3) * bump(vec2(side - 1.24, q.y - 0.33), vec2(0.13, 0.12))); face *= 1.0 + uSmile * vec3(0.12, 0.07, 0.06) * cheek;
        diffuseColor.rgb = mix(diffuseColor.rgb, face, dot(face, vec3(1.0)) < 0.002 ? 0.0 : part); } // nothing until the pictures are here
      if (uShut > 0.0) { // eyelids: the skin of the cheek below, a line of lashes and a soft crease
        vec2 e = vec2(abs(p.x - uEyes.x) - uEyes.y, p.y - uEyes.z) / vec2(0.02, 0.0125); float lid = 1.0 - smoothstep(0.75, 1.15, length(e)), sag = 0.42 * e.x * e.x;
        if (lid > 0.0) { vec2 at = vec2((sign(p.x - uEyes.x) * uEyes.y * 0.85 + uEyes.x + ${TILE.reach.toFixed(4)}) / (2.0 * ${TILE.reach.toFixed(4)}), 1.0 - (uEyes.z * 0.62 + ${TILE.under.toFixed(4)}) / (2.0 * ${TILE.reach.toFixed(4)})); vec3 skin = texture2D(uFaces, (uTile + clamp(at, 0.01, 0.99)) / vec2(${TILE.cols}.0, ${TILE.rows}.0)).rgb * (0.96 - 0.08 * smoothstep(0.2, 0.9, e.y));
          float lash = (1.0 - smoothstep(0.07, 0.2, abs(e.y + 0.5 - sag))) * (1.0 - smoothstep(0.7, 0.98, abs(e.x))), crease = (1.0 - smoothstep(0.03, 0.2, abs(e.y - 0.42 + 0.5 * e.x * e.x))) * (1.0 - smoothstep(0.5, 0.95, abs(e.x)));
          diffuseColor.rgb = mix(diffuseColor.rgb, skin * (1.0 - 0.72 * lash) * (1.0 - 0.16 * crease), dot(skin, vec3(1.0)) < 0.002 ? 0.0 : lid * uShut); }
      }
    }`).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
    if (vRest.z < uMouth.z + 0.06) normal = normalize(mix(normal, normalize(vRound), 0.72 * (1.0 - smoothstep(0.045, 0.075, length((vRest.xy - uMouth.xy - vec2(0.0, 0.03)) * vec2(1.0, 0.85)))))); // few triangles catch the light unevenly: evened out`);
  }; m.customProgramCacheKey = () => key + 'smile'; return m;
}
export function geometryOf(shape) {
  const g = new THREE.BufferGeometry(), p = Float32Array.from(raw(shape.position, Int16Array), v => v * 2 / 32767), n = p.length / 3, set = (name, a, size, whole) => g.setAttribute(name, new THREE.BufferAttribute(a, size, whole));
  let a = { position: p, normal: shape.fine ? Float32Array.from(raw(shape.normal, Int16Array), v => v / 32767) : Float32Array.from(raw(shape.normal, Int8Array), v => v / 127), uv: shape.uv ? raw(shape.uv, Uint16Array) : new Uint16Array(n * 2), color: shape.color ? Float32Array.from(raw(shape.color, Uint8Array), v => (v / 255) ** 2) : new Float32Array(n * 3).fill(1), skinIndex: raw(shape.skinIndex, Uint8Array), skinWeight: raw(shape.skinWeight, Uint8Array), index: raw(shape.index, Uint16Array), shade: shape.fine ? raw(shape.shade, Uint8Array) : null, parts: shape.parts, pack: shape.pack };
  if (shape.locks) a = grow(shape, a); const all = a.position.length / 3;
  set('position', a.position, 3); set('normal', a.normal, 3); set('uv', a.uv, 2, true); set('skinIndex', a.skinIndex, 4); set('skinWeight', a.skinWeight, 4, true); set('color', a.color, 3); set('aGlow', new Float32Array(all), 1);
  if (shape.fine) { const part = new Uint8Array(all); a.parts.forEach(([name, from], i) => part.fill(partOf(name), from, a.parts[i + 1]?.[1] ?? all)); set('aPart', part, 1); set('aShade', a.shade, 1, true); Object.assign(g.userData, { parts: a.parts, pack: a.pack }); }
  g.setIndex(new THREE.BufferAttribute(a.index, 1)); return g;
}
export function assemble(shape, geometry, mat) {
  const bones = {}, J = Object.fromEntries(shape.bones.map(b => [b, V(shape.joints[b])])), list = shape.bones.map(b => { const o = bones[b] = new THREE.Bone(); o.name = b; const up = shape.parents[b]; o.position.copy(J[b]); if (up) { o.position.sub(J[up]); bones[up].add(o); } return o; });
  const mesh = new THREE.SkinnedMesh(geometry, mat); mesh.add(list[0]); mesh.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(list)); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.name = 'person'; const root = new THREE.Group(); root.name = 'rider'; root.add(mesh); return { root, mesh, bones, J };
}
// Some models were made with their hands touching their clothes. Raises the arms, cuts whatever is torn by that, and drops the crumbs, so that the arms can swing.
export function freeHands({ mesh, bones }, swing) {
  { const g = mesh.geometry, P = g.attributes.position, S = g.attributes.skinIndex.array, names = mesh.skeleton.bones.map(b => b.name), low = bones.handL.getWorldPosition(new THREE.Vector3()).y - 0.35; for (let v = 0; v < P.count; v++) if (P.getY(v) < low) for (let j = 0; j < 4; j++) if (/^(arm|fore|hand)/.test(names[S[v * 4 + j]])) S[v * 4 + j] = names.indexOf(P.getX(v) < 0 ? 'footL' : 'footR'); } // bits of a shoe that hang on a hand
  const wrist = bones.handL.getWorldPosition(new THREE.Vector3()).y, low = bones.foreL.getWorldPosition(new THREE.Vector3()).y - 0.08, g = mesh.geometry, I = g.index.array, P = g.attributes.position, S = g.attributes.skinIndex.array, W = g.attributes.skinWeight.array, names = mesh.skeleton.bones.map(b => b.name), part = Array.from({ length: P.count }, (_, v) => { let k = 0; for (let j = 1; j < 4; j++) if (W[v * 4 + j] > W[v * 4 + k]) k = j; const n = names[S[v * 4 + k]]; return /^(fore|hand)/.test(n) ? 1 : /^arm/.test(n) && P.getY(v) > low ? 0 : 2; }), torn = new Set(), q = new THREE.Vector3();
  for (const [arm, fore] of [[2.3, 0.5], [0.8, 1.6], [-0.7, 1.2]]) {
    for (const s of swing) { bones['arm' + s].rotation.x = arm; bones['fore' + s].rotation.x = fore; } mesh.updateMatrixWorld(true); const at = new Float32Array(P.count * 3); for (let v = 0; v < P.count; v++) mesh.applyBoneTransform(v, q.fromBufferAttribute(P, v)).toArray(at, v * 3);
    const long = (A, a, b) => Math.hypot(A[a * 3] - A[b * 3], A[a * 3 + 1] - A[b * 3 + 1], A[a * 3 + 2] - A[b * 3 + 2]); for (let i = 0; i < I.length; i += 3) { const k = [part[I[i]], part[I[i + 1]], part[I[i + 2]]]; if (!k.includes(1) || !k.includes(2) && P.getY(I[i]) > wrist) continue; for (const [a, b] of [[I[i], I[i + 1]], [I[i + 1], I[i + 2]], [I[i + 2], I[i]]]) if (long(at, a, b) > Math.max(0.05, long(P.array, a, b) * 2) + 0.02) torn.add(i); }
  }
  for (const s of swing) bones['arm' + s].rotation.x = bones['fore' + s].rotation.x = 0; mesh.updateMatrixWorld(true); if (!torn.size) return;
  const at = new Map(), id = Array.from({ length: P.count }, (_, v) => { const k = `${Math.round(P.getX(v) * 5000)},${Math.round(P.getY(v) * 5000)},${Math.round(P.getZ(v) * 5000)}`; if (!at.has(k)) at.set(k, v); return at.get(k); }), up = Int32Array.from({ length: P.count }, (_, v) => v), root = v => { while (up[v] !== v) v = up[v] = up[up[v]]; return v; };
  const edge = new Set(), size = new Map(), keep = []; for (let i = 0; i < I.length; i += 3) { if (torn.has(i)) { for (let j = 0; j < 3; j++) edge.add(id[I[i + j]]); continue; } keep.push(i); up[root(id[I[i]])] = root(id[I[i + 1]]); up[root(id[I[i]])] = root(id[I[i + 2]]); }
  const loose = new Set([...edge].map(root)); for (const i of keep) { const r = root(id[I[i]]); size.set(r, (size.get(r) ?? 0) + (part[I[i]] < 2 ? 100 : 1)); } // a piece of an arm is no crumb
  g.setIndex(new THREE.BufferAttribute(I.constructor.from(keep.filter(i => { const r = root(id[I[i]]); return !loose.has(r) || size.get(r) > 60; }).flatMap(i => [I[i], I[i + 1], I[i + 2]])), 1));
}
