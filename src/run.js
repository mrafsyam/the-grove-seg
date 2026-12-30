// How everybody jogs and runs. Each foot lands, stays where it landed while the body passes over it, rolls onto the toes and pushes off;
// then the heel kicks up and the knee drives through. In between both feet are off the ground. No rendering here, so it can be tested in Node.
import * as THREE from 'three';
import { clamp } from './sculpt.js';
const TAU = Math.PI * 2, mod = x => x - Math.floor(x), mix = (a, b, t) => a + (b - a) * t, ease = t => t * t * (3 - 2 * t), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3();
// Metres for two steps. `leg`: from hip to ankle.
export const strideLength = (v, leg) => leg > 0.5 ? leg * (1.25 + 0.47 * v) : leg * (1.9 + 0.85 * v);
// Where an ankle is, seen from below the hip: ahead (+) or behind, and how high above where it stands, in leg lengths; f: 0 to 1 from one landing to the next.
const smooth = (K, u) => { let i = 0; while (i < K.length - 2 && u > K[i + 1][0]) i++; const [a, b] = [K[i], K[i + 1]], h = b[0] - a[0], t = (u - a[0]) / h, m = (j, k) => { const p = K[j - 1], q = K[j + 1]; return !p || !q ? (K[j].end ?? [0, 0])[k - 1] : (q[k] - p[k]) / (q[0] - p[0]); }; return [1, 2].map(k => (2 * t ** 3 - 3 * t * t + 1) * a[k] + (t ** 3 - 2 * t * t + t) * h * m(i, k) + (3 * t * t - 2 * t ** 3) * b[k] + (t ** 3 - t * t) * h * m(i + 1, k)); };
export function footPath(f, r, long) { // r: 0 jogging, 1 running; long: the length of two steps, in leg lengths
  const front = mix(0.25, 0.29, r), back = mix(0.42, 0.56, r), down = (front + back) / long; if (f < down) return { down: f / down, share: down, ahead: front - f * long, up: 0 };
  const u = (f - down) / (1 - down), past = -long * (1 - down), K = [[0, -back, 0], [0.2, -back - 0.12, mix(0.34, 0.52, r)], [0.42, mix(-0.2, -0.08, r), mix(0.38, 0.6, r)], [0.65, mix(0.22, 0.43, r), mix(0.26, 0.43, r)], [0.86, front + mix(0.11, 0.17, r), mix(0.09, 0.17, r)], [1, front, 0]]; K[0].end = [past * 0.5, 1.1]; K[5].end = [past * 0.5, -0.45]; const [ahead, up] = smooth(K, u); return { air: u, share: down, ahead, up: Math.max(0, up) };
}
const sole = (d) => d < 0.22 ? mix(0.16, 0, ease(d / 0.22)) : d < 0.5 ? 0 : mix(0, -0.62, ease((d - 0.5) / 0.5)); // how the foot is tipped while it is down: heel first, flat, then onto the toes
// rig: { bones, J (joints at rest), hips, chest?, head, ankle: [y, z] at rest, foot?, toe, heel: metres from the ankle, ground, leg }. k: 0 to 1, how much of this pose to use.
export function runPose(rig, far, long, r, k, { side = -1, look = 0, swing = 'LR', lean: tilt = 1 } = {}) { // side: which leg is ahead when sin(far) > 0: 1 right, -1 left
  const { bones: b, J } = rig, L = rig.leg, f0 = mod(far / TAU - 0.25), F = { R: mod(f0 + (side > 0 ? 0 : 0.5)), L: mod(f0 + (side > 0 ? 0.5 : 0)) }, at = { L: footPath(F.L, r, long / L), R: footPath(F.R, r, long / L) }, share = at.L.share;
  const beat = 2 * TAU * (F.R - share / 2), over = Math.cos(TAU * (F.R - share / 2)), twist = Math.cos(TAU * F.R), lean = mix(0.12, 0.21, r) * tilt; // over: 1 on the right foot, -1 on the left; twist: 1 with the right leg ahead
  const set = (n, x, y, z) => b[n].quaternion.slerp(Q.setFromEuler(E.set(x, y, z, 'YXZ')), k), one = !rig.chest, hip = P.set(over * L * 0.028, -L * (mix(0.055, 0.075, r) + mix(0.028, 0.04, r) * Math.cos(beat)), -L * 0.05); // lowest halfway through a step, highest in the air
  const turn = one ? new THREE.Euler(-lean, -0.13 * twist, -0.035 * over, 'YXZ') : new THREE.Euler(-lean * 0.75, 0.1 * twist, 0.05 * over, 'YXZ'), q = new THREE.Quaternion().setFromEuler(turn), hips = J[rig.hips].clone().add(hip);
  b[rig.hips].position.lerp(hips, k); b[rig.hips].quaternion.slerp(q, k); if (!one) set(rig.chest, -lean * 0.45 - 0.02 * Math.cos(beat), -mix(0.27, 0.36, r) * twist, -0.06 * over);
  set(rig.head, lean * 0.9 + 0.045 * Math.cos(beat + 0.5), (one ? 0.13 : mix(0.17, 0.26, r)) * twist - look, 0.015 * over);
  const inv = q.clone().invert(), out = { down: {} };
  for (const s of ['L', 'R']) {
    const d = s === 'R' ? 1 : -1, a = at[s], T = J['thigh' + s], S = J['shin' + s], A = rig.ankle(s), u = [S.y - T.y, S.z - T.z], w = [A.y - S.y, A.z - S.z], lu = Math.hypot(...u), lw = Math.hypot(...w), u0 = Math.atan2(-u[1], -u[0]), w0 = Math.atan2(-w[1], -w[0]); let tip = 0, x = 0, y = 0, slant = 0, rise = 0;
    for (let i = 0; i < 5; i++) { // the ankle is as high as the foot under it needs
      const goal = new THREE.Vector3(A.x * 0.45, A.y + a.up * L + rise, T.z - a.ahead * L).sub(hips).applyQuaternion(inv).sub(T.clone().sub(J[rig.hips])), g = Math.min(Math.hypot(goal.y, goal.z), (lu + lw) * 0.9985), way = Math.atan2(-goal.z, -goal.y), up = way + Math.acos(clamp((lu * lu + g * g - lw * lw) / (2 * lu * g), -1, 1)), low = way - Math.acos(clamp((lw * lw + g * g - lu * lu) / (2 * lw * g), -1, 1)); x = up - u0; y = low - w0 - x; slant = Math.atan2(goal.x, g) - Math.atan2(A.x - T.x, lu + lw);
      const shin = x + y + turn.x; if (!rig.foot) tip = shin; else if (a.down !== undefined) tip = sole(a.down); else { const m = Math.sin(Math.PI * a.air) ** 0.6; tip = mix(a.air < 0.5 ? -0.62 : 0.16, shin - 0.35, m); }
      const need = Math.max(...[rig.toe, rig.heel].map(z => -(-rig.ground * Math.cos(tip) - z * Math.sin(tip)))) - rig.ground; rise = a.down !== undefined ? need : Math.max(0, need) * Math.max(1 - a.air * 6, a.air * 6 - 5, 0);
    }
    b['thigh' + s].quaternion.slerp(Q.setFromEuler(E.set(x, 0, slant, 'XYZ')), k); b['shin' + s].quaternion.slerp(Q.setFromEuler(E.set(y, 0, 0, 'XYZ')), k); if (rig.foot) b[rig.foot + s].quaternion.slerp(Q.setFromEuler(E.set(tip - x - y - turn.x, 0, 0, 'XYZ')), k); out.down[s] = a.down !== undefined;
    if (!swing.includes(s)) continue; const go = -twist * d, wide = mix(0.52, 0.92, r); // the arm goes with the other leg: one fist beside the hip, the other up in front of the chin
    b['arm' + s].quaternion.slerp(Q.setFromEuler(E.set(mix(-0.2, -0.1, r) + wide * go, 0, d * 0.3, 'XYZ')), k); b['fore' + s].quaternion.slerp(Q.setFromEuler(E.set(mix(1.5, 1.78, r) + 0.24 * go, 0, -d * (0.5 + 0.2 * go), 'XYZ')), k);
  }
  if (rig.level) rig.level.o.position.y = mix(rig.level.o.position.y, rig.level.y, k); return out;
}
// Loose cloth trails what it hangs on: a spring that is pulled along and settles. `to`: how the leg or body moves, metres a second.
export const trail = (c, to, dt) => { for (let left = Math.min(dt, 0.1); left > 0; left -= 1 / 120) { const h = Math.min(left, 1 / 120); c.v += ((clamp(to * 0.012, -0.022, 0.022) - c.x) * 260 - c.v * 17) * h; c.x += c.v * h; } return c.x; };
// Glances to the side now and then, as you would for traffic.
export const glance = t => { const c = mod(t / 7.3) * 7.3, s = Math.floor(t / 7.3) % 2 ? 1 : -1; return c < 1.5 ? s * 0.42 * Math.sin(Math.PI * c / 1.5) ** 2 : 0; };
