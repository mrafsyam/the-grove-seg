// Turns raw OpenStreetMap data into data/world.json: real roads, water and
// landmarks, plus generated houses, shops, trees and lamps placed around them.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { Grid, RoadIndex, boxSegmentDistance, boxesOverlap, corners, headingOf, inPolygon, forward, right } from '../src/geo.js';

const LAT = 1.4912712, LON = 103.5852841; // Setia Eco Garden bus stop
const KEEP = { x0: -1650, z0: -1950, x1: 1450, z1: 1450 }; // roads drawn to here
const PLAY = { x0: -1300, z0: -1640, x1: 1050, z1: 1180 }; // vehicle stays in here
// Fixes from people who know the area live in data/corrections.json, not in this file.
const FIX = JSON.parse(readFileSync('data/corrections.json')), GROVE = JSON.parse(readFileSync('data/grove.json')); // The Grove comes from its site plan
const SEMI = /^Jalan Laman Setia 1\/\d+$/; // estates with paired houses
let seed = 81550;
const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const r1 = n => Math.round(n * 10) / 10, r3 = n => Math.round(n * 1000) / 1000;
const inside = (x, z, b) => x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1;

const nodes = new Map(), ways = new Map();
for (const f of readdirSync('data/osm').filter(f => f.endsWith('.json')))
  for (const e of JSON.parse(readFileSync('data/osm/' + f)).elements) {
    if (e.type === 'node') nodes.set(e.id, [(e.lon - LON) * 111320 * Math.cos(LAT * Math.PI / 180), -(e.lat - LAT) * 110574]);
    else if (e.type === 'way') ways.set(e.id, e);
  }

for (const id of FIX.remove) ways.delete(id);
for (const [id, name] of Object.entries(FIX.names)) if (ways.has(+id)) ways.get(+id).tags.name = name;

// ---- roads ----
const KIND = { primary: ['primary', 8], secondary: ['primary', 8], tertiary: ['main', 7.5], unclassified: ['street', 6], residential: ['street', 6.5],
  primary_link: ['main', 5], tertiary_link: ['main', 5], service: ['lane', 3.6], track: ['track', 3] };
const roads = [], edges = new Map();
const link = (a, b, c, w) => { if (!edges.has(a)) edges.set(a, []); edges.get(a).push([b, c, w]); };
for (const w of ways.values()) {
  const t = w.tags ?? {}, k = KIND[t.highway];
  if (!k) continue;
  const ids = w.nodes.filter(n => nodes.has(n)), one = t.oneway === 'yes';
  for (let i = 1; i < ids.length; i++) {
    const a = nodes.get(ids[i - 1]), b = nodes.get(ids[i]), d = Math.hypot(a[0] - b[0], a[1] - b[1]);
    const cost = d * (k[0] === 'lane' || k[0] === 'track' ? 4 : 1); // back lanes only when nothing else connects
    link(ids[i - 1], ids[i], cost, w);
    if (!one) link(ids[i], ids[i - 1], cost, w);
  }
  let run = [];
  const flush = () => { if (run.length > 1) roads.push({ id: w.id, ...(t.highway === 'unclassified' && { u: 1 }), k: k[0], w: one && k[0] === 'main' ? Math.min(k[1], 7) : k[1], n: t.name ?? '', o: one ? 1 : 0, p: run }); run = []; };
  for (const id of ids) { const p = nodes.get(id); if (inside(...p, KEEP)) run.push(p.map(r1)); else flush(); }
  flush();
}
for (const r of GROVE.streets) roads.push({ ...r, o: 0, g: 1 });
{ // The Grove's back lanes: tarred, between rows that stand back to back, from the street at one end to the street at the other.
  const [ux, uz] = right(GROVE.turn), [bx, bz] = forward(GROVE.turn + Math.PI), U = ([x, z]) => x * ux + z * uz, V = ([x, z]) => x * bx + z * bz, at = (u, v) => [r1(u * ux + v * bx), r1(u * uz + v * bz)];
  for (const v0 of GROVE.rows.filter(r => r.faces === 'north').map(r => V(r.from)).sort((a, b) => a - b).filter((v, i, all) => !i || v - all[i - 1] > 3)) {
    const rows = GROVE.rows.filter(r => Math.abs(V(r.from) - v0 - (r.faces === 'north' ? 0 : 25.7)) < 3); if (!rows.some(r => r.faces === 'south')) continue; const mean = f => { const q = rows.filter(r => r.faces === f).map(r => V(r.from)); return q.reduce((a, b) => a + b) / q.length; }, v = (mean('north') + mean('south')) / 2;
    const cross = GROVE.streets.flatMap(s => s.p.slice(1).flatMap((q, i) => { const a = V(s.p[i]), b = V(q); return (a - v) * (b - v) < 0 ? [U(s.p[i]) + (U(q) - U(s.p[i])) * (v - a) / (b - a)] : []; }));
    // rows split by a street or a passage are joined; where no street is near, the lane ends with the last home
    const spans = rows.map(r => { const w = Math.abs(U(r.to) - U(r.from)) / (r.n - 1) / 2, e = [U(r.from), U(r.to)]; return [Math.min(...e) - w, Math.max(...e) + w]; }).sort((a, b) => a[0] - b[0]), joined = []; for (const q of spans) { const l = joined.at(-1); if (l && q[0] < l[1] + 24) l[1] = Math.max(l[1], q[1]); else joined.push([...q]); }
    for (const [a, b] of joined) { const lo = cross.filter(u => u < a + 1 && u > a - 34).sort((p, q) => q - p)[0] ?? a - 1, hi = cross.filter(u => u > b - 1 && u < b + 34).sort((p, q) => p - q)[0] ?? b + 1; roads.push({ k: 'lane', w: 5, n: '', o: 0, g: 1, b: 1, p: [at(lo, v), at(hi, v)] }); }
  }
}
for (const r of roads) if (FIX.mercanto.lanes.includes(r.id)) r.w = 4.4;
const index = new RoadIndex(roads);

// ---- areas and real landmarks ----
const poly = w => w.nodes.filter(n => nodes.has(n)).map(n => nodes.get(n).map(r1));
const closed_ = p => [...p, p[0]];
const areas = { bare: [], water: GROVE.canal.map(closed_), park: [...GROVE.parks, ...GROVE.banks].map(closed_), orchard: [], forest: [], shop: [[...FIX.mercanto.outline, FIX.mercanto.outline[0]]] }, marks = {};
const industrial = [];
const centre = p => [p.reduce((s, q) => s + q[0], 0) / p.length, p.reduce((s, q) => s + q[1], 0) / p.length];
for (const w of ways.values()) {
  const t = w.tags ?? {};
  if (w.nodes[0] !== w.nodes.at(-1)) continue;
  const p = poly(w);
  if (p.length < 4 || !p.some(q => inside(...q, KEEP))) continue;
  if (t.natural === 'water' || t.landuse === 'aquaculture') areas.water.push(p);
  else if (t.leisure === 'park') areas.park.push(p);
  else if (t.landuse === 'orchard') areas.orchard.push(p);
  else if (t.landuse === 'forest') areas.forest.push(p);
  else if (t.landuse === 'commercial') areas.shop.push(p);
  if (t.landuse === 'industrial') industrial.push(p);
  if (t.building === 'mosque') marks.mosque = p;
  if (t.name?.startsWith('Tenby')) marks.tenby = p;
  if (t.name?.startsWith('SJK')) marks.sjk = p;
}

// ---- placing things without overlaps ----
const boxes = [], bgrid = new Grid(40);
const place = b => { const c = corners(b), xs = c.map(p => p[0]), zs = c.map(p => p[1]); boxes.push(b); bgrid.add(b, Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)); return b; };
const blocked = [...areas.water, ...areas.park, ...areas.orchard, ...areas.forest, ...areas.bare, ...industrial, marks.tenby, marks.sjk].filter(Boolean);
function roadClear(b, gap) {
  const r = Math.hypot(b.w, b.d) / 2 + 10;
  for (const s of index.grid.near(b.x, b.z, r)) if (boxSegmentDistance(b, s.ax, s.az, s.bx, s.bz) < s.r.w / 2 + (s.r.b ? Math.min(gap, 0.2) : gap)) return false;
  return true;
}
function free(b, gap = 0.6, avoid = blocked) {
  if (!roadClear(b, gap)) return false;
  for (const o of bgrid.near(b.x, b.z, Math.hypot(b.w, b.d) / 2 + 2)) if (boxesOverlap(b, o, 0.05)) return false;
  const pts = [...corners(b), [b.x, b.z]];
  return !avoid.some(p => pts.some(q => inPolygon(...q, p)));
}

// A landmark faces its nearest road and slides away from it until it fits.
function landmark(t, x, z, w, d, avoid = []) {
  const n = index.nearest(x, z, 200, r => r.k !== 'track');
  const base = n ? headingOf(n.x - x, n.z - z) : 0;
  for (let r = 0; r < 80; r += 2) for (let a = 0; a < 12; a++) {
    const b = { t, x: x + Math.cos(a * Math.PI / 6) * r, z: z + Math.sin(a * Math.PI / 6) * r, h: base, w, d };
    if (free(b, 1.5, avoid)) return place(b);
  }
  throw Error('no room for ' + t);
}
const landmarks = [landmark('mosque', ...centre(marks.mosque), 30, 32), landmark('tenby', ...centre(marks.tenby), 74, 34), landmark('sjk', ...centre(marks.sjk), 58, 26)];

const SIGNS = 15, shops = [];
const lotIsShop = (x, z) => areas.shop.some(p => inPolygon(x, z, p));

const inGrove = (x, z) => inPolygon(x, z, GROVE.outline), grove = FIX.grove.gate;
place({ t: 'gate', ...grove, w: 31, d: 7 }); // spans both lanes of the entrance road

// Streets that other streets end against have rows of houses side-on to them, not facing them.
const touching = new Map();
for (const w of ways.values()) if (KIND[w.tags?.highway]?.[0] === 'street') for (const id of new Set(w.nodes)) touching.set(id, (touching.get(id) ?? 0) + 1);
function isSpine(id) {
  if (FIX.noHouses.includes(id)) return true;
  const w = ways.get(id); if (!w) return false;
  const p = poly(w), len = p.reduce((s, q, i) => i ? s + Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0, 0), n = w.nodes.filter(i => touching.get(i) > 1).length;
  return n >= 3 && len / n < 70;
}

// Mercanto: two back-to-back rows of shoplots and two drive-through cafes, between its real lanes.
const MC = FIX.mercanto, cafes = [];
for (const c of MC.cafes) { const b = { t: 'cafe', ...c }; if (!free(b, 0.3, [])) throw Error('cafe does not fit'); cafes.push(place(b)); }
for (const side of [1, -1]) for (let i = 0; i < MC.shops.n; i++) {
  const [fx, fz] = forward(MC.shops.h), [rx, rz] = right(MC.shops.h), u = (i - (MC.shops.n - 1) / 2) * 6.6, b = { t: 'shop', x: MC.shops.x + rx * u + fx * 6 * side, z: MC.shops.z + rz * u + fz * 6 * side, h: MC.shops.h + (side < 0 ? Math.PI : 0), w: 6.6, d: 11.8 };
  if (!free(b, 0.3, [])) throw Error('Mercanto shop does not fit'); b.s = (shops.length * 4 + 1) % SIGNS; shops.push(place(b));
}

// The Grove: every home on the site plan, in whole rows, with a finished wall and a fenced lawn at the ends.
const houses = [], gardens = [], DEEP = 17, backGate = q => { const v = Math.sin(q * 12.9898) * 43758.5453; return v - Math.floor(v) < 0.6; }; // about six in ten homes have a gate from the yard to the back lane
for (const row of GROVE.rows) {
  const [ax, az] = row.from, [bx, bz] = row.to, wide = Math.hypot(bx - ax, bz - az) / (row.n - 1), north = row.faces === 'north', h = GROVE.turn + (north ? 0 : Math.PI), style = Math.floor(Math.abs(ax * 7 + az * 3)) % 2, line = [];
  for (let i = 0; i < row.n; i++) { const t = i / (row.n - 1), b = { t: 'link', x: ax + (bx - ax) * t, z: az + (bz - az) * t, h, w: Math.floor(wide * 100) / 100, d: DEEP, v: i % 2 + (row.plan === 'Maple' ? 2 * style : row.plan === 'Pine B' ? 48 : 16) + (backGate(ax + bx * 3 + i * 17.3) ? 64 : 0) }; if (!roadClear(b, 0.4)) throw Error(`a home stands on a street at ${r1(b.x)},${r1(b.z)}`); line.push(b); }
  for (const [b, west, spare] of [[line[0], true, row.ends[0]], [line.at(-1), false, row.ends[1]]]) { // spare: lawn left over on a corner lot
    const side = west === north ? -1 : 1, [rx, rz] = right(h); b.v |= side < 0 ? 4 : 8;
    for (let w = Math.min(spare, 14); w >= 2; w -= 0.5) { const o = side * (b.w / 2 + w / 2 + 0.1), [fx, fz] = forward(h), g = { t: 'garden', x: b.x + rx * o - fx * 0.7, z: b.z + rz * o - fz * 0.7, h, w: r1(w), d: DEEP + 0.8, s: side }; if (roadClear(g, 1.9) && corners(g).every(q => inGrove(...q) && !areas.park.some(p => inPolygon(...q, p)))) { gardens.push(place(g)); break; } }
  }
  line.forEach(b => houses.push(place(b)));
}
const substations = GROVE.substations.map(([x, z]) => place({ t: 'substation', x, z, h: GROVE.turn, w: 9, d: 8 })), court = { x: GROVE.court[0], z: GROVE.court[1], h: r3(GROVE.turn + Math.PI), w: 20, d: 21 }; // the rim stands at the end nearest the guardhouse
const mound = { p: GROVE.parks[0], top: 1.524, foot: 3.4, bank: 7 }; // the main park is about five feet above the road

const streets = roads.filter(r => r.k === 'street');
for (const r of streets) {
  if (r.g) continue;
  const shopStreet = r.p.some(([x, z], i) => i && [-10, 10].some(o => { const h = headingOf(x - r.p[i - 1][0], z - r.p[i - 1][1]), [a, b] = right(h); return lotIsShop((x + r.p[i - 1][0]) / 2 + a * o, (z + r.p[i - 1][1]) / 2 + b * o); }));
  const kampung = !shopStreet && (r.p[0][0] < -450 || r.u === 1), semi = SEMI.test(r.n);
  if (!kampung && !shopStreet && isSpine(r.id)) continue;
  for (let i = 1; i < r.p.length; i++) {
    const [ax, az] = r.p[i - 1], [bx, bz] = r.p[i], len = Math.hypot(bx - ax, bz - az), h = headingOf(bx - ax, bz - az);
    const [fx, fz] = forward(h), [rx, rz] = right(h);
    for (const side of [-1, 1]) {
      const mx = r.p[0][0], mz = r.p[0][1], random = Math.floor(rnd() * 3);
      const style = /Setia 5\//.test(r.n) ? 0 : /Setia 3\//.test(r.n) || (mx < 60 && mz < -880) ? 1 : random; // roof colours seen from above
      if (inGrove((ax + bx) / 2, (az + bz) / 2)) continue;
      let unit = Math.floor(rnd() * 8);
      for (let s = kampung ? 6 + rnd() * 14 : 3.4; s < len - 3; s += kampung ? 17 + rnd() * 18 : semi ? 8 + (unit++ % 2 ? 5 : 0)  : 6.6 + (unit++ % 10 === 9 ? 4 : 0)) {
        for (const d of kampung ? [10]  : [14, 11.5]) {
          const w = kampung ? 9 : semi ? 8 : 6.6, off = r.w / 2 + (kampung ? 4 + rnd() * 5 : 1.8) + d / 2;
          const x = ax + fx * s + rx * off * side, z = az + fz * s + rz * off * side;
          if (!inside(x, z, KEEP)) break;
          const b = { t: kampung ? 'kampung' : semi ? 'semi' : 'terrace', x, z, h: h - side * Math.PI / 2, w, d, v: kampung ? Math.floor(rnd() * 3) : style };
          const shop = !kampung && lotIsShop(x, z);
          if (shop) { b.t = 'shop'; if (free(b, 0.6, [])) { b.s = shops.length % SIGNS; shops.push(place(b)); break; } continue; }
          const n = index.nearest(x, z, 40, q => q.k === 'main' || q.k === 'primary'); // no homes jammed against big roads
          if (n && n.edge < b.d / 2 + 7) break;
          if (free(b)) { houses.push(place(b)); break; }
        }
      }
    }
  }
}

// ---- keep only the roads you can ride, plus main roads and front rows as a backdrop ----
const R = FIX.ride, [bx0, bz0, bx1, bz1] = R.utamaBox;
const dense = p => p.flatMap((q, i) => { if (!i) return [q]; const a = p[i - 1], n = Math.max(1, Math.ceil(Math.hypot(q[0] - a[0], q[1] - a[1]) / 6)); return Array.from({ length: n }, (_, k) => [r1(a[0] + (q[0] - a[0]) * (k + 1) / n), r1(a[1] + (q[1] - a[1]) * (k + 1) / n)]); });
const canRide = (r, q) => !R.closed.includes(r.id) && (R.ways.includes(r.id) || R.names.includes(r.n) || r.g || (['street', 'main'].includes(r.k) && inGrove(...q)) || (r.k === 'main' && q[0] > bx0 && q[1] > bz0 && q[0] < bx1 && q[1] < bz1));
const open = [], closed = [];
for (const r of roads) {
  const cut = r.k !== 'street', p = cut ? dense(r.p) : r.p, ok = p.map(q => canRide(r, q));
  if (!cut && !R.ways.includes(r.id) && !R.names.includes(r.n) && !ok.every(Boolean)) continue; // other housing streets are left out
  let run = [p[0]], state = ok[0] && ok[1];
  const flush = () => { if (run.length > 1) (state ? open : closed).push({ ...r, p: run }); };
  for (let i = 1; i < p.length; i++) { const now = ok[i - 1] && ok[i]; if (now !== state) { flush(); run = [p[i - 1]]; state = now; } run.push(p[i]); }
  flush();
}
for (let i = closed.length - 1; i >= 0; i--) if (!['primary', 'main'].includes(closed[i].k)) closed.splice(i, 1);
closed.forEach(r => { r.s = 1; });
const drawn = [...open, ...closed], openIndex = new RoadIndex(open), drawnIndex = new RoadIndex(drawn);
const farFrom = (x, z, max) => { const n = openIndex.nearest(x, z, max); return !n; };

// Road blocks stand where a closed road leaves the rideable part.
const blocks = [];
for (const r of closed) { const p = dense(dense(r.p)); let was = openIndex.nearest(...p[0], 40)?.edge < 4;
  for (let i = 1; i < p.length; i++) { const now = openIndex.nearest(...p[i], 40)?.edge < 4; if (now !== was) blocks.push({ x: p[i][0], z: p[i][1], h: r3(headingOf(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])), w: r.w }); was = now; } }
for (const r of closed) for (const [q, o] of [[r.p[0], r.p[1]], [r.p.at(-1), r.p.at(-2)]]) if (openIndex.nearest(...q, 12)?.edge < 0 && !blocks.some(b => Math.hypot(b.x - q[0], b.z - q[1]) < 25)) { const l = Math.hypot(o[0] - q[0], o[1] - q[1]) || 1, x = r1(q[0] + (o[0] - q[0]) / l * 8), z = r1(q[1] + (o[1] - q[1]) / l * 8); blocks.push({ x, z, h: r3(headingOf(o[0] - q[0], o[1] - q[1])), w: r.w }); }

const keepHouse = b => b.t === 'link' || !farFrom(b.x, b.z, 95), shown = houses.filter(keepHouse);
const kept = new Set([...shown, ...shops, ...cafes, ...landmarks.filter(l => l.t === 'tenby')]);
const standing = boxes.filter(b => kept.has(b) || ['gate', 'garden', 'substation'].includes(b.t)); bgrid.cells.clear(); boxes.length = 0; standing.forEach(place);

// The Grove's fence: every side of the outline except the last, which is the guardhouse.
const fence = [];
GROVE.outline.forEach(([bx, bz], i, o) => { if (!i) return; const [ax, az] = o[i - 1], l = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(l / 2.5)); for (let k = 0; k < n; k++) { const t = (k + 0.5) / n; const f = { t: 'fence', x: r1(ax + (bx - ax) * t), z: r1(az + (bz - az) * t), h: r3(headingOf(bx - ax, bz - az) - Math.PI / 2), w: r3(l / n), d: 0.16 }; fence.push(f); place(f); } });

// ---- lamps and trees ----
const clearPoint = (x, z, gap) => {
  const n = drawnIndex.nearest(x, z, 20);
  if (n && n.edge < gap) return false;
  if (areas.bare.some(p => inPolygon(x, z, p)) || inPolygon(x, z, MC.outline)) return false;
  for (const o of bgrid.near(x, z, 3)) if (boxesOverlap({ x, z, h: 0, w: gap * 2, d: gap * 2 }, o)) return false;
  return !areas.water.some(p => inPolygon(x, z, p));
};
const lamps = [], trees = [];
for (const r of drawn) {
  if (!['primary', 'main', 'street'].includes(r.k)) continue;
  let left = 15;
  for (let i = 1; i < r.p.length; i++) {
    const [ax, az] = r.p[i - 1], [bx, bz] = r.p[i], len = Math.hypot(bx - ax, bz - az), h = headingOf(bx - ax, bz - az), [fx, fz] = forward(h), [rx, rz] = right(h);
    for (; left < len; left += 19) {
      const lamp = Math.floor(left / 19) % 2 === 0, off = -(r.w / 2 + (lamp ? 1 : 3.4)), x = ax + fx * left + rx * off, z = az + fz * left + rz * off;
      if (lamp) { if (clearPoint(x, z, 0.4)) lamps.push([r1(x), r1(z), r3(h)]); }
      else if ((r.k !== 'street' || inGrove(x, z)) && clearPoint(x, z, 1.3)) trees.push([inGrove(x, z) ? 3 : 0, r1(x), r1(z), r3(0.8 + rnd() * 0.5)]);
    }
    left -= len;
  }
}
const step = 13;
for (let gx = KEEP.x0; gx < KEEP.x1; gx += step) for (let gz = KEEP.z0; gz < KEEP.z1; gz += step) {
  const x = gx + rnd() * 6, z = gz + rnd() * 6;
  if (farFrom(x, z, 420) || inGrove(x, z)) continue;
  if (Math.hypot(x - grove.x, z - grove.z) < 45) continue; // keep the guardhouse in view
  const orchard = areas.orchard.some(p => inPolygon(x, z, p)), park = areas.park.some(p => inPolygon(x, z, p)), forest = areas.forest.some(p => inPolygon(x, z, p));
  const nearRoad = drawnIndex.nearest(x, z, 40);
  const chance = orchard ? 0.95 : forest ? 0.9 : park ? 0.35 : nearRoad ? 0.07 : 0.45;
  if (rnd() > chance || !clearPoint(x, z, 2.2)) continue;
  trees.push([orchard ? 1 : rnd() < (x < -400 ? 0.45 : 0.15) ? 2 : 0, r1(x), r1(z), r3(0.8 + rnd() * 0.6)]);
}

// The trees drawn on the site plan: big ones in the parks, a belt of young ones down the west side.
for (const [x, z, s] of GROVE.trees) if (clearPoint(x, z, 1)) trees.push([4, x, z, s]);
// The Grove's street trees: a row on the grass verge along both sides of every street, wherever no house
// front or driveway faces it, set back from the kerb and clear of lamps and fences.
for (let i = trees.length - 1; i >= 0; i--) if (trees[i][0] === 3) trees.splice(i, 1);
const faced = (x, z) => shown.some(b => { const dx = x - b.x, dz = z - b.z; if (Math.hypot(dx, dz) > 24) return false; const [fx, fz] = forward(b.h), [rx, rz] = right(b.h), v = dx * fx + dz * fz; return Math.abs(dx * rx + dz * rz) < b.w / 2 + 0.2 && v > 0 && v < b.d / 2 + 11; });
for (const [x, z] of GROVE.garden.trees) if (clearPoint(x, z, 0.8)) trees.push([5, x, z, r3(0.85 + Math.abs(Math.round(x * 31 + z * 17)) % 30 / 100), r3(GROVE.turn)]);
for (const [x, z] of GROVE.belt) if (clearPoint(x, z, 0.8) && !fence.some(f => Math.hypot(f.x - x, f.z - z) < 1.2)) trees.push([3, x, z, 1, r3(GROVE.turn)]);
for (const r of drawn) {
  if (r.k !== 'street' || !r.g) continue;
  for (const s of [-1, 1]) { let left = 5; for (let i = 1; i < r.p.length; i++) {
    const [ax, az] = r.p[i - 1], [bx, bz] = r.p[i], len = Math.hypot(bx - ax, bz - az), h = headingOf(bx - ax, bz - az), [fx, fz] = forward(h), [rx, rz] = right(h);
    for (; left < len; left += 7.5) for (const back of [2.3, 1.9, 2.9]) {
      const off = s * (r.w / 2 + back), x = ax + fx * left + rx * off, z = az + fz * left + rz * off;
      if (!inGrove(x, z) || !clearPoint(x, z, 0.75) || (drawnIndex.nearest(x, z, 20)?.edge ?? 9) < 1.7 || faced(x, z) || Math.hypot(x - grove.x, z - grove.z) < 20 || boxesOverlap({ x, z, h: 0, w: 1, d: 1 }, court) || inPolygon(x, z, GROVE.garden.clear)) continue;
      if (lamps.some(l => Math.hypot(l[0] - x, l[1] - z) < 2.5) || fence.some(f => Math.hypot(f.x - x, f.z - z) < 1.9) || trees.some(t => Math.hypot(t[1] - x, t[2] - z) < 5)) continue;
      trees.push([3, r1(x), r1(z), r3(0.88 + ((Math.abs(Math.round(x * 31 + z * 17)) % 100) / 100) * 0.26), r3(h)]); break;
    }
    left -= len;
  } }
}

const hills = FIX.hills.map(({ top, p }) => ({ top, p })); // the hills bring their own trees
for (let i = trees.length - 1; i >= 0; i--) if (hills.some(h => inPolygon(trees[i][1], trees[i][2], h.p))) trees.splice(i, 1);

// ---- timed loop: shortest legal ride from The Grove to Mercanto and back ----
const nearestNode = ([x, z], test) => { let b, d = 1e9; for (const [id, es] of edges) { if (!es.some(e => test(e[2]))) continue; const p = nodes.get(id), q = Math.hypot(p[0] - x, p[1] - z); if (q < d) { d = q; b = id; } } return b; };
function explore(a, graph) {
  const dist = new Map([[a, 0]]), prev = new Map(), done = new Set();
  for (;;) {
    let u, best = Infinity;
    for (const [n, d] of dist) if (!done.has(n) && d < best) { best = d; u = n; }
    if (u === undefined) return { dist, prev };
    done.add(u);
    for (const [v, c] of graph.get(u) ?? []) if (best + c < (dist.get(v) ?? Infinity)) { dist.set(v, best + c); prev.set(v, u); }
  }
}
const trace = (prev, a, b) => { const path = [b]; while (path[0] !== a) path.unshift(prev.get(path[0])); return path; };
const M = { x: MC.turn[0], z: MC.turn[1] };
const start = nearestNode([166, -1075], w => w.id === 1300403066);
const reversed = new Map();
for (const [u, es] of edges) for (const [v, c] of es) { if (!reversed.has(v)) reversed.set(v, []); reversed.get(v).push([u, c]); }
const out = explore(start, edges), home = explore(start, reversed);
let mid, midDist = Infinity;
for (const n of out.dist.keys()) if (home.dist.has(n)) { const p = nodes.get(n), d = Math.hypot(p[0] - M.x, p[1] - M.z); if (d < midDist) { midDist = d; mid = n; } }
const ids = [...trace(out.prev, start, mid), ...trace(home.prev, start, mid).reverse().slice(1)];
const route = ids.map(i => nodes.get(i).map(r1));
const routeLength = route.reduce((s, p, i) => i ? s + Math.hypot(p[0] - route[i - 1][0], p[1] - route[i - 1][1]) : 0, 0);
const midIndex = ids.indexOf(mid);

// Things in the small park that a scooter bumps into.
const { clear, trees: planted, ...garden } = GROVE.garden;
garden.posts = [...garden.shelters.flatMap(([x, z, h]) => [[-1.7, -1.5], [1.7, -1.5], [-1.7, 1.5], [1.7, 1.5], [-0.8, -1], [0.8, -1], [-0.8, 1], [0.8, 1]].map(([u, v]) => { const [fx, fz] = forward(h), [rx, rz] = right(h); return [x + rx * u + fx * v, z + rz * u + fz * v, 0.25]; })), ...garden.bins.map(p => [...p, 0.35]), ...garden.benches.map(p => [...p, 0.6]), ...garden.bollards.map(p => [...p, 0.16]), ...garden.cypress.map(p => [...p, 0.3]),
  ...garden.beds.flatMap(([, p, w]) => dense(dense(p)).map(q => [...q, w * 0.42]))].map(q => q.map(n => Math.round(n * 100) / 100));

const packBox = b => ({ ...b, x: r1(b.x), z: r1(b.z), h: r3(b.h) });
const world = { play: PLAY, grove, roads: drawn.map(({ id, u, g, ...r }) => r), blocks, gardens: gardens.map(packBox), areas, hills, start: FIX.grove.start, outline: GROVE.outline, fence: fence.map(f => [f.x, f.z, f.h, f.w]), mercanto: { ...MC.sign, outline: MC.outline }, cafes, substations: substations.map(packBox), court, mound, garden, landmarks: landmarks.filter(l => kept.has(l)).map(packBox), shops: shops.map(packBox),
  houses: shown.map(b => [['terrace', 'kampung', 'semi', 'link'].indexOf(b.t), r1(b.x), r1(b.z), r3(b.h), b.w, b.d, b.v]), lamps, trees, route, mid: midIndex };
writeFileSync('data/world.json', JSON.stringify({ ...world, items: [] })); await import('./customize.mjs'); // then the homes that were changed one by one
console.log({ gardens: gardens.length, open: open.length, closed: closed.length, blocks, houses: shown.length, shops: shops.length, semis: shown.filter(h => h.t === 'semi').length, link: shown.filter(h => h.t === 'link').length, lamps: lamps.length, trees: trees.length, routeLength: Math.round(routeLength), landmarks: world.landmarks, start: route[0], midDist, midAt: nodes.get(mid), bytes: JSON.stringify(world).length });
