// Werewolves: at night three of them move about the map and try not to be seen. Each crouches behind a tree or a parked car, on the side away from people,
// waits, looks round, and then dashes to the next one, four times as fast as you walk. They keep off the middle of the road, and run if you come close.
// By day there are none. Where they go is worked out without drawing, so it can be tested in Node.
import { angleDiff, forward, headingOf, right } from './geo.js';

export const WOLVES = 3, WALK = 2, FAST = 4 * WALK, SHY = 8; // metres a second; WALK: your own walking speed; SHY: metres, closer than this they run
export const prowling = hour => hour >= 20 || hour < 5.5;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), off = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
// The place behind a tree { x, z, r } or a car { x, z, h, w, d }, seen by somebody who stands at `from`
export function behind(c, from) {
  const d = off(c, from) || 0.01, ux = (c.x - from.x) / d, uz = (c.z - from.z) / d; let out = c.r; if (c.w) { const [fx, fz] = forward(c.h), [rx, rz] = right(c.h); out = Math.min(c.w / 2 / Math.max(1e-6, Math.abs(ux * rx + uz * rz)), c.d / 2 / Math.max(1e-6, Math.abs(ux * fx + uz * fz))); }
  return { x: c.x + ux * (out + 0.62), z: c.z + uz * (out + 0.62) };
}
export class Pack { // covers: the trees and the cars
  constructor(covers, rand = Math.random) { Object.assign(this, { covers, rand }); this.all = Array.from({ length: WOLVES }, (_, i) => ({ i, n: null, wait: i * 4 + rand() * 4 })); }
  clear() { for (const w of this.all) { w.n = null; w.wait = w.i * 2; } }
  taken(c) { return c.gone || this.all.some(w => w.n && w.n.cover === c); }
  appear(you, facing, people, ground, inRoad) { // behind something that you are not looking at
    const [lx, lz] = forward(facing), fit = this.covers.filter(c => { const x = c.x - you.x, z = c.z - you.z, d = Math.hypot(x, z); return d > 28 && d < 100 && (d > 70 || (x * lx + z * lz) / d < 0.1) && !this.taken(c); }); if (!fit.length) return null;
    const cars = fit.filter(c => c.w); let n = null; for (let i = 0; i < 6; i++) { const from = cars.length && this.rand() < 0.4 ? cars : fit, c = from[Math.floor(this.rand() * from.length)]; n = Object.assign({ y: 0, h: this.rand() * 6.28, v: 0, look: 0, howl: 0, does: 'hide', cover: c, wait: 2 + this.rand() * 6, way: this.rand() * 6.28, lost: 0, watched: 0, stuck: 0 }, behind(c, you)); ground.settle(n); if (this.choose(n, people, ground, inRoad)) return n; } return null; // only where there is a way on
  }
  open(n, to, ground) { const d = off(n, to), k = Math.ceil(d / 0.7), p = { h: 0, v: 0, y: 0 }; for (let i = 1; i <= k; i++) { const x = p.x = n.x + (to.x - n.x) * i / k, z = p.z = n.z + (to.z - n.z) * i / k; ground.settle(p); if (Math.hypot(p.x - x, p.z - z) > 0.06 || ground.water(x, z)) return false; } return true; }
  choose(n, people, ground, inRoad, flee = false) { // the next thing to hide behind
    const { rand } = this, near = (x, z) => people.reduce((m, p) => Math.min(m, Math.hypot(p.x - x, p.z - z)), 99), [wx, wz] = forward(n.way), list = [];
    for (const c of this.covers) { const d = off(c, n); if (d < 9 || d > (c.w ? 60 : 44) || this.taken(c)) continue; const who = near(c.x, c.z); if (who < SHY + 2) continue; list.push([rand() * 8 + 6 * ((c.x - n.x) * wx + (c.z - n.z) * wz) / d + (c.w ? 16 : 0) - (who < 18 ? 6 : 0) - d * 0.06, c]); }
    let best = null, most = -1e9; for (const [score, c] of list.sort((a, b) => b[0] - a[0]).slice(0, flee ? 90 : 14)) { if (score <= most) break; const who = people.reduce((m, p) => off(p, c) < off(m, c) ? p : m, people[0]), to = behind(c, who); let s = score; const k = Math.ceil(off(n, to)); for (let i = 1; i < k; i++) { const x = n.x + (to.x - n.x) * i / k, z = n.z + (to.z - n.z) * i / k; if (inRoad(x, z)) s -= 0.8; if (near(x, z) < 6) s -= 3; } if (s > most && this.open(n, to, ground)) { most = s; best = { cover: c, to }; } }
    if (!best && flee) { const y = people.reduce((m, p) => off(p, n) < off(m, n) ? p : m, people[0]), a = headingOf(n.x - y.x, n.z - y.z); for (const [t, r] of [0, 0.5, -0.5, 1, -1, 1.5, -1.5].flatMap(t => [[t, 22], [t, 13]])) { const to = { x: n.x + Math.sin(a + t) * r, z: n.z - Math.cos(a + t) * r }; if (this.open(n, to, ground)) return { cover: { ...to, r: 0 }, to }; } } // nothing in reach: just away
    return best;
  }
  step(dt, hour, from, facing0, ground, { /* from: you, or with many players view(n), which gives [you, facing] for that wolf */ sight = 70, people = [from], inRoad = () => false } = {}) { // returns those who begin to howl now
    const { rand } = this, howls = [];
    for (const w of this.all) {
      const [you, facing] = typeof from === 'function' ? from(w.n) : [from, facing0], [lx, lz] = forward(facing);
      if (!w.n) { if (!prowling(hour) || (w.wait -= dt) > 0) continue; w.n = this.appear(you, facing, people, ground, inRoad); w.wait = 3; if (!w.n) continue; }
      const n = w.n, d = off(n, you), front = ((n.x - you.x) * lx + (n.z - you.z) * lz) / (d || 1), unseen = d > sight || d > 25 && front < -0.2; if (unseen && (!prowling(hour) || d > 140 || n.lost > 5)) { w.n = null; w.wait = 2 + rand() * 3; continue; }
      if (n.stun > 0) { n.v = 0; n.howl = 0; continue; }
      const who = people.reduce((m, p) => off(p, n) < off(m, n) ? p : m, people[0]), far = off(who, n), dash = flee => { const next = this.choose(n, people, ground, inRoad, flee); if (!next) return false; Object.assign(n, { does: 'run', cover: next.cover, to: next.to, howl: 0, lost: 0, watched: 0, stuck: 0 }); n.way = headingOf(next.to.x - n.x, next.to.z - n.z) + (rand() - 0.5) * 1.2; return true; };
      if (n.does === 'run') {
        const left = off(n, n.to), turn = angleDiff(headingOf(n.to.x - n.x, n.to.z - n.z), n.h); n.h += clamp(turn, -dt * 9, dt * 9); n.look = 0; const want = Math.min(FAST, Math.sqrt(22 * left) * 0.9 + 0.4) * Math.max(0.1, Math.cos(clamp(turn, -1.5, 1.5))); n.v += clamp(want - n.v, -dt * 24, dt * 13);
        const [fx, fz] = forward(n.h), x = n.x, z = n.z, v = n.v, s = Math.min(v * dt, left); n.x += fx * s; n.z += fz * s; const o = off(n, you); if (o < 1 && o > 0.01) { n.x += (n.x - you.x) / o * (1 - o); n.z += (n.z - you.z) / o * (1 - o); } ground.settle(n); n.v = v; n.stuck = Math.hypot(n.x - x, n.z - z) < s * 0.4 ? n.stuck + dt : 0;
        if (n.stuck > 0.4) { if (!dash()) { n.does = 'hide'; n.wait = 1; } } else if (left < 0.3) { n.does = 'hide'; n.v = 0; n.wait = 5 + rand() * 10; if (far > 30 && rand() < 0.14 && prowling(hour)) { n.howl = 3.6; howls.push(w); } } continue;
      }
      n.v = Math.max(0, n.v - dt * 20); n.wait -= dt; if (n.howl > 0) { n.howl -= dt; if (far > 14) continue; n.howl = 0; }
      { // creeps round the tree or the car as somebody walks past, so that it stays between them
        const c = n.cover, at = behind(c, who), e = off(at, n); if (far < 50 && e > 0.35) { const a = Math.atan2(n.x - c.x, n.z - c.z), t = angleDiff(Math.atan2(at.x - c.x, at.z - c.z), a), b = a + clamp(t, -1, 1) * 0.5, q = behind(c, { x: c.x - Math.sin(b) * 9, z: c.z - Math.cos(b) * 9 }), m = off(q, n) || 1, s = Math.min(m, 1.7 * dt); n.x += (q.x - n.x) / m * s; n.z += (q.z - n.z) / m * s; ground.settle(n); n.v = 0; } const face = angleDiff(headingOf(who.x - n.x, who.z - n.z), n.h); n.h += clamp(face, -dt * 3, dt * 3); n.look = clamp(face, -0.7, 0.7); }
      if (far < SHY) { if (n.lost < 1 || (n.wait -= dt) <= 0) if (!dash(true)) { n.lost++; n.wait = 0.6; } continue; }
      if (n.wait > 0) continue; if (d < 30 && front > 0.5 && n.watched < 9) { n.watched += dt; continue; } // you are looking this way: it stays down a little longer
      if (!dash()) { n.lost++; n.wait = 1 + rand(); n.way += 1.5; }
    }
    return howls;
  }
}
