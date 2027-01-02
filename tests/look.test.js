import test from 'node:test'; import assert from 'node:assert/strict';
import * as THREE from 'three'; import shape from '../src/man/shape.js'; import { BODIES, CUTS, HERS, FIELDS, FIRST, FOR, GIRL, GIRLS, HAIR, LEGS, MIXED, SAMPLES, SHOES, TOPS, WOMAN, WRAPPED, idOf, isChild, isGirl, ofAge, offers, sheetOf, wornBy, RACKS, rackOf, read, suited, surprise, unchosen, usualShoe, write } from '../src/look.js'; import { loadMan, loadParts, makeMan } from '../src/man.js'; import { poseMan } from '../src/manmoves.js'; import { loadHair, loadWardrobe, makeLikeness, makeShape } from '../src/wardrobe.js'; import { likeFather } from '../src/likeness.js'; import { makeKid } from '../src/youngrider.js';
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
  const ids = { legs: LEGS, shoes: SHOES }; for (const part in FOR) { const [men, women] = FOR[part]; assert.equal(men.length, part === 'legs' ? 10 : 6); assert.equal(women.length, men.length); assert.deepEqual([...new Set([...men, ...women, ...GIRLS[part]])].sort(), ids[part].map(l => l[0]).sort()); }
  assert.ok(!FOR.legs[0].includes('midi') && !FOR.legs[1].includes('cargo') && !FOR.shoes[0].includes('flats') && !FOR.shoes[1].includes('boots'));
  for (let i = 0; i < 300; i++) for (const sex of [0, 1]) { const o = surprise(Math.random, sex); for (const part in FOR) { const t = { ...o, sex: 1 - sex }; assert.ok(wornBy(o, part).includes(idOf(o, part))); assert.ok(wornBy(t, part).includes(idOf(suited(t), part))); } }
});
test('a character from before there were shoes has sneakers, and keeps its bottoms', () => { const o = read('0.2.0.0.0.11.0.6.3.8.1.0.0.0.0'); assert.equal(idOf(o, 'shoes'), 'sneakers'); assert.equal(idOf(o, 'legs'), 'shorts'); for (const [id] of SHOES) for (const sex of [0, 1]) assert.ok(FIELDS.shoeColour[usualShoe(id, sex)]); });

test('men are offered cuts for men, women cuts for women, and both the mixed ones; every cut is offered to somebody', () => {
  const all = [...CUTS[0], ...CUTS[1], ...GIRLS.hair, ...MIXED]; assert.equal(new Set(all).size, all.length); assert.deepEqual([...all].sort(), HAIR.map(h => h[0]).sort()); assert.ok(offers(0, 'pompadour') && !offers(1, 'pompadour') && offers(1, 'braids') && !offers(0, 'braids') && offers(0, 'cap') && offers(1, 'cap'));
  const seen = [new Set(), new Set()]; for (let i = 0; i < 1500; i++) for (const sex of [0, 1]) { const id = idOf(surprise(Math.random, sex), 'hair'); assert.ok(offers(sex, id), id); seen[sex].add(id); } assert.equal(seen[1].size, 17); assert.equal(seen[0].size, 15); // chance gives no man a headscarf
});
test('a character saved with hair that is no longer offered keeps it', () => { const o = { ...FIRST, hair: HAIR.findIndex(h => h[0] === 'bob') }; assert.deepEqual(read(write(o)), o); });

test('men are offered the tops for men and women those for women; every top is offered to somebody, and two not to the young', () => {
  assert.equal(RACKS[0].length, 20); assert.equal(RACKS[1].length, 25); assert.deepEqual([...new Set([...RACKS.flat(), ...GIRLS.top])].sort(), TOPS.map(t => t[0]).sort()); for (const r of RACKS) assert.equal(new Set(r).size, r.length);
  assert.ok(!RACKS[0].some(id => ['blouse', 'peplum', 'tank', 'crop', 'kimono'].includes(id)) && !RACKS[1].some(id => ['henley', 'linen', 'track', 'flannel'].includes(id)));
  const body = id => BODIES.findIndex(b => b[0] === id); assert.ok(rackOf({ ...FIRST, sex: 1 }).includes('crop')); for (const b of ['teen', 'kid']) for (const id of ['crop', 'singlet']) assert.ok(!rackOf({ ...FIRST, sex: 1, body: body(b) }).includes(id)); assert.equal(rackOf({ ...FIRST, body: body('kid') }).length, 20); assert.ok(!rackOf({ ...FIRST, sex: 1, body: body('kid') }).includes('peplum'));
  const seen = [new Set(), new Set()]; for (let i = 0; i < 1500; i++) for (const sex of [0, 1]) { const o = surprise(Math.random, sex), id = idOf(o, 'top'); assert.ok(rackOf(o).includes(id), id); seen[sex].add(id); } assert.equal(seen[0].size, 20); assert.equal(seen[1].size, 26);
});

test('plaits, the pinafore, short leggings and strap trainers are for girls only, and a girl starts with them', () => {
  const body = BODIES.findIndex(b => b[0] === 'kid'), girl = { ...FIRST, ...GIRL, sex: 1, body }; assert.ok(isGirl(girl)); for (const part in GIRLS) assert.ok(GIRLS[part].includes(idOf(girl, part))); assert.deepEqual(read(write(girl)), girl); assert.equal(ofAge(girl), girl); assert.ok(rackOf(girl).includes('pinafore') && !rackOf({ ...girl, body: 0 }).includes('pinafore') && !rackOf({ ...girl, sex: 0 }).includes('pinafore'));
  for (const other of [{ ...girl, body: 0 }, { ...girl, sex: 0 }]) { const o = ofAge(other); for (const part in GIRLS) assert.ok(!GIRLS[part].includes(idOf(o, part)), part); assert.ok(offers(o.sex, idOf(o, 'hair')) && rackOf(o).includes(idOf(o, 'top'))); } for (const part in FOR) { const [a, b] = sheetOf(part); assert.equal(a.length, b.length); }
});
test('a girl has her own face, plaits and dress, which follow her, and the son himself stays as he is', async () => {
  await boot(); await loadParts(); const kid = makeKid('stand', 0.3), face = kid.head.geometry, on = l => new Promise((ok, no) => kid.dress(l, ok, no)), body = BODIES.findIndex(b => b[0] === 'kid'), girl = { ...FIRST, ...GIRL, sex: 1, body }; await on(girl); const worn = [...kid.head.children, ...kid.mesh.children].filter(c => c.name === 'worn'); assert.equal(worn.length, 3); assert.notEqual(kid.head.geometry, face); assert.equal(kid.head.geometry.morphAttributes.position.length, face.morphAttributes.position.length);
  for (const g of [kid.head.geometry, ...worn.map(w => w.geometry)]) { assert.ok(g.attributes.position.array.every(Number.isFinite)); let top = 0; for (const i of g.index.array) top = Math.max(top, i); assert.ok(top < g.attributes.position.count); }
  const dress = worn.find(w => w.isSkinnedMesh && w.geometry.attributes.position.count > 9000).geometry.attributes.skinWeight; for (let i = 0; i < dress.count; i++) assert.ok(Math.abs(dress.getX(i) + dress.getY(i) + dress.getZ(i) - 1) < 0.01); await on({ ...FIRST, body }); assert.equal(kid.head.geometry, face); await on(null); assert.equal(kid.head.geometry, face);
});
const boot = async () => { await loadMan().catch(() => {}); await loadWardrobe(shape); await Promise.all(HAIR.map((_, hair) => loadHair({ ...FIRST, hair }))); };
test('every figure, haircut and piece of clothing makes a whole person: no broken points, feet on the ground', async () => {
  await boot(); const looks = ['body', 'face', 'hair', 'top', 'legs', 'shoes', 'pack', 'glasses', 'beard'].flatMap(part => FIELDS[part].map((_, i) => ({ ...FIRST, [part]: i }))).flatMap(l => [l, { ...l, sex: 1 }]).map(ofAge).filter(l => !isChild(l));
  for (const l of looks) { const like = likeFather(l), made = like ? makeLikeness(l, true, MINE) : makeShape(l), { joints, tall } = made; for (const g of like ? [made.body, made.head, made.more].filter(Boolean) : [made.geometry]) { const p = g.attributes.position, n = g.index.array; let lo = 9, hi = -9; for (let i = 0; i < p.count; i++) { const y = p.getY(i); assert.ok(Number.isFinite(p.getX(i) + y + p.getZ(i))); lo = Math.min(lo, y); hi = Math.max(hi, y); } let top = 0; for (const i of n) top = Math.max(top, i); assert.ok(top < p.count); if (!like || g === made.body) assert.ok(Math.abs(lo) < 0.02, `${write(l)} feet ${lo}`); if (!like || g === made.head) assert.ok(hi * tall > 1.4 && hi * tall < 2, `${write(l)} tall ${hi * tall}`); g.dispose(); } assert.ok(joints.head.y > joints.chest.y); }
});
test('every top is whole on men and women, near and far: nothing torn off, and the far one is lighter', async () => {
  await boot(); for (const sex of [0, 1]) for (const top of RACKS[sex]) { const near = []; for (const full of [true, false]) {
    const l = { ...FIRST, sex, top: TOPS.findIndex(t => t[0] === top) }, g = sex ? makeShape(l, full).geometry : makeLikeness(l, full, MINE).body, p = g.attributes.position, name = `${sex} ${top} ${full}`; g.computeBoundingBox(); const b = g.boundingBox; if (g.attributes.aWear) assert.equal(g.attributes.aWear.count, p.count, name); else assert.ok(['tee', 'stripes', 'graphic'].includes(top), name);
    assert.ok(b.max.x - b.min.x < 1.1 && b.max.z - b.min.z < 0.75, `${name} ${b.max.x - b.min.x} ${b.max.z - b.min.z}`); const N = g.attributes.normal; let flat = 0; for (const v of new Set(g.index.array)) if (!(Math.hypot(N.getX(v), N.getY(v), N.getZ(v)) > 0.5)) flat++; assert.ok(flat < 20, `${name}: ${flat} points that face nowhere`); near.push(g.index.count); }
    assert.ok(near[1] <= near[0], `${sex} ${top} ${near}`); }
});
test('a child has every top on its list as well: long sleeves, a collar or a hood where there is one, and the son himself stays as he is', async () => {
  await boot(); await loadParts(); const kid = makeKid('stand', 0.3), was = kid.mesh.geometry, cloth = kid.mats[1], on = l => new Promise((ok, no) => kid.dress(l, ok, no)), body = BODIES.findIndex(b => b[0] === 'kid'), wide = () => { const p = kid.mesh.geometry.attributes.position; let m = 0; for (let i = 0; i < p.count; i++) m = Math.max(m, Math.abs(p.getX(i))); return m; }, count = {};
  for (const sex of [0, 1]) for (const top of rackOf({ ...FIRST, sex, body })) { await on({ ...FIRST, sex, body, top: TOPS.findIndex(t => t[0] === top) }); assert.ok('WORN' in cloth.defines); assert.ok(wide() < 0.24, `${top} ${wide()}`); assert.ok(kid.mesh.geometry.attributes.position.array.every(Number.isFinite), top); count[top] = kid.mesh.geometry.index.count; }
  assert.ok(count.sleeves > count.tee && count.hoodie > count.sleeves && count.polo > count.tee && count.bomber === count.sleeves); await on(null); assert.equal(kid.mesh.geometry, was); assert.ok(!('WORN' in cloth.defines));
});
test('getting dressed and undressed: the father himself comes back exactly', async () => {
  await boot(); const man = makeMan(undefined, true), was = man.mesh.geometry, face = man.head.geometry, joint = man.rig.J.handL.clone(); let done = 0; await new Promise((ok, no) => man.dress({ ...FIRST, sex: 1, body: 5, hair: 9 }, () => ok(done++), no)); assert.equal(done, 1); assert.equal(man.head.visible, true); assert.notEqual(man.mesh.geometry, was); assert.ok(man.tall < 1); assert.equal(idOf(man.look, 'hair'), 'scarf'); poseMan(man, 'celebrate', 1); assert.notEqual(man.head.geometry, face);
  man.dress(null); assert.equal(man.mesh.geometry, was); assert.equal(man.head.geometry, face); assert.equal(man.head.visible, true); assert.equal(man.look, null); assert.equal(man.tall, 1); assert.ok(man.rig.J.handL.distanceTo(joint) < 1e-6);
});
test('men are made from the Father: his faces move, he keeps the rifle hand, and what he wears comes and goes', async () => {
  await boot(); const man = makeMan(undefined, true), was = man.head.geometry, on = l => new Promise((ok, no) => man.dress({ ...FIRST, ...l }, ok, no)), worn = () => man.root.children.filter(c => c.name === 'worn').length;
  await on({}); assert.equal(man.head.visible, true); assert.notEqual(man.head.geometry, was); assert.ok(man.rig.cradle); man.wear('joyful'); assert.equal(man.head.morphTargetInfluences.filter(v => v === 1).length, 1); assert.equal(worn(), 1);
  await on({ hair: 3 }); assert.equal(worn(), 1); await on({ hair: 3, glasses: 1 }); assert.equal(worn(), 1); man.dress(null); assert.equal(worn(), 0); assert.equal(man.head.geometry, was);
});
test('bottoms end where they should: shorts show the knee, trousers reach the shoes, a skirt is one piece', async () => {
  await boot(); const from = (id, sex) => { const look = { ...FIRST, sex, legs: LEGS.findIndex(l => l[0] === id) }, g = sex ? makeShape(look).geometry : makeLikeness(look, true, MINE).more, p = g.attributes.position, part = g.attributes.aPart.array; let lo = 9; for (let i = 0; i < p.count; i++) if (part[i] === 5) lo = Math.min(lo, p.getY(i)); g.dispose(); return lo; };
  for (const sex of [0, 1]) for (const id of FOR.legs[sex]) { const y = from(id, sex), short = ['shorts', 'board', 'bike'].includes(id); assert.ok(short ? y > 0.49 && y < 0.6 : ['cargoshorts', 'culottes', 'midi'].includes(id) ? y > 0.28 && y < 0.5 : y > 0.02 && y < 0.23, `${id} ${y}`); }
});
test('a man that a player made stands joint for joint as the Father does', async () => {
  await boot(); const dad = makeMan(undefined, true), man = makeMan(undefined, true); await new Promise((ok, no) => man.dress({ ...FIRST }, ok, no)); for (const m of [dad, man]) { m.walk(0, 0); poseMan(m, 'idle', 0); m.root.updateMatrixWorld(true); }
  for (const b in dad.bones) { const [p, q] = [dad, man].map(m => m.bones[b].matrixWorld.elements); for (let i = 0; i < 16; i++) assert.ok(Math.abs(p[i] - q[i]) < 1e-6, b); }
});
const KID = { ...FIRST, body: BODIES.findIndex(b => b[0] === 'kid') };
test('a child is made from the son: every haircut and piece of clothing, standing and on the kick scooter, and the son comes back exactly', async () => {
  await boot(); for (const pose of ['stand', 'ride']) { const kid = makeKid(pose, 0.3), was = kid.mesh.geometry, skin = kid.head.material, worn = () => kid.head.children.filter(c => c.name === 'worn'), on = l => new Promise((ok, no) => kid.dress({ ...KID, ...l }, ok, no));
    for (const part of ['hair', 'top', 'legs', 'shoes', 'glasses', 'skin']) for (let i = 0; i < FIELDS[part].length; i++) { await on({ [part]: i }); assert.ok(isChild(kid.look)); for (const g of [kid.mesh.geometry, ...worn().map(m => m.geometry)]) { const { position: p, color: c } = g.attributes; assert.equal(p.count, c.count); let top = 0; for (const v of g.index.array) top = Math.max(top, v); assert.ok(top < p.count); for (let v = 0; v < p.array.length; v++) assert.ok(Number.isFinite(p.array[v]) && Math.abs(p.array[v]) < 1.3, `${part} ${i}`); } }
    await on({ hair: 3, glasses: 1 }); assert.equal(worn().length, 2); kid.dress(null); assert.equal(worn().length, 0); assert.equal(kid.mesh.geometry, was); assert.equal(kid.head.material, skin); assert.equal(kid.look, null); kid.dress(FIRST); assert.equal(kid.look, null); }
});
test('a child has no beard and no backpack, also by chance', () => { assert.deepEqual(read(write(KID)), KID); let seen = 0; for (let i = 0; i < 400; i++) { const o = surprise(Math.random, i % 2); if (isChild(o)) { seen++; assert.ok(!o.beard && !o.pack); } } assert.ok(seen); });
test('a woman has a head of her own: twelve faces that move it, a bun that is part of it and goes with another haircut, and the same neck under every collar', async () => {
  await boot(); const man = makeMan(undefined, true), on = l => new Promise((ok, no) => man.dress({ ...FIRST, sex: 1, ...l }, ok, no)), bun = HAIR.findIndex(h => h[0] === 'bun'), long = HAIR.findIndex(h => h[0] === 'long'), top = id => TOPS.findIndex(t => t[0] === id);
  await on({ hair: bun }); const own = man.head.geometry, count = own.index.count; for (const k of ['joyful', 'asleep', 'sad']) { man.wear(k); assert.equal(man.head.morphTargetInfluences.filter(v => v === 1).length, 1, k); } man.wear('neutral'); assert.ok(own.attributes.position.array.every(Number.isFinite));
  const box = new THREE.Box3().setFromBufferAttribute(own.attributes.position); assert.ok(box.max.y > 1.7 && box.max.y < 1.9 && box.min.y > 1.35 && box.max.x < 0.13, JSON.stringify(box));
  await on({ hair: long }); assert.ok(man.head.geometry.index.count < count); for (const id of ['singlet', 'vneck', 'hoodie']) { await on({ hair: bun, top: top(id) }); assert.equal(man.head.geometry.index.count, count); }
});
test('turned to female before anything was chosen, she wears what is on the sheet; what was chosen stays', () => { assert.ok(unchosen(FIRST)); for (const k of ['skin', 'top', 'legs']) assert.ok(!unchosen({ ...FIRST, [k]: 1 }), k); assert.equal(idOf({ ...FIRST, ...WOMAN, sex: 1 }, 'legs'), 'yoga'); assert.ok(wornBy({ ...FIRST, sex: 1 }, 'legs').includes('yoga')); });
