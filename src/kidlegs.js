// From the grown-up legs, for which bottoms and shoes are made (src/bottoms.js), to those of the son: the same clothes, as loose on him as they are on a grown-up.
// No rendering here, so it can be tested in Node.
import { LEGS, legShape } from './kidlimbs.js';
import { middle, skinAt } from './leg.js';
import { clamp, ease } from './sculpt.js';

const mix = (a, b, t) => a + (b - a) * t, TAU = Math.PI * 2, ROUND = 24, LOW = 0.13, HIGH = 0.352, ROWS = 18, SHOE = 0.6; // SHOE: how big his shoes are
const HEIGHTS = [[0, 0.056], [0.1, 0.116], [0.48, 0.25], [0.72, 0.352], [0.9, 0.455]]; // sole, ankle, knee, where the legs meet, waist
const height = y => { let i = 0; while (i < HEIGHTS.length - 2 && y > HEIGHTS[i + 1][0]) i++; const [a, b] = HEIGHTS[i], [c, d] = HEIGHTS[i + 1]; return b + (y - a) / (c - a) * (d - b); };
// How thick his leg is at every height and in every direction, felt once from its middle: [x, z, the distances]
let felt; const feel = () => felt ??= Array.from({ length: ROWS + 1 }, (_, j) => {
  const y = mix(LOW, HIGH, j / ROWS), ray = (x, z, X, Z) => { let r = 0; for (let k = 0; k < 50; k++) r -= legShape(x + X * r, y, z + Z * r) * 0.85; return r; }, [o, b, i, f] = [[1, 0], [0, 1], [-1, 0], [0, -1]].map(d => ray(LEGS, 0.036, ...d)), x = LEGS + (o - i) / 2, z = 0.036 + (b - f) / 2;
  return [x, z, Array.from({ length: ROUND }, (_, k) => ray(x, z, Math.cos(k / ROUND * TAU), Math.sin(k / ROUND * TAU)))];
});
function leg(y, turn) { const q = clamp((y - LOW) / (HIGH - LOW)) * ROWS, j = Math.min(ROWS - 1, Math.floor(q)), t = q - j, u = (turn / TAU + 1) % 1 * ROUND, i = Math.floor(u), s = u - i, [A, B] = [feel()[j], feel()[j + 1]], at = R => mix(R[2][i % ROUND], R[2][(i + 1) % ROUND], s); return [mix(A[0], B[0], t), mix(A[1], B[1], t), mix(at(A), at(B), t)]; }
const trunk = (x, y, z, o) => { o[0] = x * 0.553; o[1] = height(y); o[2] = 0.033 + (z - 0.028) * 0.59; return o; };
// Both move a point, for makeShape of wardrobe.js. legs: whatever goes round each leg; skirt: round both. lean: how far his legs are aside at a height, as he stands on his scooter
export const placed = lean => ({
  skirt: (x, y, z, arm, o) => trunk(x, y, z, o),
  legs: (x, y, z, arm, o) => {
    // what is tight follows his leg, and what is loose hangs as straight as it does on a grown-up
    const s = x < 0 ? -1 : 1, Y = height(y), [cx, cz] = middle(y), X = x * s - cx, Z = z - cz, c = Math.hypot(X, Z) || 1e-6, turn = Math.atan2(Z, X), skin = skinAt(y, turn), [kx, kz, k] = leg(Y, turn), off = c - skin, tight = k + off * 0.7, r = off < 0 ? c / skin * k : mix(tight, Math.max(k + 0.003, c * mix(0.6, 0.71, ease(0.1, 0.55, y))), ease(0.004, 0.02, off)), foot = ease(0.17, 0.1, y), up = ease(0.66, 0.82, y); trunk(x, y, z, o);
    const a = Math.max(Math.min(0.001, x * s), mix(kx + X / c * r, kx + X * SHOE, foot) + lean(Y)); o[0] = mix(s * a, o[0], up); o[1] = Y; o[2] = mix(mix(kz + Z / c * r, kz + Z * SHOE, foot), o[2], up); return o;
  } });
