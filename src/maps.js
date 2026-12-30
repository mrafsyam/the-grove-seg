// Normal and roughness maps, generated at start-up. Every map tiles without a seam.
import * as THREE from 'three';

const hash = (x, y, s) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const wrap = (i, n) => ((i % n) + n) % n;
const value = (u, v, a, b, s) => { // smooth noise with a x b bumps per tile
  const x = u * a, y = v * b, i = Math.floor(x), j = Math.floor(y), e = t => t * t * (3 - 2 * t), f = e(x - i), g = e(y - j), h = (p, q) => hash(wrap(p, a), wrap(q, b), s);
  return (h(i, j) * (1 - f) + h(i + 1, j) * f) * (1 - g) + (h(i, j + 1) * (1 - f) + h(i + 1, j + 1) * f) * g;
};
const fbm = (u, v, a, b, s, n = 4) => { let t = 0, k = 0.5, sum = 0; for (let i = 0; i < n; i++) { t += k * value(u, v, a << i, b << i, s + i); sum += k; k /= 2; } return t / sum; };
const cells = (u, v, n, s) => { // distance to the nearest and second nearest scattered point, in cells
  const x = u * n, y = v * n, i = Math.floor(x), j = Math.floor(y); let a = 9, b = 9;
  for (let q = j - 1; q <= j + 1; q++) for (let p = i - 1; p <= i + 1; p++) { const X = wrap(p, n), Y = wrap(q, n), d = Math.hypot(p + hash(X, Y, s) - x, q + hash(X, Y, s + 9) - y); if (d < a) { b = a; a = d; } else if (d < b) b = d; }
  return [a, b];
};
const step = (a, b, t) => { t = Math.min(1, Math.max(0, (t - a) / (b - a))); return t * t * (3 - 2 * t); };

// height(u, v) 0..1, how strongly it bends the light, and roughness from the height h at that point
export const RECIPES = {
  tar: { bend: 7, height: (u, v) => { const [a] = cells(u, v, 44, 3), [b] = cells(u, v, 90, 5); return 0.62 * (1 - Math.min(1, a * 1.25)) + 0.2 * (1 - Math.min(1, b)) + 0.18 * fbm(u, v, 5, 5, 7); }, rough: h => 0.92 - 0.34 * step(0.3, 0.75, h) }, // tops of the stones are polished
  grass: { bend: 9, height: (u, v) => 0.45 * value(u + 0.03 * value(u, v, 9, 9, 1), v, 88, 22, 2) + 0.35 * value(u, v + 0.03 * value(u, v, 7, 7, 4), 26, 80, 5) + 0.2 * fbm(u, v, 6, 6, 8), rough: h => 0.98 - 0.2 * h },
  dirt: { bend: 6, height: (u, v) => { const [a] = cells(u, v, 13, 21); return 0.65 * fbm(u, v, 6, 6, 11, 5) + 0.35 * step(0.42, 0.12, a) * (hash(Math.floor(u * 13), Math.floor(v * 13), 4) > 0.35 ? 1 : 0.6); }, rough: h => 1 - 0.16 * h },
  slab: { bend: 3, height: (u, v) => 0.6 * fbm(u, v, 24, 24, 31) + 0.4 * (1 - step(0.05, 0.22, cells(u, v, 19, 33)[0])) * -0.6 + 0.3, rough: h => 0.93 - 0.22 * h },
  wall: { bend: 2.6, height: (u, v) => 0.55 * fbm(u, v, 30, 30, 41) + 0.45 * fbm(u, v, 4, 5, 45), rough: h => 0.95 - 0.16 * h },
  roof: { bend: 6, height: (u, v) => { const y = v * 6, r = Math.floor(y), f = y - r, x = u * 8 + (r % 2) * 0.5; return 0.55 * Math.sqrt(Math.abs(Math.sin(x * Math.PI))) * step(0, 0.12, f) + 0.35 * (1 - f) * step(0, 0.1, f) + 0.1 * fbm(u, v, 16, 16, 51); }, rough: h => 1 - 0.12 * h }, // six courses, staggered
  leaf: { bend: 7, height: (u, v) => { const [a, b] = cells(u, v, 15, 61); return 0.75 * Math.min(1, (b - a) * 1.6) + 0.25 * value(u, v, 30, 30, 63); }, rough: h => 0.8 - 0.28 * h },
  water: { bend: 5, height: (u, v) => fbm(u, v, 5, 7, 71, 4), rough: h => 0.1 + 0.1 * h },
  leather: { bend: 4, height: (u, v) => { const [a, b] = cells(u, v, 34, 81); return Math.min(1, (b - a) * 2.6); }, rough: h => 0.78 - 0.22 * h },
  plastic: { bend: 2.2, height: (u, v) => { const [a] = cells(u, v, 48, 91); return 1 - Math.min(1, a * 1.1); }, rough: h => 0.7 - 0.12 * h },
};
// Packed bytes: red and green lean the normal along u and v, blue is roughness, alpha is height.
export function bake({ height, bend, rough }, size = 256, high = size) {
  const H = new Float32Array(size * high), out = new Uint8Array(size * high * 4), byte = t => Math.round(255 * Math.min(1, Math.max(0, t)));
  for (let j = 0; j < high; j++) for (let i = 0; i < size; i++) H[j * size + i] = height(i / size, j / high);
  const at = (i, j) => H[wrap(j, high) * size + wrap(i, size)];
  for (let j = 0; j < high; j++) for (let i = 0; i < size; i++) { const x = (at(i - 1, j) - at(i + 1, j)) * bend * 0.5, y = (at(i, j - 1) - at(i, j + 1)) * bend * 0.5, l = Math.hypot(x, y, 1), o = (j * size + i) * 4, h = at(i, j); out[o] = byte(x / l * 0.5 + 0.5); out[o + 1] = byte(y / l * 0.5 + 0.5); out[o + 2] = byte(rough(h)); out[o + 3] = byte(h); }
  return out;
}
const texture = (data, w, h) => { const t = new THREE.DataTexture(data, w, h); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; };
const made = {};
export const packed = name => made[name] ??= texture(bake(RECIPES[name]), 256, 256);
// The same data split the way three's own materials want it: { normalMap, roughnessMap }
export function pair(recipe, repeat, w = 256, h = w) {
  const d = bake(recipe, w, h), n = new Uint8Array(d.length), r = new Uint8Array(d.length);
  for (let i = 0; i < d.length; i += 4) { const x = d[i] / 127.5 - 1, y = d[i + 1] / 127.5 - 1; n[i] = d[i]; n[i + 1] = d[i + 1]; n[i + 2] = Math.round(127.5 + 127.5 * Math.sqrt(Math.max(0, 1 - x * x - y * y))); r[i] = r[i + 1] = r[i + 2] = d[i + 2]; n[i + 3] = r[i + 3] = 255; }
  const o = { normalMap: texture(n, w, h), roughnessMap: texture(r, w, h) }; for (const t of Object.values(o)) t.repeat.set(...repeat); return o;
}
