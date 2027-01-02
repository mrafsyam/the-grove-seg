// The car you are driving: the same shape and picture as when it stood parked, with its lights on after dark.
import * as THREE from 'three';
import { KINDS } from './cars.js';

const LAMPS = { police: [0.38, 0.78, 0.33, 1.03] }; // where the lamps are, front and rear: share of the width, and height
export function makeCar(carpark) {
  const root = new THREE.Group(), tipped = new THREE.Group(), person = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial()); person.castShadow = person.receiveShadow = true; root.add(tipped); tipped.add(person);
  const glow = (color, r) => new THREE.Mesh(new THREE.SphereGeometry(r, 10, 6), new THREE.MeshBasicMaterial({ color })), front = [-1, 1].map(() => glow('#fff6dc', 0.07)), rear = [-1, 1].map(() => glow('#ff2a1c', 0.055)), all = [...front, ...rear]; for (const m of all) { m.scale.set(1.5, 0.8, 0.45); m.visible = false; tipped.add(m); }
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 p; void main() { p = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying vec2 p; void main() { float a = 0.0; for (int i = -1; i < 2; i += 2) { vec2 q = vec2((p.x - 0.5 - float(i) * 0.1) / (0.07 + 0.36 * p.y), p.y); a += exp(-q.x * q.x * 3.0) * smoothstep(0.0, 0.1, q.y) * pow(1.0 - q.y, 1.6); } gl_FragColor = vec4(vec3(1.0, 0.93, 0.76) * a * 0.42, 1.0); }' })); pool.rotation.x = -Math.PI / 2; pool.scale.set(8, 16, 1); pool.visible = false; root.add(pool); // on the road ahead
  const ray = new THREE.Raycaster(), at = new THREE.Vector3(), way = new THREE.Vector3(), both = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), probe = g => new THREE.Mesh(g, both); // finds where the body is, so that each lamp sits on it
  let night = false, kind = null, braking = false;
  const lit = () => { for (const m of front) m.visible = night; for (const m of rear) m.visible = night || braking; pool.visible = night; };
  return {
    root, person, kind: 'car', setPaint() {}, setSky() {}, park() {}, setLight(t) { night = t === 'night'; lit(); },
    set(k) { kind = k; const [g, m] = carpark.body(k) ?? []; if (g) { person.geometry = g; person.material = m; } const { w, d } = KINDS[k], [fu, fy, ru, ry] = LAMPS[k] ?? [0.35, 0.66, 0.36, 0.84]; for (const [list, u, y, to] of [[front, fu, fy, 1], [rear, ru, ry, -1]]) list.forEach((m, i) => { const x = (i ? 1 : -1) * w * u; ray.set(at.set(x, y, -to * (d / 2 + 1)), way.set(0, 0, to)); const hit = g && ray.intersectObject(probe(g), false)[0]; m.position.set(x, y, hit ? hit.point.z : -to * (d / 2 - 0.2)); }); pool.position.set(0, 0.06, -d / 2 - 8); },
    get type() { return kind; },
    pose(s, dt) { root.position.set(s.x, s.y, s.z); root.rotation.set(s.climb, -s.h, -s.tilt, 'YXZ'); tipped.rotation.z = -s.lean; const dip = (s.braking ? 0.018 : -s.throttle * 0.012 * Math.max(0, 1 - s.v / 12)); tipped.rotation.x += (-dip - tipped.rotation.x) * Math.min(1, dt * 7); if (braking !== s.braking) { braking = s.braking; lit(); } },
  };
}
