// The last step of the world: every corner lot and road corner of The Grove as in the photos of a real one, then the homes of data/custom.json.
// Run it again after every build of the world, or after changing custom.json: it is safe to repeat.
import { placeBikes } from './bikes.mjs';
import { readFileSync, writeFileSync } from 'node:fs';
import { RoadIndex, boxesOverlap, closestOnSegment, forward, headingOf, inPolygon, right } from '../src/geo.js';
const read = f => JSON.parse(readFileSync(f)), W = read('data/world.json'), GROVE = read('data/grove.json'), { homes } = read('data/custom.json'), numbers = read('data/house-numbers.json').homes, r1 = n => Math.round(n * 10) / 10, r2 = n => Math.round(n * 100) / 100, r3 = n => Math.round(n * 1000) / 1000;
const frame = ([, x, z, h]) => { const [rx, rz] = right(h), [fx, fz] = forward(h); return { at: ([u, v]) => [x + rx * u + fx * v, z + rz * u + fz * v], local: (a, b) => [(a - x) * rx + (b - z) * rz, (a - x) * fx + (b - z) * fz] }; }; // u to the right when you look out of the front door, v towards the street
const near = (a, b, d) => Math.hypot(a[0] - b[0], a[1] - b[1]) < d, ours = W.houses.filter(h => h[0] === 3);
W.trees = W.trees.filter(t => !t[5]); W.lamps = W.lamps.filter(l => !l[3]); W.items = []; W.fence = W.fence.filter(f => !f[5]).map(f => f.slice(0, 4)); // a 1 at the end of a tree: added here

// ---- corner lots: a porch open to the lawn, and a mesh fence with its outer corner cut off ----
for (const h of ours) h[6] &= ~1920;
for (const g of W.gardens) {
  const own = ours.find(h => { const [u, v] = frame(h).local(g.x, g.z); return Math.abs(v) < 2 && Math.abs(Math.abs(u) - h[4] / 2 - g.w / 2) < 0.6; }), { at, local } = frame(own), [u] = local(g.x, g.z), s = Math.sign(u), v = own[6] |= 128, lawn = s * (v & 1 ? -1 : 1), k = own[4] / 7, pine = v & 16;
  const out = Math.abs(u) + g.w / 2, cut = Math.min(3.7, g.w * 0.45), yard = (pine ? 2.65 : 2.45) * lawn * k; // on the side of the lawn the mesh runs on behind the yard, up to its gate
  g.p = [[3.5 * k, 8.1], [out - cut, 8.1], [out, 8.1 - cut], [out, -9.83], [yard + 0.45 * k, -9.83]].map(([a, b]) => at([a * s, b]).map(r2));
}
// ---- the homes that were changed one by one ----
for (const [no, c] of Object.entries(homes)) {
  const house = W.houses[numbers.find(h => h.no === +no).index], { at } = frame(house), h = house[3];
  if (c.bare) house[6] |= 256;
  for (const g of W.gardens) if (c.villa) delete g.villa; if (c.villa) house[6] = (house[6] | 1024) & ~64; // renovated: see src/villa.js
  if (c.fence) { const [mx, mz] = at([c.fence[1][0] / 2, 0]), g = W.gardens.reduce((a, b) => near([a.x, a.z], [mx, mz], Math.hypot(b.x - mx, b.z - mz)) ? a : b); g.p = c.fence.map(q => at(q).map(r2)); if (c.villa) g.villa = 1; }
  const gone = [...c.clear ?? [], ...c.trees ?? []].map(at); W.trees = W.trees.filter(t => t[0] !== 3 || !gone.some(q => near([t[1], t[2]], q, 1.2)));
  for (const [u, v, s] of c.trees ?? []) W.trees.push([3, ...at([u, v]).map(r1), s, r3(h), 1]);
  for (const [from, to] of c.lamps ?? []) { const l = W.lamps.find(q => near(q, at(from), 1)); if (l) [l[0], l[1]] = at(to).map(r1); }
  for (const [kind, u, v, turn] of c.items ?? []) W.items.push([kind, ...at([u, v]).map(r2), r3(h + turn * Math.PI / 180)]);
}
// ---- the way in, from a film of the real drive: data/drive.json ----
{
  const D = read('data/drive.json'), rad = Math.PI / 180, home = no => W.houses[numbers.find(h => h.no === +no).index], spot = (on, a, b) => { // [x, z, heading] of a place on a line, at a home, or on the map
    if (on === 'xy') return [a, b, 0]; if (on[0] === '#') { const h = home(on.slice(1)); return [...frame(h).at([a, b]), h[3]]; } const [[x0, z0], [x1, z1]] = D.lines[on], l = Math.hypot(x1 - x0, z1 - z0), dx = (x1 - x0) / l, dz = (z1 - z0) / l; return [x0 + dx * a - dz * b, z0 + dz * a + dx * b, headingOf(dx, dz)];
  }, near2 = (q, x, z, d = 1) => Math.hypot(q[0] - x, q[1] - z) < d;
  for (const r of W.roads) { delete r.kerb; if (r.k === 'street' && (r.o || near2(r.p.at(-1), ...D.lines.in[0]))) r.kerb = 1; } // grass up to the kerb, no pavement
  W.way = D.lines.drive; W.lamps = W.lamps.filter(l => !D.lamps.gone.some(q => near2(l, ...q)));
  for (const [from, on, a, b] of D.lamps.moved) { const l = W.lamps.find(l => near2(l, ...from)); if (l) { const [x, z, h] = spot(on, a, b); l.splice(0, 3, r1(x), r1(z), r3(h + Math.PI)); } }
  for (const [on, a, b, turn] of D.lamps.added) { const [x, z, h] = spot(on, a, b); W.lamps.push([r1(x), r1(z), r3(h + turn * rad), 1]); } for (const [x, z, h] of D.lamps.double) W.lamps.push([x, z, h, 2]);
  for (const [on, a, b, c, d] of D.clear) W.trees = W.trees.filter(t => { if (t[0] !== 3) return true; if (on === 'xy') return !near2([t[1], t[2]], a, b); const [x0, z0, h] = spot(on, 0, 0), [fx, fz] = forward(h), [rx, rz] = right(h), u = (t[1] - x0) * fx + (t[2] - z0) * fz, v = (t[1] - x0) * rx + (t[2] - z0) * rz; return !(u > a && u < a + c && v > 3.3 && v < d); });
  for (const [on, a, b, s] of D.trees) { const [x, z, h] = spot(on, a, b); W.trees.push([5, r1(x), r1(z), s, r3(h), 1]); }
  W.props = D.items.map(([kind, on, a, b, turn]) => { const [x, z, h] = spot(on, a, b); return [kind, r2(x), r2(z), r3(h + turn * rad)]; }); W.items.push(...W.props.filter(q => q[0] === 'cabinet')); W.props = W.props.filter(q => q[0] !== 'cabinet');
  for (let i = 1; i < D.hoarding.length; i++) { const [[ax, az], [bx, bz]] = [D.hoarding[i - 1], D.hoarding[i]], n = Math.round(Math.hypot(bx - ax, bz - az) / 2.44); for (let k = 0; k < n; k++) { const t = (k + 0.5) / n; W.props.push(['hoarding', r2(ax + (bx - ax) * t), r2(az + (bz - az) * t), r3(Math.atan2(bz - az, bx - ax))]); } }
  W.parked = D.parked.map(([kind, on, a, b, turn, tint]) => { const [x, z, h] = spot(on, a, b); return [kind, r2(x), r2(z), r3(h + turn * rad), tint]; }); W.marks = D.marks.map(([kind, on, a, b, turn, side]) => { const [x, z, h] = spot(on, a, b); return [kind, r2(x), r2(z), r3(h + turn * rad), side ?? 1]; });
  for (const no of D.empty) home(no)[6] |= 512; W.looks = Object.fromEntries(Object.entries(D.looks).map(([no, look]) => [W.houses.indexOf(home(no)), look]));
  for (const g of W.gardens) delete g.wall; for (const [kind, no, from, to] of D.walls) { const h = home(no), g = W.gardens.reduce((a, b) => near2([a.x, a.z], h[1], h[2], Math.hypot(b.x - h[1], b.z - h[2])) ? a : b); g.wall = [kind, from, to]; } // from which corner of the fence to which
}
// ---- the basketball court and what stands around it, from a film taken from the bench: data/park.json ----
{
  const K = read('data/park.json'), rad = Math.PI / 180, C = W.court = K.court, { at, local } = frame([, C.x, C.z, C.h]), home = no => W.houses[numbers.find(h => h.no === +no).index], within = (x, z) => inPolygon(x, z, W.mound.p);
  const r2s = p => p.map(q => q.map(r2)), bend = (p, shut) => { const n = p.length, o = [], g = i => shut ? p[(i + n) % n] : p[Math.max(0, Math.min(n - 1, i))]; for (let i = 0; i < (shut ? n : n - 1); i++) for (let k = 0; k < 6; k++) { const t = k / 6, [a, b, c, d] = [g(i - 1), g(i), g(i + 1), g(i + 2)]; o.push([0, 1].map(j => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3))); } return r2s(shut ? o : [...o, p.at(-1)]); }; // a smooth line through the points
  const Y = K.play; W.park = { paved: K.paved, paths: K.paths.map(([p, w, smooth]) => [smooth ? bend(p) : p, w]), rubber: K.rubber, gym: K.gym, pebbles: K.pebbles, strips: K.strips.map(([p, w]) => [bend(p), w]), play: { edge: bend(Y.edge, true), blue: bend(Y.blue, true), clay: Y.clay.map(p => bend(p, true)), bands: Y.bands.map(([p, w]) => [bend(p), w]), rings: Y.rings, worn: Y.worn }, stains: K.stains, worn: K.worn }; { const E = K.entry, on = p => p.map(q => at(q).map(r2)), beds = E.beds.map(([kind, p, w]) => [kind, on(p), w]), bollards = on(E.bollards); W.park.entry = { path: on(E.path), strip: on(E.strip), bollards, beds, posts: [...bollards.map(p => [...p, 0.16]), ...beds.flatMap(([, [a, b], w]) => [0, 0.5, 1].map(t => [r2(a[0] + (b[0] - a[0]) * t), r2(a[1] + (b[1] - a[1]) * t), r2(w * 0.42)]))] }; } /* the way in from the lane, like the small park's */ W.trees = W.trees.filter(t => t[0] < 4 || !within(t[1], t[2])); W.props = W.props.filter(q => !(K.replaces.includes(q[0]) && (within(q[1], q[2]) || q[0] === 'flood')));
  for (const [kind, u, v, s] of K.trees) { const [x, z] = at([u, v]); W.trees.push([{ round: 5, tall: 6, bare: 7 }[kind], r1(x), r1(z), s, r3(C.h + u), 1]); if (kind !== 'round') W.props.push(['mulch', r2(x), r2(z), r3(u)]); }
  for (const [kind, ...q] of K.items) { const big = q[3 + (typeof q[0] === 'string')], h = q[0][0] === '#' ? home(q[0].slice(1)) : null, [x, z] = h ? frame(h).at([q[1], q[2]]) : q[0] === 'xy' ? [q[1], q[2]] : at([q[0], q[1]]), turn = (h?.[3] ?? C.h) + q[typeof q[0] === 'string' ? 3 : 2] * rad; (kind === 'stop' ? W.items : W.props).push([kind, r2(x), r2(z), r3(turn), ...big ? [big] : []]); }
  const row = (kind, a, b, piece) => { const [p, q] = [at(a), at(b)], n = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / piece)), h = Math.atan2(q[1] - p[1], q[0] - p[0]); for (let k = 0; k < n; k++) { const t = (k + 0.5) / n; W.props.push([kind, r2(p[0] + (q[0] - p[0]) * t), r2(p[1] + (q[1] - p[1]) * t), r3(h)]); } };
  for (const no of K.corner) home(no)[6] &= ~2; for (const [no, look] of Object.entries(K.looks)) { const n = W.houses.indexOf(home(no)); W.looks[n] = Object.fromEntries(Object.entries({ ...W.looks[n], ...look }).filter(([, v]) => v !== null)); } // the fronts in the film; null takes away what an earlier film showed
  for (const [kind, a, b, piece = 2] of K.rows) row(kind, a, b, piece); for (const [a, b] of K.tape) row('tapeRed', a, b, 5);
}
let bare = () => false; // where no tree may stand
// ---- the almost dry river, and the corner beside home 132, from photos and a short film: data/river.json ----
{
  const K = read('data/river.json'), rad = Math.PI / 180, home = no => W.houses[numbers.find(h => h.no === +no).index], spot = (on, a, b) => { if (on === 'xy') return [a, b, 0]; const [[x0, z0], [x1, z1]] = K.lines[on], l = Math.hypot(x1 - x0, z1 - z0), dx = (x1 - x0) / l, dz = (z1 - z0) / l; return [x0 + dx * a - dz * b, z0 + dz * a + dx * b, headingOf(dx, dz)]; };
  W.river = { deep: K.deep, bank: K.bank, flat: K.flat, beds: K.beds };
  for (const r of W.roads) if (r.k === 'street' && K.kerbs.some(q => near(r.p[0], q, 1))) r.kerb = 1;
  const way = (x, z, [ax, az, bx, bz]) => { const c = closestOnSegment(x, z, ax, az, bx, bz); return Math.hypot(x - c.x, z - c.z); }, runs = [];
  for (const { kind, p } of K.fence) for (let i = 1; i < p.length; i++) { const [[ax, az], [bx, bz]] = [p[i - 1], p[i]], l = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(l / 2.5)), h = r3(Math.atan2(bz - az, bx - ax)); runs.push([ax, az, bx, bz]); for (let k = 0; k < n; k++) { const t = (k + 0.5) / n; W.fence.push([r2(ax + (bx - ax) * t), r2(az + (bz - az) * t), h, r3(l / n), kind, 1]); } }
  for (const f of W.fence) if (!f[5] && K.edge.near.some(([x, z, r]) => near(f, [x, z], r))) f[4] = K.edge.kind;
  bare = (x, z) => runs.some(r => way(x, z, r) < 0.95) || K.clear.some(([on, a, b, c, d]) => { if (on === 'xy') return near([x, z], [a, b], c); const [x0, z0, h] = spot(on, 0, 0), [fx, fz] = forward(h), [rx, rz] = right(h), u = (x - x0) * fx + (z - z0) * fz, v = (x - x0) * rx + (z - z0) * rz; return u > a && u < b && v > c && v < d; }); W.trees = W.trees.filter(([t, x, z]) => t > 3 || !bare(x, z));
  for (const [kind, on, a, b, turn] of K.items) { const [x, z, h] = spot(on, a, b); (['marker', 'cover'].includes(kind) ? W.items : W.props).push([kind, r2(x), r2(z), r3(h + turn * rad)]); }
  for (const [kind, on, a, b, s] of K.trees) { const [x, z, h] = spot(on, a, b); W.trees.push([{ round: 5, tall: 6, bare: 7 }[kind], r1(x), r1(z), s, r3(h + a), 1]); }
  for (const [on, a, b, turn] of K.lamps) { const h = home(on.slice(1)), [x, z] = frame(h).at([a, b]); W.lamps.push([r1(x), r1(z), r3(h[3] + turn * rad), 1]); }
  for (const [kind, on, a, b, turn, side] of K.marks) { const [x, z, h] = spot(on, a, b); W.marks.push([kind, r2(x), r2(z), r3(h + turn * rad), side]); }
  W.hills = W.hills.filter(h => !h.more).map(({ top, p }, i) => K.hills.bare[i] ? { top: K.hills.bare[i], p, bare: 1 } : { top, p }); for (const h of K.hills.more) { W.hills.push({ ...h, more: 1 }); W.trees = W.trees.filter(t => !inPolygon(t[1], t[2], h.p)); }
  for (const [no, c] of Object.entries(homes)) { const h = home(no), { at } = frame(h); if (c.wall) { const g = W.gardens.reduce((a, b) => near([a.x, a.z], [h[1], h[2]], Math.hypot(b.x - h[1], b.z - h[2])) ? a : b); g.wall = [c.wall, 0, g.p.length - 1]; } for (const [kind, u, v, turn, s] of c.kit ?? []) W.props.push([kind, ...at([u, v]).map(r2), r3(h[3] + turn * rad), ...s ? [s] : []]); }
}
// ---- the verges: a stop sign where a road ends, one electricity cabinet a road, and smaller things here and there ----
let seed = 313; const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const roads = new RoadIndex(W.roads), streets = GROVE.streets.filter(r => r.k === 'street'), done = [...W.items.map(q => [q[1], q[2]]), ...Object.entries(homes).flatMap(([no, c]) => (c.empty ?? []).map(frame(W.houses[numbers.find(h => h.no === +no).index]).at))], fenced = W.gardens.flatMap(g => g.p.slice(1).map((q, i) => [...g.p[i], ...q]));
const toSegment = (x, z, [ax, az, bx, bz]) => { const c = closestOnSegment(x, z, ax, az, bx, bz); return Math.hypot(x - c.x, z - c.z); };
const driveway = (x, z) => ours.some(h => { if (Math.hypot(h[1] - x, h[2] - z) > 24) return false; const [u, v] = frame(h).local(x, z); return Math.abs(u) < h[4] / 2 + 0.3 && v > -11 && v < 19; });
const free = (x, z, r, edge, trees = true) => inPolygon(x, z, W.outline) && (roads.nearest(x, z, 20)?.edge ?? 9) > edge && !driveway(x, z) && !fenced.some(f => toSegment(x, z, f) < r + 0.3) && !W.gardens.some(g => inPolygon(x, z, g.p)) && !W.fence.some(f => near([x, z], f, r + 1.3)) && !W.lamps.some(l => near([x, z], l, r + 0.5)) && !W.items.some(q => near([x, z], [q[1], q[2]], r + 1)) && !W.props.some(q => near([x, z], [q[1], q[2]], r + 1.3)) && !W.substations.some(b => near([x, z], [b.x, b.z], 7))
  && !(trees && W.trees.some(t => near([x, z], [t[1], t[2]], r + 0.9))) && !W.areas.water.some(p => inPolygon(x, z, p)) && !boxesOverlap({ x, z, h: 0, w: 1, d: 1 }, W.court) && Math.hypot(x - W.grove.x, z - W.grove.z) > 14 && !done.some(q => near([x, z], q, 9));
const along = s => { const out = []; let run = 0; for (let i = 1; i < s.p.length; i++) { const [ax, az] = s.p[i - 1], [bx, bz] = s.p[i], l = Math.hypot(bx - ax, bz - az); out.push({ ax, az, dx: (bx - ax) / l, dz: (bz - az) / l, l, run }); run += l; } return (d, off) => { const q = out.findLast(q => q.run <= d) ?? out[0], t = Math.min(d - q.run, q.l); return { x: q.ax + q.dx * t - q.dz * off, z: q.az + q.dz * t + q.dx * off, h: headingOf(q.dx, q.dz), long: run }; }; }; // off: to the right of the way
const put = (kind, x, z, h) => W.items.push([kind, r2(x), r2(z), r3(h)]), count = {}, missed = [], ends = [];
for (const [n, s] of streets.entries()) { // where a road runs into another one, or crosses it
  const walk = along(s), { long } = walk(0, 0);
  for (let d = 0; d <= long; d += 0.5) { const p = walk(d, 0); for (const [m, o] of streets.entries()) { if (m === n) continue; const gap = Math.min(...o.p.slice(1).map((q, i) => toSegment(p.x, p.z, [...o.p[i], ...q]))); if (gap > 3.6) continue;
    const old = ends.find(e => e.n === n && e.m === m && Math.abs(e.d - d) < 12); if (!old) ends.push({ n, m, d, gap }); else if (gap < old.gap) Object.assign(old, { d, gap }); } }
}
const tip = e => e.d < 6 || e.d > along(streets[e.n])(0, 0).long - 6;
for (const e of ends) { const back = ends.find(q => q.n === e.m && q.m === e.n && near(Object.values(along(streets[q.n])(q.d, 0)), Object.values(along(streets[e.n])(e.d, 0)), 12)); // the other road at the same corner
  if (!tip(e) && back && tip(back)) continue; if (tip(e) === (back ? tip(back) : false) && along(streets[e.n])(0, 0).long > along(streets[e.m])(0, 0).long) continue; // the smaller road gives way
  const s = streets[e.n], o = streets[e.m], walk = along(s), { long } = walk(0, 0);
  for (const way of [1, -1]) { // riding towards the junction, one way and the other; the sign stands on the left
    if ((way > 0 ? e.d : long - e.d) < 12) continue; let spot = null;
    for (const before of [3.3, 4, 5, 6, 7.5, 9, 11, 13]) { for (const side of [2.45, 2.9, 2.1, 1.85]) { const p = walk(e.d - way * (o.w / 2 + before), -way * (s.w / 2 + side)); if (free(p.x, p.z, 0.1, 1.8, false)) { spot = p; break; } } if (spot) break; }
    const made = W.items.some(q => q[0] === 'stop' && near([q[1], q[2]], Object.values(walk(e.d - way * 7, -way * 5.5)), 7)); if (!spot) { if (!made) missed.push([e.n, e.m, way]); continue; }
    W.trees = W.trees.filter(t => t[0] !== 3 || t[5] || !near([t[1], t[2]], [spot.x, spot.z], 1.6)); const h = spot.h + (way > 0 ? Math.PI : 0); put('stop', spot.x, spot.z, h);
    if (rnd() < 0.7) for (const k of [2.6, 5.2]) { const q = walk(e.d - way * (o.w / 2 + 3.3 + k), -way * (s.w / 2 + 2.4)); if (free(q.x, q.z, 0.2, 1.9)) put('marker', q.x, q.z, h); }
  }
}
const scatter = (s, kind, tries, side, r, edge, turn = () => 0) => { const walk = along(s), { long } = walk(0, 0); for (let i = 0; i < tries; i++) { const d = 6 + rnd() * (long - 12), w = rnd() < 0.5 ? 1 : -1, p = walk(d, w * (s.w / 2 + side)); if (!free(p.x, p.z, r, edge)) continue; put(kind, p.x, p.z, p.h + turn(w)); return true; } return false; };
for (const s of streets) { const { long } = along(s)(0, 0); if (long < 40) continue;
  const has = W.items.some(q => q[0] === 'cabinet' && s.p.slice(1).some((e, i) => toSegment(q[1], q[2], [...s.p[i], ...e]) < 8)); if (!has && !scatter(s, 'cabinet', 400, 2.9, 0.6, 2, w => w * Math.PI / 2 + Math.PI)) missed.push('cabinet ' + streets.indexOf(s));
  if (rnd() < 0.75) scatter(s, 'planter', 150, 2.9, 0.5, 2);
  const walk = along(s); for (let d = 14 + rnd() * 20; d < long - 8; d += 32 + rnd() * 30) { const w = rnd() < 0.5 ? 1 : -1, p = walk(d, w * (s.w / 2 + 0.55)); if (inPolygon(p.x, p.z, W.outline) && (roads.nearest(p.x, p.z, 20)?.edge ?? 9) > 0.4 && !done.some(q => near([p.x, p.z], q, 9))) put('cover', p.x, p.z, p.h); }
  for (let i = 0; i < long * 2; i++) { const w = rnd() < 0.5 ? 1 : -1, p = walk(rnd() * long, w * (s.w / 2 + 2.3 + rnd() * 0.9)); if (free(p.x, p.z, 0.5, 2) && !bare(p.x, p.z) && !W.way.slice(1).some((q, i) => toSegment(p.x, p.z, [...W.way[i], ...q]) < 9) && !W.trees.some(t => near([p.x, p.z], [t[1], t[2]], 5.2)) && !W.garden.posts.some(q => near([p.x, p.z], q, 1.5))) W.trees.push([3, r1(p.x), r1(p.z), r3(0.86 + rnd() * 0.28), r3(p.h), 1]); } // more young trees, each tied to its wooden frame
}
for (const [kind] of W.items) count[kind] = (count[kind] ?? 0) + 1;
delete W.bikes; const bikes = placeBikes(W);
writeFileSync('data/world.json', JSON.stringify(W)); console.log({ bikes, cornerLots: W.gardens.length, changed: Object.keys(homes).length, ...count, trees: W.trees.filter(t => t[5]).length, missed });
