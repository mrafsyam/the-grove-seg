import test from 'node:test'; import assert from 'node:assert/strict'; import * as THREE from 'three';
import { ARCS, MUZZLE, gunShapes, leap, newTone } from '../src/stormgun.js'; import { makeLaser } from '../src/laser.js'; import { Blaster } from '../src/blaster.js';
test('the gun is one long, its grip round the middle, its muzzle in front, and light enough for a phone', () => {
  const { body, glow } = gunShapes(); body.computeBoundingBox(); const { min, max } = body.boundingBox; assert.ok(Math.abs(max.z - min.z - 1) < 0.02, `${min.z} ${max.z}`); assert.ok(min.x > -0.12 && max.x < 0.12 && Math.abs(min.x + max.x) < 0.002 && min.y < -0.1 && max.y < 0.62); assert.ok(MUZZLE.z < min.z && MUZZLE.z > min.z - 0.03);
  assert.ok(body.attributes.position.count / 3 < 13000 && glow.attributes.position.count / 3 < 1500); for (const g of [body, glow]) for (const v of g.attributes.position.array) assert.ok(Number.isFinite(v));
});
test('lightning keeps to the gun, in joined pieces', () => { for (let i = 0; i < 300; i++) { const l = leap(i); assert.ok(l.length >= 10); for (const q of l) { assert.equal(q.length, 7); assert.ok(q.every(Number.isFinite) && Math.abs(q[0]) < 0.3 && q[1] > 0 && q[1] < 0.8 && q[2] > -1.1 && q[2] < 0.1, `${q}`); } } assert.ok(ARCS >= 5); });
test('every new charge is clearly another colour, and a bright one', () => { let t = newTone(); const seen = new Set(); for (let i = 0; i < 400; i++) { const u = newTone(t), d = Math.abs(u.hue - t.hue); assert.ok(Math.min(d, 1 - d) > 0.16); assert.ok(Math.max(...u.rgb) > 0.99); seen.add(Math.floor(u.hue * 12)); t = u; } assert.equal(seen.size, 12); });
test('the lightning is there before any shot; a shot takes its colour along and the next charge has another', async () => {
  const scene = new THREE.Scene(), laser = makeLaser(scene), B = new Blaster(), cam = new THREE.PerspectiveCamera(), light = scene.children[0]; cam.updateMatrixWorld(); laser.load(); await new Promise(f => setTimeout(f, 50)); assert.ok(laser.ready);
  laser.draw(B, 0.02, cam); assert.equal(light.visible, false); // put away: nothing
  for (let i = 0; i < 9; i++) laser.hold(true, null, { h: 0 }, false, 0, 0.1, cam, true); laser.draw(B, 0.02, cam); const first = laser.tone, tones = light.geometry.attributes.aTone; assert.ok(light.visible && light.geometry.instanceCount > 50); first.rgb.forEach((v, i) => assert.ok(Math.abs(tones.array[i] - v) < 1e-6));
  B.fire({ x: 0, y: 1, z: 0 }, { x: 0, y: 1, z: -5, wall: true }, null, laser.tone); laser.kick(); assert.notEqual(laser.tone.hue, first.hue); let hits = []; for (let i = 0; i < 20 && !hits.length; i++) hits = B.step(0.02).hits; assert.equal(hits[0].tone, first);
});
test('another player\'s shot has the colour of the gun they hold', () => { const laser = makeLaser(new THREE.Scene()), t = newTone(), m = { gun: { tone: t } }; assert.equal(laser.spend(m), t); assert.notEqual(m.gun.tone.hue, t.hue); assert.ok(laser.spend(undefined).rgb); });
