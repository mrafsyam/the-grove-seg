import test from 'node:test';
import assert from 'node:assert/strict';
import { LONGEST, catNames, tidy } from '../src/catnames.js';
import { carry, inReach, putAt } from '../src/catcare.js';
import { newCat, wander } from '../src/cats.js';

const box = (v = null) => ({ v, get() { return this.v; }, set(n) { this.v = { ...n }; } });
// a small stand-in for the page's shared store, open in as many pages as you like
function store({ fail = [] } = {}) {
  const docs = {}, ears = [], tell = () => ears.forEach(f => f({ docs: Object.entries(docs).map(([id, d]) => ({ id, data: () => d })) }));
  return { docs, writes: 0, page(may = true) { const self = this, db = { collection: () => ({ onSnapshot(f) { ears.push(f); tell(); return () => {}; } }), doc: p => ({ async set(d) { const e = fail.shift(); if (e) throw { code: e }; self.writes++; docs[p.split('/')[1]] = d; tell(); } }) }; return { use: async n => n === 'db' ? db : { can: async () => may } }; } };
}
test('a name is tidied: no control characters, no wide gaps, not too long', () => {
  assert.equal(tidy('  Si \n\t  Comel\u202e\u0000 '), 'Si Comel'); assert.equal(tidy('x'.repeat(40)).length, LONGEST); assert.equal(tidy(null), ''); assert.equal(tidy('小猫'), '小猫'); assert.ok(!/\p{C}/u.test(tidy('😺'.repeat(30))));
});
test('everybody sees the same name, and a change of it, while they play', async () => {
  const s = store(), a = catNames({ claude: s.page(), box: box() }), b = catNames({ claude: s.page(), box: box() }); await a.ready; await b.ready;
  assert.equal(await a.set('ginger', ' Oyen '), 'saved'); assert.equal(b.of('ginger'), 'Oyen'); assert.equal(await b.set('ginger', 'Kopi'), 'saved'); assert.equal(a.of('ginger'), 'Kopi'); assert.equal(a.of('tabby'), '');
  assert.equal(await a.set('ginger', 'Kopi'), 'saved'); assert.equal(s.writes, 2, 'the same name is not written again'); assert.equal(await a.set('ginger', '  '), 'empty'); assert.equal(a.where, 'shared');
});
test('opening the game writes nothing', async () => { const s = store(), a = catNames({ claude: s.page(), box: box({ ginger: 'Old' }) }); await a.ready; assert.equal(s.writes, 0); assert.equal(a.of('ginger'), ''); });
test('a player who may not change names is told so, and still sees them', async () => {
  const s = store(), a = catNames({ claude: s.page(), box: box() }), v = catNames({ claude: s.page(false), box: box() }); await a.ready; await v.ready; await a.set('tabby', 'Belang');
  assert.equal(v.may, false); assert.equal(v.of('tabby'), 'Belang'); assert.equal(await v.set('tabby', 'X'), 'refused'); assert.equal(a.of('tabby'), 'Belang');
  const r = store({ fail: ['invalid_argument'] }), w = catNames({ claude: r.page(null), box: box() }); await w.ready; assert.equal(w.may, true); assert.equal(await w.set('tabby', 'X'), 'refused'); assert.equal(w.may, false);
});
test('a lost connection is tried once more, then said', async () => {
  const a = catNames({ claude: store({ fail: ['unavailable'] }).page(), box: box(), pause: 1 }), b = catNames({ claude: store({ fail: ['unavailable', 'unavailable'] }).page(), box: box(), pause: 1 }); await a.ready; await b.ready;
  assert.equal(await a.set('calico', 'Tompok'), 'saved'); assert.equal(await b.set('calico', 'Tompok'), 'later'); assert.equal(b.of('calico'), '');
});
test('without the shared store, names stay on this device', async () => {
  const here = box(), a = catNames({ box: here }); await a.ready; assert.equal(a.where, 'device'); assert.equal(await a.set('tuxedo', 'Bos'), 'saved'); const b = catNames({ box: here }); await b.ready; assert.equal(b.of('tuxedo'), 'Bos');
});
const cat = (x, z) => ({ body: {}, n: newCat('ginger', x, z, () => 0.5) }), floor = { settle() {}, water: () => false, road: () => false, within: () => true };
test('the cat in front of you is the one you pick up', () => {
  const s = { x: 0, y: 0, z: 0, h: 0 }, ahead = cat(0, -1.2), behind = cat(0, 1), away = cat(0, -4); for (const c of [ahead, behind, away]) c.n.y = 0;
  assert.equal(inReach([behind, ahead, away], s), ahead); assert.equal(inReach([away], s), null); ahead.body = null; assert.equal(inReach([ahead], s), null);
});
test('a carried cat goes where you go, and is put down where there is room', () => {
  const s = { x: 5, y: 2, z: 3, h: 1 }, c = cat(0, 0); carry(c.n, s, 'adult'); assert.ok(Math.hypot(c.n.x - 5, c.n.z - 3) < 0.4 && c.n.y > 2.7); assert.equal(c.n.act, 'held');
  const wall = { water: () => false, settle(t) { if (t.z < -0.3) t.z = 0; } }, p = putAt({ x: 0, z: 0, h: 0 }, wall); assert.ok(p.z >= -0.3 && Math.hypot(p.x, p.z) > 0.6); assert.ok(putAt({ x: 0, z: 0, h: 0 }, { water: (x, z) => z < 0, settle() {} }).z >= 0);
});
test('a cat waits for somebody who walks up to it, and still runs from a scooter', () => {
  const meet = (v, afoot) => { const n = newCat('tabby', 0, -9, () => 0.5), you = { x: 0, z: 0, h: 0, v }; let run = false; for (let i = 0; i < 400; i++) { if (you.z > n.z + 1.2) you.z -= v / 60; wander(n, you, 0, floor, 1 / 60, false, afoot); run ||= n.act === 'flee'; } return [run, Math.hypot(n.x - you.x, n.z - you.z)]; };
  const [ran, d] = meet(4.2, true); assert.equal(ran, false); assert.ok(d < 1.6, `it is ${d.toFixed(2)} m away`); assert.equal(meet(9, false)[0], true);
});
