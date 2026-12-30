// Scanned materials (Poly Haven and ambientCG, CC0), packed by tools/pack-surfaces.py: the colour, bumps and roughness of real
// tarmac, concrete, soil, lawn, plaster and roof tiles. Until a scan arrives the surface is smooth and plainly coloured.
import * as THREE from 'three';
import { packed } from './maps.js';

const url = (f) => new URL(`./surfaces/${f}.webp`, import.meta.url).href, NAMES = ['tar', 'slab', 'dirt', 'grass', 'wall', 'roof'];
const plain = (r, g, b, a, space) => { const t = new THREE.DataTexture(new Uint8Array([r, g, b, a]), 1, 1); if (space) t.colorSpace = space; t.needsUpdate = true; return t; };
const settle = t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; };
// tone: colour around an average of 0.3. lean: red and green lean the normal along u and v, blue is roughness.
export const SCANS = Object.fromEntries(NAMES.map(n => [n, { tone: { value: plain(149, 149, 149, 255, THREE.SRGBColorSpace) }, lean: { value: plain(128, 128, 224, 255) } }]));
// Three grey squares stacked in one picture become the red, green and blue of one texture.
export function unstack(px, n) { const out = new Uint8Array(n * n * 4), k = n * n * 4; for (let i = 0; i < k; i += 4) { out[i] = px[i]; out[i + 1] = px[i + k]; out[i + 2] = px[i + 2 * k]; out[i + 3] = 255; } return out; }
const picture = f => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url(f); });
export function loadScans() {
  return Promise.all(NAMES.map(async n => {
    try {
      const [c, s] = await Promise.all([picture(n), picture(n + '-n')]), size = s.width, q = document.createElement('canvas'); q.width = size; q.height = size * 3;
      const g = q.getContext('2d', { willReadFrequently: true }); g.drawImage(s, 0, 0); const lean = new THREE.DataTexture(unstack(g.getImageData(0, 0, size, size * 3).data, size), size, size);
      const tone = new THREE.Texture(c); tone.flipY = false; tone.colorSpace = THREE.SRGBColorSpace; SCANS[n].tone.value = settle(tone); SCANS[n].lean.value = settle(lean);
    } catch { SCANS[n].lean.value = packed(n); console.warn(`The ${n} scan did not load; using a generated surface.`); }
  }));
}
// Two samples, the second turned and shifted, traded by slow noise so the repeat does not show.
export const SCAN = /* glsl */`
  vec3 sTone; vec4 sLean;
  void scan(sampler2D tone, sampler2D lean, vec2 q, float mixed) {
    vec4 a = texture2D(lean, q); vec3 c = texture2D(tone, q).rgb; a.xy = a.xy * 2.0 - 1.0;
    if (mixed > 0.0) { vec2 r = mat2(0.68, 0.51, -0.51, 0.68) * q + 0.37; vec4 b = texture2D(lean, r); b.xy = mat2(0.8, -0.6, 0.6, 0.8) * (b.xy * 2.0 - 1.0); a = mix(a, b, mixed); c = mix(c, texture2D(tone, r).rgb, mixed); }
    sTone = c / 0.3; sLean = a;
  }`;
