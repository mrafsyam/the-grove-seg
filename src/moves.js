// Moves and expressions, shared by everybody you can be. A character brings { MOVES, FACES, pose(body, id, t, k), wear(id) };
// here is what is the same for all: easing from one pose into the next, and which move starts by itself.
// MOVES: [{ id, label, on: 'foot' | 'ride', face, hold: until you move off, len: or seconds,
// stay: goes on while you move, still: you cannot move during it, unlisted: not in the menu (the game may still start it) }], FACES: [{ id, label }].
import * as THREE from 'three';

const smooth = t => t * t * (3 - 2 * t);
export const onFoot = m => (m.on ?? 'foot') === 'foot';
// Eases every part from where it was in the last frame whenever the move changes, so that any pose can follow any other.
export class Blend {
  constructor(parts, secs = 0.24) { this.parts = parts.map(o => ({ o, last: null, from: null })); this.secs = secs; this.key = undefined; this.u = 1; }
  step(key, dt) {
    if (this.key !== undefined && key !== this.key) { this.u = 0; for (const p of this.parts) p.from = p.last; } this.key = key; if (this.u < 1) this.u = Math.min(1, this.u + dt / this.secs); const k = smooth(this.u);
    for (const p of this.parts) { const { o } = p; if (k < 1 && p.from) { o.quaternion.copy(p.from.q.clone().slerp(o.quaternion, k)); o.position.lerpVectors(p.from.p, o.position, k); } p.last = { q: (p.last && p.last !== p.from ? p.last.q : new THREE.Quaternion()).copy(o.quaternion), p: (p.last && p.last !== p.from ? p.last.p : new THREE.Vector3()).copy(o.position) }; }
  }
}
// ---- which move is on: s.move = { id, t }. No rendering from here on. ----
export const has = (kit, id) => !!kit?.MOVES.some(m => m.id === id);
export function begin(s, kit, id, auto = false) { const m = kit?.MOVES.find(m => m.id === id); if (!m) return false; s.move = { id, t: 0, len: m.hold ? Infinity : m.len ?? 2.5, stay: m.stay ?? !!m.still, face: m.face, still: !!m.still, auto }; return true; }
export const end = s => { s.move = null; };
// One frame. now: { moving: you are asked to go somewhere, back: backwards, wall: walking against something, off: hands needed for something else }
export function tickMove(s, kit, dt, now) {
  const m = s.move, q = s.idle ??= { still: 0, wall: 0, fresh: true }, ride = now.ride, start = id => { if (s.move?.id !== id) begin(s, kit, id, true); }, stop = id => { if (s.move?.id === id && s.move.auto) end(s); };
  if (m) { m.t += dt; if (m.t >= m.len || now.off || now.moving && !m.auto && !m.stay) end(s); }
  q.still = now.moving || s.move && !s.move.auto || Math.abs(s.v) > 0.05 ? 0 : q.still + dt; q.wall = now.wall ? q.wall + dt : 0;
  if (s.move && !s.move.auto) return;
  if (ride) { // on the scooter
    if (Math.abs(s.v) < 0.15 && !now.moving) q.fresh = true; if (now.moving && q.fresh && s.v < 1.7 && !now.back) start('run'); else { stop('run'); if (s.v > 1.7) q.fresh = false; }
    if (now.back) start('back'); else stop('back'); if (now.moving && !now.back && s.v > 4.6) start('speed'); else if (!now.moving || s.v < 4.1) stop('speed');
    if (q.still > 25) start('rest'); else stop('rest');
  } else { if (q.wall > 0.7) start('climb'); else stop('climb'); if (q.still > 2.5 && !now.off) start('idle'); else stop('idle'); }
}
