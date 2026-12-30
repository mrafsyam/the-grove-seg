import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import * as THREE from 'three';
import SKIES from '../src/skies.json' with { type: 'json' };
import { POWER, hazeOf, shineOf, skyLight, sunOf } from '../src/sky.js';
import { softShadows, sunSize } from '../src/fx.js';
import { townMaterial } from '../src/build.js';

const at = (c, [x, y, z]) => { const v = new THREE.Vector3(); [0.886227, 1.023328 * y, 1.023328 * z, 1.023328 * x, 0.858086 * x * y, 0.858086 * y * z, 0.743125 * z * z - 0.247708, 0.858086 * x * z, 0.429043 * (x * x - y * y)].forEach((k, i) => v.addScaledVector(c[i], k)); return v; };
test('every time of day has its photograph, a sun above the horizon and a haze colour', () => { for (const n of Object.keys(POWER)) { assert.ok(existsSync(new URL(`../src/sky/${n}.webp`, import.meta.url)), n); const s = sunOf(n); assert.ok(s[1] >= 0.19 && Math.abs(Math.hypot(...s) - 1) < 1e-9); assert.ok(hazeOf(n).every(v => v > 0 && v < 1)); assert.ok(shineOf(n, 1) > 0); } assert.deepEqual(Object.keys(SKIES), Object.keys(POWER)); });
test('the sky lights the ground by the amount asked for, and from above more than from below', () => { for (const n of Object.keys(POWER)) { const c = skyLight(n, 1.5, [0.1, 0.1, 0.1]), l = v => v.x * 0.2126 + v.y * 0.7152 + v.z * 0.0722, up = l(at(c, [0, 1, 0])), down = l(at(c, [0, -1, 0])); assert.ok(Math.abs(up - 1.5) < 0.2, `${n} ${up}`); assert.ok(down < up * 0.4, `${n} ${down}`); } });
test('soft shadows replace the filter once and leave the shader balanced', () => { const r = { shadowMap: {} }; softShadows(r, false); softShadows(r, false); const c = THREE.ShaderChunk.shadowmap_pars_fragment; assert.equal(c.split('vec2 softDisk(').length, 2); assert.equal(c.split('{').length, c.split('}').length); assert.equal(c.split(/#if/).length, c.split('#endif').length); assert.ok(c.indexOf('vec2 softDisk(') < c.indexOf('softDisk(i')); assert.equal(r.shadowMap.type, THREE.BasicShadowMap); const l = new THREE.DirectionalLight(); sunSize(l.shadow, 0.045); assert.ok(l.shadow.radius > 0); });
test('town materials take their shade from the sky', () => { for (const k of [null, 'wall', 'leaf']) { const s = { uniforms: {}, ...{ vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader } }; townMaterial(THREE.MeshStandardMaterial, {}, k).onBeforeCompile(s); assert.equal(s.fragmentShader.split('irradiance += shadeAt').length, 2); assert.equal(s.uniforms.uShade.value.length, 9); } });
