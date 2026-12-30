import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import W from '../data/world.json' with { type: 'json' };
import { SCATTER, coverBounds, coverLayers, scatterMaterial } from '../src/scatter.js';

test('the ground map covers every road that can be ridden', () => { const b = coverBounds(W); for (const r of W.roads) if (!r.s) for (const [x, z] of r.p) assert.ok(x > b.x + 30 && x < b.x + b.w - 30 && z > b.z + 30 && z < b.z + b.d - 30); });
test('roads, water and houses are cleared after the lawns are laid', () => { const L = coverLayers(W), last = L.findLastIndex(([c]) => c !== '#000'), clear = L.slice(last + 1).flatMap(([, s]) => s); assert.ok(clear.length >= W.roads.length + W.houses.length + W.shops.length + W.areas.water.length); for (const [, shapes] of L) for (const s of shapes) for (const p of s.area ?? s.line) assert.ok(p.every(Number.isFinite)); });
test('each kind places itself from its instance number', () => { for (const k of SCATTER) { const m = scatterMaterial(k, { uGap: { value: 1 } }), s = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader }; m.onBeforeCompile(s); assert.match(s.vertexShader, /gl_InstanceID/); assert.match(s.fragmentShader, /vTint/); assert.ok(s.uniforms.uTime); } });
