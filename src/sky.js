// The sky: three real HDRI photographs (Poly Haven, CC0), packed by tools/pack-sky.py. They are drawn as the
// backdrop, light everything in the shade, and show up in paint, glass and water.
import * as THREE from 'three';
import SKIES from './skies.json' with { type: 'json' };

const FILES = { day: new URL('./sky/day.webp', import.meta.url).href, dusk: new URL('./sky/dusk.webp', import.meta.url).href, night: new URL('./sky/night.webp', import.meta.url).href };
export const POWER = { day: 0.85, dusk: 0.38, night: 0.13 }; // exposure of each photograph
export const skyUniforms = { uSky: { value: null }, uSkyOn: { value: 0 }, uSkyPower: { value: 1 }, uSkyKnee: { value: 1 }, uSkyTurn: { value: 0 }, uTop: { value: new THREE.Color() }, uLow: { value: new THREE.Color() } };
// skyAt(direction) is the sky seen that way. Until the photograph has arrived it is a plain gradient.
export const SKY = /* glsl */`
  uniform sampler2D uSky; uniform float uSkyOn, uSkyPower, uSkyKnee, uSkyTurn; uniform vec3 uTop, uLow;
  vec3 skyAt(vec3 d) {
    float y = clamp(d.y, 0.0, 1.0); if (uSkyOn < 0.5) return mix(uLow, uTop, pow(y, 0.55));
    vec3 c = pow(textureLod(uSky, vec2(atan(d.z, d.x) * 0.15915494 - uSkyTurn, max(asin(y) * 0.63661977, 0.0005)), 0.0).rgb, vec3(2.2));
    return mix(uLow, min(uSkyKnee * c / (1.004 - c), 60.0) * uSkyPower, smoothstep(0.0, 0.05, y)); // haze on the horizon, the colour of the fog
  }`;
// Light in the shade: the photograph's own light from every side, for materials that do not mirror it already.
export const shade = { uShade: { value: Array.from({ length: 9 }, () => new THREE.Vector3()) }, uRim: { value: new THREE.Color(0) } };
// For a person seen up close: the sky is mirrored in skin, hair and eyes, and a cool rim light from behind, on nobody else, parts dark hair from the trees.
// Their light in the shade stays the one everything around them has.
export function portrait(root, map, strength) {
  root?.traverse(o => { for (const m of [o.material ?? []].flat()) if (m.isMeshStandardMaterial && (m.envMap !== map || m.envMapIntensity !== strength || !('PORTRAIT' in m.defines))) { if (!('PORTRAIT' in m.defines) || !m.envMap !== !map) { m.defines.PORTRAIT = ''; m.needsUpdate = true; } m.envMap = map ?? null; m.envMapIntensity = strength ?? 1; } });
}
export function skyShade(s) {
  Object.assign(s.uniforms, shade); const swap = (at, text) => { if (!s.fragmentShader.includes(at)) throw Error(`shader has no ${at}`); s.fragmentShader = s.fragmentShader.replace(at, text); };
  swap('#include <common>', `#include <common>
  uniform vec3 uShade[9]; uniform vec3 uRim;
  vec3 shadeAt(vec3 n) { return max(uShade[0] * 0.886227 + (uShade[1] * n.y + uShade[2] * n.z + uShade[3] * n.x) * 1.023328 + (uShade[4] * n.x * n.y + uShade[5] * n.y * n.z + uShade[7] * n.x * n.z) * 0.858086 + uShade[6] * (0.743125 * n.z * n.z - 0.247708) + uShade[8] * 0.429043 * (n.x * n.x - n.y * n.y), 0.0); }`);
  swap('#include <lights_fragment_begin>', `#include <lights_fragment_begin>
  #if !defined(USE_ENVMAP) || defined(PORTRAIT)
    irradiance += shadeAt(inverseTransformDirection(geometryNormal, viewMatrix));
  #endif
  #ifdef PORTRAIT
    vec3 shaded = irradiance; { float behind = max(dot(geometryNormal, vec3(-0.56, 0.42, -0.71)), 0.0), edge = 1.0 - max(dot(geometryNormal, geometryViewDir), 0.0); edge *= 1.0 - 0.8 * smoothstep(0.25, 0.9, length(fwidth(geometryNormal))); // not on strands finer than a pixel, which would sparkle
    float pale = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)); // a thin edge; what is dark, such as hair, gets most of it, and bright cloth keeps its colour
    reflectedLight.directDiffuse += uRim * behind * smoothstep(0.35, 0.85, edge) * (diffuseColor.rgb * 0.24 + 0.05 * edge * (1.0 - smoothstep(0.1, 0.5, pale))); }
  #endif`);
  if (s.fragmentShader.includes('#include <lights_fragment_maps>')) swap('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
  #ifdef PORTRAIT
    irradiance = shaded;
  #endif`);
}
export const shineOf = (name, strength) => { const [r, g, b] = SKIES[name].ground; return Math.min(1.6, strength / ((r * 0.2126 + g * 0.7152 + b * 0.0722) * Math.PI * POWER[name])); }; // makes mirrored light as bright as the shade
export const sunOf = name => { const [az, el] = SKIES[name].sun, e = Math.max(0.2, el); return [Math.cos(az) * Math.cos(e), Math.sin(e), Math.sin(az) * Math.cos(e)]; }; // never so low that shadows run for ever
export const hazeOf = name => SKIES[name].low.map(v => v * POWER[name]);
// Light from the whole sky as nine numbers per colour, with the ground bouncing some back. strength: light on flat ground.
export function skyLight(name, strength, bounce) {
  const { sh, ground } = SKIES[name], lum = c => c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722, k = strength / (lum(ground) * Math.PI), out = sh.map(c => new THREE.Vector3(...c).multiplyScalar(k)), g = new THREE.Vector3(...bounce).multiplyScalar(strength / Math.PI);
  out[0].addScaledVector(g, 0.282095 * 2 * Math.PI); out[1].addScaledVector(g, -0.488603 * Math.PI); return out;
}
// The same light with the sky turned round by `by`, towards the south from the east.
export function turned(L, by) {
  const c = Math.cos(by), s = Math.sin(by), out = L.map(v => v.clone()), get = (i, k) => L[i].getComponent(k), put = (i, k, v) => out[i].setComponent(k, v);
  for (let k = 0; k < 3; k++) {
    const x = get(3, k), z = get(2, k), q = 0.429043, xy = q * get(4, k), yz = q * get(5, k), xz = q * get(7, k), zz = 0.495417 * get(6, k), xx = q * get(8, k) - zz / 2, yy = -xx - zz; put(3, k, x * c - z * s); put(2, k, x * s + z * c); put(4, k, (xy * c - yz * s) / q); put(5, k, (xy * s + yz * c) / q);
    put(7, k, ((xx - zz) * s * c + xz * (c * c - s * s)) / q); put(6, k, (xx * s * s + 2 * xz * s * c + zz * c * c) / 0.495417); put(8, k, (xx * c * c - 2 * xz * s * c + zz * s * s - yy) / (2 * q));
  }
  return out;
}
// The photographs are mixed into one picture, each turned so that its sun is in the same place: at the left edge. uSkyTurn then puts it where the sun is now.
const photos = {}, UNIT = 0.5 / Math.PI; let target, mixer;
function photo(name, done) {
  const p = photos[name] ??= { wait: [] }; if (p.t) return p.t; if (done && !p.bad) p.wait = [done]; if (p.asked) return null; p.asked = true;
  new THREE.TextureLoader().load(FILES[name], t => { t.wrapS = THREE.RepeatWrapping; t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter; p.t = t; for (const f of p.wait) f(); }, undefined, () => { p.bad = true; console.warn('The sky photograph did not load; using a plain sky.'); }); return null;
}
// Paints the sky for a mix of two looks. Until the photographs are here it is a plain sky, and `done` is called when one arrives.
export function paintSky(renderer, { a, b, k }, keep, done) {
  for (const n in photos) if (n !== a && n !== b && !keep.includes(n) && photos[n].t) { photos[n].t.dispose(); delete photos[n]; } for (const n of keep) photo(n);
  const A = photo(a, done), B = photo(b, done); if (!A || !B) { skyUniforms.uSkyOn.value = 0; return false; }
  target ??= new THREE.WebGLRenderTarget(A.image.width, A.image.height, { depthBuffer: false, wrapS: THREE.RepeatWrapping, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  mixer ??= new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { uA: { value: null }, uB: { value: null }, uP: { value: new THREE.Vector4() }, uQ: { value: new THREE.Vector4() }, uK: { value: 0 } }, vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `varying vec2 at; uniform sampler2D uA, uB; uniform vec4 uP, uQ; uniform float uK;
      vec3 light(sampler2D t, vec4 q) { vec3 c = pow(textureLod(t, vec2(at.x + q.x, at.y), 0.0).rgb, vec3(2.2)); return q.y * c / (1.004 - c) * q.z; }
      void main() { vec3 l = mix(light(uA, uP), light(uB, uQ), uK); gl_FragColor = vec4(pow(1.004 * l / (uP.w + l), vec3(1.0 / 2.2)), 1.0); }` }));
  const u = mixer.material.uniforms, knee = n => SKIES[n].knee * POWER[n], K = knee(a) + (knee(b) - knee(a)) * k, was = renderer.getRenderTarget(); u.uA.value = A; u.uB.value = B; u.uK.value = k; u.uP.value.set(SKIES[a].sun[0] * UNIT, SKIES[a].knee, POWER[a], K); u.uQ.value.set(SKIES[b].sun[0] * UNIT, SKIES[b].knee, POWER[b], K);
  mixer.frustumCulled = false; stage ??= new THREE.Scene().add(mixer); renderer.setRenderTarget(target); renderer.render(stage, flat); renderer.setRenderTarget(was);
  skyUniforms.uSky.value = target.texture; skyUniforms.uSkyPower.value = 1; skyUniforms.uSkyKnee.value = K; skyUniforms.uSkyOn.value = 1; return true;
}
let stage; const flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
// What shiny things reflect: the sky above and the ground below, blurred for each roughness.
export function skyMirror(renderer, ground, old) {
  const p = new THREE.PMREMGenerator(renderer), s = new THREE.Scene(), g = new THREE.SphereGeometry(10, 32, 16);
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { ...skyUniforms, uGround: { value: new THREE.Color(...ground) } }, vertexShader: 'varying vec3 d; void main() { d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: `varying vec3 d; uniform vec3 uGround; ${SKY} void main() { vec3 v = normalize(d); gl_FragColor = vec4(mix(uGround, min(skyAt(v), 8.0), smoothstep(-0.03, 0.03, v.y)), 1.0); }` });
  s.add(new THREE.Mesh(g, m)); const t = p.fromScene(s, 0, 0.1, 50); g.dispose(); m.dispose(); p.dispose(); old?.dispose(); return t;
}
