// Who lives where, when they go out, and how they leave and come home. No rendering here, so it can be tested in Node.
import { hash, isDark, litAt, wrap } from './day.js';
import { angleDiff, forward, headingOf } from './geo.js';
import { BED2, BED3, HALL, KITCHEN, LIVING, LOW, MASTER, PORCH, ROOMS, UP, bedsOf, lawnOf, planOf } from './plans.js';
import { sidestep } from './company.js';
import { joinStreet, onStreet } from './passersby.js';

// Every home, and the people who share it. The first names are made up.
export const HOUSEHOLDS = [
  { melayu: 'Azman', tudung: 'Salmah' }, { uncle: 'Uncle Lim', aunty: 'Aunty Mei' }, { kurta: 'Ravi', saree: 'Kavitha' }, { turban: 'Harjit', salwar: 'Simran' }, { office: 'Suresh', blouse: 'Priya' }, { casual: 'Jia Hui', jeans: 'Wei Ling', tracksuit: 'Pei Shan' }, { jacket: 'Daniel', skirt: 'Michelle' },
  { kopiah: 'Haji Osman' }, { batik: 'Hisham' }, { knit: 'Nadia' }, { cardigan: 'Jason' }, { rider: 'Faiz' }, { gardener: 'Pak Din' }, { sweeper: 'Kak Rohana' }, { guard: 'Encik Bakar' }, { pyjamas: 'Li Na' }, { longcardigan: 'Aina' }, { hoodie: 'Syafiqah' }, { sweater: 'Grace' }, { tshirt: 'Anita' }, { neighbour: 'Kak Ros' }, { coat: 'Hui Min' }, { teen: 'Alya' }, { maxi: 'Rachel' }, { sundress: 'Sofea' },
];
export const NAMES = Object.assign({}, ...HOUSEHOLDS);
// When each kind of person is sure to be out, and when they are away at work. By day the others come and go: along the road, about the house, and indoors now and then. At night they are at home.
const WORK = [[7, 8.4, 'out'], [8.4, 12.6, 'work'], [17.6, 18.9, 'out']], EARLY = [[6.6, 8.6, 'out'], [17.3, 19.2, 'out']], HOMELY = [[8.8, 10.6, 'out'], [17.2, 19, 'out']], LATE = [[10.2, 11.8, 'out'], [16.6, 18.6, 'out'], [20, 21.7, 'out']];
const PLANS = { early: EARLY, work: WORK, homely: HOMELY, late: LATE, mosque: [[5.7, 6.7, 'out'], [12.7, 14, 'out'], [16.9, 18, 'out'], [18.9, 21, 'out']], rider: [[11, 14.6, 'out'], [17.6, 22.9, 'out']], gardener: [[7.4, 11.6, 'out'], [15.4, 18.2, 'out']], sweeper: [[7, 11.2, 'out'], [14.6, 17.2, 'out']], guard: [[0, 24, 'out']], company: [[7, 22.4, 'out']] };
const PLAN_OF = { uncle: 'early', aunty: 'early', tracksuit: 'early', melayu: 'work', office: 'work', blouse: 'work', jacket: 'work', batik: 'work', cardigan: 'work', hoodie: 'late', sweater: 'late', tshirt: 'late', coat: 'late', teen: 'late', sundress: 'late', casual: 'late', jeans: 'homely', kopiah: 'mosque', rider: 'rider', gardener: 'gardener', sweeper: 'sweeper', guard: 'guard', neighbour: 'company' };
const ALWAYS = ['guard', 'company', 'sweeper', 'rider'], DAY = [8, 18.6], TURN = 1.5; // TURN: hours until somebody may think of something else to do
function byDay(name, hour, day) { // the hours without a plan
  if (hour < DAY[0] || hour >= DAY[1]) return 'home'; const k = hash(`${name}${day}turn${Math.floor((hour + hash(name + 'turn') * TURN) / TURN)}`); return k < 0.45 ? 'out' : k < 0.87 ? 'house' : 'home';
}
export function wants(name, hour, day = 0) { // 'out' on the street, 'house' (in front of their own home), 'work' or 'home' (indoors): nobody keeps exactly the same hours, or goes out every single time
  hour = wrap(hour); const kind = PLAN_OF[name] ?? 'homely', late = kind === 'guard' ? 0 : (hash(name + day) - 0.5) * 0.8, i = PLANS[kind].findIndex(([a, b]) => hour >= a + late && hour < b + late); const free = ['guard', 'company', 'sweeper'].includes(kind) ? 'home' : byDay(name, hour, day); if (i < 0) return free;
  return PLANS[kind][i][2] === 'out' && !ALWAYS.includes(kind) && kind !== 'work' && hash(name + day + 'x' + i) < 0.15 ? free : PLANS[kind][i][2];
}
export function asleep(name, hour) { hour = wrap(hour); const k = hash(name + 'bed') - 0.5, up = name === 'kopiah' ? 5.2 : name === 'rider' ? 8 : 6.2 + k * 0.6, bed = name === 'rider' ? 24 : 22.9 + k * 1.2; return hour < up || hour >= bed; }

// ---- homes ----
const plan = h => ({ f: h.v & 1 ? -1 : 1, k: h.w / 7, p: planOf(h.v) });
export function inHome(h, x, z) { const { f, k } = plan(h), [fx, fz] = forward(h.h), a = x * f * k; return { x: h.x - fz * a - fx * z, z: h.z + fx * a - fz * z }; } // from the plan of the home to the world
const doorway = h => { const { p: { door, inner } } = plan(h); const g = lawnOf(h.v) < 0 ? 1.5 : 0.7; return [[g, -10.2], [g, -9.2], [g, -7], [g, -3.4], [door, -3.05], [door, -1.7], inner].map(([x, z]) => inHome(h, x, z)); }; // from the street to the living room
const GATE = 1, DOOR = 4; // the points just outside the gate and the door
// Where somebody can stand about in front of their home: [x, z, the point of the way it is reached from], from the plan of the home. Only the clear ones are used.
const CORNERS = [[-1.3, -10.1, 0], [2.7, -10.1, 0], [-0.9, -7, 2], [2.4, -7, 2], [2.4, -4.4, 3], [-1, -4.4, 3]];
export function spots(home, ground) {
  if (home.spots) return home.spots; const clear = (x, z) => { const t = { x, z, h: 0, v: 0 }; ground.settle(t); return Math.hypot(t.x - x, t.z - z) < 0.03 && !ground.water(x, z); }, all = [0, 2, 3].map(i => ({ ...home.way[i], i }));
  for (const [x, z, i] of CORNERS) { const q = inHome(home.h, x, z), a = home.way[i]; let ok = true; for (let k = 1; k <= 5; k++) ok &&= clear(a.x + (q.x - a.x) * k / 5, a.z + (q.z - a.z) * k / 5); if (ok && !(i === 0 && ground.road(q.x, q.z))) all.push({ ...q, i, off: true }); } return home.spots = all;
}
// Gives each household a home of its own near the entrance, with a clear way from the gate to the street.
export function giveHomes(homes, streets, near, ground, reach = 330) {
  const free = homes.filter(h => Math.hypot(h.x - near.x, h.z - near.z) < reach).map(h => ({ h, q: hash(`${h.n}home`) })).sort((a, b) => a.q - b.q).map(q => q.h), taken = [], out = new Map();
  const fits = h => {
    const way = doorway(h), [g] = way; let node = null, d = 8; for (const q of streets.nodes) { const e = Math.hypot(q.x - g.x, q.z - g.z); if (e < d) { d = e; node = q; } } if (!node) return null;
    for (let i = 0; i <= 12; i++) { const x = node.x + (way[1].x - node.x) * i / 12, z = node.z + (way[1].z - node.z) * i / 12, t = { x, z, h: 0, v: 0 }; ground.settle(t); if (Math.hypot(t.x - x, t.z - z) > 0.05 || ground.water(x, z)) return null; } return { h, way, node };
  };
  for (const family of HOUSEHOLDS) for (const apart of [32, 18, 0]) { const i = free.findIndex(h => taken.every(o => Math.hypot(o.x - h.x, o.z - h.z) > apart) && fits(h)); if (i < 0) continue; const [h] = free.splice(i, 1), home = { ...fits(h), names: Object.keys(family), routes: null }; h.home = home; taken.push(h); for (const n of home.names) out.set(n, home); break; }
  return out;
}
export function routes(home) { // from every point of the streets, the next one on the way home
  if (home.routes) return home.routes; const next = new Map([[home.node, home.node]]), line = [home.node]; for (const q of line) for (const o of q.to) if (!next.has(o)) { next.set(o, q); line.push(o); } return home.routes = next;
}
// Where somebody is while at home: up to three people each have their place, in the living room and kitchen or in bed.
export function atHome(home, name, hour) {
  const { h } = home, i = home.names.indexOf(name), { k, p } = plan(h), bed = asleep(name, hour);
  if (bed) { const q = bedsOf(p, k)[i], at = inHome(h, q.x, q.z), way = ([x, z]) => { const o = inHome(h, q.x + x / k, q.z + z); return { x: o.x - at.x, z: o.z - at.z }; }; return { bed, ...at, top: h.y + UP + 0.54, y: h.y + UP + 0.7, half: q.half, head: way(q.head), across: way(q.across), room: q.room }; }
  const eve = wrap(hour) > 18 || wrap(hour) < 9, [x, z, tx, tz] = (eve ? p.evening : p.daytime)[i], a = inHome(h, x, z), t = inHome(h, tx, tz); return { bed, ...a, y: h.y + LOW, h: headingOf(t.x - a.x, t.z - a.z), room: LIVING };
}

// ---- coming and going ----
const unseen = (n, you, facing) => { const x = n.x - you.x, z = n.z - you.z, d = Math.hypot(x, z) || 0.01, [fx, fz] = forward(facing); return d > 120 || d > 9 && (x * fx + z * fz) / d < 0.15; };
function towards(n, p, pace, dt) { // straight there, stopping for nothing; returns how far it still is
  const x = p.x - n.x, z = p.z - n.z, d = Math.hypot(x, z), turn = angleDiff(headingOf(x, z), n.h); n.h += Math.sign(turn) * Math.min(Math.abs(turn), 4.5 * dt); n.look = 0; const v = Math.abs(turn) > 0.9 ? 0.25 : pace; n.v += (v - n.v) * Math.min(1, dt * 6); const go = Math.min(d, n.v * dt); if (d > 1e-4) { n.x += x / d * go; n.z += z / d * go; } return d - go;
}
const nearestNode = (streets, n) => streets.nodes.reduce((a, q) => { const d = Math.hypot(q.x - n.x, q.z - n.z); return d < a.d ? { d, q } : a; }, { d: 1e9 }).q;
export class Neighbourhood {
  // people: [{ name, pace, n, phase, home, post }]; world: { streets, ground, homes }, where homes can open and shut the gates and doors
  constructor(people, world) { Object.assign(this, { people, ...world }); for (const p of people) { p.phase = 'home'; p.n = null; } }
  want(p, hour, day) { const w = wants(p.name, hour, day); return w === 'house' && !p.home ? 'out' : w; }
  place(p, you, facing, lo, hi, start) { // out on the street, or at a post
    if (p.post) p.n = { ...p.post, v: 0, y: 0, look: 0, post: p.post }; else { const n = joinStreet({ side: p.side ??= hash(p.name) < 0.5 ? -1 : 1 }, this.streets, you, facing, lo, hi, start); if (n.x === undefined) return false; p.n = n; } p.phase = 'out'; p.path = null; return true;
  }
  hide(p, want) { p.n = null; p.path = null; p.spot = null; p.stop = undefined; p.phase = want === 'work' ? 'work' : 'home'; }
  // The clock was changed by hand, or the game has just begun: everybody is where they would be by now.
  jump(hour, day, from, facing0, all = false) { // from: you, or with many players view(p), which gives [you, facing] for that person
    for (const p of this.people) {
      const [you, facing] = typeof from === 'function' ? from(p) : [from, facing0];
      const want = this.want(p, hour, day), d = p.n ? Math.hypot(p.n.x - you.x, p.n.z - you.z) : 0; if (p.company && want === 'out') continue; // she turns up by herself
      if (want === 'house') { if (all || !p.n || p.phase !== 'yard' && (d > 7 || unseen(p.n, you, facing))) { if (p.path) this.shut(p); p.n = null; p.spot = null; if (!this.settle(p)) this.hide(p, 'home'); } }
      else if (want === 'out') { if (all || !p.n) this.place(p, you, facing, all ? 12 : 30, all ? 130 : 120, true); else if (p.phase === 'back') { p.n.way = null; p.phase = 'out'; } } else if (all || !p.n || d > 7 || unseen(p.n, you, facing) || p.path) { if (p.path) this.shut(p); this.hide(p, want); }
    }
  }
  // ---- about the house ----
  kin(p) { return this.people.filter(o => o !== p && o.home === p.home && o.n); }
  clear(p, spot, from = spot) { // nobody of the family stands there, or in between
    return this.kin(p).every(o => { const ax = spot.x - from.x, az = spot.z - from.z, k = Math.max(0, Math.min(1, ((o.n.x - from.x) * ax + (o.n.z - from.z) * az) / (ax * ax + az * az || 1))); return Math.hypot(o.n.x - from.x - ax * k, o.n.z - from.z - az * k) > 0.75 && !(o.spot && Math.hypot(o.spot.x - spot.x, o.spot.z - spot.z) < 0.75); });
  }
  stand(p, spot) { p.phase = 'yard'; p.spot = spot; p.path = []; p.stop = undefined; p.rest = !spot.off && spots(p.home, this.ground).some(q => q.off && q.i === spot.i && this.clear(p, q)) ? 1 + Math.random() * 3 : 5 + Math.random() * 14; p.gaze = null; } // never long in the middle of the way
  settle(p, see = () => false) { // straight to a place in front of the house, where nobody sees it happen
    const all = spots(p.home, this.ground).filter(q => this.clear(p, q) && !see(q)); if (!all.length) return false; const q = all[Math.floor(Math.random() * all.length)]; p.n = { x: q.x, z: q.z, h: p.home.h.h + (Math.random() - 0.5) * 2, v: 0, y: 0, look: 0, side: p.side ??= hash(p.name) < 0.5 ? -1 : 1 }; this.stand(p, q); return true;
  }
  walk(p, phase, i, stop) { p.phase = phase; p.stop = stop; p.spot = stop === undefined ? null : { ...p.home.way[stop], i: stop }; p.held = 0; p.path = phase === 'enter' ? p.home.way.slice(i + 1) : p.home.way.slice(0, i).reverse(); }
  potter(p, want, you, dt, indoors) { // stands about, walks a few steps, goes in or out of the gate; then off down the road, or indoors
    const { n, home, spot } = p, { way } = home, dx = you.x - n.x, dz = you.z - n.z, d = Math.hypot(dx, dz) || 0.01; n.look = 0;
    if (Math.hypot(spot.x - n.x, spot.z - n.z) > 0.15) { if (!indoors && (sidestep(n, you) || Math.hypot(spot.x - you.x, spot.z - you.z) < 0.8) && (p.held = (p.held ?? 0) + dt) < 8) { n.v += (0 - n.v) * Math.min(1, dt * 8); return; } towards(n, spot, Math.min(1.1, p.pace || 1), dt); return; }
    n.v += (0 - n.v) * Math.min(1, dt * 8); if (n.v < 0.02) n.v = 0; p.held = 0;
    const near = !indoors && d < 9, talk = near && n.act?.stop && n.act.t > 0, friend = this.kin(p).find(o => o.phase === 'yard' && Math.hypot(o.n.x - n.x, o.n.z - n.z) < 4); p.gaze ??= friend && Math.random() < 0.6 ? headingOf(friend.n.x - n.x, friend.n.z - n.z) : home.h.h + (Math.random() - 0.5) * (Math.random() < 0.7 ? 2.2 : 6);
    const to = headingOf(dx, dz), turn = angleDiff(talk || near && d < 3.5 ? to : p.gaze, n.h); n.h += Math.sign(turn) * Math.min(Math.abs(turn), Math.min(2.4, Math.abs(turn) * 3) * dt); if (near) { const a = angleDiff(to, n.h); if (Math.abs(a) < 1.6) n.look = Math.max(-0.6, Math.min(0.6, a)); }
    if (talk || (p.rest -= dt) > 0 && want === 'house') return; const off = want !== 'house';
    if (spot.off) { const back = { ...way[spot.i], i: spot.i }; if (off || Math.random() < 0.5) { if (!this.clear(p, back, n)) { p.rest = 1 + Math.random() * 2; return; } p.spot = back; p.rest = off ? 0 : 1 + Math.random() * 3; p.gaze = null; return; } }
    else if (off) { if (want === 'home') this.walk(p, 'enter', spot.i); else if (spot.i) this.walk(p, 'leave', spot.i); else this.off(p); return; }
    const all = spots(home, this.ground).filter(q => q !== spot && !(q.i === spot.i && !q.off && !spot.off) && (spot.off ? false : q.i === spot.i ? this.clear(p, q, n) : !q.off && ((q.i > 0) === (spot.i > 0) || home.h.live || d < 30) && this.clear(p, q, n))), q = all[Math.floor(Math.random() * all.length)];
    if (!q) { p.rest = 4 + Math.random() * 10; p.gaze = null; } else if (q.i === spot.i) { p.spot = q; p.rest = 5 + Math.random() * 16; p.gaze = null; } else if (q.i > spot.i) this.walk(p, 'enter', spot.i, q.i); else this.walk(p, 'leave', spot.i, q.i);
  }
  off(p) { const { n, home } = p; p.path = null; p.spot = null; p.stop = undefined; n.at = home.node.to[0]; n.from = home.node; n.inn = 0; n.stuck = 0; n.way = null; p.phase = 'out'; } // onto the street
  shut(p) { const l = p.home?.h.live; if (l) l.open.gate = l.open.door = false; }
  // One step for one person. roam(p) moves somebody who is out; returns true while there is somebody to see on the street.
  step(p, hour, day, you, facing, dt, indoors, roam) {
    const want = this.want(p, hour, day), { home } = p, see = q => !indoors && !unseen(q, you, facing);
    if (p.phase === 'home' || p.phase === 'work') {
      if (want !== 'out' && want !== 'house') { if (p.phase !== want && !indoors) p.phase = want; return false; } if ((p.wait = (p.wait ?? hash(p.name) * 6) - dt) > 0) return false; p.wait = 3; if (p.company) { if (indoors) return false; p.n = this.meet(); p.phase = 'out'; return true; }
      if (p.post) return unseen(p.post, you, facing) && this.place(p);
      if (want === 'house' && (p.phase === 'work' || indoors || Math.hypot(home.h.x - you.x, home.h.z - you.z) > 50)) return this.settle(p, see);
      if (p.phase === 'home' && !indoors && home && Math.hypot(home.h.x - you.x, home.h.z - you.z) < 75) { const path = [...home.way].reverse(); p.n = { ...path[0], h: home.h.h, v: 0, y: 0, look: 0, side: p.side ??= hash(p.name) < 0.5 ? -1 : 1 }; p.path = path.slice(1); p.phase = 'leave'; p.held = 0; if (want === 'house') { p.stop = 2; p.spot = { ...home.way[2], i: 2 }; } }
      else return this.place(p, you, facing, 45, 110, false);
      return true;
    }
    if (p.phase === 'out') { if (want === 'out') { roam(p); return true; } p.phase = 'back'; p.gone = 0; }
    if (p.phase === 'yard') { this.potter(p, want, you, dt, indoors); return true; }
    if (p.phase === 'back') {
      const { n } = p; if (want === 'out' && !p.post) { p.phase = 'out'; n.way = null; return true; }
      p.gone = unseen(n, you, facing) ? p.gone + dt : 0; const far = !home || Math.hypot(home.h.x - n.x, home.h.z - n.z) > 60 || want === 'work'; if (p.gone > (far ? 2.5 : 12) && !indoors) { if (want !== 'house') { this.hide(p, want); return false; } if (this.settle(p, see)) return true; }
      if (!home) { roam(p); return true; } if (!n.at || !routes(home).has(n.at)) { n.at = nearestNode(this.streets, n); n.from = n.at.to[0]; n.side ??= 1; n.inn = 0; n.stuck = 0; } n.way = routes(home);
      const d = Math.hypot(home.way[0].x - n.x, home.way[0].z - n.z); if (d < 9 && want !== 'work') { p.phase = 'enter'; p.path = home.way.slice(); p.held = 0; if (want === 'house') { p.stop = this.clear(p, home.way[0]) ? 0 : 2; p.spot = { ...home.way[p.stop], i: p.stop }; } } else onStreet(n, p.pace || 1.15, this.streets, you, facing, this.ground, dt, indoors, () => 0.99, 0); return true;
    }
    // through the gate, across the porch and in at the front door, or the other way round
    const { n, path } = p, into = p.phase === 'enter', ways = home.way.length, to = into ? ways - path.length : path.length - 1, live = into && p.stop === 0 ? { open: {} } : this.homes.wake(home.h), shut = leaf => this.homes.ajar(live, leaf) < 0.7; n.way = null; // `to`: the point of home.way they are walking to
    if (to === GATE || to === GATE + 1) live.open.gate = true; else if (into && to > GATE + 2) live.open.gate = false; if (to === DOOR || to === DOOR + 1) live.open.door = true; else if (!into && to < DOOR - 1) live.open.door = false;
    const wait = to === GATE + (into ? 1 : 0) && shut('gate') || to === DOOR + (into ? 1 : 0) && shut('door') || !indoors && sidestep(n, you) || Math.hypot(path[0].x - you.x, path[0].z - you.z) < 0.8; p.held = wait ? p.held + dt : 0;
    if (wait && p.held < 8) { n.v += (0 - n.v) * Math.min(1, dt * 8); return true; }
    if (towards(n, path[0], Math.min(1.3, p.pace || 1.1), dt) < 0.12) { path.shift(); if (to === p.stop) { this.shut(p); this.stand(p, p.spot); return true; } } if (path.length) return true;
    this.shut(p); p.path = null; if (into) { this.hide(p, 'home'); return false; }
    this.off(p); return true;
  }
}
// Which rooms have a light on, in the order of ROOMS. isIn(name): whether that person is at home.
export function lightsOf(h, hour, isIn) {
  const on = ROOMS.map(() => false); if (!isDark(hour)) return on; const up = h.home ? h.home.names.some(n => isIn(n) && !asleep(n, hour)) : hash(h.n + 'lit') < litAt(hour); on[PORCH] = true;
  if (up) { on[LIVING] = on[HALL] = on[KITCHEN] = true; for (const r of [MASTER, BED2, BED3]) on[r] = hash(`${h.n}lit${r}`) < 0.6; } return on;
}
