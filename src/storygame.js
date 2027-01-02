// One story game being played in The Grove: its clock, the neighbours in their roles, what the players have found, and the finale. Everything that is different from one
// story to the next is in the file of the story (data/stories, checked by src/storycheck.js). Run by the game server on top of src/village.js; no rendering, so it can be tested in Node.
import { newCompany, giveWay } from './company.js';
import { PACE, hash } from './day.js';
import { angleDiff, headingOf } from './geo.js';
import { LOW } from './ghosts.js';
import { tick } from './greet.js';
import { inHome } from './residents.js';
import { SETTINGS, after, houseIn, keyOf, lineOf, lookOf, minutes } from './storycheck.js';
import { Ways } from './storypaths.js';

export const LAPSE = 20, NEAR = 4.5, AWAY = 15 * 60; // seconds in which the clock runs to the evening of the story, and back; metres from which you can talk; seconds without any player after which the story ends by itself
const HOLD = 2 / 60, TURN = 3, HURRY = 7, GOSSIP = 7; // hours before the end at which the clock waits for the solution; radians a second; metres a second when nobody sees them; seconds between two remarks
const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), ease = k => k * k * (3 - 2 * k), secondsOf = l => 1.6 + lineOf(l).text.length / 14, digits = t => String(t ?? '').replace(/\D/g, '');
export const settingsOf = s => Object.fromEntries(Object.entries(SETTINGS).map(([k, usual]) => [k, s.settings?.[k] ?? (usual === true ? true : usual[0])]));

export class StoryGame {
  // village: the world; story: its file; numbers: Map of house number to its index; real(): { hour, day }, the clock of the real world; saved: what keep() gave, after a restart
  // tell(message, player id): to one player, or to all without an id; changed(): something worth keeping has happened; over(result): it has ended and everybody is released
  constructor(village, story, { id = 'story', numbers, real, saved = null, tell = () => {}, changed = () => {}, over = () => {}, rand = Math.random } = {}) {
    Object.assign(this, { village, story, id, numbers, real, tell, changed, over, rand, set: settingsOf(story), ways: new Ways(village.ground, village.W.outline), dirty: true, since: 0, empty: 0, quiet: 4, talks: new Map(), talkers: new Map(), near: new Map(), jobs: [], queue: [], ended: false });
    const sc = story.scenario; this.from = minutes(sc.worldStart) / 60; this.long = after(minutes(sc.worldStart), minutes(sc.worldEnd)) / 60; this.seconds = this.set.durationMinutes * 60;
    this.g = { phase: 'dusk', t: 0, run: 0, talked: {}, heard: [], clues: {}, solved: {}, wrong: 0, done: 0, all: null, by: null, result: null, ...(saved ? structuredClone(saved) : {}) }; this.finale = null;
    const now = this.absolute(real()); this.start = now + ((this.from - now) % 24 + 24) % 24; if (saved) { this.start = Math.floor(now / 24) * 24 + this.from; if (this.g.phase === 'dusk') this.g.phase = 'play'; } this.dusk = now;
    this.gather(); if (saved) { if (this.g.phase === 'finale') this.open(true); else if (this.g.phase === 'ending' || this.g.phase === 'dawn') this.stop(); this.places(); }
  }
  absolute({ hour, day }) { return day * 24 + hour; }
  // ---- the clock: to the evening of the story, slowly through it, and back to the real time ----
  hours() {
    const { g } = this; if (g.phase === 'dusk') return this.dusk + (this.start - this.dusk) * ease(Math.min(1, g.run / LAPSE)); const end = this.start + this.long;
    const playing = this.start + Math.min(this.long - HOLD, this.long * g.t / this.seconds); if (g.phase === 'play' || g.phase === 'finale') return playing; if (g.phase === 'ending') return this.held + (end - this.held) * ease(Math.min(1, g.run / LAPSE));
    const now = this.absolute(this.real()), to = now + Math.ceil(Math.max(0, this.held - now) / 24 - 1e-9) * 24; return this.held + (to - this.held) * ease(Math.min(1, g.run / LAPSE)); // dawn
  }
  clock() { const a = this.hours(); return { hour: a % 24, day: Math.floor(a / 24) }; }
  pace() { const { g } = this, was = g.run, t = g.t, a = this.hours(); g.run += 0.25; g.t += 0.25; const b = this.hours(); g.run = was; g.t = t; return (b - a) * 4; } // hours a second just now, so that the clocks of the players keep up
  get steady() { return ['play', 'finale'].includes(this.g.phase); }
  // ---- who plays whom ----
  gather() {
    const { village: v, story: s } = this, sc = s.scenario, byKey = new Map(v.folk.map(p => [p.name, p])); this.cast = new Map(); this.stand = new Map(); let z = 0;
    const add = (q, role) => { const key = q.look ? null : keyOf(q.plays ?? q.name), p = key ? byKey.get(key) : { id: 'z' + z++, name: null, n: null, pace: 1.3, look: lookOf(q.look), extra: true, phase: 'work' }; if (!p) return; p.part = { name: q.name, role, q, goal: null, path: null, wait: this.rand() * 3, held: 0, at: null }; this.cast.set(p.id, p); if (p.path && p.home) v.town.shut(p); p.path = null; p.spot = null; p.stop = undefined; p.nap = 0; if (p.n) { p.n.act = null; p.n.stun = 0; p.phase = 'out'; } return p; };
    this.officer = add(sc.officer, 'officer'); for (const e of sc.extras ?? []) add(e, 'extra'); for (const n of s.neighbors) add(n, 'neighbour'); if (sc.victim) this.victim = add(sc.victim, 'victim');
    this.people = [...this.cast.values()].filter(p => p.part.role === 'neighbour'); v.pack.clear(); v.ghosts.clear(); this.places();
  }
  place(name) { // { x, z, spread, h } for the name of a place in the story
    const no = houseIn(name); if (no !== null) { const h = this.house(no), q = h && inHome(h, 0.7, -10.4); return q && { ...q, spread: 1.6, h: h.h }; }
    const p = this.story.places[name], C = this.village.W.court; if (!p) return null; if (!p.court) return { x: p.x, z: p.z, spread: p.spread ?? 3 }; const [u, w] = p.court, c = Math.cos(C.h), s = Math.sin(C.h); return { x: C.x + c * u + s * w, z: C.z + s * u - c * w, spread: p.spread ?? 3 };
  }
  house(no) { const i = this.numbers.get(no); return this.village.houses.find(h => h.n === i) ?? null; }
  wanted(p) { // where this person belongs at this moment
    const { g } = this, { role, q } = p.part, sc = this.story.scenario, F = this.story.puzzle.finale; if (g.phase === 'ending') return role === 'victim' ? (g.result === 'solved' ? sc.officer.at : null) : role === 'officer' ? sc.officer.at : role === 'extra' ? q.at : q.route[0].place;
    if (role === 'victim') return null; if (role === 'officer') return g.phase === 'finale' ? `house ${F.location} gate` : q.at; if (role === 'extra') return q.at;
    const now = Math.max(0, (this.hours() - this.start) * 60), at = r => after(minutes(sc.worldStart), minutes(r.from)); return (q.route.filter(r => at(r) <= now + (hash(p.id + r.from) - 0.5) * 2).at(-1) ?? q.route[0]).place;
  }
  places() { for (const p of this.cast.values()) { const to = this.wanted(p); if (to !== p.part.at) { p.part.at = to; this.send(p, to); } } }
  send(p, name) { // gives them a clear spot of their own at that place, and has the way looked up
    const q = p.part; if (name === null) { q.goal = null; q.path = null; return; } const place = this.place(name); if (!place) return; const taken = [...this.cast.values()].filter(o => o !== p && o.part.goal).map(o => o.part.goal), { spread } = place, officer = p.part.role !== 'officer' && name === this.story.neighbors[0].route[0].place && this.officer?.part.goal; let best = null, least = 1e9;
    const look = name === this.story.scenario.officer.at && p.part.role === 'victim' ? 3 : spread; for (let i = 0; i < 90; i++) { const r = look * Math.sqrt(i / 45), a = i * 2.399963 + hash(name) * 6, x = place.x + Math.cos(a) * r, z = place.z + Math.sin(a) * r; if (!this.ways.clear(x, z)) continue; const d = Math.min(99, ...taken.map(t => Math.hypot(t.x - x, t.z - z))), e = r + (d < 1.25 ? (1.25 - d) * 40 : 0) + (officer && Math.hypot(officer.x - x, officer.z - z) < 2.6 ? 20 : 0); if (e < least) { least = e; best = { x, z }; } }
    best ??= { x: place.x, z: place.z }; const face = officer ?? (name === this.story.scenario.officer.at ? this.place(this.story.neighbors[0].route[0].place) : null); best.h = face ? headingOf(face.x - best.x, face.z - best.z) : place.h ?? headingOf(place.x - best.x, place.z - best.z) + (this.rand() - 0.5); q.goal = best; q.path = null; q.lost = false; q.wait = this.rand() * 4; if (!this.jobs.includes(p)) this.jobs.push(p);
  }
  seen(x, z) { return this.village.seen(x, z); }
  get hasty() { const { phase, t } = this.g; return phase !== 'play' || t < 150; } // everybody is called together
  route(p) { // one way is looked up in each step, so that the world never stumbles
    const q = p.part, { goal } = q; if (!goal) return; const { n, home } = p, far = n && gap(n, goal), jump = !n || this.hasty && far > 25 && !this.seen(n.x, n.z); let line = null, out = 0;
    if (n) { const path = this.ways.path(n, goal); if (path) line = [{ x: n.x, z: n.z }, ...path]; else if (home?.way) { const i = home.way.slice(0, 5).reduce((a, w, k) => gap(w, n) < gap(home.way[a], n) ? k : a, 0), more = this.ways.path(home.way[0], goal); if (more) { const yard = home.way.slice(0, i + 1).reverse(); line = [{ x: n.x, z: n.z }, ...yard, ...more]; out = more.length; } } } // from behind their own gate: out through it first
    else { const at = q.q.house && this.place(`house ${q.q.house} gate`), from = at && gap(at, goal) > 4 ? at : this.place('guardhouse') ?? this.village.W.start, path = this.ways.path(from, goal); if (path) line = [{ x: from.x, z: from.z }, ...path]; }
    if (!line) { q.lost = true; return; }
    if (jump) { let back = 0; for (let i = line.length - 1; i > 0; i--) { const a = line[i], b = line[i - 1], d = gap(a, b), m = Math.max(1, Math.ceil(d / 3)); for (let k = 1; k <= m; k++) { back += d / m; if (back < 14 && i > 1) continue; const x = a.x + (b.x - a.x) * k / m, z = a.z + (b.z - a.z) * k / m; if (!this.seen(x, z) && this.ways.clear(x, z)) { this.appear(p, x, z, headingOf(a.x - x, a.z - z)); q.path = line.slice(i); return; } } } if (!n) { q.tries = (q.tries ?? 0) + 1; const open = [goal, ...line.slice(1).reverse()].find(o => { const y = this.village.nearest(o); return !y || gap(y, o) > 28; }); if (q.tries > 40 && open) { q.tries = 0; this.appear(p, open.x, open.z, goal.h); q.path = open === goal ? [] : line.slice(line.indexOf(open) + 1); return; } this.jobs.push(p); return; } } // as near as they can come from without anybody seeing it happen
    q.path = line.slice(1); if (out) { q.gate = { l: this.village.town.homes.wake(home.h), out }; q.gate.l.open.gate = true; }
  }
  appear(p, x, z, h) { p.n = { x, z, h, v: 0, y: 0, look: 0, stun: 0, quiet: 6 + this.rand() * 20 }; p.phase = 'out'; }
  settle() { this.places(); for (const p of this.cast.values()) { const { goal } = p.part; if (goal) { this.appear(p, goal.x, goal.z, goal.h); p.part.path = null; } else { p.n = null; p.phase = 'work'; } } this.jobs = []; } // somebody has come into an empty world: everybody is where they belong
  // One step for one of the neighbours; false for somebody who has no part in the story
  walk(p, dt) {
    const q = p.part; if (!q) return false; if (!q.goal) { const { n } = p; if (n && !this.seen(n.x, n.z)) p.n = null; if (!p.n) p.phase = 'work'; else { n.v = 0; } return true; } const { n } = p; if (!n) return true; p.phase = 'out'; n.stun = 0; if (q.gate && (q.path?.length ?? 0) < q.gate.out) { q.gate.l.open.gate = false; q.gate = null; }
    const you = this.talkers.get(p.id); if (you) { const a = angleDiff(headingOf(you.x - n.x, you.z - n.z), n.h); n.h += Math.sign(a) * Math.min(Math.abs(a), TURN * dt); n.look = Math.max(-0.6, Math.min(0.6, a)); n.v += (0 - n.v) * Math.min(1, dt * 8); if (n.v < 0.02) n.v = 0; return true; }
    if (q.lost && !this.seen(n.x, n.z) && !this.seen(q.goal.x, q.goal.z)) { Object.assign(n, { x: q.goal.x, z: q.goal.z, h: q.goal.h, v: 0 }); q.lost = false; } const to = q.path?.[0];
    if (!to) { n.v += (0 - n.v) * Math.min(1, dt * 8); if (n.v < 0.02) n.v = 0; const near = this.village.nearest(n), d = near ? gap(near, n) : 99, a = angleDiff(d < 3.5 && !near.indoors ? headingOf(near.x - n.x, near.z - n.z) : q.goal.h, n.h); n.h += Math.sign(a) * Math.min(Math.abs(a), 1.8 * dt); n.look = d < 9 ? Math.max(-0.6, Math.min(0.6, angleDiff(headingOf(near.x - n.x, near.z - n.z), n.h))) : 0; return true; }
    if ((q.wait -= dt) > 0) return true; const dx = to.x - n.x, dz = to.z - n.z, d = Math.hypot(dx, dz), you2 = this.village.nearest(n), close = you2 && !you2.indoors ? gap(you2, n) : 99; if (close < 1 && (you2.x - n.x) * dx + (you2.z - n.z) * dz > 0 && (q.held += dt) < 3) { n.v *= Math.exp(-dt * 8); return true; } if (close > 1.5) q.held = 0;
    const hidden = close > 18 && !this.seen(n.x, n.z) && !this.seen(to.x, to.z), urgent = this.hasty || q.role === 'officer', pace = hidden ? HURRY : urgent ? 2.6 : Math.max(1.1, Math.min(1.7, p.pace || 1.2)), turn = angleDiff(headingOf(dx, dz), n.h);
    n.h += Math.sign(turn) * Math.min(Math.abs(turn), (hidden ? 20 : 5) * dt); n.look = 0; n.v += ((Math.abs(turn) > 0.9 && !hidden ? 0.3 : Math.min(pace, q.path.length > 1 ? 99 : 0.35 + d * 2)) - n.v) * Math.min(1, dt * 6); const go = Math.min(d, n.v * dt); if (d > 1e-4) { n.x += dx / d * go; n.z += dz / d * go; } if (d - go < 0.06) q.path.shift(); return true;
  }
  // ---- one step of the story ----
  step(dt) {
    const { g, village: v } = this, players = [...v.players.values()]; if (!players.length) { if ((this.empty += dt) > AWAY && !this.ended) this.finish(); return; } this.empty = 0; g.run += dt; if (this.steady) g.t += dt;
    this.talkers = new Map(); for (const [id, t] of this.talks) { const you = v.players.get(id), p = this.cast.get(t.who); if (!you || !p?.n || gap(you, p.n) > NEAR + 2 || (t.left -= dt) <= 0) { this.talks.delete(id); continue; } if (!this.talkers.has(t.who)) this.talkers.set(t.who, you); }
    const job = this.jobs.shift(); if (job) this.route(job); for (const p of this.cast.values()) if (p.extra) { this.walk(p, dt); if (p.n) tick(p.n, dt); } for (const p of this.cast.values()) if (p.n && p.part.path?.length) for (const o of this.cast.values()) if (o !== p && o.n && o.part.path?.length && gap(o.n, p.n) < 0.6 && o.id < p.id) giveWay(p.n, o.n);
    if (this.queue.length && (this.queue[0].left -= dt) <= 0) this.queue.shift().do(); this.chatter(dt, players); this.moves ??= 0; if ((this.moves += dt) > 1) { this.moves = 0; this.places(); this.timeline(); }
    if (g.phase === 'dusk' && g.run >= LAPSE) { g.phase = 'play'; g.run = 0; this.changed(); this.dirty = true; } else if (g.phase === 'play' && g.t > this.seconds + this.set.overtimeMinutes * 60) this.end('open'); else if (g.phase === 'finale') { if (g.t > (g.opened ?? 0) + Math.max(15, this.set.overtimeMinutes) * 60 && g.t > this.seconds + this.set.overtimeMinutes * 60 && this.finale.stage !== 'bell') this.end('open'); else this.haunt(dt, players); } else if (g.phase === 'ending' && !this.queue.length && g.run > this.set.lingerMinutes * 60 + 20) this.stop(); else if (g.phase === 'dawn' && g.run >= LAPSE) this.finish();
    if (this.dirty && (this.since += dt) > 0.4) { this.since = 0; this.dirty = false; this.tell(this.view()); } if ((this.told = (this.told ?? 0) + dt) > 2) { this.told = 0; this.tell(this.where()); }
  }
  timeline() {
    const { g } = this, list = this.story.scenario.timeline ?? [], sc = this.story.scenario; if (!this.steady) return; const now = (this.hours() - this.start) * 60 + 1e-6;
    while (g.done < list.length && after(minutes(sc.worldStart), minutes(list[g.done].at)) <= now) { const e = list[g.done++]; this.changed(); if (!e.if || g.solved[e.if]) if (e.say || e.do === 'lights') this.tell({ t: 'scene', do: e.do, text: e.say ?? '' }); }
  }
  chatter(dt, players) { // what is being said in the neighbourhood, which changes with what has been found
    const lines = this.rumour()?.gossip; if ((this.quiet -= dt) > 0 || !lines?.length || !this.steady) return; this.quiet = GOSSIP * (0.7 + this.rand() * 0.9); const near = this.people.filter(p => p.n && !p.n.act && !this.talkers.has(p.id) && players.some(y => !y.indoors && gap(y, p.n) < 14)); const p = near[Math.floor(this.rand() * near.length)]; if (p) p.n.act = { t: 0, len: 3.8, say: lines[Math.floor(this.rand() * lines.length)] };
  }
  found(t) { return t.evidence.filter(c => this.g.clues[c]); } track(id) { return this.story.puzzle.tracks.find(t => t.id === id); }
  rumours() { const solved = Object.keys(this.g.solved).length; return (this.story.rumorStages ?? []).filter(({ when: w = {} }) => (!w.solved || solved >= w.solved) && (!w.track || this.found(this.track(w.track)).length >= (w.clues ?? 1)) && (!w.interviews || this.count >= w.interviews)); } rumour() { return this.rumours().at(-1); }
  get count() { return Object.keys(this.g.talked).length; }
  // ---- what players do. you: { id, name } ----
  hear(you, m) {
    const at = this.village.players.get(you.id), p = typeof m.npc === 'string' && this.cast.get(m.npc); if (m.do === 'bye') { this.talks.delete(you.id); return; } if (!at || at.indoors || !p?.n || gap(at, p.n) > NEAR || this.g.phase === 'dawn') return; const { role, q, name } = p.part;
    if (m.do === 'talk') {
      this.talks.set(you.id, { who: p.id, left: 90 }); p.n.act = null; const say = (lines, more) => this.tell({ t: 'talk', npc: p.id, name, lines: lines.map(lineOf), ...more }, you.id);
      if (role === 'neighbour') return say(q.dialogue, { note: this.g.talked[name] ? `${this.g.talked[name]} has talked to ${name} already.` : '' }); if (role === 'extra') return say(q.lines ?? []); if (role === 'victim') return say([this.story.scenario.victim.recoveryLine ?? '…']); return this.report(you, say);
    }
    if (m.do === 'heard' && role === 'neighbour' && this.talks.get(you.id)?.who === p.id) return this.interview(you, p); if (role !== 'officer') return;
    if (m.do === 'answer') this.answer(you, p, m); else if (m.do === 'ready' && this.finale?.stage === 'approach') this.ready(at, you, m.solo === true);
  }
  interview(you, p) { // heard to the end: it counts, and the clue is on the board for everybody
    const { g } = this, { q, name } = p.part; if (!this.steady) return; let news = false; if (!g.talked[name]) { g.talked[name] = you.name; news = true; } if (q.clue && !g.clues[q.clue]) { g.clues[q.clue] = you.name; news = true; this.tell({ t: 'scene', do: 'clue', text: `${you.name} found a clue: ${this.story.puzzle.clues[q.clue].label}` }); } if (!news) return; this.changed(); this.dirty = true;
  }
  report(you, say) { // the officer: first what has happened, then what your evidence means
    const { g, story: s } = this, P = s.puzzle, lines = []; if (!g.heard.includes(you.name)) { g.heard.push(you.name); lines.push(...s.scenario.opening.officer); this.changed(); }
    if (g.phase === 'finale') { const F = P.finale, alone = this.around().length < 2; return say([...lines, F.approach, F.coordination].filter(Boolean), this.finale.stage === 'approach' && this.finale.there ? { ask: 'ready', alone } : {}); } if (g.phase !== 'play') return say(lines.length ? lines : ['Thank you. Everybody is safe tonight.']);
    let ask = null; for (const t of P.tracks) if (!g.solved[t.id] && this.found(t).length === t.evidence.length) { if (t.answer) ask ??= { ask: 'answer', track: t.id, question: t.question, long: t.answer.length }; else { lines.push(t.solveText, ...(t.officer ? [t.officer] : [])); this.solve(t, you); } }
    if (this.count === this.people.length && !g.all && P.allWitnesses) { g.all = you.name; lines.push(P.allWitnesses); this.changed(); this.dirty = true; } const opening = this.unlock(); if (!lines.length && !ask && !opening) lines.push(this.advice()); return say(lines, ask ?? {});
  }
  advice() {
    const { g, story: s } = this, open = s.puzzle.tracks.filter(t => !g.solved[t.id]), more = this.set.interviewsNeeded - this.count; if (!open.length) return `The evidence is complete. Talk to ${more} more ${more === 1 ? 'neighbour' : 'neighbours'}, so that nobody is left out before we go.`;
    return `We have ${open.map(t => `${this.found(t).length} of ${t.evidence.length} clues for "${t.name}"`).join(', ')}. The gold dots on your map are neighbours nobody has talked to yet.`;
  }
  solve(t, you) { this.g.solved[t.id] = you.name; this.changed(); this.dirty = true; this.tell({ t: 'scene', do: 'solved', text: `${you.name} solved a part: ${t.name}` }); }
  answer(you, p, { track, value }) {
    const t = this.track(track), { g } = this, say = (lines, more = {}) => this.tell({ t: 'talk', npc: p.id, name: p.part.name, lines: lines.map(lineOf), ...more }, you.id); if (!t?.answer || g.solved[t.id] || g.phase !== 'play' || this.found(t).length < t.evidence.length) return;
    if (digits(value) !== t.answer) { g.wrong++; this.changed(); return say([t.wrong], { ask: 'answer', track: t.id, question: t.question, long: t.answer.length }); } this.solve(t, you); const go = this.unlock(); say([t.solveText, ...(t.officer ? [t.officer] : []), ...(go ? [] : [this.advice()])]);
  }
  unlock() { if (this.g.phase !== 'play' || this.story.puzzle.tracks.some(t => !this.g.solved[t.id]) || this.count < this.set.interviewsNeeded) return false; this.open(); return true; }
  // ---- the finale ----
  open(again = false) {
    const { g } = this, F = this.story.puzzle.finale, h = this.house(F.location); this.village.ghosts.clear(); g.phase = 'finale'; if (!again) g.opened = g.t; this.finale = { stage: 'approach', t: 0, there: false, ready: new Map(), hits: [], solo: false, lone: 0, h }; this.spots = [[0.7, -6.2], [-2.6, -11.6], [2.9, -11.2], [0.3, -13.2], [3.6, -14.4], [-3.4, -14]].map(([x, z]) => inHome(h, x, z)); this.places(); this.dirty = true; this.changed(); if (!again) this.tell({ t: 'scene', do: 'finale', text: `The evidence points to house ${F.location}. ${this.officer.part.name} is on the way there.` });
  }
  around(reach = this.set.readyDistance) { const h = this.finale.h, front = inHome(h, 0.7, -10.4); return [...this.village.players.values()].filter(y => !y.indoors && gap(y, front) < reach); }
  ready(at, you, solo) { const f = this.finale; if (!f.there) return; f.ready.set(you.id, you.name); if (solo && this.around().length < 2) f.solo = true; this.dirty = true; this.tell({ t: 'scene', do: 'ready', text: `${you.name} is ready` }); }
  haunt(dt, players) {
    const f = this.finale, G = this.village.ghosts, F = this.story.puzzle.finale, front = inHome(f.h, 0.7, -10.4), here = this.around(), ghost = (l, much = 1) => this.tell({ t: 'scene', do: 'ghost', who: F.ghostName ?? 'Ghost', ...lineOf(l), much }); f.t += dt; const turn = stage => { f.stage = stage; f.t = 0; this.dirty = true; };
    if (f.stage === 'approach') { const o = this.officer.n, there = !!o && gap(o, front) < 6; if (there !== f.there) { f.there = there; this.dirty = true; } for (const id of f.ready.keys()) if (!here.some(y => y.id === id)) { f.ready.delete(id); f.solo = false; this.dirty = true; } const many = f.ready.size; if (many >= 2 || many && f.solo) turn('window'); return; }
    if (!G.n) { const q = inHome(f.h, -1.3, -3.05); G.n = { x: q.x, z: q.z, y: this.village.at(q.x, q.z) + 0.35, h: f.h.h, v: 0, look: 0, does: 'still', on: { kind: 'low' }, stun: 0 }; G.fade = 0; G.going = false; } const n = G.n, fade = to => { G.fade += Math.sign(to - G.fade) * Math.min(Math.abs(to - G.fade), dt / 2); };
    const near = [...players].sort((a, b) => gap(a, n) - gap(b, n))[0], face = () => { const a = angleDiff(headingOf(near.x - n.x, near.z - n.z), n.h); n.h += Math.sign(a) * Math.min(Math.abs(a), 1.4 * dt); };
    if (f.stage === 'window') { fade(f.t < 5 ? 0.5 : 0); if (f.t > 7) { const q = inHome(f.h, this.door ??= 0.75, -3.6); Object.assign(n, { x: q.x, z: q.z, y: this.village.at(q.x, q.z) + 0.3 }); turn('door'); ghost(F.ghostLines[0]); } return; }
    if (f.stage === 'door') { fade(1); face(); if (f.t > 5) { f.goal = 0; turn('hunt'); } return; }
    if (f.stage === 'hunt') {
      fade(1); f.lone = here.length < 2 ? f.lone + dt : 0; if (!f.solo && f.lone > 12) { f.solo = true; this.tell({ t: 'scene', do: 'say', text: `${this.officer.part.name} picks up the second blaster. Hit her, and the officer will follow.` }); } const now = this.g.run; f.hits = f.hits.filter(q => now - q.at <= this.set.coordinationSeconds);
      if (f.hits.length) { const first = f.hits[0], other = f.hits.find(q => q.id !== first.id); if (other) return this.contain(first.name, other.name); if (f.solo && now - first.at > 1.4) { const o = this.officer.n; if (o) this.tell({ t: 'scene', do: 'zap', from: [o.x, this.village.at(o.x, o.z) + 1.35, o.z], to: [n.x, n.y + 1.1, n.z] }); return this.contain(first.name, this.officer.part.name); } if (n.stun > 0) return; }
      if (f.struck) { f.struck = false; n.stun = 0; this.tell({ t: 'scene', do: 'say', text: `She shook it off. Two of you have to hit her within ${this.set.coordinationSeconds} seconds.` }); } const to = this.spots[f.goal % this.spots.length], d = gap(to, n), y = this.village.at(n.x, n.z) + LOW + 0.25 * Math.sin(f.t * 1.3); if (d < 0.2) { f.rest = (f.rest ?? 2.5) - dt; face(); n.v = 0; n.does = 'still'; if (f.rest <= 0) { f.rest = 2 + this.rand() * 2; f.goal = Math.floor(this.rand() * this.spots.length); } } else { n.does = 'drift'; n.v += (1.5 - n.v) * Math.min(1, dt * 2); const go = Math.min(d, n.v * dt); n.x += (to.x - n.x) / d * go; n.z += (to.z - n.z) / d * go; const a = angleDiff(headingOf(to.x - n.x, to.z - n.z), n.h); n.h += Math.sign(a) * Math.min(Math.abs(a), 2 * dt); } n.y += (y - n.y) * Math.min(1, dt * 2); return;
    }
    if (f.stage === 'bell') { if (f.t < 4) n.stun = Math.max(n.stun, 1); else { fade(0); } if (f.t > 7) { G.clear(); this.end('solved'); } }
  }
  hit(shot) { // a shot of the stun blaster has arrived; true: the story has dealt with it
    const { target, n, by } = shot; if (target[0] === 'r') { const p = this.cast.get(target); if (!this.set.neighboursImmune) return false; if (p?.n && p.n === n && !this.talkers?.has(p.id)) p.n.act = { t: 0, len: 3.2, say: 'Please, not at a person!' }; return true; } if (target[0] !== 'g') return false; const f = this.finale, G = this.village.ghosts; if (!f) return false; if (f.stage !== 'hunt' || !G.n || G.n !== n) return true;
    const now = this.g.run; if (!f.hits.some(q => q.id === by)) f.hits.push({ id: by, name: this.nameOf(by), at: now }); else if (f.hits.length === 1) f.hits[0].at = now; n.stun = this.set.coordinationSeconds; n.v = 0; f.struck = true; if (!f.cried) { f.cried = true; const l = this.story.puzzle.finale.ghostLines[1]; if (l) this.tell({ t: 'scene', do: 'ghost', who: this.story.puzzle.finale.ghostName ?? 'Ghost', ...lineOf(l) }); } return true;
  }
  nameOf(id) { return this.village.players.get(id)?.name ?? this.names?.(id) ?? 'A player'; }
  contain(a, b) { const f = this.finale; f.stage = 'bell'; f.t = 0; f.struck = false; this.village.ghosts.n.stun = 10; this.g.by = [a, b]; this.dirty = true; this.changed(); this.tell({ t: 'scene', do: 'bell', text: this.story.puzzle.finale.resolution, by: `${a} and ${b} contained the ghost` }); }
  // ---- the end ----
  end(result) {
    const { g, story: s } = this, F = s.puzzle.finale; this.held = this.hours(); g.phase = 'ending'; g.run = 0; g.result = result; this.finale = null; this.village.ghosts.clear(); this.talks.clear(); this.places(); this.dirty = true; this.changed(); this.queue = []; const later = (left, f) => this.queue.push({ left, do: f }), voice = l => { const { who, ...q } = lineOf(l); this.tell({ t: 'scene', do: 'voice', who: who ?? '', ...q }); };
    if (result === 'solved') { const R = s.scenario.victim?.recoveryLine; later(14, () => this.tell({ t: 'scene', do: 'say', text: 'The neighbours are gathering at the main park.' })); let wait = 10; for (const l of [...(R ? [{ ...lineOf(R), who: s.scenario.victim.name }] : []), ...(this.count === this.people.length && s.puzzle.allWitnesses && !g.all ? [{ ...lineOf(s.puzzle.allWitnesses), who: s.scenario.officer.name }] : []), ...F.ending]) { later(wait, () => voice(l)); wait = secondsOf(l); } later(wait, () => this.tell({ t: 'scene', do: 'credits' })); }
    else { let wait = 3; for (const l of s.puzzle.timeUp) { later(wait, () => voice(l)); wait = secondsOf(l); } later(wait, () => this.tell({ t: 'scene', do: 'credits' })); }
  }
  stop() { if (this.g.phase === 'dawn' || this.ended) return; this.held = this.hours(); this.g.result ??= 'stopped'; this.g.phase = 'dawn'; this.g.run = 0; this.queue = []; this.finale = null; this.village.ghosts.clear(); this.talks.clear(); this.dirty = true; } // the clock runs back to the real time
  finish() { // everybody is themselves again
    if (this.ended) return; this.ended = true; const v = this.village; v.story = null; for (const p of this.cast.values()) { const { n } = p; if (p.part.gate) p.part.gate.l.open.gate = false; delete p.part; if (p.extra) { p.n = null; continue; } p.path = null; p.spot = null; p.stop = undefined; if (n && !this.seen(n.x, n.z) || p.post) { p.n = null; p.phase = 'home'; continue; } if (!n) { p.phase = 'home'; continue; }
      n.act = null; if (p.company) p.n = Object.assign(newCompany(), { x: n.x, z: n.z, h: n.h }); else { const at = v.streets.nodes.reduce((a, q) => { const d = gap(q, n); return d < a.d ? { d, q } : a; }, { d: 1e9 }).q; Object.assign(n, { at, from: at.to[0], way: null, side: p.side ??= 1, inn: 0, stuck: 0 }); } p.phase = 'out'; }
    Object.assign(v, v.clock ? v.clock() : {}); if (v.players.size) { v.town.jump(v.hour, v.day, p => v.view(p.n ?? p.home?.way[0] ?? v.W.start)); } v.on = false; v.pack.clear(); v.ghosts.clear(); this.tell({ t: 'story', off: true }); this.over({ result: this.g.result ?? 'stopped', by: this.g.by, talked: this.count, of: this.people.length, clues: { ...this.g.clues } });
  }
  // ---- for the admin ----
  skip() { // on to the next thing that happens
    const { g, story: s } = this; if (g.phase === 'dusk') { g.run = LAPSE; return 'The story begins.'; } if (g.phase === 'ending') { this.stop(); return 'Back to the normal evening.'; } if (g.phase === 'finale') { const f = this.finale; if (f.stage === 'approach') { f.stage = 'window'; f.t = 0; f.solo = this.around().length < 2; this.dirty = true; return 'The ghost appears.'; } if (f.stage === 'hunt') { this.contain('The admin', this.officer.part.name); return 'The ghost is contained.'; } return 'One moment, the scene is playing.'; }
    if (g.phase !== 'play') return 'The story is ending.'; const next = s.scenario.timeline?.[g.done]; if (next) { const t = after(minutes(s.scenario.worldStart), minutes(next.at)) / 60 / this.long * this.seconds; if (t > g.t) { g.t = t; this.dirty = true; this.changed(); return `The clock is at ${next.at}.`; } } return 'There is no later scene. Give the evidence to open the finale.';
  }
  evidence() { const { g, story: s } = this; if (g.phase !== 'play') return 'This works while the players are looking for clues.'; for (const t of s.puzzle.tracks) { for (const c of t.evidence) g.clues[c] ??= 'The admin'; g.solved[t.id] ??= 'The admin'; } for (const p of this.people.slice(0, this.set.interviewsNeeded)) g.talked[p.part.name] ??= 'The admin'; this.changed(); this.open(); return 'All the evidence is in. The finale is open.'; }
  // ---- what is told and what is kept ----
  keep() { return structuredClone(this.g); }
  *extras() { for (const p of this.cast.values()) if (p.extra && p.n) yield p; }
  where() { const w = {}; for (const p of this.cast.values()) if (p.n) w[p.id] = [Math.round(p.n.x), Math.round(p.n.z)]; return { t: 'where', w }; }
  view() {
    const { g, story: s, finale: f } = this, sc = s.scenario, P = s.puzzle, F = P.finale, clue = c => ({ id: c, label: P.clues[c].label, text: P.clues[c].text ?? '', by: g.clues[c] }), bell = (f?.stage === 'bell' || g.result === 'solved') && F.bellAt && this.place(F.bellAt), house = f && inHome(f.h, 0.7, -10.4);
    return { t: 'story', id: this.id, title: s.title, phase: g.phase, began: g.t < 60 && g.phase !== 'finale', heading: sc.opening.heading ?? 'Notice', notice: sc.opening.announcement, late: sc.opening.lateJoinNotice, objective: P.objective, voices: s.settings?.voices ?? '', officer: this.officer.id, officerName: this.officer.part.name, needed: this.set.interviewsNeeded,
      tracks: P.tracks.map(t => ({ id: t.id, name: t.name, of: t.evidence.length, found: this.found(t).map(clue), solved: g.solved[t.id] ?? null, text: g.solved[t.id] ? t.solveText : '', ready: !g.solved[t.id] && this.found(t).length === t.evidence.length })),
      people: this.people.map(p => [p.id, p.part.name, g.talked[p.part.name] ?? 0]), rumors: this.rumours().map(r => ({ label: r.label, text: r.sample })), cast: [...this.cast.values()].filter(p => p.extra).map(p => [p.id, p.part.name, p.look]),
      finale: f ? { house: F.location, x: house.x, z: house.z, approach: F.approach, coordination: F.coordination, stage: f.stage, there: f.there, ready: [...f.ready.keys()] } : null, bell: bell ? [bell.x, bell.z] : null, result: g.result, by: g.by, victim: sc.victim?.name ?? null, credit: s.credit ?? '', all: this.count === this.people.length };
  }
}
