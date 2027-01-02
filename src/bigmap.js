// The big map of The Grove: every house with its number, you, your scooter and the other players. M or a click on the small map opens it.
// Zoomed out, each row shows its first and last number; closer in, every house shows its own. Clicking a house, or typing its number, pins it.
import { COURT, PAD, POOL, villaOf } from './villa.js';
const INK = '#17302f', FILL = { Maple: '#bfe3dc', 'Pine A': '#ffe3a3', 'Pine B': '#f6c5b0' }, FAR = 9, CLOSE = 3.9; // CLOSE: pixels to the metre from where a house's own number can be read
export const pinText = no => '#' + no;
// Houses that stand side by side, with numbers that follow each other, as [first, ..., last]
export function rowsOf(homes) {
  const rows = []; for (const h of homes) { const row = rows.at(-1), b = row?.at(-1); if (b && b.plan === h.plan && b.faces === h.faces && Math.hypot(h.x - b.x, h.z - b.z) < 7) row.push(h); else rows.push([h]); } return rows;
}
export const houseNo = (text, homes) => { const m = /^\s*#?\s*(\d{1,4})\s*$/.exec(text); return m ? homes.find(h => h.no === +m[1]) : undefined; };
export function homeAt(x, z, homes, W) { return homes.find(({ index }) => { const [, hx, hz, h, w, d] = W.houses[index], c = Math.cos(h), q = Math.sin(h), a = x - hx, b = z - hz; return Math.abs(a * c + b * q) <= w / 2 && Math.abs(b * c - a * q) <= d / 2; }); }

export function makeBigMap($, W, { letGo, look }) { // look(): { you: {x, z, h}, scooter, others: [{x, z, name}], marks: [{x, z, tone, small, name}] of a story }
  const box = $('#bigmap'), cv = $('#bigmapview'), g = cv.getContext('2d'), note = $('#mapnote'), find = $('#findhouse'), card = $('#housecard'), whole = $('#mapwhole');
  let homes = [], rows = [], tilt = 0, pin = null, v = { x: 0, z: 0, k: 1 }, cw = 1, ch = 1, paper = null, drawnAt = 0, asked = null, glide = null;
  const xs = W.outline.map(p => p[0]), zs = W.outline.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), calm = matchMedia('(prefers-reduced-motion: reduce)');
  const fit = () => Math.min((cw - 40) / (x1 - x0), (ch - 120) / (z1 - z0)), hold = a => { a.k = Math.min(FAR, Math.max(fit() * 0.9, a.k)); a.x = Math.min(x1, Math.max(x0, a.x)); a.z = Math.min(z1, Math.max(z0, a.z)); return a; };
  const wide = () => ({ x: (x0 + x1) / 2, z: (z0 + z1) / 2 - 14 / fit(), k: fit() }), near = (o, k = Math.max(4.5, fit())) => ({ x: o.x, z: o.z, k });
  const load = () => asked ??= import('../data/house-numbers.json').then(m => { homes = m.default.homes; rows = rowsOf(homes); tilt = homes.length ? Math.atan2(homes[0].z - homes[6].z, homes[0].x - homes[6].x) : 0; paper = null; }).catch(() => { asked = null; note.textContent = 'The house numbers did not load. Close the map and open it again.'; });
  const size = () => { const r = cv.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); cw = r.width || 1; ch = r.height || 1; cv.width = Math.round(cw * d); cv.height = Math.round(ch * d); paper = null; };
  const go = to => { to = hold({ ...to }); if (calm.matches) { v = to; glide = null; } else glide = { from: { ...v }, to, t: performance.now() }; };
  const px = (x, z) => [(x - v.x) * v.k + cw / 2, (z - v.z) * v.k + ch / 2];

  function ground(c, d) { // what never moves
    const path = p => { c.beginPath(); p.forEach(([x, z], i) => i ? c.lineTo(x, z) : c.moveTo(x, z)); }, areas = (list, tone) => { c.fillStyle = tone; for (const p of list) { path(p); c.fill(); } };
    const slab = (x, z, h, w, dp, tone, edge) => { c.save(); c.translate(x, z); c.rotate(h); c.fillStyle = tone; c.fillRect(-w / 2, -dp / 2, w, dp); if (edge) { c.strokeStyle = INK; c.lineWidth = edge; c.strokeRect(-w / 2, -dp / 2, w, dp); } c.restore(); };
    const text = (x, z, t, s, r = 0, tone = INK, halo = '#fffdf4') => { c.save(); c.translate(x, z); c.rotate(r); c.font = `700 ${s}px "Barlow Condensed","Arial Narrow",Arial,sans-serif`; if (halo) { c.lineWidth = s * 0.24; c.strokeStyle = halo; c.strokeText(t, 0, 0); } c.fillStyle = tone; c.fillText(t, 0, 0); c.restore(); };
    c.setTransform(d, 0, 0, d, 0, 0); c.fillStyle = '#dfe9cf'; c.fillRect(0, 0, cw, ch); c.translate(cw / 2, ch / 2); c.scale(v.k, v.k); c.translate(-v.x, -v.z); c.lineCap = c.lineJoin = 'round'; c.textAlign = 'center'; c.textBaseline = 'middle';
    areas(W.areas.park, '#a5d784'); areas(W.areas.water, '#6fb3c9');
    const open = W.roads.filter(r => !r.s), line = (r, tone, more) => { path(r.p); c.strokeStyle = tone; c.lineWidth = r.w + more; c.stroke(); };
    for (const r of open) if (r.k === 'lane') line(r, '#a9adab', 0); const streets = open.filter(r => r.k !== 'lane' && r.k !== 'track'); for (const r of streets) line(r, '#8b9088', 0.9); for (const r of streets) line(r, '#fff', 0);
    for (const b of W.gardens) slab(b.x, b.z, b.h, b.w, b.d, '#8ecb6b'); for (const b of [...W.substations, W.court]) slab(b.x, b.z, b.h, b.w, b.d, '#8a6f4e');
    { const G = villaOf(W), patch = (r, tone) => { const [x, z] = G.at((r.u0 + r.u1) / 2, (r.z0 + r.z1) / 2); slab(x, z, G.h, r.u1 - r.u0, r.z1 - r.z0, tone); }; if (G) { patch(COURT, '#5f80a8'); patch(PAD, '#a77b55'); patch(POOL, '#58b9d6'); } } // the garden of #313
    path(W.outline); c.strokeStyle = '#1d5b55'; c.lineWidth = 2.4; c.stroke();
    for (const h of homes) { const b = W.houses[h.index]; slab(b[1], b[2], b[3], b[4], b[5], FILL[h.plan], Math.min(0.35, 1 / v.k)); }
    const own = v.k >= CLOSE, s = t => Math.max(t, 12 / v.k); // no writing smaller than 12 pixels
    if (own) for (const h of homes) text(h.x, h.z, '#' + h.no, h.no < 100 ? 3.3 : 2.65, tilt, '#10211f', null);
    else for (const r of rows) { const a = r[0], b = r.at(-1); text((a.x + b.x) / 2, (a.z + b.z) / 2, `#${a.no}–${b.no}`, Math.min(13 / v.k, 9), tilt, '#10211f', FILL[a.plan]); }
    slab(W.grove.x, W.grove.z, W.grove.h, 20, 5, '#3c2a78'); text(W.grove.x, W.grove.z + 5 + s(5.5) * 0.7, 'Guardhouse', s(5.5), 0, '#3c2a78');
    text(133, -1160, 'Main park', s(7)); if (own) text(130.15, -1141.5, 'Court', 5); text(22, -1100, 'Small park', s(5.5)); text(80, -1331, 'Dry river', s(5.5), tilt); text(-70, -1280, 'Dry river', s(5.5), 0.2); if (own) text(33, -1299, 'Jalan Laman Setia 8/8', 4.2, tilt);
  }
  function draw() {
    const d = cv.width / cw; if (!paper || paper.key !== `${v.x},${v.z},${v.k}`) { paper ??= { cv: Object.assign(document.createElement('canvas'), { width: cv.width, height: cv.height }) }; paper.key = `${v.x},${v.z},${v.k}`; ground(paper.cv.getContext('2d'), d); }
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(paper.cv, 0, 0); g.setTransform(d, 0, 0, d, 0, 0); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    const { you, scooter, others, marks = [] } = look(), dot = (o, tone, r) => { const [x, y] = px(o.x, o.z); g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = tone; g.fill(); g.lineWidth = 2.5; g.strokeStyle = '#143a3a'; g.stroke(); return [x, y]; };
    const name = (x, y, t) => { g.font = '700 15px "Barlow Condensed","Arial Narrow",Arial,sans-serif'; g.lineWidth = 4; g.strokeStyle = '#fffdf4'; g.strokeText(t, x, y); g.fillStyle = INK; g.fillText(t, x, y); };
    if (pin) { const b = W.houses[pin.index], [x, y] = px(b[1], b[2]); g.save(); g.translate(x, y); g.rotate(b[3]); g.lineWidth = 3; g.strokeStyle = '#a3202e'; g.strokeRect(-b[4] * v.k / 2, -b[5] * v.k / 2, b[4] * v.k, b[5] * v.k); g.restore();
      const t = pinText(pin.no), top = y - 9 * v.k - 8; g.font = '800 20px "Barlow Condensed","Arial Narrow",Arial,sans-serif'; const w = g.measureText(t).width + 18; g.beginPath(); g.roundRect(x - w / 2, top - 28, w, 28, 8); g.moveTo(x - 7, top - 1); g.lineTo(x, top + 9); g.lineTo(x + 7, top - 1); g.fillStyle = '#a3202e'; g.fill(); g.fillStyle = '#fff'; g.fillText(t, x, top - 13); }
    if (scooter) dot(scooter, marks.length ? '#ffffff' : '#ffd23f', 7); // white during a story, where gold is for the neighbours
    for (const o of marks) { const [x, y] = dot(o, o.tone, o.small ? 6 : 8); if (o.name && (!o.small || v.k >= CLOSE)) name(x, y - 17, o.name); }
    for (const o of others) { const [x, y] = dot(o, '#7fe3ff', 7); if (o.name) name(x, y - 18, o.name); }
    { const [x, y] = px(you.x, you.z); g.save(); g.translate(x, y); g.beginPath(); g.arc(0, 0, 19, 0, 7); g.fillStyle = '#d6322a33'; g.fill(); g.rotate(you.h); g.beginPath(); g.moveTo(0, -14); g.lineTo(10, 11); g.lineTo(0, 5); g.lineTo(-10, 11); g.closePath(); g.fillStyle = '#d6322a'; g.fill(); g.lineWidth = 2.5; g.strokeStyle = '#fff'; g.stroke(); g.restore(); name(x, y + 30, 'You'); }
    const all = v.k < fit() * 1.15; if (whole.dataset.all !== String(all)) { whole.dataset.all = all; whole.lastElementChild.textContent = all ? 'Near me' : 'Whole map'; }
  }
  function choose(h, move) { pin = h ?? null; card.hidden = !pin; note.textContent = ''; if (!pin) return; const { you } = look(); $('#housename').textContent = `House #${h.no}`; $('#houseinfo').textContent = `${h.plan}, ${Math.max(5, Math.round(Math.hypot(h.x - you.x, h.z - you.z) / 5) * 5)} m from you`; if (move) go(near(h, Math.max(v.k, 5.5))); }
  const zoom = (f, x = cw / 2, y = ch / 2) => { glide = null; const wx = (x - cw / 2) / v.k + v.x, wz = (y - ch / 2) / v.k + v.z, n = hold({ ...v, k: v.k * f }); v = hold({ k: n.k, x: wx - (x - cw / 2) / n.k, z: wz - (y - ch / 2) / n.k }); };
  const close = () => { box.hidden = true; fingers.clear(); document.activeElement?.blur?.(); };

  const fingers = new Map(); let moved = 0; const at = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  cv.addEventListener('pointerdown', e => { if (e.button) return; if (!fingers.size) moved = 0; fingers.set(e.pointerId, at(e)); glide = null; try { cv.setPointerCapture(e.pointerId); } catch {} if (document.activeElement === find) find.blur(); });
  cv.addEventListener('pointermove', e => { const was = fingers.get(e.pointerId); if (!was) return; const now = at(e), other = [...fingers].find(([id]) => id !== e.pointerId)?.[1], span = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) || 1; fingers.set(e.pointerId, now); moved += span(was, now) * (Math.hypot(now[0] - was[0], now[1] - was[1]) > 0 ? 1 : 0);
    const part = other ? 0.5 : 1; v = hold({ ...v, x: v.x - (now[0] - was[0]) * part / v.k, z: v.z - (now[1] - was[1]) * part / v.k }); if (other) zoom(span(now, other) / span(was, other), (now[0] + other[0]) / 2, (now[1] + other[1]) / 2); });
  const up = e => { if (!fingers.delete(e.pointerId) || e.type !== 'pointerup' || fingers.size || moved > 7) return; const [x, y] = at(e), h = homeAt((x - cw / 2) / v.k + v.x, (y - ch / 2) / v.k + v.z, homes, W); if (h) choose(h, v.k < CLOSE); };
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) cv.addEventListener(n, up);
  cv.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) * 0.0035), ...at(e)); }, { passive: false });
  $('#findform').addEventListener('submit', async e => { e.preventDefault(); await load(); if (!homes.length) return; const h = houseNo(find.value, homes); if (!h) { note.textContent = `Type a number from 1 to ${homes.length}.`; find.select(); return; } choose(h, true); find.blur(); });
  $('#mapin').addEventListener('click', () => zoom(1.5)); $('#mapout').addEventListener('click', () => zoom(1 / 1.5)); whole.addEventListener('click', () => go(whole.dataset.all === 'true' ? near(look().you) : wide())); $('#unpin').addEventListener('click', () => { choose(null); box.focus({ preventScroll: true }); }); $('#mapclose').addEventListener('click', close);
  addEventListener('resize', () => { if (!box.hidden) { size(); hold(v); } });
  return {
    get isOpen() { return !box.hidden; }, get pin() { return pin; }, close,
    async open() { if (!box.hidden) return close(); letGo(); note.textContent = ''; box.hidden = false; size(); v = hold(near(look().you)); glide = null; box.focus({ preventScroll: true }); if (pin) choose(pin); await load(); },
    key(e) { if (e.code === 'Escape' || e.code === 'KeyM' && !e.repeat) { e.preventDefault(); return close(); } if (e.target === find) return; const m = { ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1] }[e.code]; if (m) { e.preventDefault(); glide = null; v = hold({ ...v, x: v.x + m[0] * 70 / v.k, z: v.z + m[1] * 70 / v.k }); } else if (e.key === '+' || e.key === '=') zoom(1.3); else if (e.key === '-') zoom(1 / 1.3); },
    step(now = performance.now()) { if (box.hidden) return; if (glide) { const t = Math.min(1, (now - glide.t) / 320), e = 1 - (1 - t) ** 3, { from: a, to: b } = glide; const k = a.k * (b.k / a.k) ** e; v = { k, x: a.x + (b.x - a.x) * e, z: a.z + (b.z - a.z) * e }; if (t >= 1) glide = null; } if (now - drawnAt < 30 && !glide) return; drawnAt = now; draw(); },
  };
}
