// The kid's face, a cartoon one: ten mouths, of which one shows at a time, and lids, brows and tears that move.
import * as THREE from 'three';
import { clamp, ease } from './sculpt.js';

export const FACES = [['neutral', 'Neutral'], ['joy', 'Joyful'], ['angry', 'Pouting'], ['wow', 'Surprised'], ['sad', 'Sad'], ['silly', 'Silly'], ['firm', 'Determined'], ['yuck', 'Disgusted'], ['sleepy', 'Sleepy'], ['scared', 'Scared']].map(([id, label]) => ({ id, label }));
// Each mouth: half its width, how far the corners sit above the middle, how high the upper lip and how low the lower lip opens, thickness of the lips; y: moved up or down.
const MOUTHS = {
  neutral: { w: 0.0165, corner: 0.0012, top: 0.0012, low: 0.0012, lip: 1 }, joy: { w: 0.0265, corner: 0.0085, top: 0.0005, low: 0.0125, lip: 0.8, teeth: 0.42, tongue: 0.35, y: -0.001 }, angry: { w: 0.0155, corner: -0.0052, top: 0.002, low: -0.0002, lip: 1.25, y: -0.0015 }, wow: { w: 0.0125, corner: 0, top: 0.0095, low: 0.0125, lip: 1, round: true, tongue: 0.3, y: -0.004 }, sad: { w: 0.0215, corner: -0.0075, top: 0.0032, low: 0.0012, lip: 1.05, y: -0.002 },
  silly: { w: 0.0225, corner: 0.006, top: 0.0005, low: 0.0095, lip: 0.8, teeth: 0.3, out: true }, firm: { w: 0.0185, corner: -0.0012, top: 0.0004, low: 0.0004, lip: 0.55 }, yuck: { w: 0.0195, corner: -0.0055, top: 0.0068, low: 0.0035, lip: 0.95, teeth: 0.55, y: -0.002 }, sleepy: { w: 0.0135, corner: 0, top: 0.0105, low: 0.0165, lip: 1, round: true, tongue: 0.4, y: -0.004 }, scared: { w: 0.0165, corner: -0.0035, top: 0.0035, low: 0.0032, lip: 1, teeth: 0.4, y: -0.001 },
};
// Lids: turned down (+) or up (-), in radians; under: the lower lid raised; tilt: the inner ends of lids and brows down (+) or up (-); brow: raised, in metres
const LOOK = {
  neutral: { lid: -0.1 }, joy: { lid: 0.1, under: 0.42, brow: 0.0035 }, angry: { lid: 0.24, under: 0.1, tilt: 0.36, brow: -0.0042 }, wow: { lid: -0.3, under: -0.12, brow: 0.0085 }, sad: { lid: 0.24, under: 0.2, tilt: -0.34, brow: 0.0015, tears: 1 },
  silly: { lid: 0.2, under: 0.36, brow: 0.0045 }, firm: { lid: 0.2, under: 0.16, tilt: 0.27, brow: -0.003 }, yuck: { lid: 0.36, under: 0.4, tilt: 0.34, brow: -0.0045 }, sleepy: { lid: 1.06, under: 0.12, brow: 0.004 }, scared: { lid: -0.16, under: 0.04, tilt: -0.36, brow: 0.0055 },
};
const IDS = Object.keys(MOUTHS);
export const FACE_BONES = ['lidL', 'lidR', 'lowL', 'lowR', 'browL', 'browR', 'tears', ...IDS.map(n => 'mouth_' + n)];
export const EYE = { x: 0.0285, y: 0.8505, r: 0.0152 }, BROW = { x: 0.029, y: 0.8785 }, MID = 0.8115;
export const faceJoints = (ez, bz, mz, drop) => { const p = (x, y, z) => [x, y - drop, z]; return [p(-EYE.x, EYE.y, ez), p(EYE.x, EYE.y, ez), p(-EYE.x, EYE.y, ez), p(EYE.x, EYE.y, ez), p(-BROW.x, BROW.y, bz), p(BROW.x, BROW.y, bz), p(0, EYE.y, ez), ...IDS.map(() => p(0, MID, mz))]; };

const geo = (P, I, C) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); return g; };
const col = hex => new THREE.Color(hex).toArray(), blendTo = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
export function buildMouths(fig, front, bone, fine) { // front(x, y): the face's surface
  const INSIDE = col('#3b1113'), TEETH = col('#f4efe4'), TONGUE = col('#d06a6c'), LIP = col('#b87a66'), nu = fine ? 26 : 16, nv = fine ? 14 : 8;
  for (const id of IDS) {
    const m = MOUTHS[id], tie = [bone('mouth_' + id)], Y = MID + (m.y ?? 0), arch = u => m.round ? Math.sqrt(Math.max(0, 1 - u * u)) : (1 - u * u) ** 0.8, bend = u => m.corner * (u * u - 0.35), upper = u => Y + bend(u) + m.top * arch(u), lower = u => Y + bend(u) - m.low * arch(u), sit = (x, y, lift) => [x, y, front(x, y) - lift];
    if (m.top + m.low > 0.004) { const P = [], C = [], I = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu * 2 - 1, v = j / nv, a = upper(u), b = lower(u), y = a + (b - a) * v; P.push(...sit(u * m.w, y, 0.0006)); // v 0 at the upper lip
      let c = INSIDE; if (m.tongue) c = blendTo(c, TONGUE, ease(1 - m.tongue - 0.1, 1 - m.tongue + 0.08, v) * ease(0.85, 0.6, Math.abs(u))); if (m.teeth) { const gap = 0.06 * Math.exp(-((((u * m.w / 0.0046 + 0.5) % 1 + 1) % 1 - 0.5) ** 2) / 0.004); c = blendTo(c, blendTo(TEETH, INSIDE, gap * 6), ease(m.teeth + 0.07, m.teeth - 0.03, v) * ease(0.95, 0.86, Math.abs(u))); } C.push(...c); }
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; I.push(a, b, c, b, d, c); } fig.put('eye', geo(P, I, C), null, tie); }
    // the lips: one tube round the opening, thin at the corners
    const n = fine ? 44 : 26, ring = fine ? 8 : 6, P = [], C = [], I = [];
    for (let i = 0; i <= n; i++) { const a = i / n * TAU, u = Math.cos(a), low = Math.sin(a) < 0, x = u * m.w, y = (low ? lower : upper)(u) + (low ? -0.0009 : 0.0007) * Math.sqrt(1 - u * u), full = 0.55 + 0.45 * Math.sqrt(1 - u * u), r = (low ? 0.0027 : 0.0021 - 0.0004 * Math.exp(-((u / 0.18) ** 2))) * full * m.lip, dx = -Math.sin(a) * m.w, dy = Math.cos(a) * (m.top + m.low + 0.004) / 2, l = Math.hypot(dx, dy) || 1, z = front(x, y);
      for (let k = 0; k < ring; k++) { const q = k / ring * TAU, out = Math.cos(q) * r, fwd = Math.sin(q) * r * 0.8; P.push(x + dy / l * out, y - dx / l * out, z - fwd - 0.0003); C.push(...blendTo(LIP, INSIDE, 0.35 * ease(0.2, -0.9, Math.cos(q)))); } }
    for (let i = 0; i < n; i++) for (let k = 0; k < ring; k++) { const a = i * ring + k, b = i * ring + (k + 1) % ring; I.push(a, b, a + ring, b, b + ring, a + ring); } fig.put('skin', geo(P, I, C), null, tie);
    if (m.out) { const T = new THREE.SphereGeometry(1, 20, 14), Q = T.attributes.position, z = front(0, Y - 0.012), K = []; for (let i = 0; i < Q.count; i++) { const x = Q.getX(i), y = Q.getY(i), q = Q.getZ(i), groove = 0.0016 * Math.exp(-((x / 0.2) ** 2)) * (q < 0 ? 1 : 0); Q.setXYZ(i, x * 0.0105 * (1 - 0.15 * y), Y - 0.0135 + y * 0.0135, z - 0.0015 + 0.004 * y + q * 0.0045 + groove); K.push(...blendTo(TONGUE, INSIDE, 0.3 * ease(0.5, 1, y) + groove * 90)); } T.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); T.computeVertexNormals(); fig.put('eye', T, null, tie); }
  }
  const drop = [1.2, 1.35, 1.5]; for (const [x, y, r] of [[0.033, 0.8345, 0.0021], [0.037, 0.824, 0.0027], [0.026, 0.829, 0.0016]]) for (const s of [-1, 1]) fig.put('eye', new THREE.SphereGeometry(r, 12, 9).scale(0.85, 1.4, 0.5).translate(s * x, y, front(x, y) - 0.0004), drop, [bone('tears')]);
}
const TAU = Math.PI * 2;

// Puts on an expression, easing over from the last one. It blinks by itself.
export function makeFace(bones, J) {
  const now = { lid: 0, under: 0, tilt: 0, brow: 0, tears: 0 }, seen = {}; let mouth = null, t = 0, id = 'neutral', next = 2.4; for (const n of IDS) seen[n] = n === 'neutral' ? 1 : 0;
  const show = () => { const shut = Math.max(0, 1 - Math.abs(t - next - 0.07) / 0.07), open = Math.max(0, 1.1 - now.lid), blink = now.lid < 0.8 ? shut * open : 0, yawn = id === 'sleepy' ? 1 + 0.12 * Math.sin(t * 1.6) : 1;
    for (const [s, d] of [['L', -1], ['R', 1]]) { bones['lid' + s].rotation.set(-now.lid - blink, 0, d * now.tilt * 0.55); bones['low' + s].rotation.set(now.under, 0, 0); const b = bones['brow' + s], p = J['brow' + s]; b.position.set(p.x - J.head.x, p.y - J.head.y + now.brow, p.z - J.head.z + now.brow * 0.12); b.rotation.set(0, 0, d * now.tilt); }
    bones.tears.scale.setScalar(Math.max(1e-4, now.tears)); bones.tears.position.y = J.tears.y - J.head.y - 0.004 * ((t * 0.5) % 1) * now.tears; for (const n of IDS) bones['mouth_' + n].scale.set(seen[n] > 0.5 ? 0.6 + 0.4 * seen[n] : 1e-4, seen[n] > 0.5 ? seen[n] * yawn : 1e-4, seen[n] > 0.5 ? 1 : 1e-4); };
  show();
  return { get id() { return id; }, wear(to, dt = 1) { id = LOOK[to] ? to : 'neutral'; t += dt; if (t > next + 0.14) next = t + 1.8 + (t * 7.3 % 1) * 3; const k = 1 - Math.exp(-dt * 13), L = LOOK[id]; for (const n in now) now[n] += ((L[n] ?? 0) - now[n]) * k;
    const out = IDS.find(n => n !== id && seen[n] > 0.5); if (out) seen[out] -= Math.min(seen[out], dt * 9); else for (const n of IDS) seen[n] = n === id ? clamp(Math.max(0.51, seen[n] + dt * 6)) : 0; show(); } };
}
