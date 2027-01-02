// The bare leg, as a formula: the middle of it and how thick it is at every height and in every direction. The leg itself, tight clothes and socks (src/bottoms.js)
// and the feet and shoes (tools/sculpt-shoes.mjs) all follow it, so that they fit. Metres, the right leg, feet at 0, facing -z. No rendering here.
const ROWS = [[0.05, 0.131, 0.064, 0.037], [0.09, 0.131, 0.064, 0.0365], [0.13, 0.131, 0.063, 0.035], [0.17, 0.131, 0.061, 0.0355], [0.24, 0.129, 0.056, 0.042], [0.32, 0.125, 0.049, 0.0505], [0.38, 0.121, 0.043, 0.051], [0.44, 0.117, 0.036, 0.0505], [0.49, 0.114, 0.031, 0.054], [0.55, 0.11, 0.027, 0.062], [0.64, 0.104, 0.021, 0.075], [0.74, 0.098, 0.018, 0.084], [0.9, 0.092, 0.02, 0.09]];
const bell = (v, at, wide) => Math.exp(-(((v - at) / wide) ** 2));
// [x, z, radius] of the middle, smoothly from row to row
export function middle(y) {
  let i = 0; while (i < ROWS.length - 2 && y > ROWS[i + 1][0]) i++; const A = ROWS[i], B = ROWS[i + 1], P = ROWS[Math.max(0, i - 1)], Q = ROWS[Math.min(ROWS.length - 1, i + 2)], s = B[0] - A[0], t = Math.max(0, Math.min(1, (y - A[0]) / s));
  return [1, 2, 3].map(k => { const a = (B[k] - P[k]) / (B[0] - P[0]) * s, b = (Q[k] - A[k]) / (Q[0] - A[0]) * s, d = B[k] - A[k]; return A[k] + t * (a + t * (3 * d - 2 * a - b + t * (a + b - 2 * d))); });
}
// How far the skin is from that middle. turn: 0 to the outside, a quarter turn to the back, minus a quarter to the front
export const skinAt = (y, turn, r = middle(y)[2]) => { const s = Math.sin(turn), back = Math.max(0, s), front = Math.max(0, -s); return r + 0.011 * bell(y, 0.345, 0.085) * back ** 1.5 - 0.004 * bell(y, 0.3, 0.1) * front + 0.005 * bell(y, 0.485, 0.028) * front ** 3 - 0.003 * bell(y, 0.43, 0.03) * front + 0.003 * bell(y, 0.1, 0.02) * Math.cos(turn) ** 6 + 0.004 * bell(y, 0.12, 0.05) * back ** 3; };
