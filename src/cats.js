// The cats of the neighbourhood: they wander where they like, stop to look round, sniff or sit, look at you, and get out of the way of
// a scooter. How they decide is worked out without drawing, so it can be tested in Node.
import * as THREE from 'three';
import { angleDiff, forward, headingOf } from './geo.js';
import { appear, giveWay } from './company.js';
import { clamp, ease } from './sculpt.js';
import { townMaterial } from './build.js';
import { pictures } from './person.js';
import { fitNeck, makeCollar } from './collar.js';

export const CATS = ['ginger', 'tabby', 'tuxedo', 'calico'].map(coat => ({ coat }));
const WALK = 0.55, FLEE = 5.2, LOST = 95;
const free = (x, z, ground) => { if (ground.water(x, z) || ground.within?.(x, z) === false) return false; const t = { x, z, h: 0, v: 0 }; ground.settle(t); return Math.hypot(t.x - x, t.z - z) < 0.05; };
// Where they are when you arrive: one close by, the others a street or so away
export function letOut(n, you, facing, ground, rand = Math.random) {
  return Array.from({ length: n }, (_, i) => { const lo = i ? 16 + i * 8 : 6, hi = i ? 34 + i * 12 : 10; for (let k = 0; k < 80; k++) { const [fx, fz] = forward(facing + (rand() - 0.5) * (i ? 6.28 : 1.8)), d = lo + rand() * (hi - lo), x = you.x + fx * d, z = you.z + fz * d; if (free(x, z, ground) && !ground.road(x, z)) return newCat(i, x, z, rand); } return newCat(i, you.x, you.z - 400, rand); });
}
export const newCat = (kind, x, z, rand = Math.random) => ({ kind, x, z, y: 0, h: rand() * 6.28, v: 0, look: 0, goal: null, act: 'stand', rest: rand() * 4, stuck: 0, meow: 4 + rand() * 9, rand });
// A place to stroll to: usually more or less ahead, off the road when there is one
function goal(c, ground) {
  let road = null; for (let i = 0; i < 16; i++) { const [fx, fz] = forward(c.h + (c.rand() - 0.5) * (1.6 + i * 0.35)), d = 3 + c.rand() * 11, x = c.x + fx * d, z = c.z + fz * d; if (!free(x, z, ground) || !free(c.x + fx * d / 2, c.z + fz * d / 2, ground)) continue; if (!ground.road(x, z)) return { x, z }; road ??= { x, z }; } return road;
}
// One step. Returns true when the cat says something to you.
export function wander(c, you, facing, ground, dt, indoors = false, afoot = false) { // afoot: you are walking, so it lets you come close
  if (c.stun > 0) { Object.assign(c, { v: 0, goal: null, act: 'stand', rest: 0.6, say: 0 }); c.look *= 1 - Math.min(1, dt * 5); return false; } // hit by the stun blaster
  const dx = you.x - c.x, dz = you.z - c.z, d = Math.hypot(dx, dz) || 0.01, [yx, yz] = forward(you.h), way = Math.sign(you.v) || 1, speed = Math.abs(you.v), ahead = (-dx * yx - dz * yz) * way, off = -dx * yz + dz * yx, [lx, lz] = forward(facing);
  if (d > LOST && !indoors && speed < 14 && -(dx * lx + dz * lz) / d < 0.15) { const t = { x: c.x, z: c.z, rand: c.rand }; appear(t, you, facing, ground); if (Math.hypot(t.x - you.x, t.z - you.z) < 40 && ground.within?.(t.x, t.z) !== false) return Object.assign(c, { x: t.x, z: t.z, goal: null, act: 'stand', rest: 0.5, v: 0 }), false; } // so that there is always one about
  // something fast is coming: out of its way, to the nearer side
  if (d > 5) c.met = 0; if (afoot && !indoors && d < 2.6 && c.act !== 'flee' && (c.met = (c.met ?? 0) + dt) < 15) { c.goal = null; if (c.act === 'walk') c.act = 'stand'; c.rest = Math.max(c.rest, 0.8); } // it waits for you, though not for ever
  if (!indoors && !afoot && speed > 2.6 && ahead > -0.5 && ahead < speed * 1.7 + 1 && Math.abs(off) < 2.2) { const side = Math.sign(off) || 1; c.act = 'flee'; c.goal = { x: c.x + yz * side * 3.5 + yx * way * 0.8, z: c.z - yx * side * 3.5 + yz * way * 0.8 }; c.rest = 1.1; }
  if (c.act === 'flee') { c.rest -= dt; if (c.rest <= 0) { c.act = 'stand'; c.goal = null; c.rest = 1.5 + c.rand() * 2; } }
  else if (c.goal) { if (Math.hypot(c.goal.x - c.x, c.goal.z - c.z) < 0.35) { c.goal = null; const r = c.rand(); c.act = r < 0.3 ? 'sniff' : r < 0.65 ? 'sit' : 'stand'; c.rest = r < 0.3 ? 2 + c.rand() * 3 : r < 0.65 ? 7 + c.rand() * 12 : 1 + c.rand() * 6; } }
  else if ((c.rest -= dt) <= 0) { c.goal = goal(c, ground); c.act = c.goal ? 'walk' : 'stand'; if (!c.goal) { c.rest = 0.4; c.h += 1.3; } }
  const moving = !!c.goal, turn = moving ? angleDiff(headingOf(c.goal.x - c.x, c.goal.z - c.z), c.h) : 0, want = !moving ? 0 : c.act === 'flee' ? FLEE * (Math.abs(turn) > 1.4 ? 0.5 : 1) : WALK * (Math.abs(turn) > 1 ? 0.45 : 1);
  c.h += Math.sign(turn) * Math.min(Math.abs(turn), (c.act === 'flee' ? 11 : 2.4) * dt); c.v += (want - c.v) * Math.min(1, dt * (c.act === 'flee' ? 12 : 5)); if (!moving && c.v < 0.03) c.v = 0;
  const [fx, fz] = forward(c.h), x = c.x, z = c.z, v = c.v; c.x += fx * v * dt; c.z += fz * v * dt; if (!indoors) giveWay(c, you); ground.settle(c); if (ground.water(c.x, c.z)) { c.x = x; c.z = z; } c.v = v;
  if (moving && (c.x - x) * fx + (c.z - z) * fz < v * dt * 0.4) { if ((c.stuck += dt) > 0.5) { c.stuck = 0; c.goal = null; if (c.act !== 'flee') { c.act = 'stand'; c.rest = 0.3; } c.h += 1.8; } } else c.stuck = 0;
  const seen = angleDiff(headingOf(dx, dz), c.h), near = d < 7 && !indoors && c.act !== 'sniff'; c.look += ((near && Math.abs(seen) < 2.2 ? clamp(seen, -1.1, 1.1) : 0) - c.look) * Math.min(1, dt * 5);
  c.meow -= dt * (d < 6 && speed < 2.5 ? 1 : 0); if (c.meow < 0) { c.meow = 7 + c.rand() * 14; c.say = 0.7; return !indoors; } c.say = Math.max(0, (c.say ?? 0) - dt); return false;
}

// ---- what a cat looks like: CC0 models given bones by tools/pack-cats.py. They face -z, x is their right, in metres ----
const FROM = {
  ginger: [() => import('./cats/ginger.js'), new URL('./cats/ginger.webp', import.meta.url).href], tabby: [() => import('./cats/tabby.js'), new URL('./cats/tabby.webp', import.meta.url).href],
  tuxedo: [() => import('./cats/tuxedo.js'), new URL('./cats/tuxedo.webp', import.meta.url).href], calico: [() => import('./cats/calico.js'), new URL('./cats/calico.webp', import.meta.url).href],
};
export async function loadCat(o) { const [shape, map] = FROM[o.coat], pics = pictures({ map }); const cat = makeCat((await shape()).default, townMaterial(THREE.MeshStandardMaterial, { ...await pics, roughness: 0.85 })); cat.collar = makeCollar(o.coat, cat.neck, cat.joints.neck); cat.bones.neck.add(cat.collar.root); return cat; }
const raw = (s, T) => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < a.length; i++) a[i] = b.charCodeAt(i); return new T(a.buffer); };
const len = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), dir = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]), spin = ([y, z], a) => [y * Math.cos(a) - z * Math.sin(a), y * Math.sin(a) + z * Math.cos(a)]; // points are [height, distance back]; a direction of 0 is up, a quarter turn is backwards
// A leg with two joints that puts its end at `to`; `bend` says which way the middle joint points: 1 forwards, like a knee, -1 backwards, like an elbow
const reach = (from, to, A, B, bend) => { const L = clamp(len(from, to), Math.abs(A - B) + 1e-3, A + B - 1e-4), u = dir(from, to), a = Math.acos(clamp((A * A + L * L - B * B) / (2 * A * L), -1, 1)) * bend; return [[from[0] + Math.cos(u + a) * A, from[1] + Math.sin(u + a) * A], [from[0] + Math.cos(u) * L, from[1] + Math.sin(u) * L]]; };
export function makeCat(shape, material) {
  const H = shape.tall, m2 = q => q.map(v => v * H), J = shape.joints, HIP = m2(J.hips), CHEST = m2(J.chest), NECK = m2(J.neck), HEAD = m2(J.head), TAIL = J.tail.map(q => q.map(v => v * H)), FRONT = J.front.map(m2), BACK = J.back.map(m2), FX = shape.wide.front * H, BX = shape.wide.back * H, K = HIP[0] / 0.235; // K: this cat's legs against those the numbers below were made for
  const bones = {}, rest = {}, add = (name, parent, p) => { const b = bones[name] = new THREE.Bone(), q = parent ? rest[parent] : [0, 0, 0]; rest[name] = p; b.position.set(p[0] - q[0], p[1] - q[1], p[2] - q[2]); if (parent) bones[parent].add(b); }, at = ([y, z], x = 0) => [x, y, z];
  add('hips', null, at(HIP)); add('chest', 'hips', at(CHEST)); add('neck', 'chest', at(NECK)); add('head', 'neck', at(HEAD)); for (let i = 0; i < 4; i++) add('tail' + i, i ? 'tail' + (i - 1) : 'hips', TAIL[i]);
  for (const [e, s] of [['L', -1], ['R', 1]]) for (const [w, Q, x, top] of [['f', FRONT, FX, 'chest'], ['b', BACK, BX, 'hips']]) ['a', 'b', 'c'].forEach((k, i) => add(w + k + e, i ? w + 'ab'[i - 1] + e : top, at(Q[i], s * x)));
  const g = new THREE.BufferGeometry(), P = raw(shape.position, Int16Array), pos = new Float32Array(P.length); for (let i = 0; i < P.length; i++) pos[i] = P[i] / 32767 * shape.unit * H; g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(raw(shape.normal, Int8Array), 3, true)); g.setAttribute('uv', new THREE.BufferAttribute(raw(shape.uv, Uint16Array), 2, true)); g.setAttribute('skinIndex', new THREE.BufferAttribute(raw(shape.skin, Uint8Array), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(raw(shape.weight, Uint8Array), 4, true)); g.setIndex(new THREE.BufferAttribute(raw(shape.index, Uint16Array), 1));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(pos.length).fill(1), 3)); g.setAttribute('aGlow', new THREE.BufferAttribute(new Float32Array(pos.length / 3), 1));
  const root = new THREE.Group(), mesh = new THREE.SkinnedMesh(g, material); root.name = 'cat'; root.add(mesh, bones.hips); root.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(shape.bones.map(k => bones[k]))); mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true;
  const FA = len(FRONT[0], FRONT[1]), FB = len(FRONT[1], FRONT[2]), HA = len(BACK[0], BACK[1]), HB = len(BACK[1], BACK[2]), HC = [BACK[2][0] - BACK[3][0], BACK[2][1] - BACK[3][1]], lay = 1.4 - Math.atan2(HC[1], HC[0]), along = TAIL.slice(1).map((q, i) => new THREE.Vector3(q[0] - TAIL[i][0], q[1] - TAIL[i][1], q[2] - TAIL[i][2]).normalize()), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), want = new THREE.Vector3(); // lay: how far the hind feet turn to lie flat; along: which way each piece of the tail points in the model
  // sitting, each cat leans back as far as its front legs allow, and its tail comes down to the ground just behind it
  const rump = [HIP[0] - SIT.drop * H, HIP[1] + SIT.along * H], place = (p, o, a, [y, z]) => { const [u, w] = spin([p[0] - o[0], p[1] - o[1]], a); return [y + u, z + w]; }, solve = (lo, hi, over) => { for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (over(m)) hi = m; else lo = m; } return lo; }, piece = i => Math.hypot(TAIL[i + 1][0] - TAIL[i][0], TAIL[i + 1][1] - TAIL[i][1], TAIL[i + 1][2] - TAIL[i][2]);
  const lean = solve(0.2, 0.62, a => len(place(FRONT[0], CHEST, a, place(CHEST, HIP, SIT.hips, rump)), [FRONT[2][0] - shape.sole.front * H, FRONT[2][1] + SIT.front * H]) > (FA + FB) * 1.12), root0 = place(TAIL[0].slice(1), HIP, SIT.hips, rump)[0], down = solve(1.57, 3, a => root0 + Math.cos(a) * piece(0) + Math.cos(Math.max(1.62, a - 0.6)) * piece(1) < 0.07 * H), ROUND = [down, Math.max(1.62, down - 0.6), 1.57, 1.55];
  let gait = Math.random(), clock = Math.random() * 60, sniff = 0, run = 0, sit = 0, held = 0, flop = 0;
  return { root, mesh, bones, joints: rest, neck: fitNeck(pos, rest.neck, rest.head, H), pose(c, dt) {
    clock += dt; const near = 1 - Math.exp(-dt * 7), v = c.v; sniff += ((c.act === 'sniff' ? 1 : 0) - sniff) * (1 - Math.exp(-dt * 3)); held += ((c.act === 'held' ? 1 : 0) - held) * (1 - Math.exp(-dt * 9)); sit += ((c.act === 'sit' ? 1 : 0) - sit) * (1 - Math.exp(-dt * (v > 1 ? 14 : 3.5))); const S = sit * sit * (3 - 2 * sit); run += (clamp((v - 1.3) / 1.4) - run) * near;
    const stride = (STRIDE.walk + run * (STRIDE.run - STRIDE.walk)) * K, duty = 0.64 - run * 0.34, going = Math.min(1, v / 0.25), half = (0.128 + run * 0.055) * K * going, walk = going * (1 - run); gait = (gait + v * dt / stride) % 1; const T = gait * 6.2832;
    flop += ((c.stun > 0 ? 1 : 0) - flop) * near; { const a = flop * 1.42, [rx, rz] = [Math.cos(c.h), Math.sin(c.h)], o = Math.sin(a) * HIP[0] * 0.8; root.position.set(c.x + rx * o, c.y + Math.sin(a) * BX * 1.25, c.z + rz * o); root.rotation.set(0, -c.h, a); } // stunned, it topples on its side
    // the hips and the chest, each with its own tilt (positive: nose up)
    const bob = Math.sin(T * 2) * 0.004 * K * walk, bound = run * Math.cos(T + 0.3), hy = HIP[0] - (0.014 * walk + 0.008 * sniff) * K + bob + run * K * (0.02 * Math.sin(T + 1.9) - 0.02) - SIT.drop * H * S, hz = HIP[1] + SIT.along * H * S, hp = SIT.hips * S + bound * 0.26 + sniff * 0.06, ch = lean * S - bound * 0.24 - sniff * 0.22 - walk * 0.02; // running, the back arches as the legs come together and stretches as they part
    const turn = (n, a, parent) => { bones[n].rotation.x = a - parent; }; bones.hips.position.set(0, hy, hz); bones.hips.rotation.set(hp, 0, Math.sin(T) * 0.03 * going); turn('chest', ch, hp); bones.chest.rotation.z = -Math.sin(T) * 0.03 * going;
    const from = (p, o, a, base) => { const [y, z] = spin([p[0] - o[0], p[1] - o[1]], a); return [base[0] + y, base[1] + z]; }, hips = [hy, hz], chest = from(CHEST, HIP, hp, hips);
    for (const [k, s, f0, h0] of [['L', -1, 0.25, 0], ['R', 1, 0.75, 0.5]]) {
      const phase = q => { const t = ((gait + q) % 1 + 1) % 1; return t < duty ? [-half + 2 * half * t / duty, 0] : (u => [half - 2 * half * ease(0, 1, u), Math.sin(u * Math.PI) * (0.03 + 0.04 * run) * K * going])((t - duty) / (1 - duty)); };
      const lead = s * 0.05 * run, [fz, fy] = phase(f0 + (0.5 - f0) * run + lead), [bz, by] = phase(h0 - h0 * run + lead);
      { const shoulder = from(FRONT[0], CHEST, ch, chest); shoulder[1] += fz * 0.25; const paw = [FRONT[2][0] - shape.sole.front * H + fy + 0.15 * H * held, FRONT[2][1] + fz - 0.01 * K * going + SIT.front * H * S - 0.05 * H * held], tall = clamp((len(shoulder, paw) + 0.002) / (FA + FB), 1, 1.22), [el, wr] = reach(shoulder, paw, FA * tall, FB * tall, -1), a = dir(shoulder, el) - dir(FRONT[0], FRONT[1]), b = dir(el, wr) - dir(FRONT[1], FRONT[2]), w = fy * 14 / K - Math.max(0, fz) * 2.5 / K; bones['fa' + k].position.z = FRONT[0][1] - CHEST[1] + fz * 0.25; turn('fa' + k, a, ch); turn('fb' + k, b, a); turn('fc' + k, w, b); bones['fa' + k].scale.y = tall; }
      { const hip = from(BACK[0], HIP, hp, hips), flat = -by * 7 / K - Math.max(0, bz) * 4 / K + lay * S, foot = [BACK[3][0] - shape.sole.back * H + by + 0.015 * H * S + 0.13 * H * held, BACK[3][1] + bz + 0.036 * K * going + SIT.back * H * S - 0.1 * H * held], [oy, oz] = spin(HC, flat), hock = [foot[0] + oy, foot[1] + oz], [kn, hk] = reach(hip, hock, HA, HB, 1), a = dir(hip, kn) - dir(BACK[0], BACK[1]), b = dir(kn, hk) - dir(BACK[1], BACK[2]); turn('ba' + k, a, hp); turn('bb' + k, b, a); turn('bc' + k, flat, b); bones['ba' + k].rotation.z = s * 0.2 * S; }
    }
    // walking, the neck reaches forward and the face stays level
    const neck = SIT.neck * S - walk * 0.62 - run * 0.7 - sniff * (1.45 + 0.05 * Math.sin(clock * 5)); turn('neck', neck, ch); bones.neck.rotation.y = -c.look * 0.4; turn('head', -walk * 0.04 - run * 0.1 - sniff * (0.72 + 0.06 * Math.sin(clock * 11)) + (c.say > 0 ? 0.16 : 0) + Math.sin(T * 2) * 0.025 * going, neck); bones.head.rotation.y = -c.look * 0.6;
    // the tail trails in a curve with its tip up, or is carried high, as the cat feels; running, it streams out behind
    qa.copy(bones.hips.quaternion).invert(); const mood = ease(-0.25, 0.25, Math.sin(clock * 0.21)) * (1 - run) * (1 - sniff) * (1 - S) * (1 - held);
    for (let i = 0; i < 4; i++) { const up = TRAIL[i] + (HIGH[i] - TRAIL[i]) * mood + (STREAM[i] - TRAIL[i]) * run + (ROUND[i] - TRAIL[i]) * S + (HANG[i] - TRAIL[i]) * held, side = 0.16 * Math.sin(clock * 1.3 - i * 0.8) * (i + 1) * 0.5 * (1 - S * 0.7) + S * i * 0.45; want.set(Math.sin(side), Math.cos(up) * Math.cos(side), Math.sin(up) * Math.cos(side)); qb.setFromUnitVectors(along[i], want); bones['tail' + i].quaternion.copy(qa).multiply(qb); qa.copy(qb).invert(); }
  } };
}
const STRIDE = { walk: 0.4, run: 1.25 }, TRAIL = [2.2, 2.1, 1.75, 1.2], HIGH = [1.35, 0.75, 0.25, -0.2], HANG = [2.35, 2.75, 2.95, 2.6], STREAM = [1.75, 1.8, 1.65, 1.35], SIT = { drop: 0.27, along: -0.06, hips: 0.72, neck: 0.12, front: 0.1, back: -0.17 }; // metres for a cat with K = 1; which way the pieces of the tail point
