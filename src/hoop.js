// The basketball on the court of #313. You pick it up and shoot at the ring: Raf, whose court it is, never misses.
// Places are in the frame of that home (see villa.js). No rendering in Shot, so it can be tested in Node.
import { BALL } from './court.js';
import { COURT, HUT, LOFT } from './villa.js';
import { same } from './username.js';

const G = 9.8, WIND = 0.34, C = COURT, BOARD = C.ring - 0.42, TOP = 3.97, HIGH = 3.05; // WIND: from the press to the moment it leaves the hands
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), LINES = ['Swish!', 'Masuk!', 'Nothing but net', 'Too easy', 'The ring says thank you'];
export const REACH = 1.15, FAR = 24, owner = name => !!name && same(name) === 'raf';
// An arc from a to the ring [u, y, z] that rises `over` above the higher end: { v, time }
function arc(a, b, over) { const top = Math.max(a.y, b.y) + over, up = Math.sqrt(2 * G * (top - a.y)), time = up / G + Math.sqrt(2 * (top - b.y) / G); return { u: (b.u - a.u) / time, z: (b.z - a.z) / time, up, time }; }
// Does it pass through the board on its way?
const blocked = (a, v) => { for (let t = 0; t < v.time; t += 0.01) { const u = a.u + v.u * t, y = a.y + v.up * t - G * t * t / 2, z = a.z + v.z * t; if (Math.abs(u - BOARD) < BALL + 0.06 && Math.abs(z - C.mid) < 0.95 + BALL && y > 2.85 - BALL && y < TOP + BALL) return true; if (y < HIGH && Math.hypot(u - C.ring, z - C.mid) < 0.23 + BALL && t < v.time - 0.05) return true; } return false; };
export function aimAt(a, b, over) { let v = arc(a, b, over); for (let i = 0; i < 60 && blocked(a, v); i++) v = arc(a, b, over += 0.15); return v; } // higher and higher, till it goes over the board
// under: what is above you there. The deck has room for a flat shot; under the other roofs there is none
const inside = (r, u, z, p = 0) => u > r.u0 - p && u < r.u1 + p && z > r.z0 - p && z < r.z1 + p;
export const roofed = (u, z, y) => inside(HUT, u, z, 0.2) || inside(LOFT, u, z) && y < 2;
export class Shot {
  constructor(rand = Math.random) { this.rand = rand; this.run = 0; this.home(); }
  home() { Object.assign(this, { state: 'loose', t: 0, turn: 0, b: { u: C.ring + 3.6, y: BALL, z: C.mid + 1.1 }, v: { u: 0, y: 0, z: 0 } }); } // where it waits
  get held() { return this.state === 'held' || this.state === 'wind'; }
  near(u, z, y) { return this.state === 'loose' && Math.abs(this.b.y - y) < 1.4 && Math.hypot(this.b.u - u, this.b.z - z) < REACH; }
  take() { this.state = 'held'; this.t = 0; this.through = null; }
  shoot(sure) { if (this.state !== 'held') return false; this.state = 'wind'; this.t = 0; this.sure = sure; return true; }
  drop(u, z) { // put down; away from the court you throw it back there
    const on = clamp(u, C.u0 + 0.5, C.u1 - 0.5), to = clamp(z, C.z0 + 0.5, C.z1 - 0.5); this.state = 'loose'; this.v = { u: 0, y: 0, z: 0 }; if (Math.hypot(on - u, to - z) < 0.1) return; const v = arc(this.b, { u: on, y: BALL, z: to }, 1.4); this.v = { u: v.u, y: v.up, z: v.z }; this.state = 'back'; this.left = v.time;
  }
  // hands: where the ball is while you hold it; you: [u, z]. Returns what happened: bounce, net, rim, in, out
  step(dt, hands, you) {
    const { b, v } = this, heard = []; this.t += dt;
    if (this.held) {
      if (hands) { const a = { ...b }; Object.assign(b, hands); this.turn += Math.hypot(b.u - a.u, b.z - a.z); } if (this.state === 'held' || this.t < WIND) return heard;
      const far = Math.hypot(b.u - C.ring, b.z - C.mid), deck = b.y > 4, goes = this.sure || this.rand() < 0.86 - far * 0.045, a = this.rand() * 6.283, o = goes ? 0 : 0.25, to = { u: C.ring + Math.cos(a) * o, y: HIGH, z: C.mid + Math.sin(a) * o }, w = goes ? aimAt(b, to, deck ? 0.3 : 0.7 + far * 0.09) : arc(b, to, 0.7 + far * 0.09);
      this.state = 'fly'; this.goes = goes; this.to = to; this.left = w.time; this.v = { u: w.u, y: w.up, z: w.z }; return heard;
    }
    const flying = this.state === 'fly' || this.state === 'back'; if (flying) { const k = Math.min(dt, this.left); this.left -= dt; b.u += v.u * k; b.z += v.z * k; b.y += v.y * k - G * k * k / 2; v.y -= G * k; } else { v.y -= G * dt; b.u += v.u * dt; b.y += v.y * dt; b.z += v.z * dt; }
    this.turn += dt * Math.hypot(v.u, v.z) / BALL;
    if (this.state === 'fly' && this.left <= 0) {
      Object.assign(b, this.to); this.state = 'loose'; if (this.goes) { this.run++; v.u *= 0.06; v.z *= 0.06; v.y = -2; this.through = you; heard.push('net', 'in'); } else { const a = Math.atan2(b.z - C.mid, b.u - C.ring); this.run = 0; v.u = Math.abs(Math.cos(a)) * 1.6 + 0.4; v.z = Math.sin(a) * 1.8; v.y = 1.9; heard.push('rim', 'out'); }
    } else if (this.state === 'back' && this.left <= 0) { b.y = BALL; this.state = 'loose'; v.u *= 0.4; v.z *= 0.4; }
    if (b.y <= BALL && this.state === 'loose') {
      b.y = BALL; if (v.y < -0.7) { heard.push('bounce'); v.y *= -0.7; } else v.y = 0; v.u *= 0.9; v.z *= 0.9;
      if (this.through) { const [u, z] = this.through, d = Math.hypot(u - b.u, z - b.z) || 1, k = Math.min(3, 0.5 + d * 0.42); v.u = (u - b.u) / d * k; v.z = (z - b.z) / d * k; this.through = null; } // it comes back to whoever scored
      if (!v.y) { const k = Math.exp(-dt * 0.6); v.u *= k; v.z *= k; if (Math.hypot(v.u, v.z) < 0.04) v.u = v.z = 0; }
    }
    if (this.state === 'loose') for (const [k, lo, hi] of [['u', C.u0 + 0.25, C.u1 - 0.2], ['z', C.z0 + 0.2, C.z1 - 0.2]]) { const q = clamp(b[k], lo, hi); if (q !== b[k]) { b[k] = q; v[k] *= -0.5; } } // it stays on the court, out of the pool
    return heard;
  }
  cheer() { return this.run % 5 === 0 ? `${this.run} in a row!` : LINES[(this.run - 1) % LINES.length]; }
}
// The arms round the ball, and up when it is thrown; k: 0 held to 1 let go. Returns where the ball is between the hands
export function hold(body, k, kid, out) {
  const { bones: b, root } = body, up = k * k * (3 - 2 * k); for (const [e, d] of [['L', -1], ['R', 1]]) { b['arm' + e].rotation.set(0.55 + 2.05 * up, 0, d * (0.1 + 0.02 * up)); b['fore' + e].rotation.set(1.35 - 0.95 * up, 0, -d * (kid ? 0.5 : 0.42) * (1 - 0.55 * up)); }
  root.updateMatrixWorld(true); const grip = kid ? 0.06 : 0.1, hand = (e, v) => (b['hand' + e] ?? b['fore' + e]).localToWorld(v.set(0, b['hand' + e] ? -grip : -0.25, 0)); hand('L', out.a); hand('R', out.b); return out.a.add(out.b).multiplyScalar(0.5);
}
