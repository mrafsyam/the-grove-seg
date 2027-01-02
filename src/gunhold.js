// How everybody shoots, after Raf's two sheets: feet apart with the left one ahead, knees soft, shoulders square, both arms out in front of the face,
// the right hand on the grip and the left one wrapped round it. Works for any rig of ours, grown-up or kid. Nothing is drawn here, so it can be tested in Node.
import * as THREE from 'three';
import { reach } from './man.js';
import { KID_FIST } from './youngrider.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), BACK = V(0, 0, 1), E = new THREE.Euler(), turnOf = (x, y, z) => new THREE.Quaternion().setFromEuler(E.set(x, y, z, 'YXZ'));
const basis = (along, side) => { const y = along.clone().normalize(), z = side.clone().addScaledVector(y, -side.dot(y)).normalize(); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(y.clone().cross(z), y, z)); };
const turn = (a, b, c, d) => basis(c, d).multiply(basis(a, b).invert()); // the turn that takes direction a, with b to its side, to c and d
const inside = (up, q) => up.clone().invert().multiply(q);

// ---- legs and trunk ---- in lengths of the leg: how far the feet are from the middle, and how far ahead
const FEET = { L: { out: 0.215, ahead: 0.15, toes: 0.3 }, R: { out: 0.215, ahead: -0.1, toes: -0.36 } }, SOFT = 0.985, LEAN = { hips: -0.03, chest: -0.05 };
// k: 0 to 1, how much of it, over whatever the bones were doing
export function brace({ bones: b, rig }, k, t = 0) {
  if (k <= 0) return; const { J } = rig, hips = b[rig.hips], rest = J[rig.hips], q = turnOf(LEAN.hips + (rig.chest ? 0 : LEAN.chest), 0, 0), legs = {}; let high = 9;
  for (const s of 'LR') {
    const thigh = J['thigh' + s], shin = J['shin' + s], foot = J['foot' + s], a = thigh.distanceTo(shin), c = shin.distanceTo(foot), { out, ahead, toes } = FEET[s], d = s === 'R' ? 1 : -1;
    const from = thigh.clone().sub(rest).applyQuaternion(q), goal = V(d * out * (a + c), foot.y, foot.z - ahead * (a + c)), flat = Math.hypot(goal.x - rest.x - from.x, goal.z - rest.z - from.z); legs[s] = { a, c, from, goal, toes, thigh, shin, foot };
    high = Math.min(high, foot.y + Math.sqrt(((a + c) * SOFT) ** 2 - flat * flat) - from.y); // as high as the leg that has to reach furthest lets them
  }
  const at = V(rest.x, high, rest.z);
  for (const s of 'LR') {
    const { a, c, from, goal, toes, thigh, shin, foot } = legs[s], ahead = V(-Math.sin(toes), 0, -Math.cos(toes)), start = from.add(at), r = reach(start, goal, a, c, ahead), up = turn(shin.clone().sub(thigh), V(0, 0, -1), r.mid.clone().sub(start), ahead), low = turn(foot.clone().sub(shin), V(0, 0, -1), r.end.clone().sub(r.mid), ahead);
    b['thigh' + s].quaternion.slerp(inside(q, up), k); b['shin' + s].quaternion.slerp(inside(up, low), k); b['foot' + s].quaternion.slerp(inside(low, turnOf(0, toes, 0)), k);
  }
  hips.position.lerp(at, k); hips.quaternion.slerp(q, k); if (rig.chest) b[rig.chest].quaternion.slerp(turnOf(LEAN.chest + 0.008 * Math.sin(t * 2.1), 0, 0), k);
}

// ---- arms, hands and head ----
// A hand as it rests: which way the fingers and the thumb's side go, and where the middle of what it holds is, from the wrist
const MAN_HAND = { L: { along: V(0, -1, 0), thumb: V(0, 0, -1), hold: V(0.036, -0.075, 0) }, R: { along: V(0, -1, 0), thumb: V(0, 0, -1), hold: V(-0.036, -0.075, 0) } };
// LONG: how much of the arm's length is used; CURL: how far the fingers close; HIS: Father's are a little curled already
const LONG = 0.95, CURL = { L: 1.5, R: 1.72 }, HIS = 0.82;
// way: where it points; size: of the gun; kick: 0 to 1, recoil; k: how far it is raised. `at` becomes the place of the grip
export function aimGun(body, way, size, kick, k, at) {
  const { bones: b, rig, root } = body, kid = !b.gripR, W = {}, P = {}, hands = kid ? KID_FIST : MAN_HAND; root.updateWorldMatrix(true, true); const scale = kid ? 1 : rig.scale?.() ?? 1;
  const side = V(0, 0, 0).crossVectors(way, UP).normalize(), up = V(0, 0, 0).crossVectors(side, way), flat = V(0, 0, 0).crossVectors(UP, side), face = turn(UP, V(0, 0, -1), UP, flat), pitch = Math.asin(Math.max(-1, Math.min(1, way.y)));
  const world = n => b[n].getWorldQuaternion(new THREE.Quaternion()), set = (n, q, much = k) => { b[n].quaternion.slerp(inside(b[n].parent.getWorldQuaternion(new THREE.Quaternion()), q), much); b[n].updateWorldMatrix(false, true); }, place = n => b[n].getWorldPosition(V(0, 0, 0));
  if (rig.chest) set(rig.chest, face.clone().multiply(turnOf(LEAN.hips + LEAN.chest + pitch * 0.28, 0, 0))); // square to the target, leaning back or forwards with it
  set(rig.head, face.clone().multiply(turnOf(pitch * 0.8 - 0.05, 0, 0))); // the eyes look along the gun
  const aim = {}, spot = V(0, 0, 0), L = place('armL'), R = place('armR'), half = L.distanceTo(R) / 2, bone = (s, from, to) => rig.J[to + s].distanceTo(rig.J[from + s]) * scale, hold = {};
  // The hands: the right one behind the grip with its palm to the left; the left one from the other side, its fingers over those of the right
  hold.R = { q: turn(hands.R.along, hands.R.thumb, way.clone().multiplyScalar(0.97).addScaledVector(up, -0.12).addScaledVector(side, -0.16), up), out: V(0, 0, 0).addScaledVector(up, -1).addScaledVector(side, 0.35), off: V(0, 0, 0).addScaledVector(up, size * 0.0).addScaledVector(way, size * -0.02) };
  hold.L = { q: turn(hands.L.along, hands.L.thumb, way.clone().multiplyScalar(0.86).addScaledVector(up, -0.16).addScaledVector(side, 0.42), up), out: V(0, 0, 0).addScaledVector(up, -1).addScaledVector(side, -0.3), off: V(0, 0, 0).addScaledVector(up, size * -0.05).addScaledVector(way, size * 0.06).addScaledVector(side, size * -0.03) };
  for (const s of 'LR') aim[s] = hands[s].hold.clone().multiplyScalar(scale).applyQuaternion(hold[s].q).negate().add(hold[s].off); // from the grip to the wrist
  // As far ahead as the right arm reaches, nearly straight, with the grip in front of the chin
  const low = Math.max(pitch, -0.7), arms = flat.clone().multiplyScalar(Math.cos(low)).addScaledVector(UP, Math.sin(low)), /* straight down, only the wrists bend further: the arms stay clear of the belly */ long = (bone('R', 'arm', 'fore') + bone('R', 'fore', 'hand')) * LONG, from = L.clone().add(R).multiplyScalar(0.5), rise = long * 0.07, w = aim.R.clone().addScaledVector(up, rise).sub(R.clone().sub(from)), ahead = w.dot(arms), off2 = w.lengthSq() - ahead * ahead;
  spot.copy(from).addScaledVector(arms, Math.sqrt(Math.max(0, long * long - off2)) - ahead).addScaledVector(way, -kick * size * 0.14).addScaledVector(up, rise + kick * size * 0.05);
  for (const s of 'RL') {
    const arm = 'arm' + s, fore = 'fore' + s, hand = 'hand' + s, { J } = rig, { q, out } = hold[s], r = reach(place(arm), spot.clone().add(aim[s]), bone(s, 'arm', 'fore'), bone(s, 'fore', 'hand'), out), start = place(arm);
    const one = turn(J[fore].clone().sub(J[arm]), BACK, r.mid.clone().sub(start), out), two = turn(J[hand].clone().sub(J[fore]), BACK, r.end.clone().sub(r.mid), out); set(arm, one); set(fore, two); set(hand, q); if (b['other' + s]) set('other' + s, q);
    if (b['grip' + s]) b['grip' + s].quaternion.slerp(turnOf(0, 0, (s === 'R' ? -1 : 1) * CURL[s] * (rig.cradle ? HIS : 1)), k);
    else if (k > 0.5) { b['hand' + s].scale.setScalar(1e-3); b['other' + s].scale.setScalar(1); } // the kid closes his hands
  }
  // where the right hand now is, so that the gun is in it while it is raised too
  const holding = b.otherR ?? b.handR; holding.getWorldQuaternion(W.q = new THREE.Quaternion()); at.copy(hands.R.hold).multiplyScalar(scale).applyQuaternion(W.q).add(place('handR')).sub(hold.R.off);
}
