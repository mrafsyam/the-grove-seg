// Draws the stun blaster: the gun in your hand (see stormgun.js) and the lightning that crawls over it from the moment it is out, the bolts,
// the flash at the muzzle, and the sparks that crackle round somebody who is stunned. All the light is one batch of quads that turn to the camera.
// Every charge has a colour of its own, drawn at random: the lightning, the beam and the glowing parts show it, the shot has it, and then a new one is drawn.
import * as THREE from 'three';
import { townMaterial } from './build.js';
import { LONG } from './blaster.js';
import { aimGun } from './gunhold.js';
import { ARCS, MUZZLE, gunShapes, leap, newTone } from './stormgun.js';

const MOST = 640, SIZE = { adult: 0.34, kid: 0.21 }, NEAR = 32, SPARK = newTone(null, () => 0.53); // quads; the gun's length in metres; how far off it is still drawn; sparks whose shot nobody saw
// Worn, brushed steel: fine lines along the plates and darker patches, from where a point is on the gun
function wear(m) {
  const town = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { town(s, r);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOn = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vOn; float dust(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); } float dusty(vec2 p) { vec2 i = floor(p), f = fract(p); f *= f * (3.0 - 2.0 * f); return mix(mix(dust(i), dust(i + vec2(1.0, 0.0)), f.x), mix(dust(i + vec2(0.0, 1.0)), dust(i + 1.0), f.x), f.y); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 on = vec2(vOn.z, vOn.y + vOn.x * 0.7); float worn = dusty(on * vec2(9.0, 15.0)) * 0.6 + dusty(on * vec2(31.0, 47.0)) * 0.4, line = dusty(on * vec2(14.0, 420.0)); diffuseColor.rgb *= 0.74 + 0.36 * worn + 0.14 * line;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + (0.5 - worn) * 0.35, 0.2, 1.0);'); }; m.customProgramCacheKey = () => 'stormgun'; return m;
}
const shining = () => { const m = new THREE.MeshBasicMaterial({ vertexColors: true }); m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.5 + vec3(0.95), vColor.r * vColor.r);'); }; m.customProgramCacheKey = () => 'stormglow'; return m; }; // the vertex colour: how white-hot it is

export function makeLaser(scene) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const A = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 3), 3), B = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 3), 3), K = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 3), 3); g.setAttribute('aA', A); g.setAttribute('aB', B); g.setAttribute('aKind', K); const C = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 3), 3); g.setAttribute('aTone', C); // aKind: half the width, 0 a bolt, 1 a flash or 2 a piece of lightning, strength
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: `attribute vec3 aA, aB, aKind, aTone; varying vec2 p; varying vec3 k, tone; varying float len;
      void main() { tone = aTone; vec3 a = (viewMatrix * vec4(aA, 1.0)).xyz, b = (viewMatrix * vec4(aB, 1.0)).xyz, q; float w = aKind.x; len = distance(a, b);
        if (aKind.y > 0.5 && aKind.y < 1.5) { p = vec2(position.x, position.y * 2.0 - 1.0); q = a + vec3(p * w, 0.0); }
        else { vec3 d = (b - a) / max(len, 1e-4), side = cross(d, (a + b) * 0.5); side = length(side) > 1e-3 ? normalize(side) : vec3(1.0, 0.0, 0.0); float out2 = aKind.y > 1.5 ? w * 0.18 : w, y = mix(-out2, len + out2, position.y); p = vec2(position.x * w, y); q = a + d * y + side * p.x; }
        k = aKind; gl_Position = projectionMatrix * vec4(q, 1.0); }`,
    fragmentShader: `varying vec2 p; varying vec3 k, tone; varying float len;
      void main() { float core, glow;
        if (k.y > 1.5) { float r = abs(p.x) / k.x; core = smoothstep(0.2, 0.07, r); glow = 0.8 * pow(max(0.0, 1.0 - r), 2.2); }
        else if (k.y > 0.5) { float r = length(p); core = smoothstep(0.34, 0.2, r); glow = 0.85 * pow(max(0.0, 1.0 - r), 3.0) + 0.8 * exp(-abs(p.y) * 38.0) * pow(1.0 - abs(p.x), 2.0); }
        else { float t = clamp(p.y / max(len, 1e-4), 0.0, 1.0), fat = mix(0.12, 1.0, smoothstep(0.0, 0.65, t)), r = length(vec2(p.x, max(max(-p.y, p.y - len), 0.0))) / k.x; core = smoothstep(0.42 * fat, 0.26 * fat, r); glow = pow(max(0.0, 1.0 - r), 2.0) * (0.25 + 0.75 * fat); } // a blunt white-hot head and a thin tail
        core *= k.z; glow *= k.z; gl_FragColor = vec4(tone * glow * 1.5 * (1.0 - core * 0.8) + mix(vec3(1.0), tone, 0.1) * core * 1.7, clamp(core + glow * 0.8, 0.0, 1.0)); }` });
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = 6; mesh.visible = false; scene.add(mesh); let n = 0, gun = null, wanted = null, much = 0, kick = 0, beat = 0; const flashes = [], arcs = new Map(), at = new THREE.Vector3(), tip = new THREE.Vector3(), way = new THREE.Vector3(), line = { k: 0, a: [0, 0, 0], b: [0, 0, 0], dot: 0.05 }, M = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0), ZERO = new THREE.Vector3();
  let tone = newTone(), sky = []; const mates = new Set(), calm = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 5 : 1;
  const quad = (a, b, w, kind, k, { rgb } = tone) => { if (n >= MOST) return; C.setXYZ(n, rgb[0], rgb[1], rgb[2]); A.setXYZ(n, a[0], a[1], a[2]); B.setXYZ(n, b[0], b[1], b[2]); K.setXYZ(n++, w, kind, k); };
  const load = () => wanted ??= (async () => { const { body, glow } = gunShapes(); gun = make(body, wear(townMaterial(THREE.MeshStandardMaterial, { roughness: 0.46, metalness: 0.5 })), glow); setSky(...sky); })().catch(e => { console.warn(e); wanted = null; });
  const make = (body, material, glow) => { const m = new THREE.Mesh(body, material); m.castShadow = true; m.visible = false; m.shine = new THREE.Mesh(glow, shining()); m.add(m.shine); m.arcs = []; scene.add(m); return m; };
  const setSky = (map, power = 1) => { sky = [map, power]; if (!gun || !map) return; const m = gun.material; if (!m.envMap !== !map) m.needsUpdate = true; m.envMap = map; m.envMapIntensity = power; };
  // The lightning on one gun: each flash lives for a moment, then another one jumps somewhere else
  const from = new THREE.Vector3(), to = new THREE.Vector3(), crackle = (o, tone, k, dt, eye) => {
    const far = eye.distanceTo(o.position); o.shine.material.color.setRGB(...tone.rgb).multiplyScalar(0.5 + 0.35 * k + Math.random() * 0.2 / calm); if (far > NEAR || k < 0.05) return; o.updateMatrixWorld(); const size = o.scale.x, w = Math.max(size * 0.04, far * 0.0048);
    for (let i = 0; i < ARCS; i++) { let a = o.arcs[i]; if (!a || (a.left -= dt) <= 0) a = o.arcs[i] = { left: (0.05 + Math.random() * 0.11) * calm, parts: leap(i), k: 0.65 + Math.random() * 0.35 }; for (const q of a.parts) { from.set(q[0], q[1], q[2]).applyMatrix4(o.matrixWorld); to.set(q[3], q[4], q[5]).applyMatrix4(o.matrixWorld); quad([from.x, from.y, from.z], [to.x, to.y, to.z], w * (0.5 + 0.5 * q[6]), 2, k * a.k * q[6], tone); } }
    from.copy(MUZZLE).applyMatrix4(o.matrixWorld); const p = [from.x, from.y, from.z]; quad(p, p, size * (0.15 + 0.07 * Math.random() / calm), 1, k * 0.4, tone);
  };
  return {
    load, get ready() { return !!gun; }, get out() { return much; },
    setSky, get tone() { return tone; }, flash(p, size = 0.55, len = 0.13, c = tone) { flashes.push({ p: [p.x, p.y, p.z], size, len, t: 0, tone: c }); },
    kick() { kick = 1; tone = newTone(tone); }, // the shot took the colour with it: the next charge has another
    spend(m) { const gun = m?.gun; if (!gun) return newTone(); const had = gun.tone; gun.tone = newTone(had); return had; }, // the same for another player's shot
    // The arm, after the body has been posed. hold: 0..1, is it out? Returns where the muzzle is.
    hold(on, body, s, kid, pitch, dt, camera, eyes) { pitch = Math.max(-1.25, Math.min(1.45, pitch));
      much += ((on && gun ? 1 : 0) - much) * Math.min(1, dt * (on ? 16 : 7)); kick = Math.max(0, kick - dt * 6); if (gun) gun.visible = much > 0.35; const size = kid ? SIZE.kid : SIZE.adult; way.set(Math.sin(s.h) * Math.cos(pitch), Math.sin(pitch), -Math.cos(s.h) * Math.cos(pitch));
      if (eyes) { camera.getWorldDirection(way); at.copy(camera.position).addScaledVector(way, 0.5 * (kid ? 0.7 : 1) - kick * 0.05); tip.crossVectors(way, UP).normalize(); at.addScaledVector(tip, 0.17); at.y -= 0.2; }
      else if (much > 0.01) {
        aimGun(body, way, size, kick, much, at);
      }
      if (gun) { M.lookAt(ZERO, way, UP); gun.quaternion.setFromRotationMatrix(M); gun.position.copy(at); gun.scale.setScalar(size); tip.copy(MUZZLE).multiplyScalar(size).applyQuaternion(gun.quaternion).add(gun.position); }
    },
    // The same for another player m, as they are shown to you: a gun of their own, in their own hands
    other(m, s, dt) { if (s.gun) load(); m.raised = (m.raised ?? 0) + ((s.gun && gun ? 1 : 0) - (m.raised ?? 0)) * Math.min(1, dt * (s.gun ? 16 : 7)); if (!gun || m.raised < 0.01 || !m.bones?.armR) { if (m.gun) m.gun.visible = false; return; } const kid = s.kind === 'walk', pitch = Math.max(-1.25, Math.min(1.45, s.pitch ?? 0)); if (!m.gun) { m.gun = make(gun.geometry, gun.material, gun.shine.geometry); m.gun.tone = newTone(); mates.add(m); }
      const size = kid ? SIZE.kid : SIZE.adult; way.set(Math.sin(s.h) * Math.cos(pitch), Math.sin(pitch), -Math.cos(s.h) * Math.cos(pitch)); aimGun(m, way, size, 0, m.raised, at); M.lookAt(ZERO, way, UP); m.gun.quaternion.setFromRotationMatrix(M); m.gun.position.copy(at); m.gun.scale.setScalar(size); m.gun.visible = m.raised > 0.35; },
    muzzle: (s, h, kid) => gun?.visible ? { x: tip.x, y: tip.y, z: tip.z } : { x: s.x + Math.sin(h) * 0.7, y: s.y + (kid ? 0.72 : 1.42), z: s.z - Math.cos(h) * 0.7 },
    sight(end, k, eye) { line.k = gun?.visible ? k : 0; if (!line.k) return; line.a = [tip.x, tip.y, tip.z]; line.b = [end.x, end.y, end.z]; line.dot = 0.02 + Math.hypot(end.x - eye.x, end.y - eye.y, end.z - eye.z) * 0.006; }, // the thin beam that shows where the next shot goes
    draw(blaster, dt, camera, sight = 60) { // everything that shines
      n = 0; if (gun?.visible) crackle(gun, tone, Math.min(1, much * (0.8 + 0.2 * line.k) + kick * 0.3), dt, camera.position); for (const m of mates) if (m.gun.visible) crackle(m.gun, m.gun.tone, m.raised, dt, camera.position);
      if (line.k > 0.02) { quad(line.a, line.b, 0.016, 0, line.k * 0.42); quad(line.b, line.b, line.dot * 2.2, 1, line.k * 0.8); }
      for (const b of blaster.bolts) { const l = Math.min(LONG, b.gone), [x, y, z] = b.dir; const c = b.tone ?? tone; quad([b.x - x * l, b.y - y * l, b.z - z * l], [b.x, b.y, b.z], 0.17, 0, 1, c); quad([b.x, b.y, b.z], [b.x, b.y, b.z], 0.24, 1, 0.6, c);
        let was = [b.x, b.y, b.z]; for (let i = 1; i < 7 && l > 0.3; i++) { const t = l * i / 6, r = () => (Math.random() - 0.5) * 0.24, next = [b.x - x * t + r(), b.y - y * t + r(), b.z - z * t + r()]; quad(was, next, 0.035, 2, 1 - i * 0.11, c); was = next; } } // lightning wound round it
      for (const f of flashes) { f.t += dt; const k = 1 - f.t / f.len; if (k > 0) quad(f.p, f.p, f.size * (1.25 - k * 0.25), 1, k ** 0.7, f.tone); } while (flashes[0]?.t >= flashes[0]?.len) flashes.shift();
      if ((beat -= dt) <= 0) { beat = 0.07; arcs.clear(); }
      for (const [p, t] of blaster.asleep) { if (Math.hypot(p.x - camera.position.x, p.z - camera.position.z) > sight || t.shown && !t.shown()) continue; let list = arcs.get(p); if (!list) { list = Array.from({ length: 8 }, () => { const a = Math.random() * 6.28, y = (0.12 + Math.random() * 0.88) * t.tall, r = (0.15 + 0.1 * Math.random()) * Math.min(1.5, t.tall), c = a + 0.5 + Math.random() * 0.7; return [Math.cos(a) * r, y, Math.sin(a) * r, Math.cos(c) * r, y + (Math.random() - 0.5) * 0.3 * t.tall, Math.sin(c) * r]; }); arcs.set(p, list); }
        const fade = Math.min(1, p.stun / 2 + 0.25); for (const q of list) quad([p.x + q[0], p.y + q[1], p.z + q[2]], [p.x + q[3], p.y + q[4], p.z + q[5]], t.pet || t.bird ? 0.022 : 0.06, 0, fade, p.spark ?? SPARK); }
      g.instanceCount = n; mesh.visible = n > 0; A.needsUpdate = C.needsUpdate = B.needsUpdate = K.needsUpdate = true;
    },
  };
}
