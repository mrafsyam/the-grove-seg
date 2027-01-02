// The three ways the women of The Grove stand, from Raf's pictures of six angles each: hands clasped, arms down, arms crossed. Everybody has a build and clothes of her own, so the arms are worked out for each: they lie on her, not in her. No rendering here, so it can be tested in Node.
import * as THREE from 'three';
import { inside, lay, plant, turn, V } from './stance.js';

export const WAYS = ['clasped', 'down', 'crossed'];
export const another = (ways = WAYS, rand = Math.random) => ways[Math.min(ways.length - 1, Math.floor(rand() * ways.length))];
// Measured on the pictures, in metres on a leg of LEG: how her hips, chest and head are turned, how far her hips come down, where her ankles are from the middle of her hips; the rest as in stance.js
const LEG = 0.68, HIPS = turn(0, -0.126, 0), CHEST = turn(0, -0.257, 0), HEAD = turn(-0.01, -0.124, 0), DOWN = 0.012;
const ANKLE = { L: V(-0.05, 0, -0.056), R: V(0.037, 0, 0.062) }, KNEE = { L: V(-0.1, 0, -1), R: V(0.3, 0, -0.95) }, FOOT = { L: turn(0, 0.1, 0), R: turn(0, -0.6, 0) };
// Which way her arms go in each, as seen from the chest: the upper arm, the forearm and the hand
const seen = (x, y, z) => V(x, y, z).applyQuaternion(CHEST.clone().invert()), ARMS = {
  down: { L: [seen(-0.058, -0.996, 0.063), seen(0.018, -0.945, -0.325), seen(0.141, -0.974, -0.177)], R: [seen(0.012, -1, 0.029), seen(0.04, -0.961, -0.273), seen(-0.156, -0.982, -0.111)] },
  clasped: { L: [seen(-0.083, -0.993, 0.083)], R: [seen(0.033, -0.997, 0.066)] },
  crossed: { L: [seen(0.011, -0.887, -0.462), seen(0.986, 0.112, 0.06)], R: [seen(0.051, -0.905, -0.422), seen(-0.95, 0.16, -0.2)] },
};
const STEP = 0.025, P = new THREE.Vector3(), side = s => s === 'L' ? -1 : 1, main = (I, W, v) => { let k = 0; for (let j = 1; j < 4; j++) if (W.array[v * 4 + j] > W.array[v * 4 + k]) k = j; return I.array[v * 4 + k]; };

// What of her the arms can touch, from her shape at rest: how far her front comes (z, the lower the further) at a place, and how wide she is; how thick her arms are; which way her palms face
export function buildOf(geometry, names, J, n = geometry.index.count) { // n: where her backpack begins
  const pos = geometry.attributes.position, I = geometry.attributes.skinIndex, W = geometry.attributes.skinWeight, ix = geometry.index.array, front = new Map(), wide = new Map(), on = new Int8Array(pos.count), arm = { foreL: [], foreR: [], armL: [], armR: [] }, hand = { L: [], R: [] }, cell = v => Math.round(v / STEP), key = (a, b) => cell(a) * 1000 + cell(b);
  for (let v = 0; v < pos.count; v++) { const name = names[main(I, W, v)]; on[v] = /^(hips|chest|thigh)/.test(name) ? 1 : 0; if (arm[name]) arm[name].push(v); else if (/^(hand|grip)/.test(name)) hand[name.at(-1)].push(v); }
  const see = (x, y, z) => { let k = key(x, y); if (!(front.get(k) <= z)) front.set(k, z); k = key(z, y); if (!(wide.get(k) >= Math.abs(x))) wide.set(k, Math.abs(x)); }, A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
  for (let i = 0; i + 2 < Math.min(n, ix.length); i += 3) { if (!on[ix[i]] || !on[ix[i + 1]] || !on[ix[i + 2]]) continue; A.fromBufferAttribute(pos, ix[i]); B.fromBufferAttribute(pos, ix[i + 1]); C.fromBufferAttribute(pos, ix[i + 2]); const m = Math.min(12, Math.ceil(Math.max(A.distanceTo(B), B.distanceTo(C), C.distanceTo(A)) / (STEP * 0.7))); for (let a = 0; a <= m; a++) for (let b = 0; a + b <= m; b++) { P.set(0, 0, 0).addScaledVector(A, a / m).addScaledVector(B, b / m).addScaledVector(C, (m - a - b) / m); see(P.x, P.y, P.z); } }
  const thick = (name, to) => { const a = J[name], d = J[to].clone().sub(a).normalize(), r = arm[name].map(v => { P.fromBufferAttribute(pos, v).sub(a); return Math.sqrt(Math.max(0, P.lengthSq() - P.dot(d) ** 2)); }).sort((x, y) => x - y); return r.length ? r[Math.floor(r.length * 0.7)] : 0.035; };
  const palm = s => { // across the flat of the hand, towards her
    const c = V(0, 0, 0), list = hand[s]; if (!list.length) return V(-side(s), 0, 0); for (const v of list) c.add(P.fromBufferAttribute(pos, v)); c.divideScalar(list.length); let xx = 0, xy = 0, xz = 0, yy = 0, yz = 0, zz = 0; for (const v of list) { P.fromBufferAttribute(pos, v).sub(c); xx += P.x * P.x; xy += P.x * P.y; xz += P.x * P.z; yy += P.y * P.y; yz += P.y * P.z; zz += P.z * P.z; }
    const t = xx + yy + zz, u = V(1, 0.1, 0.1); for (let i = 0; i < 80; i++) u.set((t - xx) * u.x - xy * u.y - xz * u.z, -xy * u.x + (t - yy) * u.y - yz * u.z, -xz * u.x - yz * u.y + (t - zz) * u.z).normalize(); return u.multiplyScalar(u.x * side(s) > 0 ? -1 : 1); };
  const long = s => hand[s].reduce((m, v) => Math.max(m, P.fromBufferAttribute(pos, v).distanceTo(J['hand' + s])), 0) || 0.16;
  return { front: (x, y) => front.get(key(x, y)) ?? 9, wide: (y, z) => wide.get(key(z, y)) ?? 0, fore: { L: thick('foreL', 'handL'), R: thick('foreR', 'handR') }, arm: { L: thick('armL', 'foreL'), R: thick('armR', 'foreR') }, palm: { L: palm('L'), R: palm('R') }, hand: { L: long('L'), R: long('R') } };
}
const along = (a, b, n = 8) => Array.from({ length: n + 1 }, (_, i) => a.clone().lerp(b, i / n)), basis = (y, z) => { const u = y.clone().normalize(), w = z.clone().addScaledVector(u, -z.dot(u)).normalize(); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(u.clone().cross(w), u, w)); };
function apart(a, b, c, d) { let m = 9; const q = along(c, d, 12); for (const p of along(a, b, 12)) for (const r of q) m = Math.min(m, p.distanceTo(r)); return m; } // how near two stretches of arm come

// Where both arms go, seen from the chest, for somebody who stands at rest: elbow, wrist, the way the hand points and the way its palm faces
function armsOf(J, build, way) {
  const out = {}, high = J.armL.y, low = J.thighL.y, wide = (J.armR.x - J.armL.x) / 2, part = s => [J['arm' + s], J['arm' + s].distanceTo(J['fore' + s]), J['fore' + s].distanceTo(J['hand' + s])], on = (p, way, l) => p.clone().addScaledVector(way, l / way.length()), turned = (v, x, z) => v.clone().applyQuaternion(turn(x, 0, z));
  const into = (list, r) => list.reduce((m, p) => Math.abs(p.x) - r > build.wide(p.y, p.z) ? m : Math.max(m, p.z - (build.front(p.x, p.y) - r)), -9); // how deep in her front these points are, if they are not beside her
  if (way === 'clasped') { // the forearms come in and forwards, and the hands meet in the middle; of all the ways to do so, the one that keeps them on her, not in her, and nearest to where they are on the picture
    const high = J.thighL.y + 0.34 * (J.armL.y - J.thighL.y); let best = Infinity;
    for (let open = 0; open < 0.5; open += 0.05) for (let ahead = -0.35; ahead < 0.5; ahead += 0.05) for (let z = 0.2; z < 0.9; z += 0.05) {
      const both = {}; let cost = 0.06 * open + 0.03 * Math.abs(ahead);
      for (const s of 'LR') { const [from, l0, l1] = part(s), d = side(s), r = build.fore[s], elbow = on(from, turned(ARMS.clasped[s][0], ahead, d * open), l0), x = (d * Math.max(0.36 * wide, build.hand[s] * 0.5) - elbow.x) / l1, y = 1 - x * x - z * z; if (y < 0.02) { cost = Infinity; break; } const wrist = on(elbow, V(x, -Math.sqrt(y), -z), l1), hand = V(-d * 0.84, -0.5, s === 'L' ? -0.16 : 0.1);
        cost += Math.abs(build.front(wrist.x, wrist.y) - r * 0.6 - wrist.z) + 0.4 * Math.abs(wrist.y - high) + 4 * Math.max(0, into(along(elbow, wrist).slice(2), r * 0.5)) + 4 * Math.max(0, into(along(wrist, on(wrist, hand, build.hand[s])), 0.014)); both[s] = { elbow, wrist, hand, palm: V(0, -0.3, 1) }; if (cost >= best) break; }
      if (cost < best) { best = cost; Object.assign(out, both); }
    }
    return out;
  }
  for (const s of 'RL') {
    const [from, l0, l1] = part(s), d = side(s), r = build.fore[s], arm = ARMS[way][s], R = out.R;
    for (let more = 0; more < 1; more += 0.02) { // further from her, until nothing of her is in the way
      let elbow, wrist, hand, tip, palm = null, free;
      if (way === 'down') { elbow = on(from, turned(arm[0], 0, d * more), l0); wrist = on(elbow, turned(arm[1], 0, d * more), l1); hand = turned(arm[2], 0, d * more); tip = on(wrist, hand, build.hand[s]); free = [...along(elbow, wrist).slice(4).map(p => [p, r * 0.8]), ...along(wrist, tip).map(p => [p, 0.022])].every(([p, w]) => Math.abs(p.x) - w > build.wide(p.y, p.z)); }
      else { // her right forearm lies on her, the left one on top of it
        elbow = on(from, turned(arm[0], more - 0.3, 0), l0); wrist = on(elbow, arm[1], l1); hand = s === 'L' ? V(1, 0.02, 0.2) : V(-1, 0.55, 0); tip = on(wrist, hand, build.hand[s]); palm = V(0, 0, 1);
        free = into(along(elbow, wrist).slice(1), r * 0.8) < 0 && (s === 'R' || apart(elbow, wrist, R.elbow, R.wrist) > (r + build.fore.R) * 0.85 && apart(wrist, tip, R.elbow, R.wrist) > build.fore.R * 0.9 + 0.012 && apart(wrist, tip, J.armR, R.elbow) > build.arm.R * 0.9 + 0.012); }
      out[s] = { elbow, wrist, hand, palm, more }; if (free) break;
    }
  }
  if (way === 'crossed') { const { L, R } = out, to = J.armL.clone().lerp(L.elbow, 0.62); to.z -= build.arm.L + 0.014; R.hand = to.sub(R.wrist); R.hand.z = Math.min(0.02, R.hand.z); } // her right hand on her left arm
  return out;
}
// How she stands. way: one of WAYS; arms: the sides whose arm hangs free
export function herStance(J, build, way, arms = 'LR') {
  const q = {}, leg = J.thighL.distanceTo(J.shinL) + J.shinL.distanceTo(J.footL), size = leg / LEG, at = J.hips.clone(), mid = J.thighL.clone().add(J.thighR).multiplyScalar(0.5); at.y -= DOWN * size;
  q.hips = HIPS.clone(); q.chest = inside(HIPS, CHEST); q.head = inside(CHEST, HEAD); const to = armsOf(J, build, arms.length < 2 ? 'down' : way);
  for (const s of arms) {
    const t = to[s], a = lay(new THREE.Quaternion(), J['fore' + s].clone().sub(J['arm' + s]), t.elbow.clone().sub(J['arm' + s])), rest = J['hand' + s].clone().sub(J['fore' + s]), f = lay(a, rest, t.wrist.clone().sub(t.elbow));
    let h = lay(f, rest, t.hand); if (t.palm) h = basis(t.hand, t.palm).multiply(basis(rest, build.palm[s]).invert()); q['arm' + s] = a; q['fore' + s] = inside(a, f); q['hand' + s] = inside(f, h);
  }
  const step = s => V(mid.x, 0, mid.z).addScaledVector(ANKLE[s], size).sub(J['foot' + s]).setY(0); plant(J, q, { hips: 'hips', at, trunk: HIPS, size: 1 }, { L: step('L'), R: step('R') }, KNEE, FOOT); return { q, hips: 'hips', at, way };
}
