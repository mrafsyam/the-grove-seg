// What you see over the picture while you aim: the crosshair, a frame round whoever you are on, and a mark when you hit.
import { Vector3 } from 'three';
export function makeCrosshair(box) {
  box.insertAdjacentHTML('beforeend', `<div id="scope" aria-hidden="true"><svg id="cross" viewBox="-60 -60 120 120"><g class="under"><path/><circle r="2.600"/></g><g class="over"><path/><circle r="1.700"/></g><g class="hit"><path d="M-22-22-11-11M22-22 11-11M-22 22-11 11M22 22 11 11"/></g></svg><div id="mark"><i></i><i></i><i></i><i></i><span></span></div><b id="power"></b></div>`);
  const $ = q => box.querySelector(q), scope = $('#scope'), paths = scope.querySelectorAll('.under path, .over path'), hit = $('#cross .hit'), mark = $('#mark'), label = $('#mark span'), power = $('#power'), a = new Vector3(), b = new Vector3(); let struck = 0, gap = -1, shown = '';
  return {
    hit() { struck = 0.32; },
    // aim: see aim.js; t: { n, tall, name }; asleep: seconds they are still stunned
    draw(aim, dt, camera, name, asleep) {
      struck = Math.max(0, struck - dt); const k = aim.near; scope.hidden = k < 0.02 && !struck; if (scope.hidden) return; scope.style.opacity = Math.min(1, k * 1.15).toFixed(2); const t = aim.target, g = Math.round((7 + aim.loose * 17 + (1 - k) * 26) * 2) / 2;
      if (g !== gap) { gap = g; const d = `M0-${g}V-${g + 9}M0 ${g}V${g + 9}M-${g} 0H-${g + 9}M${g} 0H${g + 9}`; for (const p of paths) p.setAttribute('d', d); }
      scope.classList.toggle('on', !!t && !asleep); scope.classList.toggle('done', !!t && asleep > 0); hit.style.opacity = Math.min(1, struck * 5).toFixed(2); hit.style.transform = `scale(${(1 + struck * 1.6).toFixed(2)})`; const p = aim.zoom.toFixed(1) + '×'; if (power.textContent !== p) power.textContent = p;
      mark.hidden = !t; if (!t) return; const y = t.n.y ?? 0; a.set(t.n.x, y + t.tall + 0.1, t.n.z).project(camera); b.set(t.n.x, y - 0.03, t.n.z).project(camera); if (a.z > 1) { mark.hidden = true; return; }
      const X = (a.x + b.x + 2) / 4 * innerWidth, top = Math.max(8, (1 - a.y) / 2 * innerHeight), low = Math.min(innerHeight - 34, (1 - b.y) / 2 * innerHeight), h = Math.max(26, low - top), w = Math.max(24, Math.min(h * 0.52, innerWidth * 0.7)); mark.style.transform = `translate(${(X - w / 2).toFixed(1)}px,${top.toFixed(1)}px)`; mark.style.width = w.toFixed(1) + 'px'; mark.style.height = h.toFixed(1) + 'px';
      const far = Math.round(Math.hypot(t.n.x - aim.eye.x, t.n.z - aim.eye.z)), text = `${name ? name + ', ' : ''}${asleep ? `stunned ${Math.ceil(asleep)} s` : far + ' m'}`; if (text !== shown) label.textContent = shown = text;
    },
  };
}
