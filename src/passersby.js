// People out for a walk: they follow the edge of the streets, turning where streets meet. No rendering here, so it can be tested in Node.
import { angleDiff, forward, headingOf, right } from './geo.js';
import { PACES, changeGait } from './gait.js';
import { giveWay, sidestep } from './company.js';

const GAP = 7;
export class Streets { // points along every street, joined to their neighbours
  constructor(roads, inside) {
    const all = []; this.nodes = [];
    for (const r of roads) { let last = null; r.p.forEach((b, i) => { const a = r.p[i - 1] ?? b, k = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / GAP)); for (let j = i ? 1 : k; j <= k; j++) { const x = a[0] + (b[0] - a[0]) * j / k, z = a[1] + (b[1] - a[1]) * j / k; if (!inside(x, z)) { last = null; continue; } const q = { x, z, w: r.w, r, to: [], end: (i === 0 || i === r.p.length - 1) && j === k }; all.push(q); if (last) { last.to.push(q); q.to.push(last); } last = q; } }); }
    const on = new Map(); for (const q of all) on.has(q.r) ? on.get(q.r).push(q) : on.set(q.r, [q]);
    for (const q of all) if (q.end) for (const [o, points] of on) { if (o === q.r) continue; let best = null, d = q.w / 2 + 5; for (const p of points) if (Math.hypot(p.x - q.x, p.z - q.z) < d) { best = p; d = Math.hypot(p.x - q.x, p.z - q.z); } if (best && !q.to.includes(best)) { q.to.push(best); best.to.push(q); } }
    const seen = new Set(); for (const q of all) { if (seen.has(q)) continue; const part = [q]; seen.add(q); for (const p of part) for (const o of p.to) if (!seen.has(o)) { seen.add(o); part.push(o); } if (part.length > this.nodes.length) this.nodes = part; } // the biggest connected part
  }
  next(from, at, rand = Math.random) { // mostly straight on, sometimes round a corner, and back only at a dead end
    const on = at.to.filter(q => q !== from); if (!on.length) return from ?? at.to[0]; if (on.length === 1 || !from) return on[Math.floor(rand() * on.length)];
    const h = headingOf(at.x - from.x, at.z - from.z), score = on.map(q => rand() * 1.5 + 0.5 * Math.cos(angleDiff(headingOf(q.x - at.x, q.z - at.z), h))); return on[score.indexOf(Math.max(...score))];
  }
}
// The place to walk to: beside the point `at`, on her side of the street as she comes from `from`; `inn` moves it towards the middle.
export function beside(from, at, side, inn = 0) { const [rx, rz] = right(headingOf(at.x - from.x, at.z - from.z)), o = Math.max(0, at.w / 2 + 0.7 - inn) * side; return { x: at.x + rx * o, z: at.z + rz * o }; }
// Puts her on a street between lo and hi metres from you, out of your sight unless you are only just setting off.
export function joinStreet(n, streets, you, facing, lo, hi, start = false, rand = Math.random) {
  const [fx, fz] = forward(facing), fit = streets.nodes.filter(q => { const x = q.x - you.x, z = q.z - you.z, d = Math.hypot(x, z), ahead = (x * fx + z * fz) / d; return d > lo && d < hi && (start || ahead < 0.1 && !streets.seen?.(q.x, q.z)); }); if (!fit.length && !start) return n;
  const at = (fit.length ? fit : streets.nodes)[Math.floor(rand() * (fit.length || streets.nodes.length))], from = at.to[Math.floor(rand() * at.to.length)], p = beside(from, at, n.side ?? 1); return Object.assign(n, p, { from, at, inn: 0, h: headingOf(at.x - from.x, at.z - from.z), v: 0, y: 0, look: 0, stuck: 0, side: n.side ?? 1 });
}
// The two with a post: the guard at the gate, and the sweeper along the way in
export function postOf(name, W, ground) {
  const { start, grove: G } = W, [fx, fz] = forward(start.h), [rx, rz] = right(start.h); return name === 'guard' ? postNear(G.x + rx * 3.5 - fx * 5, G.z + rz * 3.5 - fz * 5, start.h + Math.PI, ground) : postNear(start.x + fx * 17 + rx * 7, start.z + fz * 17 + rz * 7, start.h + Math.PI * 1.25, ground);
}
// Somebody with a post, such as the guard: stands there, watches you go by, and steps back to it after making room.
export function keepPost(n, you, dt, ground, indoors = false) {
  const dx = you.x - n.x, dz = you.z - n.z, d = Math.hypot(dx, dz) || 0.01, hx = n.post.x - n.x, hz = n.post.z - n.z, home = Math.hypot(hx, hz), safe = indoors ? null : sidestep(n, you), near = d < 12, goal = safe ?? (home > 0.4 && d > 2 ? n.post : null);
  const turn = angleDiff(goal ? headingOf(goal.x - n.x, goal.z - n.z) : near ? n.h + Math.max(-1.2, Math.min(1.2, angleDiff(headingOf(dx, dz), n.post.h))) + angleDiff(n.post.h, n.h) : n.post.h, n.h); n.h += Math.sign(turn) * Math.min(Math.abs(turn), Math.min(safe ? 9 : 2, Math.abs(turn) * 3) * dt);
  n.look = near && !goal ? Math.max(-0.6, Math.min(0.6, angleDiff(headingOf(dx, dz), n.h))) : 0; n.v += ((safe ? 2.4 : goal ? home > 6 ? PACES.run : home > 2.5 ? PACES.jog : 1 : 0) - n.v) * Math.min(1, dt * 8); if (n.v < 0.02) n.v = 0; const [fx, fz] = forward(n.h), v = n.v; n.x += fx * v * dt; n.z += fz * v * dt; if (!indoors) giveWay(n, you); ground.settle(n); n.v = v; return n;
}
// A clear place for a post: as near as possible to (x, z), off the road.
export function postNear(x, z, h, ground) {
  for (let r = 0; r < 12; r += 0.5) for (let a = 0; a < 16; a++) { const p = { x: x + Math.sin(a * Math.PI / 8) * r, z: z + Math.cos(a * Math.PI / 8) * r, h: 0, v: 0 }, q = { ...p }; ground.settle(q); if (Math.hypot(q.x - p.x, q.z - p.z) < 0.01 && !ground.road(p.x, p.z) && !ground.water(p.x, p.z)) return { x: p.x, z: p.z, h }; }
  return { x, z, h };
}
export function onStreet(n, pace, streets, you, facing, ground, dt, indoors = false, rand = Math.random, fit = 1) {
  pace *= changeGait(n, dt, rand, fit); const dx = you.x - n.x, dz = you.z - n.z, d = Math.hypot(dx, dz) || 0.01, [lx, lz] = forward(facing);
  if (!n.way && d > 130 && Math.abs(you.v) < 14 && -(dx * lx + dz * lz) / d < 0.15) { const x = n.x, z = n.z; joinStreet(n, streets, you, facing, 45, 100, false, rand); if (n.x !== x || n.z !== z) { ground.settle(n); return n; } } // so that the streets near you are never empty
  let goal = beside(n.from, n.at, n.side, n.inn), left = Math.hypot(goal.x - n.x, goal.z - n.z); if (left < 1.1 + Math.max(0, n.v - 1.5) * 0.35) { const to = n.way?.get(n.at) ?? streets.next(n.from, n.at, rand); n.from = n.at; n.at = to; n.inn = Math.max(0, n.inn - 0.5); goal = beside(n.from, n.at, n.side, n.inn); }
  const safe = indoors ? null : sidestep(n, you); if (safe) goal = safe; const turn = angleDiff(headingOf(goal.x - n.x, goal.z - n.z), n.h), want = safe ? 2.6 : pace > 1.8 ? Math.max(0.9, pace * Math.max(0.2, Math.min(1, 1.25 - Math.abs(turn)))) : pace * (Math.abs(turn) > 1 ? 0.35 : 1); // slows down for corners
  n.h += Math.sign(turn) * Math.min(Math.abs(turn), Math.min(safe ? 9 : 2.6, Math.abs(turn) * 4) * dt);
  const seen = angleDiff(headingOf(dx, dz), n.h); n.look = d < 8 && Math.abs(seen) < 1.6 ? Math.max(-0.6, Math.min(0.6, seen)) : 0; n.v += (want - n.v) * Math.min(1, dt * (safe ? 12 : 4));
  const [fx, fz] = forward(n.h), x = n.x, z = n.z, speed = n.v; n.x += fx * speed * dt; n.z += fz * speed * dt; if (!indoors) giveWay(n, you); ground.settle(n); if (ground.water(n.x, n.z)) { n.x = x; n.z = z; } n.v = speed;
  const got = (n.x - x) * fx + (n.z - z) * fz; n.stuck = got < speed * dt * 0.4 ? n.stuck + dt : Math.max(0, n.stuck - dt); if (n.stuck > 0.6) { n.stuck = 0; n.inn += 1; if (n.inn > 4) { n.inn = 0; [n.from, n.at] = [n.at, n.from]; } } // a tree or a fence: nearer the middle, and in the end back the way she came
  return n;
}
