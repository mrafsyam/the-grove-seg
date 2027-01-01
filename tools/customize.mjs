// Puts the changes of data/custom.json into data/world.json. Run it again after every build of the world: it is safe to repeat.
import { readFileSync, writeFileSync } from 'node:fs';
import { forward, right } from '../src/geo.js';
const read = f => JSON.parse(readFileSync(f)), W = read('data/world.json'), { homes } = read('data/custom.json'), numbers = read('data/house-numbers.json').homes, r1 = n => Math.round(n * 10) / 10, r2 = n => Math.round(n * 100) / 100, r3 = n => Math.round(n * 1000) / 1000;
W.items = [];
for (const [no, c] of Object.entries(homes)) {
  const house = W.houses[numbers.find(h => h.no === +no).index], [, x, z, h] = house, [rx, rz] = right(h), [fx, fz] = forward(h), at = ([u, v]) => [x + rx * u + fx * v, z + rz * u + fz * v], near = (a, b, d) => Math.hypot(a[0] - b[0], a[1] - b[1]) < d;
  if (c.open) house[6] |= 128;
  if (c.fence) { const [mx, mz] = at([c.fence[1][0] / 2, 0]), g = W.gardens.reduce((a, b) => near([a.x, a.z], [mx, mz], Math.hypot(b.x - mx, b.z - mz)) ? a : b); g.p = c.fence.map(q => at(q).map(r2)); }
  const gone = [...c.clear ?? [], ...c.trees ?? []].map(at); W.trees = W.trees.filter(t => t[0] !== 3 || !gone.some(q => near([t[1], t[2]], q, 1.2)));
  for (const [u, v, s] of c.trees ?? []) W.trees.push([3, ...at([u, v]).map(r1), s, r3(h)]);
  for (const [from, to] of c.lamps ?? []) { const l = W.lamps.find(q => near(q, at(from), 1)); if (l) [l[0], l[1]] = at(to).map(r1); }
  for (const [kind, u, v, turn] of c.items ?? []) W.items.push([kind, ...at([u, v]).map(r2), r3(h + turn * Math.PI / 180)]);
}
writeFileSync('data/world.json', JSON.stringify(W)); console.log(Object.keys(homes).length, 'homes changed,', W.items.length, 'things on the verge');
