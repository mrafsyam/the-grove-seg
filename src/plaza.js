// The garden square behind the start screen: paving, brick planters, trees and shrubs, under the sky and sun of the game's own clock.
import * as THREE from 'three';
import { townMaterial } from './build.js';
import { FLAT, sunSize } from './fx.js';
import { leafGlow } from './glow.js';
import { crown } from './hills.js';
import { NOISE } from './noise.js';
import { SKY, skyShade, skyUniforms } from './sky.js';
import { makeStreetTrees } from './streettree.js';

const TAU = Math.PI * 2, dice = seed => () => (seed = seed * 16807 % 2147483647) / 2147483647;
const picture = (w, h, draw, colour = true) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (colour) t.colorSpace = THREE.SRGBColorSpace; return t; };
const speckle = (g, w, h, n, tones, r, rnd) => { for (let i = 0; i < n; i++) { g.fillStyle = tones[Math.floor(rnd() * tones.length)]; g.globalAlpha = 0.1 + 0.3 * rnd(); const q = r * (0.4 + rnd()); g.fillRect(rnd() * w, rnd() * h, q, q); } g.globalAlpha = 1; };
// Both pictures are drawn twice, for the colour and for the height of the joints.
const paving = high => (g, w, h) => { const rnd = dice(77), n = 4, q = w / n; g.fillStyle = high ? '#fff' : '#99948b'; g.fillRect(0, 0, w, h);
  if (!high) { for (let x = 0; x < n; x++) for (let y = 0; y < n; y++) { g.fillStyle = ['#a39e94', '#958f86', '#9e988e', '#8f8a82'][Math.floor(rnd() * 4)]; g.fillRect(x * q, y * q, q, q); }
    for (let i = 0; i < 46; i++) { const x = rnd() * w, y = rnd() * h, r = 30 + rnd() * 110, s = g.createRadialGradient(x, y, 0, x, y, r); s.addColorStop(0, rnd() < 0.6 ? '#5f5a5226' : '#cfc8ba26'); s.addColorStop(1, '#0000'); g.fillStyle = s; g.fillRect(x - r, y - r, 2 * r, 2 * r); } speckle(g, w, h, 42000, ['#6d685f', '#c4beb2', '#5d5851', '#b0a99c'], 3, rnd); }
  g.strokeStyle = high ? '#000' : '#4c4842'; g.lineWidth = high ? 9 : 6; for (let i = 0; i <= n; i++) { g.beginPath(); g.moveTo(i * q, 0); g.lineTo(i * q, h); g.moveTo(0, i * q); g.lineTo(w, i * q); g.stroke(); } };
const bricks = high => (g, w, h) => { const rnd = dice(31), rows = 8, long = w / 4, tall = h / rows; g.fillStyle = high ? '#000' : '#a3968a'; g.fillRect(0, 0, w, h);
  for (let y = 0; y < rows; y++) for (let x = -1; x < 5; x++) { g.fillStyle = high ? '#fff' : ['#8a4736', '#7c3d2f', '#96523e', '#6f382d', '#8f4c3c'][Math.floor(rnd() * 5)]; g.fillRect((x + (y % 2) / 2) * long + 3, y * tall + 3, long - 6, tall - 6); } if (!high) speckle(g, w, h, 14000, ['#4e2a22', '#b77b66', '#3f241e'], 3, rnd); };
// The pictures repeat every few metres, so each slab and each brick also gets a tone, a shine and a slight lean of its own, worked out from where it lies,
// with slow stains across many of them and dirt that gathers along the joints. sAt: which one; sIn: metres to its nearest edge.
const LAID = {
  slabs: { find: 'vec2 q = vMapUv * 4.0, f = fract(q); sAt = floor(q); sIn = min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y)) * 1.4;', change: `
    float one = nHash(sAt + 3.0), two = nHash(sAt.yx + 71.0), big = nFbm(vPlace.xz * 0.11 + 4.0), mid = nFbm(vPlace.xz * 0.75 + 20.0), edge = 1.0 - smoothstep(0.0, 0.05 + 0.2 * mid, sIn);
    c *= 0.8 + 0.38 * one; c *= mix(vec3(1.05, 1.0, 0.92), vec3(0.93, 0.99, 1.07), two); c *= 0.64 + 0.7 * big; c *= 0.86 + 0.28 * mid;
    c *= 1.0 - 0.34 * edge; c = mix(c, c * vec3(0.7, 0.72, 0.66), 0.7 * smoothstep(0.56, 0.72, big * 0.5 + mid * 0.5)); // weathered patches
    sRough = 0.9 - 0.2 * smoothstep(0.4, 0.75, mid) * (1.0 - edge) - 0.14 * step(0.7, two) + 0.12 * edge; sLean = (vec2(one, two) - 0.5) * 0.045;` },
  bricks: { find: 'vec2 q = vMapUv * vec2(4.0, 8.0); q.x -= 0.5 * mod(floor(-q.y), 2.0); vec2 f = fract(q); sAt = floor(q); sIn = min(min(f.x, 1.0 - f.x) * 0.25, min(f.y, 1.0 - f.y) * 0.125);', change: `
    vec2 on = vec2(vPlace.x + vPlace.z, vPlace.y); float one = nHash(sAt + 11.0), two = nHash(sAt.yx + 37.0), big = nFbm(on * vec2(0.5, 1.1) + 8.0), mid = nFbm(on * 4.0 + 2.0);
    c *= 0.72 + 0.5 * one; c = mix(c, c * vec3(0.82, 0.86, 1.0), 0.6 * step(0.78, two)); c *= 0.74 + 0.5 * big; c *= 0.88 + 0.24 * mid;
    c *= 1.0 - 0.38 * smoothstep(0.16, 0.0, vPlace.y + 0.1 * (mid - 0.5)); // earth splashed up by rain
    sRough = 0.95 - 0.22 * step(0.6, two) * mid; sLean = (vec2(one, two) - 0.5) * 0.05;` } };
const laid = (params, kind) => { const m = new THREE.MeshStandardMaterial(params), put = (s, at, text) => { if (!s.fragmentShader.includes(at)) throw Error(`shader has no ${at}`); s.fragmentShader = s.fragmentShader.replace(at, `${at}\n${text}`); };
  m.onBeforeCompile = s => { skyShade(s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPlace;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPlace = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    put(s, '#include <common>', `varying vec3 vPlace; vec2 sAt, sLean; float sIn, sRough;\n${NOISE}`); put(s, '#include <map_fragment>', `{ vec3 c = diffuseColor.rgb; ${LAID[kind].find} ${LAID[kind].change} diffuseColor.rgb = c; }`);
    put(s, '#include <roughnessmap_fragment>', 'roughnessFactor = clamp(sRough, 0.4, 1.0);'); put(s, '#include <normal_fragment_maps>', 'normal = normalize(normal + (viewMatrix * vec4(sLean.x, 0.0, sLean.y, 0.0)).xyz);'); };
  m.customProgramCacheKey = () => 'plaza-' + kind; return m; };
const lit = params => { const m = new THREE.MeshStandardMaterial(params); m.onBeforeCompile = skyShade; m.customProgramCacheKey = () => 'plaza'; return m; };
// A box whose picture keeps its size: `size` metres of wall to one picture
function wall(w, h, d, size) { const g = new THREE.BoxGeometry(w, h, d), p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) { const side = Math.abs(n.getX(i)) > 0.5, top = Math.abs(n.getY(i)) > 0.5; uv.setXY(i, (side ? p.getZ(i) : p.getX(i)) / size, (top ? p.getZ(i) : p.getY(i) + h / 2) / size); } return g; }
function blades() { // a tuft of long arching leaves
  const rnd = dice(5), P = [], N = [], C = [], I = []; for (let i = 0; i < 22; i++) { const a = i * 2.4, out = 0.35 + rnd() * 0.65, up = 0.95 - out * 0.45, w = 0.035 + rnd() * 0.02, x = Math.cos(a), z = Math.sin(a), base = P.length / 3; for (let k = 0; k <= 4; k++) { const t = k / 4, r = out * t, y = up * (1.7 * t - t * t * (0.6 + out * 0.5)), b = w * (1 - t) ** 0.6 * (0.6 + t), tone = 0.35 + 0.65 * t; for (const s of [-1, 1]) { P.push(x * r - z * b * s, y, z * r + x * b * s); N.push(x * 0.4, 0.85, z * 0.4); C.push(tone, tone, tone); } if (k < 4) { const q = base + k * 2; I.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } } }
  const g = new THREE.BufferGeometry(); for (const [n, d] of [['position', P], ['normal', N], ['color', C]]) g.setAttribute(n, new THREE.Float32BufferAttribute(d, 3)); g.setAttribute('aGlow', new THREE.BufferAttribute(new Float32Array(P.length / 3), 1)); g.setIndex(I); return g;
}
// [x, z, width, depth, what grows in it]. The square is open between them, so it can be looked at from every side.
const BEDS = [[-7.2, -9.4, 11.4, 3, 'gold'], [6.7, -5.9, 9.6, 3, 'gold'], [3.4, -17.5, 9, 2.6, 'green'], [-9, -20, 10, 3, 'green'], [16, -15, 8, 3, 'gold'], [-9.4, 4.2, 2.8, 9, 'green'], [9.4, 7.4, 2.8, 8, 'gold'], [0, 12.4, 12, 2.8, 'green']];
const BACK = [[-3.6, -9.3, 1.15], [-7.4, -9.6, 1.2], [-11, -9.2, 1.25], [4.4, -6.3, 1.05], [8.6, -5.8, 1.2], [1.6, -17.6, 1.2], [5.4, -17.4, 1.15], [-6.6, -20, 1.3], [-11.6, -20, 1.2], [13.8, -15, 1.25], [17.6, -15, 1.3], [-1.6, -25, 1.3], [8.6, -24, 1.3]]; // these cast their shade on the square
const FRONT = [[-9.4, 1.4, 1.1], [-9.2, 6.4, 1.2], [9.4, 5, 1.1], [9.6, 9.6, 1.2], [-3.4, 12.6, 1.2], [2.8, 12.2, 1.2]], WOODS = Array.from({ length: 104 }, (_, i) => { const a = i / 104 * TAU, r = 26 + (i * 7 % 5) * 3.6; return [Math.sin(a) * r, Math.cos(a) * r, 1.3 + (i * 3 % 7) * 0.07]; });
const GROWN = [{ seed: 23, tall: 5.6, wide: 2.1, low: 0, foot: 1.75, round: true, bare: true, stout: 1.7 }, { seed: 61, tall: 5, wide: 1.9, low: 0, foot: 1.6, round: true, bare: true, stout: 1.5 }, { seed: 97, tall: 6.3, wide: 2.3, low: 0, foot: 1.9, round: true, bare: true, stout: 1.8 }];

export function makePlaza(scene, few) {
  const rnd = dice(9), at = new THREE.Object3D(), tone = new THREE.Color(), solid = o => { o.castShadow = o.receiveShadow = true; scene.add(o); return o; };
  const slabs = few ? 1024 : 2048, tile = picture(slabs, slabs, paving(false)), joint = picture(slabs / 2, slabs / 2, paving(true), false); for (const t of [tile, joint]) { t.repeat.set(16, 16); t.rotation = 0.44; }
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), laid({ map: tile, bumpMap: joint, bumpScale: 1.2 }, 'slabs')); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const brick = laid({ map: picture(1024, 1024, bricks(false)), bumpMap: picture(512, 512, bricks(true), false), bumpScale: 1.5 }, 'bricks'), cap = lit({ color: '#8b5a49', roughness: 0.85 }), soil = lit({ color: '#33271d', roughness: 1 });
  const leaf = townMaterial(THREE.MeshStandardMaterial, { roughness: 0.75, side: THREE.DoubleSide }), base = leaf.onBeforeCompile; leaf.onBeforeCompile = s => { base(s); leafGlow(s, 0.8); }; leaf.customProgramCacheKey = () => 'plaza-leaf';
  const shrubs = [], tufts = [], blooms = [], H = 0.4, greens = ['#3f6b2c', '#4c7a33', '#355e28', '#587f35'], golds = ['#f2b823', '#f6cf4a', '#e89c1c'];
  for (const [x, z, w, d, kind] of BEDS) {
    for (const [a, b, l, m] of [[x, z + d / 2, w, 0.24], [x, z - d / 2, w, 0.24], [x - w / 2, z, 0.24, d - 0.24], [x + w / 2, z, 0.24, d - 0.24]]) { const q = solid(new THREE.Mesh(wall(l, H, m, 1), brick)); q.position.set(a, H / 2, b); const c = solid(new THREE.Mesh(new THREE.BoxGeometry(l + (l > m ? 0.3 : 0.06), 0.055, m + (l > m ? 0.06 : 0)), cap)); c.position.set(a, H + 0.027, b); }
    const earth = new THREE.Mesh(new THREE.PlaneGeometry(w, d), soil); earth.rotation.x = -Math.PI / 2; earth.position.set(x, H - 0.05, z); earth.receiveShadow = true; scene.add(earth);
    const near = Math.hypot(x, z) < 12, gap = near ? 0.5 : 0.72; for (let u = -w / 2 + 0.35; u < w / 2 - 0.25; u += gap) for (let v = -d / 2 + 0.35; v < d / 2 - 0.25; v += gap) { const X = x + u + (rnd() - 0.5) * 0.25, Z = z + v + (rnd() - 0.5) * 0.25, edge = v > d / 2 - 0.95, r = edge ? 0.2 + rnd() * 0.1 : 0.27 + rnd() * 0.17;
      if (edge && kind === 'gold' && near) { tufts.push([X, H - 0.05, Z, 0.42 + rnd() * 0.2, greens[Math.floor(rnd() * 4)]]); continue; }
      const y = H + r * 0.6 + (edge ? 0 : 0.06); shrubs.push([X, y, Z, r, greens[Math.floor(rnd() * 4)]]); if (kind === 'gold' || rnd() < 0.12) for (let i = 0; i < 6; i++) { const a = rnd() * TAU, e = 0.25 + rnd() * 0.9; blooms.push([X + Math.cos(a) * Math.cos(e) * r, y + Math.sin(e) * r * 1.06, Z + Math.sin(a) * Math.cos(e) * r, 0.03 + rnd() * 0.03, golds[Math.floor(rnd() * 3)]]); } }
  }
  const many = (geo, list, shadow = true) => { const q = new THREE.InstancedMesh(geo, leaf, list.length); list.forEach(([x, y, z, r, c], i) => { at.position.set(x, y, z); at.rotation.y = (x * 7 + z * 3) % TAU; at.scale.setScalar(r); at.updateMatrix(); q.setMatrixAt(i, at.matrix); q.setColorAt(i, tone.set(c)); }); q.computeBoundingSphere(); q.castShadow = shadow; q.receiveShadow = true; scene.add(q); };
  const woods = Array.from({ length: few ? 60 : 90 }, (_, i) => { const a = i * 2.39996, r = 33 + (i * 5 % 9) * 1.5, q = 1.3 + rnd() * 1.2; return [Math.sin(a) * r, q * 0.7, Math.cos(a) * r, q, greens[i % 4]]; }); // the thicket under the far trees
  many(crown(few ? 80 : 320), woods, false); many(crown(few ? 60 : 240), shrubs); many(blades(), tufts); many(crown(7), blooms, false);
  const trees = (list, near) => { const t = makeStreetTrees(scene, list.map(([x, z, s], i) => [x, z, i * 1.7, s, Math.hypot(x, z) < 21.5 ? H - 0.05 : 0]), { near, far: 200, shade: 16, variants: GROWN }); t.update(0, 0); return t; }; trees(BACK, few ? 7 : 13);
  for (const list of [FRONT, WOODS]) for (const set of trees(list, few ? 0 : 10).sets) set[3].visible = false;

  const sky = new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyUniforms, vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = (projectionMatrix * modelViewMatrix * vec4(position, 1.0)).xyww; }', fragmentShader: `varying vec3 d; ${SKY} void main(){ gl_FragColor = vec4(skyAt(normalize(d)), 1.0); }` })); sky.renderOrder = 2000; sky.frustumCulled = false; scene.add(sky);
  const sun = new THREE.DirectionalLight('#fff', 2), W = 9; sun.castShadow = true; sun.shadow.mapSize.setScalar(few ? 1536 : 3072); Object.assign(sun.shadow.camera, { left: -W, right: W, top: W, bottom: -W, near: 1, far: 60 }); sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.02; sunSize(sun.shadow, 0.012); const fill = new THREE.DirectionalLight('#ffe2bd', 0); fill.position.set(2.5, 2.2, 7); scene.add(sun, sun.target, fill); // fill: the light the paving throws back into their faces
  // two garden lamps for the evening
  const iron = lit({ color: '#23282a', roughness: 0.5, metalness: 0.4 }), glass = new THREE.MeshBasicMaterial({ color: '#000' }), lamps = [[3.4, 3], [-6.6, -5.4]].map(([x, z]) => { const post = solid(new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 3, 12), iron)), hood = solid(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.2, 0.1, 20), iron)), bulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 18, 12), glass), light = new THREE.PointLight('#ffc27a', 0, 14, 1.6); post.position.set(x, 1.5, z); hood.position.set(x, 3.14, z); bulb.position.set(x, 3, z); light.position.set(x, 2.85, z); hood.castShadow = false; scene.add(bulb, light); return light; });
  const gold = new THREE.Color('#ffc987'); scene.fog = new THREE.FogExp2('#fff', 0.0072); const air = { sun, dir: new THREE.Vector3(), color: new THREE.Color(), lamps: lamps.map(l => l.position), glow: 0, grade: null }; while (air.lamps.length < 6) air.lamps.push(new THREE.Vector3(0, -999, 0));
  return { sun, air, follow(world, fog, dark) { // the same hour as in The Grove
    const day = 1 - dark, high = Math.asin(world.dir.y), low = high + (Math.min(high, 0.56) - high) * day; air.dir.set(Math.cos(low) * 0.98, Math.sin(low), Math.cos(low) * -0.2).lerp(world.dir, dark).normalize(); // by day it always comes low from the right, for long warm shadows
    sun.position.copy(air.dir).multiplyScalar(28); sun.color.copy(world.sun.color).lerp(gold, 0.35 * day); sun.intensity = world.sun.intensity * (1 + 0.15 * day); fill.intensity = 0.25 * day + 0.3 * dark; air.color.copy(world.color).multiplyScalar(1 - 0.35 * day); air.glow = world.glow * 0.5; air.grade = world.grade; scene.fog.color.copy(fog); for (const l of lamps) l.intensity = dark * 38; glass.color.set('#ffdca8').multiplyScalar(0.25 + dark * 1.6); } };
}
export { FLAT };
