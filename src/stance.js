// The way Father stands (src/man/stand.js), for the boy and the men of The Grove, who have bones and builds of their own. No rendering here, so it can be tested in Node.
import * as THREE from 'three';

export const V = (x, y, z) => new THREE.Vector3(x, y, z), turn = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, 'YXZ'));
const LEG = 0.7405; // his leg, in metres
// Measured on Father as he stands. Which way his hips, chest and head are turned, and his upper arms and forearms go; how far his hips and ankles are from where they rest; which way his knees bend, and how far each foot is turned out.
const HIPS = turn(-0.044, -0.363, 0.091), CHEST = turn(-0.013, -0.319, -0.022), HEAD = turn(-0.069, -0.181, -0.017), DOWN = V(-0.005, -0.0245, 0);
const ARM = { L: V(-0.2335, -0.9715, -0.041), R: V(0.2696, -0.9512, 0.1502) }, FORE = { L: V(-0.0665, -0.9011, -0.4285), R: V(0.2433, -0.9245, -0.2935) };
const STEP = { L: V(-0.052, 0, -0.1006), R: V(-0.0324, 0, 0.0178) }, KNEE = { L: V(-0.05, 0, -1), R: V(0.5, 0, -0.86) }, FOOT = { L: turn(0, -0.005, 0), R: turn(0, -0.775, 0) };
export const inside = (up, w) => up.clone().invert().multiply(w); // a turn, seen from the bone it hangs on
export const lay = (q, rest, way) => new THREE.Quaternion().setFromUnitVectors(rest.clone().normalize().applyQuaternion(q), way.clone().normalize()).multiply(q); // turns a bone that is turned as q on, until it goes that way
const frame = (along, ahead) => { const y = along.clone().normalize().negate(), z = ahead.clone().addScaledVector(y, -ahead.dot(y)).normalize(); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(y.clone().cross(z), y, z)); };
// Bends the legs so that both feet are flat on the ground. step: how far each ankle is from where it rests; knee: which way the knees bend; foot: how each foot is turned
export function plant(J, q, { hips, at, trunk, size }, step, bend, foot) {
  const bone = n => J[n].clone();
  for (const s of 'LR') {
    const up = bone('shin' + s).sub(J['thigh' + s]), low = bone('foot' + s).sub(J['shin' + s]), a = up.length(), b = low.length(), from = bone('thigh' + s).sub(J[hips]).applyQuaternion(trunk).add(at), way = bone('foot' + s).addScaledVector(step[s], size).sub(from), d = Math.min(way.length(), (a + b) * 0.9995), u = way.normalize(), c = (a * a + d * d - b * b) / (2 * d);
    const knee = bend[s].clone().addScaledVector(u, -bend[s].dot(u)).normalize(), one = u.clone().multiplyScalar(c).addScaledVector(knee, Math.sqrt(Math.max(0, a * a - c * c))), two = u.clone().multiplyScalar(d).sub(one), on = (rest, now) => frame(now, bend[s]).multiply(frame(rest, V(0, 0, -1)).invert()), t = on(up, one), k = on(low, two);
    q['thigh' + s] = inside(trunk, t); q['shin' + s] = inside(t, k); q['foot' + s] = inside(k, foot[s]);
  }
}
// How somebody with these joints stands. hips, chest, head: the names of those bones (chest is left out if the trunk is one bone); arms: the sides whose arm hangs free; hands: they stay more as they were to the body, whatever the forearm does
export function stanceOf(J, { hips = 'hips', chest = 'chest', head = 'head', arms = 'LR', hands = false } = {}) {
  const q = {}, bone = n => J[n].clone(), at = J[hips].clone(), trunk = chest ? HIPS : CHEST, leg = J.thighL.distanceTo(J.shinL) + J.shinL.distanceTo(J.footL), size = leg / LEG; at.addScaledVector(DOWN, size);
  q[hips] = trunk.clone(); if (chest) q[chest] = inside(HIPS, CHEST); q[head] = inside(CHEST, HEAD);
  for (const s of arms) { const a = lay(CHEST, bone('fore' + s).sub(J['arm' + s]), ARM[s]), f = lay(a, bone('hand' + s).sub(J['fore' + s]), FORE[s]); q['arm' + s] = inside(CHEST, a); q['fore' + s] = inside(a, f); if (hands) q['hand' + s] = new THREE.Quaternion().slerp(inside(f, CHEST), 0.8); }
  plant(J, q, { hips, at, trunk, size }, STEP, KNEE, FOOT);
  return { q, hips, at };
}
// k: 0 to 1, how much of it, over whatever the bones were doing
export function standAs(stance, bones, k) { for (const n in stance.q) bones[n].quaternion.slerp(stance.q[n], k); bones[stance.hips].position.lerp(stance.at, k); }
