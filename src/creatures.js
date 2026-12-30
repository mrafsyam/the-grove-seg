// The bodies of the werewolves, the ghost and the delivery rider: CC0 models with bones (see tools/pack-night.py, pack-crowd.py and pack-rider.py).
// What they do is in wolves.js, ghosts.js and delivery.js.
import * as THREE from 'three';
import { assemble, clothes, geometryOf, pictures } from './person.js';
import { clamp, ease } from './sculpt.js';
import { makeWalkerBody } from './walkers.js';

const once = f => { let p; return () => p ??= f().catch(e => { p = null; throw e; }); }, pair = (a, b) => ({ map: a, normalMap: b });
const wolf = once(() => Promise.all([import('./night/werewolf.js'), pictures(pair(new URL('./night/werewolf.webp', import.meta.url).href, new URL('./night/werewolf-n.webp', import.meta.url).href))]));
const ghost = once(() => Promise.all([import('./night/ghost.js'), pictures(pair(new URL('./night/ghost.webp', import.meta.url).href, new URL('./night/ghost-n.webp', import.meta.url).href))]));
const rider = once(() => Promise.all([import('./rider/shape.js'), pictures(pair(new URL('./rider/rider.webp', import.meta.url).href, new URL('./rider/rider-n.webp', import.meta.url).href))]));

const STRIDE = 3.7; // metres for two bounds
export const EYE = [0.066, 1.764, -0.652]; // metres, of a werewolf that stands
export async function makeWolf() {
  const [shape, pics] = await wolf(), body = assemble(shape.default, geometryOf(shape.default), clothes(pics)), { root, mesh, bones: b, J } = body, eye = new THREE.MeshBasicMaterial({ color: '#ffb224', fog: false }); mesh.frustumCulled = true; mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 2);
  for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), eye); m.position.set(EYE[0] * s, EYE[1], EYE[2]).sub(J.head); b.head.add(m); }
  let far = Math.random() * 6, much = 0, t = 0, look = 0, howl = 0, down = 0; const paw = new THREE.Vector3();
  function pose(n, dt) { // long bounds, leaning far forward, with the arms reaching out; standing still it pants, or throws back its head
    t += dt; const v = Math.abs(n.v), k = 1 - Math.exp(-dt * 7); far += v * dt * 2 * Math.PI / Math.max(1.6, STRIDE * Math.min(1, 0.35 + v / 12)); much += (Math.min(1, v / 4) - much) * k; look += ((n.look ?? 0) - look) * k; howl += ((n.howl > 0.4 && n.howl < 3.2 ? 1 : 0) - howl) * (1 - Math.exp(-dt * 4)); down += ((n.does === 'hide' && !(n.howl > 0) ? 1 : 0) - down) * (1 - Math.exp(-dt * 6)); const m = much, c = down * (1 - m), w = Math.sin(far), pant = Math.sin(t * 5) * 0.02 * (1 - m);
    b.hips.rotation.set(-0.5 * m - 0.07 * m * Math.cos(2 * far) + 0.12 * howl - 0.42 * c, 0.12 * w * m, 0, 'YXZ'); b.chest.rotation.set(-0.18 * m - 0.22 * c + pant + 0.22 * howl, -0.3 * w * m, 0, 'YXZ'); b.head.rotation.set(0.5 * m + 0.05 * m * Math.cos(2 * far) + 0.75 * howl + 0.5 * c - pant, -look + 0.16 * w * m, 0, 'YXZ');
    for (const [s, d] of [['L', -1], ['R', 1]]) {
      const a = far + (d > 0 ? 0 : Math.PI), fore = Math.sin(a), lift = Math.max(0, Math.cos(a)), push = Math.max(0, -fore); // fore: how far this leg is ahead; lift: while it comes forward
      b['thigh' + s].rotation.set(m * (0.32 + 0.82 * fore) + c * (1.25 + d * 0.12), 0, d * 0.1 * c); b['shin' + s].rotation.x = m * (-0.75 * lift + 0.42 * push - 0.05) - 1.25 * c; b['foot' + s].rotation.x = m * (0.55 * lift - 0.42 * push + 0.1) + 0.42 * c; b['paw' + s].rotation.x = m * (-0.5 * lift + 0.35 * push - 0.2 * Math.max(0, fore));
      b['arm' + s].rotation.set(m * (0.55 - 0.95 * fore) - 0.25 * howl + (0.75 + d * 0.15) * c, 0, d * (0.1 * m + 0.22 * howl)); b['fore' + s].rotation.set(m * (0.55 - 0.3 * fore) + 0.15 * howl + 0.35 * c, 0, 0); b['hand' + s].rotation.x = -0.25 * m; }
    for (const [i, q] of [[1, 0.75], [2, 0.12], [3, -0.12]]) b['tail' + i].rotation.set(-m * q * 0.8 - 0.06 * Math.sin(2 * far - i) * m, 0.14 * Math.sin((m > 0.3 ? far : t * 1.6) - i * 0.9), 0);
    root.position.set(n.x, 0, n.z); root.rotation.y = -n.h; root.updateMatrixWorld(true); let low = 9; for (const s of 'LR') low = Math.min(low, b['paw' + s].getWorldPosition(paw).y - J.pawL.y * 0.92); root.position.y = n.y - low + 0.16 * m * Math.max(0, Math.cos(2 * far + 0.4)); // both paws leave the ground between two bounds
  }
  return { ...body, pose, tall: 1.99 };
}
export async function makeGhost() {
  const [shape, pics] = await ghost(), mat = clothes(pics); Object.assign(mat, { transparent: true, opacity: 0, emissive: new THREE.Color('#9fc3e6'), emissiveMap: pics.map, emissiveIntensity: 0.34, roughness: 1 }); const body = makeWalkerBody({ shape: shape.default, mat }, 'LR', 1.2, true), { root, mesh, bones: b } = body; mesh.receiveShadow = false; let rest = 0, on = null;
  function pose(n, dt, fade) { // quite still, with her arms and feet hanging; only when she drifts do her legs go through the motions of a slow walk
    mat.opacity = 0.86 * ease(0, 1, fade); mesh.castShadow = false; const still = n.does === 'still'; if (on !== n.on || !still) rest = 0; on = n.on; if (still && rest > 3) return; rest += dt; const air = still && (n.on.kind === 'low' || n.on.kind === 'high') ? 1 : 0;
    body.pose({ ...n, act: null, v: still ? 0 : 0.62 }, dt); b.head.rotation.x -= 0.16; b.head.rotation.z = 0.1;
    for (const [s, d] of [['L', -1], ['R', 1]]) { b['arm' + s].rotation.x += 0.1; b['arm' + s].rotation.z += d * 0.08; b['fore' + s].rotation.x += 0.12; b['thigh' + s].rotation.x += air * d * 0.06; b['shin' + s].rotation.x -= air * 0.12; b['foot' + s].rotation.x -= 0.7 * air + (still ? 0 : 0.45); }
  }
  return { ...body, pose };
}
export const WHEEL = 0.193;
export async function makeRider() {
  const [shape, pics] = await rider(), mat = clothes(pics); mat.roughness = 0.55; const body = assemble(shape.default, geometryOf(shape.default), mat), { root, mesh, bones: b } = body; mesh.frustumCulled = true; mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 1.6);
  const lamp = new THREE.Mesh(new THREE.CircleGeometry(0.052, 16).rotateY(Math.PI), new THREE.MeshBasicMaterial({ color: '#fff4d2' })); lamp.position.set(0, 1.074, -0.452); b.body.add(lamp); lamp.position.sub(body.J.body); let far = 0, t = 0;
  function pose(n, dt, night = 0) { t += dt; far += n.v * dt; root.position.set(n.x, n.y, n.z); root.rotation.set(0, -n.h, -n.lean, 'YXZ'); b.rear.rotation.x = b.front.rotation.x = -(far / WHEEL) % (Math.PI * 2); b.head.rotation.set(0, -n.look, 0); b.body.position.y = body.J.body.y + Math.sin(t * 31) * 0.0015 * clamp(1 - n.v / 5); lamp.visible = night > 0.3; }
  return { ...body, pose, tall: 1.72 };
}
