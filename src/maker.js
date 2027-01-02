// The character maker: a panel in the place of the menu, where a player puts their own character together while it stands live beside it.
import { BODIES, CLOTH, CUTS, FIELDS, FIRST, GIRLS, HAIR, HAIRS, MIXED, SAMPLES, SAMPLE_COLUMNS, SEXES, SHOE_CLOTH, SKINS, WRAPPED, HERS, HER_NAMES, TOPS, WOMAN, idOf, isChild, isGirl, ofAge, rackOf, sheetOf, suitOf, suited, surprise, unchosen, usualShoe, wornBy, write } from './look.js';

const sheet = [new URL('./man/samples.webp', import.meta.url).href, new URL('./man/samples-f.webp', import.meta.url).href], LOWER = { legs: new URL('./man/samples-legs.webp', import.meta.url).href, shoes: new URL('./man/samples-shoes.webp', import.meta.url).href }, ROWS = Math.ceil(SAMPLES.length / SAMPLE_COLUMNS);
// Each tab: what it is about, which part of the character the camera goes to, and its questions
const TABS = [
  ['body', 'Body', [['words', 'sex', 'Gender', SEXES], ['pictures', 'body', 'Figure'], ['colours', 'skin', 'Skin', SKINS]]],
  ['head', 'Face & hair', [['pictures', 'hair', 'Hair'], ['colours', 'hairColour', 'Hair colour', HAIRS], ['colours', 'wrapColour', 'Colour', CLOTH], ['pictures', 'face', 'Face'], ['switch', 'beard', 'Beard'], ['switch', 'glasses', 'Glasses']]],
  ['top', 'Top', [['pictures', 'top', 'Style'], ['colours', 'topColour', 'Colour', CLOTH], ['switch', 'pack', 'Backpack']]],
  ['legs', 'Bottoms', [['pictures', 'legs', 'Bottoms style'], ['pictures', 'shoes', 'Shoes style'], ['colours', 'legsColour', 'Colour', CLOTH], ['colours', 'shoeColour', 'Shoe colour', SHOE_CLOTH]]],
];
const make = (tag, o = {}, ...inside) => { const e = Object.assign(document.createElement(tag), o); e.append(...inside); return e; };

// lobby: shows the character; saved(): { look } or null; done({ look } or null): saved, or left without saving
export function makeMaker($, lobby, { saved, done }) {
  const box = $('#maker'), state = $('#makerstate'), again = $('#makeragain'), undo = $('#makerundo'), tablist = $('#makertabs'), sheets = $('#makersheets'); box.style.setProperty('--sheet', `${SAMPLE_COLUMNS * 100}% ${ROWS * 100}%`);
  let look = { ...FIRST }, before = null, kept = [], tab = 'body', open = false; const inputs = {}, chosen = {}, groups = {}, order = new Map(); const shelf = {}; let cutsOf = [], racked = '';

  for (const [id, title, questions] of TABS) {
    const b = make('button', { type: 'button', id: `tab-${id}`, textContent: title }), panel = make('div', { id: `sheet-${id}`, className: 'sheet' }); b.setAttribute('role', 'tab'); b.setAttribute('aria-controls', panel.id); panel.setAttribute('role', 'tabpanel'); panel.setAttribute('aria-labelledby', b.id);
    b.addEventListener('click', () => turnTo(id)); tablist.append(b); sheets.append(panel);
    for (const [kind, part, text, colours] of questions) {
      if (kind === 'switch') { const i = inputs[part] = make('input', { type: 'checkbox' }); i.setAttribute('role', 'switch'); i.addEventListener('change', () => set(part, +i.checked)); panel.append(make('label', { className: 'flip' }, make('span', { textContent: text }), i, make('i'))); continue; }
      const now = chosen[part] = make('span'), lists = make('div', { className: kind }), shelves = part === 'hair' ? ['Mixed & headwear', 'Men', 'Women'].map(name => { const list = make('div', { className: kind }), title = make('p', { className: 'shelf', textContent: name, id: `shelf-${name[0]}` }); list.setAttribute('role', 'group'); list.setAttribute('aria-labelledby', title.id); return { list, title, name }; }) : null, group = groups[part] = make('fieldset', {}, make('legend', {}, text + ' ', now), ...(shelves ? [1, 2, 0].flatMap(k => [shelves[k].title, shelves[k].list]) : [lists])); if (shelves) { cutsOf = shelves.slice(1); [...CUTS, MIXED].forEach(c => c.forEach((id, k) => order.set(id, k))); } inputs[part] = FIELDS[part].map(([key, label], i) => { const list = part === 'hair' ? shelves[GIRLS.hair.includes(key) ? 2 : CUTS.findIndex(c => c.includes(key)) + 1].list : lists;
        const radio = make('input', { type: 'radio', name: `make-${part}`, value: i }), face = make('i'); radio.addEventListener('change', () => part === 'sex' ? turn(i) : set(part, i)); if (kind === 'words') { list.append(make('label', {}, radio, make('span', { textContent: label }))); return radio; } if (colours) { face.style.background = colours[i][1]; radio.setAttribute('aria-label', key); } else if (LOWER[part]) { list.classList.add(part); face.style.backgroundImage = `url("${LOWER[part]}")`; face.style.backgroundSize = `${sheetOf(part)[0].length * 100}% 200%`; } else { const at = SAMPLES.findIndex(s => s[0] === part && s[1] === i); face.style.backgroundPosition = `${at % SAMPLE_COLUMNS / (SAMPLE_COLUMNS - 1) * 100}% ${Math.floor(at / SAMPLE_COLUMNS) / (ROWS - 1) * 100}%`; }
        list.append(make('label', colours ? { title: key } : {}, radio, face, ...(colours ? [] : [make('span', { textContent: label })]))); if (part === 'hair') list.lastChild.dataset.at = order.get(key) ?? -1; return radio;
      }); if (shelves) for (const { list } of shelves) list.append(...[...list.children].sort((a, b) => a.dataset.at - b.dataset.at)); panel.append(group);
    }
  }
  function mark() {
    box.style.setProperty('--samples', `url("${sheet[look.sex]}")`); BODIES.forEach(([id], i) => { inputs.body[i].parentElement.hidden = !look.sex && HERS.has(id); }); inputs.beard.parentElement.hidden = !!look.sex || isChild(look); inputs.pack.parentElement.hidden = groups.face.hidden = isChild(look); rack(); cutsOf.forEach(({ list, title }, sex) => { list.hidden = title.hidden = sex !== look.sex; }); // men and women each have their own cuts, and all have the mixed ones
    inputs.hair.forEach((r, i) => { if (GIRLS.hair.includes(HAIR[i][0])) r.parentElement.hidden = !isGirl(look); });
    for (const part in LOWER) { const ids = wornBy(look, part), all = sheetOf(part)[look.sex], at = i => ids.indexOf(FIELDS[part][i][0]), now = ids.join(); if (shelf[part] !== now) { shelf[part] = now; inputs[part].forEach((r, i) => { const k = all.indexOf(FIELDS[part][i][0]); r.parentElement.hidden = at(i) < 0; r.nextElementSibling.style.backgroundPosition = `${k / (all.length - 1) * 100}% ${look.sex * 100}%`; }); inputs[part][0].parentElement.parentElement.append(...inputs[part].map((r, i) => [r.parentElement, at(i)]).sort((a, b) => a[1] - b[1]).map(e => e[0])); } } // men and women each have their own, in their own order
    for (const part in inputs) { const i = inputs[part]; if (Array.isArray(i)) i[look[part]].checked = true; else i.checked = !!look[part]; }
    for (const [part, colours] of [['skin', SKINS], ['hairColour', HAIRS], ['wrapColour', CLOTH], ['topColour', CLOTH], ['legsColour', CLOTH], ['shoeColour', SHOE_CLOTH]]) chosen[part].textContent = colours[look[part]][0];
    const head = idOf(look, 'hair'), wrapped = WRAPPED.has(head); groups.wrapColour.hidden = !wrapped; groups.wrapColour.querySelector('legend').firstChild.data = (HAIR[look.hair][1] + ' colour '); groups.hairColour.hidden = head === 'bald' || head === 'scarf'; undo.hidden = !before; more();
  }
  function rack() { // only the tops for men or those for women, each in their own order
    const offered = rackOf(look); if (racked === offered.join()) return; racked = offered.join(); const all = TOPS.map(([id, name], i) => { const label = inputs.top[i].parentElement, at = offered.indexOf(id); label.hidden = at < 0; label.lastChild.textContent = look.sex && HER_NAMES[id] || name; return [at, label]; }); all[0][1].parentElement.append(...all.sort((a, b) => a[0] - b[0]).map(q => q[1]));
  }
  const fits = l => rackOf(l).includes(idOf(l, 'top')) ? l : { ...l, top: 0 }; // what is not offered any more becomes a T-shirt
  const say = (text, retry = false) => { state.textContent = text; again.hidden = !retry; state.parentElement.hidden = !text; };
  function wear() { // the clothes are fetched the first time; until then the panel says so
    const slow = setTimeout(() => say('Getting the clothes ready…'), 250); lobby.dress(look, () => { clearTimeout(slow); say(''); }, () => { clearTimeout(slow); say('The clothes did not load. Check your connection.', true); });
  }
  const shod = (was, o) => was.shoeColour === usualShoe(idOf(was, 'shoes'), was.sex) ? { ...o, shoeColour: usualShoe(idOf(o, 'shoes'), o.sex) } : o; // other shoes bring their own colour, unless you chose one
  const worn = o => Object.fromEntries(['body', 'face', 'hair', 'hairColour', 'beard', 'top', 'topColour', 'legs', 'legsColour', 'shoes', 'shoeColour'].map(k => [k, o[k]])); let dressed = []; // what a girl wears and what she wears grown up
  function set(part, v) { const was = look; look = part === 'shoes' ? shod(look, { ...look, shoes: v }) : { ...look, [part]: v };
    if (isGirl(look) !== isGirl(was)) { dressed[+isGirl(was)] = worn(was); look = isGirl(look) ? { ...look, ...(dressed[1] ?? suitOf(1, true)), body: v } : { ...ofAge(look), ...dressed[0], body: v }; } look = fits(look); before = null; mark(); wear(); }
  function turn(sex) { kept[look.sex] = worn(look); look = fits(shod(look, suited({ ...look, ...(!sex && HERS.has(idOf(look, 'body')) ? { body: 0 } : {}), ...suitOf(sex, isChild(look)), ...(sex && !isChild(look) && unchosen(look) ? WOMAN : {}), beard: 0, ...kept[sex], sex }))); before = null; mark(); wear(); } // what you had chosen comes back when you turn back
  function turnTo(id, focus) { tab = id; for (const [t] of TABS) { const b = $(`#tab-${t}`), on = t === id; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; $(`#sheet-${t}`).hidden = !on; if (on && focus) b.focus(); } sheets.scrollTop = 0; more(); lobby.near(id); }
  const more = () => sheets.classList.toggle('more', sheets.scrollHeight - sheets.clientHeight - sheets.scrollTop > 6); sheets.addEventListener('scroll', more, { passive: true }); addEventListener('resize', () => { if (open) more(); }); // the last row fades while there is more below
  function close(result) { open = false; before = null; box.hidden = true; document.body.classList.remove('making'); lobby.near(null); done(result); }

  tablist.addEventListener('keydown', e => { const n = TABS.length, i = TABS.findIndex(t => t[0] === tab), to = { ArrowRight: i + 1, ArrowLeft: i - 1 + n, Home: 0, End: n - 1 }[e.code]; if (to === undefined) return; e.preventDefault(); e.stopPropagation(); turnTo(TABS[to % n][0], true); });
  again.addEventListener('click', wear); $('#makerback').addEventListener('click', () => close(null));
  $('#makersurprise').addEventListener('click', () => { const was = before ?? look; look = surprise(Math.random, look.sex); before = was; mark(); wear(); });
  undo.addEventListener('click', () => { look = before; before = null; mark(); wear(); $('#makersurprise').focus(); });
  box.addEventListener('submit', e => { e.preventDefault(); close({ look }); });
  return {
    get isOpen() { return open; }, close: () => close(null),
    open() { const mine = saved(); if (mine?.look) look = { ...mine.look }; before = null; kept = []; open = true; box.hidden = false; document.body.classList.add('making'); $('#makertitle').textContent = mine?.look ? 'Edit your character' : 'Create your character'; mark(); say(''); $('#angles [data-view=top]').textContent = 'Back'; lobby.meet(look); turnTo('body'); wear(); $('#makertitle').focus({ preventScroll: true }); },
    get look() { return write(look); },
  };
}
