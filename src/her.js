// The woman of the character maker: her head with its twelve faces, her skin and eyes, her hair combed back into a bun, and the T-shirt and arms that the wardrobe cuts every top from.
// Made by tools/woman from Raf's two sheets. Everything here is written down for the average figure; `carry` takes it to the others. src/wardrobe.js dresses her.
import * as THREE from 'three';
import { build, faces } from './father.js';
import { HAIRS, SKINS, idOf } from './look.js';
import { clamp, ease } from './sculpt.js';
import { PIECES, lit, poreTexture } from './skin.js';
import { townMaterial } from './build.js';

const mix = (a, b, t) => a + (b - a) * t, url = { map: new URL('./man/her.webp', import.meta.url).href, roughnessMap: new URL('./man/her-r.webp', import.meta.url).href, hair: new URL('./man/her-hair.webp', import.meta.url).href };
let she, pics, wanted;
export const loadHer = pictures => wanted ??= (async () => { const p = pictures(url); she = (await import('./man/her.js')).default; pics = await p; if (pics.map) pics.map.anisotropy = 8; if (pics.hair) pics.hair.anisotropy = 8; return she; })().catch(e => { wanted = null; throw e; });
// Her hair is part of her head when it is in a bun; every other cut comes from the wardrobe
export const combed = look => !!look.sex && idOf(look, 'body') !== 'kid' && idOf(look, 'hair') === 'bun';

// ---- her shape ----
const raw = (s, T) => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < a.length; i++) a[i] = b.charCodeAt(i); return new T(a.buffer); };
// The figure that the tops are cut from: her shirt and her arms, and the trousers of the one the wardrobe was made for
let base; export const light = () => she.body.light;
export function baseOf(was) {
  if (base) return base; const b = she.body, P = Float32Array.from(raw(b.position, Int16Array), v => v * 2 / 32767), n = P.length / 3, a = was.attributes, { parts } = was.userData, k = parts.findIndex(p => p[0] === 'jeans'), [, v0, i0] = parts[k], [, v1, i1] = parts[k + 1], m = v1 - v0, g = new THREE.BufferGeometry(), I = raw(b.index, Uint16Array);
  const join = (name, size, own, T, whole = false) => { const o = new T((n + m) * size); o.set(own); o.set(a[name].array.subarray(v0 * size, v1 * size), n * size); g.setAttribute(name, new THREE.BufferAttribute(o, size, whole)); };
  join('position', 3, P, Float32Array); join('normal', 3, Float32Array.from(raw(b.normal, Int16Array), v => v / 32767), Float32Array); join('uv', 2, [], Uint16Array, true); join('color', 3, Float32Array.from(raw(b.color, Uint8Array), v => (v / 255) ** 2), Float32Array); join('skinIndex', 4, raw(b.skinIndex, Uint8Array), Uint8Array); join('skinWeight', 4, raw(b.skinWeight, Uint8Array), Uint8Array, true);
  join('aPart', 1, Uint8Array.from({ length: n }, (_, v) => v < b.parts[1][1] ? 3 : 4), a.aPart.array.constructor); join('aShade', 1, new Uint8Array(n).fill(255), Uint8Array, true); join('aGlow', 1, [], Float32Array);
  // spans: cloth, its hems, the band round the neck, and what is above the line of the T-shirt's neck, up to the neck itself. The T-shirt goes without the last; the other tops, each with a neck of its own, without hem and band
  const [cloth, , band, collar] = b.spans, jeans = was.index.array.subarray(i0, i1), drawn = (geometry, shirt) => { const arms = I.subarray(collar), J = new Uint32Array(shirt.length + arms.length + jeans.length); J.set(shirt); J.set(arms, shirt.length); jeans.forEach((v, t) => J[shirt.length + arms.length + t] = v - v0 + n); geometry.setIndex(new THREE.BufferAttribute(J, 1)); geometry.userData.parts = [['shirt', 0, 0], ['skin', b.parts[1][1], shirt.length], ['jeans', n, shirt.length + arms.length]]; return geometry; };
  const uncut = new THREE.BufferGeometry(); for (const k in g.attributes) uncut.setAttribute(k, g.attributes[k]); drawn(g, I.subarray(0, band)); g.userData.uncut = drawn(uncut, Uint16Array.from([...I.subarray(0, cloth), ...I.subarray(band, collar)])); return base = g;
}

// ---- other figures ----
// Her head on somebody of another build. b, usual: how that build and the average woman differ from the man (HERS of src/wardrobe.js)
export const carry = (b, usual) => (x, y, z, o) => {
  const up = ease(1.47, 1.55, y), h = b.head / usual.head, jaw = (1 - b.jaw * ease(1.62, 1.53, y)) / (1 - usual.jaw * ease(1.62, 1.53, y)), low = mix(b.chest / usual.chest, b.neck / usual.neck, ease(1.4, 1.475, y));
  o[0] = x * mix(low, h * mix(1, jaw, 0.7), up); o[1] = mix(y, 1.51 + (y - 1.51) * h, up); o[2] = 0.046 + (z - 0.046) * mix(low, h, up); return o;
};
// What was made for the head of the wardrobe, hair, hats and glasses, goes to where it belongs on hers: as far from the skin as it was, and what hangs down lies a little further out, over the shirt
const ACROSS = 40, DOWN = 26, WAS = [0, 1.63, 0.018], NOW = [0, 1.632, 0.018]; let far;
const round = (x, z) => Math.atan2(x, -z) / (Math.PI * 2) + 0.5, aside = (y, r) => Math.acos(clamp(y / r, -1, 1)) / Math.PI;
function table(points, c) {
  const h = new Float64Array(ACROSS * DOWN), n = h.slice(); points((x, y, z) => { if (y < 1.5) return; const X = x - c[0], Y = y - c[1], Z = z - c[2], r = Math.hypot(X, Y, Z), i = Math.min(DOWN - 1, Math.floor(aside(Y, r) * DOWN)) * ACROSS + Math.min(ACROSS - 1, Math.floor(round(X, Z) * ACROSS)); h[i] += r; n[i]++; });
  let a = Array.from(h, (v, i) => n[i] ? v / n[i] : NaN); const at = (b, x, y) => b[clamp(y, 0, DOWN - 1) * ACROSS + (x + ACROSS) % ACROSS], beside = (b, i) => { const x = i % ACROSS, y = Math.floor(i / ACROSS); return [at(b, x - 1, y), at(b, x + 1, y), at(b, x, y - 1), at(b, x, y + 1)]; };
  for (let k = 0; k < 60 && a.some(Number.isNaN); k++) a = a.map((v, i) => { if (!Number.isNaN(v)) return v; const q = beside(a, i).filter(w => !Number.isNaN(w)); return q.length ? q.reduce((s, w) => s + w, 0) / q.length : NaN; }); return a.map((v, i) => v * 0.4 + 0.15 * beside(a, i).reduce((s, w) => s + w, 0));
}
const read = (a, u, v) => { u = (u + 1) % 1 * ACROSS - 0.5; v = clamp(v) * DOWN - 0.5; const x = Math.floor(u), y = Math.floor(v), s = u - x, t = v - y, at = (i, j) => a[clamp(j, 0, DOWN - 1) * ACROSS + (i + ACROSS) % ACROSS]; return mix(mix(at(x, y), at(x + 1, y), s), mix(at(x, y + 1), at(x + 1, y + 1), s), t); };
// was: the geometry the wardrobe was made for; move: reshape() for the average woman
export function learnHer(was, move) {
  if (far) return; const ears = (x, y) => Math.abs(x) > 0.078 && y > 1.55 && y < 1.66, p = was.attributes.position, part = was.attributes.aPart.array, o = [0, 0, 0], g = whole(true), q = g.attributes.position, mine = g.attributes.aPart.array;
  const a = table(f => { for (let i = 0; i < p.count; i++) if (part[i] < 2) { move(p.getX(i), p.getY(i), p.getZ(i), 0, o); if (!ears(o[0], o[1])) f(...o); } }, WAS), b = table(f => { for (let i = 0; i < q.count; i++) if (mine[i] === 0 && !ears(q.getX(i), q.getY(i))) f(q.getX(i), q.getY(i), q.getZ(i)); }, NOW); far = b.map((v, i) => v - a[i]);
}
export const onHer = (move, to) => { const q = [0, 0, 0]; return (x, y, z, arm, o) => { move(x, y, z, 0, q); const X = q[0], Y = q[1] - WAS[1], Z = q[2] - WAS[2], r = Math.hypot(X, Y, Z) || 1e-6, k = (r + read(far, round(X, Z), aside(Y, r))) / r, t = ease(1.46, 1.56, q[1]), out = 1.035; return to(mix(q[0] * out, X * k, t), mix(1.25 + (q[1] - 1.25) * out, NOW[1] + Y * k, t), mix(0.05 + (q[2] - 0.05) * out, NOW[2] + Z * k, t), o); }; };

// ---- her head ----
const kept = {}, whole = full => kept[full] ??= (() => { const s = full ? she.head : she.small, g = faces(build(s), s); g.userData.hair = s.hair; return g; })();
export const eyeOf = () => she.eye;
export function headOf(look, to, full) { // to: carry() for her build
  const g = whole(full), a = g.attributes, n = a.position.count, P = new Float32Array(n * 3), N = new Float32Array(n * 3), o = [0, 0, 0], q = [0, 0, 0], e = 1e-3, out = new THREE.BufferGeometry();
  for (let i = 0; i < n; i++) { const x = a.position.getX(i), y = a.position.getY(i), z = a.position.getZ(i), nx = a.normal.getX(i), ny = a.normal.getY(i), nz = a.normal.getZ(i); to(x, y, z, o); P.set(o, i * 3); // the slope of the new surface, from two steps along the old one
    const ax = Math.abs(ny) < 0.9 ? [nz, 0, -nx] : [0, -nz, ny], al = Math.hypot(...ax) || 1, tx = ax[0] / al, ty = ax[1] / al, tz = ax[2] / al, bx = ny * tz - nz * ty, by = nz * tx - nx * tz, bz = nx * ty - ny * tx; to(x + tx * e, y + ty * e, z + tz * e, q); const ux = q[0] - o[0], uy = q[1] - o[1], uz = q[2] - o[2]; to(x + bx * e, y + by * e, z + bz * e, q); const wx = q[0] - o[0], wy = q[1] - o[1], wz = q[2] - o[2], mx = uy * wz - uz * wy, my = uz * wx - ux * wz, mz = ux * wy - uy * wx, ml = Math.hypot(mx, my, mz) || 1; N[i * 3] = mx / ml; N[i * 3 + 1] = my / ml; N[i * 3 + 2] = mz / ml; }
  for (const k in a) if (k !== 'position' && k !== 'normal') out.setAttribute(k, a[k]); out.setAttribute('aRest', a.position); out.setAttribute('position', new THREE.BufferAttribute(P, 3)); out.setAttribute('normal', new THREE.BufferAttribute(N, 3)); out.setIndex(combed(look) ? g.index : new THREE.BufferAttribute(g.index.array.slice(0, g.userData.hair), 1));
  out.morphTargetsRelative = true; out.morphAttributes.normal = g.morphAttributes.normal; out.morphAttributes.position = g.morphAttributes.position.map(m => { const d = new Float32Array(n * 3), b = m.array; for (let i = 0; i < n; i++) { const j = i * 3; if (!b[j] && !b[j + 1] && !b[j + 2]) continue; to(a.position.getX(i) + b[j], a.position.getY(i) + b[j + 1], a.position.getZ(i) + b[j + 2], q); d[j] = q[0] - P[j]; d[j + 1] = q[1] - P[j + 1]; d[j + 2] = q[2] - P[j + 2]; } return new THREE.BufferAttribute(d, 3); }); return out;
}

// ---- her skin, eyes and hair ----
const { FRAGMENT, EYE, NORMAL } = PIECES;
// A little more rose than the colours the men have
export const ROSE = [1.02, 0.955, 1.04], rosy = c => c.setRGB(c.r * ROSE[0], c.g * ROSE[1], c.b * ROSE[2], THREE.LinearSRGBColorSpace);
const SURFACE = `
  vec3 restX = normalize(vAcross), restY = normalize(vUp), restZ = normalize(cross(restX, restY)), toEye = normalize(vViewPosition); float strand = 0.0, slopeAcross = 0.0;
  vec4 about = vec4(1.0); vec3 worn = texture2D(roughnessMap, vMapUv).rgb; bool isSkin = vPart < 0.5, isHair = vPart > 0.5 && vPart < 1.5, isEye = vPart > 1.5 && vPart < 2.5, isMouth = vPart > 2.5;
  if (isSkin) { const vec3 SKIN = vec3(0.70, 0.42, 0.30); vShade = worn.r; float side = abs(vRest.x), brow = (1.0 - smoothstep(0.060, 0.064, side)) * (1.0 - smoothstep(1.654, 1.658, vRest.y)) * (1.0 - smoothstep(-0.058, -0.054, vRest.z)), mask = worn.b * mix(uFace.x, 1.0, brow); mask = mix(mask, smoothstep(0.02, 0.5, mask), uFace.y * brow);
    skinned = 1.0 - mask; diffuseColor.rgb *= uTone / SKIN;
    #ifdef CLOSE
      float front = smoothstep(0.45, 0.75, abs(dot(normalize(vNormal), restZ))); vec3 a = texture2D(uPores, vRest.xy * 46.0).rgb - 0.502, b = texture2D(uPores, vRest.zy * 46.0).rgb - 0.502;
      touched = vec4(a.x * front, a.y * front + b.y * (1.0 - front), b.x * (1.0 - front), mix(b.z, a.z, front)) * skinned * 0.42; diffuseColor.rgb *= 1.0 + touched.w * 0.16;
    #endif
    diffuseColor.rgb = mix(diffuseColor.rgb, uHair * mix(0.80, 0.72 - 0.2 * uFace.y, brow) + uTone * 0.02 * brow, mask); } // the brows and the roots have the colour of the hair
  if (isMouth) { diffuseColor.rgb = vColor.rgb; vShade = smoothstep(0.0, 0.06, vColor.r); }
  if (isHair) { vec4 comb = texture2D(uCombed, vMapUv); if (comb.a < 0.08) discard; diffuseColor.a = smoothstep(0.5 - max(fwidth(comb.a), 0.08), 0.5 + max(fwidth(comb.a), 0.08), comb.a); if (diffuseColor.a < 0.35) discard;
    float tone = (comb.r - 0.5) / 0.17, y = vMapUv.y * 768.0, root = smoothstep(0.0, 90.0, y), knot = step(520.0, y), deep = knot > 0.5 ? 0.35 + 0.65 * smoothstep(528.0, 575.0, y) * (1.0 - smoothstep(715.0, 766.0, y)) : mix(0.7, 1.0, root) * (1.0 - 0.6 * smoothstep(485.0, 518.0, y));
    vShade = deep; haired = 0.6; vec3 n = normalize(vNormal), t = vAlong - n * dot(n, vAlong); along = normalize(t + 1e-5 * restY); slopeAcross = (comb.g - 0.5) * 5.0; strand = tone; diffuseColor.rgb = uHair * 1.3 * clamp(1.0 + 0.20 * tone, 0.6, 1.6) * deep; sheen = diffuseColor.rgb + 0.003; }
  if (isEye) { const float cover = 1.0; about.r = 0.8;
${EYE}  vec2 at = vec2(abs(vRest.x) - uEye.x, vRest.y - uEye.y) * 1000.0; float above = 5.9 - 0.030 * at.x * at.x - at.y; // the lids throw a soft shadow, and the corners lie deep
    diffuseColor.rgb *= mix(vec3(0.42, 0.34, 0.31), vec3(1.0), smoothstep(-0.4, 3.0, above)) * mix(vec3(0.42, 0.27, 0.23), vec3(1.0, 0.93, 0.89), smoothstep(16.5, 10.5, at.x) * smoothstep(-17.0, -10.5, at.x)); vShade = 0.8; }
`;
const ROUGH = `
  if (isSkin) roughnessFactor = worn.g - touched.w * 0.35; if (isHair) roughnessFactor = 0.6; if (isMouth) roughnessFactor = 0.24; roughnessFactor = mix(roughnessFactor, 0.07, eyed);
`;
export function herSkin(mine, full, look) {
  const map = pics?.map, rough = pics?.roughnessMap; if (!map || !rough || !pics.hair) return new THREE.MeshStandardMaterial({ color: SKINS[look.skin][1] }); // without the pictures she is one plain colour
  const m = townMaterial(THREE.MeshStandardMaterial, { map, roughnessMap: rough, roughness: 1, metalness: 0, vertexColors: true, alphaToCoverage: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor, side: THREE.DoubleSide, shadowSide: THREE.BackSide }), before = m.onBeforeCompile, key = m.customProgramCacheKey?.() ?? '', hair = idOf(look, 'hair'), lin = c => ({ value: new THREE.Color(c) });
  m.defines = { ...m.defines, IRIS: '0.47', HUE: 'vec3(0.17, 0.105, 0.045)', BROWN: '1.0', WHITE: '0.82' }; if (full) m.defines.CLOSE = '';
  // uFace: whether the roots of her hair show, and whether her brows are full ones
  const own = { uEye: { value: new THREE.Vector4(...she.eye) }, uGaze: mine.gaze, uPores: { value: poreTexture() }, uCombed: { value: pics.hair }, uTone: { value: rosy(new THREE.Color(SKINS[look.skin][1])) }, uHair: lin(HAIRS[look.hairColour][1]), uFace: { value: new THREE.Vector2(hair === 'bald' || hair === 'scarf' ? 0 : 1, idOf(look, 'face') === 'bold' ? 1 : 0) } };
  m.onBeforeCompile = (s, r) => { before.call(m, s, r); Object.assign(s.uniforms, own);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aPart; attribute vec3 aAlong, aRest; varying float vPart; varying vec3 vRest, vAcross, vUp, vAlong;').replace('#include <skinnormal_vertex>', `#include <skinnormal_vertex>
  #ifdef USE_SKINNING
    mat3 turned = normalMatrix * mat3(skinMatrix);
  #else
    mat3 turned = normalMatrix;
  #endif
  vAcross = turned * vec3(1.0, 0.0, 0.0); vUp = turned * vec3(0.0, 1.0, 0.0); vAlong = turned * aAlong;`).replace('#include <begin_vertex>', '#include <begin_vertex>\n  vPart = aPart; vRest = aRest;');
    s.fragmentShader = lit(s.fragmentShader.replace('#include <common>', '#include <common>\n' + FRAGMENT.replace('vPart, vShade;', 'vPart; varying vec3 vAlong; uniform vec3 uTone, uHair; uniform vec2 uFace; uniform sampler2D uCombed; float vShade = 1.0;')).replace('#include <roughnessmap_fragment>', SURFACE + '#include <roughnessmap_fragment>' + ROUGH).replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>' + NORMAL)).replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n  if (haired > 0.0) material.specularF90 = 0.15;');
  }; m.customProgramCacheKey = () => key + 'her'; return m;
}
