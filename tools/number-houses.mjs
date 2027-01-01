// Gives every home in The Grove a fixed reference number and draws the numbered map.
// node tools/number-houses.mjs [out.html] ... writes data/house-numbers.json, and the map page if a path is given.
// These are made-up references for the game, not real addresses.
import { readFileSync, writeFileSync } from 'node:fs';
const read = f => JSON.parse(readFileSync(f)), GROVE = read('data/grove.json'), W = read('data/world.json'), G = read('data/corrections.json').grid;

// The walk: #1 is the first home left of the guardhouse, then clockwise round the estate to the first home on its right.
// Each entry is one line of homes, as rows of data/grove.json from west to east. Lines alternate direction so the numbers run on.
const WALK = [
  ['left', [[44], [42], [40], [38], [36], [34]]], ['left', [[33], [29], [25], [21], [17]]],
  ['right', [[14], [11], [15, 16], [12, 13], [9, 10], [7, 8], [5, 6], [3, 4], [1, 2], [0]]],
  ['right', [[18, 19, 20], [22, 23, 24], [26, 27, 28], [30, 31, 32], [35], [37], [39], [41], [43], [45]]],
];
const links = W.houses.map((h, index) => ({ h, index })).filter(({ h }) => h[0] === 3), first = []; // homes are stored row by row
GROVE.rows.reduce((s, r, i) => (first[i] = s, s + r.n), 0);
const cell = (x, z) => String.fromCharCode(65 + Math.floor((x - G.x0) / G.size)) + (Math.floor((z - G.z0) / G.size) + 1);
const homes = [];
for (const [start, lines] of WALK) lines.forEach((rows, k) => {
  const line = rows.flatMap(r => links.slice(first[r], first[r] + GROVE.rows[r].n).map(l => ({ ...l, r })));
  if ((start === 'left') === (k % 2 === 0)) line.reverse();
  for (const { h, index, r } of line) homes.push({ no: homes.length + 1, index, plan: GROVE.rows[r].plan, faces: GROVE.rows[r].faces, cell: cell(h[1], h[2]), x: h[1], z: h[2] });
});
if (homes.length !== links.length || new Set(homes.map(h => h.index)).size !== links.length) throw Error('every home needs exactly one number');
writeFileSync('data/house-numbers.json', '{\n"about": "Reference numbers for the homes of The Grove, made up for the game. index is the place in houses of world.json.",\n"homes": [\n' + homes.map(h => JSON.stringify(h)).join(',\n') + '\n]}\n');
console.log(homes.length, 'homes numbered');

const out = process.argv[2];
if (out) {
  const X0 = -150, X1 = 322, Z0 = -1622, Z1 = -985, w = X1 - X0, d = Z1 - Z0, deg = h => h * 180 / Math.PI, pts = p => p.map(q => q.join()).join(' ');
  const poly = (p, a) => `<polygon points="${pts(p)}" ${a}/>`, box = (x, z, h, bw, bd, a) => `<rect x="${-bw / 2}" y="${-bd / 2}" width="${bw}" height="${bd}" transform="translate(${x} ${z}) rotate(${deg(h)})" ${a}/>`;
  const FILL = { Maple: '#bfe3dc', 'Pine A': '#ffe3a3', 'Pine B': '#f6c5b0' }, tilt = deg(GROVE.turn), line = (r, c, e) => `<polyline points="${pts(r.p)}" fill="none" stroke="${c}" stroke-width="${r.w + e}"/>`;
  const open = W.roads.filter(r => !r.s), lanes = open.filter(r => r.k === 'lane'), streets = open.filter(r => r.k !== 'lane' && r.k !== 'track');
  const label = (x, z, t, s = 6, r = 0, c = '#17302f') => `<text transform="translate(${x} ${z}) rotate(${r})" font-size="${s}" fill="${c}" stroke="#fffdf4" stroke-width="${s * .22}" paint-order="stroke">${t}</text>`;
  let g = '', s = '';
  for (let c = 0; G.x0 + c * G.size < X1; c++) { const x = G.x0 + c * G.size; if (x < X0) continue; g += `<path d="M${x} ${Z0}V${Z1}"/>`; if (x + G.size <= X1) s += label(x + G.size / 2, Z0 + 6, String.fromCharCode(65 + c), 7); }
  for (let r = -G.above; G.z0 + r * G.size < Z1; r++) { const z = G.z0 + r * G.size; if (z < Z0) continue; g += `<path d="M${X0} ${z}H${X1}"/>`; if (z + G.size <= Z1) s += label(X0 + 7, z + G.size / 2, r + 1, 7); }
  const one = homes[0], last = homes.at(-1), gate = W.grove;
  const key = Object.entries({ 'Maple house': FILL.Maple, 'Pine A house': FILL['Pine A'], 'Pine B house': FILL['Pine B'], 'Side garden': '#8ecb6b' }).map(([t, c], i) => `<rect x="-118" y="${-1566 + i * 9}" width="8" height="6" fill="${c}" stroke="#17302f" stroke-width=".4"/><text x="-106" y="${-1563 + i * 9}" font-size="6" fill="#17302f" text-anchor="start">${t}</text>`).join('');
  writeFileSync(out, `<!DOCTYPE html><meta charset="utf-8"><title>The Grove house numbers</title><style>@page{size:${w}mm ${d}mm;margin:0}body{margin:0}svg{display:block;width:${w}mm;height:${d}mm}text{font-family:"Barlow Condensed";font-weight:700;text-anchor:middle;dominant-baseline:central}</style>
<svg viewBox="${X0} ${Z0} ${w} ${d}" stroke-linecap="round" stroke-linejoin="round"><rect x="${X0}" y="${Z0}" width="${w}" height="${d}" fill="#dfe9cf"/>
${W.areas.park.map(p => poly(p, 'fill="#a5d784"')).join('')}${W.areas.water.map(p => poly(p, 'fill="#6fb3c9"')).join('')}
<g stroke="#17302f" stroke-opacity=".16" stroke-width=".4">${g}</g>
${lanes.map(r => line(r, '#a9adab', 0)).join('')}${streets.map(r => line(r, '#8b9088', .8)).join('')}${streets.map(r => line(r, '#fff', 0)).join('')}
${W.gardens.map(b => box(b.x, b.z, b.h, b.w, b.d, 'fill="#8ecb6b"')).join('')}${W.substations.map(b => box(b.x, b.z, b.h, b.w, b.d, 'fill="#8a6f4e"')).join('')}${box(W.court.x, W.court.z, W.court.h, W.court.w, W.court.d, 'fill="#8a6f4e"')}
<polyline points="${pts(W.outline)}" fill="none" stroke="#1d5b55" stroke-width="2.4"/>
${homes.map(h => { const b = W.houses[h.index]; return box(b[1], b[2], b[3], b[4], b[5], `fill="${h.no === 1 ? '#d6322a' : FILL[h.plan]}" stroke="#17302f" stroke-width=".35"`); }).join('')}
${homes.map(h => `<text class="no" transform="translate(${h.x} ${h.z}) rotate(${tilt})" font-size="${h.no < 100 ? 4.2 : 3.4}" fill="${h.no === 1 ? '#fff' : '#10211f'}">${h.no}</text>`).join('')}
${box(gate.x, gate.z, gate.h, 20, 5, 'fill="#3c2a78"')}${s}${label(gate.x, gate.z + 8, 'Guardhouse', 6, 0, '#3c2a78')}${label(133, -1152, 'Main park', 8)}${label(133.3, -1132, 'Court', 5)}${label(22, -1100, 'Small park', 6)}${label(80, -1331, 'Canal', 6, tilt)}${label(-70, -1280, 'Canal', 6, 12)}${label(33, -1299, 'Jalan Laman Setia 8/8', 5, tilt)}
<text x="-118" y="-1589" font-size="13" fill="#17302f" style="text-anchor:start">The Grove house numbers</text><text x="-118" y="-1577" font-size="6" fill="#17302f" style="text-anchor:start">#${one.no} to #${last.no}, clockwise from the guardhouse</text><g style="text-anchor:start">${key.replaceAll('text-anchor="start"', 'style="text-anchor:start"')}</g>
</svg>`);
}
