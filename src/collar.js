// A cat's collar, with its name on a brass tag that hangs in front. It is fitted to the neck of each cat's own shape.
import * as THREE from 'three';
import { townMaterial } from './build.js';
const COLOURS = { ginger: '#1f6f8b', tabby: '#c8324a', tuxedo: '#e0b02c', calico: '#2f7d4f' }, WIDE = 0.066, HIGH = 0.033;
export function fitNeck(pos, neck, head, H) { // points in metres; neck, head: joints. The line round the neck that a collar follows: 36 points, the first at the throat
  const N = new THREE.Vector3(...neck), axis = new THREE.Vector3(...head).sub(N), long = axis.length(); axis.normalize(); const mid = N.clone().addScaledVector(axis, long * 0.55), down = new THREE.Vector3(1, 0, 0).cross(axis).normalize(), p = new THREE.Vector3(), M = 36; if (down.y > 0) down.negate();
  const near = []; for (let i = 0; i < pos.length; i += 3) { p.set(pos[i], pos[i + 1], pos[i + 2]).sub(mid); if (Math.abs(p.dot(axis)) < 0.035 * H && p.length() < 0.27 * H) near.push([p.x, p.dot(down)]); }
  const half = (l, k) => { l.sort((a, b) => a - b); return l[Math.floor((l.length - 1) * k)]; }; let cx = 0, cd = 0, r = [];
  for (let turn = 0; turn < 4; turn++) { // how far out the neck is in each direction; then again from the middle of that
    r = Array.from({ length: M }, (_, i) => { const a = i / M * 2 * Math.PI, l = []; for (const [x, d] of near) { const w = Math.atan2(x - cx, d - cd) - a; if (Math.cos(w) > 0.97) l.push(Math.hypot(x - cx, d - cd)); } return l.length ? half(l, 0.5) : 0; }); const most = half(r.filter(Boolean), 0.5) ?? 0.12 * H; r = r.map(v => v ? Math.min(v, most * 1.3) : most);
    for (let k = 0; k < 3; k++) r = r.map((v, i) => (r[(i + M - 1) % M] + 2 * v + r[(i + 1) % M]) / 4); const at = i => [Math.sin(i / M * 2 * Math.PI) * r[i], Math.cos(i / M * 2 * Math.PI) * r[i]]; if (turn < 3) { cx += (at(9)[0] + at(27)[0]) / 2; cd += (at(0)[1] + at(18)[1]) / 2; }
  }
  return { axis, down, ring: r.map((v, i) => { const a = i / M * 2 * Math.PI, o = v + 0.0025; return new THREE.Vector3(cx + Math.sin(a) * o, 0, 0).addScaledVector(down, cd + Math.cos(a) * o).add(mid); }) };
}
function band(fit, wide = 0.0075, thick = 0.0035) { // a flat strap along that line
  const pos = [], idx = [], n = 8, M = fit.ring.length, c = fit.ring.reduce((a, b) => a.add(b), new THREE.Vector3()).divideScalar(M), out = new THREE.Vector3(); fit.ring.forEach((p, i) => { out.copy(p).sub(c); out.addScaledVector(fit.axis, -out.dot(fit.axis)).normalize(); for (let j = 0; j < n; j++) { const a = j / n * 2 * Math.PI, q = p.clone().addScaledVector(fit.axis, Math.sin(a) * wide).addScaledVector(out, Math.cos(a) * thick); pos.push(q.x, q.y, q.z); const k = (i + 1) % M; idx.push(i * n + j, k * n + j, i * n + (j + 1) % n, i * n + (j + 1) % n, k * n + j, k * n + (j + 1) % n); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
export function makeCollar(coat, fit, neck) { // to be hung on the neck bone
  const root = new THREE.Group(), S = THREE.MeshStandardMaterial, leather = townMaterial(S, { color: COLOURS[coat], roughness: 0.6, side: THREE.DoubleSide }), brass = townMaterial(S, { color: '#c79a3b', roughness: 0.35 }), lit = g => { const n = g.attributes.position.count; g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3)); g.setAttribute('aGlow', new THREE.BufferAttribute(new Float32Array(n), 1)); return g; }; root.position.set(...neck).negate();
  const ring = new THREE.Mesh(lit(band(fit)), leather); root.add(ring);
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d'), map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  const plate = new THREE.Shape(), r = HIGH * 0.36, x = WIDE / 2, y = HIGH / 2; plate.moveTo(-x + r, -y).lineTo(x - r, -y).quadraticCurveTo(x, -y, x, -y + r).lineTo(x, y - r).quadraticCurveTo(x, y, x - r, y).lineTo(-x + r, y).quadraticCurveTo(-x, y, -x, y - r).lineTo(-x, -y + r).quadraticCurveTo(-x, -y, -x + r, -y);
  const geo = lit(new THREE.ShapeGeometry(plate, 6)), uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, geo.attributes.position.getX(i) / WIDE + 0.5, geo.attributes.position.getY(i) / HIGH + 0.5);
  const face = townMaterial(S, { map, roughness: 0.45 }), tag = new THREE.Group(), front = new THREE.Mesh(geo, face), back = new THREE.Mesh(geo, face), loop = new THREE.Mesh(lit(new THREE.TorusGeometry(0.0055, 0.0013, 6, 14)), brass);
  front.rotation.y = Math.PI; front.position.z = -0.001; back.position.z = 0.001; front.position.y = back.position.y = -HIGH / 2 - 0.006; tag.add(front, back, loop); tag.position.copy(fit.ring[0]).addScaledVector(fit.down, 0.005); tag.position.z -= 0.006; root.add(tag); root.visible = false; let shown = '';
  return { root, tag, write(name) {
    root.visible = !!name; if (!name || name === shown) return; shown = name; g.fillStyle = '#e2b955'; g.fillRect(0, 0, 256, 128); g.strokeStyle = '#8a6420'; g.lineWidth = 7; g.beginPath(); g.roundRect(9, 9, 238, 110, 38); g.stroke();
    let size = 74; const font = () => `800 ${size}px "Barlow Condensed","Arial Narrow",Arial,sans-serif`; g.font = font(); while (size > 24 && g.measureText(name).width > 206) { size -= 3; g.font = font(); } g.fillStyle = '#3a2705'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(name, 128, 68, 210); map.needsUpdate = true;
  } };
}
