// A story game as the player sees it: the notice, talking to the neighbours with their recorded voices, the board with the evidence, what is announced, and the end.
// What happens is decided by the game server (src/storygame.js); this only shows it and sends what the player does. How a story is written: docs/story-games.md
import { headingOf } from './geo.js';
import { BoxGeometry, CylinderGeometry, Group, LatheGeometry, Mesh, MeshStandardMaterial, Vector2 } from 'three';

export const TALK = 3.6, LEAVE = 5.6, GOLD = '#ffb31a', BLUE = '#4f8dff', RED = '#ff5a4d', BRASS = '#d9a441'; // metres to start a talk, and to end it
export const reading = text => 1.6 + text.length / 14; // seconds that a line stays when nobody reads it aloud
const el = (tag, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; }, far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
// What the small plate at the top says: the one thing to do next
export function nextStep(v, met = false) { // met: you have talked to the officer
  const found = v.tracks.reduce((a, t) => a + t.found.length, 0), of = v.tracks.reduce((a, t) => a + t.of, 0), talked = v.people.filter(p => p[2]).length, f = v.finale;
  if (v.phase === 'dusk') return 'Evening is falling…'; if (v.phase === 'dawn') return 'The story is over'; if (v.phase === 'ending') return v.result === 'solved' ? 'Solved! Come to the main park' : 'The case stays open';
  if (f) return f.stage === 'approach' ? f.ready.length ? 'Waiting for another player' : f.there ? `Talk to ${v.officerName} at house ${f.house}` : `Go to house ${f.house}` : f.stage === 'hunt' ? 'Stun the ghost together' : f.stage === 'bell' ? 'Listen…' : 'Watch the house';
  if (!talked && !found && !met) return `Talk to ${v.officerName} at the main park`; if (v.tracks.some(t => t.ready)) return `Bring the evidence to ${v.officerName}`; if (v.tracks.every(t => t.solved)) return `Talk to ${Math.max(1, v.needed - talked)} more`; return `Clues ${found} of ${of}, talked to ${talked}`;
}
function brassBell() { // the keepsake
  const m = new MeshStandardMaterial({ color: '#c8912f', metalness: 0.85, roughness: 0.3, emissive: '#5a3a08', emissiveIntensity: 0.5 }), wood = new MeshStandardMaterial({ color: '#4b3524', roughness: 0.9 }), g = new Group(), bell = new Mesh(new LatheGeometry([[0, 0.2], [0.035, 0.195], [0.06, 0.16], [0.068, 0.09], [0.08, 0.04], [0.108, 0.005], [0.1, 0], [0.07, 0.03]].map(p => new Vector2(...p)), 24), m), knob = new Mesh(new CylinderGeometry(0.012, 0.012, 0.05, 8), m), base = new Mesh(new BoxGeometry(0.36, 0.34, 0.36), wood);
  bell.position.y = 0.36; knob.position.y = 0.57; base.position.y = 0.17; for (const q of [bell, knob, base]) { q.castShadow = q.receiveShadow = true; g.add(q); } return g;
}

// game: { get you, get facing (in a crowd, whoever you look at is asked), get afoot, get inside, get free (nothing else is open and the game is going), nodeOf(id), toast, sound, letGo(), blink(), zap(a, b), ground(x, z), scene, cast }
export function makeStoryPlay($, online, game) {
  const chip = $('#storychip'), box = $('#storytalk'), cap = $('#storycaption'), board = $('#storyboard'), paper = $('#storynotice'), end = $('#storyend'), marks = $('#storykey');
  let v = null, where = {}, T = null, near = null, queue = [], now = null, told = null, clip = null, bell = null, ticks = 0, credits = false, met = false, doubt = 0, drawn = '';
  const hush = () => { clip?.stop(); clip = null; }, url = name => `${import.meta.env?.BASE_URL ?? './'}${v?.voices ?? ''}${name}.mp3`;
  const play = (name, done) => { hush(); if (!name) return false; const mine = clip = game.sound.clip(url(name), 1, ok => { if (clip !== mine) return; clip = null; done(ok); }); return !!mine; };
  const people = () => v ? [...v.people.map(([id, name, by]) => ({ id, name, by, kind: 'neighbour' })), { id: v.officer, name: v.officerName, kind: 'officer' }, ...v.cast.filter(c => c[0] !== v.officer && !v.people.some(p => p[0] === c[0])).map(([id, name]) => ({ id, name, kind: 'extra' }))] : [];
  const at = id => { const n = game.nodeOf(id); return n && n.x !== undefined ? n : where[id] ? { x: where[id][0], z: where[id][1] } : null; };

  // ---- talking ----
  const name = $('#storywho'), text = $('#storyline'), note = $('#storynote'), more = $('#storynext'), form = $('#storyask'), input = $('#storyanswer'), ready = $('#storyready'), alone = $('#storyalone');
  const shut = (say = true) => { if (!T) return; if (say) online.story({ do: 'bye', npc: T.npc }); T = null; if (!now?.voice) hush(); box.hidden = true; document.body.classList.remove('storytalking'); if (box.contains(document.activeElement)) document.activeElement.blur(); };
  function line(i) {
    const l = T.lines[i], last = i === T.lines.length - 1; T.i = i; T.left = reading(l.text); text.textContent = l.text; T.silent = !play(l.voice, ok => { if (T) { T.silent = true; T.left = ok ? 0.5 : reading(l.text); } });
    more.querySelector('span').textContent = last ? 'Close' : 'Next'; more.hidden = last && !!T.ask; form.hidden = !(last && T.ask === 'answer'); ready.hidden = !(last && T.ask === 'ready'); alone.hidden = ready.hidden || !T.alone;
    if (last && !T.heard) { T.heard = true; if (v?.people.some(p => p[0] === T.npc)) online.story({ do: 'heard', npc: T.npc }); }
  }
  function talked(m) {
    if (!v || !m.lines?.length) return shut(); T = { ...m, i: 0 }; if (m.npc === v.officer) met = true; name.textContent = m.name; note.textContent = m.note ?? ''; note.hidden = !m.note; input.value = ''; input.maxLength = m.long ?? 6; $('#storyquestion').textContent = m.question ?? ''; box.hidden = false; document.body.classList.add('storytalking'); line(0);
  }
  const next = () => { if (!T) return; if (T.i < T.lines.length - 1) line(T.i + 1); else if (!T.ask) shut(); };
  const ask = () => { if (!near || T) return false; online.story({ do: 'talk', npc: near.id }); return true; };
  box.addEventListener('click', e => { if (!e.target.closest('form,button')) next(); }); more.addEventListener('click', () => { more.blur(); next(); }); $('#storybye').addEventListener('click', () => shut());
  form.addEventListener('submit', e => { e.preventDefault(); const value = input.value.trim(); if (!T || !value) return input.focus(); online.story({ do: 'answer', npc: T.npc, track: T.track, value }); input.blur(); }); for (const k of ['keydown', 'keyup']) input.addEventListener(k, e => { e.stopPropagation(); if (k === 'keydown' && e.key === 'Escape') { input.blur(); shut(); } });
  for (const [b, solo] of [[ready, false], [alone, true]]) b.addEventListener('click', () => { if (T) online.story({ do: 'ready', npc: T.npc, solo }); shut(); });

  // ---- what is announced: one thing after the other, in the words of whoever says it ----
  const say = o => { queue.push(o); if (queue.length > 12) queue.shift(); };
  function captions(dt) {
    if (now && (now.left -= dt) <= 0 && (now.silent || now.left < -20)) { now = null; cap.hidden = true; } if (now || !queue.length) return; now = queue.shift(); cap.replaceChildren(); if (now.who) cap.append(el('b', now.who)); cap.append(el('span', now.text)); cap.className = now.tone ?? ''; cap.hidden = false; now.left = reading(now.text) + 1; now.silent = true;
    if (now.voice) { const mine = now; now.silent = !play(now.voice, ok => { mine.silent = true; mine.left = ok ? 0.8 : reading(mine.text); }); }
  }
  const SCENES = {
    gather: m => m.text && say(m), routes: m => m.text && say(m), say: m => m.text && say(m), lights(m) { if (m.text) say(m); game.blink(); game.sound.gust?.(); }, clue(m) { game.toast(m.text, 3200); game.sound.chime(); }, solved(m) { game.toast(m.text, 3600); game.sound.chime(true); }, ready: m => game.toast(m.text, 2600), finale(m) { say(m); game.sound.chime(true); },
    ghost: m => say({ ...m, tone: 'ghost' }), voice: m => say(m), zap: m => game.zap(m.from, m.to), bell(m) { for (let i = 0; i < 3; i++) setTimeout(() => game.sound.bell(0.5), i * 1300); queue = []; say({ text: m.by + '.' }); say(m); }, credits() { credits = true; },
  };

  // ---- the panels ----
  const panels = [board, paper, end], isOpen = () => panels.some(p => !p.hidden), close = () => { for (const p of panels) p.hidden = true; document.activeElement?.blur?.(); }, show = p => { game.letGo(); close(); p.hidden = false; p.querySelector('section').scrollTop = 0; p.querySelector('.main').focus({ preventScroll: true }); };
  for (const p of panels) { p.addEventListener('pointerdown', e => { if (e.target === p) close(); }); for (const b of p.querySelectorAll('[data-close]')) b.addEventListener('click', close); }
  const li = (list, items) => list.replaceChildren(...items);
  function fill() {
    $('#storytitle').textContent = v.title; $('#storygoal').textContent = v.objective; const f = v.finale, step = $('#storystep'); step.textContent = f ? `${f.approach} ${f.coordination}` : nextStep(v, met) + '.';
    $('#storytracks').replaceChildren(...v.tracks.map(t => { const d = el('div', '', t.solved ? 'solved' : ''), h = el('h3', t.name); h.append(el('small', t.solved ? 'Solved' : `${t.found.length} of ${t.of}`)); d.append(h); if (t.solved) d.append(el('p', t.text)); if (t.ready) d.append(el('p', `Everything is here. Talk to ${v.officerName} about it.`, 'hot')); const ul = el('ul'); li(ul, [...t.found.map(c => { const e = el('li'); e.append(el('b', c.label), el('span', c.text), el('small', `Found by ${c.by}`)); return e; }), ...Array.from({ length: t.of - t.found.length }, () => el('li', 'Not found yet', 'none'))]); d.append(ul); return d; }));
    li($('#storyrumours'), v.rumors.map(r => { const e = el('li'); e.append(el('b', r.label), el('span', r.text)); return e; })); const done = v.people.filter(p => p[2]).length; $('#storycount').textContent = `${done} of ${v.people.length}, ${v.needed} needed`; li($('#storypeople'), v.people.map(([, n, by]) => { const e = el('li', n, by ? 'done' : ''); e.append(el('small', by ? `talked to ${by}` : 'not yet')); return e; }));
  }
  function finish() {
    $('#storyendtitle').textContent = v.title; const clues = v.tracks.flatMap(t => t.found), helpers = [...new Set([...clues.map(c => c.by), ...v.people.map(p => p[2]).filter(Boolean)])]; $('#storyendtext').textContent = v.result === 'solved' ? `Solved. ${v.by?.join(' and ') ?? 'The neighbours'} contained the ghost, and ${v.victim ?? 'everybody'} is safe.` : 'The case stays open this time. What you found was careful work.';
    const dl = $('#storyendlist'); dl.replaceChildren(); for (const [a, b] of [['Clues found', `${clues.length} of ${v.tracks.reduce((a, t) => a + t.of, 0)}`], ['Neighbours heard', `${v.people.filter(p => p[2]).length} of ${v.people.length}`], ['Players who helped', helpers.join(', ') || 'Nobody yet'], ['Voices', v.credit || 'Recorded for this story']]) { dl.append(el('dt', a), el('dd', b)); } show(end);
  }
  chip.addEventListener('click', () => { chip.blur(); api.open(); });

  function off() { shut(false); hush(); v = null; where = {}; queue = []; now = null; near = null; credits = met = false; cap.hidden = chip.hidden = marks.hidden = true; if (!board.hidden || !paper.hidden) close(); game.cast.set([]); if (bell) bell.visible = false; document.body.classList.remove('story'); }
  const api = {
    on: {
      story(m) {
        if (m.off) { if (v && credits) finish(); told = null; return off(); } const was = v; v = m; doubt = 0; document.body.classList.add('story'); game.cast.set(m.cast); chip.hidden = marks.hidden = false; if (!board.hidden) fill();
        if (!was || was.id !== m.id) told = null; if (m.bell) { bell ??= game.scene.add(brassBell()).children.at(-1); bell.position.set(m.bell[0], game.ground(...m.bell), m.bell[1]); bell.visible = true; } else if (bell) bell.visible = false;
      },
      where(m) { where = m.w ?? {}; }, talk: talked, scene: m => SCENES[m.do]?.(m),
    },
    off, again() { if (v) doubt = 3; }, // connected again: if the story is over by now, nothing is heard about it
    next, ask, close, get active() { return !!v; }, get view() { return v; }, get isOpen() { return isOpen(); }, get typing() { return document.activeElement === input; }, get talking() { return !!T; }, get offer() { return T ? T.ask && T.i === T.lines.length - 1 ? null : { say: T.i < T.lines.length - 1 ? 'Next' : 'Close' } : near && { say: `Talk to ${near.name}`, heard: !!near.by }; }, bye: () => shut(),
    open() { if (!v) return; if (!board.hidden) return close(); fill(); show(board); },
    dots: () => { if (!v || v.phase === 'dawn') return []; const o = at(v.officer), f = v.finale; return [...(v.phase === 'play' ? v.people.filter(p => !p[2]).flatMap(([id, name]) => { const q = at(id); return q ? [{ x: q.x, z: q.z, tone: GOLD, small: true, name }] : []; }) : []), ...(f ? [{ x: f.x, z: f.z, tone: RED, name: `House ${f.house}` }] : []), ...(v.bell ? [{ x: v.bell[0], z: v.bell[1], tone: BRASS, name: 'The bell' }] : []), ...(o ? [{ x: o.x, z: o.z, tone: BLUE, name: v.officerName }] : [])]; },
    // the name over somebody's head; a mark for whoever has not been heard yet
    tag: id => { const p = v?.phase === 'play' && v.people.find(p => p[0] === id); return p ? p[2] ? p[1] : `💬 ${p[1]}` : null; },
    step(dt) {
      if (!v) return; if (doubt > 0 && (doubt -= dt) <= 0) return off(); const { you } = game; captions(dt); if (++ticks % 6 === 0) { const was = near?.id; near = null; let least = 99; if (game.afoot && !game.inside && v.phase !== 'dawn' && (!v.finale || v.finale.stage === 'approach')) for (const p of people()) { const n = game.nodeOf(p.id); if (!n || n.x === undefined) continue; const r = far(n, you); if (r > TALK) continue; const d = r * (1.8 - 0.8 * Math.cos(headingOf(n.x - you.x, n.z - you.z) - game.facing)) + (p.by ? 1 : 0) - (p.kind === 'officer' && !met ? 1.2 : 0) - (p.id === was ? 0.25 : 0); if (d < least) { least = d; near = p; } } const t = nextStep(v, met); if (t !== drawn) chip.querySelector('span').textContent = drawn = t; }
      if (T) { const n = game.nodeOf(T.npc); if (!game.afoot || !n || n.x === undefined || far(n, you) > LEAVE) shut(); else if (T.silent && (T.left -= dt) <= 0) { if (T.i < T.lines.length - 1) line(T.i + 1); else if (!T.ask && T.left < -4) shut(); } }
      if (game.free && !isOpen()) { if (told !== v.id && v.phase !== 'ending' && v.phase !== 'dawn') { told = v.id; $('#storyheading').textContent = v.heading; $('#storytext').textContent = v.began || v.phase === 'dusk' ? v.notice : v.late; show(paper); } else if (credits && !now && !queue.length) { credits = false; finish(); } }
    },
  };
  return api;
}
