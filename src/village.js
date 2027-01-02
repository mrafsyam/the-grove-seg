// The one world that all players share, as the game server runs it: every neighbour, cat, crow, basketball player, the delivery rider, the werewolves and the ghost,
// where they are and what they do. The same rules as in the game when you play alone; here they look at whichever player is nearest. No rendering, so it can be tested in Node.
import { Balls } from './balls.js';
import { CATS, letOut, newCat, wander } from './cats.js';
import { KINDS as CARS } from './cars.js';
import { putAt } from './catcare.js';
import { appear, giveWay, newCompany, sidestep, stroll } from './company.js';
import { Game, present } from './court.js';
import { Flock } from './crows.js';
import { PACE, partOf, wrap } from './day.js';
import { Delivery } from './delivery.js';
import { Cars, makeWay } from './drive.js';
import { RoadIndex, blocks, forward, headingOf, inPolygon } from './geo.js';
import { Haunting } from './ghosts.js';
import { FIT, Social, attend, tick } from './greet.js';
import { moundOf } from './mound.js';
import { Streets, keepPost, onStreet, postOf } from './passersby.js';
import { Neighbourhood, giveHomes, wants } from './residents.js';
import { keepToRoads, townSolids, zonesOf } from './ride.js';
import { PEOPLE } from './walkers.js';
import { Pack } from './wolves.js';
import { pack } from './wire.js';

export const SIGHT = 150, STUN = 60, REACH = 55, FAR = 100, STEP = 1 / 30; // metres around a player that are told about; seconds stunned; metres a shot reaches, and up to the ghost; seconds of one step
const WAKE = ['Huh? What happened?', 'Aduh, my head…', 'Eh? Where was I?', 'Alamak!'], gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
// What a player is for everybody who lives here. s: see src/friends.js
export const walker = s => ({ x: s.x, y: s.y, z: s.z, h: s.h, v: s.v, facing: s.facing ?? s.h, indoors: !!s.indoors, kind: s.kind, car: s.car, afoot: s.kind === 'walk' || s.kind === 'adult', small: s.kind === 'walk' || s.kind === 'kid' || s.kind === 'bike' && s.car?.[0] === 'k' });

export class Village {
  constructor(W, spots, { hour = 14.4, day = 0, clock = null } = {}) {
    const solids = townSolids(W), roads = new RoadIndex(W.roads), open = new RoadIndex(W.roads.filter(r => !r.s)), zones = zonesOf(W), hill = moundOf(W.mound), at = (x, z) => hill.at(x, z), inGrove = (x, z) => inPolygon(x, z, W.outline);
    const ground = { settle(n) { solids.resolve(n, 0.25, true, true); keepToRoads(n, open, zones); }, water: (x, z) => solids.inWater(x, z), road: (x, z) => (roads.nearest(x, z, 12)?.edge ?? 9) < 0.2, within: inGrove };
    const streets = new Streets(W.roads, inGrove); streets.seen = (x, z) => this.seen(x, z); Object.assign(this, { W, solids, roads, ground, at, streets, hour, day, clock, players: new Map(), story: null, time: 0, acts: 0, news: [], shots: [], empty: true });
    this.houses = W.houses.map(([t, x, z, h, w, , v], n) => t === 3 && { n, x, z, h, w, v, y: at(x, z) }).filter(h => h && inGrove(h.x, h.z));
    this.folk = [...PEOPLE.map(({ name, pace }) => ({ name, pace })), { name: 'neighbour', pace: 1.05, company: true }]; const abodes = giveHomes(this.houses, streets, W.start, ground); this.folk.forEach((p, i) => { p.id = 'r' + i; p.home = abodes.get(p.name); if (!p.pace) p.post = postOf(p.name, W, ground); }); this.her = this.folk.at(-1);
    this.doors = new Map(); const homes = { wake: h => { if (!this.doors.has(h)) this.doors.set(h, { open: {}, t: { gate: 0, door: 0 }, h }); return h.live = this.doors.get(h); }, ajar: (l, leaf) => l.t?.[leaf] ?? 1 };
    this.town = new Neighbourhood(this.folk, { streets, ground, homes, meet: () => { const you = this.host(); return you ? appear(newCompany(), you, you.facing, ground) : null; } });
    this.flock = new Flock(spots.perches, W.mound.p, at); this.cats = CATS.map((_, i) => ({ id: 'c' + i, n: newCat(i, W.start.x, W.start.z - 400), by: 0 }));
    const cars = new Cars(W, solids).all; this.game = new Game(W.court, (x, z) => at(x, z) + 0.04); this.delivery = new Delivery(new Streets(W.roads, () => true), this.houses, W.grove, W.outline); this.pack = new Pack([...cars.filter(c => c.box), ...W.trees.map(([t, x, z, s]) => ({ x, z, r: (t === 1 ? 0.4 : 0.22) * s }))]);
    this.ghosts = new Haunting(spots.haunts.map(([kind, x, y, z]) => ({ kind, x, y, z })), at, (x, z) => solids.inWater(x, z) || solids.houses.some(h => Math.hypot(h.x - x, h.z - z) < 9)); this.game.phase = 'off'; this.balls = new Balls(W, at, this.game);
  }
  // ---- the players, as those who live here see them ----
  // One player: where they are now (see walker), or null when they are gone or in the menu
  put(id, you) { if (!you) { this.players.delete(id); for (const c of this.cats) if (c.by === id) this.drop(c, null); return; } const was = this.players.get(id); this.players.set(id, was ? Object.assign(was, you) : { ...you, id, social: new Social() }); for (const c of this.cats) if (c.by === id && !you.afoot) this.drop(c, this.players.get(id)); if (this.empty) { this.empty = false; this.begin(); } }
  nearest(n) { let best = null, d = 1e9; for (const p of this.players.values()) { const e = gap(p, n); if (e < d) { d = e; best = p; } } return best; }
  any() { const all = [...this.players.values()]; return all[Math.floor(Math.random() * all.length)]; }
  host() { const all = this.players; if (!all.has(this.hostId)) this.hostId = (this.her.n ? this.nearest(this.her.n) : this.any())?.id; return all.get(this.hostId); } // the one the neighbour keeps company with, until they leave
  looks(p, x, z) { const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz) || 0.01; if (p.indoors || d > 130) return false; const [fx, fz] = forward(p.facing); return d < 9 || (dx * fx + dz * fz) / d >= 0.1; }
  seen(x, z) { for (const p of this.players.values()) if (this.looks(p, x, z)) return true; return false; }
  // [you, facing] for somebody at n: the nearest player; and if anyone at all sees that place, as if the nearest looked straight at it, so that nobody vanishes before somebody's eyes
  view(n, you = this.nearest(n)) { return [you, this.seen(n.x, n.z) ? headingOf(n.x - you.x, n.z - you.z) : you.facing]; }
  begin() { // somebody comes into an empty world: everybody is where they would be by now
    const you = this.any(); this.town.jump(this.hour, this.day, you, you.facing, true); this.quiet(); letOut(this.cats.length, you, you.facing, this.ground).forEach((n, i) => { const c = this.cats[i]; if (!c.by) c.n = n; }); if (wants('neighbour', this.hour, this.day) === 'out') { this.her.n = appear(newCompany(), you, you.facing, this.ground, true); this.her.phase = 'out'; } this.story?.settle();
  }
  quiet() { this.on = false; this.pack.clear(); this.ghosts.clear(); this.delivery.clear(); this.shots = []; for (const n of this.living()) n.stun = 0; for (const p of this.folk) p.nap = 0; for (const d of this.doors.values()) d.open = {}; }
  setTime(hour, day) { Object.assign(this, { hour: wrap(hour), day }); if (this.empty) return; /* only for tests: everybody is at once where they would be by then */ this.town.jump(this.hour, day, p => this.view(p.n ?? p.home?.way[0] ?? this.W.start)); this.quiet(); }
  *living() { for (const p of this.folk) if (p.n) yield p.n; for (const c of this.cats) yield c.n; yield* this.flock.birds; yield* this.game.folk; for (const w of this.pack.all) if (w.n) yield w.n; if (this.delivery.n) yield this.delivery.n; if (this.ghosts.n) yield this.ghosts.n; }
  // ---- what players do to them ----
  who(id) { const i = +String(id).slice(1); return { r: () => this.folk[i]?.n, c: () => this.cats[i]?.by ? null : this.cats[i]?.n, b: () => this.flock.birds[i], p: () => this.game.phase === 'off' || this.game.folk[i]?.gone ? null : this.game.folk[i], d: () => this.delivery.n, w: () => this.pack.all[i]?.n, g: () => this.ghosts.n }[String(id)[0]]?.() ?? null; }
  shoot(id, target, seconds) { // the shot arrives after so many seconds
    const you = this.players.get(id); if (!you) return; this.flock.scare(you.x, you.z, 30); if (!/^[rcbpdwg]\d{1,2}$/.test(target ?? '')) return; const n = this.who(target); if (n ? gap(you, n) > (target[0] === 'g' ? FAR : REACH) : target[0] !== 'r') return; this.shots.push({ target, left: seconds, n, by: id });
  }
  hit({ target, n, by }) { if (this.story?.hit({ target, n, by })) return; const p = target[0] === 'r' && this.folk[+target.slice(1)]; if (p && !p.n && p.phase === 'home') { p.nap = STUN; return; } if (n && this.who(target) === n) { n.stun = STUN; n.act = target[0] === 'c' ? 'stand' : null; } }
  hi(id, reach, horn) { const you = this.players.get(id); if (!you || you.indoors) return; if (horn) this.flock.scare(you.x, you.z, 38); you.social.answer(this.folk.filter(p => p.n && !(p.n.stun > 0)), you, Math.min(26, reach), this.manners(you)); }
  pick(id, i) { const you = this.players.get(id), c = this.cats[i]; if (!c || !you?.afoot || you.indoors || c.by || c.n.stun > 0 || gap(you, c.n) > 3.5 || this.cats.some(c => c.by === id)) return false; c.by = id; c.n.act = 'held'; return true; }
  drop(c, you) { c.by = 0; const q = you ?? c.last ?? c.n; Object.assign(c.n, { ...putAt({ x: q.x, z: q.z, h: q.h }, this.ground), h: q.h, act: 'stand', goal: null, rest: 3, met: 0, v: 0, stuck: 0, y: 0 }); }
  putDown(id) { for (const c of this.cats) if (c.by === id) this.drop(c, this.players.get(id)); }
  manners(you) { return { indoors: you.indoors, time: partOf(this.hour), who: you.small ? 'kid' : 'adult', clear: n => !this.solids.houses.some(h => Math.hypot(h.x - you.x, h.z - you.z) < 45 && blocks(h, n, you)) }; }
  // ---- one step ----
  step(dt) {
    this.time += dt; if (this.clock) Object.assign(this, this.clock()); else if ((this.hour += dt * PACE) >= 24) { this.hour -= 24; this.day++; } if (!this.players.size) { this.empty = true; return; }
    const { ground, hour, day, folk, streets } = this, tell = (kind, n, much = 1, i = 0) => this.news.push([kind, n.x, n.z, much, i]), players = [...this.players.values()];
    for (const q of this.shots) if ((q.left -= dt) <= 0) this.hit(q); this.shots = this.shots.filter(q => q.left > 0);
    for (const n of this.living()) if (n.stun > 0 && (n.stun -= dt) <= 0) { n.stun = 0; if (folk.some(p => p.n === n) || this.game.folk.includes(n) || n === this.delivery.n) n.act = { t: 0, len: 2.8, say: WAKE[Math.floor(Math.random() * 4)] }; } for (const p of folk) if (p.nap > 0) p.nap = Math.max(0, p.nap - dt);
    for (const l of this.doors.values()) for (const [k, by] of [['gate', 0.8], ['door', 1.7]]) l.t[k] = Math.max(0, Math.min(1, l.t[k] + (l.open[k] ? by : -by) * dt));
    // the neighbours. Each greets the player who is nearest
    const groups = new Map(players.map(p => [p, []])); for (const p of folk) if (p.n && !(p.n.stun > 0)) groups.get(this.nearest(p.n)).push(p); for (const [you, near] of groups) you.social.update(near, you, you.facing, dt, this.manners(you));
    const { story } = this; for (const p of folk) { // a story game (src/storygame.js) moves those who have a part in it
      if (story?.walk(p, dt)) continue; if (p.n?.stun > 0) { p.n.v = 0; continue; } const from = p.n ?? p.home?.way[0] ?? this.W.start, [you, facing] = p.company ? this.view(from, this.host()) : this.view(from), { indoors } = you;
      const roam = q => { const n = q.n; if (n.act?.stop && n.act.t > 0 && !indoors && !sidestep(n, you)) attend(n, you, dt, ground); else if (q.company) stroll(n, you, facing, ground, dt, indoors); else if (q.pace) onStreet(n, q.pace, streets, you, facing, ground, dt, indoors, Math.random, FIT[q.name]); else keepPost(n, you, dt, ground, indoors); };
      if (this.town.step(p, hour, day, you, facing, dt, indoors, roam) && p.n && !p.path) { for (const o of folk) if (o !== p && o.n) giveWay(p.n, o.n); for (const o of players) if (o !== you && !o.indoors) giveWay(p.n, o); }
    }
    for (const c of this.cats) { const { n } = c; if (c.by) { const you = this.players.get(c.by); c.last = { x: you.x, z: you.z, h: you.h }; Object.assign(n, c.last, { v: 0, act: 'held' }); continue; } const [you, facing] = this.view(n); if (wander(n, you, facing, ground, dt, you.indoors, you.afoot)) tell('meow', n, 1, +c.id[1]); }
    for (const b of this.flock.step(dt, hour, b => this.nearest(b))) tell('caw', b, 1, b.i);
    { // the basketball court
      const g = this.game, who = story?.set.pauseCourtGame ? [] : present(hour, day), [you, facing] = this.view(g.court); if (!this.on) { this.on = true; if (who.length) g.start(who); else g.phase = 'off'; } g.gather(dt, who, you, facing, p => ground.settle(p)); if (g.phase === 'play' && gap(you, g.court) < SIGHT + 20) for (const e of g.step(dt, this.nearest(g.ball))) tell(e.kind, e, e.much);
      for (const e of this.balls.step(dt, this.players)) tell(e.kind, e, e.much, e.i); }
    { const d = this.delivery, n = d.n, [you, facing] = this.view(n ?? d.from); if (n?.stun > 0) n.v = 0; else if (d.step(dt, hour, you, 140, facing) === 'horn') tell('horn', d.n); }
    if (!story?.set.keepWerewolvesAway) { const people = [...players, ...folk.filter(p => p.n).map(p => p.n)]; for (const w of this.pack.step(dt, hour, n => n ? this.view(n) : (you => [you, you.facing])(this.any()), 0, ground, { sight: 140, people, inRoad: (x, z) => (this.roads.nearest(x, z, 12)?.edge ?? 9) < -1.5 })) tell('howl', w.n, 1, w.i); }
    if (!story || !story.finale && !story.set.keepGhostAway) this.ghosts.step(dt, hour, this.ghosts.n ? this.nearest(this.ghosts.n) : this.any());
    for (const you of players) if (you.kind === 'car' && CARS[you.car] && Math.abs(you.v) > 0.3) for (const n of [...folk.map(p => p.n), ...this.cats.map(c => !c.by && c.n), ...this.game.folk, this.delivery.n, ...this.pack.all.map(w => w.n)]) if (n && gap(n, you) < 14 && makeWay(n, you, CARS[you.car], dt)) ground.settle(n);
  }
  // ---- what is told ----
  act(n) { const a = n.act; if (!a || typeof a !== 'object' || a.t < 0) return 0; a.no ??= ++this.acts; return [a.no, Math.round(a.len * 10) / 10, (a.wave ? 1 : 0) + (a.high ? 2 : 0) + (a.smile ? 4 : 0) + (a.stop ? 8 : 0), a.say ?? '']; }
  *all() { // [id, n, text]: everybody there is now. n: where, or null for what everybody is told
    const say = (id, o, short) => [id, short ? null : o, JSON.stringify(pack(id, o, short))];
    for (const p of this.folk) { const n = p.n; yield [p.id, n, n && JSON.stringify(pack(p.id, { ...n, phase: p.phase, act: this.act(n) })), JSON.stringify(pack(p.id, { phase: p.phase, stun: n ? n.stun : p.nap }, 2))]; }
    for (const c of this.cats) yield say(c.id, { ...c.n, by: c.by }); for (const b of this.flock.birds) yield say('b' + b.i, b);
    const g = this.game; if (g.phase !== 'off') { for (const p of g.folk) if (!p.gone) yield say('p' + p.i, { ...p, up: p.y - g.at(p.x, p.z), act: this.act(p) }); }
    for (const o of this.balls.told()) yield say(o.id, o);
    const d = this.delivery.n; if (d) yield say('d0', { ...d, act: this.act(d) }); for (const w of this.pack.all) if (w.n) yield say('w' + w.i, w.n);
    for (const p of this.story?.extras() ?? []) yield say(p.id, { ...p.n, act: this.act(p.n) });
    const q = this.ghosts.n; if (q) yield say('g0', { ...q, on: q.on.kind, fade: this.ghosts.fade, going: this.ghosts.going ? 1 : 0 }); for (const l of this.doors.values()) if (l.open.gate || l.open.door) yield say('h' + l.h.n, { x: l.h.x, z: l.h.z, gate: l.open.gate ? 1 : 0, door: l.open.door ? 1 : 0 });
  }
  // Everything as it is now, made into text once for all players; then told(list, p, was) is what is new for one player. was: Map of id to text, kept between two calls
  snapshot() { const list = [...this.all()], news = this.news; this.news = []; return { list, news, at: Math.round(this.time * 1000) }; }
  static told({ list, news, at }, you, was, stories = true) { // stories: whether this player's game knows the people who are only in a story
    const e = [], here = new Set(), fresh = !was.size; for (const [id, n, text, short] of list) { if (!stories && id[0] === 'z') continue; const near = n && Math.hypot(n.x - you.x, n.z - you.z) < SIGHT; if (!near && !short) continue; const t = near ? text : short; here.add(id); if (was.get(id) !== t) { was.set(id, t); e.push(`"${id}":${t}`); } }
    const x = []; for (const id of was.keys()) if (!here.has(id)) { was.delete(id); x.push(id); } const loud = news.filter(q => Math.hypot(q[1] - you.x, q[2] - you.z) < SIGHT * (q[0] === 'howl' ? 2 : 1)).map(([k, a, b, much, i]) => [k, Math.round(a), Math.round(b), Math.round(much * 100) / 100, i]);
    return `{"t":"w","at":${at}${fresh ? ',"all":true' : ''},"e":{${e.join()}}${x.length ? `,"x":${JSON.stringify(x)}` : ''}${loud.length ? `,"n":${JSON.stringify(loud)}` : ''}}`;
  }
}
