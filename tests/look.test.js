import test from 'node:test'; import assert from 'node:assert/strict';
import shape from '../src/man/shape.js'; import { BODIES, HERS, FIELDS, FIRST, FOR, HAIR, LEGS, SAMPLES, SHOES, TOPS, WRAPPED, idOf, isChild, read, suited, surprise, usualShoe, write } from '../src/look.js'; import { loadMan, makeMan } from '../src/man.js'; import { poseMan } from '../src/manmoves.js'; import { makeLikeness, makeShape, loadWardrobe } from '../src/wardrobe.js'; import { likeFather } from '../src/likeness.js';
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
test('there is a picture for every choice that needs one', () => { assert.equal(SAMPLES.length, BODIES.length + 2 + HAIR.length + TOPS.length); for (const id of WRAPPED) assert.ok(HAIR.some(h => h[0] === id)); });

test('men and women are each offered ten bottoms and six pairs of shoes of their own, and everything is offered to somebody', () => {
  const ids = { legs: LEGS, shoes: SHOES }; for (const part in FOR) { const [men, women] = FOR[part]; assert.equal(men.length, part === 'legs' ? 10 : 6); assert.equal(women.length, men.length); assert.deepEqual([...new Set([...men, ...women])].sort(), ids[part].map(l => l[0]).sort()); }
  assert.ok(!FOR.legs[0].includes('midi') && !FOR.legs[1].includes('cargo') && !FOR.shoes[0].includes('flats') && !FOR.shoes[1].includes('boots'));
  for (let i = 0; i < 300; i++) for (const sex of [0, 1]) { const o = surprise(Math.random, sex); for (const part in FOR) { assert.ok(FOR[part][sex].includes(idOf(o, part))); assert.ok(FOR[part][1 - sex].includes(idOf(suited({ ...o, sex: 1 - sex }), part))); } }
});
test('a character from before there were shoes has sneakers, and keeps its bottoms', () => { const o = read('0.2.0.0.0.11.0.6.3.8.1.0.0.0.0'); assert.equal(idOf(o, 'shoes'), 'sneakers'); assert.equal(idOf(o, 'legs'), 'shorts'); for (const [id] of SHOES) for (const sex of [0, 1]) assert.ok(FIELDS.shoeColour[usualShoe(id, sex)]); });

const boot = async () => { await loadMan().catch(() => {}); await loadWardrobe(shape); };
test('every figure, haircut and piece of clothing makes a whole person: no broken points, feet on the ground', async () => {
  await boot(); const looks = ['body', 'face', 'hair', 'top', 'legs', 'shoes', 'pack', 'glasses', 'beard'].flatMap(part => FIELDS[part].map((_, i) => ({ ...FIRST, [part]: i }))).flatMap(l => [l, { ...l, sex: 1 }]);
  for (const l of looks) { const like = likeFather(l), made = like ? makeLikeness(l, true, MINE) : makeShape(l), { joints, tall } = made; for (const g of like ? [made.body, made.head, made.more].filter(Boolean) : [made.geometry]) { const p = g.attributes.position, n = g.index.array; let lo = 9, hi = -9; for (let i = 0; i < p.count; i++) { const y = p.getY(i); assert.ok(Number.isFinite(p.getX(i) + y + p.getZ(i))); lo = Math.min(lo, y); hi = Math.max(hi, y); } let top = 0; for (const i of n) top = Math.max(top, i); assert.ok(top < p.count); if (!like || g === made.body) assert.ok(Math.abs(lo) < 0.02, `${write(l)} feet ${lo}`); if (!like || g === made.head) assert.ok(isChild(l) ? hi * tall > 1.1 && hi * tall < 1.35 : hi * tall > 1.4 && hi * tall < 2, `${write(l)} tall ${hi * tall}`); g.dispose(); } assert.ok(joints.head.y > joints.chest.y); }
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
test('bottoms end where they should: shorts show the knee, trousers reach the shoes, a skirt is one piece', async () => {
  await boot(); const from = (id, sex) => { const look = { ...FIRST, sex, legs: LEGS.findIndex(l => l[0] === id) }, g = sex ? makeShape(look).geometry : makeLikeness(look, true, MINE).more, p = g.attributes.position, part = g.attributes.aPart.array; let lo = 9; for (let i = 0; i < p.count; i++) if (part[i] === 5) lo = Math.min(lo, p.getY(i)); g.dispose(); return lo; };
  for (const sex of [0, 1]) for (const id of FOR.legs[sex]) { const y = from(id, sex), short = ['shorts', 'board', 'bike'].includes(id); assert.ok(short ? y > 0.49 && y < 0.6 : ['cargoshorts', 'culottes', 'midi'].includes(id) ? y > 0.28 && y < 0.5 : y > 0.02 && y < 0.23, `${id} ${y}`); }
});
