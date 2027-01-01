// The cats' names on the game server: one set for everybody, kept through a restart.
import test from 'node:test'; import assert from 'node:assert/strict'; import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
import { catNames, catsAt } from '../src/catnames.js'; import { startServer } from '../server/server.mjs';
const ORIGIN = 'https://game.test', serve = o => startServer({ port: 0, host: '127.0.0.1', origins: [ORIGIN], ...o }), at = s => catsAt(`ws://127.0.0.1:${s.port}/`);
const ask = (origin = ORIGIN) => (url, o = {}) => fetch(url, { ...o, headers: { ...(origin && { origin }) } });
const box = (v = null) => ({ v, get() { return this.v; }, set(n) { this.v = { ...n }; } }), player = async (s, o = {}) => { const p = catNames({ at: at(s), ask: ask(), box: box(), ...o }); await p.ready; return p; };
const until = async f => { for (let i = 0; i < 100; i++) { if (f()) return true; await new Promise(r => setTimeout(r, 20)); } return false; };

test('the address of the names follows from that of the game server', () => { assert.equal(catsAt('wss://a.test/grove/'), 'https://a.test/grove/cats'); assert.equal(catsAt('wss://a.test/grove'), 'https://a.test/grove/cats'); assert.equal(catsAt('ws://localhost:8080'), 'http://localhost:8080/cats'); assert.equal(catsAt(''), ''); });
test('a name one player gives is there for all the others, also while they play', async () => {
  const s = await serve(), a = await player(s), seen = [], b = await player(s, { every: 30 }); try {
    assert.equal(a.where, 'shared'); assert.equal(await a.set('ginger', ' Brownie '), 'saved'); assert.equal(a.of('ginger'), 'Brownie'); assert.ok(await until(() => b.of('ginger') === 'Brownie')); const c = catNames({ at: at(s), ask: ask(), box: box() }, n => seen.push(n)); await c.ready; assert.equal(c.of('ginger'), 'Brownie'); assert.deepEqual(seen.at(-1), { ginger: 'Brownie' });
    assert.equal(await b.set('tabby', '  '), 'empty'); assert.equal(await b.set('tabby', 'x'.repeat(30)), 'saved'); assert.equal(b.of('tabby').length, 14);
  } finally { await s.stop(); }
});
test('the names outlive a restart, and a broken file does not stop the server', async () => {
  const folder = await mkdtemp(join(tmpdir(), 'cats-')); try {
    let s = await serve({ folder }); const a = await player(s); await Promise.all(['Brownie', 'Kopi', 'Oyen'].map((n, i) => a.set(['ginger', 'tabby', 'calico'][i], n))); await s.stop();
    s = await serve({ folder }); let b = await player(s); assert.deepEqual(['ginger', 'tabby', 'calico', 'tuxedo'].map(c => b.of(c)), ['Brownie', 'Kopi', 'Oyen', '']); await s.stop();
    await writeFile(join(folder, 'cats.json'), '{oops'); s = await serve({ folder }); b = await player(s); assert.equal(b.of('ginger'), ''); assert.equal(await readFile(join(folder, 'cats.broken.json'), 'utf8'), '{oops'); assert.equal(await b.set('ginger', 'Brownie'), 'saved'); await s.stop();
  } finally { await rm(folder, { recursive: true }); }
});
test('other websites, unknown cats, long texts and floods are turned away', async () => {
  const s = await serve({ often: 3 }), post = (coat, body, origin) => ask(origin)(`${at(s)}/${coat}`, { method: 'POST', body }); try {
    assert.equal((await post('ginger', '{"name":"X"}', 'https://other.test')).status, 403); assert.equal((await post('ginger', '{"name":"X"}', null)).status, 403); assert.equal((await post('__proto__', '{"name":"X"}')).status, 404); assert.equal((await post('ginger/x', '{"name":"X"}')).status, 404);
    assert.equal((await post('ginger', '{"name":{}}')).status, 400); assert.equal((await post('ginger', 'x'.repeat(5000))).status, 413); assert.equal((await post('ginger', '{"name":"Ok"}')).status, 200); const r = await post('ginger', '{"name":"No"}'); assert.equal(r.status, 429);
    const g = await ask()(at(s)); assert.equal(g.headers.get('access-control-allow-origin'), ORIGIN); assert.deepEqual(await g.json(), { cats: { ginger: 'Ok' } }); const a = await player(s); assert.equal(await a.set('ginger', 'Again'), 'often'); assert.equal(a.of('ginger'), 'Ok');
  } finally { await s.stop(); }
});
test('when the server cannot be reached, the last known names show and a new one is not called saved', async () => { const s = await serve(), url = at(s); await s.stop(); const here = box({ ginger: 'Brownie' }), a = catNames({ at: url, box: here }); await a.ready; assert.equal(a.of('ginger'), 'Brownie'); assert.equal(await a.set('ginger', 'Kopi'), 'later'); assert.equal(a.of('ginger'), 'Brownie'); });
