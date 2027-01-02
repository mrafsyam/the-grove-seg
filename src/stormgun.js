// The laser gun from Raf's six pictures: worn steel plates over a row of glowing coils, a scope on a rail, and lightning that crawls over it all.
// Built from code, no model file. The outlines are in the pixels of the picture of its right side, so that they can be laid over it.
// Units as the hands expect them: one long, it points to -z, x to its right, the grip round the middle. No rendering here, so it can be tested in Node.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ring, rod, tube } from './kit.js';

const PX = 1853, Z0 = 0.176, Y0 = 0.318, AXIS = 598; // pixels to the gun's length; its back; how high the barrel is
const Z = px => Z0 - (px - 62) / PX, Y = py => Y0 + (AXIS - py) / PX;
export const MUZZLE = new THREE.Vector3(0, Y0, Z(1925));
const STEEL = '#8e8f90', GREY = '#767a7e', DARK = '#50555b', BLACK = '#2a2d31', GRIP = '#45474a', COPPER = '#b8754a', BRASS = '#b08d4e';

// ---- shapes ----
// A flat plate with chamfered edges. Its outer face is at x, it is t thick
function slab(pts, x, t, bevel = 0.005, holes = []) {
  const line = (s, list) => { list.forEach(([a, b], i) => i ? s.lineTo(-Z(a), Y(b)) : s.moveTo(-Z(a), Y(b))); return s; }, s = line(new THREE.Shape(), pts); for (const h of holes) s.holes.push(line(new THREE.Path(), h));
  const g = new THREE.ExtrudeGeometry(s, { depth: t - bevel * 2, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: 1, curveSegments: 4 }); g.rotateY(Math.PI / 2); return g.translate(x - t + bevel, 0, 0);
}
// The same outline of [x in units, y in pixels] all the way from one place to another along the gun
function bar(pts, from, to, bevel = 0.004) { const s = new THREE.Shape(); pts.forEach(([x, y], i) => i ? s.lineTo(x, Y(y)) : s.moveTo(x, Y(y))); const long = (to - from) / PX, g = new THREE.ExtrudeGeometry(s, { depth: long - bevel * 2, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: 1 }); return g.translate(0, 0, Z(to) + bevel); }
const both = list => [...list, ...list.slice().reverse().map(([x, y]) => [-x, y])]; // half an outline, mirrored
// A round piece along the barrel; wide: how much wider than high it is
const drum = (a, b, r, r2 = r, wide = 1, y = AXIS, n = 20) => rod([0, 0, Z(a)], [0, 0, Z(b)], r / PX, r2 / PX, n).scale(wide, 1, 1).translate(0, Y(y), 0);
const flip = g => { const f = g.clone(), P = f.attributes.position, N = f.attributes.normal; for (let i = 0; i < P.count; i++) { P.setX(i, -P.getX(i)); N.setX(i, -N.getX(i)); } for (const A of [P, N]) for (let i = 0; i < P.count; i += 3) for (let k = 0; k < 3; k++) { const a = A.array, v = a[i * 3 + 3 + k]; a[i * 3 + 3 + k] = a[i * 3 + 6 + k]; a[i * 3 + 6 + k] = v; } return f; };

export function gunShapes() {
  const body = [], glow = [], c = new THREE.Color();
  // edge: how much brighter the worn edges are. sides: on the left as well
  const put = (list, geo, paint, { sides = false, edge = 1 } = {}) => {
    const g = geo.index ? geo.toNonIndexed() : geo, n = g.attributes.normal, col = new Float32Array(n.count * 3); for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    for (let i = 0; i < n.count; i++) { const k = edge === 1 || Math.max(Math.abs(n.getX(i)), Math.abs(n.getY(i)), Math.abs(n.getZ(i))) > 0.97 || Math.abs(n.getX(i)) < 0.2 ? 1 : edge; if (typeof paint === 'number') col.fill(paint, i * 3, i * 3 + 3); else { c.set(paint).multiplyScalar(k); col.set([Math.min(1, c.r), Math.min(1, c.g), Math.min(1, c.b)], i * 3); } }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); list.push(g); if (sides) list.push(flip(g));
  };
  const add = (geo, paint, o) => put(body, geo, paint, o), shine = (geo, white = 0.2, o) => put(glow, geo, white, o), S = { sides: true }, W = { sides: true, edge: 1.5 };
  const bolt = (x, y, out, r = 21) => { const g = (a, b, q, n) => rod([a, Y(y), Z(x)], [b, Y(y), Z(x)], q / PX, q / PX * 0.9, n); add(g(out - 0.012, out + 0.004, r, 10), GREY, S); add(g(out, out + 0.0046, r * 0.52, 6), BLACK, S); };
  const knots = (lines, x, r = 3.4) => { for (const l of lines) for (let i = 1; i < l.length; i++) add(rod([x, Y(l[i - 1][1]), Z(l[i - 1][0])], [x, Y(l[i][1]), Z(l[i][0])], r / PX, r / PX, 6), '#8b8f92', S); };

  // ---- the frame: grip, trigger guard and the bar in front of the hand ----
  add(slab([[115, 615], [115, 668], [200, 690], [262, 760], [272, 850], [238, 925], [150, 1040], [92, 1190], [85, 1290], [295, 1395], [345, 1380], [485, 1443], [572, 1408], [822, 1020], [900, 1000], [890, 900], [945, 765], [850, 672], [660, 672], [410, 615]], 0.034, 0.068, 0.008,
    [[[590, 742], [780, 742], [825, 825], [770, 908], [600, 908], [555, 850]], [[560, 945], [740, 950], [750, 1010], [532, 1350], [485, 1372], [412, 1335], [402, 1250], [442, 1130], [503, 1060], [505, 1000]]]), DARK, { edge: 1.4 });
  add(slab([[255, 705], [480, 735], [520, 830], [535, 925], [505, 1000], [500, 1055], [440, 1125], [400, 1245], [408, 1315], [368, 1382], [92, 1262], [92, 1190], [150, 1040], [238, 925], [272, 850]], 0.054, 0.108, 0.02), GRIP);
  add(slab([[250, 900], [335, 888], [385, 940], [462, 880], [470, 930], [405, 985], [305, 1172], [345, 1290], [240, 1312], [205, 1196], [108, 1176], [158, 1046]], 0.0565, 0.02, 0.005), '#575a5d', W);
  for (const y of [1010, 1085, 1160]) add(slab([[500 - (y - 1010) * 0.45, y], [470 - (y - 1010) * 0.45, y + 12], [452 - (y - 1010) * 0.45, y + 52], [478 - (y - 1010) * 0.45, y + 50]], 0.05, 0.1, 0.006), BLACK);
  add(slab([[88, 1183], [205, 1202], [243, 1322], [70, 1246]], 0.0585, 0.117, 0.006), STEEL, { edge: 1.3 }); add(slab([[85, 1262], [350, 1380], [298, 1408], [88, 1308]], 0.046, 0.092, 0.006), GREY);
  add(slab([[572, 742], [655, 742], [640, 800], [670, 886], [645, 890], [608, 850], [558, 842]], 0.014, 0.028, 0.004), GREY, { edge: 1.4 });
  for (const [x, y, o] of [[375, 683, 0.052], [365, 912, 0.057], [180, 1238, 0.0585], [303, 1305, 0.053], [885, 755, 0.034], [812, 957, 0.034]]) bolt(x, y, o);
  add(slab([[300, 655], [660, 655], [850, 672], [940, 765], [905, 800], [855, 798], [800, 735], [400, 730]], 0.05, 0.1, 0.008), DARK, { edge: 1.4 }); bolt(885, 755, 0.05);

  // ---- the back ----
  add(slab([[62, 490], [135, 386], [240, 378], [510, 378], [515, 470], [650, 570], [650, 670], [480, 670], [410, 622], [105, 622], [62, 572]], 0.066, 0.132, 0.008), DARK, { edge: 1.4 });
  add(slab([[178, 445], [518, 445], [655, 572], [655, 686], [485, 686], [412, 621], [102, 621], [88, 562]], 0.092, 0.034, 0.009), STEEL, W);
  add(slab([[205, 484], [490, 484], [610, 602], [610, 645], [492, 645], [402, 576], [212, 576], [196, 530]], 0.0928, 0.004, 0), '#53585c', S);
  knots([[[215, 510], [250, 540], [285, 500], [320, 555], [350, 500], [385, 550], [420, 500], [470, 545], [500, 510], [545, 565], [520, 600], [570, 625], [600, 605]], [[225, 560], [262, 515], [300, 560], [338, 510], [372, 560], [405, 515], [440, 575], [480, 530], [510, 575], [480, 605], [520, 632], [560, 590], [590, 635]], [[290, 530], [330, 530]], [[440, 540], [470, 575], [450, 600]]], 0.0922);
  add(bar(both([[0.03, 368], [0.062, 376], [0.082, 448]]), 185, 508, 0.006), GREY); bolt(150, 562, 0.092);
  add(slab([[245, 372], [262, 360], [435, 348], [450, 372]], 0.034, 0.068, 0.003), DARK); add(slab([[245, 365], [266, 310], [334, 310], [370, 345], [430, 347], [445, 365]], 0.032, 0.016, 0.003), DARK, { sides: true, edge: 1.4 });
  const slant = (a, b, x, t, h0, h1) => slab([[62 + 73 * a - h0, 490 - 104 * a - h0 * 0.7], [62 + 73 * b - h0, 490 - 104 * b - h0 * 0.7], [62 + 73 * b - h1, 490 - 104 * b - h1 * 0.7], [62 + 73 * a - h1, 490 - 104 * a - h1 * 0.7]], x, t, 0.0015);
  add(slant(-0.06, 1.06, 0.034, 0.068, 8, -40), GREY); add(slant(0.02, 0.98, 0.024, 0.048, 9, -30), BLACK); for (let i = 0; i < 7; i++) shine(slant(0.07 + i * 0.125, 0.155 + i * 0.125, 0.019, 0.038, 12, -20), 0.25);
  shine(slab([[92, 492], [152, 412], [180, 420], [108, 510]], 0.0672, 0.004, 0.001), 0.15, S);

  // ---- the neck: two glowing rings, copper and a cable ----
  const neck = (a, b, r) => drum(a, b, r, r, 2.9, 421, 24); add(neck(500, 715, 27), BLACK); for (const [a, b, r, p] of [[508, 536, 41, COPPER], [578, 602, 40, GREY], [642, 662, 40, GREY], [664, 708, 41, BRASS]]) add(neck(a, b, r), p); shine(neck(538, 577, 35), 0.25); shine(neck(604, 641, 35), 0.25);
  add(tube([[0.07, Y(452), Z(540)], [0.086, Y(468), Z(590)], [0.09, Y(478), Z(645)], [0.088, Y(508), Z(705)], [0.084, Y(510), Z(755)], [0.07, Y(488), Z(795)]], 9 / PX, 6), COPPER, S);
  add(slab([[600, 515], [800, 525], [845, 480], [858, 486], [815, 545], [612, 532]], 0.07, 0.14, 0.003), DARK);

  // ---- the barrel, a row of drums, and the muzzle ----
  add(drum(650, 1610, 34, 34, 1.5), BLACK); add(drum(655, 694, 55, 55, 1.6), GREY); shine(drum(696, 830, 48, 48, 1.72), 0.12); add(drum(832, 866, 52, 52, 1.6), GREY);
  for (const d of [1, -1]) for (const s of [1, -1]) add(rod([s * 0.0448, Y(598 - 26 * d), Z(712)], [s * 0.0448, Y(598 + 26 * d), Z(814)], 2.6 / PX, 2.6 / PX, 6), GREY);
  for (const [a, b] of [[868, 912], [1074, 1118]]) add(drum(a, b, 88, 88, 2.1, 598, 28), COPPER); add(drum(912, 1074, 80, 80, 2.2, 598, 28), GREY);
  for (const d of [1, -1]) for (const s of [1, -1]) add(rod([s * 0.0935, Y(598 - 40 * d), Z(930)], [s * 0.0935, Y(598 + 40 * d), Z(1058)], 5 / PX, 5 / PX, 6), BLACK);
  add(drum(1118, 1190, 30, 44, 1.6), GREY); add(drum(1188, 1224, 90, 90, 1.85, 598, 28), COPPER); shine(drum(1224, 1456, 72, 72, 1.9, 598, 24), 0.3); for (let i = 0; i < 5; i++) add(drum(1252 + i * 40, 1268 + i * 40, 80, 80, 1.9, 598, 24), COPPER);
  add(drum(1455, 1500, 92, 92, 1.85, 598, 28), COPPER); add(drum(1500, 1548, 82, 60, 1.7, 598, 24), DARK); add(drum(1548, 1602, 46, 46, 1.5), GREY); shine(drum(1602, 1765, 40, 40, 1.5), 0.3); shine(drum(1724, 1752, 56, 56, 1.5), 0.85);
  add(slab([[1775, 400], [1822, 400], [1822, 800], [1775, 800]], 0.064, 0.128, 0.004), BLACK);
  const turned = (list, paint, n = 32) => add(ring(list.map(([r, x]) => [r / PX, x / PX]), n).rotateY(Math.PI / 2).translate(0, Y(AXIS), Z(1840)), paint);
  turned([[70, -80], [84, -76], [84, -30], [112, -8], [117, 0], [117, 62], [110, 74], [92, 75], [88, 62], [88, 40]], GREY); turned([[118.5, 14], [120, 18], [120, 30], [118.5, 34]], DARK);
  const disc = (r, x, y, n = 24) => new THREE.CircleGeometry(r / PX, n).rotateY(Math.PI).translate(0, Y(y), Z(x));
  add(disc(89, 1884, AXIS), DARK); shine(new THREE.RingGeometry(42 / PX, 84 / PX, 32).rotateY(Math.PI).translate(0, Y(AXIS), Z(1887)), 0); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; shine(new THREE.BoxGeometry(21 / PX, 21 / PX, 6 / PX).translate(0, 64 / PX, 0).rotateZ(a).translate(0, Y(AXIS), Z(1889)), 0.9); } shine(disc(20, 1889, AXIS, 16), 1);

  // ---- the long plate above ----
  add(bar(both([[0.036, 352], [0.062, 356], [0.084, 398], [0.084, 462], [0.06, 470]]), 705, 900, 0.006), DARK); add(bar(both([[0.036, 350], [0.064, 354], [0.082, 400], [0.07, 500]]), 896, 1828, 0.005), GREY);
  add(slab([[925, 388], [1838, 386], [1838, 502], [1808, 528], [1585, 528], [1530, 466], [1200, 466], [1168, 501], [976, 501], [890, 410]], 0.092, 0.034, 0.008), STEEL, W); add(bar([[0.084, 392], [0.066, 353], [0.046, 350], [0.046, 362], [0.07, 400]], 922, 1838, 0.003), '#9c9fa1', S);
  for (let i = 0; i < 3; i++) add(slab([[1520 + i * 62, 408], [1538 + i * 62, 402], [1584 + i * 62, 444], [1582 + i * 62, 456], [1562 + i * 62, 456]], 0.0928, 0.004, 0), BLACK, S); for (const x of [1092, 1114]) add(slab([[x, 482], [x + 20, 450], [x + 28, 450], [x + 8, 482]], 0.0926, 0.004, 0), BLACK, S); add(slab([[955, 428], [966, 428], [1000, 462], [990, 466]], 0.0925, 0.004, 0), COPPER, S); bolt(1770, 470, 0.092);

  // ---- rail, sights and scope ----
  add(slab([[728, 356], [762, 320], [1168, 318], [1172, 334], [1562, 334], [1600, 318], [1762, 318], [1788, 356]], 0.036, 0.072, 0.004), DARK, { edge: 1.5 }); for (let i = 0; i < 5; i++) add(slab([[1196 + i * 75, 340], [1204 + i * 75, 313], [1236 + i * 75, 313], [1244 + i * 75, 340]], 0.036, 0.072, 0.003), DARK);
  add(slab([[1652, 322], [1706, 257], [1790, 257], [1812, 352], [1700, 352]], 0.016, 0.032, 0.004), DARK, { edge: 1.5 }); add(slab([[825, 300], [1080, 300], [1080, 362], [825, 362]], 0.05, 0.1, 0.005), DARK, { edge: 1.5 }); bolt(865, 327, 0.05, 25); bolt(1038, 327, 0.05, 25);
  const box = (a, b, top, low, w = 0.053) => bar(both([[w - 0.016, top], [w, top + 30], [w, low - 24], [w - 0.014, low]]), a, b, 0.004); add(box(792, 1040, 126, 292), GREY);
  for (const s of [1, -1]) { const g = slab([[960, 160], [990, 126], [1186, 126], [1146, 268], [1020, 268], [960, 240]], 0.054, 0.012, 0.004); add(s > 0 ? g : flip(g), GREY, { edge: 1.4 }); }
  add(slab([[948, 130], [990, 103], [1196, 103], [1189, 128], [990, 128]], 0.045, 0.09, 0.004), GREY, { edge: 1.4 }); add(slab([[1020, 264], [1148, 264], [1138, 292], [1020, 292]], 0.045, 0.09, 0.004), GREY);
  add(slab([[1038, 128], [1052, 128], [1052, 268], [1038, 268]], 0.046, 0.092, 0), BLACK); add(drum(1050, 1092, 62, 62, 1, 198), DARK); shine(disc(54, 1094, 198), 0.1); shine(disc(30, 1096, 198), 0.9);
  const knob = (a, b, r, p, n = 18) => add(rod([a, Y(222), Z(898)], [b, Y(222), Z(898)], r / PX, r / PX, n), p, S); knob(0.045, 0.066, 50, DARK); knob(0.06, 0.07, 41, GREY); knob(0.06, 0.0715, 24, DARK, 12);
  add(rod([0, Y(130), Z(886)], [0, Y(106), Z(886)], 42 / PX, 38 / PX, 16), DARK); add(drum(764, 796, 62, 66, 1, 210), DARK); add(drum(730, 765, 71, 71, 1, 210, 24), COPPER); add(new THREE.CircleGeometry(56 / PX, 20).translate(0, Y(210), Z(728)), '#20364a');

  // ---- the plate below, and the lamp under it ----
  add(slab([[1205, 700], [1535, 700], [1590, 655], [1828, 655], [1828, 790], [1790, 812], [1240, 812], [1120, 990], [912, 990], [892, 912], [990, 752], [1140, 752]], 0.066, 0.132, 0.005), DARK);
  add(slab([[1195, 690], [1530, 690], [1590, 640], [1806, 640], [1838, 668], [1838, 772], [1236, 772], [1128, 950], [885, 950], [872, 912], [985, 740], [1142, 740]], 0.092, 0.034, 0.008), STEEL, W);
  add(bar([[0.092, 768], [0.092, 780], [0.066, 816], [0.056, 816], [0.056, 768]], 1232, 1838, 0.003), GREY, S); add(bar([[0.092, 944], [0.092, 962], [0.07, 1012], [-0.07, 1012], [-0.092, 962], [-0.092, 944]], 886, 1132, 0.005), GREY);
  add(slab([[1010, 790], [1160, 790], [1092, 903], [962, 903]], 0.0928, 0.004, 0), '#53585c', S); knots([[[980, 890], [1040, 805], [1090, 850], [1050, 890], [1010, 850], [1060, 805], [1135, 800], [1080, 890]], [[1000, 875], [1060, 860], [1120, 815]]], 0.0922); bolt(930, 908, 0.092); bolt(1770, 698, 0.092);
  for (let i = 0; i < 3; i++) add(slab([[948 + i * 50, 692], [966 + i * 50, 690], [996 + i * 50, 726], [976 + i * 50, 732]], 0.055, 0.11, 0.003), COPPER); add(slab([[930, 680], [1180, 680], [1130, 745], [985, 745]], 0.045, 0.09, 0), BLACK);
  add(slab([[1180, 806], [1692, 806], [1692, 985], [1592, 985], [1576, 968], [1448, 972], [1225, 985], [1120, 985]], 0.05, 0.1, 0.006), BLACK); add(slab([[1230, 822], [1692, 822], [1692, 985], [1592, 985], [1580, 890], [1275, 890], [1225, 985], [1135, 985]], 0.056, 0.112, 0.006), DARK, { edge: 1.5 });
  shine(slab([[1292, 822], [1560, 822], [1540, 846], [1312, 846]], 0.0572, 0.006, 0.001), 0.1, S); for (let i = 0; i < 4; i++) add(slab([[1452 + i * 32, 918], [1470 + i * 32, 918], [1474 + i * 32, 976], [1456 + i * 32, 976]], 0.054, 0.108, 0.003), DARK); bolt(1238, 862, 0.055, 15); bolt(1638, 862, 0.055);
  add(drum(1690, 1758, 66, 66, 1, 890), DARK); add(drum(1758, 1790, 62, 58, 1, 890), GREY); shine(drum(1772, 1793, 50, 46, 1, 890), 0.1); shine(disc(28, 1794, 890), 0.9);
  const one = l => { const g = mergeGeometries(l); g.computeBoundingSphere(); return g; }; return { body: one(body), glow: one(glow) };
}

// ---- colour ---- every charge has one of its own: hue 0..1, far enough from the last one to be seen as another
export function newTone(last = null, rnd = Math.random) {
  const hue = last ? (last.hue + 0.17 + rnd() * 0.66) % 1 : rnd(), c = new THREE.Color().setHSL(hue, 1, 0.5 + 0.14 * Math.max(0, 1 - Math.abs(hue - 0.68) / 0.14), THREE.LinearSRGBColorSpace); return { hue, rgb: [c.r, c.g, c.b] }; // deep blue is lifted, it is too dark to shine
}

// ---- lightning ---- where it jumps from and to on the gun (pixels, and how far to the side), and how far it stands off
const LEAPS = [
  [[950, 220, 0.06, 1325, 366, 0.085, 0.03], [815, 130, 0.03, 935, 112, 0.02, 0.05], [1095, 198, 0, 1900, 490, 0, 0.1]], [[1380, 312, 0.02, 1565, 322, 0.03, 0.07], [545, 384, 0.05, 655, 380, 0.05, 0.03]],
  [[1228, 520, 0.085, 1455, 510, 0.085, 0.035], [1240, 660, 0.085, 1640, 590, 0.07, 0.03]], [[1130, 628, 0.09, 1480, 750, 0.095, 0.02], [1480, 750, 0.095, 1740, 640, 0.09, 0.02]],
  [[1835, 395, 0.06, 1905, 500, 0.06, 0.04], [1838, 640, 0.06, 1850, 790, 0.05, 0.05]], [[1890, 560, 0.03, 2060, 590, 0.02, 0.03], [1905, 520, 0.03, 1905, 680, 0.03, 0.06]]];
// One flash of it: pieces [x, y, z, x, y, z, strength], with a side branch now and then
export const ARCS = LEAPS.length;
export function leap(which = 0, rnd = Math.random) {
  const some = LEAPS[which % ARCS], [x0, y0, a, x1, y1, b, off] = some[Math.floor(rnd() * some.length)], side = rnd() < 0.5 ? -1 : 1, A = [a * side, Y(y0), Z(x0)], B = [b * side, Y(y1), Z(x1)], out = [], n = 10, r = () => (rnd() - 0.5) * 2; let p = A;
  for (let i = 1; i <= n; i++) {
    const t = i / n, hump = Math.sin(Math.PI * t) * off, m = i < n ? 0.015 : 0, q = [0, 1, 2].map(k => A[k] + (B[k] - A[k]) * t + r() * m), dx = q[0], dy = q[1] - Y0, d = Math.hypot(dx, dy) || 1; q[0] += dx / d * hump; q[1] += dy / d * hump; out.push([...p, ...q, 1]);
    if ((i === 3 || i === 7) && rnd() < 0.55) { let s = q; for (let j = 0; j < 3; j++) { const e = [s[0] + dx / d * 0.022 + r() * 0.015, s[1] + dy / d * 0.022 + r() * 0.02, s[2] - 0.02 + r() * 0.02]; out.push([...s, ...e, 0.6 - j * 0.15]); s = e; } }
    p = q;
  }
  return out;
}
