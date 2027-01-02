// What only the girl among the children has (tools/sculpt-girl.mjs, after Raf's sheets): two plaits with bows and clips, a pinafore dress, and the shape of her face.
import * as THREE from 'three';
import { CLOTH, HAIRS, idOf } from './look.js';
import { ease } from './sculpt.js';
import { BLANK } from './wardrobe.js';

let parts = null, coming = null; const raw = (s, T) => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < a.length; i++) a[i] = b.charCodeAt(i); return new T(a.buffer); };
const needs = look => !!look.sex && (idOf(look, 'hair') === 'plaits' || idOf(look, 'top') === 'pinafore'), lin = hex => new THREE.Color(hex).toArray();
export const girlReady = look => !needs(look) || !!parts, loadGirl = look => girlReady(look) ? Promise.resolve() : coming ??= import('./kid/girl.js').then(m => { parts = m.default; }).catch(e => { coming = null; throw e; });
// Kinds of points: a colour of their own, that of the hair, or that of the cloth. bones: hips, left and right thigh, for the dress, which hangs from her body and goes with her legs
export function girlGeometry(name, look, bones) {
  const o = parts[name], g = new THREE.BufferGeometry(), n = o.n, own = raw(o.c, Uint8Array), kind = raw(o.k, Uint8Array), dyes = [null, lin(HAIRS[look.hairColour][1]), lin(CLOTH[look.topColour][1])], C = new Float32Array(n * 3), uv = raw(o.u, Uint16Array), part = new Float32Array(n);
  for (let i = 0; i < n; i++) { const d = dyes[kind[i]]; part[i] = kind[i] === 1 ? 13 : 9; if (kind[i] !== 1) uv.set(BLANK, i * 2); for (let k = 0; k < 3; k++) C[i * 3 + k] = 1.5 * (own[i * 3 + k] / 255) ** 2 * (d ? d[k] : 1); }
  const set = (k, a, size, whole) => g.setAttribute(k, new THREE.BufferAttribute(a, size, whole)); set('position', Float32Array.from(raw(o.p, Int16Array), v => v / 30000), 3); set('normal', Float32Array.from(raw(o.nor, Int8Array), v => v / 127), 3); set('color', C, 3); set('uv', uv, 2, true); set('aPart', part, 1); set('aWear', new Float32Array(n * 3).fill(1), 3); set('aShade', new Uint8Array(n).fill(255), 1, true); set('aGlow', new Float32Array(n), 1);
  if (bones) { const w = raw(o.w, Uint8Array), J = new Uint8Array(n * 4), W = new Float32Array(n * 4); for (let i = 0; i < n; i++) { J.set(bones, i * 4); const l = w[i * 3] / 255, r = w[i * 3 + 1] / 255; W.set([1 - l - r, l, r, 0], i * 4); } set('skinIndex', J, 4); set('skinWeight', W, 4); }
  let index = raw(o.i, Uint16Array); if (bones && idOf(look, 'hair') === 'scarf') { const high = i => g.attributes.position.getY(i) > (g.attributes.position.getZ(i) > 0.03 ? 0.63 : 0.665); index = new Uint16Array(Array.from({ length: index.length / 3 }, (_, t) => [...index.subarray(t * 3, t * 3 + 3)]).filter(t => !t.every(high)).flat()); } // her straps and their frills lie under the scarf
  g.setIndex(new THREE.BufferAttribute(index, 1)); return g;
}
// Her face is that of the son made rounder: larger eyes a little further apart, a smaller nose, fuller cheeks, a short chin and the corners of the mouth up. In the place of younger() of kidface.js; E: [x, y, z] of an eye there
export const girlish = E => (x, y, z) => {
  const s = x < 0 ? -1 : 1, X = Math.abs(x), front = ease(0.03, 0.0, z), dx = X - E[0], dy = y - E[1], near = ease(0.038, 0.013, Math.hypot(dx / 1.1, dy)) * ease(0.012, 0.004, z) * ease(0.001, 0.0135, X), big = 0.16 * near; let a = X + dx * big, b = y + dy * big, c = z + (z - E[2]) * big * 0.9 - 0.0034 * near;
  a += 0.0016 * ease(0.008, 0.03, X) * near; const g = (v, w) => Math.exp(-((v / w) ** 2)), nose = g(X, 0.014) * g(y - 0.829, 0.013) * front; b += 0.0008 * nose; a *= 1 - 0.14 * nose;
  c -= 0.0020 * g(X, 0.0085) * g(y - 0.8275, 0.0075) * front; const cheek = g(X - 0.047, 0.022) * g(y - 0.815, 0.024) * ease(0.055, 0.02, z); a += 0.0034 * cheek; c -= 0.0022 * cheek; b += 0.0026 * ease(0.800, 0.775, y) * front; const lips = g(y - 0.8085, 0.008) * front; b += 0.0031 * lips * g(X - 0.0185, 0.0085); return [s * a, b, c];
};
