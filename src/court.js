// The game on the basketball court of the main park: four children and a grown-up who dribble, pass, shoot at the one hoop and chase the
// ball. Worked out without drawing, so it can be tested in Node.
import { giveWay } from './company.js';
import { hash } from './day.js';
import { angleDiff, forward, headingOf, right } from './geo.js';
import { DONE, RELEASE, hop } from './jumpshot.js';

export const BALL = 0.12, RIM = { v: 6.6, y: 3.05 }, HOURS = [17.5, 19]; // metres; RIM: from the middle of the court; HOURS: when they play
export const TEAM = [{ name: 'irfan', say: 'Irfan', tall: 1.36, size: 1 }, { name: 'junkai', say: 'Jun Kai', tall: 1.31, size: 0.96 }, { name: 'arvind', say: 'Arvind', tall: 1.43, size: 1.05 }, { name: 'meixin', say: 'Mei Xin', tall: 1.28, size: 0.94 }, { name: 'marcus', say: 'Marcus', tall: 1.88, size: 1, grown: true }];
export const playing = hour => hour >= HOURS[0] && hour < HOURS[1];
export const EARLY = 7, WARM = 0.5; // from seven in the morning until the game, now and then one or two of them come to shoot for half an hour
export function sessions(day) { // [[from, players]] of that day
  const out = [], r = (n, k) => hash(`shoot${day}-${n}-${k}`); let t = EARLY + r(0, 'a') * 1.5; for (let n = 0; t + WARM < HOURS[0] - 0.2; n++) { const a = Math.floor(r(n, 'who') * 5), two = r(n, 'two') < 0.55; out.push([t, two ? [a, (a + 1 + Math.floor(r(n, 'mate') * 4)) % 5].sort() : [a]]); t += WARM + 0.4 + r(n, 'gap') * 1.8; } return out;
}
export const present = (hour, day = 0) => playing(hour) ? [0, 1, 2, 3, 4] : sessions(day).find(([t]) => hour >= t && hour < t + WARM)?.[1] ?? []; // who is on the court now
const G = 9.8, WIDE = 7, NEAR = 7.2, FAR_END = -5.5; // where they run: across, towards the hoop and away from it
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lift = p => p.arms === 'shoot' ? hop(p.t) * (p.grown ? 1 : 0.8) : 0; // the jump shot is the one of the players, see jumpshot.js
export class Game {
  constructor(court, at = () => 0, rand = Math.random) {
    Object.assign(this, { court, at, rand, score: 0, time: 0, phase: 'play' }); this.f = forward(court.h); this.r = right(court.h); const [rx, rz] = this.spot(0, RIM.v); this.rim = { x: rx, z: rz, y: this.at(rx, rz) + RIM.y };
    this.folk = TEAM.map((t, i) => { const [x, z] = this.spot(...this.place(i)); return { ...t, i, x, z, y: at(x, z), h: court.h, v: 0, look: 0, up: 0, arms: 'none', t: 0, goal: null, rest: 0, act: null }; });
    this.ball = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, turn: 0 }; this.give(this.folk[Math.floor(rand() * 5)]); this.carry();
  }
  get on() { return this.folk.filter(p => !p.gone); }
  // borrow: the ball is one of those that lie on the court for everybody (see balls.js). Without one (state 'none') they run about and watch
  lose() { const p = this.who; if (p) Object.assign(p, { arms: 'none', goal: null, rest: 0, after: 0 }); this.who = this.to = null; this.state = 'none'; }
  adopt(ball) { Object.assign(this.ball, ball); this.who = this.to = null; this.state = 'loose'; this.since = 0; }
  start(who = [0, 1, 2, 3, 4]) { this.key = who.join(); this.folk.forEach((p, i) => { [p.x, p.z] = this.spot(...this.place(i)); Object.assign(p, { y: this.at(p.x, p.z), v: 0, up: 0, arms: 'none', goal: null, rest: 0, after: 0, gone: !who.includes(i), act: null }); }); const on = this.on; if (this.borrow) this.lose(); else { this.give(on[Math.floor(this.rand() * on.length)]); this.carry(); } this.phase = 'play'; }
  // Whether they are here: at once if you are not looking, else they come jogging in, and walk off at the end with the ball. settle(p): keeps them out of walls and trees
  gather(dt, who, you, facing, settle = () => {}) { // phase: off, arrive, play, leave
    const { court: C, on } = this, dx = C.x - you.x, dz = C.z - you.z, d = Math.hypot(dx, dz) || 0.01, [lx, lz] = forward(facing), unseen = d > 75 || (dx * lx + dz * lz) / d < -0.3 && d > 16, away = (i, r) => { const a = headingOf(dx, dz) + (i - 2) * 0.13; return [C.x + Math.sin(a) * r, C.z - Math.cos(a) * r]; };
    const want = who.length > 0, here = this.phase === 'play' || this.phase === 'arrive', same = here && who.join() === this.key;
    if (want && this.phase === 'off') { this.start(who); if (!unseen) { this.phase = 'arrive'; this.while = 0; for (const p of this.on) { p.goal = [p.x, p.z]; [p.x, p.z] = away(p.i, 27 + p.i * 1.4); p.h = headingOf(p.goal[0] - p.x, p.goal[1] - p.z); settle(p); } } }
    if (here && !same) { if (unseen) this.phase = 'off'; else { this.phase = 'leave'; this.while = 0; if (this.borrow) this.lose(); else if (this.state !== 'held') this.give(on.at(-1)); for (const p of on) { p.goal = away(p.i, 90); p.arms = 'none'; p.after = 0; p.act = null; } if (this.who) this.who.arms = 'dribble'; } }
    if (this.phase !== 'arrive' && this.phase !== 'leave') return; this.while += dt; let busy = false;
    for (const p of this.on) { if (p.stun > 0) { p.v = 0; busy = true; continue; } const v = this.phase === 'arrive' ? 2.8 : 1.5, there = this.run(p, p.goal, v, dt); if (p === this.who) p.beat += dt * 1.9; settle(p); giveWay(p, you); p.y = this.at(p.x, p.z); if (this.phase === 'arrive') busy ||= !there; else { const ex = p.x - you.x, ez = p.z - you.z, e = Math.hypot(ex, ez); p.gone = e > 60 || e > 12 && (ex * lx + ez * lz) / e < -0.2 || this.while > 60; busy ||= !p.gone; } }
    if (this.who) this.carry(); if (this.phase === 'arrive' && (!busy || this.while > 25)) { this.phase = 'play'; for (const p of this.on) p.goal = null; if (this.who) this.give(this.who); } else if (this.phase === 'leave' && !busy) this.phase = 'off';
  }
  spot(u, v) { return [this.court.x + this.r[0] * u + this.f[0] * v, this.court.z + this.r[1] * u + this.f[1] * v]; }
  local(x, z) { const dx = x - this.court.x, dz = z - this.court.z; return [dx * this.r[0] + dz * this.r[1], dx * this.f[0] + dz * this.f[1]]; }
  place(i) { // somewhere in his own part of the half in front of the hoop
    const a = (i + this.rand()) / TEAM.length * Math.PI, d = 2.6 + this.rand() * 4.2; return [clamp(-Math.cos(a) * d * 1.05, -6.6, 6.6), RIM.v - 0.4 - Math.sin(a) * d]; }
  give(p) { this.who = p; this.state = 'held'; this.to = null; p.arms = 'dribble'; p.t = 0; p.beat = 0; p.goal = this.spot(...this.place(Math.floor(this.rand() * 5))); p.keep = 1.6 + this.rand() * 3; }
  throwTo(x, y, z, over) { // in an arc that rises `over` metres above the higher end
    const b = this.ball, top = Math.max(b.y, y) + over; b.vy = Math.sqrt(2 * G * (top - b.y)); this.left = b.vy / G + Math.sqrt(2 * (top - y) / G); b.vx = (x - b.x) / this.left; b.vz = (z - b.z) / this.left; this.end = [x, y, z];
  }
  run(p, goal, fast, dt) { // towards a place, or turning to the ball once there
    const dx = goal ? goal[0] - p.x : 0, dz = goal ? goal[1] - p.z : 0, d = Math.hypot(dx, dz), go = d > (p.v > 0.3 ? 0.25 : 0.7), eye = p === this.who && p.arms !== 'dribble' ? this.rim : p === this.who ? null : this.ball;
    const want = go ? headingOf(dx, dz) : eye ? headingOf(eye.x - p.x, eye.z - p.z) : headingOf(this.rim.x - p.x, this.rim.z - p.z), turn = angleDiff(want, p.h); p.h += clamp(turn, -dt * 7, dt * 7); const speed = go ? fast * Math.min(1, 0.35 + d / 1.6) * Math.max(0.15, Math.cos(clamp(turn, -1.4, 1.4))) : 0;
    p.v += (speed - p.v) * Math.min(1, dt * 7); if (p.v < 0.03) p.v = 0; const [fx, fz] = forward(p.h); p.x += fx * p.v * dt; p.z += fz * p.v * dt; p.look = go && eye ? clamp(angleDiff(headingOf(eye.x - p.x, eye.z - p.z), p.h), -0.8, 0.8) : 0; return !go;
  }
  call(p, say, len = 1.7) { if (!p.act) p.act = { t: 0, len, say }; }
  step(dt, you) { // returns the sounds of this moment: [{ kind, x, z, much }]
    const { ball: b, on, rand } = this, folk = on.filter(p => !(p.stun > 0)), heard = [], hear = (kind, much) => heard.push({ kind, x: b.x, z: b.z, much }); this.time += dt; const floor = this.at(b.x, b.z) + BALL;
    for (const p of on) if (p.stun > 0) { Object.assign(p, { v: 0, up: 0, after: 0, look: 0, arms: 'none', act: null }); p.y = this.at(p.x, p.z); if (p === this.who && this.state === 'held') { this.state = 'loose'; this.since = 0; b.vx = b.vz = b.vy = 0; } } // stunned: the ball drops out of his hands
    if (this.state === 'held') {
      const p = this.who; p.t += dt; const toRim = Math.hypot(p.x - this.rim.x, p.z - this.rim.z);
      if (p.arms === 'dribble') {
        const was = p.beat % 1; p.beat += dt * (1.75 + p.v * 0.12); if (was < 0.5 && p.beat % 1 >= 0.5) hear('bounce', 1); const there = this.run(p, p.goal, p.grown ? 3.4 : 3, dt); p.keep -= dt;
        if (there && p.keep > 0) p.goal = this.spot(...this.place(Math.floor(rand() * 5))); if (p.keep <= 0 && p.beat % 1 < 0.12) { p.arms = toRim < 7 && rand() < (folk.length < 3 ? 0.88 : 0.62) ? 'aim' : 'look'; p.t = 0; if (p.arms === 'look') { const others = folk.filter(q => q !== p && Math.hypot(q.x - p.x, q.z - p.z) > 2); this.mate = others[Math.floor(rand() * others.length)]; if (!this.mate) { p.arms = 'dribble'; p.keep = 1; } else if (rand() < 0.4) this.call(this.mate, ['Sini! Sini!', 'Pass!', 'Oi, sini!'][Math.floor(rand() * 3)]); } }
      } else if (p.arms === 'aim') { this.run(p, null, 0, dt); if (p.t > 0.55 && Math.abs(angleDiff(headingOf(this.rim.x - p.x, this.rim.z - p.z), p.h)) < 0.12) { p.arms = 'shoot'; p.t = 0; } }
      else if (p.arms === 'shoot') { this.run(p, null, 0, dt); p.up = lift(p); if (p.t >= RELEASE) { this.state = 'shot'; this.in = rand() < (p.grown ? 0.72 : 0.62) - toRim * 0.035; const a = rand() * 6.283, o = this.in ? 0 : 0.24; this.throwTo(this.rim.x + Math.cos(a) * o, this.rim.y, this.rim.z + Math.sin(a) * o, 0.7 + toRim * 0.09); this.by = p; p.after = DONE - RELEASE; } }
      else if (p.arms === 'look') { const q = this.mate, want = headingOf(q.x - p.x, q.z - p.z), turn = angleDiff(want, p.h); p.h += clamp(turn, -dt * 8, dt * 8); p.v = Math.max(0, p.v - dt * 8); p.look = 0; if (p.t > 0.4 && Math.abs(turn) < 0.15) { p.arms = 'pass'; p.t = 0; } }
      else if (p.arms === 'pass' && p.t > 0.12) { const q = this.mate, [fx, fz] = forward(q.h), ahead = q.v * 0.55; this.state = 'pass'; this.to = q; this.throwTo(q.x + fx * ahead, this.at(q.x, q.z) + q.tall * 0.68, q.z + fz * ahead, 0.25 + rand() * 0.3); this.by = p; p.after = 0.35; q.goal = [this.end[0], this.end[2]]; hear('pass', 0.6); }
    } else if (this.state !== 'none') {
      this.left -= dt; b.vy -= G * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.turn += dt * Math.hypot(b.vx, b.vz) / BALL;
      if (this.state === 'shot' && this.left <= 0) { [b.x, b.y, b.z] = this.end; this.state = 'loose'; this.since = 0; if (this.in) { this.score++; b.vx *= 0.1; b.vz *= 0.1; b.vy = -2; hear('net', 1); if (rand() < 0.7) this.call(this.by, ['Masuk!', '🎉', 'Yes!'][Math.floor(rand() * 3)]); } else { const a = headingOf(this.end[0] - this.rim.x, this.end[2] - this.rim.z) + (rand() - 0.5), k = 1.4 + rand() * 1.4; b.vx = Math.sin(a) * k; b.vz = -Math.cos(a) * k; b.vy = 1.6 + rand(); hear('rim', 1); } }
      else if (this.state === 'pass') { const q = this.to; if (this.left < 0.05) { if (Math.hypot(q.x - b.x, q.z - b.z) < 0.9) { this.give(q); hear('pass', 0.5); } else { this.state = 'loose'; this.since = 0; } } }
      if (b.y < floor) { b.y = floor; if (b.vy < -0.7) hear('bounce', Math.min(1.4, -b.vy / 4)); b.vy = b.vy < -0.7 ? -b.vy * 0.74 : 0; const k = 0.86; b.vx *= k; b.vz *= k; } if (b.y <= floor + 0.01 && !b.vy) { const k = Math.exp(-dt * 0.7); b.vx *= k; b.vz *= k; }
      const [u, v] = this.local(b.x, b.z), U = clamp(u, -WIDE - 0.3, WIDE + 0.3), V = clamp(v, FAR_END - 0.3, NEAR + 0.3); if (U !== u || V !== v) { [b.x, b.z] = this.spot(U, V); const vu = b.vx * this.r[0] + b.vz * this.r[1], vv = b.vx * this.f[0] + b.vz * this.f[1], nu = U !== u ? -vu * 0.5 : vu, nv = V !== v ? -vv * 0.5 : vv; b.vx = this.r[0] * nu + this.f[0] * nv; b.vz = this.r[1] * nu + this.f[1] * nv; }
      if (this.state === 'loose') { this.since += dt; if (you && Math.hypot(you.x - b.x, you.z - b.z) < 0.5 && b.y < floor + 0.6 && Math.abs(you.v) > 0.3) { const [x, z] = forward(you.h), k = 2 + Math.abs(you.v); b.vx = x * k; b.vz = z * k; b.vy = 1.5; } } // you may kick it
    }
    const chasers = this.state === 'loose' ? [...folk].sort((p, q) => Math.hypot(p.x - b.x, p.z - b.z) - Math.hypot(q.x - b.x, q.z - b.z)).slice(0, 2) : [], guard = this.state === 'held' && folk.length > 2 && folk.filter(p => p !== this.who).sort((p, q) => Math.hypot(p.x - this.who.x, p.z - this.who.z) - Math.hypot(q.x - this.who.x, q.z - this.who.z))[0];
    for (const p of folk) {
      if (p.act && (p.act.t += dt) > p.act.len) p.act = null; p.up = lift(p); if (p === this.who && this.state === 'held') continue;
      if (p.after > 0) { p.after -= dt; p.t += dt; this.run(p, null, 0, dt); if (p.after <= 0) { p.arms = 'none'; p.goal = null; p.rest = 0; } continue; } p.t += dt;
      if (chasers.includes(p)) { const lead = 0.35, near = Math.hypot(p.x - b.x, p.z - b.z); this.run(p, [b.x + b.vx * lead, b.z + b.vz * lead], near < 1.3 && Math.abs(angleDiff(headingOf(b.x - p.x, b.z - p.z), p.h)) > 0.35 ? 0.9 : p.grown ? 3.6 : 3.4, dt); p.arms = near < 1.3 ? 'reach' : 'none'; if ((near < 0.55 || near < 0.74 && p.v < 0.4) && b.y < p.y + p.tall * 1.05 && this.since > 0.25) this.give(p); }
      else if (this.state === 'pass' && this.to === p) { this.run(p, p.goal, 3, dt); p.arms = 'catch'; }
      else if (p === guard) { const w = this.who, dx = this.rim.x - w.x, dz = this.rim.z - w.z, d = Math.hypot(dx, dz) || 1, k = Math.min(1.35, d * 0.45); this.run(p, [w.x + dx / d * k, w.z + dz / d * k], 2.8, dt); p.arms = 'guard'; }
      else { p.arms = 'none'; if ((p.rest -= dt) <= 0) { p.goal = this.spot(...this.place(p.i)); p.rest = 2.5 + rand() * 4; } this.run(p, p.goal, 2.4, dt); }
    }
    for (const p of folk) for (const q of folk) if (q.i > p.i) { const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz) || 0.01, o = (0.72 - d) / 2; if (o > 0) { p.x -= dx / d * o; p.z -= dz / d * o; q.x += dx / d * o; q.z += dz / d * o; } }
    for (const p of folk) { if (you) giveWay(p, you); const [u, v] = this.local(p.x, p.z), U = clamp(u, -WIDE, WIDE), V = clamp(v, FAR_END, NEAR); if (U !== u || V !== v) [p.x, p.z] = this.spot(U, V); p.y = this.at(p.x, p.z) + p.up; }
    if (this.state === 'held') this.carry(); return heard;
  }
  carry() { // about where the hands are; whoever draws the players puts it right into them
    const { ball: b, who: p } = this, [fx, fz] = forward(p.h), [rx, rz] = right(p.h), k = p.tall; if (p.arms === 'dribble') { const top = k * 0.55 - BALL; b.x = p.x + fx * k * 0.28 + rx * k * 0.14; b.z = p.z + fz * k * 0.28 + rz * k * 0.14; b.y = p.y + BALL + (top - BALL) * dribble(p.beat); } else { const up = p.arms === 'shoot' ? clamp((p.t - 0.18) / 0.3, 0, 1) : 0; b.x = p.x + fx * k * 0.22; b.z = p.z + fz * k * 0.22; b.y = p.y + k * (0.68 + 0.44 * up); }
  }
}
export const dribble = beat => Math.abs(Math.cos(beat * Math.PI)); // 1 in the hand, 0 on the ground, with a sharp turn there
