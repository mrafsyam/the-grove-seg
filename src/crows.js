// The crows of the main park: ten house crows, black with a grey neck, that sit in the trees, fly rounds over the
// grass and now and then come down to peck at it. They never leave the park. The flock is worked out without
// drawing, so it can be tested in Node.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { angleDiff, headingOf } from './geo.js';
import { toEdge } from './hills.js';
import { blend, clamp, ease, egg, limb, sculpt } from './sculpt.js';

export const CROWS = 10, LEG = 0.115; // LEG: from the feet to the middle of the body
const TOP = 9.5, night = hour => hour > 19.4 || hour < 6.4;
export class Flock { // perches: [x, y, z] in the trees; p: outline of the park; at(x, z): height of the ground
  constructor(perches, p, at, n = CROWS, rand = Math.random) {
    Object.assign(this, { perches, p, at, rand, cx: 0, cz: 0 }); for (const [x, z] of p) { this.cx += x / p.length; this.cz += z / p.length; }
    this.birds = Array.from({ length: n }, (_, i) => { const b = { i, state: 'tree', spot: -1, rest: 0, phase: rand() * 9, spread: 0, flap: 0, bow: 0, look: 0, roll: 0, pitch: 0, caw: 3 + rand() * 15, h: rand() * 6.28, size: 1.1 + rand() * 0.14 }; this.sit(b, this.free(b)); b.rest = rand() * 22; return b; });
    for (const b of this.birds) if (b.i % 2) { this.leave(b); b.s = rand() * b.path.length * 0.7; b.v = 7; this.fly(b, 0); b.spread = 1; }
  }
  free(b) { const taken = new Set(this.birds?.map(o => o.spot)), open = this.perches.map((_, i) => i).filter(i => !taken.has(i) && i !== b.spot && !this.birds?.some(o => o !== b && o.spot >= 0 && Math.hypot(this.perches[o.spot][0] - this.perches[i][0], this.perches[o.spot][2] - this.perches[i][2]) < 0.6)); return open[Math.floor(this.rand() * open.length)]; }
  sit(b, i) { const [x, y, z] = this.perches[i]; Object.assign(b, { state: 'tree', spot: i, x, y, z, v: 0, rest: 9 + this.rand() * 22 }); }
  lawn() { // a spot on the grass, well inside
    for (let i = 0; i < 60; i++) { const a = this.rand() * 6.283, r = this.rand() * 45, x = this.cx + Math.cos(a) * r, z = this.cz + Math.sin(a) * r; if (toEdge(x, z, this.p) > 9 && !this.perches.some(q => Math.hypot(q[0] - x, q[2] - z) < 3)) return [x, this.at(x, z), z]; } return null;
  }
  leave(b, hour = 12) { // plans a flight: up, some rounds over the park, and down to the next place from behind and above
    const r = this.rand, spot = this.free(b), down = !night(hour) && r() < 0.2 && this.lawn(), to = down || this.perches[spot]; b.spot = down ? -1 : spot; b.down = !!down;
    const turn = r() < 0.5 ? -1 : 1; let a = Math.atan2(b.z - this.cz, b.x - this.cx) + turn * 0.5; const reach = c => { let d = 4; while (d < 90 && toEdge(this.cx + Math.cos(c) * d, this.cz + Math.sin(c) * d, this.p) > 2) d += 2; return d; };
    const pts = [[b.x, b.y, b.z]], n = night(hour) ? 1 : 2 + Math.floor(r() * 7); for (let i = 0; i < n; i++, a += turn * (0.65 + r() * 0.5)) { const d = reach(a) * (0.35 + r() * 0.6); pts.push([this.cx + Math.cos(a) * d, TOP + 2.5 + r() * 9, this.cz + Math.sin(a) * d]); }
    const [px, , pz] = pts[1], l = Math.hypot(px - b.x, pz - b.z) || 1; pts.splice(1, 0, [b.x + (px - b.x) / l * 3.5, b.y + 2.4, b.z + (pz - b.z) / l * 3.5]); const q = pts.at(-1), m = Math.hypot(to[0] - q[0], to[2] - q[2]) || 1; pts.push([to[0] - (to[0] - q[0]) / m * 6, to[1] + 2.6, to[2] - (to[2] - q[2]) / m * 6], to);
    const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), false, 'centripetal'); curve.arcLengthDivisions = 800; b.path = { curve, length: curve.getLength(), to }; Object.assign(b, { state: 'air', s: 0, v: 1.6, h: headingOf(px - b.x, pz - b.z) });
  }
  // Hit by the stun blaster: it drops out of the air or its tree, and lies on the grass until it wakes
  drop(b, dt) { const floor = this.at(b.x, b.z), k = Math.min(1, dt * 6); if (b.state !== 'down') Object.assign(b, { state: 'down', spot: -1, fall: 0, v: 0, call: 0 }); b.fall = Math.min(14, b.fall + 9.8 * dt); b.y -= b.fall * dt; if (b.y <= floor) { b.y = floor; b.fall = 0; } b.spread += (0.6 - b.spread) * k; b.power = 0; b.flap = 0; b.pitch += (0 - b.pitch) * k; b.roll += (0.3 - b.roll) * k; b.look *= 1 - k; b.bow += (0.3 - b.bow) * k; }
  scare(x, z, reach) { for (const b of this.birds) if (b.state !== 'air' && !(b.stun > 0) && Math.hypot(b.x - x, b.z - z) < reach) b.rest = Math.min(b.rest, this.rand() * 0.7); }
  step(dt, hour, from) { // from: you, or with many players nearest(b), who is nearest to that crow; returns the crows that call out now
    const calls = [], dark = night(hour), r = this.rand;
    for (const b of this.birds) {
      const you = typeof from === 'function' ? from(b) : from; if (b.stun > 0) { this.drop(b, dt); continue; } if (b.state === 'down') this.leave(b, hour);
      b.phase += dt; if ((b.caw -= dt * (dark ? 0.05 : 1)) < 0) { b.caw = 7 + r() * 26; b.call = 0.9; calls.push(b); } b.call = Math.max(0, (b.call ?? 0) - dt);
      if (b.state === 'air') { this.fly(b, dt); continue; }
      const near = you ? Math.hypot(b.x - you.x, b.z - you.z) : 99, fast = you ? Math.abs(you.v) : 0; if (b.state === 'lawn' && near < 4 + Math.min(9, fast)) b.rest = 0; else if (near < 3 && fast > 7) b.rest = Math.min(b.rest, 0.2);
      b.rest -= dt * (dark && b.rest > 1 ? 0.04 : 1); if (b.rest <= 0) { this.leave(b, hour); continue; }
      b.spread += (0 - b.spread) * Math.min(1, dt * 9); b.roll *= 1 - Math.min(1, dt * 6); b.pitch += (0.42 - b.pitch) * Math.min(1, dt * 5);
      if ((b.next ?? 0) < b.phase) { b.next = b.phase + 0.7 + r() * 2.6; b.gaze = (r() - 0.5) * (dark ? 0.4 : 1.9); if (b.state === 'lawn') { b.hop = 0; b.peck = r() < 0.6; b.to = b.h + (r() - 0.5) * 1.8; b.go = !b.peck; } } b.look += ((b.gaze ?? 0) - b.look) * Math.min(1, dt * 12);
      let bow = b.call > 0 ? 0.25 : 0; if (b.state === 'lawn') { if (b.peck) bow = Math.max(0, Math.sin((b.next - b.phase) * 9)) * 0.95; else if (b.go) { b.h += angleDiff(b.to, b.h) * Math.min(1, dt * 7); b.hop += dt; const v = b.hop % 0.34 < 0.2 && b.hop < 1.1 ? 1.1 : 0, x = b.x + Math.sin(b.h) * v * dt, z = b.z - Math.cos(b.h) * v * dt; if (toEdge(x, z, this.p) > 6) { b.x = x; b.z = z; } b.y = this.at(b.x, b.z) + (v ? Math.sin(b.hop % 0.34 / 0.2 * Math.PI) * 0.07 : 0); } }
      b.bow += (bow - b.bow) * Math.min(1, dt * 16);
    }
    return calls;
  }
  fly(b, dt) {
    const { curve, length, to } = b.path, left = length - b.s, want = Math.min(8.6 + Math.sin(b.i * 2.4) * 1.1, 1.3 + left * 0.75); b.v += (want - b.v) * Math.min(1, dt * (want < b.v ? 5 : 1.6)); b.s += b.v * dt;
    if (b.s >= length - 0.02) { Object.assign(b, { x: to[0], y: to[1], z: to[2], v: 0, rest: b.down ? 6 + this.rand() * 9 : 9 + this.rand() * 22, state: b.down ? 'lawn' : 'tree' }); return; }
    const u = b.s / length, P = curve.getPointAt(u), T = curve.getTangentAt(u), h = headingOf(T.x, T.z), was = b.h, flat = Math.hypot(T.x, T.z); if (flat > 0.15) b.h += angleDiff(h, b.h) * Math.min(1, dt * 7); Object.assign(b, { x: P.x, y: P.y, z: P.z });
    const turn = angleDiff(b.h, was) / Math.max(dt, 1e-3), flare = 1 - ease(1, 6, left); b.roll += (clamp(turn * 0.75, -0.8, 0.8) - b.roll) * Math.min(1, dt * 4); b.pitch += (clamp(Math.asin(clamp(T.y, -1, 1)) * 0.6, -0.5, 0.5) * (1 - flare) + flare * 0.75 - b.pitch) * Math.min(1, dt * 6); b.spread += (1 - b.spread) * Math.min(1, dt * 14); b.look *= 0.95; b.bow *= 0.9;
    // beats its wings to climb, to set off and to land; in between it glides now and then
    const glide = T.y < 0.12 && left > 7 && b.s > 8 && Math.sin(b.phase * 0.55 + b.i) > 0.25 ? 0 : 1; b.power = (b.power ?? 1) + (glide - (b.power ?? 1)) * Math.min(1, dt * 4); b.flap += dt * (22 + 9 * flare + 5 * (1 - ease(0, 5, b.s)));
  }
}

// ---- what a crow looks like. It faces -z and the origin is the middle of its body ----
const paint = (g, colour) => { const p = g.attributes.position, n = g.attributes.normal, c = new Float32Array(p.count * 3), q = new THREE.Color(); for (let i = 0; i < p.count; i++) { colour(q, p.getX(i), p.getY(i), p.getZ(i), n.getY(i)); c.set([q.r, q.g, q.b], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k); return g.index ? g.toNonIndexed() : g; };
const speck = (x, y, z) => { const v = Math.sin(x * 911 + y * 373 + z * 719) * 43758.5453; return v - Math.floor(v); }, BLACK = '#15161b', BLUE = '#262b3a', GREY = '#77736f';
const feather = (pts, side, lift = 0) => { // one long feather or a row of them: pairs of points [x, z] of the front and the back edge
  const pos = []; for (let i = 1; i < pts.length; i++) { const [a, b] = pts[i - 1], [c, d] = pts[i], y = q => lift + 0.045 * Math.sin(Math.min(1, Math.abs(q[0]) / 0.45) * 2.2) * 0.4, P = q => [q[0] * side, y(q) - Math.max(0, q[1]) * 0.12, q[1]]; for (const t of side > 0 ? [[a, b, c], [c, b, d]] : [[a, c, b], [c, d, b]]) for (const q of t) pos.push(...P(q)); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return paint(g, (c, x, y, z) => c.set(BLACK).lerp(new THREE.Color(BLUE), 0.5 * speck(Math.round(x * 60), 0, 1) + (z < -0.01 ? 0.3 : 0)));
};
export function crowParts() {
  const grey = (x, y, z) => ease(0.02, -0.075, z) * (1 - ease(-0.02, -0.07, y) * 0.35), coat = (c, x, y, z) => c.set(BLACK).lerp(new THREE.Color(BLUE), 0.35 * speck(x, y, z)).lerp(new THREE.Color(GREY), clamp(grey(x, y, z)) * (0.8 + 0.2 * speck(z, x, y)));
  const body = paint(sculpt(blend(0.05, egg(0, 0, 0, 0.056, 0.058, 0.115), egg(0, 0.022, -0.075, 0.042, 0.045, 0.06), egg(0, 0.005, 0.105, 0.026, 0.02, 0.06)), [[-0.08, -0.08, -0.16], [0.08, 0.09, 0.19]], 0.0125), coat);
  const tail = [-2, -1, 0, 1, 2].map(i => { const a = i * 0.13, f = (r, w) => [Math.sin(a) * r + w, 0.13 + Math.cos(a) * r]; const g = feather([[f(0, -0.012), f(0, 0.012)], [f(0.1, -0.021), f(0.1, 0.021)], [f(0.155, -0.014), f(0.155, 0.014)]].map(([l, r]) => [l, r]), 1, 0.004 - Math.abs(i) * 0.003); return g.translate(0, 0.02, 0); });
  // the head turns and bows about the neck, which is its origin
  const skull = paint(sculpt(blend(0.03, egg(0, 0.032, -0.036, 0.031, 0.031, 0.038), limb([0, -0.012, 0.02], [0, 0.022, -0.018], 0.036, 0.029)), [[-0.06, -0.06, -0.09], [0.06, 0.08, 0.07]], 0.009), (c, x, y, z) => c.set(GREY).lerp(new THREE.Color(BLACK), ease(-0.012, -0.034, z - y * 0.25)));
  const bill = paint(sculpt(blend(0.008, limb([0, 0.031, -0.062], [0, 0.022, -0.126], 0.0125, 0.0035), limb([0, 0.022, -0.06], [0, 0.017, -0.112], 0.009, 0.003)), [[-0.02, 0, -0.14], [0.02, 0.05, -0.05]], 0.0055), c => c.set('#0c0c0e')), eye = s => paint(new THREE.SphereGeometry(0.0062, 10, 8).translate(s * 0.0262, 0.039, -0.05), c => c.set('#050404'));
  const wing = s => { // two halves: the arm, and the hand with its spread fingers, each from its own joint
    const arm = feather([[[0, -0.05], [0, 0.1]], [[0.07, -0.072], [0.07, 0.115]], [[0.14, -0.082], [0.14, 0.115]], [[0.19, -0.078], [0.19, 0.105]]], s), hand = [feather([[[-0.022, -0.076], [-0.022, 0.104]], [[0.05, -0.074], [0.05, 0.095]], [[0.1, -0.056], [0.1, 0.07]]], s)];
    for (let i = 0; i < 6; i++) { const a = 0.05 + i * 0.27, x = 0.085 - i * 0.004, z = -0.052 + i * 0.023, l = [0.15, 0.175, 0.175, 0.155, 0.13, 0.11][i], ux = Math.cos(a), uz = Math.sin(a), q = (r, w) => [x + ux * r - uz * w, z + uz * r + ux * w]; hand.push(feather([[q(0, -0.015), q(0, 0.015)], [q(l * 0.6, -0.014), q(l * 0.6, 0.014)], [q(l * 0.92, -0.008), q(l * 0.92, 0.01)], [q(l, 0.001), q(l, 0.003)]], s, 0.001 * i)); } return [arm, mergeGeometries(hand)];
  };
  const fold = [-1, 1].map(s => paint(sculpt(blend(0.03, egg(s * 0.047, 0.012, 0.015, 0.02, 0.046, 0.1), egg(s * 0.026, 0.02, 0.125, 0.017, 0.022, 0.11)), [[-0.09, -0.05, -0.1], [0.09, 0.08, 0.25]], 0.013), (c, x, y, z) => c.set(BLACK).lerp(new THREE.Color(BLUE), 0.35 + 0.4 * (Math.sin((y - 0.2 * z) * 420) > 0.4) + 0.2 * speck(x, y, z))));
  const legs = [-1, 1].flatMap(s => [[[s * 0.022, -0.04, 0.02], [s * 0.024, -0.085, 0.03]], [[s * 0.024, -0.085, 0.03], [s * 0.024, -LEG + 0.004, 0.012]], ...[-0.5, 0, 0.5, 3.14].map(a => [[s * 0.024, -LEG + 0.004, 0.012], [s * 0.024 + Math.sin(a) * 0.03, -LEG + 0.003, 0.012 - Math.cos(a) * 0.036]])]).map(([a, b], i) => { const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), g = new THREE.CylinderGeometry(0.003, i % 6 ? 0.004 : 0.011, d.length(), 5); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())); g.translate(...A.addScaledVector(d, 0.5).toArray()); return paint(g, c => c.set('#141416')); });
  const [armL, handL] = wing(-1), [armR, handR] = wing(1); return { body: mergeGeometries([body, ...tail]), head: mergeGeometries([skull, bill, eye(-1), eye(1)]), fold: mergeGeometries(fold), legs: mergeGeometries(legs), armL, handL, armR, handR };
}
export function makeCrows(scene, flock) {
  const parts = crowParts(), mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, side: THREE.DoubleSide }), n = flock.birds.length, root = new THREE.Group(), joint = {}, mesh = {};
  for (const [k, parent, ...at] of [['body', null, 0, 0, 0], ['head', 'body', 0, 0.042, -0.112], ['fold', 'body', 0, 0, 0], ['legs', null, 0, 0, 0], ['armL', 'body', -0.035, 0.03, -0.025], ['handL', 'armL', -0.188, 0.012, 0], ['armR', 'body', 0.035, 0.03, -0.025], ['handR', 'armR', 0.188, 0.012, 0]]) { const o = joint[k] = new THREE.Object3D(); o.rotation.order = 'YXZ'; o.position.set(...at); (joint[parent] ?? root).add(o); const m = mesh[k] = new THREE.InstancedMesh(parts[k], mat, n); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.name = 'crow'; m.castShadow = true; m.frustumCulled = false; scene.add(m); }
  root.rotation.order = 'YXZ';
  return { flock, mesh, update() {
    flock.birds.forEach((b, i) => {
      const air = b.state === 'air', beat = b.power ?? 1, up = Math.sin(b.flap) * 0.72 * beat + 0.12, tip = Math.sin(b.flap - 0.9) * 0.55 * beat + 0.06 * (1 - beat), w = b.spread, J = joint;
      root.position.set(b.x, b.y + LEG * b.size * (1 - w) + (air ? 0.02 * Math.sin(b.flap + 2.6) * beat : 0), b.z); root.rotation.set(0, -b.h, 0); root.scale.setScalar(b.size);
      J.body.rotation.set(b.pitch - b.bow * 0.75, 0, -b.roll); J.head.rotation.set(-b.pitch * 0.85 - b.bow * 0.7 + (b.call > 0 ? 0.3 * Math.sin(b.call * 21) : 0), -b.look, 0); J.legs.rotation.set(-w * 1.15, 0, 0); J.legs.scale.setScalar(1 - 0.45 * w); J.fold.scale.setScalar(w < 0.35 ? 1 : 0.001);
      for (const [s, a, c] of [[1, J.armR, J.handR], [-1, J.armL, J.handL]]) { a.scale.set(w < 0.03 ? 0.001 : 0.3 + 0.7 * w, w < 0.03 ? 0.001 : 1, w < 0.03 ? 0.001 : 0.4 + 0.6 * w); a.rotation.set(0.05, s * (1 - w) * -0.9, s * up); c.rotation.set(0, s * (1 - w) * -1.1, s * tip); }
      root.updateMatrixWorld(true); for (const k in mesh) mesh[k].setMatrixAt(i, joint[k].matrixWorld);
    }); for (const k in mesh) mesh[k].instanceMatrix.needsUpdate = true;
  } };
}
// Where a crow can sit in a tree: on the highest leaf at each point of its crown. geometry: the tree; spots: [x, z] from its trunk.
export function crownTops(geometry, spots) {
  const p = geometry.attributes.position, q = geometry.index, n = q ? q.count : p.count, at = i => { const k = q ? q.getX(i) : i; return [p.getX(k), p.getY(k), p.getZ(k)]; };
  const top = (x, z) => { let y = 0; for (let i = 0; i < n; i += 3) { const [a, b, c] = [at(i), at(i + 1), at(i + 2)], d = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]); if (Math.abs(d) < 1e-9) continue; const u = ((b[2] - c[2]) * (x - c[0]) + (c[0] - b[0]) * (z - c[2])) / d, v = ((c[2] - a[2]) * (x - c[0]) + (a[0] - c[0]) * (z - c[2])) / d; if (u >= 0 && v >= 0 && u + v <= 1) y = Math.max(y, u * a[1] + v * b[1] + (1 - u - v) * c[1]); } return y; }; // the best of five points under the bird, so that no leaf stands in front of it
  return spots.map(([x, z]) => [x, Math.max(...[[0, 0], [0.09, 0], [-0.09, 0], [0, 0.09], [0, -0.09]].map(([a, b]) => top(x + a, z + b))), z]).filter(q => q[1] > 2);
}
