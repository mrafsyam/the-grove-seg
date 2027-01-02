// The scooter you ride: a lighter copy of the lobby model, with its rider, animated from the ride state.
import * as THREE from 'three';
import { runniness, wave } from './gait.js';
import { strength } from './greet.js';
import { WALK_SPEED } from './ride.js';
import { makeMan } from './man.js';
import { strideOf } from './motion.js';
const LEAN = 1.1, OPEN = new THREE.Quaternion(); // LEAN: how far the grown-up bends forward when running, against the others: 13 degrees
import { glance, runPose, strideLength, trail } from './run.js';
import { brace } from './gunhold.js';
import { Blend, has } from './moves.js';
import { manKit, seatedKit } from './manmoves.js';
import { footKit, kick, kidKit, makeKid, rideKit, walk } from './youngrider.js';
import { setDetail, studioLight } from './kit.js';
import { rt5 } from './rt5.js';
import { kidScooter } from './kidscooter.js';

const UP = new THREE.Vector3(0, 1, 0), GRIP = new THREE.Vector3(0.325, 1.096, 0.131); // the middle of a grip, from the steering axis
const SEAT = { hips: new THREE.Vector3(0, 0.895, 0.07), lean: 0.24, feet: [-1, 1].map(k => new THREE.Vector3(k * 0.2, 0.5, -0.27)) };
const KID = 0.35; // how finely the kid is sculpted here; the lobby uses 1
const PLACE = { side: { kid: -1, man: 1 } };
function onLegs(who, body, step, kid, kit) { // you, off the scooter: standing, walking, jogging or running
  const root = new THREE.Group(), feet = footShadows(kid ? 0.6 : 1), { bones, rig } = body; body.root.add(feet.root); root.add(body.root); let far = 0, much = 0, run = 0, t = 0, look = 0, firm = 0; const blend = kit && new Blend([...Object.values(bones).slice(0, kid ? 14 : undefined), body.mesh]); const cloth = [0, 1, 2].map(() => ({ x: 0, v: 0 })), was = [], at = new THREE.Vector3();
  return { root, person: body.root, bones, rig, kit, kind: 'walk', dress: body.dress, setPaint() {}, setSky() {}, setLight() {},
    pose(s, dt) {
      const v = Math.abs(s.v), ease = q => 1 - Math.exp(-dt * q); root.position.set(s.x, s.y, s.z); root.rotation.set(0, -s.h, -s.lean, 'YXZ'); t += dt; run += (runniness(v, WALK_SPEED) - run) * ease(7); much += (Math.min(1, v / (kid ? 2.2 : 2)) - much) * ease(10); look += ((s.steer ?? 0) * 0.3 + (run > 0.4 ? glance(t) : 0) - look) * ease(6);
      const k = Math.min(1, run * 2.2), r = Math.max(0, run * 2 - 1), pace = kid ? 0.45 + v * 0.36 : 0.75 + v * 0.36, long = Math.max(kid ? 0.87 : 1.37, pace + (strideLength(v, rig.leg) - pace) * k), tall = body.tall ?? 1, own = { ...rig, leg: rig.leg / tall }, two = kid ? long : strideOf(much, Math.min(run, 0.5), body.look?.sex === 1) * tall * (1 - r) + strideLength(v / tall, own.leg) * tall * r; far = (far + s.v * dt * TAU / two) % TAU;
      step(far, much, kid ? 0 : Math.min(run, 0.5), t); // the grown-up walks and jogs as recorded, and runs upright with his arms swinging, as the kid does (src/run.js)
      if (!kid && r > 0.001) { runPose(own, far, two / tall, 1, r * much, { side: PLACE.side[who], lean: LEAN }); for (const h of ['handL', 'handR']) bones[h].quaternion.slerp(OPEN, r * much); }
      if (kid && k > 0.001) runPose(rig, far, long, r, k * much, { side: PLACE.side[who], look }); else if (kid) bones.head.rotation.y -= look; else bones.head.quaternion.premultiply(GLANCE.setFromAxisAngle(UP, -look)); if (kit) { const shoots = s.move ? s.move.id === 'shoot' : !!(s.stance || s.gun), kneels = shoots && !s.move && v < 0.1 && s.stance === 'snipe' && has(kit, 'snipe'), move = s.move?.id === 'shoot' ? undefined : s.move?.id ?? (kneels ? 'snipe' : undefined); // shooting: see src/gunhold.js
        if (move) kit.pose(body, move, s.move?.t ?? t, 1); blend.step(move, dt); firm += ((shoots && !kneels && v < 0.1 ? 1 : 0) - firm) * ease(12); if (firm > 0.004) brace(body, firm, t); kit.wear?.(body, moodOf(s), dt); } feet.update(body, root); if (rig.loose && dt > 0) ['shinL', 'shinR', 'hips'].forEach((n, i) => { body.root.worldToLocal(bones[n].localToWorld(at.set(0, i < 2 ? -0.3 : 0, 0))); const z = i < 2 ? at.z : at.y; rig.loose.value.setComponent(i, trail(cloth[i], was[i] === undefined ? 0 : (was[i] - z) / dt, dt)); was[i] = z; });
      const g = strength(s.act); if (g > 0 && s.act.wave) wave(bones, 'R', g, t, s.act.high);
    } };
}
const TAU = Math.PI * 2, GLANCE = new THREE.Quaternion(), onFoot = () => { const kid = makeKid('stand', KID); return onLegs('kid', kid, (far, much, run) => walk(kid, far, much, 'stand', run), true, footKit); }, grownUp = apart => { const man = makeMan(undefined, apart); return onLegs('man', man, man.walk, false, manKit); };
// A soft dark patch under each foot that fades as the foot leaves the ground, so that you stand on the road and do not hover over it.
let blot; function footShadows(size) {
  blot ??= (() => { const n = 32, d = new Uint8Array(n * n * 4); for (let i = 0; i < n * n; i++) { const r = Math.hypot((i % n + 0.5) / n * 2 - 1, (Math.floor(i / n) + 0.5) / n * 2 - 1); d[i * 4 + 3] = 255 * Math.max(0, 1 - r) ** 1.4; } const t = new THREE.DataTexture(d, n, n); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; })();
  const root = new THREE.Group(), g = new THREE.PlaneGeometry(0.2 * size, 0.38 * size).rotateX(-Math.PI / 2), pair = ['L', 'R'].map(s => { const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: blot, transparent: true, depthWrite: false, opacity: 0, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 })); root.add(m); return { s, m }; }), p = new THREE.Vector3();
  return { root, update({ root: who, rig }) { who.updateWorldMatrix(true, true); for (const { s, m } of pair) { const b = rig.bones[rig.foot ? rig.foot + s : 'shin' + s]; if (rig.foot) p.set(0, 0, 0); else p.copy(rig.ankle(s)).sub(rig.J['shin' + s]); who.worldToLocal(b.localToWorld(p)); const up = Math.max(0, p.y - rig.ground); m.position.set(p.x, 0.012, p.z - 0.05 * size); m.material.opacity = 0.62 * Math.max(0, 1 - up / (0.16 * size)); m.scale.setScalar(1 + up * 1.5); m.visible = m.material.opacity > 0.01; } } };
}

const moodOf = s => s.move?.face ?? (s.act?.smile ? 'joy' : s.face); // what the face shows: the move's own look comes first
// apart: for another player, who has a face of their own and no beam of light
export function makeWalker(who, apart = false) { return who === 'adult' ? grownUp(apart) : onFoot(); }
export const tipped = (tip, [x, y, z, nose, over]) => { tip.position.set(x, y, z); tip.rotation.set(nose, 0, over); };
export function makeScooter(kind, paint, renderer, apart = false) {
  setDetail(0.5); let v; try { v = kind === 'kid' ? kidScooter() : rt5(); } finally { setDetail(1); } v.setPaint(paint); if (v.stand) v.stand.visible = false;
  const env = studioLight(renderer), person = new THREE.Group();
  for (const m of Object.values(v.mats)) if ('envMapIntensity' in m) { m.envMap = env; }
  v.root.traverse(o => { if (o.name === 'chrome' || o.name === 'dark') o.castShadow = false; });
  (kind === 'kid' ? v.root : v.body).add(person); let blend, kid, man, beam, push = 0, far = 0;
  if (kind === 'kid') { kid = makeKid('ride', KID); person.add(kid.root); blend = new Blend([...Object.values(kid.bones).slice(0, 14), v.tip]); }
  else { man = makeMan(undefined, apart); person.add(man.root); if (!apart) { beam = new THREE.SpotLight('#fff1d6', 0, 70, 0.5, 0.65, 1.1); beam.position.set(0, 0.95, -1.2); beam.target.position.set(0, -0.2, -14); v.root.add(beam, beam.target); } }
  const barsZ = v.bars.rotation.z;
  return { root: v.root, person, kind, kit: kid ? rideKit : seatedKit, dress: (man ?? kid).dress, setPaint: v.setPaint,
    park(on) { person.visible = !on; if (v.stand) v.stand.visible = on; if (beam) beam.visible = !on; },
    setSky(t, k) { for (const m of Object.values(v.mats)) if ('envMapIntensity' in m) { m.envMap = t; m.envMapIntensity = k; } },
    setLight(time) { if (beam) beam.intensity = time === 'night' ? 70 : 0; },
    pose(s, dt) {
      v.root.position.set(s.x, s.y, s.z); v.root.rotation.set(s.climb, -s.h, s.tilt, 'YXZ'); v.body.rotation.z = -s.lean; v.body.rotation.x += ((kind === 'kid' ? 0 : s.braking ? 0.025 : -0.012 * s.throttle) - v.body.rotation.x) * Math.min(1, dt * 8);
      for (const [w, r] of v.wheels) w.rotation.x -= s.v * dt / r;
      if (kind === 'kid') { v.bars.rotation.z = barsZ - s.steer * 0.12; v.truck.rotation.y = -s.steer * 0.12; push += ((s.throttle > 0.4 ? 1 : 0) - push) * Math.min(1, dt * 5); far += dt * (5 + Math.abs(s.v) * 0.4); if (s.move) kidKit.pose(kid, s.move.id, s.move.t); else { kick(kid, far, push); kid.bones.head.rotation.y -= s.steer * 0.25; } tipped(v.tip, kid.bike); blend.step(s.move?.id, dt); person.rotation.z = -s.lean; kidKit.wear(kid, moodOf(s), dt); }
      else { const turn = v.bars.rotation.y = -s.steer * 0.5 / (1 + Math.abs(s.v) * 0.25); if (person.visible) { seatedKit.wear(man, moodOf(s)); man.sit({ ...SEAT, turn, lean: SEAT.lean + Math.min(0.3, Math.max(0, s.v) ** 2 * 0.0011), look: -s.steer * 0.25, hands: [-1, 1].map(k => GRIP.clone().setX(k * GRIP.x).applyAxisAngle(UP, turn).add(v.bars.position)) }); } v.mats.tail.emissiveIntensity = s.braking ? 2.4 : 0.7; }
    } };
}
