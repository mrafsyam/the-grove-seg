// Playing together: what is sent about you, and how the others move smoothly between the few messages a second that arrive.
// No rendering and no page here, so it can be tested in Node.
import { angleDiff } from './geo.js';

export const VERSION = 1, EVERY = 0.1, IDLE = 1; // seconds between two messages: moving, and standing still
const NUMBERS = ['x', 'y', 'z', 'h', 'v', 'steer', 'lean', 'climb', 'tilt', 'throttle'], DIGITS = { x: 2, y: 2, z: 2, h: 3, v: 2 }, ANGLES = new Set(['h']);
const round = (v, d) => { const k = 10 ** d; return Math.round((Number.isFinite(v) ? v : 0) * k) / k; };
// now: ms on your own clock. kind: which model you are; car: which car you drive. The order is known to server/server.mjs too.
export function encode(s, { now, kind, paint = 0, car, stance }) {
  const m = s.move ?? (stance && Math.abs(s.v) < 0.1 ? { id: stance, t: 0 } : null);
  return [Math.round(now), ...NUMBERS.map(n => round(s[n], DIGITS[n] ?? 3)), s.braking ? 1 : 0, kind, paint, car || 0, m?.id || 0, m ? round(m.t, 2) : 0, s.move?.face || s.face || 0, s.act?.wave && s.act.t > -0.1 ? 1 : 0];
}
export function decode(a) { const o = { at: a[0], braking: !!a[11], kind: a[12], paint: a[13], car: a[14] || null, move: a[15] ? { id: a[15], t: a[16] } : null, face: a[17] || undefined, wave: !!a[18] }; NUMBERS.forEach((n, i) => { o[n] = a[i + 1]; }); return o; }
// Is there something new to say? The clock alone is not.
export const changed = (a, b) => !b || a.some((v, i) => i > 0 && i !== 16 && v !== b[i]);

// One other player. They are shown a moment late, so that there is nearly always a message on either side of now.
export class Track {
  constructor(delay = 180) { this.list = []; this.delay = delay; this.lag = null; this.act = null; }
  add(a, now) {
    const q = decode(a), end = this.list.at(-1); if (end && q.at <= end.at) return; const lag = now - q.at; this.lag = this.lag === null || Math.abs(lag - this.lag) > 5000 ? lag : lag < this.lag ? lag : this.lag + (lag - this.lag) * 0.02; // the quickest message tells how far apart the two clocks are
    if (end && (end.kind !== q.kind || Math.hypot(q.x - end.x, q.z - end.z) > 12)) this.list = []; // got on or off, or put back on the road: no gliding across
    this.list.push(q); if (this.list.length > 30) this.list.shift();
  }
  // Where they are now, in the form that the models are posed from
  sample(now, dt = 0) {
    const L = this.list; if (!L.length) return null; const t = now - this.lag - this.delay; while (L.length > 2 && L[1].at <= t) L.shift(); const a = L[0], b = L[1], s = { hit: 0 };
    if (b && t > a.at && t < b.at) { const k = (t - a.at) / (b.at - a.at); for (const n of NUMBERS) s[n] = a[n] + (ANGLES.has(n) ? angleDiff(b[n], a[n]) : b[n] - a[n]) * k; }
    else { const q = b && t >= b.at ? b : a, late = Math.max(0, t - q.at) / 1000, on = Math.min(late, 0.25); for (const n of NUMBERS) s[n] = q[n]; s.x += Math.sin(q.h) * q.v * on; s.z -= Math.cos(q.h) * q.v * on; if (late > 0.4) s.v = s.throttle = 0; } // nothing heard: straight on for a moment, then standing
    const q = b && t >= b.at ? b : a; Object.assign(s, { kind: q.kind, paint: q.paint, car: q.car, braking: q.braking, face: q.face, move: q.move && { id: q.move.id, t: q.move.t + Math.max(0, t - q.at) / 1000 } });
    if (q.wave && !this.act) this.act = { t: 0, len: 2.8, wave: true }; if (this.act && (this.act.t += dt) > this.act.len) this.act = null; s.act = this.act; return s;
  }
}
const LETTERS = 'abcdefghjkmnpqrstuvwxyz23456789'; // none that look alike
export const newRoom = (random = n => crypto.getRandomValues(new Uint8Array(n))) => { let c = ''; while (c.length < 8) for (const b of random(8)) if (b < 248 && c.length < 8) c += LETTERS[b % 31]; return c; };
export const roomOf = text => /^[a-z0-9]{8}$/.test(text ?? '') ? text : null;
