// Small things in the air: what the wheels throw up, and dust, drifting leaves and fireflies around the rider.
// The graphics card moves them all; the processor only says where a new one starts.
import * as THREE from 'three';
import { inPolygon, right, forward } from './geo.js';
import { FLAT } from './fx.js';

// The puddle pattern of the road shader (noise.js), worked out here too, so that riding through one splashes.
const fract = v => v - Math.floor(v), ease = t => t * t * (3 - 2 * t), mix = (a, b, t) => a + (b - a) * t, smooth = (a, b, v) => ease(Math.min(1, Math.max(0, (v - a) / (b - a))));
const hash = (x, y) => { let a = fract(x * 0.1031), b = fract(y * 0.1031), c = a; const d = a * (b + 33.33) + b * (c + 33.33) + c * (a + 33.33); a += d; b += d; c += d; return fract((a + b) * c); };
const value = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = ease(x - i), g = ease(y - j); return mix(mix(hash(i, j), hash(i + 1, j), f), mix(hash(i, j + 1), hash(i + 1, j + 1), f), g); };
const fbm = (x, y) => { let v = 0, a = 0.5714; for (let i = 0; i < 3; i++) { v += a * value(x, y); [x, y] = [1.6 * x - 1.2 * y + 17.3, 1.2 * x + 1.6 * y + 17.3]; a /= 2; } return v; };
export const wetAt = (x, z) => smooth(0.672, 0.69, fbm(x * 0.21 + 60, z * 0.21 + 60) * 0.8 + value(x * 1.7, z * 1.7) * 0.2);

// What each kind looks like: colour, size at the start and end, how it falls, how long it lasts, how solid it is
export const KINDS = {
  dust: { color: '#b09a7c', size: [0.18, 1.1], fall: -0.25, life: 1.4, solid: 0.34, up: 0.7, wide: 0.8 },
  grass: { color: '#a3c95c', size: [0.032, 0.03], fall: 7, life: 0.8, solid: 0.95, up: 3, wide: 1.3 },
  spray: { color: '#cfdde2', size: [0.019, 0.015], fall: 8.5, life: 0.65, solid: 0.6, up: 2.9, wide: 2.3 },
  mist: { color: '#dbe6ea', size: [0.19, 0.9], fall: 0.6, life: 0.6, solid: 0.24, up: 0.9, wide: 0.9 },
  smoke: { color: '#c9c9c9', size: [0.12, 0.8], fall: -0.35, life: 0.9, solid: 0.2, up: 0.4, wide: 0.5 },
};
// What the back wheel throws up here, as [kind, how many a second]
export function thrownUp(s, { road, wet, dirt }) {
  const v = Math.abs(s.v); if (v < 2) return []; const k = Math.min(1, v / 14);
  if (dirt) return [['dust', 75 * k]]; if (!road) return [['grass', 90 * k], ['dust', 5 * k]];
  if (wet > 0.4) return [['spray', 420 * k], ['mist', 60 * k]]; return s.braking && v > 7 ? [['smoke', 26]] : [];
}
const HEAD = 'uniform float uTime, uScale; uniform vec3 uLit; varying vec4 vTint; varying vec2 vKind;';
const material = (vertex, fragment, uniforms) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms, vertexShader: vertex, fragmentShader: fragment });
export function makeParticles(scene, W, density = 1) {
  const MAX = Math.round(700 * density), place = new Float32Array(MAX * 4).fill(-1e4), speed = new Float32Array(MAX * 4), look = new Float32Array(MAX * 4), shape = new Float32Array(MAX * 2), g = new THREE.BufferGeometry(), shared = { uTime: { value: 0 }, uScale: { value: 600 }, uLit: { value: new THREE.Color() } };
  const attr = (n, a, k) => { const q = new THREE.BufferAttribute(a, k); q.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, q); return q; }; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAX * 3), 3)); const attrs = [attr('place', place, 4), attr('speed', speed, 4), attr('look', look, 4), attr('shape', shape, 2)];
  const thrown = new THREE.Points(g, material(`${HEAD} attribute vec4 place, speed, look; attribute vec2 shape; // place.w: born, speed.w: fall, look.w: solid, shape: life and growth
    void main() { float age = uTime - place.w, t = age / shape.x; if (t < 0.0 || t > 1.0) { gl_Position = vec4(0, 0, 2, 1); gl_PointSize = 0.0; return; }
      vec3 p = place.xyz + speed.xyz * age * (1.0 - 0.3 * t) - vec3(0, 0.5 * speed.w * age * age, 0); vec4 e = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * e;
      float size = fract(look.w) * 0.2 * (1.0 + shape.y * t); gl_PointSize = clamp(size * uScale / -e.z, 1.0, 160.0); vTint = vec4(look.rgb * uLit, floor(look.w) / 100.0 * (1.0 - t) * min(1.0, t * 12.0) * smoothstep(0.4, 1.2, -e.z)); vKind = vec2(shape.y, 0); }`,
  `varying vec4 vTint; varying vec2 vKind; void main() { float r = length(gl_PointCoord - 0.5) * 2.0; float a = vKind.x > 1.0 ? pow(max(0.0, 1.0 - r), 1.6) : 1.0 - smoothstep(0.7, 1.0, r); if (a * vTint.a < 0.004) discard; gl_FragColor = vec4(vTint.rgb, a * vTint.a); }`, shared));
  // The air: each has a fixed random place in a box that wraps round the camera
  const N = Math.round(340 * density), seed = new Float32Array(N * 4); for (let i = 0; i < N * 4; i++) seed[i] = fract(Math.sin(i * 12.9898 + 4.1) * 43758.5453); const air = new THREE.BufferGeometry(); air.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); air.setAttribute('seed', new THREE.BufferAttribute(seed, 4));
  const fly = { value: 0 }, sun = { value: new THREE.Vector3(0, 1, 0) }, floor_ = { value: 0 };
  const floating = new THREE.Points(air, material(`${HEAD} attribute vec4 seed; uniform float uFly, uFloor; uniform vec3 uSun;
    void main() { bool leaf = seed.w < 0.09, bug = !leaf && seed.w < 0.09 + 0.3 * uFly; vec3 box = vec3(30.0, leaf ? 7.0 : bug ? 2.2 : 5.0, 30.0), drift = leaf ? vec3(0.7, -0.75, 0.45) : bug ? vec3(0.12, 0, 0.09) : vec3(0.22, 0.03, 0.14);
      vec3 p = seed.xyz * box + drift * uTime; p += (leaf ? 0.5 : bug ? 0.45 : 0.16) * sin(uTime * vec3(0.9, 1.3, 1.1) * (leaf ? 1.6 : 0.7) + seed.zxy * 40.0); vec3 mid = vec3(cameraPosition.x, uFloor + box.y * 0.5 + 0.15, cameraPosition.z); p.xz = mid.xz + mod(p.xz - mid.xz, box.xz) - box.xz * 0.5; p.y = uFloor + 0.15 + mod(p.y, box.y);
      vec4 e = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * e; float d = -e.z, size = leaf ? 0.075 : bug ? 0.075 : 0.017; gl_PointSize = clamp(size * uScale / d, 1.0, 60.0);
      float toward = pow(max(0.0, dot(normalize(p - cameraPosition), uSun)), 6.0), show = smoothstep(0.6, 1.8, d) * smoothstep(15.0, 10.0, d) * min(1.0, size * uScale / d), beat = pow(max(0.0, sin(uTime * (1.1 + seed.x) + seed.y * 40.0)), 5.0);
      vTint = leaf ? vec4(mix(vec3(0.30, 0.28, 0.05), vec3(0.34, 0.16, 0.04), seed.z) * uLit, 0.95 * show) : bug ? vec4(vec3(1.3, 1.9, 0.35) * 1.6, beat * show) : vec4(vec3(1.0, 0.94, 0.8) * uLit * (0.7 + 3.0 * toward), (0.16 + 0.5 * toward) * show); vKind = vec2(leaf ? 1.0 : bug ? 2.0 : 0.0, uTime * (2.0 + 3.0 * seed.x) + seed.y * 6.28); }`,
  `varying vec4 vTint; varying vec2 vKind; void main() { vec2 q = gl_PointCoord * 2.0 - 1.0; float a;
      if (vKind.x > 0.5 && vKind.x < 1.5) { float c = cos(vKind.y), s = sin(vKind.y); q = mat2(c, s, -s, c) * q; a = 1.0 - smoothstep(0.8, 1.0, length(q * vec2(1.05, 2.3 + 1.5 * sin(vKind.y * 1.7)))); } else { float r = length(q); a = vKind.x > 1.5 ? pow(max(0.0, 1.0 - r), 2.5) + (1.0 - smoothstep(0.12, 0.22, r)) : 1.0 - smoothstep(0.3, 1.0, r); }
      if (a * vTint.a < 0.004) discard; gl_FragColor = vec4(vTint.rgb, min(1.0, a) * vTint.a); }`, { ...shared, uFly: fly, uSun: sun, uFloor: floor_ }));
  for (const p of [thrown, floating]) { p.frustumCulled = false; p.layers.set(FLAT); p.renderOrder = 5; scene.add(p); }
  let next = 0, now = 0; const due = {}, col = new THREE.Color(), rnd = Math.random, touched = () => { for (const a of attrs) a.needsUpdate = true; };
  const emit = (kind, x, y, z, vx, vz) => { const K = KINDS[kind], i = next++ % MAX; col.set(K.color).multiplyScalar(0.8 + rnd() * 0.4); place.set([x, y, z, now], i * 4); speed.set([vx + (rnd() - 0.5) * K.wide, K.up * (0.4 + rnd() * 0.8), vz + (rnd() - 0.5) * K.wide, K.fall], i * 4);
    look.set([col.r, col.g, col.b, Math.round(K.solid * 100) + Math.min(0.99, K.size[0] / 0.2 * (0.7 + rnd() * 0.5))], i * 4); shape.set([K.life * (0.7 + rnd() * 0.6), K.size[1] / K.size[0] - 1 + (kind === 'spray' || kind === 'grass' ? 0 : 0.01)], i * 2); };
  return { thrown, floating, thrownCount: () => next,
    setTime(T, dir) { shared.uLit.value.set(T.sunC).multiplyScalar(T.light * 0.22 + T.shade * 0.3); fly.value = T.night > 0.5 ? 1 : 0; sun.value.copy(dir); },
    thin() { floating.visible = false; },
    update(s, dt, t, height, near, moving) { // near: the closest road; height: of the drawing area in pixels
      now = t % 3600; shared.uTime.value = now; shared.uScale.value = height; floor_.value = s.y; if (!moving) return;
      const road = near && near.edge < 0 && s.y === 0, [fx, fz] = forward(s.h), [rx, rz] = right(s.h), bx = s.x - fx * 0.75, bz = s.z - fz * 0.75, dirt = road ? near.road.k === 'track' : W.areas.bare.some(p => inPolygon(s.x, s.z, p)), before = next;
      for (const [kind, rate] of thrownUp(s, { road, dirt, wet: road && near.road.k !== 'track' ? wetAt(bx, bz) : 0 })) { due[kind] = Math.min(12, (due[kind] ?? 0) + rate * density * dt); while (due[kind] >= 1) { due[kind]--; const o = (rnd() - 0.5) * 0.16, side = Math.sign(o) * (kind === 'spray' ? 1.1 : 0.2); emit(kind, bx + rx * o, s.y + 0.06, bz + rz * o, fx * s.v * 0.25 + rx * side, fz * s.v * 0.25 + rz * side); } }
      if (next !== before) touched();
    } };
}
