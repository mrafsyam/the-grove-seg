// The world as the game server tells it: puts every neighbour, animal and night creature where the server says, in the same objects that the game moves by itself
// when you play alone. So everybody sees the same ones doing the same. No rendering here.
import { carry } from './catcare.js';
import { tick } from './greet.js';
import { Story } from './wire.js';

const place = ['x', 'z', 'h', 'v', 'look', 'stun'];
// game: { everybody, balls, cats, flock, extras, homes, blaster, get you, get held, hear(kind, x, z, much, i), cast: who is only there during a story (src/storycast.js), greeted(p), lost(), holder(id): [where somebody else who carries a cat is, 'kid' or 'adult'] }
export function makeShared(game, id = () => 0) {
  const { everybody, flock, extras, homes, blaster } = game, story = new Story(), open = new Map(), dazed = new Set(), names = new Map(); let on = false, doubt = 0;
  const put = (n, o) => { for (const k of place) n[k] = o[k]; return n; };
  const speak = (n, a, dt) => { if (!a) { n.act = null; n.said = 0; return false; } const fresh = n.said !== a[0]; if (fresh) { const [no, len, how, say] = a; n.said = no; n.act = { t: 0, len, wave: !!(how & 1), high: !!(how & 2), smile: !!(how & 4), stop: !!(how & 8), say: String(say) }; } else tick(n, dt); return fresh; };
  const daze = (n, tall, more, here) => { if (!(n.stun > 0)) return; here.add(n); dazed.add(n); blaster.asleep.set(n, { n, tall, wild: true, ...more }); };
  return {
    get on() { return on; }, get heard() { return story.frames.length > 0; }, idOf: n => names.get(n),
    world(m) { if (!m) return story.clear(); story.add(m, performance.now()); if (on) for (const q of m.n ?? []) game.hear(...q); },
    begin() { on = blaster.shared = true; blaster.clear(); dazed.clear(); open.clear(); }, end() { on = blaster.shared = false; blaster.clear(); dazed.clear(); story.clear(); },
    // Every frame
    step(dt) {
      const all = on && story.sample(performance.now()); if (!all) return; const here = new Set(), { you, held } = game; names.clear();
      everybody.forEach((p, i) => { const o = all.get(p.code ?? 'r' + i); if (!o) { p.n = null; p.phase = 'work'; return; } p.phase = o.phase; const out = o.x !== undefined; p.nap = out ? 0 : o.stun; if (!out) { p.n = null; if (p.m) { p.m.stun = p.nap; names.set(p.m, p.code); daze(p.m, 1, {}, here); } return; } const n = put(p.n ??= { y: 0 }, o); names.set(n, p.code); if (speak(n, o.act, dt)) game.greeted(p); daze(n, p.body?.tall ?? 1.6, { shown: () => !!p.body?.root.visible }, here); });
      game.cats.forEach((c, i) => {
        const o = all.get('c' + i), { n } = c; if (!o) return; names.set(n, 'c' + i); const mine = o.by && o.by === id(); if (c === held) { if (mine) doubt = 0; else if (o.by || (doubt += dt) > 1.5) { doubt = 0; game.lost(); } else return; if (mine) return; } else if (mine) { if (!(c.freed > 0)) { c.freed = 0; } c.freed -= dt; return; } // yours: you hold it, or have just put it down
        put(n, o); n.act = o.act; n.say = o.say ? 0.7 : 0; c.by = o.by; if (o.by) { const [at, who] = game.holder(o.by) ?? []; if (at) carry(n, at, who); return; } daze(n, 0.34, { pet: true, wild: true, shown: () => !!c.body?.root.visible }, here);
      });
      flock.birds.forEach((b, i) => { const o = all.get('b' + i); if (!o) return; Object.assign(b, o); b.flap += dt * 22 * b.power; names.set(b, 'b' + i); daze(b, 0.22, { bird: true }, here); });
      const g = extras.game, its = [...all].find(([k, o]) => k[0] === 'o' && o.who < 0)?.[1]; let some = false; g.folk.forEach((p, i) => { const o = all.get('p' + i); p.gone = !o; if (!o) return; some = true; put(p, o); p.arms = o.arms; p.t = o.t; p.beat = o.beat; p.y = g.at(p.x, p.z) + o.up; names.set(p, 'p' + i); speak(p, o.act, dt); daze(p, p.tall, {}, here); }); g.phase = some ? 'play' : 'off';
      g.state = its ? 'held' : 'loose'; g.who = its ? g.folk[-its.who - 1] : null; if (its) Object.assign(g.ball, { x: its.x, y: its.y, z: its.z, turn: its.turn }); game.balls?.hear(all);
      const d = all.get('d0'); if (d) { const n = put(extras.delivery.n ??= { y: 0 }, d); n.lean = d.lean; names.set(n, 'd0'); speak(n, d.act, dt); daze(n, 1.6, {}, here); } else extras.delivery.n = null;
      extras.pack.all.forEach((w, i) => { const o = all.get('w' + i); if (!o) return w.n = null; const n = put(w.n ??= { y: 0 }, o); n.howl = o.howl; n.does = o.does; names.set(n, 'w' + i); daze(n, 1.9, {}, here); });
      const q = all.get('g0'), G = extras.ghosts; if (q) { const n = put(G.n ??= { on: {} }, q); n.y = q.y; n.does = q.does; if (n.on.kind !== q.on) n.on = { kind: q.on }; G.fade = q.fade; G.going = !!q.going; names.set(n, 'g0'); daze(n, 1.68, {}, here); } else { G.n = null; G.fade = 0; }
      if (game.cast) { const now = new Set(); for (const [k, o] of all) if (k[0] === 'z') { const n = game.cast.node(k); if (!n) continue; put(n, o); now.add(k); speak(n, o.act, dt); } game.cast.keep(now); }
      for (const n of dazed) if (!here.has(n)) { dazed.delete(n); blaster.asleep.delete(n); }
      // gates and doors that a neighbour opens or shuts; what you open yourself stays as you left it
      for (const [k, o] of all) if (k[0] === 'h') { const was = open.get(k); if (was && was.gate === o.gate && was.door === o.door) continue; const h = homes.all.find(h => 'h' + h.n === k); if (!h || Math.hypot(h.x - you.x, h.z - you.z) > 90) continue; const l = homes.wake(h); for (const leaf of ['gate', 'door']) if (!!o[leaf] !== !!was?.[leaf]) l.open[leaf] = !!o[leaf]; open.set(k, o); }
      for (const [k, was] of open) if (!all.has(k)) { open.delete(k); const l = homes.all.find(h => 'h' + h.n === k)?.live; if (l) for (const leaf of ['gate', 'door']) if (was[leaf]) l.open[leaf] = false; }
    },
  };
}
