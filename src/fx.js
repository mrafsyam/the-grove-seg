// How a frame is put together: soft shadows, the mirror image for water and puddles, ambient occlusion,
// light shafts in the haze, motion blur, the colour grade and
// the final brightness. Apart from the raised park, the ground lies at height 0, which the mirror and the occlusion rely on.
import * as THREE from 'three';
import { skyUniforms } from './sky.js';

// ---- soft shadows: sharp where things touch the ground, wider the further the shadow falls ----
// shadow.radius is the width of the sun's disc in shadow map units per unit of depth; see sunSize().
export function softShadows(renderer, few) {
  const [look, blur] = few ? [8, 16] : [10, 20], from = 'float depth = textureLod( shadowMap, shadowCoord.xy, 0.0 ).r;', C = THREE.ShaderChunk, src = C.shadowmap_pars_fragment;
  if (src.includes('softDisk')) return; const at = src.indexOf(from), end = src.indexOf('#endif', at); if (at < 0 || end < 0) throw Error('three changed its shadow shader');
  C.shadowmap_pars_fragment = `
vec2 softDisk(int i, int n, float turn) { float r = sqrt((float(i) + 0.5) / float(n)), a = float(i) * 2.3999632 + turn; return vec2(cos(a), sin(a)) * r; }
` + src.slice(0, at) + `
    vec2 texel = 1.0 / shadowMapSize; float turn = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2831853, reach = clamp(shadowRadius * 0.06, texel.x * 2.0, 0.011), sum = 0.0, count = 0.0;
    // look for what casts the shadow, mostly close by, so that thin things are not missed
    for (int i = 0; i < ${look}; i++) { float near = sqrt((float(i) + 0.05) / ${look}.0); near *= near; float d = textureLod(shadowMap, shadowCoord.xy + softDisk(i, ${look}, turn) * reach * near, 0.0).r; if (d < shadowCoord.z - reach * 0.02) { sum += d; count += 1.0; } }
    if (count > 0.0) {
      float wide = clamp((shadowCoord.z - sum / count) * shadowRadius, texel.x * 1.1, reach); shadow = 0.0;
      for (int i = 0; i < ${blur}; i++) shadow += step(shadowCoord.z - wide * 0.02, textureLod(shadowMap, shadowCoord.xy + softDisk(i, ${blur}, turn) * wide, 0.0).r);
      shadow /= ${blur}.0; vec2 rim = abs(shadowCoord.xy - 0.5); shadow = mix(shadow, 1.0, smoothstep(0.42, 0.5, max(rim.x, rim.y))); // fades out where the shadow map ends
    }` + src.slice(end + 6);
  renderer.shadowMap.type = THREE.BasicShadowMap; // plain depths, which the code above filters itself
}
export const sunSize = (shadow, spread) => { const c = shadow.camera; shadow.radius = (c.far - c.near) * spread / (c.right - c.left); };

// ---- shared with the ground shaders ----
export const mirror = { uMirror: { value: null }, uMirrorOn: { value: 0 }, uView: { value: new THREE.Vector2(1, 1) } };
export const FLAT = 1, MIRRORED = 2; // layers: things left out of the mirror image, and things only seen in it

const quad = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
// Distance from the eye at a point on the screen: whichever is nearer, the picture's depth or the ground.
const DEPTH = `
  uniform sampler2D uDepth; uniform vec4 uLens; uniform vec4 uPlane; uniform vec2 uNearFar; // uLens: scale and shift of the projection; uPlane: the ground, seen from the camera
  vec3 rayAt(vec2 uv) { return vec3((uv * 2.0 - 1.0 + uLens.zw) / uLens.xy, -1.0); }
  float groundAt(vec3 ray) { float k = dot(uPlane.xyz, ray); return k < -1e-5 ? -uPlane.w / k : 1e6; }
  float eyeAt(vec2 uv) { float d = textureLod(uDepth, uv, 0.0).r; return min(uNearFar.x * uNearFar.y / (uNearFar.y - (uNearFar.y - uNearFar.x) * d), groundAt(rayAt(uv))); }
  vec3 pointAt(vec2 uv) { return rayAt(uv) * eyeAt(uv); }`;

export function makeFx(renderer, { samples = 4, taps = 12, mirrorScale = 0.5, airSteps = 14, airScale = 0.5, streak = 9 } = {}) {
  const depth = new THREE.DepthTexture(1, 1, THREE.UnsignedInt248Type); depth.format = THREE.DepthStencilFormat;
  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples, stencilBuffer: true, depthTexture: depth }), small = () => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, format: THREE.RGFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false });
  const wide = () => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false }), haze = wide(), clear = wide(), rough = small(), soft = small(), image = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
  const lens = { uDepth: { value: depth }, uLens: { value: new THREE.Vector4() }, uPlane: { value: new THREE.Vector4() }, uNearFar: { value: new THREE.Vector2() } }, texel = { value: new THREE.Vector2() }, hazeTexel = { value: new THREE.Vector2() }, world = { uWorld: { value: new THREE.Matrix4() } };
  const pass = (uniforms, fragmentShader) => new THREE.ShaderMaterial({ uniforms, vertexShader: quad, fragmentShader: `varying vec2 vUv;\n${fragmentShader}`, depthTest: false, depthWrite: false });
  const occlude = pass({ ...lens, uTexel: texel, uReach: { value: 1 } }, `${DEPTH} uniform vec2 uTexel; uniform float uReach;
    void main() {
      vec3 ray = rayAt(vUv); float eye = eyeAt(vUv), flat_ = groundAt(ray); vec3 p = ray * eye, n; vec2 size = uReach * uLens.xy * 0.5 / eye;
      if (size.y < uTexel.y * 1.5) { gl_FragColor = vec4(1.0, eye, 0.0, 1.0); return; } // too far away to see
      if (eye >= flat_ * 0.9999) n = uPlane.xyz;
      else { vec3 l = p - pointAt(vUv - vec2(uTexel.x, 0)), r = pointAt(vUv + vec2(uTexel.x, 0)) - p, b = p - pointAt(vUv - vec2(0, uTexel.y)), t = pointAt(vUv + vec2(0, uTexel.y)) - p; n = normalize(cross(abs(l.z) < abs(r.z) ? l : r, abs(b.z) < abs(t.z) ? b : t)); }
      size *= min(1.0, 0.22 / size.y); vec2 cell = mod(gl_FragCoord.xy, 4.0); float turn = (cell.x * 4.0 + cell.y) * 2.3999632 + mod(cell.x + cell.y * 2.0, 4.0), sum = 0.0;
      for (int i = 0; i < ${taps}; i++) {
        float r = (float(i) + 0.5 + 0.25 * fract(turn)) / ${taps}.0, a = float(i) * 2.3999632 + turn; vec2 at = vUv + vec2(cos(a), sin(a)) * r * size;
        if (at.x < 0.0 || at.x > 1.0 || at.y < 0.0 || at.y > 1.0) continue; vec3 v = pointAt(at) - p; float vv = dot(v, v);
        sum += max(0.0, 1.0 - vv / (uReach * uReach)) * max(0.0, dot(v, n) - 0.02 * uReach - eye * 0.0015) / sqrt(vv + 1e-5);
      }
      gl_FragColor = vec4(mix(clamp(1.0 - 4.4 * sum / ${taps}.0, 0.0, 1.0), 1.0, smoothstep(45.0, 90.0, eye)), eye, 0.0, 1.0);
    }`);
  // Volumetric light: walk along the line of sight and ask the shadow map how much of the haze the sun reaches.
  const beams = pass({ ...lens, ...world, uShadow: { value: null }, uToShadow: { value: new THREE.Matrix4() }, uSun: { value: new THREE.Vector3() }, uLamps: { value: [] }, uGlow: { value: 0 }, uOn: { value: 1 } }, `${DEPTH}
    uniform sampler2D uShadow; uniform mat4 uToShadow, uWorld; uniform vec3 uSun, uLamps[6]; uniform float uGlow, uOn;
    void main() {
      vec3 ray = rayAt(vUv); float eye = eyeAt(vUv), k = length(ray), far_ = min(eye * k, 64.0); vec3 from = uWorld[3].xyz, d = normalize(mat3(uWorld) * ray);
      vec2 cell = mod(gl_FragCoord.xy, 4.0); float shift = fract((cell.x * 4.0 + cell.y) * 0.61803399 + mod(cell.x + cell.y * 2.0, 4.0) * 0.25), lit = 0.0, all = 0.0;
      for (int i = 0; i < ${airSteps}; i++) { // short steps near the eye, longer ones further off
        float a = float(i) / ${airSteps}.0, b = float(i + 1) / ${airSteps}.0, t0 = far_ * a * a, t1 = far_ * b * b, t = mix(t0, t1, shift); vec3 p = from + d * t, q = (uToShadow * vec4(p, 1.0)).xyz; float seen = 1.0;
        if (uOn > 0.5 && all_in(q)) seen = step(q.z - 0.0012, textureLod(uShadow, q.xy, 0.0).r); float thick = exp(-max(p.y, 0.0) * 0.07) * (t1 - t0); lit += seen * thick; all += thick; }
      float c = dot(d, uSun), g = 0.62, phase = (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * c, 1.5), lamps = 0.0;
      if (uGlow > 0.0) for (int i = 0; i < 6; i++) { // light scattered from a point, added up along the whole line at once
        vec3 v = from - uLamps[i]; float along = dot(d, v), s = 1.0 / sqrt(max(dot(v, v) - along * along, 0.02)), t = clamp(-along, 0.0, far_); vec3 to = normalize(uLamps[i] - from - d * t + vec3(0, 0.001, 0));
        lamps += s * (atan((far_ + along) * s) - atan(along * s)) * smoothstep(-0.1, 0.9, to.y) * smoothstep(75.0, 45.0, length(v)); }
      gl_FragColor = vec4(lit * 0.0032 * (0.25 + 0.75 * phase), eye, lamps * uGlow * 0.05, 1.0);
    }`.replace('void main', 'bool all_in(vec3 q) { return q.x > 0.0 && q.x < 1.0 && q.y > 0.0 && q.y < 1.0 && q.z < 1.0; }\n    void main'));
  const blur = pass({ uAo: { value: rough.texture }, uTexel: texel }, `uniform sampler2D uAo; uniform vec2 uTexel;
    void main() { float eye = textureLod(uAo, vUv, 0.0).g, all = 0.0; vec2 sum = vec2(0.0); for (int y = -2; y < 2; y++) for (int x = -2; x < 2; x++) { vec4 s = textureLod(uAo, vUv + (vec2(x, y) + 0.5) * uTexel + uTexel * 0.01, 0.0); float w = max(0.001, 1.0 - abs(s.g - eye) / (0.04 * eye + 0.02)); sum += s.rb * w; all += w; } sum /= all; gl_FragColor = vec4(sum.x, eye, sum.y, 1.0); }`);
  const finish = pass({ ...lens, uImage: { value: target.texture }, uAo: { value: soft.texture }, uTexel: texel, uAoOn: { value: 1 }, uAoPower: { value: 1 }, uStudio: { value: 0 }, ...world, uHaze: { value: clear.texture }, uHazeTexel: hazeTexel, uHazeOn: { value: 0 }, uSunAir: { value: new THREE.Color() }, uBefore: { value: new THREE.Matrix4() }, uStreak: { value: 0 }, uRider: { value: new THREE.Vector4() }, uShadowTint: { value: new THREE.Vector3(1, 1, 1) }, uLightTint: { value: new THREE.Vector3(1, 1, 1) }, uFilm: { value: new THREE.Vector4(1, 1, 0, 0) }, uCurve: { value: 0 }, uBack: { value: new THREE.Vector4() } }, `${DEPTH} uniform sampler2D uImage, uAo, uHaze; uniform vec2 uTexel, uHazeTexel; uniform float uAoOn, uAoPower, uStudio, uHazeOn, uStreak; uniform mat4 uWorld, uBefore; uniform vec3 uSunAir, uShadowTint, uLightTint; uniform vec4 uRider, uFilm; uniform float uCurve; uniform vec4 uBack; // uBack: where the background starts and is fully background, in metres, how far it is out of focus, how much contrast it loses; uFilm: saturation, contrast, darker corners, on; uCurve: how much of a gentle S is laid over the finished picture
    vec3 placeAt(vec2 uv) { return (uWorld * vec4(pointAt(uv), 1.0)).xyz; }
    bool onRider(vec3 p) { vec3 v = p - uRider.xyz; return v.y > 0.05 && v.y < uRider.w * 1.9 && dot(v.xz, v.xz) < uRider.w * uRider.w * 1.7; }
    float backAt(float eye) { return eye > uNearFar.y * 0.9 ? 0.0 : smoothstep(uBack.x, uBack.y, eye); } // the sky is left alone
    vec3 seenAs(vec2 at) { vec3 v = textureLod(uImage, at, 0.0).rgb; return v / (1.0 + max(v.r, max(v.g, v.b))); } // weighed as the eye will see it, so that bright specks do not win
    vec3 smoothed() { // for the menu, where things stand still: along a hard edge, the two halves of it are mixed; anything else is left as sharp as it is
      vec2 px = 1.0 / vec2(textureSize(uImage, 0)); const vec3 W = vec3(0.299, 0.587, 0.114); vec3 m = seenAs(vUv); float a = dot(seenAs(vUv + px * vec2(-1, -1)), W), b = dot(seenAs(vUv + px * vec2(1, -1)), W), e = dot(seenAs(vUv + px * vec2(-1, 1)), W), f = dot(seenAs(vUv + px), W), g = dot(m, W), low = min(g, min(min(a, b), min(e, f))), top = max(g, max(max(a, b), max(e, f)));
      if (top - low > max(0.05, top * 0.22)) { vec2 d = vec2(e + f - a - b, a + e - b - f); d = clamp(d / (min(abs(d.x), abs(d.y)) + max((a + b + e + f) * 0.03, 0.008)), -4.0, 4.0) * px; vec3 n = 0.5 * (seenAs(vUv - d / 6.0) + seenAs(vUv + d / 6.0)), w = n * 0.5 + 0.25 * (seenAs(vUv - d * 0.5) + seenAs(vUv + d * 0.5)); float l = dot(w, W); m = l < low || l > top ? n : w; }
      return m / max(1.0 - max(m.r, max(m.g, m.b)), 1e-3); }
    void main() {
      vec3 c = uBack.z > 0.0 ? smoothed() : textureLod(uImage, vUv, 0.0).rgb; float back = uBack.y > 0.0 ? backAt(eyeAt(vUv)) : 0.0;
      if (uBack.z * back > 0.0) { // a little out of focus, without smearing anyone in front over the trees
        float n = 1.0; vec2 wide = vec2(uLens.x / uLens.y, 1.0) * uBack.z * back;
        for (int i = 0; i < 10; i++) { float a = float(i) * 2.3999632; vec2 at = vUv + vec2(cos(a), sin(a)) * sqrt((float(i) + 0.5) / 10.0) * wide; if (eyeAt(at) < uBack.x) continue; c += min(textureLod(uImage, at, 0.0).rgb, 4.0); n += 1.0; } c /= n; }
      if (uStreak > 0.0) { // motion blur: smear along the path this spot took across the screen. The rider moves with the camera and stays sharp.
        vec3 here = placeAt(vUv); if (!onRider(here)) { vec4 was = uBefore * vec4(here, 1.0); vec2 path = (vUv - (was.xy / was.w * 0.5 + 0.5)) * uStreak; float l = length(path); path *= min(1.0, 0.045 / max(l, 1e-5));
          if (was.w > 0.0 && l > 0.0012) { float turn = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))), n = 1.0; for (int i = 0; i < ${streak}; i++) { vec2 at = vUv + path * ((float(i) + turn) / ${streak}.0 - 0.5); if (at.x < 0.0 || at.x > 1.0 || at.y < 0.0 || at.y > 1.0 || onRider(placeAt(at))) continue; c += min(textureLod(uImage, at, 0.0).rgb, 12.0); n += 1.0; } c /= n; } } }
      if (uAoOn > 0.5) { // pick from the four nearest half-size samples those at the same distance
        float eye = eyeAt(vUv), sum = 0.0, all = 0.0; vec2 f = vUv / uTexel - 0.5, i = floor(f); f -= i;
        for (int k = 0; k < 4; k++) { vec2 o = vec2(k & 1, k >> 1), s = textureLod(uAo, (i + o + 0.5) * uTexel, 0.0).rg; float w = (o.x > 0.5 ? f.x : 1.0 - f.x) * (o.y > 0.5 ? f.y : 1.0 - f.y) * max(0.002, 1.0 - abs(s.g - eye) / (0.05 * eye + 0.02)) + 1e-5; sum += s.r * w; all += w; }
        float ao = mix(1.0, sum / all, uAoPower); c *= mix(vec3(ao), vec3(1.0), 0.12 * (1.0 - ao)); }
      if (uHazeOn > 0.5) { float eye = eyeAt(vUv), all = 0.0; vec2 sum = vec2(0.0), f = vUv / uHazeTexel - 0.5, i = floor(f); f -= i;
        for (int k = 0; k < 4; k++) { vec2 o = vec2(k & 1, k >> 1); vec4 s = textureLod(uHaze, (i + o + 0.5) * uHazeTexel, 0.0); float w = (o.x > 0.5 ? f.x : 1.0 - f.x) * (o.y > 0.5 ? f.y : 1.0 - f.y) * max(0.002, 1.0 - abs(s.g - eye) / (0.08 * eye + 0.05)) + 1e-5; sum += s.rb * w; all += w; }
        c += uSunAir * sum.x / all + vec3(1.0, 0.72, 0.42) * sum.y / all; }
      if (uFilm.w > 0.5) { // colour grade: tint darks and lights apart, then saturation, contrast and slightly darker corners
        float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c *= mix(uShadowTint, uLightTint, smoothstep(0.02, 0.55, l)); l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = max(mix(vec3(l), c, uFilm.x - uBack.w * back), 0.0); c *= pow(max(l, 1e-4) / 0.18, uFilm.y - 1.0 - uBack.w * back); vec2 q = vUv - 0.5; c *= 1.0 - uFilm.z * smoothstep(0.1, 0.55, dot(q, q)); }
      float low = min(c.r, min(c.g, c.b)); c -= uStudio * (low < 0.08 ? low - 6.25 * low * low : 0.04);
      gl_FragColor = vec4(c, 1.0);
      #include <tonemapping_fragment> // ACES Filmic, set in main.js; exposure comes with the grade
      #include <colorspace_fragment>
      vec3 seen = clamp(gl_FragColor.rgb, 0.0, 1.0); gl_FragColor.rgb = mix(seen, seen * seen * (3.0 - 2.0 * seen), uCurve);
      gl_FragColor.rgb += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0; // hides bands in smooth skies
    }`);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), stage = new THREE.Scene(), flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), below = new THREE.PerspectiveCamera(), size = new THREE.Vector2(), flip = new THREE.Matrix4().makeScale(1, -1, 1), swap = new THREE.Matrix4().makeScale(-1, 1, 1);
  screen.frustumCulled = false; stage.add(screen); stage.matrixWorldAutoUpdate = false; below.matrixAutoUpdate = below.matrixWorldAutoUpdate = false; below.layers.set(0); below.layers.enable(MIRRORED); mirror.uMirror.value = image.texture;
  const draw = (m, to) => { screen.material = m; renderer.setRenderTarget(to); renderer.render(stage, flat); };
  const now = new THREE.Matrix4(), old = new THREE.Vector3(), here = new THREE.Vector3(); let fresh = true;
  const fx = {
    ao: true, mirror: true, haze: true, streak: true, target,
    // reach: how far occlusion looks, in metres. studio: the lobby's slightly richer blacks.
    render(scene, camera, { reach = 1.3, power = 1, studio = false, reflect = false, air = null, back = null, rider = null, dt = 0 } = {}) { // back: [from, to, blur, softer], see uBack; air: see world.js; rider: { x, y, z, size }, kept sharp while the rest is blurred; dt: seconds since the last picture, 0 when nothing moves
      renderer.getDrawingBufferSize(size); const w = size.x, h = size.y, hw = Math.ceil(w / 2), hh = Math.ceil(h / 2); if (target.width !== w || target.height !== h) { target.setSize(w, h); rough.setSize(hw, hh); soft.setSize(hw, hh); { const a = Math.ceil(w * airScale), b = Math.ceil(h * airScale); haze.setSize(a, b); clear.setSize(a, b); hazeTexel.value.set(1 / a, 1 / b); } image.setSize(Math.ceil(w * mirrorScale), Math.ceil(h * mirrorScale)); texel.value.set(1 / hw, 1 / hh); mirror.uView.value.set(w, h); }
      camera.updateMatrixWorld(); mirror.uMirrorOn.value = reflect && fx.mirror ? 1 : 0;
      if (mirror.uMirrorOn.value) { // the same view from under the ground; also turned left to right, so faces keep their outsides
        below.matrixWorld.multiplyMatrices(flip, camera.matrixWorld); below.matrixWorldInverse.copy(below.matrixWorld).invert(); below.projectionMatrix.multiplyMatrices(swap, camera.projectionMatrix); below.projectionMatrixInverse.copy(below.projectionMatrix).invert(); below.near = camera.near; below.far = camera.far;
        const auto = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(image); renderer.render(scene, below); renderer.shadowMap.autoUpdate = auto;
      }
      renderer.setRenderTarget(target); renderer.render(scene, camera);
      const e = camera.projectionMatrix.elements, v = camera.matrixWorldInverse.elements; lens.uLens.value.set(e[0], e[5], e[8], e[9]); lens.uPlane.value.set(v[4], v[5], v[6], camera.matrixWorld.elements[13]); lens.uNearFar.value.set(camera.near, camera.far);
      const u = finish.uniforms; u.uAoOn.value = fx.ao ? 1 : 0; u.uAoPower.value = power; u.uStudio.value = studio ? 1 : 0; occlude.uniforms.uReach.value = reach;
      world.uWorld.value.copy(camera.matrixWorld); const shadow = air?.sun.shadow, map = shadow?.map?.depthTexture; u.uHazeOn.value = air && fx.haze ? 1 : 0;
      if (air && fx.haze) { const b = beams.uniforms; b.uShadow.value = map ?? depth; b.uOn.value = map ? 1 : 0; b.uToShadow.value.copy(shadow.matrix); b.uSun.value.copy(air.dir); b.uLamps.value = air.lamps; b.uGlow.value = air.glow; u.uSunAir.value.copy(air.color); }
      now.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); here.setFromMatrixPosition(camera.matrixWorld); const moved = here.distanceTo(old); u.uStreak.value = fx.streak && rider && dt > 0 && !fresh && moved < 8 ? Math.min(1.4, 0.013 / dt) : 0; if (rider) u.uRider.value.set(rider.x, rider.y, rider.z, rider.size);
      u.uFilm.value.w = air ? 1 : 0; if (back) u.uBack.value.set(...back); else u.uBack.value.set(0, 0, 0, 0); if (air) { const G = air.grade; u.uShadowTint.value.set(...G.shadow); u.uLightTint.value.set(...G.light); u.uFilm.value.set(G.sat, G.contrast, G.rim, 1); u.uCurve.value = G.curve; renderer.toneMappingExposure = G.exposure; }
      const smooth = (from, by, to) => { blur.uniforms.uAo.value = from.texture; blur.uniforms.uTexel.value = by.value; draw(blur, to); };
      if (fx.ao) { draw(occlude, rough); smooth(rough, texel, soft); } if (air && fx.haze) { draw(beams, haze); smooth(haze, hazeTexel, clear); } draw(finish, null);
      if (rider) { u.uBefore.value.copy(now); old.copy(here); fresh = false; } else fresh = true;
    },
  };
  return fx;
}
