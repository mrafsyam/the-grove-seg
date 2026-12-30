// The neighbour who strolls near you: a CC0 model with bones (see tools/pack-neighbour.py). Where she goes is in company.js.
import { EYES, MOUTHS } from './faces.js';
import { nod, runniness } from './gait.js';
import { strength } from './greet.js';
import { assemble, clothes, geometryOf, pictures } from './person.js';

const url = { map: new URL('./neighbour/neighbour.webp', import.meta.url).href, normalMap: new URL('./neighbour/neighbour-n.webp', import.meta.url).href, roughnessMap: new URL('./neighbour/neighbour-r.webp', import.meta.url).href };
let shape, pics;
export async function loadNeighbour() { const p = pictures(url); shape ??= (await import('./neighbour/shape.js')).default; pics = await p; }
export function makeNeighbour(mat = clothes(pics, MOUTHS.neighbour, EYES.neighbour)) {
  const { root, mesh, bones: b, J } = assemble(shape, geometryOf(shape), mat); let far = 0, much = 0, look = 0, t = 0, run = 0;
  // Short steps, as a long skirt allows; standing still she breathes and turns her head towards you.
  function pose(n, dt) {
    const v = Math.abs(n.v), k = Math.min(1, dt * 8); t += dt; run += (runniness(v, 1.05) - run) * k; far += v * dt * Math.max(4.6, 8.2 - v); much += (Math.min(1, v / 0.9) - much) * k; look += ((n.look ?? 0) - look) * Math.min(1, dt * 4); const w = Math.sin(far), c = Math.cos(far), big = Math.min(0.4, 0.21 + v * 0.05), air = Math.sin(t * 1.7) * 0.008;
    root.position.set(n.x, n.y, n.z); root.rotation.y = -n.h; b.hips.position.copy(J.hips); b.hips.position.y += much * (0.02 * run * w * w - 0.012 * (1 - Math.abs(c))); b.hips.rotation.set(-0.02 * much - 0.14 * run, -0.05 * w * much, 0.015 * c * much, 'YXZ'); b.chest.rotation.set(air - 0.08 * run, (0.07 + 0.09 * run) * w * much, 0, 'YXZ'); b.head.rotation.set(0.2 * run - air, -look - 0.03 * w * much, 0, 'YXZ');
    for (const [s, d] of [['L', -1], ['R', 1]]) { const a = w * d, q = Math.max(0, c * d); b['thigh' + s].rotation.x = much * (a * big + 0.03); b['shin' + s].rotation.x = -much * q * (0.32 + 0.3 * run); b['foot' + s].rotation.x = much * (q * 0.16 - a * 0.1); b['arm' + s].rotation.x = -a * 0.06 * much + air; }
    const g = strength(n.act); if (mat.userData.smile) mat.userData.smile.value = n.act?.smile ? g : 0; if (g > 0) nod(b, g, n.act.t);
  }
  return { root, mesh, bones: b, J, pose, swing: '', long: true };
}
