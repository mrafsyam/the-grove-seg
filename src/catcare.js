// You and the cats, on foot: picking one up, carrying it, putting it down, and giving it a name.
import { forward } from './geo.js';
import { LONGEST } from './catnames.js';

const REACH = 1.6;
// The cat you could pick up: the nearest within reach, those in front of you first
export function inReach(cats, s) { const [fx, fz] = forward(s.h); let best = null, least = 9; for (const c of cats) { if (!c.body) continue; const dx = c.n.x - s.x, dz = c.n.z - s.z, d = Math.hypot(dx, dz); if (d > REACH || Math.abs(c.n.y - s.y) > 0.8) continue; const cost = d - 0.5 * (dx * fx + dz * fz) / (d || 1); if (cost < least) { least = cost; best = c; } } return best; }
// Where it goes when you put it down: before you if there is room, else beside or behind you
export function putAt(s, ground) { let best = null, least = 1e9; for (const a of [0, 0.7, -0.7, 1.4, -1.4, 2.3, -2.3, 3.14]) { const [fx, fz] = forward(s.h + a), x = s.x + fx * 0.75, z = s.z + fz * 0.75; if (ground.water(x, z)) continue; const t = { x, z, h: 0, v: 0 }; ground.settle(t); const moved = Math.hypot(t.x - x, t.z - z); if (moved < 0.05) return t; if (moved < least) { least = moved; best = t; } } return best ?? { x: s.x, z: s.z }; }
const HOLD = { adult: { up: 1.0, out: 0.27 }, kid: { up: 0.41, out: 0.16 } };
export function carry(n, s, who) { const [fx, fz] = forward(s.h), h = HOLD[who]; n.x = s.x + fx * h.out; n.z = s.z + fz * h.out; n.y = s.y + h.up; n.h = s.h + Math.PI / 2; n.v = 0; n.goal = null; n.act = 'held'; } // across your arms
export function cradle(b, who) { const kid = who === 'kid'; for (const [e, k] of [['L', -1], ['R', 1]]) { b['arm' + e].rotation.set(kid ? 0.15 : 0.2, 0, k * 0.06); b['fore' + e].rotation.set(kid ? 1.25 : 1.3, 0, -k * (kid ? 0.75 : 0.8)); if (!kid) b['hand' + e]?.rotation.set(0, 0, 0); } }

export function makeNaming($, names, { say, letGo }) { // the panel where you type a name
  const box = $('#naming'), form = box.querySelector('form'), input = $('#catname'), note = $('#catnote'), save = form.querySelector('[type=submit]'); input.maxLength = LONGEST; let cat = null, busy = false;
  const tell = (t, bad = false) => { note.textContent = t; note.classList.toggle('bad', bad); }, close = () => { if (box.hidden) return; box.hidden = true; cat = null; input.blur(); };
  const plain = () => tell(names.where === 'device' ? 'This name stays on this device.' : 'Everyone who plays will see this name.');
  form.addEventListener('submit', async e => { e.preventDefault(); if (busy || !cat) return; const mine = cat; busy = true; save.textContent = 'Saving…'; const r = await names.set(mine, input.value); busy = false; save.textContent = 'Save name'; if (cat !== mine) return;
    if (r === 'saved') { const name = names.of(mine); close(); return say(`Hello, ${name}!`); } tell({ empty: 'Type a name first.', refused: 'Only the owner of this game, and people they let edit it, can name cats.', often: 'That was a lot of names. Wait a minute and try again.', later: 'The name could not be saved. Check your connection and try again.' }[r], true); input.focus(); });
  $('#catno').addEventListener('click', close); box.addEventListener('pointerdown', e => { if (e.target === box) close(); }); input.addEventListener('input', () => { if (note.classList.contains('bad')) plain(); });
  return { close, get open() { return !box.hidden; }, ask(which) { letGo(); cat = which; const now = names.of(which); $('#cattitle').textContent = now ? `Change ${now}’s name` : 'Name this cat'; input.value = now; plain(); box.hidden = false; input.focus(); input.select(); } };
}
