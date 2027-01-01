import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { homeAt, houseNo, rowsOf } from '../src/bigmap.js'; import { allCars, KINDS, streetCars } from '../src/cars.js'; import { boxesOverlap, toLocal } from '../src/geo.js'; import { townSolids } from '../src/ride.js'; import { moundOf } from '../src/mound.js';
const read = f => JSON.parse(readFileSync(new URL('../data/' + f, import.meta.url))), W = read('world.json'), { homes } = read('house-numbers.json');

test('the big map labels every row once, from its first to its last house', () => { const rows = rowsOf(homes); assert.equal(rows.flat().length, 471); assert.equal(rows[0][0].no, 1); assert.equal(rows.at(-1).at(-1).no, 471); assert.ok(rows.every(r => r.length >= 5 && r.at(-1).no - r[0].no === r.length - 1)); });
test('a house is found by its number, with or without #', () => { for (const t of ['42', '#42', ' # 42 ']) assert.equal(houseNo(t, homes).no, 42); for (const t of ['', '0', '472', 'x', '4.2']) assert.equal(houseNo(t, homes), undefined); });
test('a click on a house gives that house, a click on the road none', () => { for (const h of homes) assert.equal(homeAt(h.x, h.z, homes, W)?.no, h.no); assert.equal(homeAt(133, -1100, homes, W), undefined); });
test('no car in the street stands inside a house, a yard, a wall or a fence', () => { const S = townSolids(W); for (const c of streetCars(W)) for (const b of S.boxes.near(c.x, c.z, 4)) if (!S.cars.includes(b)) assert.ok(!boxesOverlap(c, b), `${c.kind} at ${c.x}, ${c.z}`); });
test('the way in to the main park is open, from the lane and up the stairs', () => {
  const S = townSolids(W), E = W.park.entry, hill = moundOf(W.mound), open = (a, b, r = 0.3) => { for (let i = 0; i <= 60; i++) { const s = { x: a[0] + (b[0] - a[0]) * i / 60, z: a[1] + (b[1] - a[1]) * i / 60, h: 0, v: 0, hit: 0, clear: 9 }, x = s.x, z = s.z; S.resolve(s, r, true); assert.ok(Math.hypot(s.x - x, s.z - z) < 0.01, `blocked at ${x.toFixed(1)}, ${z.toFixed(1)}`); } };
  open(...E.path); const [, x, z] = W.props.find(p => p[0] === 'steps'), C = W.court, [u, v] = toLocal(x, z, C); assert.ok(Math.abs(u + 4.8) < 0.3 && v > 40, `${u} ${v}`); const top = W.park.paths[0][0]; assert.ok(Math.abs(top[0][0] - top[1][0]) < 0.01); assert.ok(hill.at(x, z) < 0.05);
});
