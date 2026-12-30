// Names over the heads of the neighbours and the cats: small and a little see-through, so you can find somebody without the
// view filling up. Only the nearest are shown, none through a house, and none while that person's speech bubble is up.
import { Vector3 } from 'three';
export const FAR = 32, MOST = 12;
export const strengthAt = (d, far = FAR) => Math.max(0, Math.min(0.72, (far - d) / (far * 0.35) * 0.72)); // fades out with distance
// who: [{ n, tall, name, far }]; you: where the distance counts from; clear(n): nothing in the way
export const pickNamed = (who, you, clear = () => true) => who.filter(p => p.n && p.name && !(p.n.act?.say && p.n.act.t >= 0)).map(p => ({ p, d: Math.hypot(p.n.x - you.x, p.n.z - you.z) })).filter(({ p, d }) => d < (p.far ?? FAR)).sort((a, b) => a.d - b.d).slice(0, MOST).filter(({ p }) => clear(p.n));
export function makeNameTags(box) {
  const list = Array.from({ length: MOST }, () => { const e = document.createElement('div'); e.className = 'tag'; e.hidden = true; box.prepend(e); return e; }), q = new Vector3(); let now = [], tick = 0;
  return function update(who, camera, you, clear) {
    if (!who.length) now = []; else if (tick++ % 8 === 0) now = pickNamed(who, you, clear);
    list.forEach((e, i) => {
      const it = now[i]; if (!it || it.p.n.act?.say && it.p.n.act.t >= 0) { e.hidden = true; return; } const { p: { n, tall, name, far } } = it, d = Math.hypot(n.x - camera.position.x, n.z - camera.position.z); q.set(n.x, n.y + tall + 0.12, n.z).project(camera);
      const k = strengthAt(Math.hypot(n.x - you.x, n.z - you.z), far), on = k > 0.02 && q.z < 1 && Math.abs(q.x) < 1 && Math.abs(q.y) < 1; e.hidden = !on; if (!on) return; if (e.textContent !== name) e.textContent = name;
      e.style.opacity = k.toFixed(2); e.style.transform = `translate(${((q.x + 1) / 2 * innerWidth).toFixed(1)}px,${((1 - q.y) / 2 * innerHeight).toFixed(1)}px) translate(-50%,-100%) scale(${Math.max(0.8, Math.min(1, 9 / d)).toFixed(3)})`;
    });
  };
}
