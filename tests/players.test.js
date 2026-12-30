import test from 'node:test'; import assert from 'node:assert/strict'; import * as THREE from 'three';
import { TEAM } from '../src/court.js'; import { geometryOf } from '../src/person.js'; import { HAIR, restyle } from '../src/players.js'; import { makeWalkerBody } from '../src/walkers.js';
const player = (await import('../src/court/player.js')).default, children = TEAM.filter(t => !t.grown).map(t => t.name), hair = Uint8Array.from(atob(player.hair), c => c.charCodeAt(0));
const child = name => { const { mesh } = makeWalkerBody({ shape: player, mat: new THREE.MeshBasicMaterial() }, 'LR', 1.15, false, 'LR', true), before = mesh.geometry; if (name) restyle(mesh, HAIR[name], hair); return { mesh, before }; };
const sums = g => { const w = g.attributes.skinWeight, a = new Set(); for (let i = 0; i < w.count; i++) a.add(w.array[i * 4] + w.array[i * 4 + 1] + w.array[i * 4 + 2] + w.array[i * 4 + 3]); return [...a]; };
test('each child has a hair style of their own, and the model says which points are hair', () => { assert.equal(children.length, 4); assert.deepEqual(Object.keys(HAIR).sort(), [...children].sort()); assert.equal(new Set(Object.values(HAIR)).size, 4); assert.equal(hair.length, geometryOf(player).attributes.position.count); assert.ok(hair.some(v => v) && hair.some(v => !v)); });
for (const name of children) test(`${name}'s hair (${HAIR[name]}) is sound and sits on the head`, () => {
  const { mesh, before } = child(name), g = mesh.geometry, P = g.attributes.position, old = before.attributes.position.count, bones = mesh.skeleton.bones, head = bones.findIndex(b => b.name === 'head');
  assert.deepEqual(Object.keys(g.attributes).sort(), Object.keys(before.attributes).sort()); for (const [k, a] of Object.entries(g.attributes)) { assert.equal(a.count, P.count, k); assert.equal(a.itemSize, before.attributes[k].itemSize, k); assert.equal(a.normalized, before.attributes[k].normalized, k); assert.ok(a.array.every(Number.isFinite), `${k} is not finite`); }
  assert.ok(g.index.count % 3 === 0 && g.index.array.every(i => i < P.count)); assert.deepEqual(sums(g), [255]); assert.ok(g.attributes.skinIndex.array.every(i => i < bones.length));
  if (HAIR[name] === 'swept') { assert.equal(g, before); return; } // the hair the model came with
  assert.ok(P.count > old + 100, `${P.count - old} new points`); const box = new THREE.Box3(), p = new THREE.Vector3(); for (let i = 0; i < old; i++) if (hair[i]) box.expandByPoint(p.fromBufferAttribute(P, i));
  for (let i = old; i < P.count; i++) { p.fromBufferAttribute(P, i); assert.ok(box.distanceToPoint(p) < 0.2, `a hair ${box.distanceToPoint(p)} m away`); assert.equal(g.attributes.skinIndex.array[i * 4], head); assert.equal(g.attributes.skinWeight.array[i * 4], 255); }
});
test('the four children end up with different heads of hair', () => { const all = children.map(n => { const g = child(n).mesh.geometry; return Buffer.from(Float32Array.from(g.attributes.position.array).buffer).toString('base64') + g.index.count; }); assert.equal(new Set(all).size, 4); });
// Positions are packed in 16 bits for -2 to 2 m. Whatever is further out comes back on the other side, 4 m away, and pulls its triangles across the body.
const SHAPES = { 'court/player': [1.36], 'court/marcus': [1.88], 'night/ghost': [1.68], 'night/werewolf': [1.99], 'rider/shape': [1.72, 0.6] }; // height; the longest edge if not 0.5 m: the flat walls of the delivery box have edges of 0.53 m
for (const [file, [tall, edge = 0.5]] of Object.entries(SHAPES)) test(`${file} is packed without overflow`, async () => {
  const shape = (await import(`../src/${file}.js`)).default, g = geometryOf(shape), P = g.attributes.position, I = g.index.array, a = new THREE.Vector3(), b = new THREE.Vector3(); assert.deepEqual(sums(g), [255]); assert.ok(I.every(i => i < P.count)); assert.ok(g.attributes.skinIndex.array.every(i => i < shape.bones.length));
  for (let i = 0; i < I.length; i++) { a.fromBufferAttribute(P, I[i]); b.fromBufferAttribute(P, I[i % 3 === 2 ? i - 2 : i + 1]); assert.ok(a.distanceTo(b) < edge, `an edge of ${a.distanceTo(b)} m from ${a.toArray()} to ${b.toArray()}`); }
  g.computeBoundingBox(); const { min, max } = g.boundingBox; assert.ok(Math.abs(min.y) < 0.02, `its feet are at ${min.y}`); assert.ok(Math.abs(max.y - tall) < 0.05, `it is ${max.y} m tall`); assert.ok(Math.max(max.x, -min.x, max.z, -min.z) < 1, 'too wide');
});
test('the first bone of every body hangs on the body, so that it is drawn where it stands', async () => {
  const { assemble, geometryOf } = await import('../src/person.js'), THREE = await import('three');
  for (const f of ['rider/shape', 'night/werewolf', 'night/ghost', 'court/player', 'court/marcus']) { const s = (await import(`../src/${f}.js`)).default, b = assemble(s, geometryOf(s), new THREE.MeshBasicMaterial()); b.root.position.set(50, 0, 20); b.root.updateMatrixWorld(true); assert.ok(Math.abs(b.mesh.applyBoneTransform(0, new THREE.Vector3().fromBufferAttribute(b.mesh.geometry.attributes.position, 0)).applyMatrix4(b.mesh.matrixWorld).x - 50) < 2, f); }
});
