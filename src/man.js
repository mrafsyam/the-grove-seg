// The grown-up who rides the RT5, with bones, seated with hands on the grips or walking: the Father of src/father.js, or somebody you made yourself (src/wardrobe.js).
import * as THREE from 'three';
import { assemble, clothes, pictures } from './person.js';
import { asDrawn, bind, bodyOf, headOf, jointsOf, loadFather, skinOf } from './father.js';
import { alive } from './skin.js';
import { dye, loadWardrobe, makeLikeness, makeShape, wardrobeReady } from './wardrobe.js';
import { likeFather } from './likeness.js';
import { another, buildOf, herStance } from './herstance.js';
import { FIST } from './man/stand.js';
import { idOf, write } from './look.js';
import { still } from './bottoms.js';
import { going, loadMotion, newPose } from './motion.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), url = { map: new URL('./man/man.webp', import.meta.url).href, roughnessMap: new URL('./man/man-r.webp', import.meta.url).href };
let him, shape, pics;
export async function loadMan() { const f = loadFather(pictures); await loadMotion(); him = await f; } // awaited before the first frame, so that he is never seen half dressed
// What everybody you make yourself is put together from. Only fetched when somebody is
let parts; const loadParts = () => parts ??= Promise.all([import('./man/shape.js'), pictures(url)]).then(([m, p]) => { shape = m.default; pics = p; return loadWardrobe(shape); }).catch(e => { parts = null; throw e; });
export const manGeometry = () => bodyOf(true), manHead = () => headOf(true);

// ---- posing ----
const basis = (along, side) => { const y = along.clone().normalize(), z = side.clone().addScaledVector(y, -side.dot(y)).normalize(), x = V(0, 0, 0).crossVectors(y, z); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); };
const from = (a, b, c, d) => basis(c, d).multiply(basis(a, b).invert()); // the turn that takes direction a, with b to its side, to c and d
// Where the middle joint goes so that two bones of length l0 and l1 reach from a to b, bending towards `pole`.
export function reach(a, b, l0, l1, pole) {
  const to = b.clone().sub(a), d = Math.min(to.length(), (l0 + l1) * 0.999), u = to.normalize(), side = pole.clone().addScaledVector(u, -pole.dot(u)).normalize(), c = (l0 * l0 + d * d - l1 * l1) / (2 * d); return { mid: a.clone().addScaledVector(u, c).addScaledVector(side, Math.sqrt(Math.max(0, l0 * l0 - c * c))), end: a.clone().addScaledVector(u, d) };
}
// His trouser cuffs and the hem of his shirt lag a little behind: loose.value is how far, for the left cuff, the right one and the hem.
// Everybody made with the usual material shares them; `apart` gives a man his own, for the other players.
const own = () => ({ loose: { value: V(0, 0, 0) }, mood: { value: new THREE.Vector2(0, 0) }, mouth: { value: new THREE.Vector4(1, 0, 0, 0) }, gaze: { value: new THREE.Vector2() }, eye: { value: new THREE.Vector4(0.037, 1.62, -0.058, 0.018) }, fold: { value: 0 }, heads: [] });
let shared;
// The faces painted beside each other in man.webp, four in a row (tools/paint-man.py)
export const FACES = ['smile', 'neutral', 'joyful', 'angry', 'surprised', 'sad', 'wink', 'terrified', 'disgusted', 'smug', 'exhausted', 'asleep'];
// The face itself goes along with the picture: half of the mouth's width in mm, corners up or down, how far open, and how much more on one side (as in tools/paint-man.py)
const MOUTHS = [[31, 9, 8], [26.5], [33, 10.5, 16], [27, -2, 10], [18, -1, 15], [25, -5], [28, 5, 0, 0.5], [26, -4, 8], [25, -3.5, 6], [28, 4, 0, -0.9], [21, -2, 8], [26, 1]];
const GAZE = { smug: [0.26, 0], exhausted: [0, -0.12], sad: [0, -0.1] }; // where the eyes look, when not ahead
export function wear(face, mine = shared ??= own()) { const { mood, mouth, gaze, heads } = mine; mine.face = face; mine.fold.value = FOLD[face] ?? 0; for (const h of heads) show(h, face); gaze.value.set(...(GAZE[face] ?? [0, 0])); const i = Math.max(0, FACES.indexOf(face)), [half, curve = 0, gap = 0, skew = 0] = MOUTHS[i]; mood.value.set(i % 4 / 4, Math.floor(i / 4) / 4); mouth.value.set(half / 26.5, curve / 1000, gap / 1000, skew); }
const CRADLE = { palm: 0.03, curl: 0.32, reach: 0.042, ahead: 0.22 }; // his left hand under a rifle: fuller than the others', and already a little curled
const FOLD = { smile: 1, joyful: 1, wink: 0.7, smug: 0.5, disgusted: 0.8, angry: 0.3, terrified: 0.3 }; // how deep the lines beside the nose are
const show = (head, face) => head.morphTargetInfluences.forEach((_, i, a) => { a[i] = him.faces[i] === face ? 1 : 0; });
const STILL = { value: 0 }, SWAYS = { value: 1 }; // what ends above the ankles does not sway
function hang(m, mine, bare = false, full = true) { const { loose, mood, mouth } = mine; alive(m, mine, full); const before = m.onBeforeCompile, key = m.customProgramCacheKey?.() ?? ''; m.onBeforeCompile = (s, r) => { before?.call(m, s, r); s.uniforms.uLoose = loose; s.uniforms.uMood = mood; s.uniforms.uMouth = mouth; s.uniforms.uCuff = bare ? STILL : SWAYS; s.vertexShader = 'uniform vec3 uLoose; uniform vec2 uMood; uniform vec4 uMouth; uniform float uCuff;\n' + s.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>
  vec3 moved = vec3(0.0); float open = 0.0;
  #ifdef USE_MAP
    bool beard = aPart > 11.5; if (beard || aPart < 0.5) { // on the face: the lips and the skin around them
      vec2 to = beard ? uv - vec2(0.5, 0.75) : uv, p = vec2(-0.09 + to.x * 0.72, 1.685 - to.y * 0.72); float a = abs(p.x), near = 1.0 - smoothstep(0.004, 0.034, a - 0.0159 * uMouth.x), q = min(a / 0.0265, 1.25), rest = 1.5503 - 0.0018 * pow(q, 1.8), bow = sqrt(max(0.0, 1.0 - q * q));
      float bend = uMouth.y * (pow(q, 1.8) + uMouth.w * sign(p.x) * q), d = p.y - rest; moved.x = p.x * (uMouth.x - 1.0) * near * (1.0 - smoothstep(0.008, 0.03, abs(d)));
      moved.y = d > 0.0 ? (bend + uMouth.z * 0.3 * bow) * near * (1.0 - smoothstep(0.0, 0.022, d)) : (bend - uMouth.z * 0.7 * bow) * near * (1.0 - smoothstep(0.002, 0.034, -d));
      moved.z = 0.0022 * max(0.0, uMouth.y) / 0.008 * (exp(-pow((a - 0.034) / 0.01, 2.0) - pow((p.y - 1.556) / 0.014, 2.0)) - 1.6 * exp(-pow((a - 0.047) / 0.014, 2.0) - pow((p.y - 1.588) / 0.014, 2.0))); // the cheeks rise
      if (!beard) open = near * smoothstep(0.0, 0.005, uMouth.z) * (1.0 - smoothstep(0.003, 0.007, abs(d)));
      if (!beard) vMapUv += uMood + moved.xy * vec2(1.0, -1.0) / 0.72; }
  #endif`).replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
  objectNormal = normalize(mix(objectNormal, vec3(0.0, 0.1, -1.0), 0.85 * open)); // teeth catch the light evenly`).replace('#include <begin_vertex>', `#include <begin_vertex>
  transformed += moved;
  { float y = position.y, cuff = smoothstep(0.1, 0.14, y) * (1.0 - smoothstep(0.14, 0.44, y)), hem = smoothstep(0.76, 0.82, y) * (1.0 - smoothstep(0.84, 1.0, y)) * step(abs(position.x), 0.21); transformed.z += uCuff * step(4.5, aPart) * step(aPart, 5.5) * cuff * (position.x < 0.0 ? uLoose.x : uLoose.y) + hem * uLoose.z; }`); }; m.customProgramCacheKey = () => key + 'loose'; return m; }
const twin = g => { const t = new THREE.BufferGeometry(); for (const n in g.attributes) t.setAttribute(n, g.attributes[n]); t.setIndex(g.index); t.boundingSphere = g.boundingSphere; t.boundingBox = g.boundingBox; return t; }; // the same points, with its own say in how many are drawn
// full: with all that shows up close
// choose: which way a woman stands
export function makeMan(mat, apart = false, full = !apart, choose = another) {
  const mine = apart ? own() : shared ??= own(), { loose } = mine; mat ??= skinOf(mine, full, apart); const whole = bodyOf(full), g = apart ? twin(whole) : whole, load = whole.userData.pack;
  const { root, mesh, bones, J } = assemble(him, g, mat); bind(mesh.skeleton); let look = null, asked = '', worn = '', bag = load, tall = 1, more = null;
  const head = new THREE.SkinnedMesh(headOf(full), mat); head.name = 'head'; head.frustumCulled = false; head.castShadow = head.receiveShadow = true; head.bind(mesh.skeleton, mesh.bindMatrix); root.add(head); mine.heads.push(head); show(head, mine.face ??= 'smile'); mine.fold.value = FOLD[mine.face] ?? 0;
  const Q = {}, at = {}; // each bone's turn and joint, in the man's own frame
  const settle = b => { const up = him.parents[b]; Q[b] = up ? Q[up].clone().multiply(bones[b].quaternion) : bones[b].quaternion.clone(); at[b] = up ? bones[b].position.clone().applyQuaternion(Q[up]).add(at[up]) : bones[b].position.clone(); }, aim = (b, q) => { bones[b].quaternion.copy(Q[him.parents[b]].clone().invert().multiply(q)); settle(b); };
  const limb = (up, low, end, goal, pole, rest) => { settle(up); const a = J[low].clone().sub(J[up]), b = J[end].clone().sub(J[low]), r = reach(at[up], goal, a.length(), b.length(), pole); aim(up, from(a, rest, r.mid.clone().sub(at[up]), pole)); settle(low); aim(low, from(b, rest, r.end.clone().sub(r.mid), pole)); settle(end); };
  // Seated: hips in place, back leaning a little, hands on the grips and feet on the boards, wherever those are.
  function sit({ hips, lean, hands, feet, look = 0, turn = 0 }) { if (tall !== 1) { const k = v => v.clone().divideScalar(tall); hips = k(hips); hands = hands.map(k); feet = feet.map(k); } // the seat is as high for everybody
    loose.value.set(0, 0, 0);
    let bend = lean + 0.03 + Math.abs(turn) * 0.72; const upright = () => { bones.hips.position.copy(hips); bones.hips.rotation.set(0.12, 0, 0); settle('hips'); bones.chest.rotation.set(-bend - 0.12, turn * 0.8, 0); settle('chest'); }; upright();
    // a child sits lower and further forward, and leans until the arms reach the bars
    if (tall < 0.9) { hips.y -= (1 / tall - 1) * 0.25; for (let n = 0; n < 8; n++) { upright(); let far = 0; for (const [s, g] of [['L', hands[0]], ['R', hands[1]]]) { settle('arm' + s); far = Math.max(far, at['arm' + s].distanceTo(low.set(g.x, g.y + 0.05, g.z + 0.068)) - (J['arm' + s].distanceTo(J['fore' + s]) + J['fore' + s].distanceTo(J['hand' + s])) * 0.96); } if (far < 0.004) break; const more = Math.min(far * 1.6, lean + 0.5 - bend); bend += more; hips.z -= Math.max(0, far - more * 0.45); } upright(); }
    bones.head.rotation.set(bend * (tall < 0.9 ? 0.95 : 0.7), look - turn * 0.5, 0); // the shoulders follow the bars
    settle('head');
    for (const [s, k] of [['L', -1], ['R', 1]]) { const g = hands[k < 0 ? 0 : 1], f = feet[k < 0 ? 0 : 1];
      limb('arm' + s, 'fore' + s, 'hand' + s, V(g.x, g.y + 0.05, g.z + 0.068), V(k * 0.55, -1, 0.25), V(0, 0, 1)); aim('hand' + s, from(V(0, -1, 0), V(-k, 0, 0), V(-k * 0.06, -0.38, -1), V(-k * 0.2, -1, 0.38))); bones['grip' + s].rotation.z = -k * 1.35;
      limb('thigh' + s, 'shin' + s, 'foot' + s, f, V(k * 0.12, 1, -0.6), V(0, 0, -1)); aim('foot' + s, new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -k * 0.12, 0))); }
  }
  // Standing, walking, jogging and running, from recorded movements (src/motion.js). far: how far through two steps, much: 0 standing to 1 going, run: 0 walking, 0.5 jogging, 1 running, t: seconds
  const pose = newPose(), low = V(0, 0, 0);
  function walk(far, much, run = 0, t = 0) {
    mesh.geometry.setDrawRange(0, Infinity); const her = woman(), jog = Math.min(1, run * 2); going(far, much, run, t, pose, her, !her); take(pose, 1, her ? 0.22 + 0.7 * jog * much : FIST + (0.22 - FIST + 0.7 * jog) * much);
    if (much > 0.9 !== gone) { gone = !gone; if (gone) way = choose(); } if (her && much < 1) hers(t, 1 - much); const y = sole(); bones.hips.position.y -= y < 0 ? y : y * (1 - Math.min(1, run * 2.5) * much); // walking, one foot is always on the ground
  }
  // A woman stands in one of three ways (src/herstance.js), another after every walk, and breathes. k: how much of it
  const woman = () => !!look && !likeFather(look); // a girl stands and walks as the Father does, whose bones she has
  let way = choose(), gone = false, build = null, ways = {};
  function hers(t, k) { const s = ways[way] ??= herStance(J, build ??= buildOf(mesh.geometry, him.bones, J, bag), way), air = 0.008 * Math.sin(t * 1.8) * k; take({ q: s.q, hips: s.at.clone().sub(J.hips) }, k, { down: 0.22, clasped: 0.45, crossed: 0.75 }[way]); bones.chest.rotateX(air); bones.head.rotateX(-air); }
  // k: how much of a pose he takes; fist: how far his fingers close
  function take({ q, hips }, k, fist) { for (const b in q) bones[b].quaternion.slerp(q[b], k); bones.hips.position.lerp(low.copy(J.hips).add(hips), k); for (const [s, d] of [['L', -1], ['R', 1]]) bones['grip' + s].quaternion.slerp(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -d * fist)), k); }
  function sole() { let y = 9; settle('hips'); for (const s of 'LR') { settle('thigh' + s); settle('shin' + s); settle('foot' + s); for (const z of [rig.toe, rig.heel]) y = Math.min(y, low.set(0, -rig.ground, z).applyQuaternion(Q['foot' + s]).add(at['foot' + s]).y); } return y; } // the lowest point under his feet
  const rig = { bones, J, hips: 'hips', chest: 'chest', head: 'head', foot: 'foot', ankle: s => J['foot' + s], ground: J.footL.y, toe: -0.2, heel: 0.07, loose, leg: J.thighL.distanceTo(J.shinL) + J.shinL.distanceTo(J.footL), cradle: CRADLE, scale: () => tall };
  // Another look (see look.js), or null for the man himself. It may take a moment the first time; `then` is called once it is on.
  // own: his head in that look, and what is worn besides (makeLikeness of src/wardrobe.js)
  function fit(joints, geometry, material, pack, size, other, own = null) {
    for (const b in bones) { const up = him.parents[b]; J[b].copy(joints[b]); if (b !== 'hips') bones[b].position.copy(joints[b]).sub(joints[up]); } bones.hips.position.copy(J.hips); head.visible = !other || !!own; rig.cradle = other && !own ? null : CRADLE; if (other) him.bones.forEach((b, i) => mesh.skeleton.boneInverses[i].makeTranslation(-J[b].x, -J[b].y, -J[b].z)); else bind(mesh.skeleton);
    if (look) { mesh.geometry.dispose(); mesh.material.dispose(); if (head.material !== mat) head.geometry.dispose(); } head.geometry = own ? own.head : headOf(full); head.material = own ? material : mat;
    if (more) { root.remove(more); more.geometry.dispose(); more.material.dispose(); more = null; } if (own?.more) { more = new THREE.SkinnedMesh(own.more, hang(clothes(pics), mine, own.still, full)); more.name = 'worn'; more.frustumCulled = false; more.castShadow = more.receiveShadow = true; more.bind(mesh.skeleton, mesh.bindMatrix); root.add(more); }
    mesh.geometry = geometry; mesh.material = material; bag = pack; build = null; ways = {}; tall = size; root.scale.setScalar(size); rig.leg = (J.thighL.distanceTo(J.shinL) + J.shinL.distanceTo(J.footL)) * size; rig.ground = J.footL.y;
  }
  function dress(to, then, failed) {
    const key = to ? write(to) : ''; if (key === asked && key === worn) return then?.(); asked = key;
    if (!to) { if (look) fit(jointsOf(), g, mat, load, 1, false); look = null; worn = ''; return then?.(); }
    const on = () => { if (asked !== key) return; if (worn === key) return then?.(); if (likeFather(to)) { const m = makeLikeness(to, full, mine); fit(m.joints, m.body, m.skin, m.pack, m.tall, true, { ...m, still: still(idOf(to, 'legs')) }); look = to; worn = key; return then?.(); } const m = makeShape(to, full); mine.eye.value.set(...m.eye); fit(m.joints, m.geometry, dye(hang(clothes(pics), mine, still(idOf(to, 'legs')), full), to), m.pack, m.tall, true); look = to; worn = key; then?.(); };
    if (shape && wardrobeReady()) on(); else loadParts().then(on, () => { if (asked === key) asked = worn; if (asked === worn) failed?.(); }); // no connection: he stays as he is, and the next call tries again
  }
  walk(0, 0); return { asDrawn: () => asDrawn(bones), dress, get look() { return look; }, get tall() { return tall; }, get woman() { return woman(); }, wear: face => wear(face, mine), pack(on) { mesh.geometry.setDrawRange(0, on ? Infinity : bag); }, root, mesh, head, bones, rig, sit, walk, hers, take, sole, joint: b => at[b] };
}
