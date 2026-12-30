// Cyclone RT5, modelled from photos: 1545 mm wheelbase, 15-inch front and 14-inch rear wheels.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Kit, decal, lettering, loft, loftFn, materials, mirrored, panel, part, plate, ring, rod, sheet, spline, tube } from './kit.js';

export const PAINTS = [['Prestige Black', '#050506', '#7a2ad0'], ['Strong Grey', '#7d8286', '#55595e'], ['Alabaster White', '#eceae4', '#7a7e83']]; // name, bodywork, accents
const FRONT = -0.79, REAR = 0.755, STEER = -0.56;
const rbox = (w, h, d, r = 0.008) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
const flip = edge => edge.map(([u, v]) => [u, v]).reverse();

// ---- the main body surfaces, right-hand side, front to back along each row ----
const COWL = panel([
  [[0.03, 0.835, -1.02], [0.10, 0.93, -0.91], [0.165, 1.005, -0.76], [0.205, 1.05, -0.56], [0.215, 1.05, -0.36]],
  [[0.04, 0.775, -1.075], [0.135, 0.86, -0.945], [0.215, 0.935, -0.77], [0.272, 0.985, -0.56], [0.268, 1.0, -0.30]],
  [[0.045, 0.705, -1.095], [0.16, 0.745, -0.955], [0.25, 0.80, -0.775], [0.302, 0.855, -0.60], [0.286, 0.89, -0.375]],
  [[0.04, 0.655, -1.045], [0.145, 0.665, -0.925], [0.225, 0.675, -0.765], [0.27, 0.70, -0.625], [0.262, 0.735, -0.465]],
  [[0.035, 0.605, -0.965], [0.13, 0.585, -0.885], [0.212, 0.56, -0.755], [0.252, 0.555, -0.64], [0.243, 0.575, -0.52]]], 0.62);
const LOWER = panel([
  [[0.035, 0.605, -0.965], [0.13, 0.585, -0.885], [0.212, 0.56, -0.755], [0.252, 0.555, -0.64], [0.243, 0.575, -0.52]],
  [[0.07, 0.575, -0.905], [0.155, 0.53, -0.84], [0.232, 0.485, -0.72], [0.262, 0.46, -0.60], [0.246, 0.455, -0.46]],
  [[0.12, 0.555, -0.80], [0.165, 0.49, -0.745], [0.215, 0.41, -0.65], [0.238, 0.36, -0.54], [0.235, 0.335, -0.42]]], 0.5);
const SHIELD = panel([
  [[0.215, 1.05, -0.36], [0.18, 1.06, -0.42], [0.09, 1.065, -0.46], [0, 1.065, -0.47]],
  [[0.268, 1.0, -0.30], [0.2, 0.985, -0.44], [0.1, 0.97, -0.47], [0, 0.97, -0.47]],
  [[0.286, 0.89, -0.375], [0.2, 0.86, -0.49], [0.11, 0.85, -0.47], [0, 0.85, -0.455]],
  [[0.262, 0.735, -0.465], [0.2, 0.72, -0.53], [0.12, 0.70, -0.46], [0, 0.71, -0.42]],
  [[0.243, 0.575, -0.52], [0.195, 0.56, -0.54], [0.13, 0.55, -0.42], [0, 0.6, -0.35]],
  [[0.235, 0.335, -0.42], [0.2, 0.34, -0.46], [0.14, 0.38, -0.36], [0, 0.5, -0.30]]]);
const FLANK = panel([
  [[0.09, 0.575, -0.40], [0.11, 0.545, -0.16], [0.15, 0.625, 0.08], [0.185, 0.71, 0.35], [0.18, 0.80, 0.62], [0.15, 0.88, 0.88], [0.075, 0.935, 1.08]],
  [[0.135, 0.525, -0.42], [0.155, 0.495, -0.16], [0.195, 0.565, 0.10], [0.225, 0.655, 0.37], [0.22, 0.755, 0.63], [0.185, 0.845, 0.90], [0.09, 0.905, 1.115]],
  [[0.152, 0.455, -0.43], [0.168, 0.425, -0.14], [0.205, 0.465, 0.12], [0.222, 0.545, 0.38], [0.212, 0.665, 0.65], [0.172, 0.785, 0.90], [0.08, 0.865, 1.09]],
  [[0.155, 0.36, -0.43], [0.165, 0.345, -0.12], [0.18, 0.375, 0.12], [0.185, 0.455, 0.37], [0.172, 0.585, 0.64], [0.135, 0.735, 0.88], [0.065, 0.84, 1.04]]], 0.6);
const FLOOR = panel([
  [[0.15, 0.50, -0.62], [0.15, 0.365, -0.47], [0.155, 0.337, -0.24], [0.16, 0.337, 0.06], [0.17, 0.40, 0.25], [0.17, 0.445, 0.5]],
  [[0.265, 0.505, -0.63], [0.285, 0.355, -0.47], [0.295, 0.328, -0.24], [0.295, 0.328, 0.06], [0.275, 0.392, 0.25], [0.25, 0.435, 0.5]],
  [[0.285, 0.485, -0.635], [0.302, 0.335, -0.48], [0.312, 0.308, -0.24], [0.312, 0.308, 0.06], [0.29, 0.372, 0.25], [0.262, 0.418, 0.5]],
  [[0.25, 0.42, -0.60], [0.265, 0.275, -0.45], [0.265, 0.245, -0.24], [0.255, 0.245, 0.06], [0.225, 0.31, 0.27], [0.205, 0.37, 0.5]],
  [[0.09, 0.37, -0.55], [0.09, 0.22, -0.40], [0.09, 0.195, -0.24], [0.09, 0.195, 0.06], [0.09, 0.25, 0.27], [0.09, 0.31, 0.5]]]);
const SEAT = [[-0.035, 0.07, 0.605, 0.675, 2.4], [0.0, 0.112, 0.60, 0.735, 2.6], [0.12, 0.15, 0.625, 0.768, 2.7], [0.29, 0.18, 0.68, 0.772, 2.8], [0.41, 0.188, 0.715, 0.795, 2.8], [0.49, 0.182, 0.735, 0.868, 2.8], [0.57, 0.175, 0.755, 0.9, 2.8], [0.78, 0.155, 0.81, 0.922, 2.7], [0.92, 0.115, 0.855, 0.928, 2.5], [0.975, 0.055, 0.88, 0.915, 2.2]];

function wheel(r, half, rim, spokes) {
  const k = new Kit(), o = r - 0.084;
  const tyre = []; for (let i = 0; i <= 26; i++) tyre.push(spline([[o - 0.004, -half * 0.72], [o + 0.012, -half * 0.94], [o + 0.04, -half], [r - 0.018, -half * 0.78], [r, 0], [r - 0.018, half * 0.78], [o + 0.04, half], [o + 0.012, half * 0.94], [o - 0.004, half * 0.72]], i / 26));
  k.add('tyre', ring(tyre, 72));
  k.add('gold', ring([[o - 0.03, -half * 0.45], [o - 0.022, -half * 0.68], [o + 0.004, -half * 0.8], [o + 0.004, -half * 0.72], [o - 0.012, -half * 0.6], [o - 0.018, 0], [o - 0.012, half * 0.6], [o + 0.004, half * 0.72], [o + 0.004, half * 0.8], [o - 0.022, half * 0.68], [o - 0.03, half * 0.45], [o - 0.034, 0], [o - 0.03, -half * 0.45]], 72));
  for (let i = 0; i < spokes; i++) for (const s of [-1, 1]) { // paired spokes that spread towards the rim
    const a = i / spokes * Math.PI * 2, b = a + s * 0.21, P = (R, t) => [0, Math.cos(t) * R, Math.sin(t) * R], g = rod([0, 0.04, 0], [0, o - 0.024, 0], 0.017, 0.011, 8); g.scale(1.5, 1, 0.8);
    const p0 = P(0.035, a + s * 0.12), p1 = P(o - 0.02, b), len = Math.hypot(p1[1] - p0[1], p1[2] - p0[2]); const h = rod([0, 0, 0], [0, len, 0], 0.0155, 0.0105, 8); h.scale(1.7, 1, 0.8); k.add('gold', h, { at: p0, rot: [Math.atan2(p1[2] - p0[2], p1[1] - p0[1]), 0, 0] });
  }
  k.add('gold', ring([[0.001, -half * 0.55], [0.034, -half * 0.55], [0.046, -half * 0.35], [0.046, half * 0.35], [0.034, half * 0.55], [0.001, half * 0.55]], 32)); k.add('steel', new THREE.CylinderGeometry(0.012, 0.012, half * 2.4, 14), { rot: [0, 0, Math.PI / 2] });
  for (const [side, R] of rim) { // drilled brake disc with its carrier and ABS ring
    const s = new THREE.Shape(); s.absarc(0, 0, R, 0, 7); const hole = (rad, a, q) => { const h = new THREE.Path(); h.absarc(Math.cos(a) * rad, Math.sin(a) * rad, q, 0, 6.2832, true); s.holes.push(h); }; const c = new THREE.Path(); c.absarc(0, 0, R - 0.036, 0, 6.2832, true); s.holes.push(c);
    for (let i = 0; i < 24; i++) { hole(R - 0.009, i / 24 * 6.2832, 0.0033); hole(R - 0.018, (i + 0.35) / 24 * 6.2832, 0.0033); hole(R - 0.027, (i + 0.7) / 24 * 6.2832, 0.003); }
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.004, bevelEnabled: false, curveSegments: 10 }); k.add('steel', g, { at: [side, 0, 0], rot: [0, Math.PI / 2, 0] });
    k.add('satin', ring([[0.03, -0.003], [0.056, -0.003], [0.056, 0.003], [0.03, 0.003], [0.03, -0.003]], 40), { at: [side + 0.002, 0, 0] });
    for (let i = 0; i < 6; i++) { const a = i / 6 * 6.2832; k.add('satin', rod([0, Math.cos(a) * 0.05, Math.sin(a) * 0.05], [0, Math.cos(a + 0.25) * (R - 0.032), Math.sin(a + 0.25) * (R - 0.032)], 0.006, 0.006, 8), { at: [side + 0.002, 0, 0] }); k.add('chrome', new THREE.SphereGeometry(0.006, 10, 8), { at: [side + Math.sign(side) * 0.004, Math.cos(a + 0.25) * (R - 0.034), Math.sin(a + 0.25) * (R - 0.034)] }); }
  }
  k.add('rubber', rod([half * 0.3, o - 0.05, 0.01], [half * 0.5, o - 0.02, 0.01], 0.003, 0.004, 8)); return k;
}

export function rt5() {
  const mats = materials(), body = new Kit(), bars = new Kit(), c = [0, 0.7, -0.5], B = { both: true };
  // ---- front bodywork ----
  body.add('paint', sheet(COWL, 56, 36, 0, c), B).add('paint', sheet(LOWER, 44, 18, 0, c), B).add('plastic', sheet(SHIELD, 24, 40, 0, [0, 0.7, -1]), B);
  const across = (row, bulge) => (u, v) => { const [x, y, z] = COWL(u, row), t = 1 - v * 2; return [x * t, y + bulge * (1 - t * t), z]; };
  body.add('satin', sheet(across(0, 0.022), 40, 14, 0, [0, 0.6, -0.6])); // top deck under the screen
  body.add('satin', sheet((u, v) => { const [x, y, z] = COWL(0, v), t = 1 - u * 2; return [x * t, y, z - 0.014 * (1 - t * t)]; }, 12, 24, 0, c)); // nose strip
  body.add('dark', sheet((u, v) => { const [x, y, z] = LOWER(v, 1), t = 1 - u * 2; return [x * t, y - 0.01 * (1 - t * t), z]; }, 10, 20, 0, [0, 1, -0.6]));
  body.add('dark', loft([[-0.62, 0.15, 0.36, 0.56, 3], [-0.5, 0.2, 0.26, 0.9, 3], [-0.44, 0.16, 0.24, 0.8, 3]], 10, 24)); // behind the front wheel
  for (let i = 0; i < 9; i++) body.add('plastic', rbox(0.24, 0.006, 0.008, 0.002), { at: [0, 0.33 + i * 0.024, -0.625 + Math.abs(i - 2) * -0.001] });
  // headlights: dark housing, running light along the brow, projector and clear lens, all following the cowl
  const brow = [[0.07, 0.40], [0.2, 0.31], [0.34, 0.235], [0.47, 0.17]], sill = [[0.07, 0.50], [0.2, 0.555], [0.33, 0.50], [0.47, 0.185]];
  const mid = (a, b, t) => a.map((p, i) => [p[0] + (b[i][0] - p[0]) * t, p[1] + (b[i][1] - p[1]) * t]), lamp = (a, b, t0, t1) => part(COWL, mid(a, b, t0), mid(a, b, t1), true);
  body.add('dark', sheet(lamp(brow, sill, 0, 1), 30, 12, 0.002, c), B).add('lamp', sheet(lamp(brow, sill, 0.05, 0.24), 30, 4, 0.0045, c), B).add('chrome', sheet(lamp(brow, sill, 0.9, 1), 30, 2, 0.006, c), B).add('chrome', sheet(lamp(brow, sill, 0, 0.045), 30, 2, 0.006, c), B);
  const cell = (u0, u1, t0, t1) => { const at = (u, t) => { const s = (u - 0.07) / 0.4, i = Math.min(2, Math.floor(s * 3)), k = s * 3 - i, y = e => e[i][1] + (e[i + 1][1] - e[i][1]) * k; return [u, y(brow) + (y(sill) - y(brow)) * t]; }; return part(COWL, [at(u0, t0), at(u1, t0)], [at(u0 + 0.008, t1), at(u1 - 0.012, t1)], true); };
  for (const [a, b] of [[0.095, 0.175], [0.185, 0.265], [0.275, 0.345]]) body.add('chrome', sheet(cell(a, b, 0.36, 0.84), 6, 5, 0.0035, c), B).add('dark', sheet(cell(a + 0.007, b - 0.007, 0.42, 0.79), 6, 5, 0.005, c), B).add('lamp', sheet(cell(a + 0.02, b - 0.02, 0.5, 0.7), 6, 4, 0.0065, c), B);
  body.add('lens', sheet(lamp(brow, sill, 0, 1), 30, 12, 0.011, c), B);
  body.add('chrome', sheet(part(LOWER, [[0.14, 0.16], [0.5, 0.1]], [[0.13, 0.34], [0.46, 0.3]]), 16, 3, 0.002, c), B).add('amber', sheet(part(LOWER, [[0.155, 0.19], [0.485, 0.13]], [[0.145, 0.31], [0.455, 0.27]]), 16, 3, 0.005, c), B); // indicators
  for (const [a, b] of [[[[0.4, 0.60], [0.74, 0.555]], 0.02], [[[0.3, 0.735], [0.66, 0.70]], 0.02]]) body.add('dark', sheet(part(COWL, a, a.map(([u, v], i) => [u + 0.01, v + (i ? 0.004 : b)])), 14, 2, 0.0015, c), B); // slits in the side panel
  body.add('satin', sheet(part(COWL, [[0.0, 0.93], [0.5, 0.97], [1, 0.96]], [[0.0, 1], [0.5, 1], [1, 1]]), 30, 3, 0.002, c), B);
  // screen: smoked lower half, clear above, on two black brackets
  const screen = (y0, y1) => (u, v) => { const t = y1 + (y0 - y1) * v, x = (u * 2 - 1) * (0.2 - 0.07 * t - 0.03 * Math.max(0, t - 0.8) * 5 * Math.abs(u * 2 - 1)); return [x, 0.935 + t * 0.475 - Math.abs(x) * 0.16, -0.925 + t * 0.35 + t * t * 0.03 + x * x * 3.4]; };
  body.add('smoke', sheet(screen(0, 0.55), 26, 16)).add('lens', sheet(screen(0.5, 1), 26, 14)).add('lens', sheet(screen(0.5, 1), 26, 14, 0.003));
  body.add('satin', rbox(0.022, 0.2, 0.014), { at: [0.085, 1.09, -0.745], rot: [0.6, 0, 0], ...B }).add('chrome', new THREE.SphereGeometry(0.007, 12, 8), { at: [0.09, 1.05, -0.795], ...B }).add('chrome', new THREE.SphereGeometry(0.007, 12, 8), { at: [0.088, 1.14, -0.74], ...B });
  body.add('dark', sheet((u, v) => { const p = across(0, 0.024)(0.16 + v * 0.06, 0.24 + u * 0.52); return p; }, 14, 4, 0.002, [0, 0.6, -0.6]));
  // dashboard
  body.add('satin', loft([[-0.76, 0.13, 1.0, 1.07, 3], [-0.62, 0.15, 1.02, 1.145, 3], [-0.54, 0.14, 1.03, 1.13, 3], [-0.5, 0.12, 1.03, 1.09, 3]], 18, 24)).add('dark', rbox(0.215, 0.115, 0.02, 0.01), { at: [0, 1.17, -0.59], rot: [-0.75, 0, 0] });
  // mirrors on broad stalks from the cowl
  body.add('satin', loft([[-0.055, 0.02, -0.03, 0.03, 2.6], [0, 0.034, -0.052, 0.045, 2.8], [0.06, 0.02, -0.03, 0.03, 2.4]], 12, 20), { at: [0.232, 0.985, -0.735], rot: [0.55, 0, -0.35], ...B });
  const stalk = (u, v) => { const [x, y, z] = spline([[0.235, 0.975, -0.745], [0.262, 1.06, -0.725], [0.292, 1.15, -0.695], [0.318, 1.225, -0.665]], u), a = v * 6.2832, w = spline([0.043, 0.033, 0.03, 0.036], u); return [x + Math.sin(a) * 0.014, y, z + Math.cos(a) * w]; };
  body.add('satin', sheet(stalk, 20, 24, 0, [0.27, 1.1, -0.71]), B);
  body.add('satin', loft([[-0.065, 0.045, -0.03, 0.03, 2.4], [-0.04, 0.078, -0.046, 0.045, 2.9], [0.0, 0.092, -0.056, 0.054, 3.2], [0.022, 0.092, -0.056, 0.054, 3.4]], 18, 36), { at: [0.345, 1.262, -0.645], rot: [0, 0.12, -0.06], ...B }).add('mirror', loft([[0, 0.084, -0.048, 0.046, 3.4], [0.003, 0.084, -0.048, 0.046, 3.4]], 2, 36), { at: [0.348, 1.262, -0.6225], rot: [0, 0.12, -0.06], ...B });

  // ---- middle and tail ----
  body.add('paint', loft([[-0.46, 0.115, 0.32, 0.665, 2.8], [-0.34, 0.12, 0.3, 0.585, 3], [-0.18, 0.12, 0.29, 0.545, 3], [-0.06, 0.125, 0.29, 0.565, 3], [0.06, 0.14, 0.3, 0.64, 3]], 30, 36));
  body.add('paint', sheet(FLANK, 72, 26, 0, [0, 0.6, 0.35]), B).add('dark', loft([[0.0, 0.13, 0.33, 0.62, 3], [0.35, 0.165, 0.45, 0.71, 3], [0.62, 0.155, 0.62, 0.8, 3], [0.88, 0.12, 0.75, 0.87, 3], [1.06, 0.06, 0.84, 0.92, 2.6]], 24, 24));
  body.add('satin', sheet(part(FLANK, [[0.3, 0.9], [0.6, 0.86], [0.95, 0.9]], [[0.3, 1], [0.6, 1], [0.95, 1]]), 40, 3, 0.002, [0, 0.6, 0.35]), B).add('dark', sheet(part(FLANK, [[0.2, 0.42], [0.45, 0.47], [0.66, 0.42]], [[0.2, 0.425], [0.45, 0.495], [0.66, 0.425]]), 40, 2, 0.0015, [0, 0.6, 0.35]), B);
  body.add('seat', loft(SEAT, 64, 48)); const top = loftFn(SEAT);
  for (const v of [0.09, 0.41]) { const pts = []; for (let i = 0; i <= 40; i++) { const p = top(0.08 + i / 40 * 0.86, v); pts.push([p[0] * 1.004, p[1] + 0.0008, p[2]]); } body.add('stitch', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), 90, 0.0014, 5)); }
  body.add('seat', sheet((u, v) => { const w = 0.115 - 0.035 * v, p = top(0.6 - 0.105 * v, 0.25 - (u - 0.5) * 0.36 * (w / 0.115)); return [p[0], p[1] + 0.004, p[2] - 0.004]; }, 16, 12, 0, [0, 0.7, 0.6])); // rider's back pad
  body.add('plastic', sheet(FLOOR, 56, 44, 0, [0.17, 0.3, 0]), B).add('rubber', sheet(part(FLOOR, [[0.06, 0.05], [0.7, 0.05]], [[0.06, 0.235], [0.7, 0.235]]), 50, 8, 0.003, [0.2, 0.2, -0.1]), B);
  for (const u of [0.12, 0.2, 0.3, 0.39, 0.48, 0.57, 0.66]) { const p = FLOOR(u, 0.14), q = FLOOR(u + 0.02, 0.14), rx = -Math.atan2(q[1] - p[1], q[2] - p[2]); for (const s of [-1, 1]) body.add('rubber', new THREE.CapsuleGeometry(0.0075, 0.03, 4, 8), { at: [p[0] + s * 0.014, p[1] + 0.006, p[2]], rot: [rx + Math.PI / 2, 0, s * 0.75], ...B }); if (u !== 0.3) for (const v of [0.07, 0.215]) { const t = FLOOR(u + 0.045, v); body.add('chrome', new THREE.SphereGeometry(0.0045, 8, 6), { at: [t[0], t[1] + 0.003, t[2]], ...B }); } }
  body.add('accent', sheet(part(FLANK, [[0.02, 0.12], [0.13, 0.40]], [[0.03, 0.48], [0.135, 0.44]], true), 8, 6, 0.004, [0, 0.4, -0.2]), B); // coloured wedge by the knee
  body.add('accent', rbox(0.04, 0.075, 0.035, 0.006), { at: [-0.09, 0.81, -0.445] }).add('dark', rbox(0.028, 0.04, 0.02, 0.004), { at: [-0.09, 0.815, -0.425] });
  body.add('satin', ring([[0.001, 0], [0.016, 0], [0.018, 0.012], [0.001, 0.014]], 20), { at: [0.09, 0.93, -0.455], rot: [0, -Math.PI / 2, 0] }).add('chrome', rbox(0.006, 0.02, 0.022, 0.002), { at: [0.09, 0.93, -0.435] });
  // crash bars with yellow fog lights
  body.add('satin', tube([[0.2, 0.55, -0.74], [0.27, 0.545, -0.735], [0.325, 0.49, -0.67], [0.338, 0.375, -0.545], [0.338, 0.295, -0.42], [0.338, 0.278, -0.25], [0.338, 0.278, -0.05], [0.342, 0.272, 0.03], [0.36, 0.235, 0.065]], 0.0135, 14), B).add('rubber', tube([[0.33, 0.47, -0.65], [0.338, 0.375, -0.545], [0.338, 0.3, -0.425]], 0.0195, 16), B).add('satin', rod([0.28, 0.29, -0.38], [0.338, 0.284, -0.37], 0.01), B).add('satin', rod([0.28, 0.27, -0.06], [0.338, 0.278, -0.06], 0.01), B);
  for (const [x, y, z] of [[0.262, 0.49, -0.765], [0.33, 0.228, -0.36]]) { body.add('satin', rbox(0.06, 0.044, 0.05, 0.007), { at: [x, y, z], ...B }).add('dark', rbox(0.066, 0.05, 0.012, 0.004), { at: [x, y, z - 0.024], ...B }); for (const s of [-1, 1]) body.add('yellow', new THREE.SphereGeometry(0.0125, 16, 10), { at: [x + s * 0.0145, y, z - 0.028], scale: [1, 1, 0.5], ...B }); body.add('satin', rod([x, y + 0.015, z], [x + 0.03, y + 0.05, z + 0.02], 0.006), B); }

  // ---- engine side (left), exhaust (right), rear suspension ----
  body.add('dark', loft([[0.1, 0.09, 0.21, 0.4, 3], [0.35, 0.1, 0.2, 0.46, 3], [0.6, 0.075, 0.24, 0.42, 3], [0.7, 0.05, 0.26, 0.36, 3]], 14, 20));
  const cvt = [[0.2, 0.355], [0.3, 0.425], [0.5, 0.435], [0.74, 0.405], [0.93, 0.375], [0.985, 0.31], [0.93, 0.235], [0.74, 0.2], [0.45, 0.205], [0.26, 0.255]];
  body.add('plastic', plate(cvt, 0.12, -0.205, 0.018, true)).add('satin', plate(cvt.map(([z, y]) => [0.6 + (z - 0.6) * 0.82, 0.315 + (y - 0.315) * 0.72]), 0.02, -0.216, 0.006, true)).add('accent', plate([[0.40, 0.262], [0.46, 0.335], [0.80, 0.385], [0.76, 0.33], [0.55, 0.275]], 0.014, -0.224, 0.004));
  for (let i = 0; i < 6; i++) body.add('satin', rbox(0.01, 0.006, 0.1, 0.002), { at: [-0.219, 0.245 + i * 0.013, 0.72 + i * 0.016], rot: [-0.25, 0, 0] });
  for (const [z, y] of [[0.27, 0.36], [0.5, 0.418], [0.93, 0.34], [0.75, 0.218], [0.45, 0.222]]) body.add('chrome', new THREE.CylinderGeometry(0.006, 0.006, 0.008, 6), { at: [-0.207, y, z], rot: [0, 0, Math.PI / 2] });
  const box = [[0.47, 0.475], [0.56, 0.555], [0.74, 0.585], [0.95, 0.56], [1.02, 0.505], [0.96, 0.45], [0.72, 0.435]];
  body.add('plastic', plate(box, 0.11, -0.2, 0.02, true)).add('accent', plate([[0.70, 0.462], [0.78, 0.50], [1.0, 0.535], [1.0, 0.5], [0.94, 0.463]], 0.014, -0.207, 0.004)); for (let i = 0; i < 4; i++) body.add('satin', rbox(0.012, 0.008, 0.2 - i * 0.025, 0.003), { at: [-0.2, 0.555 - i * 0.017, 0.68], rot: [-0.09, 0, 0] });
  body.add('steel', tube([[0.08, 0.25, 0.12], [0.14, 0.2, 0.25], [0.19, 0.24, 0.42], [0.2, 0.33, 0.56]], 0.021, 14));
  body.add('plastic', loft([[0.52, 0.035, 0.29, 0.37, 2.4, 0.2], [0.58, 0.058, 0.285, 0.42, 2.6, 0.205], [0.72, 0.066, 0.31, 0.47, 2.8, 0.212], [1.0, 0.07, 0.385, 0.555, 2.8, 0.218], [1.1, 0.062, 0.425, 0.57, 2.6, 0.218], [1.13, 0.046, 0.45, 0.555, 2.4, 0.218]], 36, 32)).add('satin', plate([[0.62, 0.36], [0.68, 0.425], [0.98, 0.51], [1.0, 0.46], [0.72, 0.37]], 0.012, 0.293, 0.004)).add('steel', ring([[0.02, -0.01], [0.034, -0.01], [0.034, 0.014], [0.02, 0.014], [0.02, -0.01]], 28), { at: [0.218, 0.5, 1.13], rot: [0, Math.PI / 2, 0] }).add('dark', new THREE.CircleGeometry(0.022, 20), { at: [0.218, 0.5, 1.133] });
  for (const s of [-1, 1]) { const a = [s * 0.135, 0.385, 0.80], b = [s * 0.142, 0.70, 0.665], P = t => a.map((n, i) => n + (b[i] - n) * t), coil = []; for (let i = 0; i <= 120; i++) { const t = 0.12 + i / 120 * 0.68, q = P(t), w = i / 120 * 8 * 6.2832; coil.push(new THREE.Vector3(q[0] + Math.cos(w) * 0.027, q[1] + Math.sin(w) * 0.027 * 0.39, q[2] + Math.sin(w) * 0.027 * 0.92)); }
    body.add('steel', rod(a, b, 0.009)).add('satin', rod(P(0.75), P(0.97), 0.021)).add('satin', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(coil), 260, 0.0052, 7)).add('satin', rod(P(0.06), P(0.13), 0.026)).add('accent', rod(P(0.14), P(0.2), 0.0275)).add('accent', rod([s * 0.142, 0.63, 0.735], [s * 0.142, 0.705, 0.715], 0.018)); }
  const guard = (R, half, a0, a1, drop) => (u, v) => { const t = v * 2 - 1, a = a0 + (a1 - a0) * u, r = R - drop * Math.abs(t) ** 2.4; return [t * half, Math.sin(a) * r, Math.cos(a) * r]; };
  body.add('satin', sheet(guard(0.297, 0.082, 0.35, 2.3, 0.05), 34, 16, 0, [0, 0, 0]), { at: [0, 0.262, REAR] });
  body.add('satin', loft([[0.96, 0.075, 0.74, 0.86, 3], [1.04, 0.06, 0.7, 0.86, 3], [1.09, 0.05, 0.7, 0.84, 3]], 10, 20)).add('satin', rbox(0.1, 0.3, 0.016), { at: [0, 0.66, 1.15], rot: [-0.42, 0, 0] }).add('dark', rbox(0.19, 0.125, 0.006), { at: [0, 0.605, 1.185], rot: [-0.42, 0, 0] }).add('amber', rbox(0.075, 0.022, 0.026, 0.008), { at: [0.105, 0.7, 1.135], ...B }).add('red', rbox(0.06, 0.025, 0.008), { at: [0, 0.7, 1.146], rot: [-0.42, 0, 0] });
  body.add('dark', loft([[1.04, 0.115, 0.845, 0.93, 3], [1.095, 0.11, 0.85, 0.925, 3], [1.115, 0.085, 0.86, 0.915, 3]], 10, 30)).add('tail', loft([[1.085, 0.122, 0.872, 0.893, 3], [1.112, 0.108, 0.873, 0.892, 3], [1.121, 0.085, 0.875, 0.89, 3]], 8, 28)).add('tail', rbox(0.022, 0.04, 0.05, 0.008), { at: [0.105, 0.885, 1.075], rot: [0, 0.35, 0], ...B });
  // grab rails and luggage plate
  body.add('satin', tube([[0.165, 0.845, 0.6], [0.19, 0.905, 0.74], [0.182, 0.965, 0.93], [0.15, 1.0, 1.07], [0.085, 1.008, 1.14]], 0.0145, 14), B);
  const s = new THREE.Shape(); [[-0.085, -0.13], [0.085, -0.13], [0.115, -0.07], [0.1, 0], [0.125, 0.08], [0.09, 0.125], [-0.09, 0.125], [-0.125, 0.08], [-0.1, 0], [-0.115, -0.07]].forEach((p, i) => i ? s.lineTo(...p) : s.moveTo(...p));
  for (let r = 0; r < 7; r++) for (const q of [-1, 0, 1]) { const h = new THREE.Path(), x = q * 0.052 + (r % 2 ? 0.008 : -0.008), y = -0.1 + r * 0.032; h.moveTo(x - 0.018, y); h.lineTo(x + 0.018, y + 0.006); h.lineTo(x + 0.018, y + 0.016); h.lineTo(x - 0.018, y + 0.01); s.holes.push(h); }
  body.add('plastic', new THREE.ExtrudeGeometry(s, { depth: 0.01, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 2 }), { at: [0, 1.035, 1.03], rot: [Math.PI / 2 - 0.02, 0, 0] }); for (const x of [-0.07, 0.07]) for (const z of [0.94, 1.12]) body.add('rubber', new THREE.CylinderGeometry(0.012, 0.014, 0.014, 16), { at: [x, 1.044, z] }); body.add('satin', rbox(0.17, 0.02, 0.05), { at: [0, 1.012, 1.08] });
  // ---- steering: fork, mudguard, bars. Built around the steering axis ----
  const Z = -STEER, f = (z) => z + Z;
  for (const s of [-1, 1]) { bars.add('satin', rod([s * 0.092, 0.27, f(FRONT + 0.01)], [s * 0.092, 0.5, f(-0.715)], 0.027, 0.029)).add('steel', rod([s * 0.092, 0.48, f(-0.72)], [s * 0.092, 0.74, f(-0.635)], 0.0185)).add('satin', plate([[f(-0.72), 0.5], [f(-0.77), 0.52], [f(-0.85), 0.40], [f(-0.83), 0.29], [f(-0.775), 0.25], [f(-0.745), 0.33]], 0.012, s * 0.128, 0.004)).add('chrome', new THREE.CylinderGeometry(0.014, 0.014, 0.012, 6), { at: [s * 0.122, 0.2745, f(FRONT)], rot: [0, 0, Math.PI / 2] }).add('chrome', new THREE.SphereGeometry(0.006, 8, 6), { at: [s * 0.13, 0.45, f(-0.77)] }); }
  for (const s of [-1, 1]) bars.add('gold', rbox(0.045, 0.085, 0.05, 0.01), { at: [s * 0.088, 0.31, f(-0.665)], rot: [0.35, 0, 0] }).add('gold', rbox(0.055, 0.035, 0.03, 0.008), { at: [s * 0.095, 0.345, f(-0.67)], rot: [0.35, 0, 0] });
  bars.add('paint', sheet((u, v) => { const w = 1 - 0.75 * Math.max(0, (u - 0.72) / 0.28) ** 2; return guard(0.302, 0.088 * w, 0.42, Math.PI - 0.34, 0.06)(u, v); }, 44, 22, 0, [0, 0, 0]), { at: [0, 0.2745, f(FRONT)] });
  bars.add('paint', sheet((u, v) => { const a = 1.25 + u * 1.55, r = 0.292 - v * 0.1 * Math.sin(u * Math.PI) ** 0.7 - 0.045; return [0.088 + 0.018 * Math.sin(v * Math.PI), Math.sin(a) * r + 0.006, Math.cos(a) * r]; }, 30, 8, 0, [0, 0, 0]), { at: [0, 0.2745, f(FRONT)], ...B });
  bars.add('satin', loft([[f(-0.53), 0.07, 1.0, 1.03, 2.6], [f(-0.49), 0.15, 1.01, 1.06, 2.8], [f(-0.44), 0.12, 1.03, 1.07, 2.6], [f(-0.41), 0.07, 1.035, 1.06, 2.4]], 16, 28)).add('satin', tube([[0.08, 1.06, f(-0.5)], [0.17, 1.085, f(-0.485)], [0.25, 1.1, f(-0.455)], [0.385, 1.092, f(-0.405)]], 0.0112, 12), B);
  const G0 = [0.262, 1.0995, f(-0.451)], G1 = [0.392, 1.0915, f(-0.402)]; bars.add('rubber', rod(G0, G1, 0.0178, 0.0168, 20), B).add('rubber', rod([0.262, 1.0995, f(-0.451)], [0.268, 1.0992, f(-0.449)], 0.025), B).add('satin', rod(G1, [0.418, 1.0898, f(-0.392)], 0.019, 0.0175, 20), B); for (let i = 1; i < 9; i++) { const t = i / 9, p = G0.map((n, j) => n + (G1[j] - n) * t); bars.add('rubber', new THREE.TorusGeometry(0.0176, 0.0013, 5, 20), { at: p, rot: [0, Math.PI / 2 - 0.36, 0], ...B }); }
  bars.add('satin', rbox(0.05, 0.045, 0.042, 0.01), { at: [0.232, 1.1, f(-0.462)], rot: [0, -0.36, 0], ...B }).add('satin', rbox(0.052, 0.034, 0.05, 0.01), { at: [0.205, 1.118, f(-0.505)], rot: [0, -0.36, 0], ...B }).add('steel', tube([[0.2, 1.098, f(-0.515)], [0.27, 1.09, f(-0.52)], [0.34, 1.082, f(-0.488)], [0.395, 1.078, f(-0.452)]], 0.0062, 10), B).add('steel', new THREE.SphereGeometry(0.0105, 14, 10), { at: [0.398, 1.078, f(-0.45)], ...B });
  bars.add('red', rbox(0.014, 0.01, 0.008, 0.003), { at: [0.222, 1.115, f(-0.441)] }).add('white', rbox(0.012, 0.01, 0.006, 0.002), { at: [0.24, 1.1, f(-0.4365)], ...B }).add('satin', rbox(0.045, 0.05, 0.035, 0.007), { at: [0.13, 1.135, f(-0.5)], ...B }).add('dark', tube([[0.2, 1.1, f(-0.52)], [0.16, 1.13, f(-0.57)], [0.1, 1.09, f(-0.6)], [0.07, 1.0, f(-0.6)]], 0.0045, 7), B).add('accent', rbox(0.02, 0.018, 0.02, 0.004), { at: [-0.13, 1.168, f(-0.5)] });

  // ---- lettering ----
  const words = lettering('CYCLONE', { w: 1024, h: 150, draw: (g, w, h) => { g.font = '800 128px "Barlow Condensed", Arial'; g.textBaseline = 'middle'; const m = g.createLinearGradient(0, 20, 0, h - 20); m.addColorStop(0, '#ffffff'); m.addColorStop(0.55, '#c9cdd2'); m.addColorStop(1, '#f4f5f6'); g.fillStyle = m; g.save(); g.scale(1.55, 1); let x = 14; for (const ch of 'CYCLONE') { g.fillText(ch, x, h / 2); x += g.measureText(ch).width + 34; } g.restore(); } });
  const small = lettering('ABS.TCS', { w: 512, h: 64, font: '600 44px "Barlow Condensed", Arial', color: '#aeb3b8' }), rt = lettering('RT5', { w: 256, h: 96, font: 'italic 800 92px "Barlow Condensed", Arial', color: '#e9ebee' });
  const bolt = lettering('', { w: 512, h: 200, draw: (g, w, h) => { const m = g.createLinearGradient(0, 0, w, 0); ['#7dffb0', '#ffb3f0', '#a5b8ff', '#fff2a0', '#8df3ff'].forEach((q, i) => m.addColorStop(i / 4, q)); g.strokeStyle = m; g.lineCap = g.lineJoin = 'round'; let seed = 5; const r = () => (seed = seed * 16807 % 2147483647) / 2147483647; const go = (x, y, dx, n, lw) => { g.lineWidth = lw; g.beginPath(); g.moveTo(x, y); for (let i = 0; i < n; i++) { x += dx * (0.6 + r()); y += (r() - 0.5) * 46; y = Math.min(h - 10, Math.max(10, y)); g.lineTo(x, y); if (lw > 2 && r() < 0.6) { g.stroke(); go(x, y, dx * 0.6, 4, lw * 0.55); g.lineWidth = lw; g.beginPath(); g.moveTo(x, y); } } g.stroke(); }; go(20, 130, 34, 13, 5.5); } });
  mats.words = decal(words, { metalness: 0.7, roughness: 0.2 }); mats.small = decal(small); mats.rt = decal(rt); mats.bolt = decal(bolt, { roughness: 0.15, metalness: 0.3 });
  mats.dash = new THREE.MeshBasicMaterial({ map: lettering('', { w: 512, h: 256, draw: (g, w, h) => { g.fillStyle = '#06090d'; g.fillRect(0, 0, w, h); g.strokeStyle = '#2f8fd0'; g.lineWidth = 12; g.beginPath(); g.arc(w / 2, 142, 96, 2.5, 6.0); g.stroke(); g.fillStyle = '#fff'; g.font = '700 104px "Barlow Condensed", Arial'; g.textAlign = 'center'; g.fillText('0', w / 2, 168); g.font = '600 26px Barlow, Arial'; g.fillText('km/h', w / 2, 204); g.textAlign = 'left'; g.fillText('ABS  TCS', 24, 40); g.fillText('18 L', 24, 226); g.textAlign = 'right'; g.fillText('RT5', w - 24, 40); } }) });
  const stickers = [['words', COWL, [[0.60, 0.385], [0.96, 0.265]], [[0.605, 0.485], [0.96, 0.365]]], ['small', COWL, [[0.3, 0.80], [0.56, 0.77]], [[0.305, 0.85], [0.56, 0.82]]], ['rt', FLANK, [[0.83, 0.3], [0.93, 0.28]], [[0.81, 0.58], [0.92, 0.56]]], ['bolt', FLANK, [[0.62, 0.3], [0.8, 0.28]], [[0.62, 0.78], [0.8, 0.76]]]];
  for (const [m, S, a, b] of stickers) { const out = S === COWL ? c : [0, 0.6, 0.35]; body.add(m, sheet(part(mirrored(S), a, b), 24, 4, 0.0022, out)); body.add(m, sheet(part(S, flip(a), flip(b)), 24, 4, 0.0022, out)); }
  body.add('dash', new THREE.PlaneGeometry(0.195, 0.097), { at: [0, 1.1775, -0.5815], rot: [-0.75, 0, 0] });

  const stand = new Kit().add('satin', rod([-0.13, 0.25, 0.02], [-0.27, 0.012, 0.1], 0.0105)).add('satin', rbox(0.05, 0.01, 0.045, 0.004), { at: [-0.277, 0.008, 0.103] });
  const G = mats, root = new THREE.Group(), front = wheel(0.2745, 0.06, [[-0.072, 0.128], [0.068, 0.128]], 5).build(G), rear = wheel(0.262, 0.07, [[0.078, 0.12]], 5).build(G);
  const bodyG = body.build(G), barsG = bars.build(G), standG = stand.build(G); barsG.position.z = STEER; front.position.set(0, 0.2745, FRONT - STEER); rear.position.set(0, 0.262, REAR); barsG.add(front); bodyG.add(barsG, rear, standG); root.add(bodyG);
  return { root, body: bodyG, bars: barsG, stand: standG, wheels: [[front, 0.2745], [rear, 0.262]], mats: G, height: 1.42, setPaint(i) { G.paint.color.set(PAINTS[i][1]); G.accent.color.set(PAINTS[i][2]); G.words.color.set(i ? '#24272b' : '#ffffff'); G.rt.color.set(i ? '#24272b' : '#ffffff'); } };
}
