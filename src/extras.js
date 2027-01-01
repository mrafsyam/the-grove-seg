// Everybody who is not a neighbour: the players on the basketball court, the delivery rider, the werewolves and the ghost.
// Their bodies are made after the start, one at a time, and only those near you are drawn.
import { makeGhost, makeRider, makeWolf } from './creatures.js';
import { Game, present } from './court.js';
import { Delivery } from './delivery.js';
import { Haunting } from './ghosts.js';
import { forward } from './geo.js';
import { Streets } from './passersby.js';
import { makeBall, makePlayer } from './players.js';
import { Pack } from './wolves.js';

export class Extras {
  constructor({ scene, W, world, ground, houses, blocked, sound, inRoad, cars }) {
    const covers = [...cars.filter(c => c.box), ...W.trees.map(([t, x, z, s]) => ({ x, z, r: (t === 1 ? 0.4 : 0.22) * s }))], at = (x, z) => world.hill.at(x, z), roads = new Streets(W.roads, () => true); Object.assign(this, { scene, world, ground, sound, at, inRoad }); this.game = new Game(W.court, (x, z) => at(x, z) + 0.04); this.pack = new Pack(covers); this.ghosts = new Haunting(world.haunts, at, blocked); this.delivery = new Delivery(roads, houses, W.grove, W.outline);
    this.on = null; this.bodies = { folk: [], wolves: [], ghosts: [] };
  }
  makers() { const { bodies: B, game, scene } = this, add = (list, i, make) => async () => { const b = await make(); b.root.visible = false; scene.add(b.root); if (list) list[i] = b; return b; }; return [...game.folk.map((p, i) => add(B.folk, i, () => makePlayer(p))), async () => { B.ball = makeBall(); B.ball.visible = false; scene.add(B.ball); }, async () => { B.rider = await add(null, 0, makeRider)(); }, ...this.pack.all.map((_, i) => add(B.wolves, i, makeWolf)), add(B.ghosts, 0, makeGhost)]; }
  async load(pause = 250) { for (const make of this.makers()) { try { await make().catch(() => new Promise(r => setTimeout(r, pause * 8)).then(make)); } catch { console.warn('Somebody could not come today.'); } await new Promise(r => setTimeout(r, pause)); } }
  jump() { this.on = null; this.pack.clear(); this.ghosts.clear(); this.delivery.clear(); } // the clock was moved by hand
  step(dt, { shared = false, /* the server moves them, here they are only drawn */ hour, day, you, facing, camera, sight, indoors, night, people = [you] }) {
    const { bodies: B, game, sound, ground } = this, away = p => Math.hypot(p.x - camera.position.x, p.z - camera.position.z), loud = (x, z, k = 9) => 1 / Math.max(1, Math.hypot(x - camera.position.x, z - camera.position.z) / k), show = (b, n, far = sight) => { const d = n ? away(n) : 1e9, on = d < far && !indoors; b.root.visible = on; if (on && b.mesh.material.opacity === 1) b.mesh.castShadow = d < sight * 0.3; return on; };
    { // the game
      const C = game.court, who = present(hour, day); if (shared) this.on = null; else if (this.on === null) { this.on = true; if (who.length) game.start(who); else game.phase = 'off'; } if (dt && !shared) game.gather(dt, who, you, facing, p => ground.settle(p)); const near = game.phase !== 'off' && away(C) < sight + 10;
      if (near && dt && !shared && game.phase === 'play') for (const e of game.step(dt, you)) { const v = loud(e.x, e.z, 6); if (v > 0.12) sound.ball(e.kind, v * e.much); }
      const held = game.state === 'held'; game.folk.forEach((p, i) => { const b = B.folk[i]; if (b && show(b, near && !p.gone ? p : null)) b.pose(p, p.stun > 0 ? 0 : dt, held && game.who === p ? game.ball : null); }); if (B.ball) { const b = game.ball; B.ball.visible = near && !indoors && !game.who.gone; B.ball.position.set(b.x, b.y, b.z); B.ball.rotation.set(held ? 0 : -b.turn, -game.court.h, 0, 'YXZ'); }
    }
    { const r = this.delivery; if (r.n?.stun > 0) r.n.v = 0; else if (dt && !shared && r.step(dt, hour, you, sight, facing) === 'horn' && B.rider) sound.beep(loud(r.n.x, r.n.z, 14)); if (r.n) r.n.y = this.at(r.n.x, r.n.z); if (B.rider && show(B.rider, r.n)) B.rider.pose(r.n, r.n.stun > 0 ? 0 : dt, night); }
    if (dt && !shared) for (const w of this.pack.step(dt, hour, you, facing, ground, { sight, people, inRoad: this.inRoad })) if (B.wolves[w.i]) sound.howl(Math.max(0.05, loud(w.n.x, w.n.z, 20)) * (indoors ? 0.3 : 1), 0.86 + w.i * 0.12);
    this.pack.all.forEach((w, i) => { if (w.n) w.n.y = this.at(w.n.x, w.n.z); const b = B.wolves[i]; if (b && show(b, w.n)) b.pose(w.n, w.n.stun > 0 ? 0 : dt); });
    { const g = this.ghosts, b = B.ghosts[0]; if (dt && !shared) g.step(dt, hour, you); if (b && show(b, g.n, Math.max(sight, 90))) b.pose(g.n, g.n.stun > 0 ? 0 : dt, g.fade * (g.n.stun > 0 ? 0.45 + 0.4 * Math.abs(Math.sin(g.n.stun * 9) * Math.sin(g.n.stun * 2.3)) : 1)); }
  }
  near() { return [...this.game.folk.filter(p => !p.gone && this.game.phase !== 'off'), ...this.pack.all.map(w => w.n), this.delivery.n].filter(Boolean); }
  // whom the stun blaster can hit. The ghost sits high up and can be seen from afar, so she can be hit from further away
  targets() { const { game, bodies: B, delivery: d } = this, on = b => () => !!b?.root.visible; return [...game.folk.map((p, i) => ({ n: p, tall: p.tall, shown: on(B.folk[i]), label: p.say })), { n: d.n, tall: 1.6, shown: on(B.rider), label: 'Delivery rider' }, ...this.pack.all.map((w, i) => ({ n: w.n, tall: 1.9, shown: on(B.wolves[i]), label: 'Werewolf', wild: true })), { n: this.ghosts.fade > 0.3 && !this.ghosts.going ? this.ghosts.n : null, tall: 1.68, shown: on(B.ghosts[0]), label: 'Ghost', wild: true, far: 90 }].filter(t => t.n && t.shown()); }
  // who has a name over the head, or something to say
  seen() { const { game, bodies: B, delivery: d } = this; return [...game.folk.filter((p, i) => B.folk[i]?.root.visible).map(p => ({ n: p, tall: p.tall, name: p.say, far: 26 })), ...(B.rider?.root.visible ? [{ n: d.n, tall: 1.72, name: 'Delivery' }] : [])]; }
}
