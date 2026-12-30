// Small talk: who smiles, waves, says hi or calls out to you, and when. No page access here, so it can be tested in Node.
import { angleDiff, forward, headingOf } from './geo.js';
import { giveWay } from './company.js';

export const HEAR = 26; // metres
const GROUPS = { malay: ['melayu', 'kopiah', 'tudung', 'batik', 'neighbour', 'guard'], tamil: ['kurta', 'saree', 'salwar', 'blouse', 'office'], punjabi: ['turban'] };
const OWN = { malay: ['Assalamualaikum!', 'Hai, apa khabar?'], tamil: ['Vanakkam!'], punjabi: ['Sat Sri Akal!'] };
const JOB = { guard: ['Selamat datang ke The Grove!', 'Hati-hati di jalan!'], sweeper: ['Hati-hati, jalan licin!'], rider: ['Ada order ni, jom!'], gardener: ['Cantik pokok ni, kan?'], tracksuit: ['Jom jogging!'] };
const HI = ['Hai!', 'Hello!', 'Apa khabar?', 'Dah makan?'], CHAT = ['Nak pergi mana?', 'Jom pergi Mercanto!', 'Cantik skuter tu!', 'Jaga diri, ya!', 'Jumpa lagi!'];
const WOMEN = ['coat', 'teen', 'maxi', 'sundress', 'tudung', 'knit', 'blouse', 'saree', 'salwar', 'hoodie', 'longcardigan', 'pyjamas', 'skirt', 'sweater', 'tshirt', 'tracksuit', 'casual', 'jeans', 'neighbour', 'aunty'];
export const pitch = name => name === 'kid' ? 1.75 : WOMEN.includes(name) ? 1.35 : 0.85; // of the voice
export const FIT = { aunty: 0.35, uncle: 0.35, kopiah: 0.7, tudung: 0.8, saree: 0.6, tracksuit: 1.7, rider: 1.2 }; // how readily they jog or run
const pick = (list, rand) => list[Math.floor(rand() * list.length)];
export const HELLO = { morning: 'Selamat pagi!', noon: 'Selamat tengah hari!', day: 'Selamat petang!', night: 'Selamat malam!' };
const INSIDE = ['Eh, masuklah!', 'Jemput minum!', 'Dah makan? Jom makan!', 'Buatlah macam rumah sendiri!'];
export function line(kind, name, { who = 'adult', time = 'day', rand = Math.random } = {}) {
  if (kind === 'call') return pick(who === 'kid' ? ['Adik! Sini kejap!', 'Hoi, adik!', 'Adik!'] : ['Boss!', 'Bang! Sini kejap!', 'Hoi, bang!'], rand);
  if (kind === 'home') return pick(INSIDE, rand);
  if (kind === 'chat') return pick([...CHAT, ...(JOB[name] ?? [])], rand);
  const g = Object.keys(GROUPS).find(k => GROUPS[k].includes(name)); return pick([...HI, HELLO[time], ...(OWN[g] ?? []), ...(OWN[g] ?? []), ...(JOB[name] ?? [])], rand);
}
const start = (n, act) => { n.act = { t: 0, len: 2.6, smile: true, wave: false, high: false, stop: false, say: '', ...act }; return n.act; };
export const strength = a => { if (!a || a.t <= 0) return 0; const k = Math.max(0, Math.min(1, a.t / 0.35, (a.len - a.t) / 0.4)); return k * k * (3 - 2 * k); };
export const tick = (n, dt) => { if (n.act && (n.act.t += dt) > n.act.len) n.act = null; };

export class Social { // folk: [{ name, n }]
  constructor(rand = Math.random) { this.rand = rand; this.gap = 2.5; }
  say(p, act) { const a = start(p.n, act); p.n.quiet = 16 + this.rand() * 32; return a; }
  update(folk, you, facing, dt, o = {}) { // returns whoever has just turned to you
    const { rand } = this, [fx, fz] = forward(facing); this.gap -= dt; let busy = 0; const now = []; for (const p of folk) if (p.n) { tick(p.n, dt); if (p.n.act) busy++; }
    for (const p of folk) {
      const n = p.n; if (!n) continue; n.quiet = (n.quiet ?? 2 + rand() * 16) - dt; if (n.act || o.indoors || this.gap > 0 || busy > 2) continue; const dx = n.x - you.x, dz = n.z - you.z, d = Math.hypot(dx, dz) || 0.01, chat = n.called > 0 && d < 4.5; if (n.called > 0) n.called -= dt;
      if (!chat && (n.quiet > 0 || d > HEAR) || (dx * fx + dz * fz) / d < 0.5 || o.clear && !o.clear(n)) continue;
      const r = rand(), says = k => line(k, p.name, { ...o, rand }), running = (n.gait?.k ?? 'walk') !== 'walk';
      if (chat) { n.called = 0; this.say(p, { say: says('chat'), stop: true, len: 3.4 }); }
      else if (d < 7) this.say(p, r < 0.25 ? { say: '😊' } : r < 0.65 ? { say: says('hi'), wave: rand() < 0.5, stop: !running && rand() < 0.4, len: 3 } : { say: '👋', wave: true });
      else if (r < 0.45 || Math.abs(you.v) > 9) this.say(p, { say: '👋', wave: true, high: d > 12 });
      else { this.say(p, { say: says('call'), wave: true, high: true, stop: true, len: 3.6 }); n.called = 25; }
      this.gap = 1.6 + rand() * 4; busy++; now.push(p);
    }
    return now;
  }
  answer(folk, you, reach, o = {}) { // you said hi, or used the horn: the nearest few answer, one after the other
    const near = folk.filter(p => p.n && !(p.n.act?.t > 0)).map(p => ({ p, d: Math.hypot(p.n.x - you.x, p.n.z - you.z) })).filter(q => q.d < reach && (!o.clear || o.clear(q.p.n))).sort((a, b) => a.d - b.d).slice(0, 3);
    near.forEach(({ p, d }, i) => this.say(p, { t: -0.5 - i * 0.7, say: line('hi', p.name, { ...o, rand: this.rand }), wave: true, high: d > 10, stop: d < 9, len: 3.2 })); return near.length;
  }
}
// What you say: a smile, a wave or a few words; you call out if the nearest person is far away.
export function greeting(folk, you, rand = Math.random, o = {}) {
  const d = Math.min(99, ...folk.filter(p => p.n).map(p => Math.hypot(p.n.x - you.x, p.n.z - you.z))), far = d > 9 && d < HEAR, r = rand();
  return start(you, far ? { say: pick(['Hoi! Sini!', 'Hello!', 'Oi, sini!'], rand), wave: true, high: true } : { say: r < 0.2 ? '😊' : pick([...HI, HELLO[o.time ?? 'day']], rand), wave: r > 0.1 });
}
// Stops and turns to face you.
export function attend(n, you, dt, ground) {
  const turn = angleDiff(headingOf(you.x - n.x, you.z - n.z), n.h); n.h += Math.sign(turn) * Math.min(Math.abs(turn), Math.min(4, Math.abs(turn) * 6) * dt); n.look = Math.max(-0.6, Math.min(0.6, angleDiff(headingOf(you.x - n.x, you.z - n.z), n.h)));
  n.v += (0 - n.v) * Math.min(1, dt * 6); if (n.v < 0.02) n.v = 0; const [fx, fz] = forward(n.h), v = n.v; n.x += fx * v * dt; n.z += fz * v * dt; giveWay(n, you); ground.settle(n); n.v = v; return n;
}
