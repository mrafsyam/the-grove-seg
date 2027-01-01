// The scoped rifle the father holds on the start screen, and how he holds it: cheek on the stock, eye behind the scope, one hand on the grip and one under the barrel.
// It is a prop, modelled here in code. It points along -z; the grip, under his right hand, is the origin. Metres.
import * as THREE from 'three';
import { Kit, loft, plate, rod } from './kit.js';
import { reach } from './man.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), EYE = V(0, 0.138, 0.13), FORE = V(0, 0.018, -0.27); // the back of the scope, and where the left hand holds
export function makeRifle() {
  const k = new Kit(), Y = 0.138, tube = (z0, z1, r, y = Y, m = 'steel', n = 28) => k.add(m, rod([0, y, z0], [0, y, z1], r, r, n));
  // stock: butt, cheek rest, grip and fore-end
  k.add('stock', plate([[0.375, 0.085], [0.38, -0.055], [0.345, -0.07], [0.19, -0.012], [0.085, 0.002], [0.055, -0.03], [0.048, -0.112], [0.004, -0.118], [-0.006, -0.02], [-0.03, 0.012], [-0.115, 0.012], [-0.13, 0.022], [-0.47, 0.034], [-0.488, 0.05], [-0.486, 0.075], [-0.1, 0.075], [0.03, 0.066], [0.1, 0.062], [0.14, 0.088]], 0.046, 0.023, 0.011));
  k.add('stock', plate([[0.33, 0.1], [0.33, 0.082], [0.16, 0.082], [0.17, 0.1]], 0.036, 0.018, 0.008)).add('rubber', plate([[0.4, 0.09], [0.402, -0.062], [0.374, -0.062], [0.372, 0.09]], 0.044, 0.022, 0.006));
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) k.add('rubber', plate([[-0.2 - i * 0.085, 0.062], [-0.2 - i * 0.085, 0.048], [-0.25 - i * 0.085, 0.048], [-0.25 - i * 0.085, 0.062]], 0.003, s * 0.0245 + (s < 0 ? 0.003 : 0), 0.001)); // slots
  // action, bolt, magazine, trigger and its guard
  k.add('steel', loft([[0.055, 0.014, 0.062, 0.092, 3], [0.03, 0.019, 0.058, 0.102, 3], [-0.18, 0.019, 0.058, 0.102, 3], [-0.2, 0.015, 0.064, 0.098, 2]], 10, 20)); k.add('steel', rod([0.015, 0.082, 0.02], [0.062, 0.062, 0.03], 0.0045)).add('rubber', new THREE.SphereGeometry(0.0105, 14, 10), { at: [0.066, 0.06, 0.031] });
  k.add('rubber', plate([[-0.045, 0.016], [-0.052, -0.062], [-0.118, -0.054], [-0.112, 0.016]], 0.028, 0.014, 0.004)).add('steel', new THREE.TorusGeometry(0.026, 0.0028, 8, 24, Math.PI), { at: [0, 0.012, -0.02], rot: [Math.PI, Math.PI / 2, 0] }).add('steel', rod([0, 0.012, -0.014], [0, -0.01, -0.021], 0.002));
  // barrel and brake
  k.add('steel', rod([0, 0.08, -0.18], [0, 0.08, -0.72], 0.0145, 0.0095, 22)); for (const z of [-0.725, -0.745, -0.765, -0.785]) tube(z + 0.007, z - 0.007, 0.0165, 0.08); tube(-0.71, -0.795, 0.0118, 0.08);
  // scope: rail, rings, tube, bells and turrets
  k.add('rubber', plate([[0.03, 0.112], [0.03, 0.1], [-0.19, 0.1], [-0.19, 0.112]], 0.021, 0.0105, 0.001)); for (const z of [-0.005, -0.145]) { tube(z + 0.011, z - 0.011, 0.0205); k.add('steel', plate([[z + 0.011, 0.128], [z + 0.011, 0.108], [z - 0.011, 0.108], [z - 0.011, 0.128]], 0.026, 0.013, 0.001)); }
  tube(0.075, -0.2, 0.0148); k.add('steel', rod([0, Y, 0.045], [0, Y, 0.075], 0.0148, 0.0215, 28)); tube(0.075, 0.12, 0.0215); tube(0.12, 0.13, 0.0225, Y, 'rubber'); k.add('steel', rod([0, Y, -0.18], [0, Y, -0.235], 0.0148, 0.027, 28)); tube(-0.235, -0.3, 0.027); tube(-0.29, -0.305, 0.0285, Y, 'rubber'); tube(-0.304, -0.3065, 0.023, Y, 'glass'); tube(0.1295, 0.1315, 0.017, Y, 'glass');
  k.add('steel', rod([0, Y, -0.075], [0, Y + 0.036, -0.075], 0.0115)).add('steel', rod([0, Y, -0.075], [0.034, Y, -0.075], 0.0115)).add('steel', rod([0, Y, -0.075], [-0.032, Y, -0.075], 0.0125));
  const std = (color, roughness, metalness) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
  return k.build({ stock: std('#2d312b', 0.62, 0), rubber: std('#121314', 0.8, 0), steel: std('#1b1d1f', 0.42, 0.55), glass: new THREE.MeshPhysicalMaterial({ color: '#182a4a', roughness: 0.05, metalness: 0.2, clearcoat: 1 }) });
}

const basis = (along, side) => { const y = along.clone().normalize(), z = side.clone().addScaledVector(y, -side.dot(y)).normalize(); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(y.clone().cross(z), y, z)); }, turn = (a, b, c, d) => basis(c, d).multiply(basis(a, b).invert());
// Down on his right knee and sitting low, almost on the heel, with the left knee up beside him: the way he waits on the start screen. Points in metres, facing -z, x to his right.
const SIT = { hips: [0.02, 0.455, 0.05], tilt: [-0.06, 0.1, 0], R: { knee: [0.17, 0.05, -0.12], pole: [0.5, -0.2, -1], ankle: [0.1, 0.125, 0.21], foot: [-1.15, 0.2, 0] }, L: { knee: [-0.36, 0.44, -0.25], pole: [-0.6, 1, -0.6], ankle: [-0.35, 0.104, -0.27], foot: [0, 0.75, 0] } };
export function kneel({ root, bones: b, rig: { J } }, t = 0) {
  for (const n in b) b[n].quaternion.identity(); const W = {}, v = p => V(...p), rest = V(0, 0, -1), hips = b.hips; hips.position.copy(v(SIT.hips)); W.hips = hips.quaternion.setFromEuler(new THREE.Euler(...SIT.tilt, 'YXZ')).clone(); b.chest.rotation.x = 0.012 * Math.sin(t * 2.1);
  for (const s of 'RL') { const p = SIT[s], from = J['thigh' + s].clone().sub(J.hips).applyQuaternion(W.hips).add(hips.position), A = J['shin' + s].clone().sub(J['thigh' + s]), B = J['foot' + s].clone().sub(J['shin' + s]), pole = v(p.pole), r = reach(from, v(p.ankle), A.length(), B.length(), pole);
    const thigh = turn(A, rest, r.mid.clone().sub(from), pole), shin = turn(B, rest, r.end.clone().sub(r.mid), pole); b['thigh' + s].quaternion.copy(W.hips).invert().multiply(thigh); b['shin' + s].quaternion.copy(thigh).invert().multiply(shin); b['foot' + s].quaternion.copy(shin).invert().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(...p.foot, 'YXZ'))); }
}
// Call it after he has been posed. `left`: how far to the left of his hips he aims.
export function holdRifle({ root, bones: b, rig: { J, cradle } }, rifle, left = 0.7, sway = 0, down = 0) {
  const Q = {}, P = {}, quat = new THREE.Quaternion(), turnOf = n => Q[n] = b[n].getWorldQuaternion(new THREE.Quaternion()).premultiply(quat), at = n => P[n] = root.worldToLocal(b[n].getWorldPosition(V(0, 0, 0))), set = (n, up, q) => { b[n].quaternion.copy(Q[up]).invert().multiply(q); b[n].updateWorldMatrix(false, true); Q[n] = q.clone(); at(n); };
  root.updateWorldMatrix(true, true); root.getWorldQuaternion(quat).invert();
  const gun = new THREE.Quaternion().setFromEuler(new THREE.Euler(sway - down, left + sway * 0.6, 0, 'YXZ')), way = v => v.clone().applyQuaternion(gun), ahead = way(V(0, 0, -1)), right = way(V(1, 0, 0)), up = way(V(0, 1, 0));
  b.chest.rotation.set(-0.34 + sway, left * 0.35, 0.06, 'YXZ'); b.chest.updateWorldMatrix(false, true); turnOf('chest'); at('head'); set('head', 'chest', gun.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.36, -0.14, -0.36, 'YXZ')))); // cheek down on the stock
  const eye = root.worldToLocal(b.head.localToWorld(V(0.034, 0.118, -0.125))); rifle.quaternion.copy(gun); rifle.position.copy(eye).addScaledVector(ahead, 0.035).sub(way(EYE)); if (rifle.parent !== root) root.add(rifle);
  const spot = v => way(v).add(rifle.position);
  for (const [s, k, hold, fingers, palm, pole] of [['R', 1, V(0, -0.055, 0.025), ahead.clone().multiplyScalar(0.9).addScaledVector(up, -0.35), right.clone().negate(), right.clone().multiplyScalar(0.6).addScaledVector(up, -1)], ['L', -1, FORE, right.clone().multiplyScalar(0.75).addScaledVector(ahead, cradle?.ahead ?? 0.65), up.clone(), up.clone().multiplyScalar(-1).addScaledVector(right, -0.25)]]) {
    const wrist = spot(hold).addScaledVector(fingers.clone().normalize(), -(s === 'L' && cradle?.reach || 0.075)).addScaledVector(palm, -(s === 'L' && cradle?.palm || 0.036)), A = J['fore' + s].clone().sub(J['arm' + s]), B = J['hand' + s].clone().sub(J['fore' + s]), r = reach(at('arm' + s), wrist, A.length(), B.length(), pole), rest = V(0, 0, 1);
    set('arm' + s, 'chest', turn(A, rest, r.mid.clone().sub(P['arm' + s]), pole)); set('fore' + s, 'arm' + s, turn(B, rest, r.end.clone().sub(r.mid), pole)); set('hand' + s, 'fore' + s, turn(V(0, -1, 0), V(-k, 0, 0), fingers, palm)); b['grip' + s].rotation.set(0, 0, -k * (s === 'L' && cradle?.curl || 1.35)); // cradle: how this hand lies under the barrel
  }
}
