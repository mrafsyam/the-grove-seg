// The stun blaster: whom a shot meets, how it flies, and who is stunned for how long. No rendering here, so it can be tested in Node.
import { angleDiff, forward, headingOf } from './geo.js';

export const STUN = 60, REACH = 45, SPEED = 58, LONG = 1.9, PAUSE = 0.26, OUT = 3.5; // seconds; metres; metres a second; length of a bolt; between two shots; how long it stays in your hand
const CHEST = 0.66; // of the height
export const chest = t => ({ x: t.n.x, y: (t.n.y ?? 0) + t.tall * CHEST, z: t.n.z });
// list: [{ n, tall }]. With the key: whoever is nearest to where you look, within a narrow cone.
export function ahead(s, facing, list, clear = () => true) {
  let best = null, least = 0.26; for (const t of list) { const dx = t.n.x - s.x, dz = t.n.z - s.z, d = Math.hypot(dx, dz); if (d < 0.3 || d > REACH) continue; const off = Math.max(0, Math.abs(angleDiff(headingOf(dx, dz), facing)) - 0.3 / d) + d * 0.0015; if (off < least && clear(t.n)) { least = off; best = t; } } return best;
}
// With a click: whoever stands under the pointer. from, dir: the line of sight
export function under(from, dir, s, list, clear = () => true) {
  let best = null, least = 1e9; for (const t of list) { if (Math.hypot(t.n.x - s.x, t.n.z - s.z) > REACH) continue; const y = (t.n.y ?? 0), k = (t.n.x - from.x) * dir.x + (y + t.tall / 2 - from.y) * dir.y + (t.n.z - from.z) * dir.z; if (k < 0.3 || k > least) continue;
    const side = Math.hypot(from.x + dir.x * k - t.n.x, from.z + dir.z * k - t.n.z), up = Math.abs(from.y + dir.y * k - y - t.tall / 2); if (side < 0.38 + k * 0.012 && up < t.tall / 2 + 0.15 + k * 0.012 && clear(t.n)) { least = k; best = t; } } return best;
}
// Where a shot that meets nobody ends: at a wall, at the ground, or far away
export function farEnd(from, h, clear, { slope = 0, reach = REACH, floor = () => -1e9 } = {}) {
  const [fx, fz] = forward(h); let d = 1.5; for (; d < reach; d += 0.75) { const p = { x: from.x + fx * d, z: from.z + fz * d }; if (from.y + slope * d < floor(p.x, p.z) + 0.03 || !clear(p)) { let a = d - 0.75, b = d; for (let i = 0; i < 6; i++) { const m = (a + b) / 2, q = { x: from.x + fx * m, z: from.z + fz * m }; from.y + slope * m < floor(q.x, q.z) + 0.03 || !clear(q) ? b = m : a = m; } return { x: from.x + fx * b, y: from.y + slope * b, z: from.z + fz * b, wall: true }; } } return { x: from.x + fx * d, y: from.y + slope * d, z: from.z + fz * d, wall: false };
}
export class Blaster {
  constructor() { this.bolts = []; this.asleep = new Map(); this.wait = 0; this.out = 0; this.pitch = 0; } // asleep: n -> who; out: seconds until it is put away
  get ready() { return this.wait <= 0; }
  fire(from, end, target = null) { // target: { n, tall }
    this.wait = PAUSE; this.out = OUT; const d = Math.hypot(end.x - from.x, end.y - from.y, end.z - from.z) || 1; this.pitch = Math.asin((end.y - from.y) / d); const b = { from, end, target, x: from.x, y: from.y, z: from.z, gone: 0, dir: [(end.x - from.x) / d, (end.y - from.y) / d, (end.z - from.z) / d], left: d }; this.bolts.push(b); return b;
  }
  stun(t) { t.n.stun = STUN; t.n.act = null; this.asleep.set(t.n, t); }
  step(dt) { // returns { hits: [{ x, y, z, target }], awake: [who] }
    this.wait -= dt; this.out -= dt; const hits = [], awake = [];
    for (const b of this.bolts) {
      if (b.target) b.end = chest(b.target); const dx = b.end.x - b.x, dy = b.end.y - b.y, dz = b.end.z - b.z, d = Math.hypot(dx, dy, dz), go = Math.min(SPEED * dt, d); if (d > 0.01) b.dir = [dx / d, dy / d, dz / d];
      b.x += b.dir[0] * go; b.y += b.dir[1] * go; b.z += b.dir[2] * go; b.gone += go; b.left = d - go; if (b.left > 0.02) continue; b.done = true; if (b.target) this.stun(b.target); if (b.target || b.end.wall) hits.push({ x: b.x, y: b.y, z: b.z, target: b.target });
    }
    this.bolts = this.bolts.filter(b => !b.done); for (const [n, t] of this.asleep) if ((n.stun -= dt) <= 0) { n.stun = 0; this.asleep.delete(n); awake.push(t); } return { hits, awake };
  }
  clear() { for (const n of this.asleep.keys()) n.stun = 0; this.asleep.clear(); this.bolts = []; this.out = 0; }
}
