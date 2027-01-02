// The start screen in 3D: your own character, and the character maker, in the garden square. (Father and son are on the front picture, #front.) Drag to look round them, scroll or pinch to zoom, or pick a view.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { night } from './build.js';
import { kidScooter } from './kidscooter.js';
import { setDetail } from './kit.js';
import { makeMan, wear } from './man.js';
import { FIRST, isChild } from './look.js';
import { MOVES, manKit, poseMan } from './manmoves.js';
import { Blend } from './moves.js';
import { FLAT, makePlaza } from './plaza.js';
import { holdRifle, kneel, makeRifle } from './rifle.js';
import { rt5 } from './rt5.js';
import { tipped } from './scooter.js';
import { portrait, shade } from './sky.js';
import { poseOf } from './kidmoves.js';
import { kidKit, makeKid, strike, walk as stroll } from './youngrider.js';

const FOV = 31, V = (x, y, z) => new THREE.Vector3(x, y, z);
const DAD = { at: [-0.36, 0, -0.1], turn: 3.15 }, SON = { at: [0.335, 0, 0.3], turn: 2.25, size: 1.15 }, RT5 = { at: [-3.1, 0, 0.9], turn: 2.2 }; // where they are, and which way they face: 0 is away from you, a quarter turn is to the right
const ALL = { at: V(0.13, 0.675, 0), half: 1.2, tall: 0.845 }, ME = { at: [0.13, 0, 0.1], turn: 3.2 }, ALONE = { at: V(0.13, 0.9, 0.1), half: 0.72, tall: 0.97 };
const NEAR = { body: [0.9, 1], head: [1.56, 0.33], top: [1.16, 0.56], legs: [0.46, 0.6] }; // the character maker: how high the camera looks, and how far away it is, all of the figure being 1
export const VIEWS = { orbit: [0, 1.455], front: [0.5, 1.49], side: [-0.62, 1.5], top: [0, 0.5] }; // angle round them, angle down from straight above
const hidden = t => ({ ...poseOf('ride', 'peek', 0), hip: [0.105, 0.14 + 0.004 * Math.sin(t * 1.8), 0.135], turn: [-0.36, -0.12, 0.06], head: [0.3, -0.24 + 0.14 * Math.sin(t * 0.6), 0.04], hl: [-0.03, 0.425, -0.14], hr: [0.03, 0.41, -0.14], el: [-0.9, -0.6, 0.2], er: [0.9, -0.8, 0.1], fl: [-0.03, 0.1, 0.06, 0, 0.2], fr: [0.15, 0.044, 0.03, 0, -0.4], kl: [-0.4, 1.6, -0.8], kr: [0.4, 1.6, -0.9] }); // squatting behind the scooter, both hands round its pole
const AIMING = new Set(['wait', 'snipe', 'shoot']);

export function makeLobby(renderer, fx, canvas, stage, world, fog, few) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(FOV, 1, 0.05, 130), controls = new OrbitControls(camera, canvas), calm = matchMedia('(prefers-reduced-motion: reduce)').matches; camera.layers.enable(FLAT);
  const plaza = makePlaza(scene, few), mats = []; let kind, paint = 0, on = false, view = 'orbit', sway = !calm, move = null, clock = 0, sky = [], act = null, mood, dad, son, me, child, young = false, last, mine = false, part = null, afoot, bike, gun, glad = 0, again = false, frames = [];
  const lightUp = () => { // sky in the skin, hair and eyes, and a rim light from behind, while the picture is made
    const dark = night.value; shade.uRim.value.set('#dfe9ff').multiplyScalar(2.3 * (1 - dark) + 0.9 * dark); for (const q of [dad, son?.kid, afoot?.kid, me, child]) portrait(q?.root, sky[0], 0.7 * (sky[1] ?? 1)); };
  const place = (o, { at, turn, size = 1 }) => { o.scale.setScalar(size); o.position.set(...at); o.rotation.y = -turn; scene.add(o); return o; }, shine = v => { const l = Object.values(v.mats).filter(m => 'envMapIntensity' in m); mats.push(...l); for (const m of l) [m.envMap, m.envMapIntensity] = [sky[0] ?? null, sky[1] ?? 1]; v.root.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); return v; };
  Object.assign(controls, { enableDamping: true, dampingFactor: 0.08, rotateSpeed: 0.75, zoomSpeed: 0.8, maxPolarAngle: 1.53, minPolarAngle: 0.15, enablePan: false, enabled: false }); controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_ROTATE };
  const setView = v => { view = v; api.onView?.(v); }; controls.addEventListener('start', () => { sway = false; move = null; setView('orbit'); });

  function people() { // made once, when his shape has arrived
    dad = makeMan(); place(dad.root, DAD); dad.root.traverse(o => { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; }); dad.blend = new Blend(Object.values(dad.bones));
    const ride = son = shine(kidScooter()); place(ride.root, SON); son.kid = makeKid('ride', few ? 0.6 : 1); son.root.add(son.kid.root); son.blend = new Blend([...Object.values(son.kid.bones).slice(0, 14), son.tip]);
    gun = makeRifle(); dad.root.add(gun); const l = []; gun.traverse(o => o.material && l.push(o.material)); mats.push(...l); for (const m of l) [m.envMap, m.envMapIntensity] = [sky[0] ?? null, sky[1] ?? 1];
  }
  const own = () => { if (me) return me; me = makeMan(undefined, true, true); place(me.root, ME); me.root.traverse(o => { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; }); me.blend = new Blend(Object.values(me.bones)); me.dress(FIRST); return me; }; // the player's own character, when it is grown up
  const small = () => { if (child) return child; child = makeKid('stand', few ? 0.6 : 1); place(child.root, ME); child.root.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; o.frustumCulled = false; }); child.head.castShadow = false; child.tall = 0.56; child.blend = new Blend([...Object.values(child.bones).slice(0, 14), child.mesh]); return child; } // when it is a child
  const clothe = (look, then, failed) => { last = look; if (isChild(look) && !child && mine && !young && me) { setTimeout(() => { if (last === look) { small(); clothe(look, then, failed); } }, 60); return; } /* so that the choice shows before he is made */ (isChild(look) ? small() : own()).dress(look, () => { if (!young === isChild(look) && look === last) { young = isChild(look); cast(); limits(); if (part && !move) glide(api.look(view), view); } then?.(); }, failed); }, self = () => young ? child : me;
  let early = null; // the character maker was opened before the two had arrived: what it was to show
  const cast = () => { if (!dad) return; dad.root.visible = !mine; son.root.visible = !mine; if (afoot) afoot.kid.root.visible = !mine && kind === 'walk'; if (me) me.root.visible = mine && !young; if (child) child.root.visible = mine && young; };
  function standing() { if (afoot) return afoot; const kid = makeKid('stand', few ? 0.6 : 1); afoot = { kid, blend: new Blend([...Object.values(kid.bones).slice(0, 14), kid.mesh]) }; place(kid.root, { at: [SON.at[0] - 0.3, 0, SON.at[2] + 0.2], turn: SON.turn + 0.35, size: SON.size }); return afoot; }
  function scooter() { if (bike) return; setDetail(0.6); try { bike = shine(rt5()); } finally { setDetail(1); } bike.setPaint(paint); place(bike.root, RT5); }
  function animate(dt) {
    clock += dt; glad = Math.max(0, glad - dt); if (act) act.t = act.at ?? act.t + dt; const t = calm ? 0 : clock, his = kind === 'rt5', time = m => m.hold ? act.t : Math.min(m.len, act.t % (m.len + 0.7)); cast();
    if (mine && young) { const m = act && kidKit.MOVES.find(q => q.id === act.id && q.on === 'foot'); if (m) kidKit.pose(child, m.id, time(m)); else { stroll(child, 0, 0); child.bones.head.rotation.y += 0.1 * Math.sin(t * 0.5); } gun.visible = false; child.blend.step(m?.id, dt); return kidKit.wear(child, mood || m?.face || 'neutral', dt); }
    if (mine) { const m = act && MOVES.find(q => q.id === act.id), id = m?.id ?? 'idle', armed = !!m && AIMING.has(id); me.walk(0, 0); poseMan(me, id, m ? time(m) : t); if (!m) me.bones.head.rotation.y += 0.1 * Math.sin(t * 0.5); me.wear(mood || m?.face || 'neutral'); if (gun.visible = armed) holdRifle(me, gun, 1.1, 0.006 * Math.sin(t * 1.3), 0); else if (gun.parent !== dad.root) dad.root.add(gun); return me.blend.step(id, dt); }
    const m = his && act && MOVES.find(q => q.id === act.id), id = m?.id ?? 'wait'; if (m) poseMan(dad, id, time(m)); else { kneel(dad, t); dad.pack(true); } wear((his && mood) || m?.face || (his && glad ? 'smug' : 'neutral'));
    if (gun) gun.visible = AIMING.has(id); if (gun?.visible) holdRifle(dad, gun, m ? 1.1 : 1.14, 0.006 * Math.sin(t * 1.3), m ? 0 : 0.09); dad.blend.step(id, dt);
    const foot = kind === 'walk', k = !his && act && kidKit.MOVES.find(q => q.id === act.id && q.on === (foot ? 'foot' : 'ride')), face = (!his && mood) || k?.face || (!his && !glad ? 'neutral' : 'joy');
    son.kid.root.visible = !foot; if (afoot) afoot.kid.root.visible = foot; if (foot) { const a = standing(); kidKit.pose(a.kid, k ? k.id : 'crouch', k ? time(k) : t); a.blend.step(k?.id, dt); kidKit.wear(a.kid, face, dt); tipped(son.tip, [0, 0, 0, 0, 0]); }
    else { if (k) kidKit.pose(son.kid, k.id, time(k)); else strike(son.kid, hidden(t)); tipped(son.tip, son.kid.bike); son.blend.step(k?.id, dt); kidKit.wear(son.kid, face, dt); }
  }

  const frame = () => { const wide = extent(), d = Math.min(8, wide / need); camera.fov = 360 / Math.PI * Math.atan(wide / d); camera.updateProjectionMatrix(); return d; }, extent = () => { const w = innerWidth, h = innerHeight, r = stage(); camera.aspect = w / h; camera.setViewOffset(w, h, w / 2 - (r.x + r.w / 2), h / 2 - (r.y + r.h / 2), w, h); const all = mine ? ALONE : ALL; return Math.max((r.w < w || mine ? all.half : 1.22) * h / r.w, all.tall * h / r.h) * 1.1; }, need = Math.tan(FOV * Math.PI / 360);
  const spot = (a, b, d, at) => V(Math.sin(a) * Math.sin(b), Math.cos(b), Math.cos(a) * Math.sin(b)).multiplyScalar(d).add(at), look = v => { const d = frame(); if (v === 'bike') return [spot(-0.15, 1.36, d * 1.05, V(RT5.at[0], 0.68, RT5.at[2])), V(RT5.at[0], 0.68, RT5.at[2])]; if (mine) { const [up, far] = NEAR[part] ?? NEAR.body, little = young, k = up > 1.4 || little ? self().tall : 1, at = ALONE.at.clone().setY(up * k), [a, b] = v === 'top' ? [Math.PI + 0.35, 1.45] : [VIEWS[v][0], 1.5]; return [spot(a, b, d * far * (!little ? 1 : part && part !== 'body' ? 0.66 : 0.74), at), at]; } const [a, b] = VIEWS[v], son = kind !== 'rt5', at = ALL.at.clone().add(son ? V(0.12, -0.06, 0.08) : V(-0.04, 0.02, 0)); return [spot(a, b, d * (son ? 0.93 : 1), at), at]; };
  const glide = ([e, t], v) => { move = { e0: camera.position.clone().sub(controls.target), t0: controls.target.clone(), e1: e.sub(t), t1: t, k: calm ? 1 : 0 }; setView(v); }, limits = () => { const d = frame(); controls.minDistance = mine ? 0.55 : 0.9; controls.maxDistance = Math.min(9.4, d * 1.5); };
  let turned = 0, waiting = 0;
  const api = {
    scene, camera, controls, onView: null, plaza, get kit() { return mine && young ? kidKit : mine || kind === 'rt5' ? manKit : kidKit; }, get riding() { return kind === 'kid'; }, get act() { return act?.id; }, get mood() { return mood; }, get where() { return camera.quaternion; },
    freeze(t) { if (act) act.at = t ?? undefined; }, // for taking pictures
    play(id) { act = act?.id === id ? null : { id, t: 0 }; }, feel(id) { mood = mood === id ? undefined : id; },
    // The character maker: their own character by itself; then another look; and the part that is being changed, or null when it is finished
    meet(look) { if (!dad) early = look; act = null; mood = undefined; mine = true; sway = false; own(); clothe(look); cast(); limits(); }, look, dress(look, then, failed) { if (early) early = look; clothe(look, then, failed); }, near(p) { part = p; if (!p) { early = null; return; } sway = false; glide(look(view in VIEWS ? view : 'orbit'), view); },
    show(k, p = paint, my = false) { const first = !dad; if (k !== kind || my !== mine) { act = null; mood = undefined; if (!first) glad = 1.8; } kind = k; paint = p; if (first) people(); mine = my; if (mine) own(); cast(); if (k === 'walk') standing(); bike?.setPaint(p); limits(); if (first) { const [e, t] = look('orbit'); camera.position.copy(e); controls.target.copy(t); setView('orbit'); animate(0); controls.update(0); if (early) { const l = early; early = null; api.meet(l); api.near(part); } } else { sway = !calm; turned = 0; glide(look('orbit'), 'orbit'); } },
    paint(i) { paint = i; scooter(); bike.setPaint(i); sway = false; glide(look('bike'), 'bike'); },
    view(v) { sway = v === 'orbit' && !calm; turned = 0; glide(look(v), v); },
    turn(da, db) { sway = false; move = null; setView('orbit'); const o = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target)); o.theta += da; o.phi = Math.min(1.53, Math.max(0.15, o.phi + db)); camera.position.setFromSpherical(o).add(controls.target); },
    zoom(f) { const o = camera.position.clone().sub(controls.target); move = { e0: o.clone(), t0: controls.target.clone(), e1: o.clone().setLength(Math.min(controls.maxDistance, Math.max(controls.minDistance, o.length() * f))), t1: controls.target.clone(), k: 0 }; },
    setSky(...a) { sky = a; for (const m of mats) [m.envMap, m.envMapIntensity] = a; },
    active(v) { if (on === v) return; on = controls.enabled = v; if (!v && dad) { wear('smile'); act = null; } },
    resize() { if (!kind) return; limits(); if (part) { const [e, t] = look(view); camera.position.copy(e); controls.target.copy(t); move = null; return; } if (view in VIEWS && !controls.enabled || sway) { const [e, t] = look('orbit'); camera.position.copy(e); controls.target.copy(t); turned = 0; move = null; } },
    // Small pictures of the two for their buttons, taken from the scene itself
    portraits(list = frames) { frames = list; const dark = night.value, was = mine, eye = new THREE.PerspectiveCamera(24, innerWidth / innerHeight, 0.05, 130), w = canvas.width, h = canvas.height, q = Math.min(w, h); plaza.follow(world.air, fog, dark); eye.layers.enable(FLAT);
      for (const [who, c] of list) { mine = who === 'me'; if (mine && !self()) continue; animate(0); scene.updateMatrixWorld(true); const man = who !== 'son', head = (mine ? self() : man ? dad : son.kid).bones.head.getWorldPosition(V(0, 0, 0)), far = (man && !(mine && young) ? 1.95 : 1.25) * Math.max(1, innerHeight / innerWidth); eye.position.copy(head).add(mine ? V(0.3, 0.12, far * 0.92) : man ? V(0.35, 0.08, far) : V(0.3, 0.05, far)); if (mine) eye.lookAt(head.x, head.y + 0.05, head.z); else eye.lookAt(head.x + (man ? 0.13 : 0.03), head.y + (man ? -0.06 : -0.03), head.z); eye.updateProjectionMatrix(); lightUp(); fx.render(scene, eye, { reach: 0.18, air: plaza.air }); shade.uRim.value.set(0); const g = c.getContext('2d'); g.filter = dark > 0.8 ? 'brightness(1.5)' : 'none'; g.drawImage(canvas, (w - q) / 2, (h - q) / 2, q, q, 0, 0, c.width, c.height); }
      mine = was; cast(); },
    portrait(c, look) { clothe(look, () => { if (!frames.some(f => f[1] === c)) frames.push(['me', c]); again = true; }); }, // of the player's own character, once it is dressed
    still() { if (kind && again) { again = false; api.portraits(); } }, // behind the front picture nothing moves; only the small pictures are kept up to date
    render(dt) {
      if (!kind) return; api.still(); plaza.follow(world.air, fog, night.value); animate(dt);
      if (move) { // glide round them, not through them
        move.k = Math.min(1, move.k + dt / 0.8); const k = move.k * move.k * (3 - 2 * move.k), a = new THREE.Spherical().setFromVector3(move.e0), b = new THREE.Spherical().setFromVector3(move.e1); let dth = b.theta - a.theta; dth = Math.atan2(Math.sin(dth), Math.cos(dth));
        controls.target.lerpVectors(move.t0, move.t1, k); camera.position.setFromSpherical(new THREE.Spherical(a.radius + (b.radius - a.radius) * k, a.phi + (b.phi - a.phi) * k, a.theta + dth * k)).add(controls.target); if (move.k === 1) move = null; waiting = 0;
      } else if (sway) { waiting += dt; const to = 0.13 * Math.sin(waiting * 0.22), o = camera.position.clone().sub(controls.target).applyAxisAngle(V(0, 1, 0), to - turned); turned = to; camera.position.copy(o.add(controls.target)); }
      controls.update(dt); { const d = camera.position.distanceTo(controls.target); lightUp(); fx.render(scene, camera, { reach: Math.min(0.35, Math.max(0.09, d * 0.1)), power: 0.9, /* close up, the creases of a face; further off, where feet meet the ground */ air: plaza.air, back: [d + 2.5, d + 16, 0.0026, 0.1] }); shade.uRim.value.set(0); }
    },
  };
  return api;
}
