import test from 'node:test'; import assert from 'node:assert/strict'; import * as THREE from 'three';
import { ball, blend, sculpt } from '../src/sculpt.js'; import { BONES, DECK, kidGeometry, makeKid, walk } from '../src/youngrider.js';
test('a sculpted ball is round, closed and faces outwards', () => {
  const g = sculpt(ball(0.01, 0, 0, 0.1), [[-0.12, -0.12, -0.12], [0.13, 0.12, 0.12]], 0.01), p = g.attributes.position, I = g.index.array, edges = new Map(), v = i => new THREE.Vector3().fromBufferAttribute(p, i);
  for (let i = 0; i < p.count; i++) assert.ok(Math.abs(Math.hypot(p.getX(i) - 0.01, p.getY(i), p.getZ(i)) - 0.1) < 1e-3);
  for (let i = 0; i < I.length; i += 3) { const [a, b, c] = [v(I[i]), v(I[i + 1]), v(I[i + 2])]; assert.ok(b.clone().sub(a).cross(c.clone().sub(a)).dot(a.clone().sub(new THREE.Vector3(0.01, 0, 0))) > -1e-9); for (const [q, r] of [[0, 1], [1, 2], [2, 0]]) { const k = I[i + q] + '>' + I[i + r]; assert.ok(!edges.has(k)); edges.set(k, 1); } }
  for (const k of edges.keys()) assert.ok(edges.has(k.split('>').reverse().join('>')), 'hole at ' + k);
});
for (const pose of ['ride', 'stand']) test(`the kid (${pose}) is whole, about 90 cm tall and light enough to ride with`, () => {
  const g = kidGeometry(pose, 0.35); g.computeBoundingBox(); const { min, max } = g.boundingBox; assert.ok(Math.abs(min.y - DECK) < 0.004, min.y); assert.ok(max.y - DECK > 0.86 && max.y - DECK < 0.95, max.y); assert.ok(g.index.count / 3 < 110000, g.index.count / 3);
  for (const n in g.attributes) for (const v of g.attributes[n].array) assert.ok(Number.isFinite(v), n); assert.equal(g.groups.length, 4); for (const q of g.groups) assert.ok(q.count > 0);
});
test('every bone moves something, and walking bends the knees one way only', () => {
  const g = kidGeometry('stand', 0.35), used = new Set(), I = g.attributes.skinIndex, w = g.attributes.skinWeight; for (let i = 0; i < I.count; i++) { if (w.getX(i) > 0.5) used.add(I.getX(i)); if (w.getY(i) > 0.5) used.add(I.getY(i)); } assert.equal(used.size, BONES.length);
  const kid = makeKid('stand', 0.35); for (let a = 0; a < 6.3; a += 0.3) { walk(kid, a, 1); assert.ok(kid.bones.shinL.rotation.x <= 0 && kid.bones.shinR.rotation.x <= 0); } walk(kid, 1, 0); assert.ok(Math.abs(kid.bones.thighL.rotation.x) < 1e-9);
});
