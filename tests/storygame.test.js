// A story game on the server: the file of the Rain story is right, everybody plays their part, and the whole story can be played to its end, alone and with two.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { worldClock } from '../src/day.js';
import { SETTINGS, check, lineOf } from '../src/storycheck.js';
import { LAPSE, StoryGame } from '../src/storygame.js';
import { Village, STEP } from '../src/village.js';
import { KINDS, pack, unpack } from '../src/wire.js';

const data = f => JSON.parse(readFileSync(new URL('../data/' + f, import.meta.url))), W = data('world.json'), spots = data('spots.json'), rain = data('stories/rain.json'), numbers = new Map(data('house-numbers.json').homes.map(h => [h.no, h.index])), copy = () => structuredClone(rain);
const you = (x, z, more) => ({ x, z, y: 0, h: 0, v: 0, facing: 0, indoors: false, kind: 'walk', afoot: true, small: false, ...more });
function set(o = {}) { // a world with players in it and the story about to begin
  const real = { hour: 14.4, day: 3 }, village = new Village(W, spots, { ...real, clock: () => game && !game.ended ? game.clock() : real }), told = []; let game = null, kept = 0, over = null; for (const [id, x, z] of o.players ?? [[1, 128, -1140]]) village.put(id, you(x, z));
  const begin = more => { game = village.story = new StoryGame(village, o.story ?? copy(), { id: 'rain', numbers, real: () => real, tell: (m, id) => told.push({ ...m, to: id }), changed: () => { kept++; }, over: r => { over = r; }, rand: (n => () => (n = (n * 16807) % 2147483647) / 2147483647)(7), ...more }); game.names = id => 'Player ' + id; return game; };
  const run = s => { for (let i = 0; i < s / STEP; i++) { village.story?.step(STEP); village.step(STEP); } }; return { village, real, told, begin, run, get game() { return game; }, get kept() { return kept; }, get over() { return over; } };
}
const near = (w, id, name) => { const p = [...w.game.cast.values()].find(p => p.part.name === name); Object.assign(w.village.players.get(id), { x: p.n.x + 1, z: p.n.z }); return p.id; };
const interview = (w, id, name) => { const npc = near(w, id, name), me = { id, name: 'Player ' + id }; w.game.hear(me, { do: 'talk', npc }); w.game.hear(me, { do: 'heard', npc }); w.game.hear(me, { do: 'bye' }); };
const officer = (w, id, m) => { const npc = near(w, id, 'Officer Bakar'); w.told.length = 0; w.game.hear({ id, name: 'Player ' + id }, { do: 'talk', npc, ...m }); return w.told.find(m => m.t === 'talk'); };

test('the Rain story has no mistakes, and every recorded line has its recording', () => {
  assert.deepEqual(check(rain, { has: n => numbers.has(n) }), { errors: [], warnings: [] }); assert.equal(rain.neighbors.length, 32); const voices = []; JSON.stringify(rain, (k, v) => { if (k === 'voice') voices.push(v); return v; });
  assert.equal(new Set(voices).size, 110, 'each of the 110 lines is used'); assert.equal(voices.length, 110); for (const v of voices) assert.ok(existsSync(new URL(`../public/${rain.settings.voices}${v}.mp3`, import.meta.url)), v);
});
test('mistakes in a story are found and told in plain words', () => {
  const wrong = (f, say) => { const s = copy(); f(s); const { errors } = check(s, { has: n => numbers.has(n) }); assert.ok(errors.some(e => say.test(e)), `${say}: ${errors}`); };
  wrong(s => { s.neighbors[0].name = 'Nobody'; }, /nobody in The Grove is called "Nobody"/); wrong(s => { s.neighbors[0].house = 317; }, /house of the finale/); wrong(s => { s.neighbors[0].clue = null; }, /Nobody gives the clue "three_bells"/); wrong(s => { s.neighbors[3].route[1].place = 'the moon'; }, /no place called "the moon"/);
  wrong(s => { s.settings.durationMinutes = 'long'; }, /durationMinutes/); wrong(s => { s.settings.interviewsNeeded = 40; }, /only 32/); wrong(s => { s.puzzle.tracks[2].answer = 'abc'; }, /digits/); wrong(s => { s.neighbors[0].dialogue[0].voice = '../x'; }, /name of the recording/); wrong(s => { delete s.puzzle.finale; }, /finale needs a house/); for (const q of [null, 5, [], {}]) assert.ok(check(q).errors.length); assert.ok(SETTINGS.durationMinutes);
});
test('the clock runs to the evening, slowly through the story, waits for the solution, and comes back', () => {
  const w = set(); w.begin(); w.run(LAPSE + 1); const at = () => w.village.hour; assert.ok(Math.abs(at() - 21.34) < 0.02, `${at()}`); w.run(60); assert.ok(Math.abs(at() - (21 + 20 / 60 + 61 / 2700)) < 0.01, 'sixty minutes of the story in forty-five'); w.game.g.t = 2700 + 300; w.run(1); assert.ok(at() < 22.34 && at() > 22.28, 'it waits just before the end');
  const was = at(); assert.ok(w.game.pace() < 1e-6); w.game.stop(); w.run(LAPSE / 2); assert.notEqual(Math.round(at()), Math.round(was)); w.run(LAPSE); assert.ok(w.over); assert.equal(w.village.story, null); assert.ok(Math.abs(at() - 14.4) < 0.01); assert.equal(w.over.result, 'stopped');
});
test('everybody gathers, each on a clear spot, then goes home and comes back; Li Na is not seen', () => {
  const w = set(); w.begin(); w.run(75); const { village: v, game } = w, C = W.court, all = game.people; assert.equal(all.length, 32); const there = all.filter(p => p.n && Math.hypot(p.n.x - C.x, p.n.z - C.z) < 32); assert.ok(there.length >= 30, `${there.length} of 32 have come`);
  for (const a of there) { assert.ok(game.ways.clear(a.n.x, a.n.z)); for (const b of there) if (a !== b && !a.part.path?.length && !b.part.path?.length) assert.ok(Math.hypot(a.n.x - b.n.x, a.n.z - b.n.z) > 0.7, `${a.part.name} and ${b.part.name}`); } const li = v.folk.find(p => p.name === 'pyjamas'); assert.equal(li.n, null); assert.equal(li.phase, 'work');
  const guard = [...game.cast.values()].find(p => p.part.name === 'Constable Amir'); assert.ok(Math.hypot(guard.n.x - 144.7, guard.n.z + 1049.5) < 14); game.g.t = 2700 * 9 / 60; w.run(200); const home = all.filter(p => Math.hypot(p.n.x - p.part.goal.x, p.n.z - p.part.goal.z) < 1).length; assert.ok(home >= 24, `${home} have got to where they are going`); assert.ok(all.filter(p => Math.hypot(p.n.x - C.x, p.n.z - C.z) > 60).length > 15);
  let most = 0; const q = all[0].n; for (let i = 0; i < 200; i++) { const [x, z] = [q.x, q.z]; w.run(STEP); most = Math.max(most, Math.hypot(q.x - x, q.z - z)); } assert.ok(most < 0.4, 'nobody jumps');
});
test('the whole story with two players: clues, tracks, the address, both hits within eight seconds, and the ending', () => {
  const w = set({ players: [[1, 128, -1140], [2, 131, -1142]] }); w.begin(); w.run(80); const { game, village: v } = w; let m = officer(w, 1); assert.deepEqual(m.lines.map(l => l.voice), ['L001', 'L002', 'L003']); assert.match(officer(w, 1).lines[0].text, /0 of 3 clues/);
  game.hear({ id: 1, name: 'Player 1' }, { do: 'heard', npc: 'r1' }); assert.equal(game.count, 0, 'not without standing there'); for (const n of ['Daniel', 'Pei Shan', 'Wei Ling']) interview(w, 1, n); assert.equal(game.count, 3); m = officer(w, 1); assert.deepEqual(m.lines.map(l => l.voice), [undefined, 'L100']); assert.equal(game.g.solved.physical, 'Player 1');
  for (const n of ['Kak Ros', 'Pak Din', 'Aunty Mei', 'Azman', 'Hisham', 'Faiz', 'Suresh']) interview(w, 2, n); assert.equal(JSON.stringify(game.view()).includes('317'), false, 'the answer is not given away'); m = officer(w, 2); assert.equal(m.lines.at(-1).voice, 'L101'); assert.equal(m.ask, 'answer'); assert.equal(JSON.stringify(m).includes('317'), false);
  w.told.length = 0; game.hear({ id: 2, name: 'Player 2' }, { do: 'answer', npc: game.officer.id, track: 'address', value: '173' }); assert.match(w.told.find(m => m.t === 'talk').lines[0].text, /not what the recording says/); assert.equal(game.g.phase, 'play'); game.hear({ id: 2, name: 'Player 2' }, { do: 'answer', npc: game.officer.id, track: 'address', value: '3-1-7' }); assert.equal(game.g.solved.address, 'Player 2'); assert.equal(game.g.phase, 'play', 'ten interviews are not enough');
  interview(w, 1, 'Grace'); interview(w, 1, 'Ravi'); officer(w, 1); assert.equal(game.g.phase, 'finale'); const front = game.view().finale; assert.equal(front.house, 317); Object.assign(v.players.get(1), { x: front.x + 2, z: front.z + 3 }); Object.assign(v.players.get(2), { x: front.x - 2, z: front.z + 3 }); w.run(90); assert.equal(game.view().finale.there, true, 'the officer is at the house');
  game.hear({ id: 1, name: 'Player 1' }, { do: 'ready', npc: game.officer.id }); w.run(1); assert.equal(game.finale.stage, 'approach', 'one of two is not enough'); near(w, 2, 'Officer Bakar'); game.hear({ id: 1, name: 'Player 1' }, { do: 'ready', npc: game.officer.id }); near(w, 1, 'Officer Bakar'); game.hear({ id: 1, name: 'Player 1' }, { do: 'ready', npc: game.officer.id }); game.hear({ id: 2, name: 'Player 2' }, { do: 'ready', npc: game.officer.id }); w.run(3); assert.ok(v.ghosts.n); w.run(12); assert.equal(game.finale.stage, 'hunt');
  const shoot = id => { v.shoot(id, 'g0', 0.1); w.run(0.3); }; shoot(1); assert.ok(v.ghosts.n.stun > 0); w.run(10); assert.equal(game.finale.stage, 'hunt', 'too late for the second'); shoot(1); shoot(1); assert.equal(game.finale.stage, 'hunt', 'twice the same player does not count'); shoot(2); assert.equal(game.finale.stage, 'bell'); assert.deepEqual(game.g.by, ['Player 1', 'Player 2']);
  w.told.length = 0; for (const id of [1, 2]) Object.assign(v.players.get(id), { x: 128, z: -1140 }); w.run(75); assert.equal(game.g.result, 'solved'); assert.ok(Math.abs(v.hour - (22 + 20 / 60)) < 0.01); assert.deepEqual(w.told.filter(m => m.do === 'voice').map(m => m.voice), ['L110', 'L106', 'L107', 'L108', 'L109']); assert.ok(w.told.some(m => m.do === 'credits')); const li = v.folk.find(p => p.name === 'pyjamas'); assert.ok(li.n && Math.hypot(li.n.x - W.court.x, li.n.z - W.court.z) < 25, 'Li Na is at the park again');
  w.run(SETTINGS.lingerMinutes[0] * 60); w.run(LAPSE + 2); assert.ok(w.over); assert.equal(w.over.result, 'solved'); assert.ok(v.folk.every(p => !p.part)); w.run(20);
});
test('alone, the officer fires the second blaster; neighbours cannot be stunned', () => {
  const w = set(); w.begin(); w.run(60); const { game, village: v } = w, p = game.people.find(p => p.n && Math.hypot(p.n.x - 128, p.n.z + 1140) < 30); v.shoot(1, p.id, 0); w.run(0.2); assert.equal(p.n.stun, 0); assert.match(p.n.act.say, /not at a person/); game.evidence(); const f = game.view().finale; Object.assign(v.players.get(1), { x: f.x + 2, z: f.z + 3 }); w.run(90); near(w, 1, 'Officer Bakar'); const m = officer(w, 1); assert.equal(m.ask, 'ready'); assert.equal(m.alone, true); game.hear({ id: 1, name: 'Player 1' }, { do: 'ready', npc: game.officer.id, solo: true }); w.run(15); v.shoot(1, 'g0', 0.1); w.run(2); assert.equal(game.finale.stage, 'bell'); assert.deepEqual(game.g.by, ['Player 1', 'Officer Bakar']); assert.ok(w.told.some(m => m.do === 'zap'));
});
test('nobody solves it: a kind ending, and the evening goes on', () => { const w = set(); w.begin(); w.run(40); w.game.g.t = 2700 + 1200; w.run(2); assert.equal(w.game.g.phase, 'ending'); assert.equal(w.game.g.result, 'open'); w.run(60); assert.ok(w.told.some(m => m.do === 'credits')); });
test('after a restart the story goes on with what was found', () => {
  const a = set(); a.begin(); a.run(60); interview(a, 1, 'Daniel'); const saved = JSON.parse(JSON.stringify(a.game.keep())), b = set(); b.begin({ saved }); b.run(3); assert.equal(b.game.g.phase, 'play'); assert.equal(b.game.g.talked.Daniel, 'Player 1'); assert.ok(b.game.g.clues.watch_stopped); assert.ok(Math.abs(b.village.hour - a.village.hour) < 0.01);
  a.game.evidence(); const late = set(); late.begin({ saved: JSON.parse(JSON.stringify(a.game.keep())) }); late.run(2); assert.equal(late.game.finale.stage, 'approach');
});
test('an empty world: the story waits, ends by itself after a while, and whoever comes back finds everybody in place', () => {
  const w = set(); w.begin(); w.run(60); const t = w.game.g.t; w.village.put(1, null); w.run(30); assert.equal(w.game.g.t, t); w.village.put(1, you(128, -1140)); w.run(1); assert.ok(w.game.people.every(p => p.n && Math.hypot(p.n.x - p.part.goal.x, p.n.z - p.part.goal.z) < 1)); w.village.put(1, null); w.run(901); assert.ok(w.over);
});
test('the officer and other guests are told to games that know them, and to no others', () => {
  const w = set({ players: [[1, 125, -1142]] }); w.begin(); w.run(60); const s = w.village.snapshot(), at = w.village.players.get(1), now = JSON.parse(Village.told(s, at, new Map())), before = JSON.parse(Village.told(s, at, new Map(), false)); assert.ok(now.e.z0); assert.equal(Object.keys(before.e).filter(k => k[0] === 'z').length, 0); const o = unpack('z0', now.e.z0); assert.ok(Math.abs(o.x - w.game.officer.n.x) < 0.01); assert.equal(pack('z0', w.game.officer.n).length, KINDS.z.length); assert.equal(lineOf('a').text, 'a');
});
test('the officer comes even while somebody at the guardhouse can see the whole way to the park', () => {
  const w = set({ players: [[1, 167, -1046]] }); w.begin(); w.run(20); assert.ok(w.game.officer.n, 'the officer is there'); const o = w.game.officer.n, y = w.village.players.get(1); assert.ok(Math.hypot(o.x - y.x, o.z - y.z) > 28, 'and did not appear beside them');
});
