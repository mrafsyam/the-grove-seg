// Draws the motorbikes: the parked ones, many at once, and the one somebody rides, with its rider.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BIKES, coatOf, readBike } from './bikes.js';
import { materials, setDetail } from './kit.js';
import { makeMan } from './man.js';
import { kidKit, makeKid, strike } from './youngrider.js';
import { REST } from './kidmoves.js';
import { MODELS } from './motos.js';
import { seatedKit } from './manmoves.js';

const UP = new THREE.Vector3(0, 1, 0), KID = 0.35, LEAN = 0.05, TURN = 0.3; // on its stand: how far it leans, and how far the front wheel is turned
let mats, sky = []; const shapes = {}, own = new Set();
const all = () => { if (!mats) { mats = materials(); Object.assign(mats, { rim: new THREE.MeshStandardMaterial({ roughness: 0.4, metalness: 0.55 }), silver: new THREE.MeshStandardMaterial({ color: '#c3c7ca', roughness: 0.35, metalness: 0.6, side: THREE.DoubleSide }), dash: new THREE.MeshStandardMaterial({ color: '#0a1420', emissive: '#1d4a70' }) }); light(Object.values(mats)); } return mats; };
const light = list => { for (const m of list) if ('envMapIntensity' in m && sky[0]) { m.envMap = sky[0]; m.envMapIntensity = sky[1]; } };
export function bikeSky(...s) { sky = s; if (mats) light(Object.values(mats)); light(own); }
// A model in its parts, each made once for each degree of detail
function shape(kind, detail) {
  return shapes[kind + detail] ??= (() => { const M = all(); setDetail(detail); try { const { kits, ...more } = MODELS[kind](), g = Object.fromEntries(Object.entries(kits).map(([k, kit]) => [k, kit.build(M)])); return { ...more, g }; } finally { setDetail(1); } })();
}
function assemble({ g, steer, axles }, copy = o => o) { const p = Object.fromEntries(Object.entries(g).map(([k, o]) => [k, copy(o)])), root = new THREE.Group(); p.bars.position.set(0, 0, steer); p.front.position.set(0, axles[0][1], axles[0][0] - steer); p.rear.position.set(0, axles[1][1], axles[1][0]); p.bars.add(p.front); root.add(p.body, p.bars, p.rear, p.stand); return { ...p, root }; }

// The parked ones: everything of one kind of bike in four pieces, so that many of them cost little
const GROUPS = { paint: ['paint'], rim: ['rim'], metal: ['steel', 'chrome', 'alloy', 'silver', 'mirror'], clear: ['lens', 'smoke'] };
function bake(kind, detail) {
  const S = shape(kind, detail), at = assemble(S, o => o.clone()), out = { paint: [], rim: [], metal: [], clear: [], rest: [] }; at.bars.rotation.y = TURN; at.root.rotation.z = LEAN; at.root.updateMatrixWorld(true);
  at.root.traverse(o => { if (!o.isMesh) return; const k = Object.keys(GROUPS).find(n => GROUPS[n].includes(o.name)) ?? 'rest', g = o.geometry.clone().applyMatrix4(o.matrixWorld), c = k === 'paint' || k === 'rim' ? new THREE.Color('#fff') : all()[o.name].color, n = g.attributes.position.count; g.deleteAttribute('uv'); g.setAttribute('color', new THREE.BufferAttribute(Float32Array.from({ length: n * 3 }, (_, i) => c.toArray()[i % 3]), 3)); out[k].push(g); });
  return Object.fromEntries(Object.entries(out).filter(([, l]) => l.length).map(([k, l]) => [k, mergeGeometries(l)]));
}
export function makeBikePark(scene, bikes, yAt, { near, far }) {
  const std = (roughness, metalness, more) => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness, metalness, side: THREE.DoubleSide, ...more }); own.add(m); return m; };
  const look = { paint: std(0.3, 0.2), rim: std(0.4, 0.55), metal: std(0.3, 0.85), rest: std(0.55, 0.05), clear: std(0.05, 0, { transparent: true, opacity: 0.28, depthWrite: false }) }, sets = {}, o = new THREE.Object3D(), m = new THREE.Matrix4(); let last = null; light(own); o.rotation.order = 'YXZ';
  const set = kind => sets[kind] ??= (() => { const list = bikes.all.filter(b => b.kind === kind), mesh = (detail, cast) => Object.entries(bake(kind, detail)).map(([k, g]) => { const q = new THREE.InstancedMesh(g, look[k], list.length); q.count = 0; q.frustumCulled = false; q.castShadow = cast && k !== 'clear'; q.receiveShadow = true; q.name = 'bikes'; q.userData.part = k; scene.add(q); return q; }); return { list, near: mesh(0.4, true), far: mesh(0.12, false) }; })();
  const tint = {}, coat = (b, part) => tint[coatOf(b.kind, b.coat)[part]] ??= new THREE.Color(coatOf(b.kind, b.coat)[part]), white = new THREE.Color('#fff');
  return {
    get ready() { return Object.keys(sets).length === Object.keys(BIKES).length; }, refresh() { last = null; },
    update(x, z) { // one more kind is made in each call, so that the game never waits long
      const soon = Object.keys(BIKES).find(k => !sets[k] && bikes.all.some(b => b.kind === k)); if (soon) { set(soon); last = null; } else if (last && Math.hypot(x - last[0], z - last[1]) < 4) return; last = [x, z];
      for (const s of Object.values(sets)) {
        let a = 0, c = 0; for (const b of s.list) { const d = Math.hypot(b.x - x, b.z - z); if (b.by || d > far) continue; const close = d < near; o.position.set(b.x, b.y ?? yAt(b.x, b.z) + (b.porch ? 0.1 : 0), b.z); o.rotation.set(0, -b.h, 0); o.updateMatrix(); m.copy(o.matrix); for (const q of close ? s.near : s.far) { const k = q.userData.part, i = close ? a : c; q.setMatrixAt(i, m); q.setColorAt(i, k === 'paint' ? coat(b, 0) : k === 'rim' ? coat(b, 1) : white); } close ? a++ : c++; }
        for (const [list, n] of [[s.near, a], [s.far, c]]) for (const q of list) { q.count = n; q.visible = n > 0; q.instanceMatrix.needsUpdate = true; if (q.instanceColor) q.instanceColor.needsUpdate = true; }
      }
    },
  };
}

// The bike somebody rides. set(word): which one, see readBike; apart: for another player
export function makeMotor(bikes, apart = false) {
  const root = new THREE.Group(), body = new THREE.Group(), person = new THREE.Group(), made = {}; root.add(body); body.add(person); let v = null, word = null, man = null, kid = null, child = false, who = null, beam;
  if (!apart) { beam = new THREE.SpotLight('#fff1d6', 0, 70, 0.5, 0.65, 1.1); beam.position.set(0, 0.95, -1); beam.target.position.set(0, -0.2, -14); root.add(beam, beam.target); }
  const rider = small => { if (small) { if (!kid) { kid = makeKid('ride', KID); person.add(kid.root); } } else if (!man) { man = makeMan(undefined, apart); person.add(man.root); if (who) man.dress?.(...who); } if (kid) kid.root.visible = small; if (man) man.root.visible = !small; };
  const model = kind => made[kind] ??= (() => { const S = shape(kind, 0.4), M = { paint: all().paint.clone(), rim: all().rim.clone(), tail: all().tail.clone() }; for (const q of Object.values(M)) own.add(q); light(Object.values(M)); const p = assemble(S, o => o.clone()); p.root.traverse(o => { if (M[o.name]) o.material = M[o.name]; if (o.name === 'chrome' || o.name === 'dark') o.castShadow = false; }); p.stand.visible = false; body.add(p.root); return { ...S, ...p, M }; })();
  return {
    root, person, kind: 'bike', kit: seatedKit, setPaint() {}, setSky() {}, park() {}, get type() { return word; }, get bones() { return null; },
    dress(...a) { who = a; man?.dress?.(...a); }, setLight(t) { if (beam) beam.intensity = t === 'night' ? 70 : 0; },
    set(w) { const b = readBike(w), q = b && bikes.all[b.i]; if (!q || w === word) return; word = w; child = b.child; rider(child); v = model(q.kind); for (const k in made) made[k].root.visible = made[k] === v; const [paint, rim] = coatOf(q.kind, q.coat); v.M.paint.color.set(paint); v.M.rim.color.set(rim); },
    pose(s, dt) {
      root.position.set(s.x, s.y, s.z); root.rotation.set(s.climb, -s.h, s.tilt, 'YXZ'); body.rotation.z = -s.lean; body.rotation.x += ((s.braking ? 0.025 : -0.012 * s.throttle) - body.rotation.x) * Math.min(1, dt * 8); if (!v) return;
      v.front.rotation.x -= s.v * dt / v.axles[0][1]; v.rear.rotation.x -= s.v * dt / v.axles[1][1]; const turn = v.bars.rotation.y = -s.steer * 0.5 / (1 + Math.abs(s.v) * 0.25), low = Math.min(0.25, Math.max(0, s.v) ** 2 * 0.0009), hand = (k, x) => new THREE.Vector3(k * x, v.grip[1], v.grip[2]).applyAxisAngle(UP, turn).add(v.bars.position); v.M.tail.emissiveIntensity = s.braking ? 2.4 : 0.7;
      const mood = s.move?.face ?? (s.act?.smile ? 'joy' : s.face);
      if (!child) { seatedKit.wear(man, mood); man.sit({ hips: new THREE.Vector3(...v.seat.hips), lean: v.seat.lean + low, feet: [-1, 1].map(k => new THREE.Vector3(k * v.seat.feet[0], v.seat.feet[1], v.seat.feet[2])), turn, look: -s.steer * 0.25, hands: [-1, 1].map(k => hand(k, v.grip[0])) }); }
      else { const { hips, feet } = v.low, at = k => hand(k, 0.17).toArray(); strike(kid, { ...REST.ride, hip: hips, turn: [-0.32 - low, 0, 0], head: [0.28, -s.steer * 0.25, 0], hl: at(-1), hr: at(1), el: [-1, -0.5, 0.3], er: [1, -0.5, 0.3], fl: [-feet[0], feet[1], feet[2], 0, 0.1], fr: [feet[0], feet[1], feet[2], 0, -0.1], kl: [-0.5, 0.6, -1], kr: [0.5, 0.6, -1], grip: [1, 1], open: [0, 0], bike: [0, 0, 0, 0, 0] }); kidKit.wear(kid, mood, dt); } // a child sits well forward and holds the bar near the middle
    },
  };
}
