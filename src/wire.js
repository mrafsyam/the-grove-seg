// The neighbours, animals and night creatures as the game server sends them: one short list of numbers for each, and only when something about it has changed.
// Used by the server (src/village.js) and by the game (src/shared.js). No rendering here.
import { angleDiff } from './geo.js';

// kind: [[name, steps in one unit, how to go from one message to the next]]. line: straight on; turn: the short way round; up: only forwards, it starts again at 0; no word: at once.
// steps 0: as it is. act: [number, seconds, 1 waves + 2 high + 4 smiles + 8 stops, what is said]
export const PHASES = ['home', 'work', 'out', 'yard', 'back', 'leave', 'enter'], CAT = ['stand', 'walk', 'sit', 'sniff', 'flee', 'held'], BIRD = ['tree', 'air', 'lawn', 'down'], ARMS = ['none', 'dribble', 'aim', 'shoot', 'look', 'pass', 'catch', 'reach', 'guard'], DOES = ['hide', 'run', 'still', 'drift'], ON = ['tree', 'lamp', 'roof', 'low', 'high'];
const at = [['x', 100, 'line'], ['z', 100, 'line'], ['h', 100, 'turn'], ['v', 20, 'line'], ['look', 20, 'line']];
export const KINDS = {
  r: [['phase', PHASES], ['stun', 1], ...at, ['act', 0]], // a neighbour; indoors or far away only the first two
  c: [...at, ['act', CAT], ['say', 1], ['stun', 1], ['by', 0]], // a cat; by: the player who carries it
  b: [['state', BIRD], ['stun', 1], ['x', 100, 'line'], ['z', 100, 'line'], ['h', 100, 'turn'], ['y', 100, 'line'], ['spread', 20, 'line'], ['pitch', 20, 'line'], ['roll', 20, 'line'], ['look', 20, 'line'], ['bow', 20, 'line'], ['power', 20, 'line'], ['call', 10, 'line']], // a crow
  p: [...at, ['up', 100, 'line'], ['arms', ARMS], ['t', 50, 'up'], ['beat', 50, 'up'], ['stun', 1], ['act', 0]], // on the basketball court
  o: [['x', 100, 'line'], ['z', 100, 'line'], ['y', 100, 'line'], ['turn', 20, 'line'], ['who', 0], ['form', 50, 'up'], ['from', 0]], // a basketball; who: whose hands it is in: a player, 0 nobody, -1 to -5 somebody on the court; form: seconds into the jump shot of player `from`, or -1
  d: [...at, ['lean', 50, 'line'], ['stun', 1], ['act', 0]], // the delivery rider
  w: [...at, ['howl', 10], ['does', DOES], ['stun', 1]], // a werewolf
  g: [...at, ['y', 100, 'line'], ['does', DOES], ['on', ON], ['fade', 20, 'line'], ['going', 0], ['stun', 1]], // the ghost
  z: [...at, ['act', 0]], // somebody who is only there during a story (src/storygame.js)
  h: [['gate', 0], ['door', 0]], // a home whose gate or door a neighbour has opened
};
const num = v => Number.isFinite(v) ? v : 0;
export function pack(id, o, short = 99) { return KINDS[id[0]].slice(0, short).map(([k, by]) => Array.isArray(by) ? Math.max(0, by.indexOf(o[k])) : by ? by === 1 ? Math.ceil(num(o[k])) : Math.round((k === 'h' ? Math.atan2(Math.sin(num(o[k])), Math.cos(num(o[k]))) : num(o[k])) * by) : o[k] ?? 0); }
export function unpack(id, a) { const o = {}; KINDS[id[0]].forEach(([k, by], i) => { if (i < a.length) o[k] = Array.isArray(by) ? by[a[i]] : by ? a[i] / by : a[i]; }); return o; }
function between(id, a, b, k) {
  if (a === b || k <= 0) return a; if (k >= 1 || a.x === undefined || b.x === undefined || Math.hypot(b.x - a.x, b.z - a.z) > 4) return k >= 1 ? b : a; const o = { ...a }; // no gliding across to another street
  for (const [n, , how] of KINDS[id[0]]) if (how === 'line' || how === 'up' && b[n] >= a[n]) o[n] = a[n] + (b[n] - a[n]) * k; else if (how === 'turn') o[n] = a[n] + angleDiff(b[n], a[n]) * k; else if (how) o[n] = b[n]; return o;
}

// What the server has told, and how it all stood at any moment of the last second. Shown a little late, so that there is nearly always a message on either side of now.
export class Story {
  constructor(delay = 180) { this.delay = delay; this.clear(); }
  clear() { this.frames = []; this.lag = null; }
  // m: { at: ms on the clock of the server, all: true if this is everything, e: { id: numbers }, x: [ids that are gone] }
  add(m, now) {
    const last = this.frames.at(-1); if (last && m.at <= last.at && !m.all) return; const lag = now - m.at; this.lag = this.lag === null || Math.abs(lag - this.lag) > 5000 ? lag : lag < this.lag ? lag : this.lag + (lag - this.lag) * 0.02;
    const all = new Map(m.all || !last ? [] : last.all); for (const id of m.x ?? []) all.delete(id); for (const id in m.e ?? {}) if (KINDS[id[0]] && Array.isArray(m.e[id])) all.set(id, unpack(id, m.e[id])); this.frames.push({ at: m.at, all }); if (this.frames.length > 30) this.frames.shift();
  }
  sample(now) { // Map of id to how it is now, or null if nothing has been heard yet
    const F = this.frames; if (!F.length) return null; const t = now - this.lag - this.delay; while (F.length > 2 && F[1].at <= t) F.shift(); const [a, b] = F; if (!b || t <= a.at) return a.all; if (t >= b.at) return b.all;
    const k = (t - a.at) / (b.at - a.at), out = new Map(); for (const [id, o] of a.all) { const q = b.all.get(id); if (q) out.set(id, between(id, o, q, k)); } return out;
  }
}
