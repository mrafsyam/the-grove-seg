// The line to the game server: joins a room, sends where you are, and comes back by itself when the connection drops.
import { EVERY, IDLE, Track, VERSION, changed } from './friends.js';

// url: wss://... ; on: { state(what), come(name), go(name), time({ hour, day, rate }) }
export function makeOnline(url, on = {}, { Socket = globalThis.WebSocket, clock = () => performance.now(), wait = 1000 } = {}) {
  let ws = null, room = null, name = '', id = 0, state = 'off', tries = 0, timer = 0, last = null, sent = -1e9; const people = new Map();
  const set = v => { if (v !== state) { state = v; on.state?.(v); } }, say = m => { if (ws?.readyState === 1) ws.send(JSON.stringify(m)); };
  const add = (i, n, s) => { const p = { id: i, name: n, track: new Track(), here: false }; people.set(i, p); if (s) hear(i, s); return p; }, hear = (i, s) => { const p = people.get(i); if (!p) return; if (!s) { p.here = false; p.track = new Track(); } else { p.track.add(s, clock()); p.here = true; } };
  const HEAR = {
    in: m => { id = m.id; tries = 0; people.clear(); for (const [i, n, s] of m.who) add(i, n, s); last = null; set('on'); if (m.time) on.time?.(m.time); },
    come: m => { add(m.id, m.name); on.come?.(m.name); }, go: m => { const p = people.get(m.id); people.delete(m.id); if (p) on.go?.(p.name); },
    s: m => { for (const [i, s] of m.p) hear(i, s); }, time: m => on.time?.(m), no: m => { room = null; people.clear(); set(m.why === 'full' ? 'full' : 'refused'); },
  };
  function open() {
    clearTimeout(timer); const mine = ws = new Socket(url); mine.onopen = () => say({ t: 'hi', v: VERSION, room, name });
    mine.onmessage = e => { if (mine !== ws) return; let m; try { m = JSON.parse(e.data); } catch { return; } HEAR[m?.t]?.(m); };
    mine.onclose = () => { if (mine !== ws) return; ws = null; people.clear(); if (!room) return; set(id ? 'again' : 'joining'); timer = setTimeout(open, Math.min(15000, wait * 2 ** tries++) * (0.75 + Math.random() * 0.5)); };
  }
  return {
    people, get state() { return state; }, get room() { return room; }, get name() { return name; }, get tries() { return tries; },
    join(code, as) { this.leave(); room = code; name = as; id = tries = 0; set('joining'); open(); },
    leave() { clearTimeout(timer); room = null; people.clear(); const old = ws; ws = null; old?.close(); set('off'); },
    // Every frame; s: what encode() made, or null while you are in the menu
    tell(s) { if (state !== 'on') return; const now = clock(), since = (now - sent) / 1000; if (s ? since < EVERY || since < IDLE && !changed(s, last) : last === null) return; sent = now; last = s; say({ t: 'me', s }); },
    time(o) { if (state === 'on') say({ t: 'time', ...o }); },
  };
}
