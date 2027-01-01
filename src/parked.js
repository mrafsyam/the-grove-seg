// Getting off a scooter, leaving it where it stands, and getting back on. No rendering here, so it can be tested in Node.
import { bump, newRide } from './ride.js';
import { forward, right } from './geo.js';

const LONG = { rt5: 0.62, kid: 0.22, car: 1.9, bike: 0.7 }, WIDE = { rt5: 0.38, kid: 0.2, car: 0.93, bike: 0.4 }; // half the wheelbase, and half the width
export const PERSON = { rt5: 'adult', kid: 'kid' }; // who gets off which scooter
export const slowEnough = s => Math.abs(s.v) < 1.2;

// Where you stand after getting off: the left side (from a car the right, where the wheel is) if it is clear, otherwise wherever a wall pushes you least.
export function stepOff(s, kind, settle) {
  const [fx, fz] = forward(s.h), [rx, rz] = right(s.h), out = WIDE[kind] + 0.42; let best = null, least = 0.05;
  const L = kind === 'car' ? 1 : -1;
  for (const [a, b] of [[L * out, 0], [-L * out, 0], [-out, 0.5], [out, 0.5], [0, -LONG[kind] - 0.75], [0, LONG[kind] + 0.75]]) {
    const t = newRide(s.x + rx * a + fx * b, s.z + rz * a + fz * b, s.h); t.y = s.y; const x = t.x, z = t.z; settle(t); const moved = Math.hypot(t.x - x, t.z - z); if (moved < least) return t; if (!best || moved < best.moved) best = { t, moved };
  }
  return best.t;
}
const spots = p => { const [fx, fz] = forward(p.h); return [-1, 0, 1].map(k => [p.x + fx * k * LONG[p.kind], p.z + fz * k * LONG[p.kind]]); };
export const canMount = (s, p) => !!p && Math.abs(s.y - p.y) < 1 && Math.min(...spots(p).map(([x, z]) => Math.hypot(s.x - x, s.z - z))) < WIDE[p.kind] + 0.95;
export function keepOff(s, p, r) { // a parked scooter is solid
  if (!p || Math.abs(s.y - p.y) > 1) return;
  for (const [x, z] of spots(p)) { const dx = s.x - x, dz = s.z - z, d = Math.hypot(dx, dz) || 0.01, deep = WIDE[p.kind] + r - d; if (deep <= 0) continue; const nx = dx / d, nz = dz / d; s.x += nx * deep; s.z += nz * deep; const [fx, fz] = forward(s.h), into = -(fx * nx + fz * nz) * s.v; if (into > 0) bump(s, into, true); }
}
