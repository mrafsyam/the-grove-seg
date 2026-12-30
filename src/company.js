// How the neighbour keeps you company: strolls about, stops, and follows at a distance. No rendering here, so it can be tested in Node.
import { PACES } from './gait.js';
import { angleDiff, forward, headingOf } from './geo.js';

export const NEAR = 4, FAR = 9, LOST = 40; // metres: she likes to be between NEAR and FAR, and catches up unseen when LOST
const STROLL = 1.05, BODY = 0.75;
export const newCompany = (rand = Math.random) => ({ x: 0, z: 0, y: 0, h: 0, v: 0, look: 0, goal: null, rest: 0, stuck: 0, alone: 0, rand });
const free = (x, z, ground) => { if (ground.water(x, z)) return false; const t = { x, z, h: 0, v: 0 }; ground.settle(t); return Math.hypot(t.x - x, t.z - z) < 0.05; };
// A clear spot from `from` in one of the directions given, off the road if there is one.
function spot(from, turns, lo, hi, ground, rand) {
  let road = null; for (const a of turns) { const [fx, fz] = forward(a), r = lo + rand() * (hi - lo), x = from.x + fx * r, z = from.z + fz * r; if (!free(x, z, ground)) continue; if (!ground.road(x, z)) return { x, z }; road ??= { x, z }; }
  return road;
}
// Puts her near you: ahead and to one side when you set off, otherwise where you are not looking.
export function appear(n, you, facing, ground, ahead = false) {
  const base = ahead ? facing : facing + Math.PI, wide = ahead ? 0.75 : 0.9, turns = Array.from({ length: 24 }, (_, i) => base + (ahead ? (i % 2 ? 1 : -1) * (0.35 + n.rand() * wide) : (n.rand() * 2 - 1) * wide)), p = spot(you, turns, ahead ? 6 : 13, ahead ? 9 : 18, ground, n.rand);
  if (p) Object.assign(n, p, { v: 0, goal: null, rest: ahead ? 3 : 0, stuck: 0, alone: 0, h: headingOf(you.x - p.x, you.z - p.z) }); else if (ahead) Object.assign(n, { x: you.x, z: you.z - 500, alone: 9 }); // nowhere clear: she turns up later
  return n;
}
// If you are riding straight at somebody: the spot to one side where they are safe.
export function sidestep(n, you) {
  const dx = you.x - n.x, dz = you.z - n.z, [yx, yz] = forward(you.h), run = Math.abs(you.v), along = (-dx * yx - dz * yz) * (Math.sign(you.v) || 1), off = -dx * yz + dz * yx; if (run < 1.6 || along < 0 || along > run * 1.6 + 1 || Math.abs(off) > 1.5) return null;
  const a = { x: n.x - yz * 1.8, z: n.z + yx * 1.8 }, b = { x: n.x + yz * 1.8, z: n.z - yx * 1.8 }, clear = p => Math.abs((p.x - you.x) * yz - (p.z - you.z) * yx); return clear(a) > clear(b) ? a : b;
}
export function giveWay(n, o) { const x = n.x - o.x, z = n.z - o.z, d = Math.hypot(x, z) || 0.01; if (d < BODY) { n.x += x / d * (BODY - d); n.z += z / d * (BODY - d); } } // they step aside, never you
export function stroll(n, you, facing, ground, dt, indoors = false) {
  const dx = you.x - n.x, dz = you.z - n.z, d = Math.hypot(dx, dz) || 0.01, to = headingOf(dx, dz), [lx, lz] = forward(facing), hidden = -(dx * lx + dz * lz) / d < 0.15; // off the screen
  n.alone = d > FAR * 1.6 ? n.alone + dt : 0; if (!indoors && Math.abs(you.v) < 6 && (hidden || d > 110) && (d > LOST || n.alone > 14)) { const was = n.x; appear(n, you, facing, ground); if (n.x !== was) return n; }
  // a scooter coming at her: she steps out of its way
  let pace = STROLL, dodge = false; const safe = indoors ? null : sidestep(n, you);
  if (safe) { n.goal = safe; n.rest = 0; dodge = true; pace = 2.6; }
  else if (indoors) { n.goal = null; n.rest = Math.max(n.rest, 1); } // waits outside
  else if (d > FAR && (!n.goal || Math.hypot(n.goal.x - you.x, n.goal.z - you.z) > FAR)) { n.goal = spot(you, Array.from({ length: 8 }, () => to + Math.PI + (n.rand() * 2 - 1) * 0.8), NEAR, FAR * 0.75, ground, n.rand); n.rest = 0; }
  else if (d < NEAR * 0.45 && !n.goal) { n.goal = spot(you, Array.from({ length: 8 }, () => to + Math.PI + (n.rand() * 2 - 1) * 1.1), NEAR, NEAR + 2, ground, n.rand); }
  if (!dodge && d > FAR) pace = STROLL * (d > FAR + 4 ? PACES.run : PACES.jog); // jogs to catch up, or runs
  if (!n.goal && (n.rest -= dt) <= 0 && !indoors) n.goal = spot(you, Array.from({ length: 10 }, () => to + Math.PI + (n.rand() * 2 - 1) * 1.7), NEAR, FAR * 0.85, ground, n.rand);
  let turn, want = 0;
  if (n.goal) { const gx = n.goal.x - n.x, gz = n.goal.z - n.z, left = Math.hypot(gx, gz); turn = angleDiff(headingOf(gx, gz), n.h); want = Math.abs(turn) > 1.2 && !dodge ? 0.25 : Math.min(pace, 0.3 + left * 1.5); if (left < 0.35) { n.goal = null; n.rest = 1.5 + n.rand() * 5; } }
  else turn = d < 14 ? angleDiff(to, n.h) : 0; // stands facing you
  if (!n.goal && Math.abs(turn) < 0.5) turn *= 0.3; n.h += Math.sign(turn) * Math.min(Math.abs(turn), Math.min(dodge ? 9 : 3, Math.abs(turn) * 5) * dt); n.look = d < 14 ? Math.max(-0.75, Math.min(0.75, angleDiff(to, n.h))) * (n.goal ? 0.35 : 1) : 0;
  n.v += (want - n.v) * Math.min(1, dt * (dodge ? 12 : 5)); if (n.v < 0.02) n.v = 0; const [fx, fz] = forward(n.h), x = n.x, z = n.z, speed = n.v; n.x += fx * n.v * dt; n.z += fz * n.v * dt;
  if (!indoors) giveWay(n, you);
  ground.settle(n); if (ground.water(n.x, n.z)) { n.x = x; n.z = z; n.goal = null; } n.v = speed;
  const moved = Math.hypot(n.x - x, n.z - z); n.stuck = n.goal && moved < speed * dt * 0.4 ? n.stuck + dt : Math.max(0, n.stuck - dt); if (n.stuck > 0.7) { n.goal = null; n.stuck = 0; n.rest = d > FAR ? 0 : 0.5 + n.rand(); if (d <= FAR) n.v = 0; } // something in the way: think again
  return n;
}
