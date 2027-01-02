import test from 'node:test'; import assert from 'node:assert/strict';
import shape from '../src/man/shape.js'; import { BODIES, CUTS, HERS, FIELDS, FIRST, HAIR, LEGS, MIXED, offers, SAMPLES, TOPS, WRAPPED, idOf, read, surprise, write } from '../src/look.js'; import { loadMan, makeMan } from '../src/man.js'; import { poseMan } from '../src/manmoves.js'; import { makeShape, loadHair, loadWardrobe } from '../src/wardrobe.js';

test('a character is written down in a few numbers and comes back the same', () => {
  for (let i = 0; i < 50; i++) { const a = surprise(); assert.deepEqual(read(write(a)), a); assert.notEqual(a.topColour, a.legsColour); } assert.ok(write(FIRST).length < 40);
});
test('what is no character is refused, and what this game does not know yet becomes the usual choice', () => {
  for (const t of [undefined, null, 5, '', '1.2', '<b>', '0.2.0.0.0.6.0.6.0.8.1.0.x', write(FIRST) + '.' + '1.'.repeat(20) + '1', '-1.2.0.0.0.6.0.6.0.8.1.0.0']) assert.equal(read(t), null, String(t));
  const newer = write(FIRST).split('.'); newer[0] = 88; assert.equal(read(newer.join('.')).body, FIRST.body); assert.deepEqual(read(write(FIRST) + '.3.1'), FIRST);
});
test('male or female: characters saved before there was a choice keep how they looked, and chance does as asked', () => {
  const old = (body, face) => read(`${body}.2.${face}.0.0.11.0.6.0.8.1.0.0`); assert.equal(old(0, 0).sex, 0); assert.equal(old(4, 0).sex, 1); assert.equal(old(0, 1).sex, 1); assert.equal(read(write({ ...FIRST, face: 1 })).sex, 0); assert.equal(read('0.2.1.0.0.11.0.6.0.8.1.0.0.0').sex, 0); // the last one from before there were beards
  for (let i = 0; i < 200; i++) for (const sex of [0, 1]) { const o = surprise(Math.random, sex); assert.equal(o.sex, sex); assert.ok(sex || !HERS.has(idOf(o, 'body'))); assert.deepEqual(read(write(o)), o); }
});
test('there is a picture for every choice that needs one', () => { assert.equal(SAMPLES.length, BODIES.length + 2 + HAIR.length + TOPS.length + LEGS.length); for (const id of WRAPPED) assert.ok(HAIR.some(h => h[0] === id)); });

test('men are offered cuts for men, women cuts for women, and both the mixed ones; every cut is offered to somebody', () => {
  const all = [...CUTS[0], ...CUTS[1], ...MIXED]; assert.equal(new Set(all).size, all.length); assert.deepEqual([...all].sort(), HAIR.map(h => h[0]).sort()); assert.ok(offers(0, 'pompadour') && !offers(1, 'pompadour') && offers(1, 'braids') && !offers(0, 'braids') && offers(0, 'cap') && offers(1, 'cap'));
  const seen = [new Set(), new Set()]; for (let i = 0; i < 1500; i++) for (const sex of [0, 1]) { const id = idOf(surprise(Math.random, sex), 'hair'); assert.ok(offers(sex, id), id); seen[sex].add(id); } assert.equal(seen[1].size, 16); assert.equal(seen[0].size, 15); // chance gives no man a headscarf
});
test('a character saved with hair that is no longer offered keeps it', () => { const o = { ...FIRST, hair: HAIR.findIndex(h => h[0] === 'bob') }; assert.deepEqual(read(write(o)), o); });

const boot = async () => { await loadMan().catch(() => {}); await loadWardrobe(shape); await Promise.all(HAIR.map((_, hair) => loadHair({ ...FIRST, hair }))); };
test('every figure, haircut and piece of clothing makes a whole person: no broken points, feet on the ground', async () => {
  await boot(); const looks = ['body', 'face', 'hair', 'top', 'legs', 'pack', 'glasses', 'beard'].flatMap(part => FIELDS[part].map((_, i) => ({ ...FIRST, [part]: i }))).flatMap(l => [l, { ...l, sex: 1 }]);
  for (const l of looks) { const { geometry: g, joints, tall } = makeShape(l), p = g.attributes.position, n = g.index.array; let lo = 9, hi = -9; for (let i = 0; i < p.count; i++) { const y = p.getY(i); assert.ok(Number.isFinite(p.getX(i) + y + p.getZ(i))); lo = Math.min(lo, y); hi = Math.max(hi, y); } let top = 0; for (const i of n) top = Math.max(top, i); assert.ok(top < p.count); assert.ok(Math.abs(lo) < 0.02, `${write(l)} feet ${lo}`); assert.ok(hi * tall > 1.4 && hi * tall < 2, `${write(l)} tall ${hi * tall}`); assert.ok(joints.head.y > joints.chest.y); g.dispose(); }
});
test('getting dressed and undressed: the father himself comes back exactly', async () => {
  await boot(); const man = makeMan(undefined, true), was = man.mesh.geometry, joint = man.rig.J.handL.clone(); let done = 0; await new Promise((ok, no) => man.dress({ ...FIRST, body: 5, hair: 9 }, () => ok(done++), no)); assert.equal(done, 1); assert.equal(man.head.visible, false); assert.notEqual(man.mesh.geometry, was); assert.ok(man.tall < 1); assert.equal(idOf(man.look, 'hair'), 'scarf'); poseMan(man, 'celebrate', 1);
  man.dress(null); assert.equal(man.mesh.geometry, was); assert.equal(man.head.visible, true); assert.equal(man.look, null); assert.equal(man.tall, 1); assert.ok(man.rig.J.handL.distanceTo(joint) < 1e-6);
});
