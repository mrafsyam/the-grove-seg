import test from 'node:test'; import assert from 'node:assert/strict';
import shape from '../src/man/shape.js'; import { BODIES, CUTS, HERS, FIELDS, FIRST, HAIR, LEGS, MIXED, offers, RACKS, rackOf, SAMPLES, TOPS, WRAPPED, idOf, isChild, read, surprise, write } from '../src/look.js'; import { loadMan, makeMan } from '../src/man.js'; import { poseMan } from '../src/manmoves.js'; import { makeLikeness, makeShape, loadHair, loadWardrobe } from '../src/wardrobe.js'; import { likeFather } from '../src/likeness.js';
const MINE = { gaze: {}, loose: {}, fold: {} };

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

test('men are offered the tops for men and women those for women; every top is offered to somebody, and two not to the young', () => {
  assert.equal(RACKS[0].length, 20); assert.equal(RACKS[1].length, 25); assert.deepEqual([...new Set(RACKS.flat())].sort(), TOPS.map(t => t[0]).sort()); for (const r of RACKS) assert.equal(new Set(r).size, r.length);
  assert.ok(!RACKS[0].some(id => ['blouse', 'peplum', 'tank', 'crop', 'kimono'].includes(id)) && !RACKS[1].some(id => ['henley', 'linen', 'track', 'flannel'].includes(id)));
  const body = id => BODIES.findIndex(b => b[0] === id); assert.ok(rackOf({ ...FIRST, sex: 1 }).includes('crop')); for (const b of ['teen', 'kid']) for (const id of ['crop', 'singlet']) assert.ok(!rackOf({ ...FIRST, sex: 1, body: body(b) }).includes(id));
  const seen = [new Set(), new Set()]; for (let i = 0; i < 1500; i++) for (const sex of [0, 1]) { const o = surprise(Math.random, sex), id = idOf(o, 'top'); assert.ok(rackOf(o).includes(id), id); seen[sex].add(id); } assert.equal(seen[0].size, 20); assert.equal(seen[1].size, 25);
});

const boot = async () => { await loadMan().catch(() => {}); await loadWardrobe(shape); await Promise.all(HAIR.map((_, hair) => loadHair({ ...FIRST, hair }))); };
test('every figure, haircut and piece of clothing makes a whole person: no broken points, feet on the ground', async () => {
  await boot(); const looks = ['body', 'face', 'hair', 'top', 'legs', 'pack', 'glasses', 'beard'].flatMap(part => FIELDS[part].map((_, i) => ({ ...FIRST, [part]: i }))).flatMap(l => [l, { ...l, sex: 1 }]);
  for (const l of looks) { const like = likeFather(l), made = like ? makeLikeness(l, true, MINE) : makeShape(l), { joints, tall } = made; for (const g of like ? [made.body, made.head, made.more].filter(Boolean) : [made.geometry]) { const p = g.attributes.position, n = g.index.array; let lo = 9, hi = -9; for (let i = 0; i < p.count; i++) { const y = p.getY(i); assert.ok(Number.isFinite(p.getX(i) + y + p.getZ(i))); lo = Math.min(lo, y); hi = Math.max(hi, y); } let top = 0; for (const i of n) top = Math.max(top, i); assert.ok(top < p.count); if (!like || g === made.body) assert.ok(Math.abs(lo) < 0.02, `${write(l)} feet ${lo}`); if (!like || g === made.head) assert.ok(isChild(l) ? hi * tall > 1.1 && hi * tall < 1.35 : hi * tall > 1.4 && hi * tall < 2, `${write(l)} tall ${hi * tall}`); g.dispose(); } assert.ok(joints.head.y > joints.chest.y); }
});
test('every top is whole on every figure that may wear it, near and far: nothing torn off, and the far one is lighter', async () => {
  await boot(); const size = {}; for (const full of [true, false]) for (const sex of [0, 1]) for (const top of RACKS[sex]) for (const body of full ? [0] : [0, BODIES.findIndex(b => b[0] === 'kid')]) {
    const l = { ...FIRST, sex, body, top: TOPS.findIndex(t => t[0] === top) }; if (!rackOf(l).includes(top)) continue; const like = likeFather(l), g = like ? makeLikeness(l, full, MINE).body : makeShape(l, full).geometry, p = g.attributes.position, w = g.attributes.aWear, name = `${sex} ${top} ${full}`; assert.ok(w && w.count === p.count, name); g.computeBoundingBox(); const b = g.boundingBox;
    assert.ok(b.max.x - b.min.x < 1.1 && b.max.z - b.min.z < 0.75, `${name} ${b.max.x - b.min.x} ${b.max.z - b.min.z}`); const N = g.attributes.normal; let flat = 0; for (const v of new Set(g.index.array)) if (Math.hypot(N.getX(v), N.getY(v), N.getZ(v)) < 0.5) flat++; assert.ok(flat < 20, `${name}: ${flat} points that face nowhere`);
    const key = `${sex} ${top} ${body}`; if (full) size[key] = g.index.count; else if (size[key]) assert.ok(g.index.count <= size[key], name); }
});
test('getting dressed and undressed: the father himself comes back exactly', async () => {
  await boot(); const man = makeMan(undefined, true), was = man.mesh.geometry, joint = man.rig.J.handL.clone(); let done = 0; await new Promise((ok, no) => man.dress({ ...FIRST, sex: 1, body: 5, hair: 9 }, () => ok(done++), no)); assert.equal(done, 1); assert.equal(man.head.visible, false); assert.notEqual(man.mesh.geometry, was); assert.ok(man.tall < 1); assert.equal(idOf(man.look, 'hair'), 'scarf'); poseMan(man, 'celebrate', 1);
  man.dress(null); assert.equal(man.mesh.geometry, was); assert.equal(man.head.visible, true); assert.equal(man.look, null); assert.equal(man.tall, 1); assert.ok(man.rig.J.handL.distanceTo(joint) < 1e-6);
});
test('men and children are made from the Father: his faces move, he keeps the rifle hand, and a child is no small man', async () => {
  await boot(); const man = makeMan(undefined, true), was = man.head.geometry, on = l => new Promise((ok, no) => man.dress({ ...FIRST, ...l }, ok, no)), kid = BODIES.findIndex(b => b[0] === 'kid');
  await on({}); assert.equal(man.head.visible, true); assert.notEqual(man.head.geometry, was); assert.ok(man.rig.cradle); man.wear('joyful'); assert.equal(man.head.morphTargetInfluences.filter(v => v === 1).length, 1);
  const size = o => { o.computeBoundingBox(); return o.boundingBox.max.y - o.boundingBox.min.y; }, grown = size(man.head.geometry) / size(man.mesh.geometry); for (const sex of [0, 1]) { await on({ body: kid, sex }); assert.ok(man.tall < 0.8); assert.ok(size(man.head.geometry) / size(man.mesh.geometry) > grown * 1.2, 'a larger head for the body'); man.walk(0, 0); assert.ok(Math.abs(man.sole()) < 1e-6); }
  const worn = () => man.root.children.filter(c => c.name === 'worn').length; await on({ body: kid, hair: 3 }); assert.equal(worn(), 1); await on({ body: kid, hair: 3, glasses: 1 }); assert.equal(worn(), 1); man.dress(null); assert.equal(worn(), 0); assert.equal(man.head.geometry, was);
  assert.equal(read(write({ ...FIRST, body: kid })).body, kid); for (let i = 0; i < 100; i++) { const o = surprise(Math.random, 0); assert.ok(!(isChild(o) && o.beard)); }
});
