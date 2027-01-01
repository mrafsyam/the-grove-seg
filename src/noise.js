// Surfaces: scanned materials for what you see up close (surfaces.js), and noise worked out from the position in the
// world for the slow variation, stains, cracks and puddles on top, which never repeats.
import * as THREE from 'three';
import { packed } from './maps.js';
import { SCAN, SCANS } from './surfaces.js';
import { SKY, skyShade, skyUniforms } from './sky.js';
import { mirror } from './fx.js';

export const time = { value: 0 }; // moves the water
export const paved = { value: 0 }; // which way the slabs of the pavements lie: along the houses
export const NOISE = /* glsl */`
  float nHash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float nValue(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(nHash(i), nHash(i + vec2(1, 0)), f.x), mix(nHash(i + vec2(0, 1)), nHash(i + vec2(1, 1)), f.x), f.y); }
  float nFbm(vec2 p) { float v = 0.0, a = 0.5714; for (int i = 0; i < 3; i++) { v += a * nValue(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 17.3; a *= 0.5; } return v; } // 0..1, averages 0.5
  // 1 where detail of this frequency is bigger than a pixel, fading to 0 before it would shimmer
  float nKeep(float freq, float px) { return 1.0 - smoothstep(0.2, 0.7, freq * px); }
`;

// Each surface edits diffuseColor.rgb. p: position in metres seen from above, px: metres per pixel.
// Close-up detail sits behind a distance check, so far ground stays cheap to draw.
const GROUND = {
  grass: `
    float big = nFbm(p * 0.035), mid = 0.5; if (px < 0.8) mid = mix(0.5, nFbm(p * 0.5 + big * 3.0), nKeep(0.9, px));
    c *= 0.5 + 0.44 * big + 0.62 * (mid - 0.5);
    c = mix(c, c * vec3(1.3, 1.02, 0.62), smoothstep(0.5, 0.8, big + 0.35 * (mid - 0.5)) * 0.6); // sun-dried patches
    c = mix(c, c * vec3(0.74, 0.94, 0.72), smoothstep(0.5, 0.28, big) * 0.5); // lush hollows`,
  dirt: `
    float big = nFbm(p * 0.06), mid = 0.5; if (px < 0.6) mid = mix(0.5, nFbm(p * 0.8), nKeep(1.2, px));
    c *= 0.6 + 0.42 * big + 0.5 * (mid - 0.5); c = mix(c, c * vec3(0.92, 0.8, 0.68), smoothstep(0.48, 0.72, big) * 0.7);`,
  tar: `
    float big = nFbm(p * 0.09), mid = 0.5; if (px < 0.4) mid = mix(0.5, nFbm(p * 0.8 + 40.0), nKeep(1.4, px));
    c *= 0.57 + 0.46 * big + 0.46 * (mid - 0.5); c *= mix(vec3(1.05, 1.0, 0.93), vec3(0.95, 1.0, 1.05), smoothstep(0.35, 0.65, nFbm(p * 0.04 + 30.0))); c *= 1.0 - 0.17 * smoothstep(0.55, 0.62, nValue(p * 0.17 + 90.0) * 0.75 + mid * 0.25); // mended patches
    if (px < 0.1) {
      float fine = nValue(p * 6.0), split = abs(nFbm(p * vec2(0.42, 0.5) + 0.16 * vec2(fine, nValue(p * 6.0 + 31.0)) + 7.0) - 0.5), wide = 0.0022 + px * 0.12;
      c *= 1.0 - 0.34 * nKeep(8.0, px) * (1.0 - smoothstep(wide * 0.5, wide, split)) * smoothstep(0.52, 0.66, big) * smoothstep(0.25, 0.6, fine + mid - 0.4); // hairline cracks
    }`,
  slab: `
    float mid = 0.5; if (px < 0.4) mid = mix(0.5, nFbm(p * 1.1), nKeep(1.6, px));
    float big = nFbm(p * 0.16), far = nFbm(p * 0.045 + 12.0); c *= 0.6 + 0.46 * big + 0.5 * (mid - 0.5); c *= mix(vec3(1.06, 1.0, 0.91), vec3(0.93, 0.99, 1.06), smoothstep(0.35, 0.65, far));
    c = mix(c, c * vec3(0.72, 0.74, 0.68), 0.6 * smoothstep(0.54, 0.7, big * 0.45 + mid * 0.55)); // rain stains and moss`,
  paved: `
    float mid = 0.5; if (px < 0.4) mid = mix(0.5, nFbm(p * 1.1), nKeep(1.6, px)); float big = nFbm(p * 0.16), far = nFbm(p * 0.045 + 12.0); vec2 q = mat2(cos(uPaved), -sin(uPaved), sin(uPaved), cos(uPaved)) * p / 1.2, f = fract(q), at = floor(q);
    float one = nHash(at + 3.0), two = nHash(at.yx + 71.0), near = nKeep(0.5, px), wide = 0.012 + px * 0.35, in_ = min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y)) * 1.2; // slabs, each with its own tone, and the joints between them
    c *= 0.56 + 0.42 * big + 0.42 * (mid - 0.5); c *= mix(1.0, 0.84 + 0.32 * one, near); c *= mix(vec3(1.06, 1.0, 0.91), vec3(0.93, 0.99, 1.06), mix(smoothstep(0.35, 0.65, far), two, 0.5 * near));
    c *= 1.0 - near * (0.42 * (1.0 - smoothstep(wide * 0.5, wide, in_)) + 0.16 * (1.0 - smoothstep(0.0, 0.05 + 0.2 * mid, in_)));
    c = mix(c, c * vec3(0.72, 0.74, 0.68), 0.6 * smoothstep(0.54, 0.7, big * 0.45 + mid * 0.55)); // rain stains and moss`,
  paint: `
    c *= 0.84 + 0.22 * nValue(p * 0.8); if (px < 0.15) c = mix(c, c * 0.52, nKeep(4.0, px) * smoothstep(0.58, 0.7, nFbm(p * 3.2)) * 0.75); // worn by tyres`,
  court: `
    c *= 0.9 + 0.14 * nValue(p * 0.6) + 0.05 * nFbm(p * 2.0); // a smooth painted floor`,
  water: `
    float big = nFbm(p * 0.35 + uTime * vec2(0.05, 0.03)); c *= 0.7 + 0.38 * big;
    if (px < 0.4) { float rip = nFbm(p * vec2(0.9, 2.1) + big * 2.0 - uTime * vec2(0.22, 0.13)); c *= 0.88 + 0.24 * rip; c += nKeep(2.0, px) * 0.075 * pow(1.0 - min(1.0, abs(rip - 0.5) * 7.0), 3.0); }`,
};

// Which scan covers each surface, the metres one tile spans, and how deep the bumps are.
const TILE = { grass: ['grass', 1.5, 1.1], dirt: ['dirt', 1.5, 1.2], tar: ['tar', 1.7, 1.5], slab: ['slab', 2.2, 1.3], paved: ['slab', 2.2, 1.3], paint: ['tar', 1.7, 0.8], court: ['tar', 1.7, 0.4], water: ['water', 6, 0.55] };
// The second sample is turned and larger, which hides the repeat.
const READ = `${SKY}
  uniform sampler2D uMirror; uniform float uMirrorOn; uniform vec2 uView;
  // what a level, shiny surface shows: the mirror image where there is one, otherwise the sky
  vec3 seenIn(vec3 back, vec2 shift) { if (uMirrorOn < 0.5) return skyAt(back); vec2 at = gl_FragCoord.xy / uView; return min(textureLod(uMirror, clamp(vec2(1.0 - at.x, at.y) + shift, 0.002, 0.998), 0.0).rgb, 20.0); }
  float fresnel(float k) { return 0.03 + 0.97 * pow(1.0 - clamp(k, 0.0, 1.0), 5.0); }
  vec4 nMap(sampler2D m, vec2 q) { vec4 a = texture2D(m, q), b = texture2D(m, mat2(0.29, 0.21, -0.21, 0.29) * q + 0.37); a.xy = a.xy * 2.0 - 1.0; b.xy = mat2(0.81, -0.59, 0.59, 0.81) * (b.xy * 2.0 - 1.0); return vec4(a.xy * 0.75 + b.xy * 0.45, mix(a.z, b.z, 0.35), a.w); }`;
// Shallow puddles left on the tarmac by the last shower. damp: the dark rim around the water.
const PUDDLE = `float dip = nFbm(vNoise * 0.21 + 60.0) * 0.8 + nValue(vNoise * 1.7) * 0.2, wet = smoothstep(0.672, 0.69, dip), damp = smoothstep(0.645, 0.682, dip);`;
const put = (src, at, text, before = false) => { if (!src.includes(at)) throw Error(`shader has no ${at}`); return src.replace(at, before ? `${text}\n${at}` : `${at}\n${text}`); };
// Only the scan this face needs is read. The steps between pixels are worked out first, because that cannot be done inside a branch.
const PICK = `vec3 sSide, sRise;
  void readScan(sampler2D tone, sampler2D lean, vec2 q, vec2 x, vec2 y) { sTone = textureGrad(tone, q, x, y).rgb / 0.3; sLean = textureGrad(lean, q, x, y); sLean.xy = sLean.xy * 2.0 - 1.0; }
  void scanGrad(float up, vec2 w, vec2 x, vec2 y) { if (up > 0.35 && up < 0.985) readScan(uRoofTone, uRoof, w / 3.4, x / 3.4, y / 3.4); else if (up > 0.6) readScan(uFlatTone, uFlat, w / 2.2, x / 2.2, y / 2.2); else readScan(uMapTone, uMap, w / 2.0, x / 2.0, y / 2.0); }`;
function relief(s, maps, code, tail = '') { // code sets vec3 wn (normal in the world) and float ro (roughness)
  for (const [k, name] of Object.entries(maps)) if (SCANS[name]) { s.uniforms[k] = SCANS[name].lean; s.uniforms[k + 'Tone'] = SCANS[name].tone; } else s.uniforms[k] = { value: packed(name) };
  s.fragmentShader = put(s.fragmentShader, '#include <common>', `${Object.keys(maps).map(k => `uniform sampler2D ${k}, ${k}Tone;`).join(' ')}\n${READ}\n${SCAN}\n${maps.uRoof ? PICK : ''}`); Object.assign(s.uniforms, skyUniforms, mirror);
  s.fragmentShader = put(s.fragmentShader, '#include <normal_fragment_maps>', `vec3 wn; float ro = roughnessFactor; ${code}\n normal = normalize((viewMatrix * vec4(wn, 0.0)).xyz); roughnessFactor = clamp(ro, 0.05, 1.0);`);
  if (tail) s.fragmentShader = put(s.fragmentShader, '#include <opaque_fragment>', tail, true);
}

function patch(s, varyings, vertex, fragment) {
  if (!s.fragmentShader.includes('uShade')) skyShade(s);
  s.uniforms.uTime = time; s.uniforms.uPaved = paved;
  s.vertexShader = put(put(s.vertexShader, '#include <common>', varyings), '#include <begin_vertex>', vertex);
  s.fragmentShader = put(put(s.fragmentShader, '#include <common>', `${varyings}\nuniform float uTime, uPaved;\n${NOISE}`), '#include <color_fragment>', `{ vec3 c = diffuseColor.rgb;\n${fragment}\n diffuseColor.rgb = max(c, 0.0); }`);
}
export function groundNoise(material, kind) {
  if (!GROUND[kind]) throw Error(`no surface called ${kind}`);
  const [map, metres, deep] = TILE[kind];
  material.onBeforeCompile = s => {
    patch(s, 'varying vec2 vNoise; varying vec3 vRise;', 'vNoise = (modelMatrix * vec4(transformed, 1.0)).xz; vRise = normal;', `vec2 p = vNoise; float px = max(length(dFdx(p)), length(dFdy(p)));${GROUND[kind]}${kind === 'water' ? '' : `\n    scan(uMapTone, uMap, p / ${metres.toFixed(1)}, smoothstep(0.35, 0.65, nValue(p * 0.7 + 5.0))); c *= ${kind === 'paint' || kind === 'court' ? `mix(vec3(1.0), sTone, ${kind === 'court' ? 0.25 : 0.45})` : 'sTone'};${kind === 'grass' || kind === 'dirt' ? ' c *= mix(vec3(1.0), texture2D(uMapTone, mat2(0.071, 0.083, -0.083, 0.071) * p).rgb / 0.3, 0.6); // clumps, for the middle distance' : ''}`}`);
    if (kind === 'water') relief(s, { uMap: map }, `
      vec2 q = vNoise / ${metres.toFixed(1)}; vec4 a = nMap(uMap, q + uTime * vec2(0.012, 0.007)), b = nMap(uMap, q.yx * 1.7 - uTime * vec2(0.009, 0.015)); vec2 k = (a.xy + b.yx) * ${deep.toFixed(2)}; wn = normalize(vec3(k.x, 1.0, k.y)); ro = 0.5 * (a.z + b.z);`, `
      { vec3 to = normalize(cameraPosition - vec3(vNoise.x, 0.0, vNoise.y)), back = reflect(-to, wn); back.y = abs(back.y); outgoingLight = mix(outgoingLight, seenIn(back, wn.xz * vec2(0.05, 0.09)), fresnel(dot(wn, to)) * 0.92); }`);
    else relief(s, { uMap: map }, `${kind === 'tar' ? PUDDLE : ''} vec4 a = sLean; ${kind === 'tar' ? 'a.xy *= 1.0 - wet;' : ''} wn = normalize(normalize(vRise) + vec3(a.x, 0.0, a.y) * ${deep.toFixed(2)}); ro = a.z * (0.8 + 0.4 * nFbm(vNoise * 0.33 + 70.0))${kind === 'paint' ? ' * 0.75' : kind === 'tar' ? '; ro = mix(ro, 0.3, wet); diffuseColor.rgb *= 1.0 - 0.45 * damp' : ''};`,
      kind === 'tar' ? '{ vec3 to = normalize(cameraPosition - vec3(vNoise.x, 0.0, vNoise.y)); if (wet > 0.0) outgoingLight = mix(outgoingLight, seenIn(vec3(-to.x, to.y, -to.z), wn.xz * 0.02), wet * fresnel(to.y)); }' : '');
  };
  material.customProgramCacheKey = () => 'ground-' + kind; return material;
}
export const SURFACES = Object.keys(GROUND);

// Buildings, cars and trees. 'wall' weathers plaster and roofs; 'leaf' breaks up foliage.
const STANDING = {
  wall: `
    float px = max(length(dFdx(vNoise)), length(dFdy(vNoise))), up = abs(vNoiseN.y); vec2 t = normalize(vec2(-vNoiseN.z, vNoiseN.x) + 1e-4), q = mix(vec2(dot(vNoise.xz, t), vNoise.y), vNoise.xz, step(0.6, up));
    float blot = nFbm(q * 0.6 + 11.0), wall = 1.0 - smoothstep(0.35, 0.6, up);
    c *= 0.92 + 0.16 * blot;
    if (px < 0.25) c *= 1.0 - nKeep(2.3, px) * wall * 0.11 * smoothstep(0.5, 0.78, nFbm(vec2(q.x * 2.3, q.y * 0.22) + 5.0)); // rain streaks
    c = mix(c, c * vec3(0.78, 0.74, 0.66), wall * 0.55 * smoothstep(0.75, 0.0, vNoise.y + 0.7 * (blot - 0.5))); // splash marks near the ground
    // tiles on slopes, plaster on walls, concrete on flat tops; glass stays clean
    vec3 at = normalize(vNoiseN) * (gl_FrontFacing ? 1.0 : -1.0); sSide = up > 0.995 ? vec3(1, 0, 0) : normalize(vec3(-at.z, 0, at.x)); sRise = cross(at, sSide); if (sRise.y < 0.0) sRise = -sRise; vec2 w = vec2(dot(vNoise, sSide), dot(vNoise, sRise));
    scanGrad(up, w, dFdx(w), dFdy(w)); c *= mix(sTone, vec3(1.0), vGlass);`,
  leaf: `
    float px = max(length(dFdx(vNoise)), length(dFdy(vNoise))); vec2 q = vNoise.xz + vNoise.y * vec2(0.73, 0.41), r = vNoise.zy + vNoise.x * vec2(0.37, 0.59);
    c *= 0.78 + 0.44 * nFbm(q * 0.9); c *= 1.0 + nKeep(5.0, px) * 0.6 * (nValue(r * 5.0) - 0.5) + nKeep(14.0, px) * 0.45 * (nValue(q * 14.0) - 0.5);`,
};
export function standingNoise(s, kind) {
  patch(s, 'varying vec3 vNoise; varying vec3 vNoiseN; varying float vGlass;', `
    { vec4 np = vec4(transformed, 1.0); vec3 nn = normal;
    #ifdef USE_INSTANCING
      np = instanceMatrix * np; nn = mat3(instanceMatrix) * nn;
    #endif
    vNoise = (modelMatrix * np).xyz; vNoiseN = normalize(mat3(modelMatrix) * nn); vGlass = step(0.01, aGlow) * step(aGlow, 1.5); }`, STANDING[kind]);
  const frame = kind === 'wall' ? 'vec3 base = normalize(vNoiseN) * (gl_FrontFacing ? 1.0 : -1.0);' : `vec3 base = normalize(vNoiseN) * (gl_FrontFacing ? 1.0 : -1.0); float up = abs(base.y); vec3 side = up > 0.995 ? vec3(1, 0, 0) : normalize(vec3(-base.z, 0, base.x)), rise = cross(base, side); if (rise.y < 0.0) rise = -rise; vec2 q = vec2(dot(vNoise, side), dot(vNoise, rise));`;
  // lean the surface along its own sideways and uphill directions; glass is left smooth
  relief(s, kind === 'leaf' ? { uMap: 'leaf' } : { uMap: 'wall', uRoof: 'roof', uFlat: 'slab' }, frame + (kind === 'leaf'
    ? `vec4 a = nMap(uMap, q / 1.3); wn = normalize(base + (side * a.x + rise * a.y) * 0.8); ro = a.z;`
    : `vec4 m = sLean; wn = normalize(base + (sSide * m.x + sRise * m.y) * (1.0 - vGlass) * 1.2); ro = mix(m.z * (0.84 + 0.32 * nFbm((vNoise.xz + vNoise.y) * 0.5 + 9.0)), 0.12, vGlass);`),
    kind === 'leaf' ? '' : '{ vec3 to = normalize(cameraPosition - vNoise), n = normalize(vNoiseN); if (vGlass > 0.5 && dot(n, to) > 0.0) { vec3 back = reflect(-to, n); outgoingLight = mix(outgoingLight, back.y > 0.0 ? skyAt(back) : uLow * 0.25, fresnel(dot(n, to)) * 0.8 + 0.06); } } // sky in the windows');
}
