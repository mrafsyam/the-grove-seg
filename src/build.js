// Builds low-poly models as one mesh: every part is baked into a single coloured geometry.
import * as THREE from 'three';
import { skyShade } from './sky.js';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { standingNoise } from './noise.js';
import { leafGlow, skinGlow } from './glow.js';
import { NARROW, SHADER } from './windows.js';
export const nearLamp = { uNearLamp: { value: new THREE.Vector4(0, -99, 0, 0) } }; // a lamp that is on in the room you are in: lights people
const col = new THREE.Color(), m4 = new THREE.Matrix4();

export class Model {
  constructor() { this.pos = []; this.nor = []; this.col = []; this.glow = []; this.pane = []; this.panes = 0; }
  // glow: 0 none, 0..1 lit at night, 2 always lit
  add(geo, color, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1, glow = 0, pane = null } = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    m4.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s));
    g.applyMatrix4(m4);
    col.set(color);
    const p = g.attributes.position, n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) { this.pos.push(p.getX(i), p.getY(i), p.getZ(i)); this.nor.push(n.getX(i), n.getY(i), n.getZ(i)); this.col.push(col.r, col.g, col.b); this.glow.push(glow); this.pane.push(...(pane ? [((pane.axis ? p.getZ(i) : p.getX(i)) - pane.at) / pane.w, (p.getY(i) - pane.y) / pane.h, pane.w, pane.id] : [0, 0, 0, 0])); }
    return this;
  }
  // a window (glow 0.5) also learns where on the pane each point is, for its curtain; pane: { at, y, w, h, id } when one window is made of several boxes
  box(x, y, z, w, h, d, color, o = {}) { if (o.glow === 0.5 && !o.pane) o = { ...o, pane: { axis: d > w, at: d > w ? z : x, y, w: Math.max(w, d), h, id: 16 + this.panes++ } }; return this.add(new THREE.BoxGeometry(w, h, d), color, { ...o, x, y: y + h / 2, z }); } // y is the bottom
  cyl(x, y, z, r0, r1, h, color, o = {}, seg = 10) { return this.add(new THREE.CylinderGeometry(r1, r0, h, seg), color, { ...o, x, y: y + h / 2, z }); }
  ball(x, y, z, r, color, o = {}, seg = 10) { return this.add(new THREE.SphereGeometry(r, seg, Math.ceil(seg * 0.7)), color, { ...o, x, y, z }); }
  limb(a, b, r0, r1, color, seg = 9) { // tapered rod between two points
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), g = new THREE.CylinderGeometry(r1, r0, d.length(), seg);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
    A.add(B).multiplyScalar(0.5);
    return this.add(g, color, { x: A.x, y: A.y, z: A.z });
  }
  // Extrudes a flat outline [[u, y]...] by width w. axis 'x': u is z. axis 'z': u is x. taper pinches both ends for a rounded shell.
  slab(pts, w, color, { axis = 'x', taper = 0, x = 0, z = 0, glow = 0, smooth = 0 } = {}) {
    if (smooth) pts = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], 0)), true, 'catmullrom', 0.35).getPoints(pts.length * smooth).slice(0, -1).map(p => [p.x, p.y]);
    const cu = pts.reduce((s, p) => s + p[0], 0) / pts.length, cy = pts.reduce((s, p) => s + p[1], 0) / pts.length;
    const rings = smooth ? [-1, -0.94, -0.8, -0.55, -0.2, 0.2, 0.55, 0.8, 0.94, 1].map(t => [t * w / 2, 1 - taper * Math.abs(t) ** 3.2]) : taper ? [[-w / 2, 1 - taper], [-w * 0.32, 1], [w * 0.32, 1], [w / 2, 1 - taper]] : [[-w / 2, 1], [w / 2, 1]];
    const v = (p, [o, k]) => { const u = cu + (p[0] - cu) * k, y = cy + (p[1] - cy) * k; return axis === 'x' ? [o + x, y, u + z] : [u + x, y, o + z]; };
    const out = [], n = pts.length, tris = THREE.ShapeUtils.triangulateShape(pts.map(p => new THREE.Vector2(...p)), []);
    for (let r = 1; r < rings.length; r++) for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n]; out.push([v(a, rings[r - 1]), v(b, rings[r - 1]), v(b, rings[r])], [v(a, rings[r - 1]), v(b, rings[r]), v(a, rings[r])]); }
    for (const t of tris) { out.push(t.map(i => v(pts[i], rings[0]))); out.push(t.map(i => v(pts[i], rings.at(-1)))); }
    // orient every face away from the middle
    const g = new THREE.BufferGeometry(), mid = axis === 'x' ? new THREE.Vector3(x, cy, cu + z) : new THREE.Vector3(cu + x, cy, z), P = [];
    const [A, B, C, N] = [0, 1, 2, 3].map(() => new THREE.Vector3());
    for (const f of out) { A.set(...f[0]); B.set(...f[1]); C.set(...f[2]); N.copy(B).sub(A).cross(C.clone().sub(A)); const flip = N.dot(A.clone().add(B).add(C).divideScalar(3).sub(mid)) < 0; P.push(...f[0], ...(flip ? f[2] : f[1]), ...(flip ? f[1] : f[2])); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals();
    return this.add(smooth ? toCreasedNormals(g, 0.75) : g, color, { glow });
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3)); g.setAttribute('aGlow', new THREE.Float32BufferAttribute(this.glow, 1)); if (this.pane.some(Boolean)) g.setAttribute('aPane', new THREE.Float32BufferAttribute(this.pane, 4));
    return g;
  }
}

function roomLight(s) {
  Object.assign(s.uniforms, nearLamp); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWhere;').replace('#include <project_vertex>', '#include <project_vertex>\nvWhere = (modelMatrix * vec4(transformed, 1.0)).xyz;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWhere; uniform vec4 uNearLamp;').replace('#include <lights_fragment_begin>', `#include <lights_fragment_begin>
    if (uNearLamp.w > 0.0) { vec3 to = uNearLamp.xyz - vWhere; float d = length(to); irradiance += uNearLamp.w * vec3(1.0, 0.84, 0.62) * smoothstep(6.0, 3.0, d) * (7.5 * max(dot(inverseTransformDirection(geometryNormal, viewMatrix), to / d), 0.0) / (1.2 + d * d) + 0.7); }`);
}
export const night = { value: 0 }, lit = { value: 0.55 }; // shared by every town material: how dark it is, and the share of windows with a light on
export function townMaterial(Type = THREE.MeshLambertMaterial, params = {}, noise = null) { // noise: 'wall', 'leaf', 'skin' (all of it), 'person' (skin where it has the colour of skin) or none
  const m = new Type({ vertexColors: true, ...params });
  const homely = noise === 'wall';
  m.onBeforeCompile = s => {
    s.uniforms.uNight = night; s.uniforms.uLit = lit;
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute float aGlow; varying float vGlow; uniform float uNight, uLit;${homely ? '\nattribute vec4 aPane, aCloth, aBulb; varying vec4 vPane, vCloth, vBulb;' : ''}`).replace('#include <begin_vertex>', `#include <begin_vertex>
      float lit = 1.0;
      #ifdef USE_INSTANCING
        // only some windows are lit, chosen by where the building and window are
        lit = step(1.0 - uLit, fract(sin(dot(instanceMatrix[3].xz + floor(position.yy * 0.4), vec2(12.99, 78.23))) * 43758.5));
      #endif
      vGlow = aGlow > 1.5 ? 1.0 : aGlow > 0.75 ? uNight : aGlow * uNight * lit * 1.6;
      #ifdef USE_INSTANCING_COLOR
        if (abs(aGlow - 1.0) < 0.01) vGlow *= smoothstep(0.35, 1.0, instanceColor.r); // a street light that is out is grey, see streetlights.js
      #endif${homely ? '\nvPane = aPane; vCloth = aCloth; vBulb = aBulb;' : ''}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGlow;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vGlow * mix(vec3(1.0, 0.72, 0.36), diffuseColor.rgb, step(0.95, vGlow)) * 1.1;');
    if (homely) s.fragmentShader = s.fragmentShader.replace('varying float vGlow;', `varying float vGlow; varying vec4 vPane, vCloth, vBulb; ${SHADER}`) // aCloth: colour, 1 for curtains and 2 for a blind (0: not a home). aBulb: colour, seed
      .replace('#include <color_fragment>', `#include <color_fragment>
        float cloth = 0.0, paneLight = 1.0;
        if (vCloth.a > 0.5 && vPane.z > 0.01) {
          float m = paneMix(floor(vBulb.a + 0.5), floor(vPane.w + 0.5)), cover = paneCover(m), px = fwidth(vPane.x * vPane.z), far = smoothstep(0.02, 0.06, px); paneLight = 0.8 + 0.4 * fract(m * 7.0);
          if (vPane.z > ${NARROW.toFixed(2)}) { bool blind = vCloth.a > 1.5; float edge = blind ? vPane.y - (1.0 - cover) : abs(vPane.x) * 2.0 - (1.0 - cover); cloth = cover > 0.99 ? 1.0 : smoothstep(-0.01, 0.01, edge);
            float fold = blind ? 0.95 : mix(0.86 + 0.14 * sin(vPane.x * vPane.z * 42.0), 0.86, far); diffuseColor.rgb = mix(diffuseColor.rgb, vCloth.rgb * fold * 1.05, cloth); }
        }`)
      .replace('mix(vec3(1.0, 0.72, 0.36), diffuseColor.rgb, step(0.95, vGlow))', '(vCloth.a > 0.5 && vPane.z > 0.01 ? vBulb.rgb * paneLight * mix(vec3(1.0), diffuseColor.rgb * 1.1 + 0.05, cloth) : mix(vec3(1.0, 0.72, 0.36), diffuseColor.rgb, step(0.95, vGlow)))');
    if (noise === 'skin' || noise === 'person') { skyShade(s); skinGlow(s, noise === 'skin' ? null : undefined); } else if (noise) standingNoise(s, noise); else skyShade(s); if (noise === 'leaf') leafGlow(s, 0.8); if (!noise || noise === 'skin' || noise === 'person') roomLight(s);
  };
  m.customProgramCacheKey = () => 'town-' + noise; return m;
}
