// The moves of the grown-up, on foot: what every joint does in each, and the face that goes with it. No rendering here, so it can be tested in Node.
import * as THREE from 'three';
import { wear } from './man.js';
import { FIST } from './man/stand.js';
import { newPose, recorded, sample, secondsOf } from './motion.js';

const { PI, sin, cos, min, max, abs } = Math, clamp = (v, a = 0, b = 1) => min(b, max(a, v)), ease = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
// Turns, in radians. He faces -z. x: arms and thighs forwards (+), shins bend back (-), the trunk leans forwards (-), the head looks down (-). y: to his left (+). z: the right arm or leg outwards (+), the left one outwards (-).
// `feet` planted: each foot stays flat on the ground whatever the leg does. `air`: how high above the ground his lowest point is. `turn`: the whole body.
// Recorded movements (src/motion.js). fist: how far the fingers close; loop: starts over; air: how high he goes on top of what was recorded.
const TAKEN = { idle: { loop: true }, stand: { loop: true, fist: FIST }, jump: { air: t => { const f = clamp(t / 1.12); return 1.9 * f * (1 - f); } }, roll: { fist: 0.9 }, punch: { fist: 1.5 }, kick: { fist: 1.5 }, sword: { fist: 1.5 }, charleston: { loop: true }, groove: { loop: true }, moonwalk: { loop: true }, backflip: { fist: 0.6 }, greet: {}, zombie: { loop: true }, crash: {} };
const pair = (n, x, y = 0, z = 0) => ({ [n + 'L']: [x, -y, -z], [n + 'R']: [x, y, z] }), breathe = t => 0.018 * sin(t * 2.1);
const POSE = {
  celebrate: t => { const b = abs(sin(t * 5.2)); return { chest: [0.1, 0.06 * sin(t * 2.6), 0], head: [0.16, 0, 0.07 * sin(t * 5.2)], hips: [0, 0, 0], ...pair('arm', 0.55 + 0.1 * b, 0, 2.25 + 0.14 * b), ...pair('fore', 0.3 + 0.25 * b, 0, -0.35), ...pair('hand', -0.2), ...pair('grip', 0, 0, -1.4), ...pair('thigh', 0.18 + 0.22 * b, 0, 0.2), ...pair('shin', -0.36 - 0.44 * b) }; },
  rest: t => ({ hips: [0, 0, PI / 2], body: true, chest: [-0.2 + 0.02 * sin(t * 1.4), 0, 0.05], head: [-0.12, 0, 0.22], armR: [1.05, 0, -0.5], foreR: [1.1, 0, -0.35], armL: [1.35, 0, 0.1], foreL: [1.75, 0, 0.35], thighR: [0.95, 0, -0.12], shinR: [-1.2, 0, 0], thighL: [0.55, 0, 0], shinL: [-0.95, 0, 0], ...pair('foot', -0.35), loose: 1}),
  back: t => ({ hips: [0, 0.16, 0], chest: [0.02, 0.55, 0], head: [0.04, 0.85 + 0.06 * sin(t * 1.1), 0], ...pair('arm', 0.04, 0, 0.13), ...pair('fore', 0.18), thighL: [-0.14, 0, -0.05], thighR: [0.2, 0, 0.05], shinL: [-0.08, 0, 0], shinR: [-0.1, 0, 0] }),
  snipe: t => ({ hips: [-0.06, 0, 0], chest: [-0.12 + breathe(t), 0, 0], head: [-0.04, 0, 0.05], thighR: [-0.12, 0, 0.1], shinR: [-1.33, 0, 0], footR: [-0.82, 0, 0], thighL: [1.5, 0, -0.14], shinL: [-1.52, 0, 0], armR: [1.2, 0, -0.1], foreR: [0.55, 0, -0.35], armL: [1.15, 0, 0.3], foreL: [0.55, 0, 0.3], ...pair('grip', 0, 0, -0.9) }),
  shoot: t => ({ chest: [-0.1 + breathe(t), 0, 0], head: [0.02, 0, 0.05], ...pair('thigh', 0.2, 0, 0.24), ...pair('shin', -0.34), armR: [1.22, 0, -0.12], foreR: [0.45, 0, -0.35], armL: [1.15, 0, 0.3], foreL: [0.5, 0, 0.3], ...pair('grip', 0, 0, -0.9) }),
  ready: t => { const b = sin(t * 5); return { hips: [0, -0.22, 0], chest: [-0.16, -0.12 + 0.05 * sin(t * 2.5), 0], head: [0.06, 0.32, 0], armL: [0.95 + 0.05 * b, 0, -0.18], foreL: [1.75, 0, 0.3], armR: [0.75 - 0.05 * b, 0, 0.16], foreR: [2.0, 0, -0.35], ...pair('grip', 0, 0, -1.5), thighL: [0.42 + 0.04 * b, 0, -0.26], shinL: [-0.52 - 0.08 * b, 0, 0], thighR: [0.12 + 0.04 * b, 0, 0.26], shinR: [-0.55 - 0.08 * b, 0, 0] }; },
  crouch: t => ({ hips: [-0.35, 0, 0], chest: [-0.35 + breathe(t), 0, 0], head: [0.5, 0.35 * sin(t * 0.9), 0], thighL: [1.75, 0, -0.32], shinL: [-1.95, 0, 0], thighR: [1.25, 0, 0.3], shinR: [-2.05, 0, 0], footR: [-0.35, 0, 0], armL: [0.75, 0, -0.55], foreL: [0.4, 0, 0], armR: [0.35, 0, 0.45], foreR: [0.35, 0, 0] }),
  cover: t => ({ hips: [0.06, 0, 0], chest: [0.05 + breathe(t), 0.1, 0], head: [-0.05, -1.0 + 0.12 * sin(t * 1.3), 0], ...pair('thigh', 0.4, 0, 0.22), ...pair('shin', -0.46), armL: [-0.28, 0, -0.42], foreL: [0.12, 0, 0], armR: [-0.28, 0, 0.55], foreR: [0.15, 0, 0], ...pair('hand', -0.5) }),
  climb: t => { const a = sin(t * 3.4), b = -a; return { hips: [-0.06, 0, 0.04 * a], chest: [-0.02, 0.06 * a, 0], head: [0.42, 0, 0], armL: [2.15 + 0.45 * a, 0, 0.05], foreL: [0.75 - 0.45 * a, 0, 0], armR: [2.15 + 0.45 * b, 0, -0.05], foreR: [0.75 - 0.45 * b, 0, 0], ...pair('grip', 0, 0, -1.2), thighL: [0.8 + 0.65 * b, 0, -0.1], shinL: [-1.05 - 0.6 * b, 0, 0], thighR: [0.8 + 0.65 * a, 0, 0.1], shinR: [-1.05 - 0.6 * a, 0, 0], air: 0.16 }; },
  stumble: t => { const k = ease(0, 0.12, t) * (1 - 0.35 * ease(0.5, 1.2, t)); return { hips: [0.1 * k, -0.2 * k, 0.1 * k], chest: [0.3 * k, -0.25 * k, 0.12 * k], head: [0.22 * k, 0.2 * k, 0.22 * k], armR: [0.42 * k, 0, -0.12 * k], foreR: [1.95 * k, 0, -0.95 * k], armL: [-0.1 * k, 0, -0.75 * k], foreL: [0.5 * k, 0, 0], thighL: [0.6 * k, 0, -0.2 * k], shinL: [-0.55 * k, 0, 0], thighR: [-0.12 * k, 0, 0.12 * k], shinR: [-0.3 * k, 0, 0] }; },
  swim: t => { const a = sin(t * 2.4), glide = 0.5 + 0.5 * cos(t * 2.4), kick = 0.22 * sin(t * 9); return { body: true, hips: [-1.42, 0, 0.05 * a], chest: [0.12, 0, 0], head: [0.85, 0, 0], ...pair('arm', 1.55 + 1.05 * glide, 0, 1.0 - 0.8 * glide), ...pair('fore', 0.45 - 0.35 * glide), thighL: [-0.05 + kick, 0, -0.08], thighR: [-0.05 - kick, 0, 0.08], shinL: [-0.25 - 0.2 * max(0, kick * 4), 0, 0], shinR: [-0.25 + 0.2 * min(0, kick * 4), 0, 0], ...pair('foot', -1.0), air: 0.5 + 0.05 * sin(t * 2.4), loose: 1 }; },
  pick: t => ({ hips: [-0.28, 0, 0], chest: [-0.42, 0.06 * sin(t * 2), 0], head: [-0.22, 0.12 * sin(t * 1.3), 0], thighR: [0.12, 0, 0.12], shinR: [-1.52, 0, 0], footR: [-0.75, 0, 0], thighL: [1.72, 0, -0.2], shinL: [-1.5, 0, 0], armR: [1.05 + 0.12 * sin(t * 4), 0, -0.12], foreR: [0.42 + 0.2 * sin(t * 4 + 1), 0, -0.2], armL: [0.95 - 0.1 * sin(t * 4), 0, 0.02], foreL: [0.4 + 0.2 * sin(t * 4), 0, 0.15], ...pair('grip', 0, 0, -0.6) }),
  block: t => ({ chest: [-0.2 + breathe(t), 0, 0], head: [-0.22, 0, 0], armL: [1.25, 0, 0.32], foreL: [1.65, 0, 0.72], armR: [1.12, 0, -0.32], foreR: [1.75, 0, -0.72], ...pair('grip', 0, 0, -1.5), ...pair('thigh', 0.3, 0, 0.27), ...pair('shin', -0.5) }),
  throw: t => { const wind = ease(0, 0.45, t) * ease(0.72, 0.55, t), go = ease(0.52, 0.72, t) * ease(1.5, 1.05, t); return { hips: [-0.08 * go, -0.4 * wind + 0.25 * go, 0], chest: [0.12 * wind - 0.3 * go, -0.55 * wind + 0.45 * go, 0], head: [0.05, 0.85 * wind - 0.6 * go, 0], armR: [0.25 * wind + 1.55 * go, 0, 1.4 * wind + 0.15 * go + 0.1], foreR: [1.75 * wind + 0.2 * go + 0.1, 0, 0], gripR: [0, 0, -1.4 * wind], armL: [1.15 * wind - 0.2 * go, 0, -0.7 * wind - 0.2], foreL: [0.25 * wind + 0.5 * go, 0, 0], thighL: [0.5 * wind + 0.45 * go, 0, -0.16], shinL: [-0.4 * wind - 0.4 * go, 0, 0], thighR: [-0.1 * wind - 0.35 * go, 0, 0.16], shinR: [-0.35 * wind - 0.25 * go, 0, 0] }; },
};
export const MOVES = [
  { id: 'jump', label: 'Jump', face: 'joyful', len: 1.6 }, { id: 'greet', label: 'Greet', face: 'smile', len: 4.9 }, { id: 'celebrate', label: 'Happy', face: 'joyful', hold: true }, { id: 'idle', label: 'Stand straight', hold: true }, { id: 'back', label: 'Look back', face: 'smile', hold: true }, { id: 'rest', label: 'Sleep', face: 'asleep', hold: true },
  { id: 'shoot', label: 'Shooting', face: 'neutral', hold: true }, { id: 'snipe', label: 'Sniping', face: 'neutral', hold: true }, { id: 'ready', label: 'Combat ready', face: 'angry', hold: true }, { id: 'block', label: 'Block', face: 'angry', hold: true }, { id: 'throw', label: 'Throw', face: 'neutral', len: 1.5 },
  { id: 'charleston', label: 'Charleston', face: 'joyful', hold: true }, { id: 'groove', label: 'Body roll', face: 'smug', hold: true }, { id: 'moonwalk', label: 'Moonwalk', face: 'smug', hold: true }, { id: 'zombie', label: 'Zombie', face: 'exhausted', hold: true },
  { id: 'backflip', label: 'Backflip', face: 'joyful', len: 2.5 }, { id: 'roll', label: 'Roll', face: 'neutral', len: 1.8 }, { id: 'punch', label: 'Punch', face: 'angry', len: 1.2 }, { id: 'kick', label: 'Kick', face: 'angry', len: 1.3 }, { id: 'sword', label: 'Sword moves', face: 'angry', len: 2.95 },
  { id: 'crouch', label: 'Crouch', face: 'neutral', hold: true }, { id: 'cover', label: 'Take cover', face: 'terrified', hold: true }, { id: 'pick', label: 'Search', face: 'neutral', hold: true }, { id: 'climb', label: 'Climb', face: 'exhausted', hold: true }, { id: 'swim', label: 'Swim', face: 'neutral', hold: true },
  { id: 'stumble', label: 'Take damage', face: 'terrified', len: 1.4 }, { id: 'crash', label: 'Fall down', face: 'surprised', hold: true },
];
// the places that can touch the ground, by bone: [y, z, how thick]
const TOUCH = { hips: [[0, 0.02, 0.16]], chest: [[0.2, 0, 0.17]], head: [[0.12, -0.02, 0.1]], shin: [[0, -0.03, 0.055]], fore: [[0, 0, 0.05]], hand: [[-0.09, 0, 0.03]] };
const BAG = [[0.02, 0.27], [0.4, 0.2]]; // his backpack, for when he is on his back: [y, z], from the chest
const M = new THREE.Matrix4(), E = new THREE.Euler(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), UP = new THREE.Quaternion(); let scratch;
// Bends him into a move, on top of what he was doing. t: seconds since it began; k: 0 to 1, how much of it.
export function poseMan(man, id, t, k = 1) {
  if (id === 'idle' && man.look?.sex !== 1) id = 'stand'; const f = POSE[id], { bones: b, rig } = man, r = TAKEN[id]; if (!(f || r && recorded(id)) || k <= 0) return; const J = rig.J;
  if (r) { const u = t / secondsOf(id), was = b.hips.position.y; man.pack(true); man.take(sample(id, r.loop ? u - Math.floor(u) : u, scratch ??= newPose()), k, r.fist ?? 0.22); const at = b.hips.position, y = J.hips.y + scratch.hips.y; at.y = y; const low = min(lowest(man), ...BAG.map(([h, z]) => b.chest.localToWorld(P.set(0, h, z)).applyMatrix4(M).y)), air = r.air?.(t) ?? 0; at.y = mix(was, y + max(0, -low) + air, k); return; } // never into the ground
  const p = f(t);
  for (const n in b) { const [x, y, z] = p[n] ?? [0, 0, 0]; b[n].quaternion.slerp(Q.setFromEuler(E.set(x, y, z, n === 'hips' || n === 'chest' || n === 'head' ? 'YXZ' : 'XYZ')), k); }
  if (!p.body) for (const s of 'LR') if (!p['foot' + s]) { // flat on the ground, or hanging down a little in the air
    UP.copy(b.hips.quaternion).multiply(b['thigh' + s].quaternion).multiply(b['shin' + s].quaternion); E.setFromQuaternion(UP, 'YXZ'); const out = E.y; Q.setFromEuler(E.set(-0.6 * (p.loose ?? 0), out, 0, 'YXZ')); b['foot' + s].quaternion.slerp(UP.invert().multiply(Q), k); }
  man.pack(!(id === 'rest' && k > 0.5)); // the backpack is off while he sleeps
  // down until something touches the ground
  const at = b.hips.position, was = at.y; at.copy(J.hips); const low = lowest(man); at.y = mix(was, J.hips.y - low + (p.air ?? 0), k);
}
function lowest(man) { // how high the lowest part of him is
  const { bones: b, rig } = man, root = man.root; root.updateWorldMatrix(true, true); let low = 9; const inv = M.copy(root.matrixWorld).invert(), see = (n, y, z, r) => { low = min(low, b[n].localToWorld(P.set(0, y, z)).applyMatrix4(inv).y - r); };
  for (const s of 'LR') for (const z of [rig.toe, rig.heel]) see('foot' + s, -rig.ground, z, 0); for (const n in TOUCH) for (const q of TOUCH[n]) for (const s of b[n] ? [''] : ['L', 'R']) see(n + s, ...q); return low;
}
export const FACES = [['smile', 'Smile'], ['neutral', 'Neutral'], ['joyful', 'Joyful'], ['angry', 'Angry'], ['surprised', 'Surprised'], ['sad', 'Sad'], ['wink', 'Wink'], ['terrified', 'Terrified'], ['disgusted', 'Disgusted'], ['smug', 'Smug'], ['exhausted', 'Exhausted']].map(([id, label]) => ({ id, label }));
const show = (man, face) => man.wear(face);
export const manKit = { MOVES, FACES, pose: poseMan, wear: show }, seatedKit = { MOVES: [], FACES, wear: show }; // on foot; on the scooter, where only the face is free
export { wear };
