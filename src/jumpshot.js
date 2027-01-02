// The jump shot, for anybody with bones: dip, set, jump and release, follow-through, landing. Seconds from the press; places in metres in the thrower's own frame (x to the right, y up, facing -z).
// What every joint does is written as a target per phase, kept as quaternions and run through smoothly. The arms are solved afterwards (two bones each), so that both hands stay on the ball
// till it goes: the right one behind and under it, the left one only beside it. No rendering here, so it can be tested in Node.
import * as THREE from 'three';
import { BALL } from './court.js';

export const RELEASE = 0.58, LAND = 0.83, DONE = 1.05; const OFF = 0.46, HOP = 0.17; // OFF: when the feet leave the ground
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), { min, max, sin, exp } = Math, clamp = v => min(1, max(0, v)), ease = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const weight = t => ease(0, 0.16, t) * (1 - ease(0.86, DONE, t)); // how much of the shot is on top of standing or walking
export const hop = t => t <= OFF || t >= LAND ? 0 : 4 * HOP * (t - OFF) * (LAND - t) / (LAND - OFF) ** 2;

// ---- what the joints do. Turns as in manmoves.js: arms and thighs forwards (+), shins back (-), trunk forwards (-); z outwards on the right ----
const AT = [0, 0.18, 0.38, 0.5, RELEASE, 0.7, LAND, 0.92, DONE];
const JOINTS = { //  ready        dip           set           leaving       release      follow       landing       absorbing     standing
  hips:   [[0],         [-0.1],       [-0.02],      [0.02],       [0.03],      [0.02],      [-0.03],      [-0.08],      [0]],
  chest:  [[0],         [-0.16],      [0.02],       [0.05],       [0.02],      [-0.05],     [-0.08],      [-0.08],      [0]],
  head:   [[0],         [0.26],       [0.12],       [0.1],        [0.12],      [0.16],      [0.16],       [0.14],       [0]],
  thighL: [[0, 0, -.07], [0.55, 0, -.1], [0.2, 0, -.09], [-0.03, 0, -.08], [-0.02, 0, -.07], [0.02, 0, -.07], [0.16, 0, -.09], [0.4, 0, -.1], [0, 0, -.07]],
  thighR: [[0.05, 0, .07], [0.66, 0, .1], [0.31, 0, .09], [0.05, 0, .08], [0.05, 0, .07], [0.1, 0, .07], [0.26, 0, .09], [0.5, 0, .1], [0.05, 0, .07]],
  shinL:  [[-0.05],     [-1.08],      [-0.46],      [-0.04],      [-0.1],      [-0.16],     [-0.34],      [-0.8],       [-0.05]],
  shinR:  [[-0.1],      [-1.14],      [-0.52],      [-0.06],      [-0.12],     [-0.18],     [-0.38],      [-0.86],      [-0.1]],
  sole:   [[0],         [0],          [-0.06],      [-0.62],      [-0.6],      [-0.42],     [-0.12],      [0],          [0]], // how far the toes point down, against the ground
};
// The ball, from the middle between the shoulders, for a grown-up, for a bigger child (those on the court of the main park) and for the Son and his like, whose arms are short and whose head is big. Out round the face on its way up
const PATH = [0, 0.18, 0.28, 0.38, 0.47, RELEASE], BALLS = {
  man: [[0.02, -0.2, -0.37], [0.07, -0.34, -0.33], [0.06, 0.1, -0.42], [0.02, 0.45, -0.22], [0.025, 0.53, -0.23], [0.05, 0.62, -0.36]],
  child: [[0.007, -0.13, -0.285], [0.04, -0.22, -0.27], [0.026, 0.115, -0.32], [0.013, 0.33, -0.22], [0.013, 0.365, -0.22], [0.02, 0.4, -0.27]],
  kid: [[0.005, -0.1, -0.22], [0.03, -0.17, -0.21], [0.02, 0.09, -0.25], [0.01, 0.31, -0.19], [0.01, 0.335, -0.19], [0.015, 0.345, -0.215]] };
// The hands: where the fingers point and where the palm looks; `along`: how far up the hand the ball touches it. It rolls off the fingertips of the right one
const HANDS = [0, 0.18, 0.28, 0.38, 0.47, RELEASE, 0.68, 0.86, DONE];
const RIGHT = [[[0, .6, -.8], [-.72, .3, -.6]], [[0, .7, -.7], [-.5, .45, -.7]], [[0, .95, -.1], [-.3, .4, -.85]], [[.08, .66, .74], [-.34, .7, -.6]], [[.06, .7, .7], [-.26, .7, -.65]], [[0, 1, -.12], [0, -.12, -1]], [[-.04, -.3, -.95], [0, -.95, .3]], [[-.04, -.42, -.9], [0, -.9, .42]], [[-.04, -.6, -.8], [0, -.8, .6]]];
const LEFT = [[[0, .5, -.85], [.85, .25, -.4]], [[0, .6, -.75], [.9, .3, -.3]], [[0, .9, -.3], [.95, .15, -.2]], [[.05, .97, .1], [.95, .05, -.3]], [[.05, .97, .1], [.96, .02, -.28]], [[0, 1, 0], [1, 0, -.2]], [[-.05, .98, -.15], [.96, 0, -.28]], [[-.1, .8, -.6], [.9, 0, -.4]], [[-.1, .2, -.95], [.9, -.3, -.2]]];
const ALONG = [[.07], [.07], [.08], [.08], [.09], [.13], [.13], [.13], [.13]];
const ELBOWS = [[.6, -1, .5], [.5, -1, .4], [.6, -1, -.3], [.95, -.45, -.75], [.9, -.45, -.8], [.5, -.7, -.8], [.25, -.9, -.5], [.3, -1, -.3], [.4, -1, .2]]; // which way the right elbow goes; the left one as in a mirror, but wider
// After the ball has gone: the wrists, from their own shoulders, in arm's lengths. The right arm stays up, the left one comes away to its side
const AFTER = [RELEASE, 0.68, 0.86, DONE], UPHELD = [[-.12, .9, -.36], [-.06, .88, -.44], [-.05, .8, -.54], [-.05, .62, -.66]], ASIDE = [[.1, .88, -.4], [-.16, .72, -.42], [-.28, .38, -.55], [-.25, .15, -.65]];

const E = new THREE.Euler(), turn = a => new THREE.Quaternion().setFromEuler(E.set(a[0], a[1] ?? 0, a[2] ?? 0, 'XYZ')).toArray();
// The turn that takes the directions a, with b beside it, to c and d
const M = new THREE.Matrix4(), X = V(), Y = V(), Z = V(), basis = (along, side) => { Y.copy(along).normalize(); Z.copy(side).addScaledVector(Y, -side.dot(Y)).normalize(); X.crossVectors(Y, Z); return new THREE.Quaternion().setFromRotationMatrix(M.makeBasis(X, Y, Z)); }, from = (a, b, c, d) => basis(c, d).multiply(basis(a, b).invert());
// A curve through the targets, without stopping at any or going past one
function track(at, rows, turns = false) {
  for (let i = 1; turns && i < rows.length; i++) if (rows[i].reduce((s, v, j) => s + v * rows[i - 1][j], 0) < 0) rows[i] = rows[i].map(v => -v);
  const slope = rows.map((r, i) => r.map((v, j) => { if (!i || i === rows.length - 1) return 0; const a = (v - rows[i - 1][j]) / (at[i] - at[i - 1]), b = (rows[i + 1][j] - v) / (at[i + 1] - at[i]); return a * b <= 0 ? 0 : 2 * a * b / (a + b); }));
  return t => { t = min(at.at(-1), max(at[0], t)); let i = 0; while (i < at.length - 2 && t > at[i + 1]) i++; const d = at[i + 1] - at[i], u = (t - at[i]) / d, w = u * u, c = w * u; return rows[i].map((v, j) => v * (2 * c - 3 * w + 1) + rows[i + 1][j] * (3 * w - 2 * c) + d * (slope[i][j] * (c - 2 * w + u) + slope[i + 1][j] * (c - w))); };
}
const quats = (at, rows) => { const f = track(at, rows, true); return t => new THREE.Quaternion().fromArray(f(t)).normalize(); }, places = (at, rows) => { const f = track(at, rows); return t => V(...f(t)); };
const joint = Object.fromEntries(Object.entries(JOINTS).map(([n, rows]) => [n, quats(AT, rows.map(turn))])), DOWN = V(0, -1, 0);
const hand = { R: quats(HANDS, RIGHT.map(([f, m]) => from(DOWN, V(-1, 0, 0), V(...f), V(...m)).toArray())), L: quats(HANDS, LEFT.map(([f, m]) => from(DOWN, V(1, 0, 0), V(...f), V(...m)).toArray())) };
const way = { man: places(PATH, BALLS.man), child: places(PATH, BALLS.child), kid: places(PATH, BALLS.kid) }, along = track(HANDS, ALONG), elbow = places(HANDS, ELBOWS), after = { R: places(AFTER, UPHELD), L: places(AFTER, ASIDE) };
const snap = t => t < RELEASE ? 0 : 0.3 * exp(-(t - RELEASE) * 22) * sin((t - RELEASE) * 70); // the wrist springs a little as the ball leaves it

// Bends a body into the shot, on top of what it was doing. kid: true for the Son and his like, 'child' for a bigger child. t: seconds since the press, 0 while the ball is only held. Returns where the ball is, and how high the jump is. Everything in the frame of body.person
export function shootPose({ person, bones: b, rig }, t, kid = false) {
  const J = rig.J, k = weight(t), tall = person.scale.y, hips = b[rig.hips], trunk = b.chest ?? hips, inv = new THREE.Quaternion(), flip = new THREE.Matrix4(), feet = ['L', 'R'];
  const fresh = () => { person.updateWorldMatrix(true, true); inv.copy(person.getWorldQuaternion(new THREE.Quaternion())).invert(); flip.copy(person.matrixWorld).invert(); }, turned = o => inv.clone().multiply(o.getWorldQuaternion(new THREE.Quaternion())), place = o => o.getWorldPosition(V()).applyMatrix4(flip);
  if (k > 0) { // legs, trunk and head
    const lean = joint.hips(t); hips.quaternion.slerp(b.chest ? lean : lean.multiply(joint.chest(t)), k); if (b.chest) b.chest.quaternion.slerp(joint.chest(t), k); b.head.quaternion.slerp(joint.head(t), k);
    for (const s of feet) { b['thigh' + s].quaternion.slerp(joint['thigh' + s](t), k); b['shin' + s].quaternion.slerp(joint['shin' + s](t), k); const up = hips.quaternion.clone().multiply(b['thigh' + s].quaternion).multiply(b['shin' + s].quaternion), flat = joint.sole(t); E.setFromQuaternion(up, 'YXZ'); flat.premultiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), E.y)); b['foot' + s].quaternion.slerp(up.invert().multiply(flat), k); }
    fresh(); let low = 9; for (const s of feet) for (const z of [rig.toe, rig.heel]) low = min(low, b['foot' + s].localToWorld(V(0, -rig.ground, z)).applyMatrix4(flip).y); hips.position.y -= low * k; // as low as the legs let it, with a foot on the ground
  }
  fresh(); const left = place(b.armL), right = place(b.armR), mid = left.clone().add(right).multiplyScalar(0.5), ball = way[kid === 'child' ? kid : kid ? 'kid' : 'man'](t).add(mid), hold = 1 - ease(RELEASE, RELEASE + 0.07, t), keep = 1 - ease(0.8, DONE, t), wide = kid === 'child' ? 0.75 : kid ? 0.55 : 1, r = BALL / tall + (kid ? 0.008 : 0.018);
  for (const [s, d, shoulder] of [['L', -1, left], ['R', 1, right]]) {
    const A = b['arm' + s], F = b['fore' + s], H = b['hand' + s], a = J['fore' + s].clone().sub(J['arm' + s]), f = J['hand' + s].clone().sub(J['fore' + s]), l0 = a.length(), l1 = f.length(), was = [A, F, H].map(o => o.quaternion.clone());
    const q = hand[s](t); if (d > 0) q.premultiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), -snap(t))); const fingers = V(0, -1, 0).applyQuaternion(q), palm = V(-d, 0, 0).applyQuaternion(q), on = ball.clone().addScaledVector(palm, -r).addScaledVector(fingers, -along(t)[0] * wide);
    const goal = on.lerp(after[s](t).multiplyScalar((l0 + l1) * 0.99).add(shoulder), t < RELEASE ? 0 : 1 - hold), pole = elbow(t); if (d < 0) pole.x *= -1.15;
    const to = goal.sub(shoulder), far = min(to.length(), (l0 + l1) * 0.995), u = to.normalize(), c = (l0 * l0 + far * far - l1 * l1) / (2 * far), side = pole.addScaledVector(u, -pole.dot(u)).normalize(), out = Math.sqrt(max(0, l0 * l0 - c * c)), upper = u.clone().multiplyScalar(c).addScaledVector(side, out), lower = u.clone().multiplyScalar(far).sub(upper), BACK = V(0, 0, 1);
    const qa = from(a, BACK, upper, side), qf = from(f, BACK, lower, side), axis = f.normalize(), twist = qf.clone().invert().multiply(q), p = axis.x * twist.x + axis.y * twist.y + axis.z * twist.z, roll = new THREE.Quaternion(axis.x * p, axis.y * p, axis.z * p, twist.w); if (roll.lengthSq() > 1e-6) { roll.normalize(); if (roll.w < 0) roll.set(-roll.x, -roll.y, -roll.z, -roll.w); qf.multiply(new THREE.Quaternion().slerp(roll, 0.6)); } // the forearm turns along with the hand
    A.quaternion.copy(turned(A.parent).invert().multiply(qa)); F.quaternion.copy(qa.clone().invert().multiply(qf)); H.quaternion.copy(qf.clone().invert().multiply(q)); [A, F, H].forEach((o, i) => { if (keep < 1) o.quaternion.copy(was[i].slerp(o.quaternion, keep)); }); b['other' + s]?.quaternion.copy(H.quaternion);
    if (b['grip' + s]) b['grip' + s].quaternion.slerp(new THREE.Quaternion().setFromEuler(E.set(0, 0, -d * (t > RELEASE ? 0.4 : 0.3), 'XYZ')), keep);
  }
  return { ball, hop: hop(t) * (kid ? 0.6 : 1) };
}
