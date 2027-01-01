// Procedural instancing: grass, flowers and stones around the rider. Nothing is stored. The graphics card
// works out where each one stands, how big it is and which way it leans from its instance number and the
// noise, and a small map of the ground says where they may grow. The patch moves along with the view.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { NOISE, time } from './noise.js';
import { corners } from './geo.js';
import { driveways, parkPaths, parkPaving } from './props.js';
import { FLAT } from './fx.js';
import { moundMap, moundOf } from './mound.js';
import { skyShade } from './sky.js';
import { leafGlow } from './glow.js';
import { cover, villaOf } from './villa.js';

// What covers the ground, painted in this order: red = may grow, green = bare soil, blue = mown lawn.
export function coverLayers(W) {
  const villa = villaOf(W), own = villa ? cover(villa, W.gardens.find(g => g.villa).p.map(q => villa.local(...q))) : [], wide = (r, extra) => ({ line: r.p, width: r.w + extra * 2 }), box = (x, z, h, w, d) => corners({ x, z, h, w, d });
  return [
    ['#0f0', W.areas.bare.map(area => ({ area }))], ['#f0f', W.areas.park.map(area => ({ area }))], ...own.slice(0, 1),
    ['#000', [...W.areas.shop, ...W.areas.water].map(area => ({ area, edge: 5 }))],
    ['#000', W.roads.map(r => wide(r, r.k === 'street' ? 2 : r.k === 'track' || r.k === 'lane' ? 0.4 : 1.4))],
    ['#000', [{ line: W.garden.path, width: 2.4 }, ...W.garden.beds.map(([, line, w]) => ({ line, width: w + 0.6 })), ...W.park.entry.beds.map(([, line, w]) => ({ line, width: w + 0.6 }))]],
    ['#000', [{ area: corners(W.court) }, ...parkPaving(W).map(area => ({ area })), ...parkPaths(W).map(([line, width]) => ({ line, width: width + 0.2 }))]],
    ['#000', W.houses.map(([, x, z, h, w, d]) => ({ area: box(x, z, h, w + 1.2, d + 1.2) }))], ['#000', W.shops.map(b => ({ area: box(b.x, b.z, b.h, b.w + 2, b.d + 2) }))],
    ['#000', [{ area: box(W.grove.x, W.grove.z, W.grove.h, 30, 9) }]], ['#000', driveways(W).map(area => ({ area }))], ...own.slice(1),
  ];
}
export function coverBounds(W, margin = 70) { // only the part that can be ridden
  const p = W.roads.filter(r => !r.s).flatMap(r => r.p), xs = p.map(q => q[0]), zs = p.map(q => q[1]), x = Math.floor(Math.min(...xs) - margin), z = Math.floor(Math.min(...zs) - margin);
  return { x, z, w: Math.ceil(Math.max(...xs) + margin) - x, d: Math.ceil(Math.max(...zs) + margin) - z };
}
function coverMap(W) {
  const b = coverBounds(W), k = Math.min(1.5, 4096 / Math.max(b.w, b.d)), c = document.createElement('canvas'); c.width = Math.round(b.w * k); c.height = Math.round(b.d * k);
  const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#f00'; g.fillRect(0, 0, c.width, c.height); g.setTransform(k, 0, 0, k, -b.x * k, -b.z * k); g.lineCap = g.lineJoin = 'round';
  for (const [color, shapes] of coverLayers(W)) for (const s of shapes) { g.beginPath(); (s.area ?? s.line).forEach(([x, z], i) => i ? g.lineTo(x, z) : g.moveTo(x, z)); g.fillStyle = g.strokeStyle = color; if (s.area) g.fill(); if (s.width ?? s.edge) { g.lineWidth = s.width ?? s.edge; g.stroke(); } }
  const t = new THREE.CanvasTexture(c); t.flipY = false; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; const px = g.getImageData(0, 0, c.width, c.height);
  return { map: t, box: new THREE.Vector4(b.x, b.z, b.w, b.d), at: (x, z) => { const i = (Math.floor((z - b.z) * k) * c.width + Math.floor((x - b.x) * k)) * 4; return [...px.data.slice(i, i + 3)]; } };
}

// ---- the pieces, each a few triangles; colour red channel = how far up the piece, green = which part ----
const piece = (tris, share = true) => { let g = new THREE.BufferGeometry(); const pos = [], col = []; for (const [x, y, z, up, part = 0] of tris) { pos.push(x, y, z); col.push(up, part, 0); } g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('part', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.flatMap((_, i) => i % 3 === 1 ? 1 : 0), 3)); if (share) g = mergeVertices(g); const out = new THREE.InstancedBufferGeometry(); out.setIndex(g.index); for (const k in g.attributes) out.setAttribute(k, g.attributes[k]); return out; };
function tuft() {
  const t = []; for (let i = 0; i < 4; i++) { const a = i * 2.4, r = 0.035 + (i % 3) * 0.02, x = Math.cos(a) * r, z = Math.sin(a) * r, h = 0.62 + (i * 37 % 10) / 26, lx = Math.cos(a) * 0.24, lz = Math.sin(a) * 0.24, wx = -Math.sin(a) * 0.034, wz = Math.cos(a) * 0.034, mx = x + lx * 0.36, mz = z + lz * 0.36;
    t.push([x - wx, 0, z - wz, 0], [x + wx, 0, z + wz, 0], [mx + wx * 0.8, h * 0.6, mz + wz * 0.8, 0.6], [x - wx, 0, z - wz, 0], [mx + wx * 0.8, h * 0.6, mz + wz * 0.8, 0.6], [mx - wx * 0.8, h * 0.6, mz - wz * 0.8, 0.6], [mx - wx * 0.8, h * 0.6, mz - wz * 0.8, 0.6], [mx + wx * 0.8, h * 0.6, mz + wz * 0.8, 0.6], [x + lx, h, z + lz, 1]); } // three triangles a blade, bending outwards
  return piece(t);
}
function flower() {
  const t = [[-0.02, 0, 0, 0], [0.02, 0, 0, 0], [0.004, 0.92, 0, 0.9], [0, 0, -0.02, 0], [0, 0, 0.02, 0], [0, 0.92, 0.004, 0.9]];
  for (let i = 0; i < 5; i++) { const a = i / 5 * 6.2832, p = q => [Math.cos(q) * 0.17, 0.97, Math.sin(q) * 0.17, 1, 1]; t.push([0, 0.91, 0, 1, 1], p(a + 0.5), p(a - 0.5)); } for (let i = 0; i < 4; i++) { const a = i / 4 * 6.2832, p = q => [Math.cos(q) * 0.05, 0.945, Math.sin(q) * 0.05, 1, 2]; t.push([0, 0.985, 0, 1, 2], p(a + 1.5708), p(a)); }
  return piece(t);
}
function stone() { const g = new THREE.IcosahedronGeometry(1, 0), p = g.attributes.position, t = []; for (let i = 0; i < p.count; i++) t.push([p.getX(i), p.getY(i) * 0.62 + 0.25, p.getZ(i), (p.getY(i) + 1) / 2]); const s = piece(t, false), n = g.attributes.normal.clone(); for (let i = 0; i < n.count; i++) n.setY(i, Math.max(0.15, n.getY(i))); s.setAttribute('normal', n); return s; }

// where: chance 0..1 that something stands here, from cover (red, green, blue), clump (slow noise) and r (random numbers)
const KINDS = {
  grass: { make: tuft, gap: 0.3, reach: 24, where: 'cover.r * smoothstep(0.22, 0.5, clump + 0.2)', size: 'mix(0.17, 0.4, r.z * r.z) * mix(0.75, 1.25, clump) * mix(1.0, 0.55, cover.b)', sway: 1,
    color: 'vec3 g = mix(vec3(0.158, 0.323, 0.069), vec3(0.223, 0.456, 0.089), cover.b) * (0.72 + 0.5 * big); g = mix(g, g * vec3(1.3, 1.02, 0.62), smoothstep(0.5, 0.8, big) * 0.6); g = mix(g, vec3(0.42, 0.36, 0.15), step(0.94, r.w)); vTint = g * mix(0.6, 1.35, part.r) * (0.85 + 0.3 * r.y);' },
  flowers: { make: flower, gap: 0.8, reach: 24, where: 'cover.r * (1.0 - cover.b * 0.6) * smoothstep(0.55, 0.72, clump) * 0.75', size: 'mix(0.16, 0.3, r.z)', sway: 1,
    color: 'vec3 petal = r.w < 0.45 ? vec3(0.9, 0.88, 0.8) : r.w < 0.8 ? vec3(0.93, 0.62, 0.05) : vec3(0.55, 0.2, 0.62); vTint = part.g > 1.5 ? vec3(0.75, 0.42, 0.02) : part.g > 0.5 ? petal : vec3(0.14, 0.3, 0.06);' },
  stones: { make: stone, gap: 1.3, reach: 34, where: 'max(cover.g * 0.55 * smoothstep(0.3, 0.6, clump), cover.r * 0.05)', size: 'mix(0.025, 0.14, r.z * r.z * r.z)', sway: 0,
    color: 'vTint = mix(vec3(0.36, 0.31, 0.25), vec3(0.45, 0.27, 0.15), cover.g * 0.7) * (0.7 + 0.6 * r.w);' },
};
export const SCATTER = Object.keys(KINDS);
export function scatterMaterial(name, uniforms) {
  const K = KINDS[name], m = new THREE.MeshStandardMaterial({ roughness: name === 'stones' ? 0.9 : 0.75, side: name === 'stones' ? THREE.FrontSide : THREE.DoubleSide, flatShading: false });
  m.customProgramCacheKey = () => 'scatter-' + name;
  m.onBeforeCompile = s => {
    const put = (src, at, text) => { if (!src.includes(at)) throw Error(`shader has no ${at}`); return src.replace(at, `${at}\n${text}`); };
    Object.assign(s.uniforms, uniforms, { uTime: time }); skyShade(s);
    s.vertexShader = put(s.vertexShader, '#include <common>', `attribute vec3 part; varying vec3 vTint; uniform sampler2D uCover; uniform vec4 uBox; uniform vec2 uMiddle; uniform sampler2D uHill; uniform vec4 uHillBox; uniform float uHillTop, uTime, uGap, uReach; uniform int uSide;\n${NOISE}`);
    s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', `
      vec2 cell = floor(uMiddle / uGap) + vec2(gl_InstanceID % uSide, gl_InstanceID / uSide) - float(uSide / 2);
      vec4 r = vec4(nHash(cell + 0.5), nHash(cell + 71.3), nHash(cell + 137.9), nHash(cell + 211.1));
      vec2 spot = (cell + 0.5 + (r.xy - 0.5) * 0.95) * uGap, on = (spot - uBox.xy) / uBox.zw;
      vec3 cover = all(greaterThan(on, vec2(0))) && all(lessThan(on, vec2(1))) ? texture2D(uCover, on).rgb : vec3(0); cover = smoothstep(0.45, 0.75, cover);
      float clump = nValue(spot * 0.5 + 9.0) * 0.65 + nValue(spot * 1.3 + 30.0) * 0.35, chance = ${K.where}, turn = r.y * 6.2832;
      float grow = step(fract(r.x * 7.13 + r.w), chance) * (1.0 - smoothstep(0.72, 1.0, distance(spot, uMiddle) / uReach)), size = grow * ${K.size};
      if (size < 0.004) { gl_Position = vec4(0.0, 0.0, 2.0, 1.0); return; } // nothing here: leave the screen at once
      float big = nFbm(spot * 0.035);
      mat2 spin = mat2(cos(turn), sin(turn), -sin(turn), cos(turn));
      #include <beginnormal_vertex>
      objectNormal.xz = spin * objectNormal.xz;`);
    s.vertexShader = put(s.vertexShader, '#include <begin_vertex>', `
      transformed *= size; transformed.xz = spin * transformed.xz;
      ${K.sway ? 'transformed.xz += vec2(0.8, 0.6) * part.r * part.r * size * (0.16 + 0.2 * sin(uTime * 1.9 + spot.x * 0.35 + spot.y * 0.22) + 0.07 * sin(uTime * 5.3 + r.x * 6.28));' : ''}
      vec2 rise = (spot - uHillBox.xy) / uHillBox.zw; if (all(greaterThan(rise, vec2(0))) && all(lessThan(rise, vec2(1)))) transformed.y += uHillTop * texture2D(uHill, rise).r;
      transformed.xz += spot; ${K.color}`);
    s.fragmentShader = put(put(s.fragmentShader, '#include <common>', 'varying vec3 vTint;'), '#include <color_fragment>', 'diffuseColor.rgb *= vTint;');
    if (K.sway) s.fragmentShader = put(s.fragmentShader, '#include <normal_fragment_begin>', 'normal = normalize(vNormal);'); if (K.sway) leafGlow(s, 0.7); // lit like the ground on both sides
  };
  return m;
}
export function makeScatter(scene, W, density = 1) { // density 1 on computers, less on phones
  let thinned = 0; const cover = coverMap(W), hill = moundMap(moundOf(W.mound)), middle = { value: new THREE.Vector2() }, ahead = new THREE.Vector3(), all = [];
  for (const name of SCATTER) {
    const K = KINDS[name], reach = K.reach * (density < 1 ? 0.75 : 1), gap = K.gap / Math.sqrt(density), side = Math.ceil(reach * 2 / gap), g = K.make(); g.instanceCount = side * side;
    const grid = { uGap: { value: gap }, uReach: { value: reach }, uSide: { value: side } }, mesh = new THREE.Mesh(g, scatterMaterial(name, { uCover: { value: cover.map }, uBox: { value: cover.box }, uMiddle: middle, ...hill, ...grid })); mesh.userData = grid; mesh.name = name; mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.layers.set(FLAT); scene.add(mesh); all.push(mesh);
  }
  return { all, coverAt: cover.at,
    thin() { // for slow devices: a third of the plants each time, then none. Returns false once there is nothing left to save.
      if (++thinned > 2) { for (const m of all) m.visible = false; return thinned === 3; }
      for (const m of all) { const u = m.userData; u.uGap.value *= 1.6; u.uReach.value *= 0.92; u.uSide.value = Math.ceil(u.uReach.value * 2 / u.uGap.value); m.geometry.instanceCount = u.uSide.value ** 2; } return true;
    },
    update(cam) { cam.getWorldDirection(ahead); const l = Math.hypot(ahead.x, ahead.z) || 1; middle.value.set(cam.position.x + ahead.x / l * 17 * (density < 1 ? 0.75 : 1), cam.position.z + ahead.z / l * 17 * (density < 1 ? 0.75 : 1)); } };
}
