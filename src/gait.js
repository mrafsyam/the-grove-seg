// Walking, jogging and running, and the wave: how fast, and how the body moves. No rendering here, so it can be tested in Node.
export const PACES = { walk: 1, jog: 1.5, run: 3 }; // times the walking speed
export const NEXT = { walk: 'jog', jog: 'run', run: 'walk' };
// 0 walking, 0.5 jogging, 1 running
export const runniness = (v, pace) => { const r = Math.abs(v) / pace; return r <= 1.05 ? 0 : r < 1.5 ? (r - 1.05) / 0.9 : Math.min(1, 0.5 + (r - 1.5) / 3); };
// People break into a jog or a run now and then. `fit`: 1 for most, less for the old, more for somebody out for exercise.
export function changeGait(n, dt, rand, fit = 1) {
  const g = n.gait ??= { k: 'walk', left: 4 + rand() * 20 }; if ((g.left -= dt) <= 0) { const r = rand(), was = g.k; g.k = was === 'walk' ? r < 0.2 * fit ? 'run' : r < 0.55 * fit ? 'jog' : 'walk' : was === 'jog' && r < 0.3 * fit ? 'run' : 'walk'; g.left = { walk: 8 + rand() * 18, jog: (6 + rand() * 12) * Math.max(0.6, fit), run: 3 + rand() * 4 }[g.k]; }
  return PACES[g.k];
}
// One moment of the stride. w and c: sine and cosine of the stride; big: how far the legs swing; much: 0 standing, 1 moving; run: as above; leg: its length.
export function stride(b, J, { w, c, big, much, run = 0, leg, swing = 'LR', arm = 0.25, air = 0, look = 0, skirt = false }) {
  b.hips.position.copy(J.hips); b.hips.position.y += much * (-leg * (1 - Math.cos(big * 0.85)) * w * w * (1 - 0.75 * run) - run * 0.025 * c * c);
  b.hips.rotation.set(-0.03 * much - 0.1 * run * much, 0.07 * w * much, 0.02 * c * much, 'YXZ'); b.chest.rotation.set(air - 0.06 * run * much, -(0.15 + 0.08 * run) * w * much, 0, 'YXZ'); b.head.rotation.set(0.03 * much - air + 0.13 * run * much, -look + (0.08 + 0.05 * run) * w * much, 0, 'YXZ');
  for (const [s, d] of [['L', -1], ['R', 1]]) {
    const a = w * d, q = Math.max(0, c * d); b['thigh' + s].rotation.x = much * (a * big + 0.05 + run * (skirt ? 0.05 : 0.2)); b['shin' + s].rotation.x = -much * (0.06 + run * 0.16 + (0.85 + (skirt ? 0 : 0.75 * run)) * q ** 1.5); b['foot' + s].rotation.x = much * (q * 0.25 - a * 0.16 + 0.02);
    if (!swing.includes(s)) continue; b['arm' + s].rotation.set(-a * (arm + 0.3 * run) * much + air, 0, 0); b['fore' + s].rotation.set(much * (0.12 + arm * 0.4 + run * 1.25 - a * 0.12), 0, 0);
  }
}
// A raised hand on side s, on top of whatever the arm was doing. k: 0 to 1; high: a big wave to be seen from afar.
export function wave(b, s, k, t, high = false) {
  const d = s === 'R' ? 1 : -1, arm = b['arm' + s].rotation, fore = b['fore' + s].rotation, beat = Math.sin(t * (high ? 8 : 11)); arm.x += ((high ? 2.35 : 1.0) - arm.x) * k; arm.z += (d * (high ? 0.35 + 0.22 * beat : 0.5) - arm.z) * k; fore.x += ((high ? 0.5 : 1.85) - fore.x) * k; fore.z += (d * (0.1 + 0.4 * beat) - fore.z) * k;
  arm.y *= 1 - k; fore.y *= 1 - k; const hand = b['hand' + s]?.rotation; if (hand?.set) hand.set(hand.x * (1 - k), hand.y * (1 - k), hand.z * (1 - k)); // from wherever the arm was: crossed, or hands clasped
}
// For arms that are folded or full: a friendly nod.
export function nod(b, k, t) { const body = b.chest ?? b.body, p = k * Math.max(0, Math.sin(t * 3.2)); body.rotation.x -= 0.13 * p; b.head.rotation.x -= 0.24 * p; }
