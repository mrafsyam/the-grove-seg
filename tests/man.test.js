import test from 'node:test'; import assert from 'node:assert/strict'; import * as THREE from 'three'; import { loadMan, makeMan, manGeometry, manHead, reach, FACES } from '../src/man.js';
await loadMan(); const make = () => makeMan(new THREE.MeshBasicMaterial()), V = (x, y, z) => new THREE.Vector3(x, y, z);
const lowest = man => { man.root.updateMatrixWorld(true); const g = manGeometry().attributes.position, p = V(0, 0, 0); let y = 9; for (let i = 0; i < g.count; i += 3) { p.fromBufferAttribute(g, i); man.mesh.applyBoneTransform(i, p); y = Math.min(y, p.y); } return y; };
test('every point of the man follows his bones fully, and he is a grown man standing on the ground', () => {
  const man = make(), box = new THREE.Box3(), p = V(0, 0, 0); man.asDrawn(); man.root.updateMatrixWorld(true);
  for (const [g, mesh] of [[manGeometry(), man.mesh], [manHead(), man.head]]) { const w = g.attributes.skinWeight.array; for (let i = 0; i < w.length; i += 4) assert.equal(w[i] + w[i + 1] + w[i + 2] + w[i + 3], 255); assert.ok(g.attributes.skinIndex.array.reduce((a, b) => Math.max(a, b)) < mesh.skeleton.bones.length); for (let i = 0; i < w.length / 4; i++) box.expandByPoint(mesh.applyBoneTransform(i, p.fromBufferAttribute(g.attributes.position, i))); }
  assert.ok(Math.abs(box.max.y - 1.77) < 0.02 && Math.abs(box.min.y) < 0.01, `${box.min.y} to ${box.max.y}`);
});
test('two bones reach exactly to what is near and stop short of what is too far', () => { const a = V(0, 1, 0), near = reach(a, V(0.2, 0.7, -0.2), 0.3, 0.25, V(0, -1, 0)); assert.ok(near.end.distanceTo(V(0.2, 0.7, -0.2)) < 1e-9); assert.ok(Math.abs(near.mid.distanceTo(a) - 0.3) < 1e-6 && Math.abs(near.mid.distanceTo(near.end) - 0.25) < 1e-6); assert.ok(reach(a, V(0, 1, -5), 0.3, 0.25, V(0, -1, 0)).end.distanceTo(a) < 0.551); });
test('seated, both wrists stay at the grips however far the bars are turned', () => { const man = make(); for (const turn of [-0.5, -0.2, 0, 0.3, 0.5]) for (const lean of [0.24, 0.34]) { const hands = [-1, 1].map(k => V(k * 0.325, 1.096, 0.131).applyAxisAngle(V(0, 1, 0), turn).add(V(0, 0, -0.56))); man.sit({ hips: V(0, 0.895, 0.07), lean, turn, hands, feet: [V(-0.2, 0.5, -0.27), V(0.2, 0.5, -0.27)] }); hands.forEach((h, i) => assert.ok(man.joint(i ? 'handR' : 'handL').distanceTo(h) < 0.12, `turn ${turn} lean ${lean}: ${man.joint(i ? 'handR' : 'handL').distanceTo(h)}`)); } });
test('walking, his feet stay near the ground and never sink into it', () => { const man = make(); for (let i = 0; i < 16; i++) { man.walk(i * Math.PI / 8, 1); const y = lowest(man); assert.ok(y > -0.05 && y < 0.05, `step ${i}: ${y}`); } man.walk(0, 0); assert.ok(Math.abs(lowest(man)) < 0.02); });
test('he has all his faces: none breaks a point, each moves the mouth or the eyes, and the calm one moves nothing', () => {
  const man = make(), head = man.head, n = head.geometry.morphAttributes.position.length; assert.equal(n, FACES.length - 1);
  for (const a of head.geometry.morphAttributes.position) { let most = 0; for (const v of a.array) { assert.ok(Number.isFinite(v)); most = Math.max(most, Math.abs(v)); } assert.ok(most > 0.002 && most < 0.05, `${most}`); }
  for (const f of FACES) { man.wear(f); const on = head.morphTargetInfluences.filter(v => v === 1).length; assert.equal(on, f === 'neutral' ? 0 : 1, f); }
});
test('his trousers and the hem of his shirt never go along with his hands, which hang beside them', () => {
  const man = make(), { aPart, skinIndex, skinWeight, position } = manGeometry().attributes, arms = new Set(man.mesh.skeleton.bones.map((b, i) => /^(arm|fore|hand|grip)/.test(b.name) ? i : -1)); let seen = 0;
  for (let i = 0; i < position.count; i++) { const k = Math.round(aPart.getX(i)); if (k !== 5 && !(k === 4 && position.getY(i) < 1)) continue; seen++; for (let j = 0; j < 4; j++) if (arms.has(skinIndex.array[i * 4 + j])) assert.ok(skinWeight.array[i * 4 + j] <= 1, `point ${i} at ${position.getX(i).toFixed(2)}, ${position.getY(i).toFixed(2)}`); }
  assert.ok(seen > 5000, `${seen}`); assert.ok(arms.size > 8);
});
