import test from 'node:test'; import assert from 'node:assert/strict'; import * as THREE from 'three';
import { KINDS, makeParticles, thrownUp, wetAt } from '../src/particles.js'; import { townMaterial } from '../src/build.js'; import { newRide } from '../src/ride.js';
const kinds = (v, where, more = {}) => thrownUp({ ...newRide(0, 0, 0), v, ...more }, { road: false, wet: 0, dirt: false, ...where }).map(k => k[0]);
test('wheels throw up what they roll over, and nothing at rest', () => {
  assert.deepEqual(kinds(0, {}), []); assert.deepEqual(kinds(10, { road: true }), []); assert.deepEqual(kinds(10, { road: true, wet: 1 }), ['spray', 'mist']); assert.ok(kinds(10, {}).includes('grass')); assert.deepEqual(kinds(10, { dirt: true }), ['dust']); assert.deepEqual(kinds(12, { road: true }, { braking: true }), ['smoke']); for (const k of ['spray', 'mist', 'grass', 'dust', 'smoke']) assert.ok(KINDS[k]);
});
test('some of the road is wet, most is dry', () => { let wet = 0; for (let i = 0; i < 20000; i++) wet += wetAt(100 + i % 200, -1200 + Math.floor(i / 200) * 1.7) > 0.5; assert.ok(wet > 100 && wet < 6000, String(wet)); });
test('riding over grass starts particles, a pause does not', () => {
  const scene = new THREE.Scene(), p = makeParticles(scene, { areas: { bare: [] } }), s = { ...newRide(5, 5, 0), v: 10 }; p.update(s, 1, 1, 600, null, false); assert.equal(p.thrownCount(), 0); p.update(s, 0.5, 2, 600, null, true); assert.ok(p.thrownCount() > 5); assert.ok([...p.thrown.geometry.attributes.place.array.slice(0, 8)].every(Number.isFinite));
});
test('light passes through leaves and softens on skin, and nowhere else', () => {
  const src = n => { const s = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader }; townMaterial(THREE.MeshStandardMaterial, {}, n).onBeforeCompile(s); return s.fragmentShader; };
  assert.match(src('leaf'), /through/); assert.match(src('skin'), /float skin/); assert.doesNotMatch(src('wall'), /float through|float skin/); assert.doesNotMatch(src(null), /float skin/);
});
