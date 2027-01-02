// The people who walk round The Grove: CC0 models with bones (see tools/pack-walkers.py and tools/pack-crowd.py). Where they go is in passersby.js.
import * as THREE from 'three';
import { EYES, MOUTHS } from './faces.js';
import { nod, runniness, stride, wave } from './gait.js';
import { strength } from './greet.js';
import { CROWD } from './crowd/index.js';
import { runPose, strideLength } from './run.js';
import { WAYS, another, buildOf, herStance } from './herstance.js';
import { stanceOf, standAs } from './stance.js';
import { assemble, clothes, freeHands, geometryOf, pictures } from './person.js';

const FROM = {
  tracksuit: [() => import('./walkers/tracksuit.js'), { map: new URL('./walkers/tracksuit.webp', import.meta.url).href, normalMap: new URL('./walkers/tracksuit-n.webp', import.meta.url).href, roughnessMap: new URL('./walkers/tracksuit-r.webp', import.meta.url).href }],
  casual: [() => import('./walkers/casual.js'), { map: new URL('./walkers/casual.webp', import.meta.url).href, normalMap: new URL('./walkers/casual-n.webp', import.meta.url).href, roughnessMap: new URL('./walkers/casual-r.webp', import.meta.url).href }],
  jeans: [() => import('./walkers/jeans.js'), { map: new URL('./walkers/jeans.webp', import.meta.url).href, normalMap: new URL('./walkers/jeans-n.webp', import.meta.url).href, roughnessMap: new URL('./walkers/jeans-r.webp', import.meta.url).href }],
};
const WALKERS = [{ name: 'tracksuit', pace: 1.75 }, { name: 'casual', pace: 1.2 }, { name: 'jeans', pace: 1.35 }].map(w => ({ ...w, swing: 'LR' })); // metres a second
export const PEOPLE = CROWD.flatMap((w, i) => i % 6 === 2 && WALKERS[(i - 2) / 6] ? [WALKERS[(i - 2) / 6], w] : [w]); // everybody, well mixed
const MEN = new Set(['melayu', 'kopiah', 'batik', 'jacket', 'uncle', 'cardigan', 'kurta', 'office', 'turban', 'guard', 'rider', 'gardener']); for (const p of PEOPLE) { p.man = MEN.has(p.name); p.stands = p.man ? 'him' : p.name === 'sweeper' ? '' : 'her'; } // the men, who stand as Father does, and the women; the sweeper leans on his broom
const SOME = { knit: ['down'], pyjamas: ['down'], tracksuit: ['down'], tudung: ['down'], jeans: ['clasped', 'down'], sundress: ['clasped', 'down'] }; for (const p of PEOPLE) p.ways = SOME[p.name] ?? WAYS; // these were made with a hand against their clothes, which tear if it goes too far
export async function loadWalker(w) { const [shape, url] = FROM[w.name] ?? [w.shape, { map: w.map, normalMap: w.normalMap }], p = pictures(url); const mat = clothes(await p, MOUTHS[w.name], EYES[w.name]); if (w.name === 'batik') mat.userData.smile = null; return { shape: (await shape()).default, mat }; } // he is smiling already
export function makeWalkerBody({ shape, mat }, swing = 'LR', pace = 1.2, long = false, arms = swing, free = false, stands = '', ways = WAYS, choose = another) { // swing: the arms that hang free; arms: those that can wave; free: cut the hands loose first; stands: 'him', as Father does, or 'her', in one of the ways of the women; ways: which of them suit her; choose: one of those, anew after every walk
  const whole = assemble(shape, geometryOf(shape), mat), { root, mesh, bones: b, J } = whole; if (free) freeHands(whole, swing); let far = 0, much = 0, look = 0, t = 0, run = 0; const side = arms.includes('R') ? 'R' : arms && 'L'; mesh.frustumCulled = true; mesh.geometry.computeBoundingBox(); const tall = mesh.geometry.boundingBox.max.y; mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 1.4);
  const leg = J.thighL.y - J.footL.y, soles = [0, 0]; { const P = mesh.geometry.attributes.position; for (let i = 0; i < P.count; i++) if (P.getY(i) < 0.05) for (const s of 'LR') if (Math.abs(P.getX(i) - J['foot' + s].x) < 0.07) { const z = P.getZ(i) - J['foot' + s].z; soles[0] = Math.min(soles[0], z); soles[1] = Math.max(soles[1], z); } }
  const rig = { bones: b, J, hips: 'hips', chest: 'chest', head: 'head', foot: 'foot', ankle: s => J['foot' + s], ground: J.footL.y, toe: Math.max(-0.22, soles[0]), heel: Math.min(0.09, soles[1]), leg: J.thighL.distanceTo(J.shinL) + J.shinL.distanceTo(J.footL) };
  const build = stands === 'her' && buildOf(mesh.geometry, shape.bones, J), made = {}, hers = way => made[way] ??= herStance(J, build, way, swing); let stance = stands === 'him' ? stanceOf(J, { arms: swing, hands: true }) : build && hers(choose(ways)), away = false;
  function pose(n, dt) { // the feet cover the ground she covers, so they do not slide
    const v = Math.abs(n.v); run += (runniness(v, pace) - run) * Math.min(1, dt * 6); const big = Math.min(long ? 0.5 : 0.78, 0.26 + v * 0.1), gone = Math.min(1, run * 2.2), stepping = 4 * Math.sin(big) * leg * 1.12, step = stepping + (strideLength(v, rig.leg) * (long ? 0.74 : 1) - stepping) * gone; t += dt; far += v * dt * 2 * Math.PI / step; much += (Math.min(1, v / 0.8) - much) * Math.min(1, dt * 8); look += ((n.look ?? 0) - look) * Math.min(1, dt * 4);
    root.position.set(n.x, n.y, n.z); root.rotation.y = -n.h; if (stance) for (const s of 'LR') for (const l of ['thigh', 'shin', 'foot', 'hand']) b[l + s].rotation.set(0, 0, 0); stride(b, J, { w: Math.sin(far), c: Math.cos(far), big, much, run, leg, swing, arm: 0.12 + Math.min(v, 2) * 0.16, air: Math.sin(t * 1.8) * 0.008, look, skirt: long }); if (build && much > 0.9 !== away) { away = !away; if (away) stance = hers(choose(ways)); } if (stance && much < 1) { const k = 1 - much, air = Math.sin(t * 1.8) * 0.008; standAs(stance, b, k); b.chest.rotation.x += air * k; b.head.rotation.x -= air * k; b.head.rotation.y -= look * k; } if (gone > 0.001) runPose(rig, far, step, long ? 0 : Math.max(0, run * 2 - 1), gone * much, { side: 1, look, swing, lean: swing ? 1 : 0.12 }); // long clothes: shorter steps
    const k = strength(n.act); if (mat.userData.smile) mat.userData.smile.value = n.act?.smile ? k : 0; if (k > 0) n.act.wave && side ? wave(b, side, k, t, n.act.high) : nod(b, k, n.act.t);
  }
  return { root, mesh, bones: b, J, rig, pose, tall, swing, long };
}
