// The grown-up who rides the RT5: shaped by tools/sculpt-man.mjs and painted by tools/paint-man.py, with bones, seated with hands on the grips or walking.
import * as THREE from 'three';
import { assemble, clothes, geometryOf, pictures } from './person.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), url = { map: new URL('./man/man.webp', import.meta.url).href, roughnessMap: new URL('./man/man-r.webp', import.meta.url).href };
let shape, geometry, material, pics;
export async function loadMan() { const p = pictures(url); shape ??= (await import('./man/shape.js')).default; pics = await p; } // awaited before the first frame, so that he is never seen half dressed
export const manGeometry = () => geometry ??= geometryOf(shape);

// ---- posing ----
const basis = (along, side) => { const y = along.clone().normalize(), z = side.clone().addScaledVector(y, -side.dot(y)).normalize(), x = V(0, 0, 0).crossVectors(y, z); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); };
const from = (a, b, c, d) => basis(c, d).multiply(basis(a, b).invert()); // the turn that takes direction a, with b to its side, to c and d
// Where the middle joint goes so that two bones of length l0 and l1 reach from a to b, bending towards `pole`.
export function reach(a, b, l0, l1, pole) {
  const to = b.clone().sub(a), d = Math.min(to.length(), (l0 + l1) * 0.999), u = to.normalize(), side = pole.clone().addScaledVector(u, -pole.dot(u)).normalize(), c = (l0 * l0 + d * d - l1 * l1) / (2 * d); return { mid: a.clone().addScaledVector(u, c).addScaledVector(side, Math.sqrt(Math.max(0, l0 * l0 - c * c))), end: a.clone().addScaledVector(u, d) };
}
// His trouser cuffs and the hem of his shirt lag a little behind: loose.value is how far, for the left cuff, the right one and the hem.
// Everybody made with the usual material shares them; `apart` gives a man his own, for the other players.
const own = () => ({ loose: { value: V(0, 0, 0) }, mood: { value: new THREE.Vector2(0, 0) } }), shared = own();
// The faces painted beside each other in man.webp, four in a row (tools/paint-man.py)
export const FACES = ['smile', 'neutral', 'joyful', 'angry', 'surprised', 'sad', 'wink', 'terrified', 'disgusted', 'smug', 'exhausted', 'asleep'];
export function wear(face, { mood } = shared) { const i = Math.max(0, FACES.indexOf(face)); mood.value.set(i % 4 / 4, Math.floor(i / 4) / 4); }
function hang(m, { loose, mood } = shared) { const before = m.onBeforeCompile, key = m.customProgramCacheKey?.() ?? ''; m.onBeforeCompile = (s, r) => { before?.call(m, s, r); s.uniforms.uLoose = loose; s.uniforms.uMood = mood; s.vertexShader = 'uniform vec3 uLoose; uniform vec2 uMood;\n' + s.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>
  #ifdef USE_MAP
    if (uv.x < 0.25 && uv.y < 0.25) vMapUv += uMood;
  #endif`).replace('#include <begin_vertex>', `#include <begin_vertex>
  { float y = position.y, cuff = smoothstep(0.1, 0.14, y) * (1.0 - smoothstep(0.14, 0.44, y)), hem = smoothstep(0.76, 0.82, y) * (1.0 - smoothstep(0.84, 1.0, y)) * step(abs(position.x), 0.21); transformed.z += cuff * (position.x < 0.0 ? uLoose.x : uLoose.y) + hem * uLoose.z; }`); }; m.customProgramCacheKey = () => key + 'loose'; return m; }
const twin = g => { const t = new THREE.BufferGeometry(); for (const n in g.attributes) t.setAttribute(n, g.attributes[n]); t.setIndex(g.index); t.boundingSphere = g.boundingSphere; t.boundingBox = g.boundingBox; return t; }; // the same points, with its own say in how many are drawn
export function makeMan(mat, apart = false) {
  const mine = apart ? own() : shared, { loose } = mine; mat ??= apart ? hang(clothes(pics), mine) : material ??= hang(clothes(pics)); const whole = manGeometry(), g = apart ? twin(whole) : whole;
  const { root, mesh, bones, J } = assemble(shape, g, mat);
  const Q = {}, at = {}; // each bone's turn and joint, in the man's own frame
  const settle = b => { const up = shape.parents[b]; Q[b] = up ? Q[up].clone().multiply(bones[b].quaternion) : bones[b].quaternion.clone(); at[b] = up ? bones[b].position.clone().applyQuaternion(Q[up]).add(at[up]) : bones[b].position.clone(); }, aim = (b, q) => { bones[b].quaternion.copy(Q[shape.parents[b]].clone().invert().multiply(q)); settle(b); };
  const limb = (up, low, end, goal, pole, rest) => { settle(up); const a = J[low].clone().sub(J[up]), b = J[end].clone().sub(J[low]), r = reach(at[up], goal, a.length(), b.length(), pole); aim(up, from(a, rest, r.mid.clone().sub(at[up]), pole)); settle(low); aim(low, from(b, rest, r.end.clone().sub(r.mid), pole)); settle(end); };
  // Seated: hips in place, back leaning a little, hands on the grips and feet on the boards, wherever those are.
  function sit({ hips, lean, hands, feet, look = 0, turn = 0 }) { loose.value.set(0, 0, 0);
    bones.hips.position.copy(hips); bones.hips.rotation.set(0.12, 0, 0); settle('hips'); const bend = lean + 0.03 + Math.abs(turn) * 0.72; bones.chest.rotation.set(-bend - 0.12, turn * 0.8, 0); settle('chest'); bones.head.rotation.set(bend * 0.7, look - turn * 0.5, 0); // the shoulders follow the bars
    settle('head');
    for (const [s, k] of [['L', -1], ['R', 1]]) { const g = hands[k < 0 ? 0 : 1], f = feet[k < 0 ? 0 : 1];
      limb('arm' + s, 'fore' + s, 'hand' + s, V(g.x, g.y + 0.05, g.z + 0.068), V(k * 0.55, -1, 0.25), V(0, 0, 1)); aim('hand' + s, from(V(0, -1, 0), V(-k, 0, 0), V(-k * 0.06, -0.38, -1), V(-k * 0.2, -1, 0.38))); bones['grip' + s].rotation.z = -k * 1.35;
      limb('thigh' + s, 'shin' + s, 'foot' + s, f, V(k * 0.12, 1, -0.6), V(0, 0, -1)); aim('foot' + s, new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -k * 0.12, 0))); }
  }
  // Walking: `far` is how far through the stride, `much` how much of a stride it is.
  function walk(far, much, run = 0) { // run: 0 walking, 0.5 jogging, 1 running
    mesh.geometry.setDrawRange(0, Infinity); const w = Math.sin(far), c = Math.cos(far); bones.hips.position.copy(J.hips); bones.hips.position.y += much * (0.05 * run * w * w - 0.022 * (1 - Math.abs(c)) * (1 - run)); bones.hips.rotation.set(-0.04 * much - 0.12 * run, 0.06 * w * much, 0.02 * c * much, 'YXZ'); bones.chest.rotation.set(-0.02 * much, -0.13 * w * much, 0, 'YXZ'); bones.head.rotation.set(0.05 * much + 0.1 * run, 0.07 * w * much, 0, 'YXZ');
    for (const [s, k] of [['L', -1], ['R', 1]]) { const a = w * k, q = c * k, knee = 0.08 + 0.16 * run + (0.85 + 0.75 * run) * Math.max(0, q) ** 1.5; bones['thigh' + s].rotation.x = much * (a * (0.46 + 0.32 * run) + 0.07 + 0.2 * run); bones['shin' + s].rotation.x = -much * knee; bones['foot' + s].rotation.x = much * (Math.max(0, q) * 0.25 - a * 0.18 + 0.03); bones['arm' + s].rotation.set(-a * (0.42 + 0.3 * run) * much, 0, -k * 0.09); bones['fore' + s].rotation.set(0.1 + much * (0.28 + 1.15 * run - a * 0.12), 0, 0); bones['hand' + s].rotation.x = 0; bones['grip' + s].rotation.z = -k * 0.15; }
  }
  const rig = { bones, J, hips: 'hips', chest: 'chest', head: 'head', foot: 'foot', ankle: s => J['foot' + s], ground: J.footL.y, toe: -0.2, heel: 0.07, loose, leg: J.thighL.distanceTo(J.shinL) + J.shinL.distanceTo(J.footL) };
  walk(0, 0); return { wear: face => wear(face, mine), pack(on) { mesh.geometry.setDrawRange(0, on ? Infinity : shape.pack); }, root, mesh, bones, rig, sit, walk, joint: b => at[b] };
}
