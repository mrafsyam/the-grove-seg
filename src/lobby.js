// The lobby: one scooter on a studio floor. Drag to turn it, scroll or pinch to zoom, or pick a view.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { sunSize } from './fx.js';
import { studioLight } from './kit.js';
import { rt5 } from './rt5.js';
import { kidScooter } from './kidscooter.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { Blend } from './moves.js';
import { tipped } from './scooter.js';
import { kick, kidKit, makeKid } from './youngrider.js';

const FOV = 30, BUILD = { rt5, kid: kidScooter, walk: () => ({ root: new THREE.Group(), setPaint() {} }) }, POSE = { kid: 'ride', walk: 'stand' };
// size = half length, half height; rider = [eye, looking at]
const SIZE = { rt5: { half: 1.16, tall: 0.75, mid: 0.68, rider: [[0, 1.6, 0.36], [0, 1.08, -0.7]] }, kid: { half: 0.36, tall: 0.385, mid: 0.355, rider: [[0, 0.9, 0.16], [0, 0.45, -0.17]] }, kidWithRider: { half: 0.4, tall: 0.53, mid: 0.485, rider: [[0, 0.9, 0.16], [0, 0.45, -0.17]] } };
SIZE.walk = { half: 0.27, tall: 0.51, mid: 0.475 };
export const VIEWS = { angle: [-0.62, 1.32], front: [0, 1.42], side: [-Math.PI / 2, 1.45], back: [Math.PI - 0.5, 1.28], top: [-0.45, 0.42], rider: null }; // angle round the scooter from its nose, angle down from straight above

export function makeLobby(renderer, fx, canvas, stage) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(FOV, 1, 0.02, 60), controls = new OrbitControls(camera, canvas), models = {}; let kind, size, move = null, act = null, mood, clock = 0, paint = 0, on = false, riding = true, view = null;
  const setView = v => { view = v; api.onView?.(v); who(); }, who = () => { for (const p of models.kid?.people ?? []) p.visible = riding && view !== 'rider'; };
  scene.background = new THREE.Color('#bcc5c3'); scene.fog = new THREE.Fog('#bcc5c3', 7, 17); scene.environment = studioLight(renderer); scene.environmentIntensity = 1.05;
  const tiles = document.createElement('canvas'); tiles.width = tiles.height = 512; { const g = tiles.getContext('2d'); g.fillStyle = '#9ca4a3'; g.fillRect(0, 0, 512, 512); g.strokeStyle = '#7f8786'; g.lineWidth = 3; g.strokeRect(0, 0, 512, 512); }
  const map = new THREE.CanvasTexture(tiles); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(32, 32); map.anisotropy = 8; map.colorSpace = THREE.SRGBColorSpace;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshStandardMaterial({ map, roughness: 0.55, transparent: true, opacity: 0.86 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; floor.renderOrder = -1; scene.add(floor);
  const under = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshBasicMaterial({ color: '#8f9897' })); under.rotation.x = -Math.PI / 2; under.position.y = -3; scene.add(under);
  const key = new THREE.DirectionalLight('#fff6ea', 2.3); key.position.set(-2.4, 4.6, -1.8); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0003; key.shadow.normalBias = 0.008; scene.add(key);
  Object.assign(controls, { enableDamping: true, dampingFactor: 0.08, zoomToCursor: true, rotateSpeed: 0.75, zoomSpeed: 0.8, maxPolarAngle: 1.555, minPolarAngle: 0.05, autoRotateSpeed: 0.7, enabled: false }); controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };
  controls.autoRotate = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  controls.addEventListener('start', () => { controls.autoRotate = false; move = null; if (view !== 'rider') setView(null); });

  const frame = () => { const w = innerWidth, h = innerHeight, r = stage(); camera.aspect = w / h; camera.setViewOffset(w, h, w / 2 - (r.x + r.w / 2), h / 2 - (r.y + r.h / 2), w, h); return Math.max(size.half * h / r.w, size.tall * h / r.h) / Math.tan(FOV * Math.PI / 360) * 1.24; };
  const pose = v => { if (v === 'rider') return size.rider.map(p => new THREE.Vector3(...p)); const [a, b] = VIEWS[v], d = frame() * (v === 'front' ? 0.92 : 1), at = new THREE.Vector3(0, size.mid, 0); return [new THREE.Vector3(-Math.sin(-a) * Math.sin(b), Math.cos(b), -Math.cos(a) * Math.sin(b)).multiplyScalar(d).add(at), at]; };
  const animate = dt => { // the kid you are looking at, and the reflection with them
    const { m } = models[kind]; if (!m.kid) return; clock += dt; const M = act && kidKit.MOVES.find(q => q.id === act.id && q.on === (kind === 'kid' ? 'ride' : 'foot')); if (M) { act.t = act.at ?? act.t + dt; const t = M.hold ? act.t : Math.min(M.len, act.t % (M.len + 0.7)); kidKit.pose(m.kid, M.id, t); } else if (kind === 'kid') kick(m.kid, 4.45, 1); else kidKit.pose(m.kid, 'idle', calm ? 0 : clock);
    if (m.tip) tipped(m.tip, m.kid.bike); m.blend.step(M?.id, dt); kidKit.wear(m.kid, mood ?? M?.face, dt); for (const [a, b] of m.pairs) { b.position.copy(a.position); b.quaternion.copy(a.quaternion); b.scale.copy(a.scale); }
  }, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const api = {
    get kit() { return kind === 'kid' || kind === 'walk' ? kidKit : undefined; }, get act() { return act?.id; }, get mood() { return mood; },
    freeze(t) { if (act) act.at = t ?? undefined; }, // for taking pictures
    play(id) { act = act?.id === id ? null : { id, t: 0 }; }, feel(id) { mood = mood === id ? undefined : id; },
    scene, camera, controls, onView: null,
    show(k, p = paint) {
      if (k !== kind) act = null; kind = k; paint = p; size = SIZE[k === 'kid' && riding ? 'kidWithRider' : k]; if (!models[k]) { const m = BUILD[k](), g = new THREE.Group(); if (POSE[k]) { m.kid = makeKid(POSE[k], matchMedia('(pointer: coarse)').matches ? 0.6 : 1); if (k === 'kid') kick(m.kid, 4.45, 1); m.root.add(m.kid.root); m.blend = new Blend([...Object.values(m.kid.bones).slice(0, 14), ...(m.tip ? [m.tip] : [])]); } const below = clone(m.root); below.scale.y = -1; below.traverse(o => { o.castShadow = o.receiveShadow = false; }); g.add(m.root, below); scene.add(g); if (m.kid) { const all = o => { const l = []; o.traverse(q => { if (q !== o) l.push(q); }); return l; }, a = all(m.root), b = all(below); m.pairs = a.map((o, i) => [o, b[i]]); } models[k] = { g, m, people: [] }; g.traverse(o => { if (o.name === 'rider') models[k].people.push(o); }); } // the copy below the floor is its reflection
      for (const n in models) models[n].g.visible = n === k; models[k].m.setPaint(paint);
      const q = size.half * 1.5; Object.assign(key.shadow.camera, { left: -q, right: q, top: q, bottom: -q, near: 0.5, far: 9 }); sunSize(key.shadow, 0.09); key.shadow.camera.updateProjectionMatrix();
      const d = frame(); controls.cursor.set(0, size.mid, 0); controls.maxTargetRadius = size.half; controls.minDistance = size.half * 0.32; controls.maxDistance = d * 1.7; const [e, t] = pose('angle'); camera.position.copy(e); controls.target.copy(t); move = null; setView('angle'); controls.update(0); scene.fog.near = d * 1.35; scene.fog.far = Math.max(17, d * 3);
    },
    paint(i) { paint = i; models[kind]?.m.setPaint(i); },
    view(v) { controls.autoRotate = false; const [e, t] = pose(v); move = { e0: camera.position.clone().sub(controls.target), t0: controls.target.clone(), e1: e.sub(t), t1: t, k: 0 }; setView(v); },
    rider(v) { riding = v; if (kind === 'kid') this.show('kid'); },
    turn(da, db) { controls.autoRotate = false; move = null; if (view !== 'rider') setView(null); const o = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target)); o.theta += da; o.phi = Math.min(1.555, Math.max(0.05, o.phi + db)); camera.position.setFromSpherical(o).add(controls.target); },
    zoom(f) { controls.autoRotate = false; const o = camera.position.clone().sub(controls.target); move = { e0: o.clone(), t0: controls.target.clone(), e1: o.clone().setLength(Math.min(controls.maxDistance, Math.max(controls.minDistance, o.length() * f))), t1: controls.target.clone(), k: 0 }; },
    active(v) { if (on === v) return; on = controls.enabled = v; },
    resize() { if (kind) controls.maxDistance = frame() * 1.7; },
    render(dt) {
      if (!kind) return;
      if (move) { // glide round the scooter, not through it
        move.k = Math.min(1, move.k + dt / 0.7); const k = move.k * move.k * (3 - 2 * move.k), a = new THREE.Spherical().setFromVector3(move.e0), b = new THREE.Spherical().setFromVector3(move.e1); let dth = b.theta - a.theta; dth = Math.atan2(Math.sin(dth), Math.cos(dth));
        controls.target.lerpVectors(move.t0, move.t1, k); camera.position.setFromSpherical(new THREE.Spherical(a.radius + (b.radius - a.radius) * k, a.phi + (b.phi - a.phi) * k, a.theta + dth * k)).add(controls.target); if (move.k === 1) move = null;
      }
      animate(dt); controls.update(dt); fx.render(scene, camera, { reach: size.half * 0.16, power: 0.8, studio: true });
    },
  };
  return api;
}
