// Father's moves (manmoves.js) for the kid, so that everybody has the same menu. Bones for bones: an unseen grown-up does the move, and every limb of the kid
// goes the way his goes; the kid is as high above the ground as he is, for a body this size. No rendering here, so it can be tested in Node.
import * as THREE from 'three';
import { jointsOf } from './father.js';
import { MOVES, poseMan } from './manmoves.js';

const PARENT = { hips: null, chest: 'hips', head: 'chest', thigh: 'hips', shin: 'thigh', foot: 'shin', arm: 'chest', fore: 'arm', hand: 'fore', grip: 'hand' }, NEXT = { arm: 'fore', fore: 'hand', thigh: 'shin', shin: 'foot' };
const Q = new THREE.Quaternion(), P = new THREE.Vector3(), M = new THREE.Matrix4(), inside = (up, q) => up.clone().invert().multiply(q);
let him; function ghost() { // his bones and nothing round them
  if (him) return him; const J = jointsOf(), bones = {}, root = new THREE.Group(), low = new THREE.Vector3();
  for (const n in PARENT) for (const s of J[n] ? [''] : ['L', 'R']) { const b = bones[n + s] = new THREE.Bone(), up = PARENT[n] && (J[PARENT[n]] ? PARENT[n] : PARENT[n] + s); b.position.copy(J[n + s]); if (up) { b.position.sub(J[up]); bones[up].add(b); } else root.add(b); }
  const take = ({ q, hips }, k) => { for (const b in q) bones[b].quaternion.slerp(q[b], k); bones.hips.position.lerp(low.copy(J.hips).add(hips), k); };
  return him = { root, bones, take, pack() {}, rig: { J, toe: -0.2, heel: 0.07, ground: J.footL.y } };
}
// What may touch the ground, by bone: [x, y, z from the joint, how thick]
const HIS = [['hips', 0, 0.02, 0, 0.13], ['chest', 0, 0.2, 0, 0.13], ['head', 0, 0.12, -0.02, 0.1], ...['L', 'R'].flatMap(s => [['shin' + s, 0, 0, -0.03, 0.055], ['fore' + s, 0, 0, 0, 0.05], ['hand' + s, 0, -0.09, 0, 0.03]])];
const KIDS = [['body', 0, 0, 0, 0.062], ['body', 0, 0.2, 0, 0.062], ['body', 0.06, 0.29, 0, 0.045], ['body', -0.06, 0.29, 0, 0.045], ['head', 0, 0.13, -0.01, 0.092], ...['L', 'R'].flatMap(s => [['shin' + s, 0, 0, -0.005, 0.034], ['fore' + s, 0, 0, 0, 0.03], ['hand' + s, 0, -0.03, 0, 0.022]])];
function lowest({ bones: b, rig }, touch, ground, root) {
  root.updateWorldMatrix(true, true); let low = 9; const inv = M.copy(root.matrixWorld).invert(), see = (n, x, y, z, r) => { low = Math.min(low, b[n].localToWorld(P.set(x, y, z)).applyMatrix4(inv).y - r); };
  for (const s of 'LR') for (const z of [rig.toe, rig.heel]) see('foot' + s, 0, -ground, z, 0); for (const q of touch) see(...q); return low;
}
const FISTS = new Set(['ready', 'punch', 'kick', 'sword']), SWAY = 0.7; // SWAY: his trunk is two bones and the kid's is one; how much of it follows the chest
export const fists = id => FISTS.has(id);
const taken = new Set(MOVES.map(m => m.id));
export const knows = id => taken.has(id);
// The kid does move `id`, t seconds after it began. floor: how high the ground is for the bones of the kid
export function strikeLike(kid, id, t, floor) {
  const man = ghost(), { bones: b, rig } = kid, { J } = rig, { J: K } = man.rig, W = {}; for (const n in man.bones) { man.bones[n].quaternion.identity(); } man.bones.hips.position.copy(K.hips); poseMan(man, id, t, 1); man.root.updateWorldMatrix(true, true);
  const his = n => W[n] ??= man.bones[n].getWorldQuaternion(new THREE.Quaternion()), size = (J.thighL.distanceTo(J.shinL) + J.shinL.distanceTo(J.footL)) / (K.thighL.distanceTo(K.shinL) + K.shinL.distanceTo(K.footL));
  const trunk = his('hips').clone().slerp(his('chest'), SWAY), now = { body: trunk }; b.body.quaternion.copy(trunk); b.head.quaternion.copy(inside(trunk, his('head')));
  for (const s of 'LR') {
    for (const n of ['arm', 'fore', 'thigh', 'shin']) { const to = NEXT[n] + s, a = J[to].clone().sub(J[n + s]).normalize(), c = K[to].clone().sub(K[n + s]).normalize(), q = now[n] = his(n + s).clone().multiply(Q.setFromUnitVectors(a, c)); b[n + s].quaternion.copy(inside(n === 'fore' ? now.arm : n === 'shin' ? now.thigh : trunk, q)); }
    b['foot' + s].quaternion.copy(inside(now.shin, his('foot' + s))); b['hand' + s].quaternion.copy(man.bones['hand' + s].quaternion);
  }
  const at = b.body.position, high = Math.max(0, lowest(man, HIS, K.footL.y, man.root)); at.copy(man.bones.hips.position).sub(K.hips).multiplyScalar(size).add(J.body); at.y += floor + high * size - lowest(kid, KIDS, rig.ground, kid.mesh);
}
