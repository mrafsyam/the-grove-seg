// The furniture and kitchen things as three.js shapes: CC0 models (see tools/pack-house.py), fetched when the first home opens.
import * as THREE from 'three';
import { PIECES } from './fittings.js';
import { pictures } from './person.js';

const FROM = { sofas: () => import('./house/sofas.js'), living: () => import('./house/living.js'), kitchen: () => import('./house/kitchen.js') }, PICS = import.meta.glob('./house/*.webp', { eager: true, query: '?url', import: 'default' });
const raw = (s, T) => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < a.length; i++) a[i] = b.charCodeAt(i); return new T(a.buffer); }, sets = {}, made = {};
export function shapeOf(p) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(raw(p.position, Int16Array), v => v * 2 / 32767), 3)); g.setAttribute('normal', new THREE.BufferAttribute(raw(p.normal, Int8Array), 3, true)); g.setAttribute('uv', new THREE.BufferAttribute(raw(p.uv, Uint16Array), 2, true));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3)); g.setIndex(new THREE.BufferAttribute(raw(p.index, Uint16Array), 1)); g.computeBoundingSphere(); return { g, size: p.size };
}
export const piece = kind => made[kind] ??= (async () => { const set = await (sets[PIECES[kind].set] ??= FROM[PIECES[kind].set]().then(m => m.default)), pic = PICS[`./house/${kind}.webp`]; return { ...shapeOf(set[kind]), map: pic ? (await pictures({ map: pic })).map ?? null : null }; })().catch(e => { delete made[kind]; delete sets[PIECES[kind].set]; throw e; });
