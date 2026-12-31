// Takes the movements out of "A-pose male character", animated (mint.gg/free-3d-models/a-pose-male-character; body by Mint, motions by Mesh2Motion, CC0)
// and turns them for the bones of the grown-up, whose body is the same one with the arms let down (tools/sculpt-man.mjs). Writes src/man/motion.js.
// Walking, jogging and sprinting get the length of stride that goes with the speeds of the game. The walk and the jog of the women are from "Anime gamer girl"
// (same makers, CC0); she holds a game controller, so the arms are those of the other walk and jog. Usage: node tools/pack-moves.mjs animated-man.glb animated-girl.glb
import fs from 'node:fs';
import * as THREE from 'three';
import shape from '../src/man/shape.js';
import { reach } from '../src/man.js';

const J = Object.fromEntries(Object.entries(shape.joints).map(([k, v]) => [k, new THREE.Vector3(...v)])), V = a => new THREE.Vector3(...a), qz = a => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), a);
function open(file) {
const raw = fs.readFileSync(file), n = raw.readUInt32LE(12), g = JSON.parse(raw.subarray(20, 20 + n)), data = raw.subarray(28 + n), SIZE = { SCALAR: 1, VEC3: 3, VEC4: 4 };
const read = i => { const a = g.accessors[i], v = g.bufferViews[a.bufferView], k = SIZE[a.type]; if (a.componentType !== 5126 && a.componentType !== 5122) throw Error('kind of number'); const short = a.componentType === 5122, w = short ? 2 : 4, step = v.byteStride ?? w * k, at = (v.byteOffset ?? 0) + (a.byteOffset ?? 0); return Array.from({ length: a.count }, (_, r) => Array.from({ length: k }, (_, c) => short ? data.readInt16LE(at + r * step + c * w) / 32767 : data.readFloatLE(at + r * step + c * w))); };
const nodes = g.nodes, up = {}; nodes.forEach((o, i) => o.children?.forEach(c => { up[c] = i; })); const id = Object.fromEntries(nodes.map((o, i) => [o.name, i]));
return { g, read, nodes, up, id, rest: V(nodes[id.Hips].translation).add(V(nodes[id.LeftUpperLeg].translation)) };
}
const FROM = { hips: 'Hips', chest: 'Chest', head: 'Head' }; for (const [s, side] of [['L', 'Left'], ['R', 'Right']]) Object.assign(FROM, { ['arm' + s]: side + 'UpperArm', ['fore' + s]: side + 'LowerArm', ['hand' + s]: side + 'Hand', ['thigh' + s]: side + 'UpperLeg', ['shin' + s]: side + 'LowerLeg', ['foot' + s]: side + 'Foot' });
const BONES = Object.keys(FROM), DOWN = { arm: 8 * Math.PI / 180, fore: 13 * Math.PI / 180, hand: 13 * Math.PI / 180 }; // how far the arms are let down, see TURN in sculpt-man.mjs
const between = (T, K, t, turn) => { let i = 0; while (i < T.length - 2 && t > T[i + 1]) i++; const u = Math.min(1, Math.max(0, (t - T[i]) / (T[i + 1] - T[i]))); return turn ? new THREE.Quaternion(...K[i]).slerp(new THREE.Quaternion(...K[i + 1]), u) : V(K[i]).lerp(V(K[i + 1]), u); };
function frame({ nodes, up, id, rest }, tracks, t) { const BIG = J.thighL.y / rest.y; // the turn of each of his bones and where his hips are, in his own frame
  const W = {}, world = i => W[i] ??= (() => { const q = tracks[i + 'rotation'] ? between(...tracks[i + 'rotation'], t, true) : new THREE.Quaternion(), p = tracks[i + 'translation'] ? between(...tracks[i + 'translation'], t) : V(nodes[i].translation ?? [0, 0, 0]); if (up[i] === undefined) return { q, p }; const o = world(up[i]); return { q: o.q.clone().multiply(q), p: p.applyQuaternion(o.q).add(o.p) }; })();
  const turn = q => new THREE.Quaternion(-q.x, q.y, -q.z, q.w), place = p => new THREE.Vector3(-p.x, p.y, -p.z).multiplyScalar(BIG), Q = {}; // he faces the other way
  for (const b of BONES) { Q[b] = turn(world(id[FROM[b]]).q); const a = DOWN[b.slice(0, -1)]; if (a) Q[b].multiply(qz(b.endsWith('R') ? a : -a)); }
  const mid = place(world(id.LeftUpperLeg).p).add(place(world(id.RightUpperLeg).p)).multiplyScalar(0.5), own = J.thighL.clone().add(J.thighR).multiplyScalar(0.5).sub(J.hips);
  return { Q, hips: mid.sub(own.applyQuaternion(Q.hips)) };
}
// Longer or shorter steps: the ankles go `wide` times as far forward and back, the hips rise and fall `bob` times as much, and the legs follow.
function restep(f, wide, bob, level) {
  f.hips.y = level + (f.hips.y - level) * bob;
  const legs = 'LR'.split('').map(s => { const T = J['thigh' + s].clone().sub(J.hips).applyQuaternion(f.Q.hips).add(f.hips), a = J['shin' + s].clone().sub(J['thigh' + s]), b = J['foot' + s].clone().sub(J['shin' + s]), knee = a.clone().applyQuaternion(f.Q['thigh' + s]), ankle = b.clone().applyQuaternion(f.Q['shin' + s]).add(knee).add(T), goal = ankle.clone(); goal.z = J.thighL.z + (goal.z - J.thighL.z) * wide; return { s, T, a, b, knee, goal }; });
  const need = Math.max(0, ...legs.map(l => { const h = Math.hypot(l.goal.x - l.T.x, l.goal.z - l.T.z), L = (l.a.length() + l.b.length()) * 0.997; return l.T.y - l.goal.y - Math.sqrt(Math.max(0, L * L - h * h)); })); f.need = need;
  f.legs = legs; return f;
}
function bend(f, drop) { f.hips.y -= drop; for (const { s, T, a, b, goal } of f.legs) { T.y -= drop; const fore = new THREE.Vector3(0, 0, -1).applyQuaternion(f.Q['shin' + s]), r = reach(T, goal, a.length(), b.length(), fore), low = r.end.clone().sub(r.mid), hi = r.mid.clone().sub(T); for (const [n, v, w] of [['thigh', a, hi], ['shin', b, low]]) { const q = f.Q[n + s], was = v.clone().applyQuaternion(q); q.premultiply(new THREE.Quaternion().setFromUnitVectors(was.normalize(), w.clone().normalize())); } } }
// name in the game: [name in the file, keep every so many frames, and for a gait: where the left foot lands (s), stride, bob]
const files = process.argv.slice(2, 4).map(open), made = {}, TAKE = { walk: ['walk', 1, 0, 1.4, 1], jog: ['jog', 1, 1 / 24, 0.75, 0.6], run: ['sprint', 1, 1 / 24, 1, 0.8], idle: ['idle-subtle', 2], jump: ['jump-2', 1], roll: ['roll', 1], punch: ['punch-cross', 1], kick: ['kick-roundhouse', 1], sword: ['sword-regular-combo', 1], charleston: ['dance-charleston', 1], groove: ['dance-body-roll', 2], moonwalk: ['moonwalk', 1], backflip: ['backflip', 1], greet: ['greeting', 2], zombie: ['zombie-walk', 1], crash: ['death-d', 1], walkHer: ['walk-female', 1, 18.5 / 24, 1.12, 1, 'walk'], jogHer: ['run-female', 1, 11 / 24, 1.1, 0.8, 'jog'] };
const clips = {}, out = []; let at = 0;
for (const [name, [from, every, start = 0, wide, bob, arms]] of Object.entries(TAKE)) {
  const file = files[arms ? 1 : 0], { g, read } = file, a = g.animations.find(q => q.name === from), tracks = {}; let secs = 0; for (const c of a.channels) { const s = a.samplers[c.sampler], T = read(s.input).map(v => v[0]); tracks[c.target.node + c.target.path] = [T, read(s.output)]; secs = Math.max(secs, T.at(-1)); }
  const count = Math.round(secs * 24 / every) + 1, F = Array.from({ length: count }, (_, i) => frame(file, tracks, wide ? (start + i / (count - 1) * secs) % secs : i / (count - 1) * secs));
  if (wide) { const level = F.reduce((s, f) => s + f.hips.y, 0) / count; F.forEach(f => restep(f, wide, bob, level)); const N = count - 1; F.forEach((f, i) => { let d = 0, w = 0; for (let k = -4; k <= 4; k++) { const e = Math.exp(-k * k / 6); d += e * Math.max(...[-1, 0, 1].map(j => F[((i + k + j) % N + N) % N].need)); w += e; } f.drop = d / w; }); F.forEach(f => bend(f, f.drop)); console.log(name, 'hips lower by up to', Math.max(...F.map(f => f.drop)).toFixed(3)); }
  if (arms) F.forEach((f, i) => { const G = made[arms], x = i / (count - 1) * (G.length - 1), a = G[Math.floor(x)], b = G[Math.ceil(x)]; for (const n of BONES) if (/^(arm|fore|hand)/.test(n)) { const of = m => m.Q.chest.clone().invert().multiply(m.Q[n]); f.Q[n] = f.Q.chest.clone().multiply(of(a).slerp(of(b), x % 1)); } }); made[name] = F;
  let long; if (wide) { // metres for two steps: how fast the foot that carries him goes back
    const feet = F.map(f => 'LR'.split('').map(s => { const p = J['thigh' + s].clone().sub(J.hips).applyQuaternion(f.Q.hips).add(f.hips).add(J['shin' + s].clone().sub(J['thigh' + s]).applyQuaternion(f.Q['thigh' + s])).add(J['foot' + s].clone().sub(J['shin' + s]).applyQuaternion(f.Q['shin' + s])); return { z: p.z, y: Math.min(...[-0.2, 0.07].map(z => new THREE.Vector3(0, -J.footL.y, z).applyQuaternion(f.Q['foot' + s]).y + p.y)) }; })), low = Math.min(...feet.flat().map(p => p.y)), v = [];
    F.forEach(f => { f.hips.y -= low; }); // the foot that carries him is on the ground
    for (let i = 1; i < count; i++) for (const k of [0, 1]) if (feet[i][k].y < low + 0.04 && [i, i - 1].every(j => feet[j][k].y <= feet[j][1 - k].y)) v.push(feet[i][k].z - feet[i - 1][k].z); v.sort((a, b) => a - b); long = +(v[Math.floor(v.length / 2)] * (count - 1)).toFixed(2); console.log(name, 'two steps', long, 'm', v.map(x => (x * (count - 1)).toFixed(1)).join(' '));
  }
  for (const f of F) { for (const b of BONES) { const p = shape.parents[b], q = p ? f.Q[p].clone().invert().multiply(f.Q[b]) : f.Q[b].clone(); out.push(...q.normalize().toArray().map(v => Math.round(v * 32767))); } out.push(...f.hips.clone().sub(J.hips).toArray().map(v => Math.round(v * 8000))); }
  clips[name] = [at, count, +secs.toFixed(4), long]; at += count;
}
fs.writeFileSync(new URL('../src/man/motion.js', import.meta.url), `// Written by tools/pack-moves.mjs\nexport default ${JSON.stringify({ bones: BONES, clips, data: Buffer.from(new Int16Array(out).buffer).toString('base64') })};\n`);
console.log(at, 'frames', fs.statSync(new URL('../src/man/motion.js', import.meta.url)).size, 'bytes');
