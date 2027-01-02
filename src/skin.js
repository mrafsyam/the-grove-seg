// What makes the grown-ups look alive up close: skin with pores that lets a little light through, strands that shine along the hair, and eyes with depth.
// All of it is one material, so a person stays one thing to draw. `full` adds what only shows up close, for the Father and your own character.
import * as THREE from 'three';

// What each part of a person is, as the shaders know it (aPart). dye() in wardrobe.js uses the first ones too
export const PART = { head: 0, nape: 1, hair: 2, shirt: 3, skin: 4, jeans: 5, shoe: 6, sock: 7, locks: 8, buzz: 11, curly: 11, fringe: 11, bob: 11, long: 11, pony: 11, bun: 11, beard: 12, undercut: 11, pompadour: 11, crew: 11, slick: 11, curlyfade: 11, waves: 11, dreads: 11, pixie: 11, braids: 11, bangs: 11, half: 11, lob: 11, tress: 13 }, OTHER = 9;
export const partOf = name => PART[name] ?? OTHER;

// A small piece of skin that repeats: the slope of its surface (r, g) and how light it is (b). Made here, so there is nothing to download
let piece; export function poreTexture(n = 256) {
  if (piece) return piece; let seed = 7; const dice = () => (seed = seed * 16807 % 2147483647) / 2147483647, h = new Float32Array(n * n), at = (x, y) => (y + n) % n * n + (x + n) % n;
  for (const [cells, much] of [[12, 0.5], [30, 0.5], [64, 0.35]]) { const v = Float32Array.from({ length: cells * cells }, dice), s = t => t * t * (3 - 2 * t); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = x / n * cells, w = y / n * cells, i = Math.floor(u), j = Math.floor(w), a = s(u - i), b = s(w - j), g = (p, q) => v[q % cells * cells + p % cells]; h[y * n + x] += much * ((g(i, j) * (1 - a) + g(i + 1, j) * a) * (1 - b) + (g(i, j + 1) * (1 - a) + g(i + 1, j + 1) * a) * b); } }
  for (let k = 0; k < 900; k++) { const cx = dice() * n, cy = dice() * n, r = 1.6 + 1.8 * dice(), deep = 0.5 + 0.7 * dice(); for (let y = -5; y <= 5; y++) for (let x = -5; x <= 5; x++) { const X = Math.floor(cx) + x, Y = Math.floor(cy) + y; h[at(X, Y)] -= deep * Math.exp(-((X - cx) ** 2 + (Y - cy) ** 2) / (r * r)); } } // pores
  const d = new Uint8Array(n * n * 4); let mean = 0; for (const v of h) mean += v / h.length; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x; d[i * 4] = 128 + 110 * Math.max(-1, Math.min(1, h[at(x + 1, y)] - h[at(x - 1, y)])); d[i * 4 + 1] = 128 + 110 * Math.max(-1, Math.min(1, h[at(x, y + 1)] - h[at(x, y - 1)])); d[i * 4 + 2] = Math.max(0, Math.min(255, 128 + 110 * (h[i] - mean))); d[i * 4 + 3] = 255; }
  piece = new THREE.DataTexture(d, n, n); piece.wrapS = piece.wrapT = THREE.RepeatWrapping; piece.magFilter = THREE.LinearFilter; piece.minFilter = THREE.LinearMipmapLinearFilter; piece.generateMipmaps = true; piece.anisotropy = 4; piece.needsUpdate = true; return piece;
}

const FRAGMENT = `
#ifndef IRIS
  #define IRIS 0.455 // the radius of the iris, as a part of the eye's
#endif
#ifndef HUE
  #define HUE vec3(0.2, 0.082, 0.03) // and its colour
#endif
#ifndef BROWN
  #define BROWN 1.0 // how light the iris is
  #define WHITE 1.0 // and the ball round it
#endif
varying vec3 vRest, vAcross, vUp; varying float vPart, vShade; uniform vec4 uEye; uniform vec2 uGaze; uniform sampler2D uPores;
float cloth = 0.0, skinned = 0.0, haired = 0.0, eyed = 0.0, window = 0.0; vec3 along = vec3(0.0, 1.0, 0.0), sheen = vec3(0.0), eyeNormal = vec3(0.0); vec4 touched = vec4(0.0); float lid = 1.0;
float hash1(float n) { return fract(sin(n * 91.7) * 4375.85); }
vec2 wave1(float x) { float i = floor(x), f = x - i, a = hash1(i), b = hash1(i + 1.0); return vec2(a + (b - a) * f * f * (3.0 - 2.0 * f), (b - a) * 6.0 * f * (1.0 - f)); } // noise and its slope
`;
// An eye, where `cover` says so: a white ball, and behind a clear, bulging cornea the iris, a little deeper. about.r: how far inside the opening
const EYE = `
    vec3 middle = vec3(vRest.x < 0.0 ? -uEye.x : uEye.x, uEye.yz), look = vec3(dot(toEye, restX), dot(toEye, restY), dot(toEye, restZ)), o = vRest - middle; float R = uEye.w, b = -dot(o, look), h = max(b * b - dot(o, o) + R * R, 0.0);
    vec3 p = o - look * (-b - sqrt(h)), n = normalize(p), g = normalize(vec3(uGaze, -1.0)), sx = normalize(cross(vec3(0.0, 1.0, 0.0), g)), sy = cross(g, sx); float size = R * IRIS, r = length(vec2(dot(p, sx), dot(p, sy))) / size;
    vec3 white = mix(vec3(0.66, 0.61, 0.57), vec3(0.56, 0.3, 0.25), smoothstep(0.55, 0.95, abs(p.x) / R) * 0.7) * WHITE, colour = white; float bulge = 1.0 - smoothstep(0.75, 1.12, r); vec3 clear = normalize(n + 0.55 * bulge * (n - g * dot(n, g)));
    if (r < 1.15) { vec3 d = refract(-look, clear, 0.725); float deep = (dot(p, g) - R * 0.86) / max(-dot(d, g), 0.2); vec3 i = p + d * deep; vec2 q = vec2(dot(i, sx), dot(i, sy)) / size; float k = length(q), a = atan(q.y, q.x);
      float ray = wave1(a * 9.0 + 40.0).x * 0.6 + wave1(a * 23.0 + 90.0).x * 0.4; vec3 iris = mix(vec3(0.045, 0.017, 0.007), HUE, ray * smoothstep(0.34, 0.6, k) * (1.0 - smoothstep(0.7, 0.98, k))); iris *= BROWN + 1.5 * BROWN * smoothstep(0.3, -0.7, q.y); // light gathers below
      iris = mix(iris, vec3(0.012, 0.007, 0.005), smoothstep(0.78, 0.97, k)); iris = mix(vec3(0.003), iris, smoothstep(0.36, 0.43, k)); colour = mix(iris, white, smoothstep(0.9, 1.06, r)); }
    lid = mix(0.28, 1.0, smoothstep(0.5, 0.8, about.r)); diffuseColor.rgb = mix(diffuseColor.rgb, colour * lid, cover); skinned *= 1.0 - cover; eyed = cover; window = bulge; eyeNormal = normalize(restX * clear.x + restY * clear.y + restZ * clear.z);
`;
// Before the roughness: what the surface is made of here
const SURFACE = `
  vec3 restX = normalize(vAcross), restY = normalize(vUp), restZ = normalize(cross(restX, restY)), toEye = normalize(vViewPosition); // the axes of the head as the camera sees them
  float strand = 0.0, slopeAcross = 0.0;
  bool isHead = vPart < 0.5; vec4 about = texture2D(roughnessMap, vMapUv); // on the face: how far inside the eyes' opening, roughness, how much skin
  if (!isHead) about = vec4(0.0, 0.6, 1.0, 1.0);
  if (isHead || vPart < 1.5 || (vPart > 3.5 && vPart < 4.5 && cloth < 0.5) || cloth < -0.5) skinned = about.b;
  float bald = 1.0; if (vPart < 1.5) { bald = smoothstep(0.1, 0.6, max(vColor.r, max(vColor.g, vColor.b)) / (isHead ? 1.0 : 0.4)); skinned *= bald; }
  #ifdef CLOSE
    if (skinned > 0.01) { float front = smoothstep(0.45, 0.75, abs(dot(normalize(vNormal), restZ))); vec3 a = texture2D(uPores, vRest.xy * 38.0).rgb - 0.502, b = texture2D(uPores, vRest.zy * 38.0).rgb - 0.502; float blotch = texture2D(uPores, vRest.xy * 5.0 + vRest.zy * 2.0).b - 0.5;
      touched = vec4(a.x * front, (a.y * front + b.y * (1.0 - front)), b.x * (1.0 - front), mix(b.z, a.z, front)) * skinned; diffuseColor.rgb *= 1.0 + touched.w * 0.16 + blotch * skinned * vec3(0.05, 0.1, 0.1); }
  #endif
  if (vPart > 7.5 && vPart < 8.5 || vPart > 9.5 || vPart > 1.5 && vPart < 2.5) {
    bool under = vPart < 2.5, falls = vPart > 12.5, lock = vPart < 8.5 && !under, flat_ = vPart > 10.5 && vPart < 11.5; diffuseColor.rgb = lock || falls || vPart < 2.5 ? vColor.rgb : diffuseColor.rgb; haired = flat_ ? 0.3 : 1.0;
    float turn = lock || falls ? vMapUv.x * 64.0 : under ? mix(vRest.y * 0.8 + vRest.z * 0.62, vRest.x * 0.62 - vRest.z * 0.72, smoothstep(1.685, 1.725, vRest.y)) * 45.0 : atan(abs(vRest.x) + 1e-5, vRest.z - 0.03) * 9.0, s = turn * (falls ? 13.0 : lock ? 9.0 : vPart > 11.5 ? 21.0 : 9.0) + (lock || falls ? 0.0 : 0.35 * sin(vRest.y * 60.0 + turn));
    vec3 t = vec3(0.0, -1.0, 0.0); if (lock || under) { float up = smoothstep(1.685, 1.725, vRest.y) * (1.0 - smoothstep(0.07, 0.115, vRest.z)), front = smoothstep(-0.03, -0.075, vRest.z); t = mix(vec3(sign(vRest.x) * 0.12, -0.62 - 0.5 * smoothstep(0.06, 0.1, vRest.z), 0.8 * (1.0 - smoothstep(0.07, 0.125, vRest.z)) + 0.05), vRest.x > -0.045 ? vec3(0.72 - 0.35 * front, 0.35 * front, 0.62 + 0.1 * front) : vec3(-0.55, -0.35, 0.75), up); t = mix(t, vec3(vRest.x > -0.045 ? 0.5 : -0.3, 1.0, 0.3), smoothstep(-0.04, -0.058, vRest.z) * smoothstep(1.672, 1.69, vRest.y)); } // as it is combed, the same as in tools/sculpt-man.mjs
    if (falls) t = mix(vec3(sign(vRest.x), -0.35, 0.0), vec3(0.0, -1.0, 0.0), smoothstep(1.74, 1.68, vRest.y)); vec3 out_ = normalize(vNormal); t = restX * t.x + restY * t.y + restZ * t.z; t -= out_ * dot(out_, t); along = normalize(t + 1e-4 * restZ);
    float near = (1.0 - smoothstep(0.35, 1.0, fwidth(s))) * (flat_ ? 0.0 : 1.0); vec2 w = wave1(s), w2 = wave1(s * 2.7 + 9.0); strand = mix(0.0, (w.x - 0.5) + 0.5 * (w2.x - 0.5), near); slopeAcross = (w.y + 0.8 * w2.y) * near;
    float from = 1.0; if (lock) { float q = abs(fract(turn) - 0.5) * 2.0; from = (0.55 + 0.45 * smoothstep(0.0, 0.45, vMapUv.y)) * (1.0 - 0.5 * smoothstep(0.45, 0.95, q)) * (0.8 + 0.4 * hash1(floor(turn))); }
    if (falls) { vec2 broad = wave1(turn * 2.3 + 5.0); from = (0.86 + 0.28 * broad.x) * (0.7 + 0.3 * smoothstep(0.0, 0.25, vMapUv.y)); }
    diffuseColor.rgb *= from * (1.0 + (falls ? 0.34 : vPart > 11.5 ? 0.4 : 0.7) * strand); sheen = (diffuseColor.rgb + 0.012) * from;
  }
  float cover = 0.0;
  if (isHead) { float soft_ = max(fwidth(about.r) * 0.7, 0.012); cover = smoothstep(0.5 - soft_, 0.5 + soft_, about.r); }
  if (cover > 0.0) {
${EYE}  }
`;
const ROUGH = `
  if (vPart < 1.5 || skinned > 0.0) roughnessFactor = mix(0.8, about.g, bald) - touched.w * 0.35; if (haired > 0.0) roughnessFactor = 0.62; roughnessFactor = mix(roughnessFactor, 0.07, eyed);
`;
const NORMAL = `
  { float a = faceDirection; normal = normalize(normal - (restX * touched.x + restY * touched.y + restZ * touched.z) * 0.42 * a); if (haired > 0.0) normal = normalize(normal - normalize(cross(normal, along) + 1e-6) * slopeAcross * (vPart > 12.5 ? 0.1 : vPart > 11.5 ? 0.3 : 0.16)); if (eyed > 0.0) normal = normalize(mix(normal, eyeNormal, eyed)); }
`;
const MATERIAL = `
  material.specularColor *= 1.0 - 0.3 * skinned - 0.55 * min(haired, 1.0); material.specularColorBlended *= 1.0 - 0.3 * skinned - 0.55 * min(haired, 1.0);
`;
const DIRECT = `
  if (skinned > 0.0) { float turned = dot(geometryNormal, directLight.direction); vec3 reach = vec3(0.17, 0.09, 0.06) * skinned; irradiance = directLight.color * clamp((turned + reach) / (1.0 + reach), 0.0, 1.0); } // red light goes furthest under the skin
  if (haired > 0.0) { vec3 half_ = normalize(directLight.direction + geometryViewDir); float lit = saturate(dot(geometryNormal, directLight.direction) * 0.7 + 0.3), a = dot(along, half_) + 0.06, b = dot(along, half_) - 0.09; // two bands of light across the strands
    reflectedLight.directSpecular += haired * lit * directLight.color * (vec3(0.022) * pow(max(1.0 - a * a, 0.0), 70.0) + sheen * 0.55 * pow(max(1.0 - b * b, 0.0), 16.0)); }
`;
const END = `
  { vec3 dim = pow(vec3(clamp(mix(1.0, vShade, 0.35 + 0.35 * max(skinned, eyed)), 0.05, 1.0)), mix(vec3(1.0), vec3(0.75, 1.1, 1.2), skinned)); reflectedLight.indirectDiffuse *= dim; reflectedLight.indirectSpecular *= vShade; reflectedLight.directDiffuse *= mix(vec3(1.0), dim, 0.2);
    if (haired > 0.0) reflectedLight.indirectSpecular += haired * sheen * irradiance * 0.1 * pow(max(1.0 - abs(dot(along, geometryViewDir)), 0.0), 2.0);
    if (eyed > 0.0) { reflectedLight.directSpecular *= mix(1.0, lid * lid, eyed); reflectedLight.indirectSpecular *= mix(1.0, 0.45 * lid, eyed); vec3 back = reflect(-geometryViewDir, geometryNormal); float glint = smoothstep(0.955, 0.985, dot(back, normalize(vec3(-0.42, 0.62, 0.72)))); reflectedLight.indirectSpecular += eyed * window * glint * irradiance * 0.5; } } // the sky in the eyes, also where nothing else is mirrored
`;
export const PIECES = { FRAGMENT, EYE, NORMAL, MATERIAL, DIRECT, END }; // for src/father.js too
// What every material here adds to the light of three.js
export const lit = s => s.replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>' + MATERIAL)
  .replace('#include <lights_physical_pars_fragment>', THREE.ShaderChunk.lights_physical_pars_fragment.replace('vec3 irradiance = dotNL * directLight.color;', 'vec3 irradiance = dotNL * directLight.color;' + DIRECT).replace('reflectedLight.directSpecular += irradiance * specularBRDF', 'reflectedLight.directSpecular += dotNL * directLight.color * specularBRDF')).replace('#include <aomap_fragment>', '#include <aomap_fragment>' + END);
// eye: where the eyes are and how large, { value: Vector4 }; gaze: where they look, { value: Vector2 }
export function alive(m, { eye, gaze }, full) {
  const before = m.onBeforeCompile, key = m.customProgramCacheKey?.() ?? ''; if (full) m.defines = { ...m.defines, CLOSE: '' };
  m.onBeforeCompile = (s, r) => { before?.call(m, s, r); Object.assign(s.uniforms, { uEye: eye, uGaze: gaze, uPores: { value: poreTexture() } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aPart, aShade; varying float vPart, vShade; varying vec3 vRest, vAcross, vUp;').replace('#include <skinnormal_vertex>', `#include <skinnormal_vertex>
  #ifdef USE_SKINNING
    vAcross = normalMatrix * mat3(skinMatrix) * vec3(1.0, 0.0, 0.0); vUp = normalMatrix * mat3(skinMatrix) * vec3(0.0, 1.0, 0.0);
  #else
    vAcross = normalMatrix * vec3(1.0, 0.0, 0.0); vUp = normalMatrix * vec3(0.0, 1.0, 0.0);
  #endif`).replace('#include <begin_vertex>', '#include <begin_vertex>\nvPart = aPart; vShade = aShade; vRest = position;');
    s.fragmentShader = lit(s.fragmentShader.replace('#include <common>', '#include <common>\n' + FRAGMENT).replace('#include <roughnessmap_fragment>', SURFACE + '#include <roughnessmap_fragment>' + ROUGH).replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>' + NORMAL));
  }; m.customProgramCacheKey = () => key + 'alive'; return m;
}
