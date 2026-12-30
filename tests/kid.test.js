import test from 'node:test'; import assert from 'node:assert/strict'; import * as THREE from 'three';
import { ball, blend, sculpt } from '../src/sculpt.js'; import { BONES, DECK, kidGeometry, makeKid, walk } from '../src/youngrider.js'; import { kidKit } from '../src/youngrider.js'; import { poseOf } from '../src/kidmoves.js'; import { Blend, begin, tickMove } from '../src/moves.js';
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
const parts = { ride: makeKid('ride', 0.35), stand: makeKid('stand', 0.35) }, at = (kid, n) => { kid.root.updateMatrixWorld(true); return new THREE.Vector3().setFromMatrixPosition(kid.bones[n].matrixWorld); };
test('ten moves on the scooter and ten on foot, and ten expressions', () => { assert.equal(kidKit.MOVES.filter(m => m.on === 'ride').length, 10); assert.equal(kidKit.MOVES.filter(m => m.on === 'foot').length, 10); assert.equal(kidKit.FACES.length, 10); for (const m of kidKit.MOVES) assert.ok(m.hold || m.len > 0, m.id); });
for (const m of kidKit.MOVES) test(`the kid can ${m.id} (${m.on}) with hands and feet in place and nothing under the ground`, () => {
  const kid = parts[m.on === 'foot' ? 'stand' : 'ride']; for (let t = 0; t < (m.len ?? 3); t += 0.07) { kidKit.pose(kid, m.id, t); const p = poseOf(m.on, m.id, t);
    for (const s of ['L', 'R']) { const foot = at(kid, 'foot' + s), hand = at(kid, 'hand' + s); assert.ok(foot.y > 0.025, `foot ${foot.y} at ${t}`); assert.ok(hand.y > 0.02, `hand ${hand.y} at ${t}`); if (p?.grip[s === 'L' ? 0 : 1] === 1) assert.ok(hand.distanceTo(new THREE.Vector3(...p['h' + s.toLowerCase()])) < 0.03, `hand off the bar by ${hand.distanceTo(new THREE.Vector3(...p['h' + s.toLowerCase()]))} at ${t}`); }
    for (const n in kid.bones) for (const v of kid.bones[n].quaternion.toArray()) assert.ok(Number.isFinite(v), n); }
});
test('after a move the kid walks exactly as before it', () => { const kid = parts.stand; walk(kid, 1, 1); const was = Object.values(kid.bones).slice(0, 14).map(b => b.quaternion.clone()); kidKit.pose(kid, 'climb', 1); walk(kid, 1, 1); Object.values(kid.bones).slice(0, 14).forEach((b, i) => assert.ok(b.quaternion.angleTo(was[i]) < 1e-6, b.name)); });
test('one mouth shows at a time, whichever expressions follow each other', () => { const kid = parts.stand, shown = () => Object.entries(kid.bones).filter(([n, b]) => n.startsWith('mouth_') && b.scale.x > 0.1).map(([n]) => n); for (const f of ['joy', 'sad', 'sleepy', 'neutral']) { for (let i = 0; i < 60; i++) { kidKit.wear(kid, f, 1 / 60); assert.ok(shown().length <= 1); } assert.deepEqual(shown(), ['mouth_' + f]); } });
test('a new move starts from the pose of the last frame', () => { const o = new THREE.Object3D(), b = new Blend([o]); o.position.x = 0; b.step('a', 0.016); o.position.x = 1; b.step('b', 0.016); assert.ok(o.position.x < 0.1); for (let i = 0; i < 30; i++) { o.position.x = 1; b.step('b', 0.016); } assert.equal(o.position.x, 1); });
test('moves start and stop by themselves, and a chosen one ends when you set off', () => {
  const s = { v: 0 }, go = (secs, o) => { for (let i = 0; i < secs * 60; i++) tickMove(s, kidKit, 1 / 60, { ride: true, ...o }); }; go(0.1, { moving: true }); assert.equal(s.move.id, 'run'); s.v = 5; go(0.1, { moving: true }); assert.equal(s.move.id, 'speed'); go(0.1, {}); assert.equal(s.move, null);
  s.v = 0; go(26, {}); assert.equal(s.move.id, 'rest'); go(0.1, { moving: true }); assert.notEqual(s.move?.id, 'rest'); begin(s, kidKit, 'crash'); go(1, { moving: true }); assert.equal(s.move.id, 'crash'); go(2.2, {}); assert.equal(s.move, null);
  go(1, { ride: false, moving: true, wall: true }); assert.equal(s.move.id, 'climb'); go(0.1, { ride: false, moving: true }); assert.equal(s.move, null); begin(s, kidKit, 'crouch'); go(0.1, { ride: false }); assert.equal(s.move.id, 'crouch'); go(0.1, { ride: false, moving: true }); assert.equal(s.move, null);
});
