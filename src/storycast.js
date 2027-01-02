// The people who are only in The Grove during a story: the officer, made in Blender (src/story, tools/officer), and others who wear the clothes of the character maker.
// The game server says who they are and where they stand (src/storygame.js); the bodies are made when a story begins.
import * as THREE from 'three';
import { read } from './look.js';
import { clothes, pictures } from './person.js';
import { makeWalker } from './scooter.js';
import { LOOKS } from './storycheck.js';
import { makeWalkerBody } from './walkers.js';

async function officer() {
  const [shape, pics] = await Promise.all([import('./story/officer.js'), pictures({ map: new URL('./story/officer.webp', import.meta.url).href, normalMap: new URL('./story/officer-n.webp', import.meta.url).href, roughnessMap: new URL('./story/officer-r.webp', import.meta.url).href })]);
  const mat = clothes(pics); mat.side = THREE.DoubleSide; return makeWalkerBody({ shape: shape.default, mat }, 'LR', 1.2, false, 'LR', false, 'him');
}
const dressed = look => { const body = makeWalker('adult', true); body.dress(read(look)); return body; };
export const bodyOf = async look => { if (look === LOOKS.officer) try { return await officer(); } catch { console.warn('The officer could not come, so somebody else wears the uniform.'); } return dressed(look); };

// onNew(body): once for each, for the light and the sky
export function makeCast(scene, { onNew = () => {} } = {}) {
  const all = new Map(), spare = new Map(); // spare: bodies by look, for the next story
  return {
    all, seen: () => [...all.values()].filter(p => p.n && p.body?.root.visible),
    get: id => all.get(id)?.n ?? null, node: id => { const p = all.get(id); return p ? p.n ??= { y: 0 } : null; },
    set(list) { // [[id, name, look]]
      for (const [id, p] of all) if (!list.some(q => q[0] === id && q[2] === p.look)) { all.delete(id); if (p.body) { p.body.root.visible = false; spare.set(p.look, p.body); } }
      for (const [id, name, look] of list) { const was = all.get(id); if (was) { was.name = name; continue; } const p = { id, name, look, n: null, body: spare.get(look) ?? null, tall: 1.75 }; spare.delete(look); all.set(id, p); if (!p.body) bodyOf(look).then(b => { b.root.visible = false; scene.add(b.root); onNew(b); if (all.get(id) === p) p.body = b; else spare.set(look, b); }).catch(e => console.warn(`${name} could not come today.`, e)); }
    },
    keep(here) { for (const [id, p] of all) if (!here.has(id)) p.n = null; }, // who is in none of the last messages is out of sight
    update(dt, camera, sight, floor) { for (const p of all.values()) { const { n, body } = p; if (!body) continue; const d = n && n.x !== undefined ? Math.hypot(n.x - camera.position.x, n.z - camera.position.z) : 1e9; body.root.visible = d < sight; if (!body.root.visible) continue; n.y = floor(n); if (body.mesh) body.mesh.castShadow = d < sight * 0.3; body.pose(n, dt); } },
  };
}
