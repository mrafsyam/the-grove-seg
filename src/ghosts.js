// The ghost in the white dress. There is only one of her. At night she stands quite still somewhere: on top of a tree, a street lamp or a roof, or in the air, two or ten feet up.
// After a quarter to half an hour she is somewhere else: mostly she fades away and appears there, sometimes she drifts over slowly, as if she were walking.
// Worked out without drawing, so it can be tested in Node.
import { isDark } from './day.js';
import { angleDiff, headingOf } from './geo.js';

export const LOW = 0.61, HIGH = 3.05, STAY = [15 * 60, 30 * 60]; // two and ten feet, in metres; STAY: seconds in one place
export const haunted = hour => isDark(hour) && (hour >= 19.6 || hour < 6);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export class Haunting { // perches: [{ kind: 'tree' | 'lamp' | 'roof', x, y, z }]; at(x, z): height of the ground; blocked(x, z): a house or water
  constructor(perches, at, blocked = () => false, rand = Math.random) { Object.assign(this, { perches, at, blocked, rand, n: null, fade: 0, going: false }); }
  clear() { this.n = null; this.hit = false; this.fade = 0; this.going = false; }
  open(from, lo, hi, kind) { const { rand } = this; for (let i = 0; i < 40; i++) { const a = rand() * 6.283, d = lo + rand() * (hi - lo), x = from.x + Math.sin(a) * d, z = from.z - Math.cos(a) * d; if (!this.blocked(x, z)) return { kind, x, z, y: this.at(x, z) + (kind === 'high' ? HIGH : LOW) }; } return null; }
  spot(you) { // somewhere you may well see her
    const kinds = ['tree', 'lamp', 'roof', 'tree', 'lamp', 'roof', 'low', 'high'], kind = kinds[Math.floor(this.rand() * kinds.length)]; if (kind === 'low' || kind === 'high') return this.open(you, 14, 40, kind);
    const fit = this.perches.filter(p => { const d = Math.hypot(p.x - you.x, p.z - you.z); return p.kind === kind && d > 12 && d < 55 && p !== this.n?.on; }); return fit[Math.floor(this.rand() * fit.length)] ?? null;
  }
  stand(on, you) { this.n = { x: on.x, y: on.y, z: on.z, h: headingOf(you.x - on.x, you.z - on.z), v: 0, look: 0, does: 'still', on, left: STAY[0] + this.rand() * (STAY[1] - STAY[0]) }; }
  step(dt, hour, you) {
    const here = haunted(hour), n = this.n; if (!n) { if (!here) return; const on = this.spot(you); if (on) this.stand(on, you); return; }
    if (n.stun > 0) { n.v = 0; this.hit = true; return; } if (this.hit) { this.hit = false; this.going = true; } // the stun blaster: she hangs there helpless, and when it wears off she is gone
    if (!here || this.going) { this.fade = clamp(this.fade - dt / 2.5, 0, 1); if (!this.fade) { this.n = null; this.going = false; } return; } this.fade = clamp(this.fade + dt / 2.5, 0, 1);
    if (n.does === 'drift') { const to = n.on, dx = to.x - n.x, dz = to.z - n.z, far = Math.hypot(dx, dz), up = far > 1.5 ? this.at(n.x, n.z) + LOW : to.y; n.v += (Math.min(0.7, far * 0.8 + 0.05) - n.v) * Math.min(1, dt * 1.5); if (far > 0.02) { const s = Math.min(far, n.v * dt); n.x += dx / far * s; n.z += dz / far * s; if (far > 0.4) n.h += clamp(angleDiff(headingOf(dx, dz), n.h), -dt * 1.2, dt * 1.2); } n.y += clamp((up - n.y) * 1.2, -1, 1) * dt; if (far < 0.05 && Math.abs(n.y - to.y) < 0.03) this.stand(to, you); return; }
    if ((n.left -= dt) > 0) return; const low = n.y - this.at(n.x, n.z) < HIGH + 0.2, on = low && this.rand() < 0.4 && this.open(n, 8, 22, this.rand() < 0.5 ? 'low' : 'high'); if (on) Object.assign(n, { does: 'drift', on }); else this.going = true;
  }
}
