import test from 'node:test'; import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
import { startServer } from '../server/server.mjs'; import { check, same } from '../src/username.js';
const origin = 'https://game.test', serve = o => startServer({ port: 0, host: '127.0.0.1', origins: [origin], ...o });
const ask = async (s, what, m, o = origin) => { const r = await fetch(`http://127.0.0.1:${s.port}/players${what && '/' + what}`, { ...(m && { method: 'POST', body: JSON.stringify(m) }), headers: { origin: o } }); return { ...await r.json(), status: r.status }; };
const serving = (o, f) => async () => { const s = await serve(o); try { await f(s); } finally { await s.stop(); } }, wide = { limits: { names: 1000, wrong: 1000, wrongFrom: 1000 } };

test('a username is 2 to 20 characters', () => { assert.ok(!check('a').name); assert.ok(!check('   a  ').name); assert.equal(check('ab').name, 'ab'); assert.equal(check('x'.repeat(20)).name.length, 20); assert.ok(!check('x'.repeat(21)).name); assert.equal(same('AiSyah'), same('aisyah')); });
test('a new player gets a 6-digit password, and 3 changes of character', serving({}, async s => { const a = await ask(s, '', { name: 'Ayah' }); assert.equal(a.status, 201); assert.match(a.code, /^\d{6}$/); assert.equal(a.left, 3); const again = await ask(s, 'me', a); assert.equal(again.left, 3); assert.equal(again.code, undefined); }));
test('the server refuses names that are too short or too long', serving({}, async s => { for (const name of ['a', 'x'.repeat(21), '', 7, null]) assert.equal((await ask(s, '', { name })).status, 400); }));
test('nobody else can have a name, whatever the capitals, also when two ask at once', serving(wide, async s => {
  await ask(s, '', { name: 'Aisyah 1' }); assert.equal((await ask(s, 'name/' + encodeURIComponent('AISYAH 1'))).status, 409); assert.equal((await ask(s, 'name/Ben')).status, 200); assert.equal((await ask(s, '', { name: 'aisyah 1' })).status, 409);
  const all = await Promise.all(['Ben', 'BEN', 'ben', 'bEn'].map(name => ask(s, '', { name }))); assert.deepEqual(all.map(r => r.status).sort(), [201, 409, 409, 409]);
}));
test('the username and password bring a player back on another device; a wrong one does not, and guessing is stopped', serving({}, async s => {
  const a = await ask(s, '', { name: 'Ayah' }), wrong = a.code === '000000' ? '000001' : '000000', b = await ask(s, 'enter', { name: 'AYAH', code: a.code }); assert.equal(b.status, 200); assert.equal(b.name, 'Ayah'); assert.notEqual(b.key, a.key); for (const k of [a.key, b.key]) assert.equal((await ask(s, 'me', { name: 'Ayah', key: k })).status, 200);
  for (let i = 0; i < 5; i++) assert.equal((await ask(s, 'enter', { name: 'Ayah', code: wrong })).status, 401); assert.equal((await ask(s, 'enter', { name: 'Ayah', code: a.code })).status, 429); assert.equal((await ask(s, 'enter', { name: 'Nobody', code: '123456' })).status, 401);
}));
test('one address cannot take a heap of names', serving({ limits: { names: 2 } }, async s => { assert.equal((await ask(s, '', { name: 'n1' })).status, 201); assert.equal((await ask(s, '', { name: 'n2' })).status, 201); assert.equal((await ask(s, '', { name: 'n3' })).status, 429); }));
test('the first character is free, then 3 changes, and not one more', serving({}, async s => {
  const a = await ask(s, '', { name: 'Ayah' }), wear = who => ask(s, 'character', { name: 'Ayah', key: a.key, who }); assert.equal((await wear('dad')).left, 3); assert.equal((await wear('dad')).left, 3); assert.equal((await wear('son')).left, 2); assert.equal((await wear('dad')).left, 1); assert.equal((await wear('son')).left, 0); const no = await wear('dad'); assert.equal(no.status, 409); assert.equal(no.who, 'son'); assert.equal((await wear('son')).status, 200); assert.equal((await wear('<b>')).status, 400);
  assert.equal((await ask(s, 'character', { name: 'Ayah', key: 'guess', who: 'dad' })).status, 401);
}));
test('names, passwords and changes outlive a restart, and the file holds no password', async () => {
  const folder = await mkdtemp(join(tmpdir(), 'grove-')); try { let s = await serve({ folder }); const a = await ask(s, '', { name: 'Ayah' }); await ask(s, 'character', { ...a, who: 'dad' }); await ask(s, 'character', { ...a, who: 'son' }); await s.stop(); const text = await readFile(join(folder, 'players.json'), 'utf8'); assert.ok(!text.includes(`"${a.code}"`)); assert.ok(!text.includes(a.key));
    s = await serve({ folder }); const b = await ask(s, 'enter', { name: 'ayah', code: a.code }); assert.equal(b.left, 2); assert.equal(b.who, 'son'); assert.equal((await ask(s, '', { name: 'AYAH' })).status, 409); await s.stop();
    await writeFile(join(folder, 'players.json'), '{"pla'); await assert.rejects(serve({ folder }), /players.json/);
  } finally { await rm(folder, { recursive: true }); }
});
test('other websites and nonsense are turned away', serving({}, async s => { assert.equal((await ask(s, '', { name: 'Ayah' }, 'https://evil.test')).status, 403); assert.equal((await ask(s, 'nothing', {})).status, 404); assert.equal((await ask(s, '', { name: 'x'.repeat(900) })).status, 413); assert.equal((await ask(s, 'name/%E0%A4%A')).status, 400); }));
