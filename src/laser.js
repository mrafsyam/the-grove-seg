// Draws the stun blaster: the thing in your hand (a CC0 model, see tools/pack-blaster.py), the bolts, the flash at the muzzle,
// and the sparks that crackle round somebody who is stunned. All the light is one batch of quads that turn to the camera.
import * as THREE from 'three';
import { townMaterial } from './build.js';
import { LONG } from './blaster.js';
import { pictures } from './person.js';
import { shapeOf } from './pieces.js';

const MOST = 160, SIZE = { adult: 0.34, kid: 0.21 }, MUZZLE = new THREE.Vector3(0, 0.355, -0.83);
export function makeLaser(scene) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const A = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 3), 3), B = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 3), 3), K = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 3), 3); g.setAttribute('aA', A); g.setAttribute('aB', B); g.setAttribute('aKind', K); // aKind: half the width, 0 a bolt or 1 a flash, strength
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: `attribute vec3 aA, aB, aKind; varying vec2 p; varying vec3 k; varying float len;
      void main() { vec3 a = (viewMatrix * vec4(aA, 1.0)).xyz, b = (viewMatrix * vec4(aB, 1.0)).xyz, q; float w = aKind.x; len = distance(a, b);
        if (aKind.y > 0.5) { p = vec2(position.x, position.y * 2.0 - 1.0); q = a + vec3(p * w, 0.0); }
        else { vec3 d = (b - a) / max(len, 1e-4), side = cross(d, (a + b) * 0.5); side = length(side) > 1e-3 ? normalize(side) : vec3(1.0, 0.0, 0.0); float y = mix(-w, len + w, position.y); p = vec2(position.x * w, y); q = a + d * y + side * p.x; }
        k = aKind; gl_Position = projectionMatrix * vec4(q, 1.0); }`,
    fragmentShader: `varying vec2 p; varying vec3 k; varying float len;
      void main() { float core, glow; vec3 tone = vec3(1.0, 0.05, 0.09);
        if (k.y > 0.5) { float r = length(p); core = smoothstep(0.34, 0.2, r); glow = 0.85 * pow(max(0.0, 1.0 - r), 3.0) + 0.8 * exp(-abs(p.y) * 38.0) * pow(1.0 - abs(p.x), 2.0); tone = vec3(1.0, 0.14, 0.26); }
        else { float t = clamp(p.y / max(len, 1e-4), 0.0, 1.0), fat = mix(0.12, 1.0, smoothstep(0.0, 0.65, t)), r = length(vec2(p.x, max(max(-p.y, p.y - len), 0.0))) / k.x; core = smoothstep(0.42 * fat, 0.26 * fat, r); glow = pow(max(0.0, 1.0 - r), 2.0) * (0.25 + 0.75 * fat); } // a blunt white-hot head and a thin tail
        core *= k.z; glow *= k.z; gl_FragColor = vec4(tone * glow * 1.5 * (1.0 - core * 0.8) + vec3(1.0, 0.95, 0.93) * core * 1.7, clamp(core + glow * 0.8, 0.0, 1.0)); }` });
  // Both hands on the gun, in front of the chest and up where the eyes look along it, elbows bent and down. way: where it points. k: how far it is raised. at becomes the place of the grip
  const v = Array.from({ length: 9 }, () => new THREE.Vector3()), q = Array.from({ length: 5 }, () => new THREE.Quaternion()), GRIP = { hand: new THREE.Vector3(0, -0.075, -0.01), fore: new THREE.Vector3(0.014, -0.128, -0.034) };
  const turn = (o, from, to) => { o.parent.getWorldQuaternion(q[0]); q[1].setFromUnitVectors(from.normalize(), to.normalize()); o.quaternion.premultiply(q[0]).premultiply(q[1]).premultiply(q[0].invert()); o.updateWorldMatrix(false, true); };
  const reach = (arm, fore, hand, grip, goal, out, k) => { q[2].copy(arm.quaternion); q[3].copy(fore.quaternion); if (hand) { q[4].identity(); hand.quaternion.slerp(q[4], k); } arm.updateWorldMatrix(true, true); const [s, e, h, d, el, a, b] = v; arm.getWorldPosition(s); fore.getWorldPosition(e); (hand ?? fore).localToWorld(h.copy(grip));
    const up = s.distanceTo(e), low = e.distanceTo(h), far = Math.max(Math.abs(up - low) + 1e-3, Math.min((up + low) * 0.995, d.subVectors(goal, s).length())), x = (up * up - low * low + far * far) / (2 * far); d.normalize(); el.copy(out).addScaledVector(d, -out.dot(d)).normalize().multiplyScalar(Math.sqrt(Math.max(0, up * up - x * x))).addScaledVector(d, x).add(s); d.multiplyScalar(far).add(s);
    turn(arm, a.subVectors(e, s), b.subVectors(el, s)); fore.getWorldPosition(e); (hand ?? fore).localToWorld(h.copy(grip)); turn(fore, a.subVectors(h, e), b.subVectors(d, e));
    arm.quaternion.copy(q[2].slerp(arm.quaternion, k)); fore.quaternion.copy(q[3].slerp(fore.quaternion, k)); arm.updateWorldMatrix(false, true); };
  const raise = (body, way, size, kick, k, at) => { const b = body.bones, grip = b.handR ? GRIP.hand : GRIP.fore, [,,,,,,, side, goal] = v; body.root.updateWorldMatrix(true, true); side.crossVectors(way, UP).normalize(); const up = new THREE.Vector3().crossVectors(side, way), l = b.armL.getWorldPosition(new THREE.Vector3()), r = b.armR.getWorldPosition(new THREE.Vector3()), wide = l.distanceTo(r), long = r.distanceTo(b.foreR.getWorldPosition(goal)) + goal.distanceTo((b.handR ?? b.foreR).localToWorld(at.copy(grip))), from = l.add(r).multiplyScalar(0.5), out = new THREE.Vector3();
    goal.copy(from).addScaledVector(way, long * 0.66 - kick * size * 0.12).addScaledVector(side, wide * 0.16).addScaledVector(up, long * 0.04 + kick * size * 0.04); reach(b.armR, b.foreR, b.handR, grip, goal, out.copy(UP).multiplyScalar(-1).addScaledVector(side, 0.55), k); (b.handR ?? b.foreR).localToWorld(at.copy(grip));
    r.copy(goal).addScaledVector(way, size * 0.3).addScaledVector(up, size * 0.06).addScaledVector(side, -size * 0.06); reach(b.armL, b.foreL, b.handL, b.handL ? grip : v[6].copy(grip).setX(-grip.x).clone(), r, out.copy(UP).multiplyScalar(-1).addScaledVector(side, -0.55), k); };
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = 6; mesh.visible = false; scene.add(mesh); let n = 0, gun = null, wanted = null, much = 0, kick = 0, beat = 0; const flashes = [], arcs = new Map(), at = new THREE.Vector3(), tip = new THREE.Vector3(), way = new THREE.Vector3(), line = { k: 0, a: [0, 0, 0], b: [0, 0, 0], dot: 0.05 }, M = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0), ZERO = new THREE.Vector3();
  const quad = (a, b, w, kind, k) => { if (n >= MOST) return; A.setXYZ(n, a[0], a[1], a[2]); B.setXYZ(n, b[0], b[1], b[2]); K.setXYZ(n++, w, kind, k); };
  const load = () => wanted ??= (async () => { const [m, pics] = await Promise.all([import('./blaster/blaster.js'), pictures({ map: new URL('./blaster/blaster.webp', import.meta.url).href })]), { g } = shapeOf(m.default); gun = new THREE.Mesh(g, townMaterial(THREE.MeshStandardMaterial, { ...pics, roughness: 0.5, metalness: 0.2 })); gun.castShadow = true; gun.visible = false; scene.add(gun); })().catch(() => { wanted = null; });
  return {
    load, get ready() { return !!gun; }, get out() { return much; },
    flash(p, size = 0.55, len = 0.13) { flashes.push({ p: [p.x, p.y, p.z], size, len, t: 0 }); }, kick() { kick = 1; },
    // The arm, after the body has been posed. hold: 0..1, is it out? Returns where the muzzle is.
    hold(on, body, s, kid, pitch, dt, camera, eyes) { pitch = Math.max(-1.25, Math.min(1.45, pitch));
      much += ((on && gun ? 1 : 0) - much) * Math.min(1, dt * (on ? 16 : 7)); kick = Math.max(0, kick - dt * 6); if (gun) gun.visible = much > 0.35; const size = kid ? SIZE.kid : SIZE.adult; way.set(Math.sin(s.h) * Math.cos(pitch), Math.sin(pitch), -Math.cos(s.h) * Math.cos(pitch));
      if (eyes) { camera.getWorldDirection(way); at.copy(camera.position).addScaledVector(way, 0.5 * (kid ? 0.7 : 1) - kick * 0.05); tip.crossVectors(way, UP).normalize(); at.addScaledVector(tip, 0.17); at.y -= 0.2; }
      else if (much > 0.01) {
        raise(body, way, size, kick, much, at);
      }
      if (gun) { M.lookAt(ZERO, way, UP); gun.quaternion.setFromRotationMatrix(M); gun.position.copy(at); gun.scale.setScalar(size); tip.copy(MUZZLE).multiplyScalar(size).applyQuaternion(gun.quaternion).add(gun.position); }
    },
    // The same for another player m, as they are shown to you: a gun of their own, in their own hands
    other(m, s, dt) { if (s.gun) load(); m.raised = (m.raised ?? 0) + ((s.gun && gun ? 1 : 0) - (m.raised ?? 0)) * Math.min(1, dt * (s.gun ? 16 : 7)); if (!gun || m.raised < 0.01 || !m.bones?.armR) { if (m.gun) m.gun.visible = false; return; } const kid = s.kind === 'walk', pitch = Math.max(-1.25, Math.min(1.45, s.pitch ?? 0)); if (!m.gun) { m.gun = new THREE.Mesh(gun.geometry, gun.material); m.gun.castShadow = true; scene.add(m.gun); }
      const size = kid ? SIZE.kid : SIZE.adult; way.set(Math.sin(s.h) * Math.cos(pitch), Math.sin(pitch), -Math.cos(s.h) * Math.cos(pitch)); raise(m, way, size, 0, m.raised, at); M.lookAt(ZERO, way, UP); m.gun.quaternion.setFromRotationMatrix(M); m.gun.position.copy(at); m.gun.scale.setScalar(size); m.gun.visible = m.raised > 0.35; },
    muzzle: (s, h, kid) => gun?.visible ? { x: tip.x, y: tip.y, z: tip.z } : { x: s.x + Math.sin(h) * 0.7, y: s.y + (kid ? 0.72 : 1.42), z: s.z - Math.cos(h) * 0.7 },
    sight(end, k, eye) { line.k = gun?.visible ? k : 0; if (!line.k) return; line.a = [tip.x, tip.y, tip.z]; line.b = [end.x, end.y, end.z]; line.dot = 0.02 + Math.hypot(end.x - eye.x, end.y - eye.y, end.z - eye.z) * 0.006; }, // the thin beam that shows where the next shot goes
    draw(blaster, dt, camera, sight = 60) { // everything that shines
      n = 0; if (line.k > 0.02) { quad(line.a, line.b, 0.016, 0, line.k * 0.42); quad(line.b, line.b, line.dot * 2.2, 1, line.k * 0.8); }
      for (const b of blaster.bolts) { const l = Math.min(LONG, b.gone), [x, y, z] = b.dir; quad([b.x - x * l, b.y - y * l, b.z - z * l], [b.x, b.y, b.z], 0.17, 0, 1); quad([b.x, b.y, b.z], [b.x, b.y, b.z], 0.24, 1, 0.6); }
      for (const f of flashes) { f.t += dt; const k = 1 - f.t / f.len; if (k > 0) quad(f.p, f.p, f.size * (1.25 - k * 0.25), 1, k ** 0.7); } while (flashes[0]?.t >= flashes[0]?.len) flashes.shift();
      if ((beat -= dt) <= 0) { beat = 0.07; arcs.clear(); }
      for (const [p, t] of blaster.asleep) { if (Math.hypot(p.x - camera.position.x, p.z - camera.position.z) > sight || t.shown && !t.shown()) continue; let list = arcs.get(p); if (!list) { list = Array.from({ length: 8 }, () => { const a = Math.random() * 6.28, y = (0.12 + Math.random() * 0.88) * t.tall, r = (0.15 + 0.1 * Math.random()) * Math.min(1.5, t.tall), c = a + 0.5 + Math.random() * 0.7; return [Math.cos(a) * r, y, Math.sin(a) * r, Math.cos(c) * r, y + (Math.random() - 0.5) * 0.3 * t.tall, Math.sin(c) * r]; }); arcs.set(p, list); }
        const fade = Math.min(1, p.stun / 2 + 0.25); for (const q of list) quad([p.x + q[0], p.y + q[1], p.z + q[2]], [p.x + q[3], p.y + q[4], p.z + q[5]], t.pet || t.bird ? 0.022 : 0.06, 0, fade); }
      g.instanceCount = n; mesh.visible = n > 0; A.needsUpdate = B.needsUpdate = K.needsUpdate = true;
    },
  };
}
