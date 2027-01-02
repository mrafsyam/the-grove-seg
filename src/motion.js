// Recorded movements for the grown-up (src/man/motion.js, written by tools/pack-moves.mjs): what his bones do at any moment. No rendering here, so it can be tested in Node.
import * as THREE from 'three';
import stand, { AT } from './man/stand.js';

let set, D; export async function loadMotion() { if (D) return; set = (await import('./man/motion.js')).default; const b = atob(set.data), a = new Uint8Array(b.length); for (let i = 0; i < a.length; i++) a[i] = b.charCodeAt(i); D = new Int16Array(a.buffer); own(); }
const A = new THREE.Quaternion(), B = new THREE.Quaternion(), P = new THREE.Vector3(), mod = x => x - Math.floor(x), mix = (a, b, t) => a + (b - a) * t;
// The way Father and the other men stand, 'stand': he sways as recorded in 'idle', around the pose in src/man/stand.js
function own() {
  const [at, n, long] = set.clips.idle, W = set.bones.length * 4 + 3, out = new Int16Array(D.length + n * W), end = D.length / W; out.set(D);
  for (let f = 0; f < n; f++) { const from = (at + f) * W, to = D.length + f * W; set.bones.forEach((name, j) => { A.fromArray(D, at * W + j * 4).normalize().invert().multiply(B.fromArray(D, from + j * 4).normalize()).premultiply(B.fromArray(stand[name])).normalize(); A.toArray().forEach((v, k) => { out[to + j * 4 + k] = Math.round(v * 32767); }); }); for (let k = 0; k < 3; k++) { const h = W - 3 + k; out[to + h] = D[from + h] - D[at * W + h] + Math.round(AT[k] * 8000); } }
  set.clips.stand = [end, n, long, null]; D = out;
}
export const recorded = id => !!set && id in set.clips, secondsOf = id => set.clips[id][2];
export const newPose = () => ({ q: Object.fromEntries(set.bones.map(b => [b, new THREE.Quaternion()])), hips: new THREE.Vector3() }); // hips: how far they are from where they rest
// The moment `u` (0 to 1) of a movement, written over `out`, or mixed into it: k is how much of it.
export function sample(id, u, out, k = 1) {
  const [at, n] = set.clips[id], W = set.bones.length * 4 + 3, f = Math.min(1, Math.max(0, u)) * (n - 1), i = Math.min(n - 2, Math.floor(f)), t = f - i, a = (at + i) * W, b = a + W;
  set.bones.forEach((name, j) => { A.fromArray(D, a + j * 4).normalize(); B.fromArray(D, b + j * 4).normalize(); A.slerp(B, t); if (k === 1) out.q[name].copy(A); else out.q[name].slerp(A, k); });
  const h = W - 3; P.set(mix(D[a + h], D[b + h], t), mix(D[a + h + 1], D[b + h + 1], t), mix(D[a + h + 2], D[b + h + 2], t)).divideScalar(8000); out.hips.lerp(P, k); return out;
}
// Standing, walking, jogging and running run into each other. far: how far through two steps, in radians, with the right leg ahead at a quarter; much: 0 standing, 1 going; run: 0, 0.5 and 1.
export function going(far, much, run, t, out, her = false, him = false) { // her: the women's walk and jog; him: the way Father and the other men stand
  const u = mod(far / (Math.PI * 2) + 0.25); sample(her ? 'walkHer' : 'walk', u, out); if (run > 0) sample(her ? 'jogHer' : 'jog', u, out, Math.min(1, run * 2)); if (run > 0.5) sample('run', u, out, run * 2 - 1);
  if (much < 1) sample(him ? 'stand' : 'idle', mod(t / secondsOf('idle')), out, 1 - much); return out;
}
// Metres for two steps, so that a foot on the ground stays where it is
export function strideOf(much, run, her = false) { const [a, b, c] = [her ? 'walkHer' : 'walk', her ? 'jogHer' : 'jog', 'run'].map(n => set.clips[n][3]); return Math.max(0.6, much * (run < 0.5 ? mix(a, b, run * 2) : mix(b, c, run * 2 - 1))); }
