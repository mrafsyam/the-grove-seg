// The players at the basketball court: CC0 models with bones (see tools/pack-court.py). The children share one body and differ in face, skin,
// hair, vest, shoes and size. What they do is in court.js.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BALL, dribble } from './court.js';
import { shootPose } from './jumpshot.js';
import { clothes, pictures } from './person.js';
import { makeWalkerBody } from './walkers.js';

const url = (n, s = '') => ({ irfan: new URL('./court/irfan.webp', import.meta.url).href, junkai: new URL('./court/junkai.webp', import.meta.url).href, arvind: new URL('./court/arvind.webp', import.meta.url).href, meixin: new URL('./court/meixin.webp', import.meta.url).href, marcus: new URL('./court/marcus.webp', import.meta.url).href, 'player-n': new URL('./court/player-n.webp', import.meta.url).href, 'marcus-n': new URL('./court/marcus-n.webp', import.meta.url).href })[n + s];
export const HAIR = { irfan: 'swept', junkai: 'spiky', arvind: 'curly', meixin: 'ponytail' };
const seeded = (a = 5) => () => { a = (a * 1103515245 + 12345) % 2147483648; return a / 2147483648; };
// Another head of hair, made of small shapes set on the one the model has. `flags`: which points of the model are hair
export function restyle(mesh, style, flags) {
  const g = mesh.geometry, P = g.attributes.position, N = g.attributes.normal, UV = g.attributes.uv, r = seeded(style.length * 7), hair = [], parts = []; for (let i = 0; i < P.count; i++) if (flags[i]) hair.push(i); if (style === 'swept') return;
  const at = i => new THREE.Vector3().fromBufferAttribute(P, i), out = i => new THREE.Vector3().fromBufferAttribute(N, i), box = new THREE.Box3(); for (const i of hair) box.expandByPoint(at(i)); const mid = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3()), top = hair.reduce((a, i) => P.getY(i) > P.getY(a) ? i : a, hair[0]);
  let shirt = 0, best = 9; for (let i = 0; i < P.count; i++) { const d = Math.hypot(P.getX(i), P.getY(i) - 0.62, P.getZ(i) + 0.05); if (N.getZ(i) < -0.6 && d < best) { best = d; shirt = i; } }
  const add = (geo, like = top) => { const n = geo.attributes.position.count, k = mesh.skeleton.bones.findIndex(b => b.name === 'head'), u = new Uint16Array(n * 2), si = new Uint8Array(n * 4), sw = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { u[i * 2] = UV.array[like * 2]; u[i * 2 + 1] = UV.array[like * 2 + 1]; si[i * 4] = k; sw[i * 4] = 255; } const o = new THREE.BufferGeometry(); o.setIndex(new THREE.BufferAttribute(Uint16Array.from(geo.index.array), 1)); o.setAttribute('position', geo.attributes.position); o.setAttribute('normal', geo.attributes.normal); o.setAttribute('uv', new THREE.BufferAttribute(u, 2, true)); o.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); o.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4, true)); o.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3)); o.setAttribute('aGlow', new THREE.BufferAttribute(new Float32Array(n), 1)); parts.push(o); };
  const point = (geo, from, way) => geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.normalize())).translate(from.x, from.y, from.z), taken = [], choose = (n, apart, ok) => { for (let k = 0; k < 3000 && taken.length < n; k++) { const i = hair[Math.floor(r() * hair.length)], p = at(i); if (ok(p, i) && !taken.some(q => q.p.distanceTo(p) < apart)) taken.push({ p, i }); } return taken; };
  if (style === 'spiky') for (const { p, i } of choose(46, 0.024, p => p.y > mid.y + size.y * 0.08)) { const w = out(i).multiplyScalar(0.8).add(new THREE.Vector3(0, 0.75, -0.35)), long = 0.05 + r() * 0.024; add(point(new THREE.ConeGeometry(0.0185, long, 6, 1).translate(0, long * 0.3, 0), p, w)); }
  if (style === 'curly') for (const { p, i } of choose(120, 0.0165, p => p.y > mid.y - size.y * 0.3)) { const w = out(i), s = 0.0165 + r() * 0.007; add(point(new THREE.TorusGeometry(s * 0.62, s * 0.55, 5, 8).rotateX(r() * 1.4).rotateY(r() * 6), p.addScaledVector(w, 0.006), w)); }
  if (style === 'ponytail') {
    const back = new THREE.Vector3(0, mid.y + size.y * 0.24, box.max.z - 0.012), curve = new THREE.CatmullRomCurve3([[0, 0, -0.01], [0, 0.022, 0.03], [0, -0.01, 0.066], [0.004, -0.085, 0.078], [0.002, -0.16, 0.062], [0, -0.205, 0.066]].map(v => new THREE.Vector3(...v).add(back))), tube = new THREE.TubeGeometry(curve, 16, 1, 9), q = tube.attributes.position, c = new THREE.Vector3(), v = new THREE.Vector3();
    for (let i = 0; i <= 16; i++) { curve.getPointAt(i / 16, c); const t = i / 16, w = t < 0.12 ? 0.013 + t * 0.13 : 0.029 * Math.sin(Math.PI * Math.min(1, 0.36 + t * 0.66)) ** 0.8 + 0.001; for (let j = 0; j <= 9; j++) { const k = i * 10 + j; v.fromBufferAttribute(q, k).sub(c).multiplyScalar(w * (1 + 0.12 * Math.sin(j * 2.1 + i * 0.4))).add(c); q.setXYZ(k, v.x, v.y, v.z); } } tube.computeVertexNormals(); add(tube);
    add(point(new THREE.TorusGeometry(0.0155, 0.007, 7, 12).rotateX(Math.PI / 2), curve.getPointAt(0.1), curve.getTangentAt(0.1)), shirt);
    for (const s of [-1, 1]) { const lock = new THREE.CatmullRomCurve3([[s * size.x * 0.45, 0.012, -0.045], [s * size.x * 0.485, -0.035, -0.045], [s * size.x * 0.46, -0.085, -0.036], [s * size.x * 0.43, -0.115, -0.04]].map(v => new THREE.Vector3(...v).add(mid))), t = new THREE.TubeGeometry(lock, 8, 1, 6), a = t.attributes.position; for (let i = 0; i <= 8; i++) { lock.getPointAt(i / 8, c); const w = 0.0125 * (1 - (i / 8) ** 3) + 0.001; for (let j = 0; j <= 6; j++) { const k = i * 7 + j; v.fromBufferAttribute(a, k).sub(c).multiplyScalar(w).add(c); a.setXYZ(k, v.x, v.y, v.z); } } t.computeVertexNormals(); add(t); }
  }
  mesh.geometry = mergeGeometries([g, ...parts]); mesh.geometry.computeBoundingBox();
}
// The sleeves of the children are wide and open: with the arms up you look into them, so they get an inside
export function lineSleeves({ geometry: g, skeleton }) {
  const I = g.index.array, si = g.attributes.skinIndex.array, sw = g.attributes.skinWeight.array, arm = new Set(skeleton.bones.flatMap((b, i) => /^(arm|fore)/.test(b.name) ? [i] : [])), on = v => { let k = 0; for (let j = 1; j < 4; j++) if (sw[v * 4 + j] > sw[v * 4 + k]) k = j; return arm.has(si[v * 4 + k]); }, more = [];
  for (let i = 0; i < I.length; i += 3) if (on(I[i]) && on(I[i + 1]) && on(I[i + 2])) more.push(I[i], I[i + 2], I[i + 1]); const all = new I.constructor(I.length + more.length); all.set(I); all.set(more, I.length); g.setIndex(new THREE.BufferAttribute(all, 1));
}
const load = { child: () => import('./court/player.js'), grown: () => import('./court/marcus.js') }, Q = new THREE.Quaternion(), E = new THREE.Euler();
export async function makePlayer(t) {
  const [shape, pics] = await Promise.all([load[t.grown ? 'grown' : 'child'](), pictures({ map: url(t.name), normalMap: url(t.grown ? 'marcus' : 'player', '-n') })]), made = makeWalkerBody({ shape: shape.default, mat: clothes(pics) }, 'LR', t.grown ? 1.35 : 1.15, false, 'LR', true, t.name === 'meixin' ? 'her' : 'him', ['down']), body = { ...made, person: made.root }, { root, mesh, bones: b } = body;
  if (!t.grown) { lineSleeves(mesh); restyle(mesh, HAIR[t.name], Uint8Array.from(atob(shape.default.hair), c => c.charCodeAt(0))); mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.75, 0), 1.3); } root.scale.setScalar(t.size); const now = {}, palm = new THREE.Vector3(), other = new THREE.Vector3(), grip = t.grown ? 0.13 : 0.085;
  const POSES = { // for each arm: forward, outward, turned in; the forearm: forward, inward; the hand: up
    look: () => [0.45, 0.14, 0, 1.45, 0.4, 0], pass: k => [0.6 + 0.75 * k, 0.1, 0, 1.45 - 1.2 * k, 0.3, 0],
    guard: (k, n) => [1.15 + 0.12 * Math.sin(n * 7), 0.42, 0, 0.75, -0.1, 0.3], catch: () => [0.95, 0.12, 0, 0.85, 0.3, 0.2], reach: () => [0.75, 0.15, 0, 0.55, 0.25, 0], dribble: (k, n, s, up) => s === 'R' ? [0.12 + 0.1 * up, 0.12, 0.9, 0.95 + 0.42 * up, 0, 0.35 * (1 - up) - 0.1] : null };
  const was = new THREE.Vector3(), all = Object.values(b), before = all.map(() => new THREE.Quaternion()), low = new THREE.Vector3(); let time = 0, much = 0, form = 0; // much: how far into the jump shot of src/jumpshot.js; form: seconds into it
  function pose(p, dt, ball) { // ball: given if it is in this player's hands
    time += dt; body.pose(p, dt); const up = dribble(p.beat ?? 0), k = p.arms === 'pass' ? Math.min(1, p.t / 0.14) : 0;
    for (const s of ['L', 'R']) { const d = s === 'R' ? 1 : -1, to = POSES[p.arms]?.(k, time, s, up), w = now[s] ??= { k: 0, v: [0, 0, 0, 0, 0, 0] }; w.k += ((to ? 1 : 0) - w.k) * (1 - Math.exp(-dt * 12)); if (to) w.v = w.v.map((v, i) => v + (to[i] - v) * (w.k < 0.1 ? 1 : 1 - Math.exp(-dt * (p.arms === 'dribble' || k ? 40 : 14)))); if (w.k < 0.01) continue; const [ax, az, ay, fx, fz, hx] = w.v;
      b['arm' + s].quaternion.slerp(Q.setFromEuler(E.set(ax, 0, d * az, 'XYZ')), w.k); b['fore' + s].quaternion.slerp(Q.setFromEuler(E.set(fx, d * -ay, -d * fz, 'XYZ')), w.k); b['hand' + s].quaternion.setFromEuler(E.set(hx * w.k, 0, 0)); }
    if (p.arms === 'guard') b.hips.position.y -= 0.03;
    const shot = p.arms === 'aim' || p.arms === 'shoot'; if (shot) form = p.arms === 'shoot' ? p.t : 0; much = Math.max(0, Math.min(1, much + (shot ? dt : -dt) / 0.15)); // both hands go to the ball first, then the shot of everybody else
    if (much > 0) {
      const w = much * much * (3 - 2 * much); all.forEach((o, i) => before[i].copy(o.quaternion)); low.copy(b.hips.position); const o = shootPose(body, form, t.grown ? false : 'child'); if (w < 1) { all.forEach((o, i) => o.quaternion.copy(before[i].slerp(o.quaternion, w))); b.hips.position.lerpVectors(low, b.hips.position, w); }
      if (ball && shot) { root.updateMatrixWorld(true); root.localToWorld(o.ball); if (w < 1) o.ball.lerpVectors(was.distanceTo(o.ball) < 1.5 ? was : o.ball, o.ball, w); ball.x = o.ball.x; ball.y = o.ball.y; ball.z = o.ball.z; return; }
    }
    if (!ball) return; root.updateMatrixWorld(true); const hand = (s, v) => b['hand' + s].localToWorld(v.set(0, -grip, 0));
    if (p.arms === 'dribble') { hand('R', palm); const floor = p.y + BALL, high = palm.y - BALL * 0.95; ball.x = palm.x; ball.z = palm.z; ball.y = floor + Math.max(0, high - floor) * up; } else { hand('R', palm).add(hand('L', other)).multiplyScalar(0.5); ball.x = palm.x; ball.y = palm.y + 0.02; ball.z = palm.z; } was.copy(ball);
  }
  return { ...body, pose, tall: t.tall };
}
export function makeBall() { // orange, with black seams
  const g = new THREE.SphereGeometry(BALL, 28, 20), P = g.attributes.position, n = P.count, c = new Float32Array(n * 3).fill(1); g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  const m = new THREE.MeshStandardMaterial({ color: '#d9662b', roughness: 0.75 }); m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOn = normalize(position);'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vOn;').replace('#include <map_fragment>', `#include <map_fragment>
    vec3 o = normalize(vOn); float seam = min(min(abs(o.x), abs(o.y)), abs(length(vec2(abs(o.x) - 1.05, o.z)) - 0.62)); diffuseColor.rgb = mix(vec3(0.03), diffuseColor.rgb, smoothstep(0.018, 0.034, seam));`); };
  const ball = new THREE.Mesh(g, m); ball.castShadow = true; return ball;
}
