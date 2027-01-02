// The line to the game server: joins the world, sends where you are, and comes back by itself when the connection drops.
import { read } from './look.js';
import { EVERY, IDLE, Track, VERSION, changed } from './friends.js';

const two = v => Math.round(v * 100) / 100;
// url: wss://... ; on: what to do when something is heard, see HEAR below
export function makeOnline(url, on = {}, { Socket = globalThis.WebSocket, clock = () => performance.now(), wait = 1000 } = {}) {
  let ws = null, as = null, id = 0, state = 'off', tries = 0, timer = 0, last = null, sent = -1e9; const people = new Map();
  const set = v => { if (v !== state) { state = v; on.state?.(v); } }, say = m => { if (ws?.readyState === 1) ws.send(JSON.stringify(m)); };
  const add = (i, n, s, l) => { const p = { id: i, name: n, look: read(l), track: new Track(), here: false }; people.set(i, p); if (s) hear(i, s); return p; }, hear = (i, s) => { const p = people.get(i); if (!p) return; if (!s) { p.here = false; p.track = new Track(); } else { p.track.add(s, clock()); p.here = true; } };
  const mark = (i, stun, safe) => { const p = people.get(i), t = clock(); if (p) { p.stunned = t + stun * 1000; p.safe = p.stunned + safe * 1000; } }, whose = i => i === id ? null : people.get(i); // whose: null is you
  const HEAR = {
    in: m => { id = m.id; tries = 0; people.clear(); for (const [i, n, s, l] of m.who) add(i, n, s, l); last = null; set('on'); on.again?.(); on.clock?.(m.time); on.world?.(null); on.tag?.(m.tag ?? null); for (const [i, stun, safe] of m.hits ?? []) mark(i, stun, safe); },
    come: m => { add(m.id, m.name, null, m.look); on.come?.(m.name); }, go: m => { const p = people.get(m.id); people.delete(m.id); if (p) on.go?.(p.name); },
    look: m => { const p = people.get(m.id); if (p) { p.look = read(m.look); p.name = m.name; } },
    w: m => on.world?.(m), clock: m => on.clock?.(m), ball: m => on.ball?.(m),
    s: m => { for (const [i, s] of m.p) hear(i, s); },
    story: m => on.story?.(m), where: m => on.where?.(m), talk: m => on.talk?.(m), scene: m => on.scene?.(m), // a story game, see storyplay.js
    say: m => { const p = people.get(m.id); if (p) on.say?.(p, String(m.text)); }, said: m => on.said?.(m), shot: m => { const p = people.get(m.id); if (p) on.shot?.(p, m.from, m.to); }, tag: m => on.tag?.(m), tagend: m => on.tagend?.(m, whose),
    hit: m => { const p = whose(m.id); if (p === undefined) return; mark(m.id, m.stun, m.safe); on.hit?.(p, whose(m.by), m); }, five: m => { const a = whose(m.a), b = whose(m.b); if (a !== undefined && b !== undefined) on.five?.(a, b); }, no: m => { as = null; people.clear(); set(['full', 'name', 'twice', 'old'].includes(m.why) ? m.why : 'refused'); },
  };
  function open() {
    clearTimeout(timer); const mine = ws = new Socket(url); mine.onopen = () => say({ t: 'hi', v: VERSION, story: 1, ...as });
    mine.onmessage = e => { if (mine !== ws) return; let m; try { m = JSON.parse(e.data); } catch { return; } HEAR[m?.t]?.(m); };
    mine.onclose = () => { if (mine !== ws) return; ws = null; people.clear(); if (!as) return; set(id ? 'again' : 'joining'); timer = setTimeout(open, Math.min(15000, wait * 2 ** tries++) * (0.75 + Math.random() * 0.5)); };
  }
  return {
    people, get id() { return id; }, get state() { return state; }, get name() { return as?.name ?? ''; }, get tries() { return tries; },
    join({ name, key }) { this.leave(); as = { name, key }; id = tries = 0; set('joining'); open(); },
    leave() { clearTimeout(timer); as = null; people.clear(); const old = ws; ws = null; old?.close(); set('off'); },
    // Every frame; s: what encode() made, or null while you are in the menu
    tell(s) { if (state !== 'on') return; const now = clock(), since = (now - sent) / 1000; if (s ? since < EVERY || since < IDLE && !changed(s, last) : last === null) return; sent = now; last = s; say({ t: 'me', s }); },
    // What you do with the others; the server decides what comes of it
    say(text) { if (state === 'on') say({ t: 'say', text }); }, shot(from, to, at, npc) { if (state === 'on') say({ t: 'shot', from: from.map(two), to: to.map(two), at: at ?? 0, npc }); }, hi(reach, horn = false) { if (state === 'on') say({ t: 'hi', reach, horn }); }, cat(i, up) { if (state === 'on') say({ t: 'cat', i, on: up }); }, ball(what, i) { if (state === 'on') say({ t: 'ball', do: what, i }); }, story(m) { if (state === 'on') say({ t: 'story', ...m }); }, wave() { if (state === 'on') say({ t: 'wave' }); }, tag(on = true) { if (state === 'on') say({ t: 'tag', on }); },
  };
}
