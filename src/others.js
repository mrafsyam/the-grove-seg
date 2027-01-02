// The other players in The Grove: a model for each, moved and posed from what is heard about them. Models are used again when somebody leaves.
import { has } from './moves.js';

const TALL = { adult: 1.72, rt5: 1.6, kid: 1.02, walk: 1.02, car: 1.6, bike: 1.6 };
// hold(p, model, s, dt): what they have in their hands, after they are posed
// make(kind): the model that a player of that kind is shown as; onNew(model): once for each, after it is made
export function makeOthers(scene, { make, onNew = () => {}, label = p => p.name, hold = () => {} }) {
  const spare = {}, all = []; let shown = [];
  const take = kind => { const m = spare[kind]?.pop() ?? (m => { scene.add(m.root); all.push(m); onNew(m); return m; })(make(kind)); return m; }, give = p => { if (!p.model) return; p.model.root.visible = false; if (p.model.gun) p.model.gun.visible = false; (spare[p.model.as] ??= []).push(p.model); p.model = null; };
  const known = new Set();
  return {
    all, // every model there is, for the sky and the lamps
    get shown() { return shown; }, // [{ n, tall, name, far, p }], as the name tags want them
    update(people, now, dt, camera, sight) {
      shown = []; for (const p of known) if (people.get(p.id) !== p || !p.here) { give(p); known.delete(p); }
      for (const p of people.values()) {
        const s = p.here && p.track.sample(now, dt); if (!s) continue; known.add(p); p.at = Object.assign(p.at ?? {}, s); if (p.model && p.model.as !== s.kind) give(p); const d = Math.hypot(s.x - camera.position.x, s.z - camera.position.z), near = d < sight * 1.4;
        if (!p.model && near) { p.model = take(s.kind); p.model.as = s.kind; p.model.park?.(false); } const m = p.model; if (!m) continue; if (m.dress && m.worn !== p.look) m.dress(m.worn = p.look, undefined, () => setTimeout(() => { m.worn = undefined; }, 10000)); // their own character, or null for the father himself
        m.root.visible = near; if (!near) { if (m.gun) m.gun.visible = false; continue; }
        if (m.paint !== s.paint) m.setPaint((m.paint = s.paint) % 6); if (s.kind === 'car' && s.car && (m.type !== s.car || !m.shaped)) { m.set(s.car); m.shaped = m.person.geometry.attributes.position !== undefined; } if (s.kind === 'bike') m.set(s.car); if (s.gun && !s.move && Math.abs(s.v) < 0.1) s.move = { id: s.gun === 2 ? 'snipe' : 'shoot', t: 0 }; if (s.move && !has(m.kit, s.move.id)) s.move = null;
        m.pose(s, p.zap ? 0 : dt); hold(p, m, s, dt); shown.push({ n: p.at, tall: s.kind === 'bike' && s.car?.[0] === 'k' ? 1.1 : TALL[s.kind], name: label(p), far: 70, p });
      }
    },
  };
}
