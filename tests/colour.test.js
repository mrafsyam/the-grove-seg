// Colour pictures are sRGB, everything that holds numbers (normals, roughness, bumps, masks) is not, and the film curve is used once, at the very end.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync, readdirSync } from 'node:fs'; import * as THREE from 'three';
import { RECIPES, packed, pair } from '../src/maps.js';
const src = new URL('../src/', import.meta.url), read = f => readFileSync(new URL(f, src), 'utf8'), files = readdirSync(src).filter(f => f.endsWith('.js'));
test('normal and roughness maps stay linear', () => {
  for (const t of [...Object.keys(RECIPES).map(packed), ...Object.values(pair(Object.values(RECIPES)[0], [1, 1], 32))]) assert.equal(t.colorSpace, THREE.NoColorSpace);
  assert.match(read('person.js'), /if \(k === 'map'\) t\.colorSpace = THREE\.SRGBColorSpace/); assert.match(read('surfaces.js'), /tone\.colorSpace = THREE\.SRGBColorSpace/); assert.doesNotMatch(read('surfaces.js'), /lean\.colorSpace/);
});
test('bump pictures are made without a colour space', () => { const bumps = [...read('plaza.js').matchAll(/bumpMap: (picture\(.*?\)), bumpScale|joint = (picture\(.*?false\));/g)].map(m => m[1] ?? m[2]); assert.equal(bumps.length, 2); for (const b of bumps) assert.match(b, /, false\)$/); });
test('ACES Filmic is switched on and applied once, after the grade and before the screen colours', () => {
  const fx = read('fx.js'); assert.match(read('main.js'), /toneMapping = THREE\.ACESFilmicToneMapping; renderer\.outputColorSpace = THREE\.SRGBColorSpace/); assert.match(fx, /#include <tonemapping_fragment>.*\s*#include <colorspace_fragment>/);
  assert.equal(files.reduce((n, f) => n + read(f).split('#include <tonemapping_fragment>').length - 1, 0), 1); assert.match(fx, /toneMappingExposure = G\.exposure/);
});
test('the exposure at midday is between 0.9 and 1.05, and every time of day has one', () => { const all = Object.fromEntries([...read('world.js').matchAll(/(day|dusk|night): \{ shadow:.*?exposure: ([\d.]+) \}/g)].map(m => [m[1], +m[2]])); assert.deepEqual(Object.keys(all), ['day', 'dusk', 'night']); assert.ok(all.day >= 0.9 && all.day <= 1.05); });
test('one sun carries the shadows: the sky fills in less than 40 percent of it by day, and nothing lights everything flatly', () => {
  for (const f of files) assert.doesNotMatch(read(f), /new THREE\.(AmbientLight|HemisphereLight)/, f);
  const all = [...read('world.js').matchAll(/(day|dusk|night): \{ top:.*?light: ([\d.]+), shade: ([\d.]+)/g)]; assert.equal(all.length, 3); for (const [, name, light, shade] of all) if (name !== 'night') assert.ok(shade / light < 0.4, name);
});
test('the finishing contrast and the dark corners stay gentle', () => { const all = [...read('world.js').matchAll(/rim: ([\d.]+), curve: ([\d.]+), exposure/g)]; assert.equal(all.length, 3); for (const [, rim, curve] of all) { assert.ok(rim <= 0.3); assert.ok(curve <= 0.15); } });
