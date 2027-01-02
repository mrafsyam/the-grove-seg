// Draws the motorbikes and bicycles: the parked ones, many at once, and the one somebody rides, with its rider.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BIKES, coatOf, readBike } from './bikes.js';
import { materials, setDetail } from './kit.js';
import { makeMan } from './man.js';
import { MODELS } from './motos.js';
import { CRANK, CYCLES, HIGH, LOW, PARKED, saddleAt, setCycle } from './cycles.js';
import { isChild } from './look.js';
import { seatedKit } from './manmoves.js';
import { kidKit, makeKid, strike } from './youngrider.js';

const UP = new THREE.Vector3(0, 1, 0), LEAN = 0.05, TURN = 0.3; // on its stand: how far it leans, and how far the front wheel is turned
let mats, sky = []; const shapes = {}, own = new Set();
const all = () => { if (!mats) { mats = materials(); Object.assign(mats, { rim: new THREE.MeshStandardMaterial({ roughness: 0.4, metalness: 0.55 }), silver: new THREE.MeshStandardMaterial({ color: '#c3c7ca', roughness: 0.35, metalness: 0.6, side: THREE.DoubleSide }), dash: new THREE.MeshStandardMaterial({ color: '#0a1420', emissive: '#1d4a70' }) }); light(Object.values(mats)); } return mats; };
const light = list => { for (const m of list) if ('envMapIntensity' in m && sky[0]) { m.envMap = sky[0]; m.envMapIntensity = sky[1]; } };
export function bikeSky(...s) { sky = s; if (mats) light(Object.values(mats)); light(own); }
// A model in its parts, each made once for each degree of detail
function shape(kind, detail) {
  return shapes[kind + detail] ??= (() => { const M = all(); setDetail(detail); try { const { kits, ...more } = MODELS[kind](detail), g = Object.fromEntries(Object.entries(kits).map(([k, kit]) => [k, kit.build(M)])); return { ...more, g }; } finally { setDetail(1); } })();
}
function assemble({ g, steer, axles, sides }, copy = o => o) { const p = Object.fromEntries(Object.entries(g).map(([k, o]) => [k, copy(o)])), root = new THREE.Group(); p.bars.position.set(0, 0, steer); p.front.position.set(0, axles[0][1], axles[0][0] - steer); p.rear.position.set(0, axles[1][1], axles[1][0]); p.bars.add(p.front); root.add(p.body, p.bars, p.rear, p.stand); if (p.crank) cycle(p, sides, copy); return { ...p, root }; }
function cycle(p, [x, y, z], copy) { // a bicycle has pedals, a saddle that slides, and training wheels
  [p.pedalL, p.pedalR] = [p.pedal, copy(p.pedal)]; p.pedalL.rotation.y = Math.PI; p.little = [p.small, copy(p.small)]; p.little.forEach((w, i) => w.position.set((i ? 1 : -1) * x, y, z)); p.body.add(p.crank, p.pedalL, p.pedalR, p.saddle, p.post, ...p.little); setCycle(p, 1.1, PARKED);
}

// The parked ones: everything of one kind of bike in four pieces, so that many of them cost little
const GROUPS = { paint: ['paint'], rim: ['rim'], metal: ['steel', 'chrome', 'alloy', 'silver', 'mirror'], clear: ['lens', 'smoke'] };
function bake(kind, detail) {
  const S = shape(kind, detail), at = assemble(S, o => o.clone()), out = { paint: [], rim: [], metal: [], clear: [], rest: [] }; S.axis ? at.bars.quaternion.setFromAxisAngle(S.axis, TURN) : at.bars.rotation.y = TURN; at.root.rotation.z = S.lean ?? LEAN; at.root.updateMatrixWorld(true);
  at.root.traverse(o => { if (!o.isMesh) return; const k = Object.keys(GROUPS).find(n => GROUPS[n].includes(o.name)) ?? 'rest', g = o.geometry.clone().applyMatrix4(o.matrixWorld), c = k === 'paint' || k === 'rim' ? new THREE.Color('#fff') : all()[o.name].color, n = g.attributes.position.count; g.deleteAttribute('uv'); g.setAttribute('color', new THREE.BufferAttribute(Float32Array.from({ length: n * 3 }, (_, i) => c.toArray()[i % 3]), 3)); out[k].push(g); });
  return Object.fromEntries(Object.entries(out).filter(([, l]) => l.length).map(([k, l]) => [k, mergeGeometries(l)]));
}
export function makeBikePark(scene, bikes, yAt, { near, far }) {
  const std = (roughness, metalness, more) => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness, metalness, side: THREE.DoubleSide, ...more }); own.add(m); return m; };
  const look = { paint: std(0.3, 0.2), rim: std(0.4, 0.55), metal: std(0.3, 0.85), rest: std(0.55, 0.05), clear: std(0.05, 0, { transparent: true, opacity: 0.28, depthWrite: false }) }, sets = {}, o = new THREE.Object3D(), m = new THREE.Matrix4(); let last = null; light(own); o.rotation.order = 'YXZ';
  const set = kind => sets[kind] ??= (() => { const list = bikes.all.filter(b => b.kind === kind), mesh = (detail, cast) => Object.entries(bake(kind, detail)).map(([k, g]) => { const q = new THREE.InstancedMesh(g, look[k], list.length); q.count = 0; q.frustumCulled = false; q.castShadow = cast && k !== 'clear'; q.receiveShadow = true; q.name = 'bikes'; q.userData.part = k; scene.add(q); return q; }); return { list, near: mesh(bikes.all.some(b => b.kind === kind && b.cycle) ? 0.7 : 0.4, true), far: mesh(0.12, false) }; })();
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
  const root = new THREE.Group(), body = new THREE.Group(), person = new THREE.Group(), made = {}; root.add(body); body.add(person); let v = null, word = null, man = null, kid = null, child = false, who = null, beam, far = 1.1, go = 0, lit = false;
  if (!apart) { beam = new THREE.SpotLight('#fff1d6', 0, 70, 0.5, 0.65, 1.1); beam.position.set(0, 0.95, -1); beam.target.position.set(0, -0.2, -14); root.add(beam, beam.target); }
  const clothe = () => { if (!who) return; const [look, ...then] = who, small = !!look && isChild(look); child ? kid?.dress(small ? look : null, ...then) : man?.dress(small ? null : look, ...then); }; // a child's look never goes on a grown-up, nor the other way round
  const rider = () => { if (child && !kid) { kid = makeKid('ride', 0.35); person.add(kid.root); } else if (!child && !man) { man = makeMan(undefined, apart); person.add(man.root); } if (kid) kid.root.visible = child; if (man) man.root.visible = !child; clothe(); };
  const lamp = () => { if (beam) beam.intensity = !lit ? 0 : v?.cycle ? 14 : 70; };
  const model = kind => made[kind] ??= (() => { const S = shape(kind, kind in CYCLES ? 0.8 : 0.4), M = { paint: all().paint.clone(), rim: all().rim.clone(), tail: all().tail.clone() }; for (const q of Object.values(M)) own.add(q); light(Object.values(M)); const p = assemble(S, o => o.clone()); p.root.traverse(o => { if (M[o.name]) o.material = M[o.name]; if (o.name === 'chrome' || o.name === 'dark') o.castShadow = false; }); p.stand.visible = false; body.add(p.root); return { ...S, ...p, M }; })();
  // On a bicycle: the legs go round with the pedals while you pedal, and rest while it rolls
  const turned = new THREE.Vector3(), SOLE = 0.012; // from the middle of a pedal up to the sole
  function pedalling(s, dt) {
    const { axles: [[, r]], sides: [, , , tiny] } = v, roll = s.v * dt, turn = -s.steer * 0.42 / (1 + Math.abs(s.v) * 0.2), high = child ? LOW : HIGH; go += ((s.throttle > 0.08 && s.v > 0.05 || s.v < -0.05 ? 1 : 0) - go) * Math.min(1, dt * 7); far += roll / r / CRANK.gear * go;
    v.front.rotation.x -= roll / r; v.rear.rotation.x -= roll / r; for (const w of v.little) w.rotation.x -= roll / tiny; v.bars.quaternion.setFromAxisAngle(v.axis, turn); v.M.tail.emissiveIntensity = s.braking ? 1.6 : 0.5; const feet = setCycle(v, far, high);
    if (!person.visible) return; const [sy, sz] = saddleAt(high), mood = s.move?.face ?? (s.act?.smile ? 'joy' : s.face), fast = Math.min(1, Math.max(0, s.v) / 7), sway = Math.sin(far) * go, grip = k => turned.set(k * v.grip[0], v.grip[1], v.grip[2]).applyAxisAngle(v.axis, turn).add(v.bars.position).clone();
    if (!child) { const k = man.tall, flat = man.rig.ground * k; seatedKit.wear(man, mood); man.sit({ hips: new THREE.Vector3(sway * 0.012, sy + 0.085, sz + 0.02), lean: 0.3 + fast * 0.12, feet: feet.map(([y, z], i) => new THREE.Vector3((i ? 1 : -1) * (CRANK.out + 0.01), y + SOLE + flat, z + 0.09 * k)), turn, look: -s.steer * 0.25, hands: [-1, 1].map(grip), out: 0.55 }); return; }
    const hands = [-1, 1].map(k => { const g = grip(k); return [g.x - k * 0.006, g.y + 0.002, g.z + 0.036]; }), foot = i => [(i ? 1 : -1) * 0.1, feet[i][0] + SOLE + 0.044, feet[i][1] + 0.055, -0.12 + 0.1 * Math.sin(far + (i ? 0 : Math.PI)), 0];
    strike(kid, { hip: [sway * 0.008, sy + 0.026, sz + 0.03], turn: [-0.24 - fast * 0.1, turn * 0.5, -sway * 0.03], head: [0.2 + fast * 0.08, turn * 0.3 - s.steer * 0.15, 0], hl: hands[0], hr: hands[1], el: [-0.7, -0.6, 0.2], er: [0.7, -0.6, 0.2], fl: foot(0), fr: foot(1), kl: [-0.12, 0.3, -1], kr: [0.12, 0.3, -1], grip: [1, 1], open: [0, 0], bike: [0, 0, 0, 0, 0] }); kidKit.wear(kid, mood, dt);
  }
  return {
    root, person, kind: 'bike', kit: seatedKit, setPaint() {}, setSky() {}, park() {}, get type() { return word; }, get bones() { return null; },
    dress(...a) { who = a; clothe(); }, setLight(t) { lit = t === 'night'; lamp(); },
    set(w) { const b = readBike(w), q = b && bikes.all[b.i]; if (!q || w === word) return; word = w; child = b.child; rider(); v = model(q.kind); lamp(); if (v.cycle) setCycle(v, far, child ? LOW : HIGH); for (const k in made) made[k].root.visible = made[k] === v; const [paint, rim] = coatOf(q.kind, q.coat); v.M.paint.color.set(paint); v.M.rim.color.set(rim); },
    pose(s, dt) {
      root.position.set(s.x, s.y, s.z); root.rotation.set(s.climb, -s.h, s.tilt, 'YXZ'); body.rotation.z = -s.lean; body.rotation.x += ((s.braking ? 0.025 : -0.012 * s.throttle) - body.rotation.x) * Math.min(1, dt * 8); if (!v) return; if (v.cycle) return pedalling(s, dt);
      v.front.rotation.x -= s.v * dt / v.axles[0][1]; v.rear.rotation.x -= s.v * dt / v.axles[1][1]; const turn = v.bars.rotation.y = -s.steer * 0.5 / (1 + Math.abs(s.v) * 0.25), low = Math.min(0.25, Math.max(0, s.v) ** 2 * 0.0009), hand = (k, x) => new THREE.Vector3(k * x, v.grip[1], v.grip[2]).applyAxisAngle(UP, turn).add(v.bars.position); v.M.tail.emissiveIntensity = s.braking ? 2.4 : 0.7;
      const mood = s.move?.face ?? (s.act?.smile ? 'joy' : s.face);
      seatedKit.wear(man, mood); man.sit({ hips: new THREE.Vector3(...v.seat.hips), lean: v.seat.lean + low, feet: [-1, 1].map(k => new THREE.Vector3(k * v.seat.feet[0], v.seat.feet[1], v.seat.feet[2])), turn, look: -s.steer * 0.25, hands: [-1, 1].map(k => hand(k, v.grip[0])) });
    },
  };
}
