import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { SURFACES, groundNoise } from '../src/noise.js';
import { townMaterial } from '../src/build.js';

const compile = m => { const s = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader }; m.onBeforeCompile(s); return s; };
test('every ground surface gets its own noise and its own shader', () => {
  const keys = new Set(); for (const k of SURFACES) { const m = groundNoise(new THREE.MeshStandardMaterial(), k), s = compile(m); assert.match(s.vertexShader, /vNoise =/); assert.match(s.fragmentShader, /nFbm\(p/); assert.match(s.fragmentShader, /roughnessFactor = clamp/); assert.ok(s.uniforms.uMap.value.isDataTexture); assert.ok(s.uniforms.uTime); keys.add(m.customProgramCacheKey()); }
  assert.equal(keys.size, SURFACES.length); assert.throws(() => groundNoise(new THREE.MeshStandardMaterial(), 'lava'));
});
test('walls and leaves are weathered, people and scooters are not, and none share a shader', () => {
  const [wall, leaf, plain] = ['wall', 'leaf', null].map(n => townMaterial(THREE.MeshStandardMaterial, {}, n)); assert.match(compile(wall).fragmentShader, /rain streaks/); assert.match(compile(leaf).fragmentShader, /nFbm/); assert.doesNotMatch(compile(plain).fragmentShader, /nFbm/);
  assert.equal(new Set([wall, leaf, plain].map(m => m.customProgramCacheKey())).size, 3); assert.match(compile(wall).fragmentShader, /vGlow/);
});

import { RECIPES, bake, pair } from '../src/maps.js';
test('every normal and roughness map tiles without a seam and stays in range', () => {
  for (const [name, r] of Object.entries(RECIPES)) {
    const n = 64, d = bake(r, n), jump = (a, b) => { let t = 0; for (let j = 0; j < n; j++) t += Math.abs(r.height(a / n, j / n) - r.height(b / n, j / n)); return t / n; };
    assert.ok(Math.abs(r.height(0.31, 0) - r.height(0.31, 1)) < 1e-6 && Math.abs(r.height(0, 0.43) - r.height(1, 0.43)) < 1e-6, name); assert.ok(jump(n - 1, 0) < 3 * jump(20, 21) + 0.05, name);
    let x = 0, y = 0, lo = 255, hi = 0; for (let i = 0; i < d.length; i += 4) { x += d[i]; y += d[i + 1]; lo = Math.min(lo, d[i + 2]); hi = Math.max(hi, d[i + 2]); } const c = d.length / 4; const most = name === 'roof' ? 20 : 6; assert.ok(Math.abs(x / c - 127.5) < most && Math.abs(y / c - 127.5) < most, `${name} leans`); assert.ok(lo > 15 && hi > lo, name);
  }
  const { normalMap } = pair(RECIPES.leather, [1, 1], 32); for (let i = 0; i < 128; i += 4) { const v = [0, 1, 2].map(k => normalMap.image.data[i + k] / 127.5 - 1); assert.ok(Math.abs(Math.hypot(...v) - 1) < 0.03); }
});

import { existsSync, statSync } from 'node:fs';
import { SCANS, unstack } from '../src/surfaces.js';
test('every scanned material is there, small enough for a phone, and shared by the shaders that use it', () => {
  let total = 0; for (const n of Object.keys(SCANS)) for (const f of [n, n + '-n']) { const p = new URL(`../src/surfaces/${f}.webp`, import.meta.url); assert.ok(existsSync(p), f); total += statSync(p).size; } assert.ok(total < 1.6e6, String(total));
  const wall = compile(townMaterial(THREE.MeshStandardMaterial, {}, 'wall')), tar = compile(groundNoise(new THREE.MeshStandardMaterial(), 'tar')); assert.equal(wall.uniforms.uRoofTone, SCANS.roof.tone); assert.equal(tar.uniforms.uMap, SCANS.tar.lean);
  const px = new Uint8Array(12).fill(0); px[0] = 5; px[4] = 6; px[8] = 7; assert.deepEqual([...unstack(px, 1)], [5, 6, 7, 255]);
});
