// Three-wheeled kick scooter, modelled from photos: two big front wheels, one small rear wheel, steered by leaning.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Kit, decal, lettering, loft, loftFn, materials, plate, ring, rod, sheet, spline, tube } from './kit.js';

const FRONT = -0.235, REAR = 0.215, R = 0.061, RR = 0.041, TRACK = 0.113, LEAN = 0.13;
const rbox = (w, h, d, r = 0.004) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
const stem = y => [0, y, FRONT + 0.012 + (y - 0.09) * LEAN], tilt = Math.atan(LEAN);

function wheel(r, half, spokes) {
  const k = new Kit(), o = r * 0.74, tyre = []; for (let i = 0; i <= 20; i++) tyre.push(spline([[o, -half * 0.8], [o + (r - o) * 0.45, -half], [r - 0.003, -half * 0.62], [r, 0], [r - 0.003, half * 0.62], [o + (r - o) * 0.45, half], [o, half * 0.8]], i / 20));
  k.add('rubber', ring(tyre, 64)).add('satin', ring([[o - 0.005, -half * 0.75], [o + 0.001, -half * 0.82], [o + 0.001, half * 0.82], [o - 0.005, half * 0.75], [o - 0.005, -half * 0.75]], 56));
  for (const s of [-1, 1]) { k.add('alloy', ring([[o - 0.0005, half * 0.84], [o + 0.0014, half * 0.84], [o + 0.0014, half * 0.88], [o - 0.0005, half * 0.88]].map(([a, b]) => [a, b * s]), 56)); k.add('chrome', ring([[0.0001, half * 1.24], [0.0052, half * 1.2], [0.0066, half * 1.02], [0.0066, 0]].map(([a, b]) => [a, b * s]), 24)); }
  k.add('satin', ring([[0.004, -half * 1.02], [0.0125, -half * 0.98], [0.0145, -half * 0.6], [0.0145, half * 0.6], [0.0125, half * 0.98], [0.004, half * 1.02]], 32));
  for (let i = 0; i < spokes; i++) { const a = i / spokes * Math.PI * 2, P = (q, t) => [0, Math.cos(t) * q, Math.sin(t) * q]; const g = tube([P(0.012, a), P(o * 0.55, a + 0.16), P(o - 0.002, a + 0.2)], 0.0024, 8); g.scale(half * 0.55 / 0.0024, 1, 1); k.add('alloy', g); }
  return k;
}

export function kidScooter() {
  const mats = materials(), body = new Kit(), truck = new Kit(), bars = new Kit(), B = { both: true }, up = { rot: [tilt, 0, 0] };
  mats.satin.color.set('#0e0f10'); mats.alloy.color.set('#34373b'); mats.fender = new THREE.MeshStandardMaterial({ color: '#9a9da1', roughness: 0.32, metalness: 0.85, side: THREE.DoubleSide }); mats.grip = new THREE.MeshPhysicalMaterial({ color: '#0a0a0b', roughness: 0.4, clearcoat: 0.35, clearcoatRoughness: 0.3, side: THREE.DoubleSide });

  // ---- front truck: chunky angular arch with a red centre block and red underside ----
  const across = (pts, t, z, m, bevel = 0.004) => truck.add(m, plate(pts, t, 0, bevel), { at: [0, 0, z], rot: [0, Math.PI / 2, 0] });
  const full = half => [...half, ...half.map(([x, y]) => [-x, y]).reverse()];
  across(full([[0.028, 0.112], [0.05, 0.103], [0.082, 0.085], [0.094, 0.074], [0.094, 0.05], [0.077, 0.044], [0.046, 0.033], [0.036, 0.03]]), 0.062, FRONT + 0.031, 'grip', 0.006);
  across(full([[0.024, 0.118], [0.04, 0.106], [0.052, 0.078], [0.043, 0.041], [0.034, 0.036]]), 0.02, FRONT - 0.026, 'satin', 0.005);
  across(full([[0.021, 0.083], [0.027, 0.076], [0.027, 0.058], [0.022, 0.052]]), 0.014, FRONT - 0.037, 'red', 0.004); for (let i = -2; i < 3; i++) truck.add('dark', rbox(0.0016, 0.022, 0.003, 0.0007), { at: [i * 0.0085, 0.0675, FRONT - 0.052] });
  across(full([[0.06, 0.041], [0.045, 0.034], [0.034, 0.028], [0.03, 0.024]]), 0.05, FRONT + 0.026, 'red', 0.003);
  for (const [x, y, r] of [[0.066, 0.083, 0.5], [0.079, 0.075, 0.55]]) truck.add('satin', rbox(0.004, 0.024, 0.05, 0.0018), { at: [x, y, FRONT - 0.004], rot: [0, 0, r], ...B }); // raised ribs
  truck.add('steel', rod([-TRACK, R, FRONT], [TRACK, R, FRONT], 0.0042)).add('satin', rod([0.086, R, FRONT], [0.101, R, FRONT], 0.0145, 0.0115, 24), B);
  mats.badge = decal(lettering('', { w: 256, h: 128, draw: (g, w, h) => { g.fillStyle = '#0a0a0b'; g.beginPath(); g.ellipse(w / 2, h / 2, 120, 56, 0, 0, 7); g.fill(); g.strokeStyle = '#d9dbde'; g.lineWidth = 7; g.stroke(); g.lineWidth = 6; g.beginPath(); g.moveTo(56, 78); g.quadraticCurveTo(128, 18, 200, 78); g.moveTo(84, 84); g.quadraticCurveTo(128, 50, 172, 84); g.stroke(); } }));
  truck.add('badge', new THREE.PlaneGeometry(0.036, 0.017), { at: [0, 0.1005, FRONT - 0.0475], rot: [0, Math.PI, 0] });

  // ---- deck: black shell, pale printed top, sweeping up to the rear wheel ----
  const shell = [[-0.215, 0.024, 0.05, 0.082, 3], [-0.185, 0.031, 0.043, 0.072, 3.4], [-0.14, 0.043, 0.036, 0.059, 3.8], [-0.06, 0.052, 0.033, 0.054, 4], [0.05, 0.053, 0.033, 0.054, 4], [0.12, 0.048, 0.034, 0.057, 3.8], [0.165, 0.036, 0.037, 0.063, 3.4]];
  body.add('grip', loft(shell, 48, 40)); const S = loftFn(shell);
  body.add('print', sheet((u, v) => { const p = S(0.13 + u * 0.8, 0.25), w = S(0.13 + u * 0.8, 0)[0] * 0.86; return [(v * 2 - 1) * w, p[1] + 0.0008, p[2]]; }, 40, 6, 0, [0, 0, 0])); // the grip sheet
  for (let i = 0; i < 9; i++) body.add('rubber', rbox(0.055, 0.0016, 0.0035, 0.0008), { at: [0, 0.0552, -0.1 + i * 0.0225] });
  mats.print = new THREE.MeshStandardMaterial({ roughness: 0.75, side: THREE.DoubleSide, map: lettering('', { w: 768, h: 192, draw: (g, w, h) => { g.fillStyle = '#17181b'; g.fillRect(0, 0, w, h); { let q = 5; const r = () => (q = q * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 46; i++) { const x = r() * w, y = r() * h, l = 30 + r() * 80, a = r() * 6.28; g.fillStyle = i % 4 ? '#a81c26' : '#5e1219'; g.beginPath(); for (let k = 0; k < 6; k++) { const b = a + k * 1.047, m = k % 2 ? 0.28 : 1; g.lineTo(x + Math.cos(b) * l * m, y + Math.sin(b) * l * m * 0.55); } g.fill(); } } g.strokeStyle = '#0b0c0e'; g.lineWidth = 3; const cx = w * 0.72, cy = h / 2; for (let i = 0; i < 16; i++) { const a = i / 16 * 6.2832; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * 800, cy + Math.sin(a) * 800); g.stroke(); } for (let q = 26; q < 640; q += 38) { g.beginPath(); for (let i = 0; i <= 16; i++) { const a = i / 16 * 6.2832, x = cx + Math.cos(a) * q, y = cy + Math.sin(a) * q; if (!i) g.moveTo(x, y); else { const m = a - Math.PI / 16; g.quadraticCurveTo(cx + Math.cos(m) * q * 0.86, cy + Math.sin(m) * q * 0.86, x, y); } } g.stroke(); } g.fillStyle = '#c21d25'; g.fillRect(0, 0, w, 7); g.fillRect(0, h - 7, w, 7); } }) });
  body.add('satin', rbox(0.066, 0.026, 0.05, 0.008), { at: [0, 0.07, -0.21], rot: [0.4, 0, 0] });
  for (const s of [-1, 1]) body.add('grip', plate([[0.13, 0.036], [0.13, 0.058], [0.175, 0.066], [0.222, 0.056], [0.234, 0.043], [0.226, 0.03], [0.205, 0.028]], 0.011, s * 0.033, 0.003)).add('chrome', new THREE.CylinderGeometry(0.0065, 0.0065, 0.004, 6), { at: [s * 0.034, RR, REAR], rot: [0, 0, Math.PI / 2] });
  // moulded brake over the rear wheel, pressed with the heel
  const brake = (a0, a1, q, w0, w1, bow) => (u, v) => { const a = a0 + (a1 - a0) * u, t = v * 2 - 1, w = w0 + (w1 - w0) * u; return [t * w, RR + Math.sin(a) * (q - bow * t * t), REAR + Math.cos(a) * (q - bow * t * t)]; };
  body.add('fender', sheet(brake(2.75, 0.3, 0.056, 0.031, 0.024, 0.008), 32, 14, 0, [0, RR, REAR])).add('dark', sheet(brake(2.75, 0.3, 0.052, 0.031, 0.024, 0.008), 24, 10, 0, [0, RR, REAR])).add('grip', sheet(brake(2.2, 0.75, 0.0595, 0.02, 0.013, 0.004), 26, 10, 0, [0, RR, REAR]));
  for (let i = 0; i < 4; i++) { const a = 1.95 - i * 0.27; body.add('rubber', rbox(0.026 - i * 0.003, 0.004, 0.006, 0.0015), { at: [0, RR + Math.sin(a) * 0.061, REAR + Math.cos(a) * 0.061], rot: [Math.PI / 2 - a, 0, 0] }); }
  for (const s of [-1, 1]) body.add('red', rbox(0.004, 0.009, 0.034, 0.0018), { at: [s * 0.0285, 0.086, REAR - 0.022], rot: [-0.32, 0, 0] });

  // ---- stem, clamps and T-bar ----
  const sleeve = (y0, y1, r0, r1, m, n = 32) => bars.add(m, rod(stem(y0), stem(y1), r0, r1, n));
  sleeve(0.085, 0.112, 0.024, 0.022, 'satin'); sleeve(0.112, 0.2, 0.0205, 0.0205, 'grip'); sleeve(0.2, 0.212, 0.0205, 0.017, 'satin');
  for (const y of [0.121, 0.136, 0.178, 0.191]) sleeve(y, y + 0.007, 0.0225, 0.0225, 'satin'); bars.add('satin', rbox(0.018, 0.05, 0.016, 0.004), { at: [0.013, 0.157, stem(0.157)[2] - 0.013], ...up }); for (const y of [0.145, 0.168]) bars.add('chrome', new THREE.SphereGeometry(0.0032, 12, 8), { at: [0.013, y, stem(y)[2] - 0.0215], scale: [1, 1, 0.5] });
  sleeve(0.2, 0.52, 0.0162, 0.0162, 'grip', 40); sleeve(0.5, 0.585, 0.0195, 0.0205, 'satin'); sleeve(0.585, 0.6, 0.0205, 0.0175, 'satin'); for (let i = 0; i < 5; i++) sleeve(0.508 + i * 0.013, 0.514 + i * 0.013, 0.0212, 0.0212, 'grip'); bars.add('satin', rbox(0.012, 0.045, 0.014, 0.004), { at: [0.0, 0.55, stem(0.55)[2] + 0.021], ...up });
  sleeve(0.6, 0.69, 0.0128, 0.0128, 'steel', 32); bars.add('chrome', new THREE.SphereGeometry(0.0032, 12, 8), { at: [0, 0.625, stem(0.625)[2] - 0.0125] });
  const T = stem(0.695); bars.add('steel', rod([-0.024, T[1], T[2]], [0.024, T[1], T[2]], 0.0145, 0.0145, 28)); for (const s of [-1, 1]) bars.add('chrome', rod([s * 0.022, T[1], T[2]], [s * 0.027, T[1], T[2]], 0.0165, 0.0165, 28));
  const grip = [[0.0001, 0.026], [0.0165, 0.026], [0.0175, 0.03], [0.0155, 0.036]]; for (let i = 0; i < 13; i++) grip.push([0.0163, 0.04 + i * 0.0068], [0.0151, 0.0434 + i * 0.0068]); grip.push([0.0165, 0.13], [0.0215, 0.135], [0.0225, 0.142], [0.0195, 0.149], [0.008, 0.151], [0.0001, 0.151]); // ribbed, with a flared end
  for (const s of [-1, 1]) { const g = new THREE.LatheGeometry(grip.map(p => new THREE.Vector2(...p)), 32); bars.add('rubber', g, { at: T, rot: [0, 0, -s * Math.PI / 2] }); }
  const wrap = (y0, y1, half, r = 0.0168) => (u, v) => { const p = stem(y0 + (y1 - y0) * u), a = (v - 0.5) * 2 * half; return [Math.sin(a) * r, p[1], p[2] - Math.cos(a) * r]; };
  mats.name = decal(lettering('', { w: 1024, h: 128, draw: (g, w, h) => { g.font = 'italic 800 132px "Barlow Condensed", Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.save(); g.translate(w / 2, h / 2 + 4); g.scale(1.62, 0.92); g.strokeStyle = '#1a1200'; g.lineWidth = 12; g.strokeText('SPIDER-MAN', 0, 0, 610); g.fillStyle = '#ffd21c'; g.fillText('SPIDER-MAN', 0, 0, 610); g.restore(); } }), { roughness: 0.45 });
  mats.label = decal(lettering('', { w: 128, h: 160, draw: (g, w, h) => { g.fillStyle = '#f2f2ee'; g.fillRect(0, 0, w, h); g.fillStyle = '#222'; for (let x = 14; x < 112; x += 5 + (x * 7 % 4)) g.fillRect(x, 62, 1 + x % 3, 64); g.fillRect(14, 20, 74, 7); g.fillRect(14, 36, 52, 6); g.fillRect(26, 134, 76, 7); } }), { roughness: 0.6 });
  bars.add('name', sheet(wrap(0.462, 0.275, 0.95), 24, 14, 0, [0, 0.4, 0])); bars.add('label', sheet((u, v) => wrap(0.257, 0.222, 0.62)(v, 1 - u), 10, 8, 0, [0, 0.24, 0]));

  const root = new THREE.Group(), bodyG = body.build(mats), truckG = truck.build(mats), barsG = bars.build(mats), rear = wheel(RR, 0.0125, 8).build(mats), wheels = [[rear, RR]];
  for (const s of [-1, 1]) { const w = wheel(R, 0.0125, 10).build(mats); w.position.set(s * TRACK, R, FRONT); truckG.add(w); wheels.push([w, R]); }
  rear.position.set(0, RR, REAR); bodyG.add(barsG, rear); root.add(bodyG, truckG);
  return { root, body: bodyG, bars: barsG, truck: truckG, wheels, mats, height: 0.72, setPaint() {} };
}
