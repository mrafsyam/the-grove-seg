// A child that a player made, from the son (youngrider.js): his body, face, hands and moves, with other clothes, hair and colours. What there is to choose is in look.js.
// Other haircuts, hats, glasses, bottoms and shoes come from the wardrobe of the grown-ups, moved over to his head and his legs (kidlegs.js).
import * as THREE from 'three';
import { CLOTH, HAIRS, SKINS, idOf, isChild, write } from './look.js';
import { smallOf, wearOf } from './garments.js';
import { SHIRT, manly } from './kidclothes.js';
import { girlGeometry, girlReady, loadGirl } from './girl.js';
import { EYE, headGeometry } from './kidface.js';
import { placed } from './kidlegs.js';
import { TONE } from './kidlimbs.js';
import { loadParts, own, partMaterial } from './man.js';
import { ease } from './sculpt.js';
import { onto } from './likeness.js';
import { boneNames, loadHair, makeShape, partsOnHead, wardrobeReady } from './wardrobe.js';

const lin = hex => new THREE.Color(hex).toArray(), MIDDLE = [0, 0.89, 0.0325], SIZE = 0.74; // the middle of his head, and how thick hair and hats are on it
const underOf = look => { const c = wearOf(look).uCloth.value.toArray(); return idOf(look, 'top') === 'pinafore' ? c.map(v => 0.385 + 0.34 * v / Math.max(...c)) : c; }; // under a pinafore dress a T-shirt in a pale tint of it
// The geometry he wears with this look: cut, and in which colours. mats: the names of his materials, in the order of the groups
function coloured(g, look, mats, hair) {
  const tone = lin(SKINS[look.skin][1]), locks = lin(HAIRS[look.hairColour][1]), over = (to, from) => to.map((v, i) => v / from[i]), skin = over(tone, TONE), head = idOf(look, 'hair'), bare = head === 'bald' || head === 'scarf';
  const pieces = [null, over(underOf(look), SHIRT)], a = g.attributes, C = Float32Array.from(a.color.array), done = new Uint8Array(a.color.count), shirts = done.slice(), out = new THREE.BufferGeometry(), I = g.index.array;
  for (const n in a) out.setAttribute(n, a[n]); out.setAttribute('color', new THREE.BufferAttribute(C, 3)); out.setIndex(g.index);
  for (const q of g.groups) {
    const mat = mats[q.materialIndex]; if (mat === 'lock' && head !== 'swept' || mat === 'hair' && bare) continue; /* the locks are his own haircut */ out.addGroup(q.start, q.count, q.materialIndex);
    for (let t = q.start; t < q.start + q.count; t++) { const i = I[t]; if (done[i]) continue; done[i] = 1; if (mat === 'cloth' && Math.round(a.uv.getX(i)) === 1) shirts[i] = 1; const by = mat === 'skin' ? skin : mat === 'cloth' ? pieces[Math.round(a.uv.getX(i))] : null; if (mat === 'hair') for (let k = 0; k < 3; k++) C[i * 3 + k] = locks[k] * 1.1; else if (by) for (let k = 0; k < 3; k++) C[i * 3 + k] *= by[k]; }
  }
  if (idOf(look, 'top') === 'pinafore') { const P = a.position.clone(); for (const i of done.keys()) if (done[i] && shirts[i] && P.getY(i) < 0.53 && Math.abs(P.getX(i)) < 0.13) P.setY(i, 0.53); out.setAttribute('position', P); return out; } // tucked in under the dress
  const { out: far, down, open, bare: vest } = smallOf(idOf(look, 'top')); if (down || far(1.1, 0) > 0.001) { // thicker and longer clothes stand further out
    const P = a.position.clone(), N = a.normal; for (const i of done.keys()) { const u = a.uv.getX(i), x = P.getX(i), y = P.getY(i); if (!done[i] || !shirts[i] || open && u < 0.98) continue; const arm = ease(0.09, 0.115, Math.abs(x)); if (vest && arm > 0.4) continue; const d = far(manly(y), arm); P.setXYZ(i, x + N.getX(i) * d, y + N.getY(i) * d * 0.5 - down * ease(0.6, 0.45, y) * (1 - arm), P.getZ(i) + N.getZ(i) * d); } out.setAttribute('position', P);
  }
  return out;
}
let moved, lowered; const low = (x, y, z) => [x * 0.58, 0.762 + (y - 1.47) * 0.6, 0.028 + (z - 0.025) * 0.72], places = skull => { moved ??= onto(skull, MIDDLE, SIZE, low, z => 0.008 + 0.022 * ease(0.06, -0.05, z)); lowered ??= onto(skull, MIDDLE, SIZE, low, () => (MIDDLE[1] - EYE.y) * 1.35); return [moved, lowered]; }; // glasses sit lower: his eyes do
// Gives him `dress` and `look`. geometry(style): his figure in these clothes; the rest is how he is made in youngrider.js
export function dressed(kid, { geometry, faceSkin, paintedSkin, girlFace, skull, mats, bones, lean, hair, full }) {
  const { mesh, head } = kid, lock = mesh.material[mats.indexOf('lock')], cloth = mesh.material[mats.indexOf('cloth')], was = { geometry: mesh.geometry, lock: lock.color.clone() }; let asked = '', worn = '', look = null; const more = [], faces = [];
  const off = () => { for (const m of more.splice(0)) { m.removeFromParent(); m.geometry.dispose(); m.material.dispose(); } if (mesh.geometry !== was.geometry) mesh.geometry.dispose(); };
  const printed = yes => { if (yes === (cloth.defines?.WORN !== undefined)) return; cloth.defines = { ...cloth.defines }; if (yes) cloth.defines.WORN = ''; else delete cloth.defines.WORN; cloth.needsUpdate = true; }; // the son himself does without the patterns
  function wear(to) {
    off(); look = to; const [onHead, onNose] = to ? places(skull) : []; if (!to) { mesh.geometry = was.geometry; lock.color.copy(was.lock); head.material = faceSkin(); head.geometry = headGeometry(); cloth.userData.style.value = 0; printed(false); return; }
    const { sleeves, neck, open, bare } = smallOf(idOf(to, 'top')), list = partsOnHead(to), old = lin(HAIRS[to.hairColour][1]); mesh.geometry = coloured(geometry({ sleeves, bare: true, girl: !!to.sex, neck: neck === 'hood' && idOf(to, 'hair') === 'scarf' ? '' : neck }), to, mats, hair);
    lock.color.setRGB(...was.lock.toArray().map((v, i) => v * old[i] / hair[i])); cloth.userData.style.value = 1; printed(true); const { uWear, uCloth, uOpen } = cloth.userData.worn, on = wearOf(to); uWear.value.set(to.top, bare ? 3 : open ? 1 : 0); uCloth.value.setRGB(...underOf(to)); open ? uOpen.value.set(...open) : uOpen.value.set(-1, 0, 0, 0);
    head.geometry = headGeometry(!!to.sex); const face = faces[+!!to.sex] ??= (() => { const face = paintedSkin(!!to.sex); for (const n of ['envMap', 'envMapIntensity']) face[n] = head.material[n]; return face; })(); face.color.setRGB(...lin(SKINS[to.skin][1]).map((v, i) => v / TONE[i])); head.material = face;
    { const { legs, skirt } = placed(lean), g = makeShape(to, full, { list: [], below: true, move: legs, cloth: idOf(to, 'legs') === 'midi' ? skirt : null }).geometry, at = g.attributes.skinIndex.array, names = boneNames(); for (let i = 0; i < at.length; i++) at[i] = Math.max(0, bones.indexOf(names[at[i]])); /* his hips are one with his body */ const m = new THREE.SkinnedMesh(g, partMaterial(own(), full)); m.name = 'worn'; m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.bind(mesh.skeleton, mesh.bindMatrix); mesh.add(m); more.push(m); }
    for (const [part, move] of [[list.filter(l => l[1] !== 'glasses'), onHead], [list.filter(l => l[1] === 'glasses'), onNose]]) { if (!part.length) continue; const g = makeShape(to, full, { list: part, move }).geometry; g.deleteAttribute('skinIndex'); g.deleteAttribute('skinWeight'); const m = new THREE.Mesh(g, partMaterial(own(), full)); m.name = 'worn'; m.frustumCulled = false; m.castShadow = m.receiveShadow = true; head.add(m); more.push(m); }
    const put = (o, to_) => { o.name = 'worn'; o.frustumCulled = false; o.castShadow = o.receiveShadow = true; to_.add(o); more.push(o); };
    if (idOf(to, 'hair') === 'plaits') put(new THREE.Mesh(girlGeometry('hair', to), partMaterial(own(), full)), head);
    if (idOf(to, 'top') === 'pinafore') { const m = new THREE.SkinnedMesh(girlGeometry('dress', to, ['body', 'thighL', 'thighR', 'body'].map(n => bones.indexOf(n))), partMaterial(own(), full)); m.bind(mesh.skeleton, mesh.bindMatrix); put(m, mesh); }
  }
  Object.defineProperty(kid, 'look', { get: () => look });
    // Another look, or null for the son himself. It may take a moment the first time; `then` is called once it is on.
  kid.dress = (to, then, failed) => {
      if (to && !isChild(to)) to = null; const key = to ? write(to) : ''; if (key === asked && key === worn) return then?.(); asked = key; if (!to) { if (worn) wear(null); worn = ''; return then?.(); }
      const on = () => { if (asked !== key) return; if (worn !== key) wear(to); worn = key; then?.(); };
      if (wardrobeReady(to) && girlReady(to) && (!to.sex || girlFace() === true)) on(); else Promise.all([loadParts(), loadHair(to), loadGirl(to), ...(to.sex ? [girlFace()] : [])]).then(on, () => { if (asked === key) asked = worn; if (asked === worn) failed?.(); });
    };
}
