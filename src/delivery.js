// The delivery rider: now and then comes in through the gate, stops in front of somebody's house, sounds the horn, and rides out again.
// The way there and back is worked out without drawing, so it can be tested in Node.
import { angleDiff, forward, headingOf, inPolygon, right } from './geo.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), HOURS = [8.5, 23];
export const delivering = hour => hour >= HOURS[0] && hour < HOURS[1];
export function shortest(nodes, from) { // for every point of the streets, the one before it on the way from `from`
  const far = new Map([[from, 0]]), via = new Map(), todo = [[0, from]]; const push = e => { let i = todo.push(e) - 1; while (i) { const p = (i - 1) >> 1; if (todo[p][0] <= todo[i][0]) break; [todo[p], todo[i]] = [todo[i], todo[p]]; i = p; } }, pop = () => { const top = todo[0], e = todo.pop(); if (todo.length) { todo[0] = e; let i = 0; for (;;) { let k = i; for (const c of [2 * i + 1, 2 * i + 2]) if (c < todo.length && todo[c][0] < todo[k][0]) k = c; if (k === i) break; [todo[k], todo[i]] = [todo[i], todo[k]]; i = k; } } return top; };
  while (todo.length) { const [d, q] = pop(); if (d > far.get(q)) continue; for (const o of q.to) { const e = d + Math.hypot(o.x - q.x, o.z - q.z); if (e < (far.get(o) ?? 1e9)) { far.set(o, e); via.set(o, q); push([e, o]); } } } return { far, via };
}
const nearest = (nodes, x, z) => nodes.reduce((a, q) => Math.hypot(q.x - x, q.z - z) < Math.hypot(a.x - x, a.z - z) ? q : a, nodes[0]);
export class Delivery { // streets: all the roads, in and out of The Grove; houses: [{ x, z, h }]; gate: { x, z }
  constructor(streets, houses, gate, outline, rand = Math.random) {
    Object.assign(this, { houses, rand, n: null, wait: 15 + rand() * 40 }); const { nodes } = streets, door = nearest(nodes, gate.x, gate.z), out = shortest(nodes, door), outside = q => !inPolygon(q.x, q.z, outline), clean = q => { for (let n = 0; q !== door; q = out.via.get(q)) if (!outside(q) && ++n > 3) return false; return true; };
    const away = nodes.filter(q => out.far.has(q) && outside(q) && out.far.get(q) > 120 && out.far.get(q) < 260 && clean(q)); this.nodes = nodes; this.from = away.reduce((a, q) => Math.abs(out.far.get(q) - 190) < Math.abs(out.far.get(a) - 190) ? q : a, away[0]); this.ways = shortest(nodes, this.from); this.inside = nodes.filter(q => !outside(q) && this.ways.far.has(q));
  }
  plan(house) { // the points to ride along: on the left half of the road, to the front of the house and back
    const [fx, fz] = forward(house.h), stop = nearest(this.inside, house.x + fx * 11, house.z + fz * 11), way = [stop]; while (way[0] !== this.from) way.unshift(this.ways.via.get(way[0]));
    const side = list => list.map((q, i) => { const a = list[Math.max(0, i - 1)], b = list[Math.min(list.length - 1, i + 1)], [rx, rz] = right(headingOf(b.x - a.x, b.z - a.z)), o = q.w / 4; return [q.x - rx * o, q.z - rz * o, q.w]; }); return { there: side(way), back: side([...way].reverse()), stop };
  }
  come(house = this.houses[Math.floor(this.rand() * this.houses.length)]) { const p = this.plan(house), [[x, z], [a, b]] = p.there; this.n = { x, z, y: 0, h: headingOf(a - x, b - z), v: 0, look: 0, lean: 0, act: null }; Object.assign(this, { house, trip: p, line: p.there, i: 1, phase: 'in' }); }
  clear() { this.n = null; this.wait = 6 + this.rand() * 20; }
  step(dt, hour, you, sight = 60, facing = null) { // returns 'horn' when it sounds
    if (!this.n) { if ((this.wait -= dt) > 0 || !delivering(hour) || Math.hypot(you.x - this.from.x, you.z - this.from.z) < sight) return; this.come(); }
    const { n, line } = this, dist = q => Math.hypot(q[0] - n.x, q[1] - n.z); if (n.act && (n.act.t += dt) > n.act.len) n.act = null;
    if (this.phase === 'stop') { n.v = 0; n.lean += (0.07 - n.lean) * Math.min(1, dt * 4); const to = this.stay > this.long * 0.25 ? angleDiff(headingOf(this.house.x - n.x, this.house.z - n.z), n.h) : 0; n.look += (clamp(to, -1.1, 1.1) - n.look) * Math.min(1, dt * 3); if ((this.stay -= dt) <= 0) { this.phase = 'out'; this.line = this.trip.back; this.i = 1; n.act = { t: 0, len: 2, say: 'Terima kasih!' }; } return; }
    while (this.i < line.length - 1 && dist(line[this.i]) < 3.2 + n.v * 0.35) this.i++; const last = this.i === line.length - 1, goal = line[this.i], end = dist(line.at(-1));
    if (last && end < (this.phase === 'in' ? 1.2 + n.v * 0.12 : 4)) { if (this.phase === 'out') { const dx = n.x - you.x, dz = n.z - you.z, d = Math.hypot(dx, dz), [lx, lz] = forward(facing ?? 0); if (d < sight && !(facing !== null && d > 15 && (dx * lx + dz * lz) / d < -0.2)) { n.v = Math.max(0, n.v - dt * 5); n.lean *= 1 - Math.min(1, dt * 4); n.x += Math.sin(n.h) * n.v * dt; n.z -= Math.cos(n.h) * n.v * dt; return; } this.n = null; /* never before your eyes */ this.wait = 45 + this.rand() * 110; return; } this.phase = 'stop'; this.long = this.stay = 11 + this.rand() * 11; n.act = { t: -0.8, len: 2.6, say: 'Delivery!' }; return 'horn'; }
    const turn = angleDiff(headingOf(goal[0] - n.x, goal[1] - n.z), n.h), dx = you.x - n.x, dz = you.z - n.z, d = Math.hypot(dx, dz), [fx, fz] = forward(n.h), ahead = (dx * fx + dz * fz) / (d || 1); let want = (goal[2] > 7.5 ? 9.5 : 6.5) * clamp(1.15 - Math.abs(turn) * 1.1, 0.2, 1); if (last && this.phase === 'in') want = Math.min(want, 0.8 + end * 0.7); const met = d < 3.4 + n.v * 0.9 && ahead > 0.75; this.held = met ? (this.held ?? 0) + dt : Math.max(0, (this.held ?? 0) - dt * 0.4); if (met && this.held < 2.5) want = 0; // stops for you, and after a moment goes round you
    const round = met && this.held >= 2.5 ? ((dx * -fz + dz * fx) > 0 ? -1.1 : 1.1) : 0; if (round) want = d < 1.5 ? 0.6 : 1.8;
    n.v += clamp(want - n.v, -dt * 7, dt * 3); const rate = clamp((round || turn) * 3, -1, 1) * Math.min(2.4, 0.5 + n.v * 0.9); n.h += Math.sign(rate) * Math.min(Math.abs(rate) * dt, Math.abs(turn)); n.lean += (clamp(rate * n.v * 0.05, -0.4, 0.4) - n.lean) * Math.min(1, dt * 5); n.look += (clamp(turn * 0.8, -0.7, 0.7) - n.look) * Math.min(1, dt * 4); n.x += Math.sin(n.h) * n.v * dt; n.z -= Math.cos(n.h) * n.v * dt; const ox = n.x - you.x, oz = n.z - you.z, o = Math.hypot(ox, oz); if (o < 1 && o > 0.01) { n.x += ox / o * (1 - o); n.z += oz / o * (1 - o); }
  }
}
