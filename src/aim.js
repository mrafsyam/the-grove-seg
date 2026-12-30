// Aiming the stun blaster: where you look through the crosshair, how steady your hand is, whom you are on, and the camera over
// your shoulder. No rendering and no page here, so it can be tested in Node.
import { angleDiff, forward, headingOf, right } from './geo.js';
import { ahead, chest, farEnd, under } from './blaster.js';

export const ZOOM = { least: 1.5, most: 4, start: 2 }, UP = 1.45, DOWN = -1.35, WALK = 1.15; // how many times nearer things look; how far you can tilt; metres a second while aiming
const SHAKE = 0.021, clamp = (v, a, b) => Math.max(a, Math.min(b, v)); // radians a shot can stray at worst
// Over the right shoulder. tall: how tall you are; thin: a screen held upright, where the shoulder has to be nearer. Looking down, it comes forward beside your head, so that you are not in the way
export function shoulder(s, h, tall, thin = false, tilt = 0) { const k = tall / 1.72, q = clamp((-tilt - 0.15) / 0.75, 0, 1), low = q * q * (3 - 2 * q), [fx, fz] = forward(h), [rx, rz] = right(h), back = (1.35 - 1.5 * low) * k, wide = thin ? 0.27 : 0.46, side = (wide + (0.42 - wide) * low) * k; return { x: s.x - fx * back + rx * side, y: s.y + tall * (0.93 + 0.12 * low), z: s.z - fz * back + rz * side }; }
export const ray = (h, tilt) => { const [fx, fz] = forward(h), c = Math.cos(tilt); return { x: fx * c, y: Math.sin(tilt), z: fz * c }; };
export class Aim {
  constructor() { Object.assign(this, { on: false, near: 0, zoom: ZOOM.start, h: 0, tilt: 0, loose: 1, target: null, end: null, eye: null, pull: 0, to: null, vx: 0, vz: 0, held: 0 }); } // near: 0 to 1, how far the camera has moved in; loose: 0 steady to 1
  start(s, facing, list, clear) { if (this.on) return; Object.assign(this, { on: true, h: facing, tilt: 0, loose: 1, target: null, last: null, held: 0, vx: 0, vz: 0 }); this.to = ahead(s, facing, list, clear); this.pull = this.to ? 0.3 : 0; } // swings to whoever you were facing
  stop() { this.on = false; this.target = this.to = null; }
  // A drag, a mouse or a thumb, in radians. Finer the closer you have zoomed, and it lingers a little on somebody.
  turn(dx, dy) { const k = (this.target ? 0.6 : 1) / this.zoom ** 0.75; this.h = angleDiff(this.h + dx * k, 0); this.tilt = clamp(this.tilt - dy * k, DOWN, UP); if (Math.abs(dx) + Math.abs(dy) > 0.004) this.pull = 0; }
  scale(by) { this.zoom = clamp(this.zoom * by, ZOOM.least, ZOOM.most); }
  // you: { tall, thin, first, fit }; first: seen through your own eyes; fit: moves the camera out of the walls of a room
  step(dt, s, you, list, clear, far) {
    this.near += ((this.on ? 1 : 0) - this.near) * Math.min(1, dt * (this.on ? 11 : 9)); if (!this.on && this.near < 0.004) this.near = 0; if (!this.on) return; this.held += dt;
    const from = () => this.eye = you.first ? { x: s.x, y: s.y + you.tall * 0.95, z: s.z } : (you.fit ?? (e => e))(shoulder(s, this.h, you.tall, you.thin, this.tilt)), bearing = t => { const e = from(), c = chest(t), d = Math.hypot(c.x - e.x, c.z - e.z) || 1; return [headingOf(c.x - e.x, c.z - e.z), Math.atan2(c.y - e.y, d)]; };
    if (this.pull > 0 && this.to) { this.pull -= dt; const [h, t] = bearing(this.to), k = Math.min(1, dt * 16); this.h += angleDiff(h, this.h) * k; this.tilt += (clamp(t, DOWN, UP) - this.tilt) * k; }
    else if (this.target && this.last) { const [h, t] = bearing(this.target); this.h += clamp(angleDiff(h, this.last[0]), -0.05, 0.05) * 0.65; this.tilt = clamp(this.tilt + clamp(t - this.last[1], -0.05, 0.05) * 0.65, DOWN, UP); } // somebody walking on: helps you keep up, not entirely
    const pace = Math.hypot(this.vx, this.vz) / WALK; this.loose += (Math.max(pace * 0.6, 0) - this.loose) * Math.min(1, dt * 4.5);
    const e = from(), was = this.target; this.target = under(e, ray(this.h, this.tilt), s, list, clear); this.last = this.target && bearing(this.target); from(); this.end = this.target ? { ...this.along(this.target), wall: false } : farEnd(e, this.h, clear, { slope: Math.tan(this.tilt), ...far }); return this.target !== was ? this.target : null;
  }
  along(t) { const r = ray(this.h, this.tilt), e = this.eye, k = (t.n.x - e.x) * r.x + (chest(t).y - e.y) * r.y + (t.n.z - e.z) * r.z; return { x: e.x + r.x * k, y: e.y + r.y * k, z: e.z + r.z * k }; } // where the line of sight passes them
  // Where this shot goes: { target, end }. An unsteady hand strays a little, so a shot at the very edge of somebody can miss.
  shot(s, list, clear, far, rand = Math.random) {
    const a = rand() * 6.283, r = Math.sqrt(rand()) * SHAKE * this.loose, h = this.h + Math.cos(a) * r, tilt = this.tilt + Math.sin(a) * r, target = under(this.eye, ray(h, tilt), s, list, clear); this.loose = Math.min(1, this.loose + 0.55); return { target, end: target ? chest(target) : farEnd(this.eye, h, clear, { slope: Math.tan(tilt), ...far }) };
  }
  // Slow steps any way you like, always facing where you aim. x: to the right, y: ahead, each -1 to 1
  walk(s, x, y, dt) {
    const d = Math.max(1, Math.hypot(x, y)), [fx, fz] = forward(this.h), [rx, rz] = right(this.h), k = Math.min(1, dt * 9); this.vx += ((fx * y + rx * x) / d * WALK - this.vx) * k; this.vz += ((fz * y + rz * x) / d * WALK - this.vz) * k;
    const v = Math.hypot(this.vx, this.vz), ahead = this.vx * fx + this.vz * fz; s.h = this.h; s.x += this.vx * dt; s.z += this.vz * dt; s.v = v < 0.04 ? 0 : v * (ahead < -0.25 * v ? -1 : 1);
  }
}
