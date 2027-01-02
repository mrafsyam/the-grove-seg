// The admin's side of the story games: the password, switching on and off, planning, changing a story, and what is left after a restart.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { Village, STEP } from '../src/village.js';
import { makeStories } from '../server/stories.mjs';

const data = f => JSON.parse(readFileSync(new URL('../data/' + f, import.meta.url))), W = data('world.json'), spots = data('spots.json'), numbers = new Map(data('house-numbers.json').homes.map(h => [h.no, h.index])), builtin = new URL('../data/stories/', import.meta.url), KEY = 'a-long-password', HERE = 'https://game.example';
async function world(o = {}) {
  const real = { hour: 10, day: 2 }, time = { now: 1.7e12 }, folder = o.folder ?? await mkdtemp(join(tmpdir(), 'grove-')), all = [], told = []; let stories = null; const village = new Village(W, spots, { ...real, clock: () => stories?.clock() ?? real }); stories = await makeStories({ village, real: () => real, players: () => all, tell: (m, id) => told.push([m, id]), folder, builtin, numbers, key: KEY, allowed: q => q === HERE, now: () => time.now, ...o });
  const ask = async (m, { origin = HERE, address = 'a', method = 'POST', url = '/stories' } = {}) => { const q = Object.assign(Readable.from([typeof m === 'string' ? m : JSON.stringify(m)]), { url, method, headers: { origin } }); let code = 0, body = ''; const known = await stories.answer(q, { writeHead(c) { code = c; }, end(t) { body = t; } }, address); return known ? { code, ...JSON.parse(body) } : false; };
  const come = () => { all.push({ id: 1, name: 'Ana', stories: true }); village.put(1, { x: 128, z: -1140, y: 0, h: 0, v: 0, facing: 0, indoors: false, kind: 'walk', afoot: true }); }, run = s => { for (let i = 0; i < s / STEP; i++) { stories.step(STEP); village.step(STEP); } }; return { ask, admin: (d, m) => ask({ key: KEY, do: d, ...m }), stories, village, time, told, folder, come, run };
}
test('only the admin, from the game\'s own website, and not by guessing', async () => {
  const w = await world(); assert.equal((await w.ask({ key: KEY, do: 'list' })).code, 200); assert.equal((await w.ask({ key: KEY, do: 'list' }, { origin: 'https://other.example' })).code, 403); assert.equal((await w.ask({ do: 'list' })).code, 401); assert.equal((await w.ask('{')).code, 400); assert.equal((await w.ask({ key: KEY, do: 'toString' })).code, 404); assert.equal(await w.ask({}, { url: '/cats' }), false);
  for (let i = 0; i < 9; i++) await w.ask({ key: 'wrong', do: 'list' }); assert.equal((await w.admin('list')).code, 429); assert.equal((await w.ask({ key: KEY, do: 'list' }, { address: 'b' })).code, 200); w.time.now += 16 * 60000; assert.equal((await w.admin('list')).code, 200); const short = await world({ key: 'short' }); assert.match((await short.admin('list')).why, /ADMIN_KEY/); await rm(w.folder, { recursive: true }); await rm(short.folder, { recursive: true });
});
test('on, start, stop, off; and a game goes on after a restart', async () => {
  const w = await world(); let r = await w.admin('list'); assert.equal(r.stories[0].id, 'rain'); assert.equal(r.stories[0].on, false); assert.equal((await w.admin('start', { id: 'rain' })).code, 400, 'not while it is off'); await w.admin('switch', { id: 'rain', on: true }); w.come(); r = await w.admin('start', { id: 'rain' }); assert.equal(r.live.phase, 'dusk'); assert.equal((await w.admin('start', { id: 'rain' })).code, 400); w.run(25); assert.ok(w.told.some(([m]) => m.t === 'story'));
  r = await w.admin('skip'); assert.match(r.note, /21:28/); w.stories.game.g.talked.Daniel = 'Ana'; w.stories.game.changed(); w.run(2); await w.stories.settled(); const again = await world({ folder: w.folder }); assert.equal(again.stories.game.g.talked.Daniel, 'Ana'); assert.equal(again.stories.game.g.phase, 'play'); again.come(); again.run(2); assert.ok(Math.abs(again.village.hour - 21.48) < 0.05);
  r = await again.admin('switch', { id: 'rain', on: false }); assert.equal(r.live.phase, 'dawn'); again.run(22); assert.equal(again.stories.game, null); assert.equal(again.village.hour, 10); r = await again.admin('list'); assert.equal(r.stories[0].past[0].talked, 1); await again.stories.settled(); await rm(w.folder, { recursive: true });
});
test('a planned start waits for players, and comes again the next day', async () => {
  const w = await world(), at = w.time.now + 3600000; await w.admin('switch', { id: 'rain', on: true }); assert.equal((await w.admin('plan', { id: 'rain', next: 5 })).code, 400); await w.admin('plan', { id: 'rain', next: at, every: 1 }); w.time.now = at + 60000; w.run(5); assert.equal(w.stories.game, null, 'nobody is there'); w.come(); w.run(3); assert.ok(w.stories.game); const r = await w.admin('list'); assert.equal(r.stories[0].next, at + 86400000); await w.stories.settled(); await rm(w.folder, { recursive: true });
});
test('a story can be changed, added and taken away, and one with mistakes is not kept', async () => {
  const w = await world(), { story } = await w.admin('get', { id: 'rain' }); story.title = 'Another evening'; let r = await w.admin('save', { id: 'rain', story }); assert.equal(r.stories[0].title, 'Another evening'); assert.equal(r.stories[0].changed, true); r = await w.admin('save', { id: 'second', fresh: true, story }); assert.equal(r.stories.length, 2); assert.equal((await w.admin('save', { id: 'second', fresh: true, story })).code, 400); assert.equal((await w.admin('save', { id: '../x', fresh: true, story })).code, 400); r = await w.admin('save', { id: 'rain', story: { ...story, neighbors: [] } }); assert.equal(r.code, 400); assert.ok(r.errors.length);
  r = await w.admin('remove', { id: 'second' }); assert.equal(r.stories.length, 1); assert.equal((await w.admin('restore', { id: 'second' })).stories.length, 2); r = await w.admin('remove', { id: 'rain' }); assert.match(r.stories.find(s => s.id === 'rain').title, /Kept the Rain/); await w.stories.settled(); assert.ok(JSON.parse(await readFile(join(w.folder, 'stories.json'), 'utf8')).games.second); await writeFile(join(w.folder, 'stories.json'), '{'); const broken = await world({ folder: w.folder }); assert.equal((await broken.admin('list')).stories.length, 1); await rm(w.folder, { recursive: true });
});
