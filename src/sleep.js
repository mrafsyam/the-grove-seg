// Asleep: three ways to lie in bed, and a blanket that falls over the body the way it lies.
import * as THREE from 'three';
import { hash } from './day.js';
import { townMaterial } from './build.js';

export const POSTURES = ['back', 'side', 'front'];
// One of the three, drawn again every night. Arms that are folded or full cannot go up beside the pillow, and a delivery bag is taken off only for lying on the back.
export function posture(name, night, swing = 'LR') { const list = name === 'rider' ? ['back'] : swing === 'LR' ? POSTURES : ['back', 'side']; return list[Math.floor(hash(`${name} sleeps ${night}`) * list.length)]; }
// Turns the joints. Facing -z with the head up: x bends forward, z of the right arm or leg moves it outwards. s: 1 if the right side is the one that is up or raised, -1 if the left.
export function bend(b, how, { s = 1, swing = 'LR', long = false } = {}) {
  for (const k in b) b[k].rotation.set(0, 0, 0, k === 'hips' || k === 'chest' || k === 'head' ? 'YXZ' : 'XYZ'); const [U, D] = s > 0 ? ['R', 'L'] : ['L', 'R'], out = k => k === 'R' ? 1 : -1, free = k => swing.includes(k) && b['fore' + k], set = (k, x, y, z) => b[k]?.rotation.set(x, y, z);
  if (how === 'back') { // one hand on the belly, legs a little apart, toes falling outwards, the head turned a little
    b.head.rotation.set(-0.2, -0.32 * s, 0.04 * s); for (const k of [U, D]) { set('thigh' + k, 0.05, 0, 0.09 * out(k)); set('shin' + k, -0.08, 0, 0); set('foot' + k, -0.8, -0.5 * out(k), 0); }
    if (free(U)) { set('arm' + U, 0.18, 0, 0.3 * out(U)); set('fore' + U, 0.25, -0.5 * out(U), -1.35 * out(U)); } if (free(D)) { set('arm' + D, 0.02, 0, 0.2 * out(D)); set('fore' + D, 0.2, 0, 0.05 * out(D)); }
  } else if (how === 'side') { // curled up, knees drawn in, the hands together in front of the face
    b.chest.rotation.set(-0.16, 0, 0); b.head.rotation.set(-0.16, 0, 0.1 * s); const k = long ? 0.62 : 1;
    set('thigh' + U, 1.18 * k, 0, -0.06 * out(U)); set('shin' + U, -1.45 * k, 0, 0); set('foot' + U, -0.3, 0, 0); set('thigh' + D, 0.72 * k, 0, 0); set('shin' + D, -1.15 * k, 0, 0); set('foot' + D, -0.35, 0, 0);
    if (free(U)) { set('arm' + U, 0.85, 0, -0.22 * out(U)); set('fore' + U, 1.35, 0, -0.1 * out(U)); } if (free(D)) { set('arm' + D, 1.25, 0, -0.12 * out(D)); set('fore' + D, 1.6, 0, 0); }
  } else { // on the front: the face to one side, that arm up beside the pillow and that knee drawn out
    b.head.rotation.set(0.12, -1.15 * s, 0); set('arm' + U, 0.12, 0, 1.45 * out(U)); set('fore' + U, 0.1, 0, 1.25 * out(U)); set('arm' + D, -0.05, 0, 0.24 * out(D)); set('fore' + D, -0.1, 0, 0.1 * out(D)); const k = long ? 0.45 : 1;
    set('thigh' + U, 0.12, 0, 0.62 * k * out(U)); set('shin' + U, 0, 0, -0.95 * k * out(U)); set('foot' + U, -1.0, 0, 0); set('thigh' + D, 0, 0, 0.07 * out(D)); set('shin' + D, -0.06, 0, 0); set('foot' + D, -1.0, 0, 0);
  }
}
// What somebody is carrying stays out of bed: the same body without the triangles where it is.
const THINGS = { rider: (x, y, z) => z > 0.17 && y > 0.6 || z < -0.2 && y < 1.4, sweeper: (x, y, z) => z < -0.17 && y < 1.3 || y < 0.75 && Math.hypot(x, z - 0.15) > 0.3 || y > 0.9 && Math.abs(x) > 0.3 };
export function putDown(mesh, name) { const g = mesh.geometry, is = THINGS[name]; if (!is || g.userData.whole) return; const P = g.attributes.position, I = g.index.array, keep = []; for (let i = 0; i < I.length; i += 3) if (![0, 1, 2].some(j => is(P.getX(I[i + j]), P.getY(I[i + j]), P.getZ(I[i + j])))) keep.push(I[i], I[i + 1], I[i + 2]); g.userData.whole = g.index; g.setIndex(keep); }
export function pickUp(mesh) { const g = mesh.geometry; if (g.userData.whole) { g.setIndex(g.userData.whole); g.userData.whole = null; } }
export function wakeUp(b, J) { for (const k in b) b[k].rotation.set(0, 0, 0); b.hips.position.copy(J.hips); }

const COLOURS = ['#c9d3c0', '#d8b48f', '#9fb4c4', '#c7a3a0', '#e0d3ad'], X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), M = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0), q = new THREE.Vector3(); let mat;
// Lays somebody down. at: { x, z, top, head, across, half }: the middle of the pillow, the height of the mattress, the way to the headboard, the way to the edge of the bed, half the width there is. Returns the blanket.
export function layDown({ root, mesh, bones, J }, how, at, { swing, long, seed = 0, s = 1, name = '' } = {}) {
  putDown(mesh, name);
  bend(bones, how, { s, swing, long }); bones.hips.position.copy(J.hips); const H = Y.set(at.head.x, 0, at.head.z).clone(), A = X.set(at.across.x, 0, at.across.z).clone(), face = how === 'back' ? UP.clone() : how === 'front' ? UP.clone().negate() : A.clone();
  if (how === 'side') { Z.copy(face).negate(); X.crossVectors(H, Z); if (Math.sign(X.y) !== s) { s = -s; bend(bones, how, { s, swing, long }); } } // the upper side is the one that is up
  Z.copy(face).negate(); X.crossVectors(H, Z); root.quaternion.setFromRotationMatrix(M.makeBasis(X, H, Z)); root.position.set(at.x, at.top + 0.2, at.z).addScaledVector(H, -(J.head.y + (how === 'side' ? 0.06 : 0.09))); root.updateMatrixWorld(true);
  const P = mesh.geometry.attributes.position, I = mesh.geometry.index.array, n = P.count, world = new Float32Array(n * 3), used = new Uint8Array(n); for (const i of I) used[i] = 1; for (let v = 0; v < n; v++) if (used[v]) mesh.localToWorld(mesh.applyBoneTransform(v, q.fromBufferAttribute(P, v))).toArray(world, v * 3);
  // down onto the mattress, which gives a little, and inside the edges of the bed
  const hips = J.hips.y, low = [], side = [9, -9]; for (let v = 0; v < n; v++) if (used[v]) { const y = P.getY(v), w = (world[v * 3] - at.x) * A.x + (world[v * 3 + 2] - at.z) * A.z; if (y > hips - 0.05 && y < J.head.y - 0.12) low.push(world[v * 3 + 1]); side[0] = Math.min(side[0], w); side[1] = Math.max(side[1], w); }
  low.sort((a, b) => a - b); const drop = at.top - 0.025 - low[Math.floor(low.length * 0.02)], room = at.half - 0.04, slide = side[1] - side[0] > room * 2 ? -(side[0] + side[1]) / 2 : side[0] < -room ? -room - side[0] : side[1] > room ? room - side[1] : 0;
  const dx = A.x * slide, dz = A.z * slide; root.position.x += dx; root.position.y += drop; root.position.z += dz; for (let v = 0; v < n; v++) { world[v * 3] += dx; world[v * 3 + 1] += drop; world[v * 3 + 2] += dz; }
  // the blanket: the height of the body under it, with cloth hanging between the high places
  const edge = -(J.head.y - (THINGS[name] ? hips + 0.44 : how === 'back' ? hips + 0.2 : how === 'side' ? hips + 0.24 : hips + 0.26)), far = -1.72, nx = 44, nz = 30, W = at.half - 0.015, high = new Float32Array((nx + 1) * (nz + 1)), put = (x, y, z) => { const l = (x - at.x) * H.x + (z - at.z) * H.z, w = (x - at.x) * A.x + (z - at.z) * A.z, i = Math.round((l - far) / (edge - far) * nx), j = Math.round((w + W) / (2 * W) * nz); if (i < 0 || i > nx || j < 0 || j > nz) return; const k = i * (nz + 1) + j; high[k] = Math.max(high[k], y - at.top); };
  for (let t = 0; t < I.length; t += 3) { const [a, b, c] = [I[t] * 3, I[t + 1] * 3, I[t + 2] * 3]; for (const [u, v] of [[1, 0], [0, 1], [0, 0], [0.5, 0.5], [0.5, 0], [0, 0.5], [0.34, 0.33]]) { const w = 1 - u - v; put(world[a] * u + world[b] * v + world[c] * w, world[a + 1] * u + world[b + 1] * v + world[c + 1] * w, world[a + 2] * u + world[b + 2] * v + world[c + 2] * w); } }
  const sx = (edge - far) / nx, sz = 2 * W / nz, tall = [], R = 9; for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) { let y = 0; for (let a = Math.max(0, i - R); a <= Math.min(nx, i + R); a++) for (let c = Math.max(0, j - R); c <= Math.min(nz, j + R); c++) { const h = high[a * (nz + 1) + c]; if (h > y) y = Math.max(y, h - 1.15 * Math.max(0, Math.hypot((a - i) * sx, (c - j) * sz) - 0.03)); } tall.push(y); }
  let soft = tall; for (let r = 0; r < 3; r++) soft = soft.map((y, k) => { const i = Math.floor(k / (nz + 1)), j = k % (nz + 1); let sum = 0, m = 0; for (let a = -1; a < 2; a++) for (let c = -1; c < 2; c++) if (i + a >= 0 && i + a <= nx && j + c >= 0 && j + c <= nz) { sum += soft[k + a * (nz + 1) + c]; m++; } return sum / m; });
  const pos = [], col = [], c = new THREE.Color(COLOURS[Math.floor(seed * COLOURS.length) % COLOURS.length]), hem = new THREE.Color('#f1ede2'), index = [];
  soft.forEach((y, k) => { const i = Math.floor(k / (nz + 1)), j = k % (nz + 1), l = far + i * sx, w = -W + j * sz, rim = Math.min(1, Math.min(j, nz - j, i) / 2.5), fold = 0.007 * Math.sin(l * 21 + w * 9 + seed * 40) * Math.sin(w * 17 - l * 6) * Math.min(1, y * 8); let least = 0; for (let a = -1; a < 2; a++) for (let e = -1; e < 2; e++) if (i + a >= 0 && i + a <= nx && j + e >= 0 && j + e <= nz) least = Math.max(least, high[k + a * (nz + 1) + e]); y = Math.max(y * (0.25 + 0.75 * rim), least) + 0.022 + fold; pos.push(H.x * l + A.x * w, y, H.z * l + A.z * w); const p = i > nx - 5 ? hem : c, t = 0.93 + fold * 9; col.push(p.r * t, p.g * t, p.b * t); });
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const a = i * (nz + 1) + j, b = a + nz + 1; index.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('aGlow', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3), 1)); if (new THREE.Vector3().crossVectors(A, H).y < 0) for (let i = 0; i < index.length; i += 3) [index[i], index[i + 1]] = [index[i + 1], index[i]]; g.setIndex(index); g.computeVertexNormals();
  mat ??= townMaterial(THREE.MeshLambertMaterial, { side: THREE.DoubleSide }); const cover = new THREE.Mesh(g, mat); cover.position.set(at.x, at.top, at.z); cover.castShadow = cover.receiveShadow = true; return cover;
}
