// The basketballs of The Grove: one on the court of #313 and two on the court of the main park. They are the same balls for everybody, players and those who
// live here. The game server runs them (src/village.js); playing alone, the game does. Told is for the screen of a player the server talks to. No rendering here.
import { forward, right } from './geo.js';
import { FAR, Shot, roofed } from './hoop.js';
import { RELEASE } from './jumpshot.js';
import { COURT, villaOf } from './villa.js';

const PARK = { ring: -6.6, mid: 0, u0: -7.5, u1: 5.8, z0: -7.3, z1: 7.3 }, LEND = 4; // as far as the players there run after a ball (court.js); LEND: seconds your ball is left to you after a shot
export function courtsOf(W, high) { // each court: its name, its ground, and its frame
  const C = W.court, [fx, fz] = forward(C.h), [rx, rz] = right(C.h), V = villaOf(W);
  const park = { name: 'the main park', spec: PARK, ground: high(C.x, C.z) + 0.04, h: C.h, at: (u, z) => [C.x + rx * z - fx * u, C.z + rz * z - fz * u], local: (x, z) => [-(x - C.x) * fx - (z - C.z) * fz, (x - C.x) * rx + (z - C.z) * rz] };
  return { park, villa: V && { name: '#313', spec: COURT, ground: high(V.x, V.z), h: V.h, at: V.at, local: V.local, roofed } };
}
// About where the hands of a player are; whoever draws them knows better
const reach = (you, form) => { const k = form < 0 ? 0 : Math.min(1, form / RELEASE), [x, z] = forward(you.h); return { x: you.x + x * 0.3, z: you.z + z * 0.3, y: (you.y ?? 0) + (you.small ? 0.6 + 0.8 * k : 1.05 + 1.25 * k) }; };

export class Balls {
  constructor(W, high, game, rand = Math.random) {
    const { park, villa } = courtsOf(W, high), ball = (court, rest) => court && { court, shot: new Shot(rand, court.spec, rest), by: 0, from: 0, idle: 99 };
    this.all = [ball(villa), ball(park, [3.9, -2.4]), ball(park, [5.2, 1.7])].filter(Boolean); this.all.forEach((b, i) => { b.i = i; b.id = 'o' + (i + 1); }); // by: the player who holds it; from: the last one who did; idle: seconds since somebody let go
    this.game = game; this.npc = null; /* the one that they play with on the court */ game.borrow = true; game.lose();
  }
  of(id) { return this.all.find(b => b.by === id && b.shot.held); } // the ball in your hands
  with(id) { return this.all.find(b => b.by === id) ?? this.all.find(b => b.from === id && b.shot.form >= 0); } // also while you come down from a shot
  place(b) { const { u, y, z } = b.shot.b, [x, q] = b.court.at(u, z); return { x, y: y + b.court.ground, z: q }; }
  into(b, p) { const [u, z] = b.court.local(p.x, p.z); return { u, y: p.y - b.court.ground, z }; }
  far(b, you) { const [u, z] = b.court.local(you.x, you.z), { ring, mid } = b.court.spec; return Math.hypot(u - ring, z - mid); }
  near(you, slack = 0) { let best = null, d = 1e9; for (const b of this.all) { if (b.by || b.gone) continue; const [u, z] = b.court.local(you.x, you.z), e = Math.hypot(u - b.shot.b.u, z - b.shot.b.z); if (e < d && b.shot.near(u, z, (you.y ?? 0) - b.court.ground, slack)) { d = e; best = b; } } return best; }
  // ---- what a player does. you: { x, y, z, h, afoot, indoors, small } ----
  take(id, you, i, slack = 0) {
    const b = this.all[i]; if (!b || b.by || !you?.afoot || you.indoors || this.of(id)) return null; const [u, z] = b.court.local(you.x, you.z); if (!b.shot.near(u, z, (you.y ?? 0) - b.court.ground, slack)) return null;
    if (this.npc === b) { this.npc = null; this.game.lose(); } if (b.from !== id) b.shot.run = 0; b.by = b.from = id; b.shot.take(); return b;
  }
  shoot(id, sure) { const b = this.of(id); return b?.shot.shoot(sure) ? b.shot.plan : null; }
  drop(id) { const b = this.of(id); if (!b) return null; b.by = b.idle = 0; b.shot.drop(b.shot.b.u, b.shot.b.z); return b; }
  home(b) { b.by = b.idle = 0; b.shot.home(); }
  // ---- one step. players: Map of id to you; hands(b, you): where the ball is in them, if that is known. Returns what is heard: [{ kind, x, z, much, i }], i: the player whose ball it is ----
  step(dt, players, hands = (b, you) => reach(you, b.shot.form)) {
    const heard = [], { game: g } = this;
    if (this.npc && (g.phase !== 'play' || g.state === 'none')) { const b = this.npc; this.npc = null; b.shot.state = 'loose'; b.shot.v = { u: 0, y: 0, z: 0 }; b.idle = 99; if (g.state !== 'none') g.lose(); } // they go home, and leave it there
    for (const b of this.all) {
      if (b === this.npc) { const q = g.ball; b.shot.b = this.into(b, q); b.shot.turn = q.turn; b.shot.state = g.state === 'held' ? 'theirs' : 'loose'; b.from = 0; continue; }
      const you = players.get(b.by || b.from); if (b.by) { if (you?.indoors || you && this.far(b, you) > FAR + 3) this.home(b); else if (!you?.afoot) this.drop(b.by); }
      heard.push(...this.move(b, dt, b.by ? this.into(b, hands(b, you)) : null, you)); if (!b.by) b.idle += dt;
    }
    if (g.phase === 'play' && !this.npc) { // they fetch one that nobody uses
      const b = this.all.filter(b => b.court.spec === PARK && !b.by && b.shot.state === 'loose').filter(b => { const you = players.get(b.from); return !you || b.idle > LEND + 3 || this.far(b, you) > 14; }).sort((a, b) => b.idle - a.idle)[0];
      if (b) { const { v } = b.shot, [x0, z0] = b.court.at(0, 0), [x1, z1] = b.court.at(v.u, v.z); g.adopt({ ...this.place(b), vx: x1 - x0, vy: v.y, vz: z1 - z0, turn: b.shot.turn }); this.npc = b; b.from = 0; b.shot.form = -1; b.shot.through = null; }
      else { const c = this.all.find(b => b.court.spec === PARK && b.by); if (c) Object.assign(g.ball, this.place(c)); } // they watch whoever has it
    }
    return heard;
  }
  move(b, dt, at, you) {
    const { shot } = b, was = shot.state, out = shot.step(dt, at, you ? b.court.local(you.x, you.z) : null), { x, z } = this.place(b); if (b.by && !shot.held) b.by = b.idle = 0; if (was === 'wind' && shot.state === 'fly') out.push('pass');
    return out.map(kind => ({ kind, x, z, much: kind === 'in' ? shot.run : 1, i: b.from }));
  }
  *told() { for (const b of this.all) yield { id: b.id, ...this.place(b), turn: b.shot.turn, form: b.shot.form, from: b.from, who: b.by || (b === this.npc && this.game.state === 'held' ? -1 - this.game.who.i : 0) }; }

  // ---- on the screen of a player, while the server runs them. Your own ball does not wait for the server: it is `mine` from the moment you take it until it has come down and lies there ----
  hear(all) { for (const b of this.all) b.o = all.get(b.id) ?? null; }
  grab(b, id) { b.by = b.from = id; b.shot.take(); b.mine = true; b.doubt = b.calm = 0; }
  follow(dt, id, hands, you) { // returns what is heard of your own ball; { kind: 'lost' } if it turns out not to be yours, and 'let' if the server still believes that it is
    const heard = []; for (const b of this.all) {
      const { o, shot } = b; b.gone = !o && !b.mine;
      if (b.mine) {
        heard.push(...this.move(b, dt, b.by ? this.into(b, hands(b)) : null, you)); const other = o && o.who && o.who !== id;
        if (shot.held) { b.doubt = o?.who === id ? 0 : b.doubt + dt; if (b.doubt > 1.5) { this.lose(b); heard.push({ kind: 'lost', b }); } } else if (shot.state === 'loose') { b.calm += dt; if (other || b.calm > (o?.who === id ? 3 : 1.2) && shot.form < 0) this.lose(b); } else if (other) this.lose(b);
      }
      if (b.mine || !o) continue; shot.b = this.into(b, o); Object.assign(shot, { turn: o.turn, form: o.form, state: o.who ? 'theirs' : 'loose' }); b.by = o.who; b.from = o.from; if (o.who === id) { shot.form = -1; if ((b.stuck = (b.stuck ?? 0) + dt) > 1.5) { b.stuck = 0; heard.push({ kind: 'let' }); } } else b.stuck = 0;
    }
    return heard;
  }
  lose(b) { b.mine = false; b.by = 0; b.shot.form = -1; b.shot.state = 'theirs'; }
  forget() { this.npc = null; for (const b of this.all) { if (b.mine || b.by || b.shot.state === 'theirs' || b.gone) b.shot.home(); Object.assign(b, { mine: false, by: 0, from: 0, o: null, gone: false, idle: 99 }); b.shot.form = -1; } this.game.lose(); } // the server comes or goes
}
// A ball on the screen changes hands, or is told by somebody else, without a jump: it glides from where it was seen last
export class Glide {
  constructor() { this.off = { x: 0, y: 0, z: 0 }; this.at = null; this.key = null; }
  to(key, p, dt) { const { off: o, at } = this; if (at && key !== this.key) for (const k of ['x', 'y', 'z']) o[k] = at[k] - p[k]; this.key = key; if (Math.hypot(o.x, o.y, o.z) > 5) o.x = o.y = o.z = 0; const k = Math.exp(-dt * 9); for (const n in o) o[n] *= k; return this.at = { x: p.x + o.x, y: Math.max(p.y + o.y, 0), z: p.z + o.z }; }
}
