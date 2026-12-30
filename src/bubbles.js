// Speech bubbles over people's heads: a few page elements, moved with the picture.
import { Vector3 } from 'three';
import { strength } from './greet.js';
export function makeBubbles(box, count = 5) {
  const list = Array.from({ length: count }, () => { const e = document.createElement('div'); e.className = 'say'; e.hidden = true; box.append(e); return { e, act: null, text: '' }; }), q = new Vector3();
  return function update(who, camera) { // who: [{ n, tall }], everybody who might be talking
    const now = who.filter(p => p.n?.act?.say && p.n.act.t >= 0).slice(0, count); for (const b of list) if (!now.some(p => p.n.act === b.act)) { b.act = null; b.e.hidden = true; }
    for (const { n, tall } of now) {
      const b = list.find(b => b.act === n.act) ?? list.find(b => !b.act); if (!b) return; const { act } = n; if (b.act !== act) { b.act = act; b.e.textContent = act.say; b.e.classList.toggle('face', !/[a-z]/i.test(act.say)); }
      const far = Math.hypot(n.x - camera.position.x, n.z - camera.position.z); q.set(n.x, n.y + tall + 0.1, n.z).project(camera); const seen = q.z < 1 && Math.abs(q.x) < 1.05 && Math.abs(q.y) < 1.2, k = strength(act), size = Math.max(0.72, Math.min(1, 9 / far));
      b.e.hidden = !seen; if (!seen) continue; const w = innerWidth, x = Math.max(70, Math.min(w - 70, (q.x + 1) / 2 * w)), y = Math.max(96, (1 - q.y) / 2 * innerHeight); b.e.style.opacity = k; b.e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%) scale(${(size * (0.8 + 0.2 * k)).toFixed(3)})`;
    }
  };
}
