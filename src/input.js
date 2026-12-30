// Turning thumbs, sticks and drags into riding and walking. No page access here, so it can be tested in Node.
import { angleDiff } from './geo.js';

// A thumb `x, y` away from where it landed, `reach` being a full push. Small wobbles do nothing and the middle is gentle.
export function stick(x, y, reach = 1, dead = 0.14) {
  const d = Math.hypot(x, y) / reach; if (d <= dead) return { x: 0, y: 0, much: 0 };
  const much = Math.min(1, (d - dead) / (1 - dead)), k = much / (d * reach); return { x: x * k, y: y * k, much };
}
// On a scooter only left and right matter: eased, so that a small slide is a small lean.
export const steering = x => Math.sign(x) * (0.55 * Math.abs(x) + 0.45 * x * x);
// On foot you go where you push, as seen on the screen. Returns the new heading.
export function walkTowards(h, view, s, dt) { const diff = angleDiff(view + Math.atan2(s.x, -s.y), h); return h + Math.sign(diff) * Math.min(Math.abs(diff), 9 * dt); }
// How fast the camera swings in behind you: fully when you walk ahead, not at all when you walk towards it.
export const followRate = s => 1.3 * (1 - Math.abs(Math.atan2(s.x, -s.y)) / Math.PI);
// Looking around by dragging: yaw all the way round, pitch within reason.
export const lookBy = (o, dx, dy, gain) => { o.yaw = angleDiff(o.yaw - dx * gain, 0); o.pitch = Math.max(-0.22, Math.min(0.7, o.pitch + dy * gain * 0.7)); };
