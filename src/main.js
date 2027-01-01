import * as THREE from 'three';
import W from '../data/world.json';
import { RoadIndex, angleDiff, blocks, forward, headingOf, inPolygon, right } from './geo.js';
import { ON_FOOT, SPECS, checkpoints, keepToRoads, newRide, step, townSolids, zonesOf } from './ride.js';
import { buildWorld } from './world.js';
import { makeScooter, makeWalker } from './scooter.js';
import { makeCar } from './car.js';
import { loadMan } from './man.js';
import { loadKid } from './youngrider.js';
import { loadNeighbour, makeNeighbour } from './neighbour.js';
import { PEOPLE, loadWalker, makeWalkerBody } from './walkers.js';
import { Streets, keepPost, onStreet, postNear } from './passersby.js';
import { RATES, clockText, hash, partOf, wrap } from './day.js';
import { NAMES, Neighbourhood, atHome, giveHomes, lightsOf, wants } from './residents.js';
import { appear, giveWay, newCompany, sidestep, stroll } from './company.js';
import { NEXT } from './gait.js';
import { FIT, HEAR, Social, attend, greeting, line, pitch, tick } from './greet.js';
import { makeBubbles } from './bubbles.js';
import { layDown, pickUp, posture, wakeUp } from './sleep.js';
import { followRate, lookBy, steering, stick, walkTowards } from './input.js';
import { Cars, keepClear, makeWay } from './drive.js';
import { KINDS } from './cars.js';
import { PERSON, canMount, keepOff, slowEnough, stepOff } from './parked.js';
import { VIEWS, makeLobby } from './lobby.js';
import { drawAxes } from './axes.js';
import { PAINTS } from './rt5.js';
import { FLAT, makeFx, softShadows } from './fx.js';
import { Sound } from './sound.js';
import { Flock, makeCrows } from './crows.js';
import { CATS, letOut, loadCat, wander } from './cats.js';
import { catNames, catsAt } from './catnames.js';
import { carry, cradle, inReach, makeNaming, putAt } from './catcare.js';
import { makeNameTags } from './nametags.js';
import { Extras } from './extras.js';
import { Blaster, ahead, farEnd, under } from './blaster.js';
import { makeLaser } from './laser.js';
import { Aim, UP } from './aim.js';
import { shuts, treesNear } from './overhead.js';
import { makeCrosshair } from './crosshair.js';
import { begin, end, onFoot, tickMove } from './moves.js';
import { encode } from './friends.js';
import { read, write } from './look.js';
import { makeMaker } from './maker.js';
import { makeOnline } from './online.js';
import { makeOthers } from './others.js';
import { makeTogether } from './together.js';
import { makeMates } from './mates.js';

const $ = s => document.querySelector(s), touch = matchMedia('(pointer: coarse)').matches;
const saved = (() => { try { return JSON.parse(localStorage.getItem('ride-gp')) ?? {}; } catch { return {}; } })();
const save = o => { Object.assign(saved, o); try { localStorage.setItem('ride-gp', JSON.stringify(saved)); } catch { /* private mode */ } };
document.body.classList.toggle('touch', touch);

let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas: $('#view'), antialias: false, stencil: false, depth: false, powerPreference: 'high-performance' }); } catch (e) { $('#fail').hidden = false; throw e; }
const opts = touch ? { far: 380, shadows: true, shadowMap: 2048, shade: 38, trees: 18, crowns: 36, scatter: 0.45 } : { far: 620, shadows: true, shadowMap: 3072, shade: 55, trees: 28 };
let ratio = Math.min(devicePixelRatio, touch ? 1.6 : 2);
renderer.shadowMap.enabled = opts.shadows; softShadows(renderer, touch); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.outputColorSpace = THREE.SRGBColorSpace; // both used once, by the last pass in fx.js
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(62, 1, 0.1, 1700), fx = makeFx(renderer, touch ? { samples: 2, taps: 8, mirrorScale: 0.35, airSteps: 8, airScale: 0.34, streak: 5 } : {}), roads = new RoadIndex(W.roads);
camera.layers.enable(FLAT); let shine = []; Object.assign(opts, { renderer, onSky: (...a) => { shine = a; for (const b of Object.values(bikes)) b.setSky(...a); for (const m of others?.all ?? []) m.setSky(...a); lobby?.setSky(...a); } });
let lobby, others; const bikes = {}, world = buildWorld(scene, W, roads, opts), sound = new Sound(saved.sound ?? true);

// ---- which scooter ----
let own = read(saved.look), mine = saved.who === 'me' && saved.kind === 'rt5' && !!own; // the player's own character, and whether they play as it: it rides the RT5 and walks like the father
let chosen = SPECS[saved.kind] ? saved.kind : 'rt5', kind = chosen, who = PERSON[kind] ?? 'kid', parked = null, // `chosen` in the menu; `kind` is what you are doing now
  paint = PAINTS[saved.paint] ? saved.paint : 0, bike; const best = { rt5: 'bestMercanto', kid: 'bestMercantoKid', walk: 'bestMercantoWalk' };
const build = k => bikes[k] ??= (m => { scene.add(m.root); m.root.visible = false; m.setSky(...shine); m.setLight(lamps); m.setPaint(paint); m.dress?.(mine ? own : null); return m; })(k === 'car' ? makeCar(world.carpark) : k === 'adult' || k === 'walk' ? makeWalker(k === 'walk' ? 'kid' : k) : makeScooter(k, paint, renderer));
const body = () => kind !== 'walk' ? kind : who === 'adult' ? 'adult' : 'walk', small = () => body() === 'walk' || kind === 'kid'; // which model is moving, and whether it is child-sized
const useBike = () => { bike = build(body()); for (const k in bikes) bikes[k].root.visible = bikes[k] === bike || k === parked?.kind; for (const k of ['rt5', 'kid']) bikes[k]?.park(k === parked?.kind); document.body.classList.toggle('afoot', kind === 'walk'); };
const settle = t => { for (let i = 0; i < 4; i++) { solids.resolve(t, SPECS.walk.radius, true); homes.resolve(t, SPECS.walk.radius, true); } };
function leave(k, p) { parked = { kind: k, x: p.x, z: p.z, y: p.y, h: p.h, climb: p.climb, tilt: p.tilt }; build(k).pose({ ...newRide(p.x, p.z, p.h), y: p.y, climb: p.climb, tilt: p.tilt }, 0.5); }
const carHere = () => { const c = homes.inside ? null : cars.near(s, (x, z) => homes.floor({ x, z, y: s.y }) ?? world.hill.at(x, z)); return c && world.carpark.body(c.kind) ? c : null; }; // not before its shape has arrived
function leaveCar() { const c = cars.leave(s); if (c) world.carpark.put(c.i, s); return c; }
function hop() { // off the scooter, or back on
  if (held) return toast('Put the cat down first', 1400);
  if (kind === 'car') { if (!slowEnough(s)) return toast('Stop first', 900); stand(); const c = leaveCar(), t = stepOff(s, 'car', settle); kind = 'walk'; s = t; stand(); if (!c) return; }
  else if (kind !== 'walk') { if (!slowEnough(s)) return toast('Stop first', 900); const k = kind, t = stepOff(s, k, settle); leave(k, s); kind = 'walk'; who = PERSON[k]; s = t; stand(); }
  else if (!homes.inside && !canMount(s, parked) && carHere()) { const c = cars.take(carHere()); world.carpark.take(c.i); kind = 'car'; build('car').set(c.kind); s = newRide(c.x, c.z, c.h); s.long = c.d; camH = c.h; view.yaw = view.pitch = 0; stand(); sound.start(); hint('car', touch ? 'Hold Go to drive, Brake to stop and reverse. Tap Get out when you have parked.' : 'W to drive, S to brake and reverse, A and D to steer. F to get out.'); }
  else { if (homes.inside || !canMount(s, parked)) return; const p = parked; kind = p.kind; parked = null; s = Object.assign(newRide(p.x, p.z, p.h), { y: p.y, climb: p.climb, tilt: p.tilt }); }
  useBike(); sound.thud(0.8); if (kind === 'walk') hintWalk();
}
const panel = $('#menu'); lobby = makeLobby(renderer, fx, $('#view'), () => { const r = (document.body.classList.contains('making') ? $('#maker') : panel).getBoundingClientRect(), bar = 72; return r.width < innerWidth * 0.9 ? { x: r.right, y: 0, w: innerWidth - r.right, h: innerHeight - bar } : (up => ({ x: 0, y: up, w: innerWidth, h: r.top - 92 - up }))(mine && !document.body.classList.contains('making') ? 46 : 0); }, world, scene.fog.color, touch);

const G = W.grove, solids = townSolids(W), openRoads = new RoadIndex(W.roads.filter(r => !r.s)), zones = zonesOf(W), homes = world.homes; for (const h of homes.all) h.box = solids.houses[h.n];
const cars = new Cars(W, solids, (x, z) => homes.all.reduce((m, h) => { const d = Math.hypot(h.x - x, h.z - z); return h.car && d < (m ? Math.hypot(m.x - x, m.z - z) : 7) ? h : m; }, null)), clearCar = s => keepClear(s, s.long, (p, r) => { solids.resolve(p, r); homes.resolve(p, r, false); keepOff(p, parked, r); });

// ---- timed loop ----
const { points: gates, total } = checkpoints(W.route), beam = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 4.5, 9, 28, 1, true), new THREE.MeshBasicMaterial({ color: '#ffd23f', transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false, fog: false }));
beam.position.y = 4.5; beam.visible = false; scene.add(beam);
const streets = new Streets(W.roads, (x, z) => inPolygon(x, z, W.outline)), passers = PEOPLE.map((w, at) => ({ ...w, at })).filter(w => !touch || !w.pace || w.at % 3 || w.at > 22).map(w => ({ ...w, n: null, body: null })); // the neighbours, fewer on a phone
const ground = { settle(n) { solids.resolve(n, 0.25, true, true); keepOff(n, parked, 0.25); keepToRoads(n, openRoads, zones); }, water: (x, z) => solids.inWater(x, z), road: (x, z) => (roads.nearest(x, z, 12)?.edge ?? 9) < 0.2, within: (x, z) => inPolygon(x, z, W.outline) };
const her = { name: 'neighbour', pace: 1.05, company: true, n: null, body: null }, everybody = [...passers, her], abodes = giveHomes(homes.all.filter(h => inPolygon(h.x, h.z, W.outline)), streets, W.start, ground); for (const p of everybody) p.home = abodes.get(p.name); // her: the neighbour who strolls near you
const town = new Neighbourhood(everybody, { streets, ground, homes, meet: () => appear(newCompany(), s, facing(), ground) });
// the crows of the main park and the cats of The Grove; their shapes are made after the start, one at a time
const flock = new Flock(world.perches, W.mound.p, (x, z) => world.hill.at(x, z)), cats = []; let crows = null;
const animals = [() => { crows = makeCrows(scene, flock); }, () => letOut(CATS.length, s, camH, ground).forEach((n, i) => cats.push({ n, body: null, pitch: [0.9, 1, 0.82, 1.18][i] })), ...CATS.map((o, i) => () => loadCat(o).then(body => { body.root.visible = false; scene.add(body.root); cats[i].body = body; body.collar.write(names.of(o.coat)); }).catch(() => console.warn(`The ${o.coat} cat could not come today.`)))];
const nextAnimal = () => { animals.shift()?.(); if (animals.length) setTimeout(nextAnimal, 350); };
// The address of the game server (see server/README.md) is given when the game is built; without one, everybody plays alone.
const SERVER = import.meta.env.VITE_GAME_SERVER || '';
// the names on their tags, the same for everybody who plays, and the one in your arms
const names = catNames({ at: catsAt(SERVER), claude: window.claude, box: { get: () => saved.cats, set: cats => save({ cats }) } }, () => cats.forEach((c, i) => c.body?.collar.write(names.of(CATS[i].coat)))), nameTags = makeNameTags($('#hud')); let held = null, close = null;
const coatOf = c => CATS[cats.indexOf(c)].coat, holder = () => small() ? 'kid' : 'adult', nameless = c => names.of(coatOf(c)) || 'the cat';
function putDown() { const { n } = held; Object.assign(n, putAt(s, ground), { h: s.h, act: 'stand', rest: 3, met: 0, v: 0 }); held = null; }
function creatures(dt) {
  if (held && kind !== 'walk') putDown(); close = kind === 'walk' && !held && !homes.inside ? inReach(cats.filter(c => awake(c.n)), s) : null;
  const far = Math.hypot(flock.cx - camera.position.x, flock.cz - camera.position.z), seen = far < 330 && !homes.inside;
  if (crows) { for (const k in crows.mesh) crows.mesh[k].visible = seen; if (seen) { for (const b of flock.step(dt, hour, s)) sound.caw(0.3 * Math.max(0, 1 - Math.hypot(b.x - s.x, b.z - s.z, b.y) / 95) ** 2, 0.94 + b.i * 0.013); crows.update(); } }
  for (const c of cats) { const { n, body, pitch } = c; if (!body) continue; if (c === held) { if (dt) carry(n, s, holder()); } else { if (dt && wander(n, s, facing(), ground, dt, homes.inside, kind === 'walk')) sound.meow(0.2, pitch); n.y = world.hill.at(n.x, n.z); } const d = Math.hypot(n.x - camera.position.x, n.z - camera.position.z); body.root.visible = d < Math.min(sight, 90); if (body.root.visible) { body.mesh.castShadow = d < 35; body.pose(n, dt); } }
}
const extras = new Extras({ scene, W, cars: cars.all, world, ground, sound, inRoad: (x, z) => (roads.nearest(x, z, 12)?.edge ?? 9) < -1.5, houses: homes.all.filter(h => inPolygon(h.x, h.z, W.outline)), blocked: (x, z) => solids.inWater(x, z) || solids.houses.some(h => Math.hypot(h.x - x, h.z - z) < 9) });
const social = new Social(), clear = n => !solids.houses.some(h => Math.hypot(h.x - s.x, h.z - s.z) < 45 && blocks(h, n, s)), talk = makeBubbles($('#hud')); // clear: no house between you
// ---- the stun blaster ----
const blaster = new Blaster(), laser = makeLaser(scene), awake = n => !(n?.stun > 0);
/* every living thing: neighbours, also in bed, players, the delivery rider, werewolves, cats, crows and the ghost */ const pets = () => homes.inside ? [] : [...cats.filter(c => c !== held && c.body?.root.visible).map(c => ({ n: c.n, tall: 0.34, pet: true, wild: true, label: names.of(coatOf(c)) || 'Cat', shown: () => c.body.root.visible })), ...(crows?.mesh.body.visible ? flock.birds.map(b => ({ n: b, tall: 0.22, bird: true, wild: true, label: 'Crow', shown: () => crows.mesh.body.visible })) : [])];
const targets = () => homes.inside ? everybody.filter(p => p.m && p.home.h === homes.here && Math.abs(p.m.y - s.y) < 1 && p.body?.root.visible).map(p => ({ n: p.m, tall: p.m.bed ? 0.35 : p.body.tall, name: p.name, wild: !!p.m.bed })) : [...everybody.filter(p => p.n && p.body?.root.visible).map(p => ({ n: p.n, tall: p.body.tall, name: p.name, shown: () => p.body.root.visible })), ...extras.targets(), ...(mates?.targets() ?? []), ...pets()];
const sights = new Aim(), cross = makeCrosshair($('#hud')), open = () => { if (homes.inside) return () => true; const near = solids.houses.filter(h => Math.hypot(h.x - s.x, h.z - s.z) < 55).map(h => [h, world.hill.at(h.x, h.z)]), you = { x: s.x, y: s.y + tall() * 0.9, z: s.z }; return n => !near.some(([h, base]) => shuts(h, you, n, base)); }, woods = { x: 1e9, z: 0, list: [] }, grown = () => { if (Math.hypot(s.x - woods.x, s.z - woods.z) > 5) Object.assign(woods, { x: s.x, z: s.z, list: treesNear(W.trees, s, (x, z) => world.hill.at(x, z)) }); return woods.list; }, range = () => homes.inside ? { reach: 3.4, floor: () => s.y, roof: s.y + 2.75 } : { floor: (x, z) => world.hill.at(x, z), trees: grown() }, tall = () => small() ? 1.02 : 1.72; let press = null; // press: what is held down to aim, and since when
function aimOn() { if (mates?.frozen || paused || mode === 'menu' || kind !== 'walk' || sights.on) return false; if (held) { toast('Put the cat down first', 1400); return false; } laser.load(); s.act = null; sights.start(s, facing(), targets(), open()); sound.tone([620, 930], 0.03, 'triangle', 0.05); hint('aim', touch ? 'Slide to aim. Let go to shoot.' : 'Move the mouse to aim, click or let go of X to shoot. The wheel zooms.'); return true; }
function aimOff() { if (!sights.on) return; sights.stop(); s.v = 0; view.pitch = 0; if (document.pointerLockElement) document.exitPointerLock(); }
// Hold to aim, let go to shoot; a quick press shoots at once at whoever you are facing
function pressAim(how) { if (press || paused || mode === 'menu') return; press = { how, t: 0 }; }
function letAim(how, fire = true) { if (press?.how !== how) return; const aimed = sights.on; press = null; if (fire) aimed ? aimedShot() : shoot(); aimOff(); }
function aimedShot() {
  if (paused || !sights.on || !sights.eye || !blaster.ready) return false; const { target, end } = sights.shot(s, targets(), open(), range()), m = laser.muzzle(s, s.h, small()); blaster.fire({ ...m }, end, target); mates?.shot(m, end, target); laser.flash(m, small() ? 0.16 : 0.24, 0.09); laser.kick(); sound.zap(); flock.scare(s.x, s.z, 30); sights.tilt = Math.min(UP, sights.tilt + 0.006); return true;
}
const fit = e => { homes.camera(head.set(s.x, s.y + tall() * 0.93, s.z), fitted.set(e.x, e.y, e.z)); return { x: fitted.x, y: fitted.y, z: fitted.z }; }, fitted = new THREE.Vector3();
function aiming(dt) {
  if (press && !sights.on && dt && (press.t += dt) > 0.17 && !aimOn()) press = null; if (sights.on && (kind !== 'walk' || held || mode === 'menu')) { press = null; aimOff(); }
  const now = sights.step(dt, s, { tall: tall(), thin: innerHeight > innerWidth, first: cam === 2, fit: homes.room >= 0 ? fit : undefined }, sights.on ? targets() : [], sights.on ? open() : null, range()); if (now && awake(now.n)) sound.tone([1250], 0.02, 'sine', 0.045); if (sights.on) { camH = s.h = sights.h; view.yaw = 0; blaster.out = Math.max(blaster.out, 0.6); const e = sights.end, y = s.y + tall() * 0.82; blaster.pitch = Math.atan2(e.y - y, Math.hypot(e.x - s.x, e.z - s.z) || 1); }
  s.stance = sights.on ? sights.zoom >= 3 ? 'snipe' : 'shoot' : undefined; // the grown-up stands braced, and kneels when zoomed in close
  if (document.body.classList.contains('aiming') !== sights.on) { document.body.classList.toggle('aiming', sights.on); $('#fire span').textContent = sights.on && touch ? 'Let go to shoot' : 'Laser'; }
}
function shoot(from = null, dir = null, only = false) { // from, dir: the line of sight through the place you clicked. only: not unless somebody stands there
  if (mates?.frozen) return false; if (sights.on) return aimedShot(); if (paused || kind !== 'walk' || !blaster.ready) return false; laser.load(); if (held) { if (!only) toast('Put the cat down first', 1400); return false; }
  const free = open(), t = dir ? under(from, dir, s, targets(), free) : ahead(s, facing(), targets(), free); if (only && !t) return false; const kid = small(), high = s.y + (kid ? 0.72 : 1.42); let end;
  if (t) end = { x: t.n.x, y: (t.n.y ?? 0) + t.tall * 0.66, z: t.n.z }; else { const h = dir ? headingOf(dir.x, dir.z) : facing(), slope = dir ? dir.y / Math.max(0.05, Math.hypot(dir.x, dir.z)) : 0; end = farEnd(dir ? from : { x: s.x, y: high, z: s.z }, h, free, { slope, ...range() }); }
  /* you turn, the view stays */ const look = facing(); s.h = headingOf(end.x - s.x, end.z - s.z); camH = s.h; view.yaw = angleDiff(look, s.h); s.act = null; const flat = Math.hypot(end.x - s.x, end.z - s.z) || 1, aim = () => laser.hold(true, bike, s, kid, Math.atan2(end.y - high, flat), 1, camera, cam === 2); aim(); const m = laser.muzzle(s, s.h, kid);
  blaster.fire({ ...m }, end, t); mates?.shot(m, end, t); laser.flash(m, kid ? 0.3 : 0.42, 0.11); laser.kick(); sound.zap(); flock.scare(s.x, s.z, 30); return true;
}
function shots(dt) {
  if (dt) { const { hits, awake: up } = blaster.step(dt); for (const h of hits) { laser.flash(h, h.target ? 0.65 : 0.35, h.target ? 0.22 : 0.12); if (h.target) cross.hit(); if (h.target) sound.crackle(Math.min(1, 9 / Math.max(3, Math.hypot(h.x - camera.position.x, h.z - camera.position.z)))); } for (const t of up) if (t.pet && t.shown()) sound.meow(0.2, 0.9); else if (!t.wild) t.n.act = { t: 0, len: 2.8, say: ['Huh? What happened?', 'Aduh, my head…', 'Eh? Where was I?', 'Alamak!'][Math.floor(Math.random() * 4)] }; }
  const posing = kind === 'walk' && !held && !(blaster.out > 0) && ['shoot', 'snipe'].includes(s.move?.id); if (posing) laser.load(); const on = posing || kind === 'walk' && !held && blaster.out > 0; if (on || laser.out > 0.005) laser.hold(on, bike.bones && kind === 'walk' ? bike : { bones: { armR: {}, foreR: {}, armL: {}, foreL: {} } }, s, small(), posing ? 0 : blaster.pitch, dt, camera, cam === 2 || kind !== 'walk'); laser.sight(sights.end, sights.on ? sights.near : 0, sights.eye); laser.draw(blaster, dt, camera, sight);
}
let pace = ON_FOOT[saved.pace] ? saved.pace : 'walk', running = false; // on foot: the pace you chose, and Shift held down
const spec = () => kind === 'walk' ? ON_FOOT[running ? 'run' : pace] : SPECS[kind], folk = () => (homes.inside ? hosts() : everybody).filter(p => awake(p.n)), hosts = () => everybody.filter(p => p.m && !p.m.bed && p.home.h === homes.here && Math.abs(p.m.y - s.y) < 1).map(p => ({ name: p.name, n: p.m }));
let mode = 'menu', paused = false, gateNo = 0, clock = 0, countdown = 0, cam = 0, hour = saved.hour ?? { dusk: 18.6, night: 20.5 }[saved.time] ?? 14.4, today = saved.today ?? 0, rate = RATES[saved.rate] === undefined ? 'normal' : saved.rate, lamps = 'day', s = newRide(0, 0, 0), lastRoad = null;
const fmt = t => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
let toastLeft = 0; const toast = (m, ms = 2200) => { const e = $('#toast'); e.textContent = m; e.classList.add('on'); toastLeft = ms / 1000; }; // counted in frames you saw, so a slow start cannot swallow it
const hint = (id, text) => { if (!saved.hints?.includes(id)) { save({ hints: [...(saved.hints ?? []), id] }); toast(text, 5200); return true; } }; // each one is shown once
const leftOf = (x, z, h, road) => { const [rx, rz] = right(h), o = road && !road.o ? road.w / 4 : 0; return [x - rx * o, z - rz * o]; };
const placeAt = (x, z, h) => { const n = roads.nearest(x, z, 30); s = newRide(...leftOf(x, z, h, n?.road), h); camH = h; view.yaw = view.pitch = 0; };
let camH = 0;
const atGrove = () => placeAt(W.start.x, W.start.z, W.start.h);
function toRoad() {
  const n = openRoads.nearest(s.x, s.z, 400) ?? lastRoad; if (!n) return atGrove();
  let h = n.h; if (!n.road.o && Math.cos(angleDiff(s.h, h)) < 0) h += Math.PI; placeAt(n.x, n.z, h);
}
const showTimer = on => { for (const q of ['#timer', '#arrow']) $(q).toggleAttribute('hidden', !on); };
function ride(what) {
  if (kind === 'car') { stand(); leaveCar(); }
  kind = chosen; who = PERSON[kind] ?? 'kid'; parked = null; if (kind !== 'walk') build(who === 'adult' ? who : 'walk'); mode = what; paused = false; world.guide.visible = beam.visible = what === 'loop'; showTimer(what === 'loop');
  if (what === 'loop') { const [a, b] = W.route; placeAt(a[0], a[1], headingOf(b[0] - a[0], b[1] - a[1])); gateNo = 0; clock = 0; countdown = 3; showGate(); toast('Follow the yellow arrows'); } else { atGrove(); if (!(chosen === 'walk' ? hintWalk() : hint('ride', touch ? 'Hold Go. Slide your left thumb to steer.' : 'W to go, A and D to steer. Drag to look around.'))) toast('Go through the gate for Mercanto, or stay in The Grove', 3000); if (chosen === 'walk') { stand(); const [rx, rz] = right(s.h), p = newRide(s.x - rx * 1.1, s.z - rz * 1.1, s.h), me = s; s = p; stand(); s = me; leave('kid', p); } }
  useBike(); if (what === 'free' && chosen === 'rt5' && saved.foot) hop(); settleIn();
  sound.start(); resume();
}
function settleIn() { // everybody takes their place: the guard at the gate, the sweeper along your way, the others about the streets
  for (const p of passers) { if (p.pace) continue;
    const [fx, fz] = forward(W.start.h), [rx, rz] = right(W.start.h), by = p.name === 'guard' ? postNear(G.x + rx * 3.5 - fx * 5, G.z + rz * 3.5 - fz * 5, W.start.h + Math.PI, ground) : postNear(W.start.x + fx * 17 + rx * 7, W.start.z + fz * 17 + rz * 7, W.start.h + Math.PI * 1.25, ground); p.post = by;
  }
  blaster.clear(); extras.jump(); town.jump(hour, today, s, s.h, true); if (wants(her.name, hour, today) === 'out') { her.n = appear(newCompany(), s, s.h, ground, true); her.phase = 'out'; }
}
const hintWalk = () => hint('walk', touch ? 'Slide your left thumb to walk. Tap Walk to jog or run.' : 'W to walk, A and D to turn. Q changes pace, hold Shift to run.');
function openLobby() { mode = 'menu'; world.guide.visible = beam.visible = false; showTimer(false); openMenu(); lobby.resize(); }
const resume = () => { paused = false; document.body.classList.remove('menu', 'lobby'); lobby.active(false); document.activeElement?.blur?.(); };
function openMenu(title = 'Paused', lead) {
  press = null; aimOff(); sights.near = 0; paused = true; openDial(false); moves.open(false); for (const k in keys) keys[k] = false; fingers.clear(); pressed(); letGo(); const inLobby = mode === 'menu', b = document.body.classList; b.add('menu'); b.toggle('lobby', inLobby); lobby.active(inLobby); $('#resume').hidden = $('#change').hidden = $('#road').hidden = inLobby; panel.scrollTop = 0;
  $('h1').textContent = inLobby ? 'The Grove -\nSetia Eco Garden' : title; $('#lead').textContent = inLobby ? 'Pick Father or Son, or create your own character.' : lead ?? (mode === 'loop' ? `Timed loop, checkpoint ${gateNo + 1} of ${gates.length}` : $('#street').textContent);
  $('#resume').textContent = kind === 'walk' ? 'Keep walking' : 'Keep riding'; $('#free span').textContent = inLobby ? 'Start from The Grove' : 'Start again from The Grove'; $('#loop').textContent = !inLobby && mode === 'loop' ? 'Restart the timed loop' : 'Timed loop to Mercanto'; showBest(); if (!inLobby) $('#resume').focus({ preventScroll: true });
}
function showBest() { $('#best').textContent = `${(total / 1000).toFixed(1)} km • Best time: ${saved[best[chosen]] ? fmt(saved[best[chosen]]) : '--:--'}`; }
let party = 0; // seconds left of the celebration, which goes on behind the menu
const showGate = () => { beam.position.x = gates[gateNo][0]; beam.position.z = gates[gateNo][1]; $('#timer span').textContent = `Checkpoint ${gateNo + 1} of ${gates.length}`; };
function finish() {
  const better = !saved[best[chosen]] || clock < saved[best[chosen]], t = clock; if (better) save({ [best[chosen]]: t }); sound.chime(true); if (begin(s, bike.kit, 'cheer')) party = 3.2;
  mode = 'free'; world.guide.visible = beam.visible = false; showTimer(false); openMenu(better ? 'New best time' : 'Finished', better ? `${fmt(t)} for the loop` : `${fmt(t)}. Your best is ${fmt(saved[best[chosen]])}.`);
}

// ---- moves and expressions ----
let mood; const feel = id => { mood = mood === id ? undefined : id; moves.show(); }; // the expression you chose; none: it follows what you do
const moves = (() => { // one list for whoever you are: in the lobby, and beside the game
  const box = $('#moves'), knob = $('#movesbtn'), stage = $('#stage'), name = q => q.label ?? q.name; let drawn = {}, on = false;
  const group = (title, list, attr, click) => { const f = document.createElement('fieldset'), l = document.createElement('legend'), d = document.createElement('div'); l.textContent = title; f.append(l, d); for (const q of list) { const b = document.createElement('button'); b.type = 'button'; b.dataset[attr] = q.id; b.textContent = name(q); b.addEventListener('click', () => { click(q.id); b.blur(); }); d.append(b); } return f; };
  const fill = (where, kit, ride, key, play, face) => { if (drawn[key] === (kit && kit.MOVES) && drawn[key + 'r'] === ride) return; drawn[key] = kit && kit.MOVES; drawn[key + 'r'] = ride; where.replaceChildren(); if (!kit) return; const list = kit.MOVES.filter(m => onFoot(m) !== ride); if (list.length) where.append(group('Moves', list, 'move', play)); if (kit.FACES?.length) where.append(group('Expressions', kit.FACES, 'face', face)); };
  const mark = (where, m, f) => { for (const b of where.querySelectorAll('button')) { const v = String(b.dataset.move ? b.dataset.move === m : b.dataset.face === f); if (b.getAttribute('aria-pressed') !== v) b.setAttribute('aria-pressed', v); } };
  const turn = v => { if (kind !== 'car' && cam !== 2 && Math.abs(s.v) < 0.3) { view.yaw = v; view.pitch = 0; view.rest = 0; } }; // to see your own face
  return { get on() { return on; },
    open(v = !on) { if (v && !bike.kit) return; if (v === on) return; on = v; box.hidden = !on; document.body.classList.toggle('choosing', on); if (!on) camera.clearViewOffset(); knob.setAttribute('aria-expanded', on); turn(on ? 2.65 : 0); this.show(); },
    show() { if (mode === 'menu') { fill(stage, lobby.kit, lobby.riding, 'lobby', id => { lobby.play(id); this.show(); }, id => { lobby.feel(id); this.show(); }); stage.hidden = !lobby.kit; return mark(stage, lobby.act, lobby.mood); }
      stage.hidden = true; if (knob.hidden !== !bike.kit) knob.hidden = !bike.kit; if (on && !bike.kit) this.open(false); if (!on) return; view.rest = Math.min(view.rest, 0); fill(box, bike.kit, kind !== 'walk', 'game', id => { if (s.move?.still || held || sights.on) return; if (s.move?.id === id && !s.move.auto) end(s); else begin(s, bike.kit, id); }, feel); mark(box, s.move?.id, mood); } };
})();

// ---- playing together ----
const online = SERVER && makeOnline(SERVER, {
  state(v) { if (v === 'on' && !online.people.size) shareTime(); together?.show(); }, come(name) { toast(`${name} is here`); together?.show(); }, go(name) { toast(`${name} has left`); together?.show(); },
  time(m) { told = true; today = m.day; setRate(m.rate); setTime(wrap(m.hour + (m.ago ?? 0) * (RATES[m.rate] ?? 0))); told = false; }, // the clock is the same for everybody in the room
  ...Object.fromEntries(['say', 'said', 'shot', 'hit', 'five', 'tag', 'tagend'].map(k => [k, (...a) => mates?.on[k](...a)])),
}); let together = null, mates = null, told = false; const shareTime = () => { if (online && !told) online.time({ hour, day: today, rate }); };
others = online && makeOthers(scene, { make: k => k === 'car' ? makeCar(world.carpark) : k === 'adult' || k === 'walk' ? makeWalker(k === 'walk' ? 'kid' : k, true) : makeScooter(k, 0, renderer, true), onNew(m) { m.setSky(...shine); m.setLight(lamps); }, label: p => mates.label(p) });
if (online) mates = makeMates($, online, others, { get you() { return s; }, get tall() { return kind === 'walk' ? tall() : 1.6; }, toast, sound, blaster, laser, stop() { press = null; aimOff(); end(s); s.act = null; blaster.out = 0; }, changed: () => together?.show(), letGo: () => quiet(),
  place({ x, z, h }) { const { long } = s; if (kind === 'walk') { s = newRide(x, z, h); camH = h; view.yaw = view.pitch = 0; } else placeAt(x, z, h); if (long) s.long = long; stand(); } });
const quiet = () => { for (const k in keys) keys[k] = false; fingers.clear(); pressed(); letGo(); };
const meet = dt => { mates.step(mode !== 'menu'); online.tell(mode === 'menu' ? null : encode(s, { now: performance.now(), kind: body(), paint, car: kind === 'car' ? cars.driven?.kind : 0, stance: s.stance ?? (kind === 'walk' && blaster.out > 0 ? 'shoot' : undefined) })); if (mode !== 'menu') others.update(online.people, performance.now(), dt, camera, sight); };

// ---- controls ----
const keys = { left: false, right: false, gas: false, brake: false }, MAP = { KeyW: 'gas', ArrowUp: 'gas', KeyS: 'brake', ArrowDown: 'brake', Space: 'brake', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right' };
// The clock. Moving it by hand sends everybody to where they would be at that hour.
const dials = [...document.querySelectorAll('.dial')], isIn = name => { const p = everybody.find(p => p.name === name); return p ? p.phase === 'home' : wants(name, hour, today) === 'home'; };
function light() { const l = world.setTime(hour, today).night > 0.6 ? 'night' : 'day'; if (l !== lamps) { lamps = l; for (const b of [...Object.values(bikes), ...others?.all ?? []]) b.setLight(l); } }
let shownTime = ''; function showTime() { const t = clockText(hour); if (t === shownTime) return; shownTime = t; $('#clock span').textContent = t; for (const d of dials) { const o = d.querySelector('output'); if (o) o.textContent = t; const r = d.querySelector('input'); if (document.activeElement !== r || !r.matches(':active')) r.value = Math.round(hour * 60); r.setAttribute('aria-valuetext', t); } if (Math.floor(hour * 60) % 5 === 0) homes.lighting(h => lightsOf(h, hour, isIn)); }
function setTime(t, done = true) { hour = wrap({ day: 10, dusk: 18.9, night: 21 }[t] ?? t); light(); showTime(); if (!done) return; save({ hour, today }); shareTime(); if (mode !== 'menu') { blaster.clear(); town.jump(hour, today, s, facing()); extras.jump(); } homes.lighting(h => lightsOf(h, hour, isIn)); }
const setRate = r => { rate = r; save({ rate }); shareTime(); for (const b of document.querySelectorAll('[data-rate]')) b.setAttribute('aria-pressed', b.dataset.rate === r); $('#clock').classList.toggle('stopped', r === 'stop'); };
let ticks = 0; function passTime(dt) { if (!RATES[rate]) return; hour += dt * RATES[rate]; if (hour >= 24) { hour -= 24; today++; } if (++ticks % 6 === 0) light(); showTime(); if (ticks % 1200 === 0) save({ hour, today }); }
const openDial = on => { $('#dial').hidden = !on; $('#clock').setAttribute('aria-expanded', on); };
const DO = { pause: () => openMenu(), time: () => { if (hour >= 23) today++; setTime(Math.floor(hour) + 1); toast(clockText(hour), 1100); }, clock: () => openDial($('#dial').hidden), act: () => { const o = homes.offer(s, kind === 'walk'); if (!o) return; o.use(); o.kind === 'switch' ? sound.tone([o.on ? 1500 : 1100], 0.012, 'square', 0.05) : sound.thud(o.kind === 'gate' ? 1.6 : 1); if (o.kind === 'gate' && o.on && kind !== 'walk') toast(touch ? 'Get off to go inside' : 'Press F to get off and go inside'); }, cam: () => { cam = (cam + 1) % 3; }, hop, reset: () => { toRoad(); if (kind === 'walk' && parked) { stand(); const [rx, rz] = right(s.h), p = newRide(s.x - rx * 1.2, s.z - rz * 1.2, s.h), me = s; s = p; stand(); s = me; leave(parked.kind, p); } }, horn: () => { if (paused) return; if (kind === 'walk') return DO.hi(); flock.scare(s.x, s.z, 38); sound.horn(kind !== 'kid'); social.answer(folk(), s, 14, { time: partOf(hour), clear }); },
  jump: () => { if (!paused && !held && !sights.on && !s.move?.still && s.move?.id !== 'jump' && begin(s, bike.kit, 'jump')) sound.thud(0.25); }, crouch: () => { if (paused || held || sights.on) return; const id = kind === 'walk' ? 'crouch' : 'peek'; if (s.move?.id === id) end(s); else begin(s, bike.kit, id); }, moves: () => { if (!paused) moves.open(); },
  cat: () => { if (paused || kind !== 'walk' || grab) return; if (held) { if (homes.inside) return toast('Put the cat down outside', 1600); putDown(); return sound.thud(0.3); } if (!close) return; grab = { c: close, left: begin(s, bike.kit, 'pick') ? 0.55 : 0 }; if (!grab.left) take(); },
  fire: () => shoot(),
  tag: () => { if (!paused && held && names.may) naming.ask(coatOf(held)); },
  hi: () => { if (paused || kind !== 'walk' || s.act) return; const a = greeting(folk(), s, Math.random, { time: partOf(hour) }); social.answer(folk(), s, a.high ? HEAR : 12, { time: partOf(hour), clear: homes.inside ? null : clear }); mates?.wave(); }, pace: () => { if (kind !== 'walk') return; pace = NEXT[pace]; save({ pace }); showPace(); } };
let grab = null; function take() { const { c } = grab; grab = null; if (kind !== 'walk' || held || homes.inside || !awake(c.n) || Math.hypot(c.n.x - s.x, c.n.z - s.z) > 2) return; if (s.move?.id === 'pick') end(s); held = c; carry(held.n, s, holder()); sound.meow(0.22, held.pitch); if (!names.of(coatOf(held)) && names.may) hint('cat', touch ? 'Tap Name it to give this cat a name.' : 'Press T to give this cat a name.'); } // you bend down first
const showPace = () => { const p = running ? 'run' : pace; if ($('#pace').dataset.pace === p) return; $('#pace').dataset.pace = p; $('#pace span').textContent = { walk: 'Walk', jog: 'Jog', run: 'Run' }[p]; }; showPace();
const naming = makeNaming($, names, { say: t => toast(t, 1800), letGo() { for (const k in keys) keys[k] = false; fingers.clear(); pressed(); letGo(); } });
if (online) { together = makeTogether($, online, { saved, save, play: () => ride('free'), letGo: quiet, mates }); together.playing = () => mode !== 'menu'; for (const k of ['act', 'hop', 'jump', 'crouch', 'cat', 'fire', 'hi', 'horn', 'reset']) { const f = DO[k]; DO[k] = () => { if (!mates.frozen) f(); }; } DO.talk = () => mates.open(); }
addEventListener('keydown', e => {
  if (mates?.typing) return;
  if (together?.isOpen) { if (e.code === 'Escape') together.close(); return; }
  if (naming.open) { if (e.code === 'Escape') naming.close(); return; } // typing a name
  if (e.key === 'Shift') { running = true; showPace(); }
  if (maker.isOpen && e.code === 'Escape') return maker.close();
  if (mode === 'menu') { if (e.target.closest?.('button,a,input')) return; const t = { ArrowLeft: [0.15, 0], ArrowRight: [-0.15, 0], ArrowUp: [0, -0.1], ArrowDown: [0, 0.1] }[e.code]; if (t) { lobby.turn(...t); e.preventDefault(); } else if (e.key === '+' || e.key === '=') lobby.zoom(0.8); else if (e.key === '-') lobby.zoom(1.25); return; }
  if (e.code === 'Escape' && !$('#dial').hidden) return openDial(false);
  if (e.code === 'Escape' && moves.on) return moves.open(false);
  if (document.body.classList.contains('menu')) { if (e.code === 'Escape' && mode !== 'menu') resume(); return; }
  if (e.code === 'KeyX') { if (!e.repeat) pressAim('key'); return; }
  if (/^Digit\d$/.test(e.code) && !e.repeat) { const f = bike.kit?.FACES?.[(+e.code[5] + 9) % 10]; if (f) feel(f.id); return; }
  if (MAP[e.code]) { keys[MAP[e.code]] = true; e.preventDefault(); } else if (!e.repeat) { if (e.code === 'KeyT') e.preventDefault(); DO[{ KeyE: 'act', KeyF: 'hop', KeyC: 'cam', KeyN: 'time', KeyR: 'reset', KeyH: 'horn', KeyQ: 'pace', KeyG: 'cat', KeyT: 'tag', KeyJ: 'jump', KeyZ: 'crouch', KeyM: 'moves', Enter: 'talk', Escape: 'pause', KeyP: 'pause' }[e.code]]?.(); }
});
// The left thumb: a stick that starts where you touch. The view: drag it to look around. A gamepad does the same.
const pad = $('#pad'), base = $('#stick'), knob = $('#knob'), REACH = 52, thumb = { id: null, x: 0, y: 0, s: stick(0, 0) }, view = { yaw: 0, pitch: 0, id: null, x: 0, y: 0, rest: 0 }, joy = { s: stick(0, 0), gas: 0, brake: 0, was: [] };
const push = () => thumb.s.much ? thumb.s : joy.s, facing = () => camH + view.yaw;
function letGo() { thumb.id = view.id = null; thumb.s = stick(0, 0); base.style.transform = knob.style.transform = ''; base.classList.remove('on'); }
pad.addEventListener('pointerdown', e => { e.preventDefault(); if (thumb.id !== null) return; thumb.id = e.pointerId; try { pad.setPointerCapture(e.pointerId); } catch {} const q = base.getBoundingClientRect(), R = q.width / 2, box = pad.getBoundingClientRect(), x = Math.max(box.left + R, Math.min(box.right - R, e.clientX)), y = Math.max(box.top, Math.min(box.bottom - R, e.clientY)); thumb.x = e.clientX; thumb.y = e.clientY; base.style.transform = `translate(${x - q.left - R}px,${y - q.top - R}px)`; base.classList.add('on'); });
pad.addEventListener('pointermove', e => { if (e.pointerId !== thumb.id) return; const dx = e.clientX - thumb.x, dy = kind === 'walk' ? e.clientY - thumb.y : 0, d = Math.hypot(dx, dy), k = Math.min(1, REACH / (d || 1)); thumb.s = stick(dx, dy, REACH); knob.style.transform = `translate(${dx * k}px,${dy * k}px)`; });
for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(n, e => { if (e.pointerId === thumb.id) { const id = view.id; letGo(); view.id = id; } });
const mouse = { x: null, y: null };
{ const c = $('#view'), b = $('#fire'); // right mouse button: aim while it is held, click to shoot
  c.addEventListener('mousedown', e => { if (e.button === 2) { press ??= { how: 'mouse', t: 1 }; if (press.how === 'mouse' && !aimOn()) press = null; } else if (e.button === 0 && sights.on) aimedShot(); if (sights.on && !document.pointerLockElement) try { c.requestPointerLock?.()?.catch?.(() => {}); } catch {} });
  addEventListener('mouseup', e => { if (e.button === 2) letAim('mouse', false); });
  c.addEventListener('wheel', e => { if (sights.on) { e.preventDefault(); sights.scale(Math.exp(-Math.sign(e.deltaY) * 0.14)); } }, { passive: false });
  let id = null, x = 0, y = 0; b.addEventListener('pointerdown', e => { if (id !== null || e.button) return; e.preventDefault(); id = e.pointerId; x = e.clientX; y = e.clientY; try { b.setPointerCapture(id); } catch {} pressAim('button'); }); // the Laser button is a little stick of its own: slide while you hold it
  b.addEventListener('pointermove', e => { if (e.pointerId !== id) return; if (sights.on) sights.turn((e.clientX - x) * 0.0085, (e.clientY - y) * 0.0085); x = e.clientX; y = e.clientY; }); b.addEventListener('pointerup', e => { if (e.pointerId !== id) return; id = null; letAim('button'); }); for (const n of ['pointercancel', 'lostpointercapture']) b.addEventListener(n, e => { if (e.pointerId !== id) return; id = null; letAim('button', false); }); b.addEventListener('click', e => { if (!e.detail) shoot(); b.blur(); }); }
{ const c = $('#view'); c.addEventListener('pointerdown', e => { if (paused || mode === 'menu' || view.id !== null || e.pointerType === 'mouse' && (e.button === 2 || sights.on)) return; Object.assign(view, { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, at: e.button ? -1e9 : e.timeStamp }); try { c.setPointerCapture(e.pointerId); } catch {} });
  c.addEventListener('pointermove', e => { if (sights.on && e.pointerType === 'mouse') { const locked = document.pointerLockElement === c, dx = locked ? e.movementX : mouse.x === null ? 0 : e.clientX - mouse.x, dy = locked ? e.movementY : mouse.y === null ? 0 : e.clientY - mouse.y; mouse.x = e.clientX; mouse.y = e.clientY; return sights.turn(dx * 0.0042, dy * 0.0042); } mouse.x = e.clientX; mouse.y = e.clientY; if (e.pointerId !== view.id) return; if (sights.on) { sights.turn((e.clientX - view.x) * 0.006, (e.clientY - view.y) * 0.006); view.x = e.clientX; view.y = e.clientY; return; } lookBy(view, e.clientX - view.x, e.clientY - view.y, e.pointerType === 'touch' ? 0.0075 : 0.005); view.x = e.clientX; view.y = e.clientY; view.rest = 0; }); for (const n of ['pointerup', 'pointercancel']) c.addEventListener(n, e => { if (e.pointerId !== view.id) return; view.id = null; if (n === 'pointerup' && e.timeStamp - view.at < 280 && Math.hypot(e.clientX - view.x0, e.clientY - view.y0) < 7) { const d = new THREE.Vector3(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2, 0.5).unproject(camera).sub(camera.position).normalize(); shoot(camera.position, d, e.pointerType === 'touch'); } }); } // a short click shoots there
function gamepad(dt) {
  const g = [...(navigator.getGamepads?.() ?? [])].find(g => g?.connected && g.mapping === 'standard'); if (!g) { joy.s = stick(0, 0); joy.gas = joy.brake = 0; return; }
  joy.s = stick(g.axes[0], kind === 'walk' ? g.axes[1] : 0); joy.gas = g.buttons[7].value; joy.brake = g.buttons[6].value; const look = stick(g.axes[2], g.axes[3]); if (look.much) { if (sights.on) sights.turn(look.x * 2.4 * dt, look.y * 1.8 * dt); else lookBy(view, look.x, look.y, 2.6 * dt); view.rest = 0; }
  const pull = kind === 'walk' && mode !== 'menu' && !paused && g.buttons[6].value > 0.35; if (pull && !press) { press = { how: 'pad', t: 1 }; if (!aimOn()) press = null; } else if (!pull) letAim('pad', false); if (kind === 'walk' && (sights.on || pull)) joy.gas = joy.brake = 0; if (sights.on && g.buttons[7].value > 0.5 && !joy.pull) aimedShot(); joy.pull = g.buttons[7].value > 0.5; if (sights.on) sights.scale(1 + (g.buttons[12].value - g.buttons[13].value) * 1.5 * dt); // left trigger aims, right trigger shoots
  [[0, 'act'], [3, 'hop'], [2, 'cam'], [1, 'pace'], [4, 'cat'], [5, 'fire'], [11, 'tag'], [10, 'horn'], [8, 'reset'], [9, 'pause']].forEach(([i, what]) => { const on = g.buttons[i].pressed; if (on && !joy.was[i] && mode !== 'menu') { if (!paused) DO[what](); else if (what === 'pause' || what === 'act') resume(); } joy.was[i] = on; });
}
addEventListener('keyup', e => { if (e.code === 'KeyX') letAim('key'); if (e.key === 'Shift') { running = false; showPace(); } if (MAP[e.code]) keys[MAP[e.code]] = false; });
addEventListener('blur', () => { press = null; aimOff(); running = false; showPace(); for (const k in keys) keys[k] = [...fingers.values()].some(b => b.dataset.key === k); });
document.addEventListener('visibilitychange', () => { if (document.hidden && mode !== 'menu' && !paused) openMenu(); });
addEventListener('contextmenu', e => e.preventDefault());
const fingers = new Map(); // which fingers hold which button: it stays down until the last one lifts
const pressed = () => { for (const b of document.querySelectorAll('[data-key]')) { const on = [...fingers.values()].includes(b); if (b.classList.contains('on') !== on) { b.classList.toggle('on', on); keys[b.dataset.key] = on; } } };
for (const b of document.querySelectorAll('[data-key]')) { b.addEventListener('pointerdown', e => { e.preventDefault(); fingers.set(e.pointerId, b); pressed(); try { b.setPointerCapture(e.pointerId); } catch {} }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, e => { fingers.delete(e.pointerId); pressed(); }); }
document.addEventListener('contextmenu', e => { if (touch) e.preventDefault(); }); // a long press must not let go of a button
for (const b of document.querySelectorAll('[data-do]')) { let done = 0; b.addEventListener('click', () => { if (performance.now() - done > 500) DO[b.dataset.do](); b.blur(); }); b.addEventListener('pointerup', e => { if (e.pointerType === 'touch' && !e.isPrimary) { done = performance.now(); DO[b.dataset.do](); } }); } // a second finger, while another holds Go, makes no click
for (const b of document.querySelectorAll('[data-ride]')) b.addEventListener('click', () => ride(b.dataset.ride));
for (const d of dials) { const r = d.querySelector('input'); let due = false; r.addEventListener('input', () => { if (!due) { due = true; requestAnimationFrame(() => { due = false; setTime(r.value / 60, false); }); } }); r.addEventListener('change', () => { setTime(r.value / 60); if (d.id === 'dial') r.blur(); }); }
for (const b of document.querySelectorAll('[data-rate]')) b.addEventListener('click', () => { setRate(b.dataset.rate); if (b.closest('#hud')) b.blur(); }); setRate(rate);
$('#road').addEventListener('click', () => { sound.start(); resume(); DO.reset(); }); $('#resume').addEventListener('click', () => { sound.start(); resume(); }); $('#change').addEventListener('click', openLobby);
const pick = (k, my = false) => { // `kid` and `walk` are both the son: on the scooter, or on foot beside it. my: the player's own character
  mine = my && !!own; chosen = kind = k; save({ kind: k, who: mine ? 'me' : undefined }); const son = k !== 'rt5', now = mine ? 'me' : son ? 'son' : 'dad', foot = k === 'walk' || !son && !!saved.foot; for (const b of document.querySelectorAll('[data-who]')) b.setAttribute('aria-pressed', b.dataset.who === now); for (const b of document.querySelectorAll('[data-foot]')) b.setAttribute('aria-pressed', (b.dataset.foot === '1') === foot);
  for (const m of [bikes.rt5, bikes.adult]) m?.dress(mine ? own : null); if (online) online.dress(mine ? write(own) : '', saved.name); $('#angles [data-view=top]').textContent = mine ? 'Back' : 'Top';
  document.body.classList.toggle('kid', son); showBest(); lobby.show(k, paint, mine); moves.show();
}, pickWho = (now, foot) => { save({ foot }); pick(now !== 'son' ? 'rt5' : foot ? 'walk' : 'kid', now === 'me'); };
const mineButton = $('[data-who=me]'), showMine = () => { // the third card: an invitation, or the character with its name
  mineButton.querySelector('b').textContent = own ? saved.name || 'Your character' : 'Create your own'; mineButton.querySelector('small').textContent = own ? 'Your character' : 'Male or female, hair, clothes, name'; mineButton.querySelector('svg').toggleAttribute('hidden', !!own); mineButton.querySelector('canvas').hidden = $('#edit').hidden = !own; $('#edit').setAttribute('aria-label', `Edit ${saved.name || 'your character'}`); if (own) lobby.portrait(mineButton.querySelector('canvas'), own);
}, maker = makeMaker($, lobby, { saved: () => ({ name: saved.name, look: own }), done(made) {
  if (made) { own = made.look; save({ name: made.name, look: write(own) }); $('#myname').value = made.name; showMine(); pick('rt5', true); mineButton.focus({ preventScroll: true }); }
  else { if (own) lobby.dress(own); pick(kind, mine); (own ? $('#edit') : mineButton).focus({ preventScroll: true }); }
} });
$('#edit').addEventListener('click', () => maker.open());
for (const b of document.querySelectorAll('[data-who]')) b.addEventListener('click', () => { const now = b.dataset.who; now === 'me' && !own ? maker.open() : pickWho(now, chosen === 'walk' || chosen === 'rt5' && !!saved.foot); });
for (const b of document.querySelectorAll('[data-foot]')) b.addEventListener('click', () => pickWho(mine ? 'me' : chosen !== 'rt5' ? 'son' : 'dad', b.dataset.foot === '1'));
for (const v in VIEWS) { const b = document.createElement('button'); b.dataset.view = v; b.textContent = { orbit: 'Orbit', front: 'Front', side: 'Side', top: 'Top' }[v]; b.addEventListener('click', () => lobby.view(v)); $('#angles').append(b); }
lobby.onView = v => { for (const b of $('#angles').querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.view === v); }; $('#closer').addEventListener('click', () => lobby.zoom(0.76)); $('#further').addEventListener('click', () => lobby.zoom(1.3));
const mute = $('#mute'), showMute = () => { mute.querySelector('span').textContent = `Sound: ${sound.on ? 'ON' : 'OFF'}`; mute.setAttribute('aria-checked', sound.on); }; mute.addEventListener('click', () => { sound.set(!sound.on); save({ sound: sound.on }); showMute(); }); showMute();
$('#timebtn').addEventListener('click', () => { const on = $('#time').classList.toggle('open'); $('#timebtn').setAttribute('aria-expanded', on); });
let rated = 0, counted = 0; const badge = $('#badge span'); function overlay(ms) { counted++; if (ms - rated > 700) { if (rated) badge.textContent = `WebGL • ${Math.round(counted * 1000 / (ms - rated))} FPS`; rated = ms; counted = 0; } drawAxes($('#axes'), lobby.where); } // the frame rate is the real one
PAINTS.forEach(([name, hex], i) => { const b = document.createElement('button'); b.style.setProperty('--c', hex); b.setAttribute('aria-label', name); b.title = name; b.addEventListener('click', () => { paint = i; lobby.paint(i); for (const b of Object.values(bikes)) b.setPaint(i); save({ paint: i }); showPaint(i); }); $('#paints').append(b); });
const showPaint = i => [...$('#paints').children].forEach((b, k) => b.setAttribute('aria-pressed', k === i)); showPaint(paint);

// ---- map: drawn once, then turned under you ----
const mapScale = 0.6, ox = -1650, oz = -1950, sheet = document.createElement('canvas'); sheet.width = 3100 * mapScale; sheet.height = 3400 * mapScale;
{ const g = sheet.getContext('2d'); g.fillStyle = '#5f8347'; g.fillRect(0, 0, sheet.width, sheet.height); g.scale(mapScale, mapScale); g.translate(-ox, -oz); g.lineCap = g.lineJoin = 'round';
  const path = p => { g.beginPath(); p.forEach(([x, z], i) => i ? g.lineTo(x, z) : g.moveTo(x, z)); }; for (const [k, c] of [['bare', '#c2a177'], ['forest', '#476b34'], ['orchard', '#547a3a'], ['park', '#79a854'], ['water', '#6fb3c9']]) for (const p of W.areas[k]) { path(p); g.fillStyle = k === 'water' && W.river.beds.some(b => b.of[0] === p[0][0] && b.of[1] === p[0][1]) ? '#6c9a45' : c; g.fill(); }
  for (const { p, bare } of W.hills) { path(p); g.fillStyle = bare ? '#8a5843' : '#3f6330'; g.fill(); g.strokeStyle = '#5c8045'; g.lineWidth = 10; g.stroke(); }
  g.fillStyle = '#d9cbb0'; for (const [, x, z, h, w, d] of W.houses) { g.save(); g.translate(x, z); g.rotate(h); g.fillRect(-w / 2, -d / 2, w, d); g.restore(); }
  for (const [k, c, e] of [['track', '#a5885c', 0], ['lane', '#b7b9b6', 0], ['street', '#ffffff', 2], ['main', '#ffe9a0', 5], ['primary', '#ffc861', 6]]) for (const r of W.roads) if (r.k === k) { path(r.p); g.strokeStyle = r.s ? '#b9b8a6' : c; g.lineWidth = r.w + e; g.stroke(); }
  path(W.outline.slice()); g.strokeStyle = '#143a3a'; g.lineWidth = 4; g.stroke();
  const pin = (b, c) => { g.beginPath(); g.arc(b.x, b.z, 17, 0, 7); g.fillStyle = c; g.fill(); g.lineWidth = 5; g.strokeStyle = '#fff'; g.stroke(); }; pin(W.landmarks[0], '#9b3b32'); pin(W.mercanto, '#a5673a'); pin(G, '#143a3a'); }
const mg = $('#map').getContext('2d');
function drawMap() {
  mg.setTransform(1, 0, 0, 1, 0, 0); mg.fillStyle = '#5f8347'; mg.fillRect(0, 0, 320, 320); const k = 0.72; mg.translate(160, 190); mg.rotate(-facing()); mg.scale(k, k); mg.translate(-s.x, -s.z); mg.drawImage(sheet, ox, oz, 3100, 3400);
  if (mode === 'loop') { mg.beginPath(); W.route.forEach(([x, z], i) => i ? mg.lineTo(x, z) : mg.moveTo(x, z)); mg.strokeStyle = '#d6322a'; mg.lineWidth = 7; mg.stroke(); mg.beginPath(); mg.arc(...gates[gateNo], 16, 0, 7); mg.fillStyle = '#ffd23f'; mg.fill(); mg.lineWidth = 4; mg.strokeStyle = '#4b3a00'; mg.stroke(); }
  const dot = (o, tone) => { const c = Math.cos(-facing()), q = Math.sin(-facing()), a = (o.x - s.x) * k, b = (o.z - s.z) * k, x = a * c - b * q, y = a * q + b * c + 30, far = Math.max(1, Math.hypot(x, y) / 138); mg.setTransform(1, 0, 0, 1, 160 + x / far, 160 + y / far); mg.beginPath(); mg.arc(0, 0, 11, 0, 7); mg.fillStyle = tone; mg.fill(); mg.lineWidth = 4; mg.strokeStyle = '#143a3a'; mg.stroke(); }; if (parked) dot(parked, '#ffd23f'); if (online) for (const p of online.people.values()) if (p.here && p.at) dot(p.at, mates.isIt(p) ? '#ff5a4d' : '#7fe3ff'); // your parked scooter and your friends, on the rim when they are far away
  mg.setTransform(1, 0, 0, 1, 160, 190); mg.rotate(s.h - facing()); mg.beginPath(); mg.moveTo(0, -17); mg.lineTo(12, 13); mg.lineTo(0, 6); mg.lineTo(-12, 13); mg.closePath(); mg.fillStyle = '#d6322a'; mg.fill(); mg.lineWidth = 3; mg.strokeStyle = '#fff'; mg.stroke();
}

// ---- main loop ----
const scope = { p: new THREE.Vector3(), d: new THREE.Vector3(), q: new THREE.Quaternion(), r: new THREE.Quaternion() }, eye = new THREE.Vector3(), aim = new THREE.Vector3(), head = new THREE.Vector3();
function look(dt, t) {
  const kid = small(), S = kid ? 0.6 : kind === 'walk' ? 0.85 : kind === 'car' ? 1.55 : 1;
  if (paused) { // slow orbit, with the scooter kept clear of the menu text
    const a = s.h + 2.35 + Math.sin(t * 0.12) * 0.35, wide = innerWidth > 640, [fx, fz] = forward(a), [rx, rz] = right(a), d = (wide ? 4.1 : 5) * S; camera.position.set(s.x - fx * d, 0, s.z - fz * d); camera.position.y = Math.max(s.y + 1.35 * S, world.hill.at(camera.position.x, camera.position.z) + 0.5);
    aim.set(s.x - rx * (wide ? 1.35 * S : 0), s.y + (wide ? 0.8 : -0.35) * S, s.z - rz * (wide ? 1.35 * S : 0)); camera.up.set(0, 1, 0); camera.lookAt(aim); camera.fov = 48; bike.person.visible = true; camera.updateProjectionMatrix(); return;
  }
  const p = push(), foot = kind === 'walk' && p.much > 0;
  if (foot && cam !== 2) { const r = Math.min(1, dt * followRate(p)); camH += angleDiff(s.h, camH) * r; if (view.id === null) view.yaw -= view.yaw * r; }
  else { camH += angleDiff(s.h, camH) * Math.min(1, dt * (cam === 2 ? 14 : 4.2)); view.rest += view.id === null ? dt : 0; if (view.rest > (Math.abs(s.v) > 0.5 ? 0.9 : 6)) { const r = Math.min(1, dt * 2.6); view.yaw -= view.yaw * r; view.pitch -= view.pitch * r; } } // looks ahead again once you move on
  const [fx, fz] = forward(facing()), v = Math.abs(s.v); bike.person.visible = cam !== 2;
  if (cam === 2) { eye.set(s.x - fx * (kid ? 0.05 : 0.1) + Math.cos(s.h) * Math.sin(s.lean) * 1.5, (kid ? 0.88 : kind === 'walk' ? 1.66 : kind === 'car' ? 1.22 : 1.56) * Math.cos(s.lean), s.z - fz * (kid ? 0.05 : 0.1) + Math.sin(s.h) * Math.sin(s.lean) * 1.5); aim.set(eye.x + fx * 10, eye.y - (kid ? 2.2 : 1.7) - view.pitch * 9, eye.z + fz * 10); camera.up.set(Math.cos(s.h) * Math.sin(s.lean * 0.6), 1, Math.sin(s.h) * Math.sin(s.lean * 0.6)); }
  else if (homes.inside) { eye.set(s.x - fx * 1.7, kid ? 1.32 : 1.95, s.z - fz * 1.7); aim.set(s.x + fx * 1.2, kid ? 0.62 : 1.15, s.z + fz * 1.2); camera.up.set(0, 1, 0); }
  else { const d = (cam ? 7.5 : 4.1) * S + v * 0.035, h = (cam ? 3.6 : 2.05) * (kid ? 0.72 : kind === 'car' ? 1.3 : 1); eye.set(s.x - fx * d, h, s.z - fz * d); aim.set(s.x + fx * 5, kid ? 0.6 : 1.0, s.z + fz * 5); camera.up.set(Math.cos(s.h) * Math.sin(s.lean * 0.12), 1, Math.sin(s.h) * Math.sin(s.lean * 0.12)); }
  if (cam !== 2) eye.y += view.pitch * Math.hypot(eye.x - s.x, eye.z - s.z); aim.y += s.y; eye.y = Math.max(eye.y + s.y, world.hill.at(eye.x, eye.z) + 0.5); if (homes.room >= 0 && cam !== 2) { head.set(s.x, s.y + (kid ? 0.95 : 1.6), s.z); homes.camera(head, eye); if (Math.hypot(eye.x - s.x, eye.z - s.z) < 0.42) { bike.person.visible = false; aim.copy(eye).addScaledVector(head.set(fx, -0.15, fz), 3); } } camera.position.copy(eye); camera.lookAt(aim); camera.fov = (innerHeight > innerWidth ? 74 : 60) + Math.min(14, v * 0.4);
  if (sights.near > 0) { // in over your shoulder, and closer
    const k = sights.near, e = k * k * (3 - 2 * k); if (sights.on) scope.p.set(sights.eye.x, sights.eye.y, sights.eye.z), scope.d.set(Math.sin(sights.h) * Math.cos(sights.tilt), Math.sin(sights.tilt), -Math.cos(sights.h) * Math.cos(sights.tilt)); scope.q.copy(camera.quaternion); camera.position.lerp(scope.p, e); camera.up.set(0, 1, 0); aim.copy(camera.position).add(scope.d); camera.lookAt(aim); camera.quaternion.slerpQuaternions(scope.q, scope.r.copy(camera.quaternion), e); camera.fov = 2 / Math.PI * 180 * Math.atan(Math.tan(camera.fov * Math.PI / 360) / (1 + (sights.zoom - 1) * e));
  }
  if (moves.on) camera.setViewOffset(innerWidth, innerHeight, Math.min(182, innerWidth * 0.24), 0, innerWidth, innerHeight); // you stand beside the list
  camera.updateProjectionMatrix(); camera.updateMatrixWorld(); cross.draw(sights, dt, camera, sights.target && (NAMES[sights.target.name] ?? sights.target.label) || '', sights.target?.n.stun ?? 0);
}
let edgeT = 0, hitT = 0, asked = false, stuck = false; // asked: you want to go somewhere; stuck: something is in the way
function stand() { // on the ground, tipped the way it slopes
  const floor = homes.floor(s); if (floor !== null) { s.y = floor; s.climb = s.tilt = 0; return; }
  const [ax, az] = world.hill.slope(s.x, s.z), [fx, fz] = forward(s.h), [rx, rz] = right(s.h); s.y = world.hill.at(s.x, s.z); s.climb = Math.atan(ax * fx + az * fz); s.tilt = Math.atan(ax * rx + az * rz);
}
function roadway(dt) { if (Math.abs(s.v) > 0.3) for (const n of [...everybody.map(p => p.n), ...cats.map(c => c.n), ...extras.near()]) if (n && Math.abs(n.x - s.x) < 14 && Math.abs(n.z - s.z) < 14 && makeWay(n, s, KINDS[cars.driven.kind], dt)) ground.settle(n); }
function sim(dt) {
  if (countdown > 0) { const was = Math.ceil(countdown); countdown -= dt; const now = Math.ceil(countdown); $('#timer b').textContent = now > 0 ? now : 'Go'; if (was !== now) sound.tone([now > 0 ? 440 : 880], 0.12, 'triangle', 0.2); }
  const go = countdown <= 0, near = roads.nearest(s.x, s.z, 40), surface = near && near.edge < 1.8 ? (near.road.k === 'track' ? 0.8 : 1) : 0.5;
  const held0 = s.move?.still || mates?.frozen, x0 = s.x, z0 = s.z, steady = sights.on && kind === 'walk', p = push(), foot = kind === 'walk' && p.much > 0 && go && !mates?.frozen; if (steady) sights.walk(s, (keys.right ? 1 : 0) - (keys.left ? 1 : 0) || p.x, (keys.gas ? 1 : 0) - (keys.brake ? 1 : 0) || -p.y, dt); else if (foot) s.h = walkTowards(s.h, facing(), p, dt);
  if (!steady) step(s, held0 ? { gas: 0, brake: s.v > 0.1 ? 1 : 0, steer: 0 } : { gas: !go ? 0 : keys.gas ? 1 : foot ? p.much : joy.gas, brake: keys.brake ? 1 : joy.brake, steer: (keys.right ? 1 : 0) - (keys.left ? 1 : 0) || (foot ? 0 : steering(p.x)) }, surface, dt, spec()); if (kind === 'car') { clearCar(s); roadway(dt); } else { solids.resolve(s, SPECS[kind].radius, kind === 'walk'); homes.resolve(s, SPECS[kind].radius, kind === 'walk'); } if (kind === 'walk') keepOff(s, parked, SPECS.walk.radius); if (homes.inside) s.v = Math.min(s.v, 1.5); stand();
  asked = go && !steady && !held0 && (foot || keys.gas || keys.brake || joy.gas > 0.1 || joy.brake > 0.1); stuck = kind === 'walk' && asked && Math.hypot(s.x - x0, s.z - z0) < 0.25 * dt;
  if (s.hit > 2.5 && hitT <= 0) { sound.thud(s.hit); hitT = 0.4; if (s.hit > (kind === 'walk' ? 3.5 : 3) && !s.move?.still) begin(s, bike.kit, kind === 'walk' ? 'stumble' : 'crash', true); } hitT -= dt; edgeT -= dt;
  if (near && near.edge < 0) lastRoad = near;
  if (solids.inWater(s.x, s.z)) { toast('Splash! Back to the road.'); toRoad(); }
  if (keepToRoads(s, openRoads, zones) && edgeT <= 0) { toast('Stay near the road'); edgeT = 5; }
  if (mode === 'loop' && go) { clock += dt; const [gx, gz] = gates[gateNo]; if (kind === chosen && Math.hypot(gx - s.x, gz - s.z) < 11) { if (++gateNo === gates.length) return finish(); sound.chime(); showGate(); } }
}
let shown = -1;
function hud(n) {
  { const v = Math.round(Math.abs(s.v) * 3.6); if (v !== shown) $('#speed b').textContent = shown = v; } if (mode === 'loop' && countdown <= 0) { $('#timer b').textContent = fmt(clock); const [gx, gz] = gates[gateNo]; $('#arrow').style.transform = `rotate(${angleDiff(headingOf(gx - s.x, gz - s.z), facing())}rad)`; }
  if (n % 4 === 0) { const o = homes.offer(s, kind === 'walk'), b = $('#act'); b.hidden = !o; if (o && b.lastChild.textContent !== o.say) b.lastChild.textContent = o.say;
    const back = kind !== 'walk' && s.v < 0.3 ? 'Back' : 'Brake', br = $('#brake'); if (br.textContent !== back) br.textContent = back;
    const h = $('#hop'), t = kind !== 'walk' ? slowEnough(s) && countdown <= 0 && (kind === 'car' ? 'Get out' : 'Get off') : !homes.inside && !held && (canMount(s, parked) ? 'Get on' : carHere() && 'Get in'); h.hidden = !t; if (t && h.lastChild.textContent !== t) h.lastChild.textContent = t;
    const c = held ?? close, cb = $('#cat'), tb = $('#tag'), ct = c && (held ? 'Put down ' : 'Pick up ') + nameless(c), tt = held && names.may && (names.of(coatOf(held)) ? 'Change name' : 'Name it'); cb.hidden = !ct; tb.hidden = !tt; if (ct && cb.lastChild.textContent !== ct) cb.lastChild.textContent = ct; if (tt && tb.lastChild.textContent !== tt) tb.lastChild.textContent = tt; }
  if (n % 12) return; const r = roads.nearest(s.x, s.z, 40, r => r.n), text = r && r.edge < 1 ? r.road.n : homes.here?.home && homes.room >= 0 ? 'Home of ' + homes.here.home.names.map(n => NAMES[n]).join(', ').replace(/, ([^,]*)$/, ' and $1') : inPolygon(s.x, s.z, W.outline) || Math.hypot(s.x - G.x, s.z - G.z) < 30 ? 'The Grove' : r && r.edge < 6 ? r.road.n : ''; if ($('#street').textContent !== text) $('#street').textContent = text;
}
const size = () => { renderer.setPixelRatio(ratio); renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); lobby.resize(); }; addEventListener('resize', size); size();
let sight = touch ? 90 : 140; // how far away people are drawn
const easier = [() => { sight *= 0.6; }, () => { fx.mirror = false; }, () => { fx.streak = false; world.particles.thin(); }, () => { fx.haze = false; }, () => { world.streetTrees.thin(); world.parkTrees.thin(); }, () => world.scatter.thin(), () => { fx.ao = false; }, () => world.scatter.thin(), () => world.scatter.thin()]; // given up one at a time if the device struggles
if (matchMedia('(prefers-reduced-motion: reduce)').matches) fx.streak = false;
let visit = 0, reply = 0; // you answer a greeting a moment later
function chat(dt) {
  tick(s, dt); const o = { indoors: homes.inside, time: partOf(hour), who: who === 'adult' || kind === 'rt5' ? 'adult' : 'kid', clear }, all = (homes.inside ? hosts() : everybody.filter(p => p.n && p.body)).filter(p => awake(p.n));
  for (const p of social.update(all, s, facing(), dt, o)) if (kind === 'walk' && !s.act && Math.hypot(p.n.x - s.x, p.n.z - s.z) < 14 && Math.random() < 0.6) reply = 1.1;
  if (reply > 0 && (reply -= dt) <= 0 && kind === 'walk' && !s.act) greeting(all, s, Math.random, o);
  if (!homes.inside) visit = 0; else { visit += dt; for (const p of everybody) { const m = p.m; if (!m || p.home.h !== homes.here || !awake(m)) continue; tick(m, dt); if (m.act || Math.abs(m.y - s.y) > 1.5 || Math.hypot(m.x - s.x, m.z - s.z) > 5) continue; if (m.bed) { m.act = { t: -1 - Math.random() * 3, len: 3, say: '💤', told: true }; } else if (visit > 0.8 && !m.met) { m.met = true; social.say({ n: m }, { t: -hosts().findIndex(q => q.n === m) * 2.2, say: line('home', p.name), wave: true, len: 3.2 }); } } }
  for (const p of [{ name: small() ? 'kid' : 'you', n: s }, ...all]) { const a = p.n.act; if (a && a.t >= 0 && !a.told) { a.told = true; sound.voice(a.say, pitch(p.name), Math.max(0.15, Math.min(1, 5 / Math.max(1, Math.hypot(p.n.x - camera.position.x, p.n.z - camera.position.z))))); } }
}
// Whoever is at home, once their home is open to look into: up and about, or in bed. They turn to you when you come in.
function indoors(p, dt) {
  if (p.phase === 'home' && p.m && !awake(p.m) && p.home?.h.live) return p.m;
  if (p.phase !== 'home' || !p.home?.h.live) return p.m = null; const a = atHome(p.home, p.name, hour), mine = homes.here === p.home.h; if (!p.m || !mine && (p.m.room !== a.room || Math.hypot(p.m.x - a.x, p.m.z - a.z) > 0.01)) p.m = { ...a, v: 0, look: 0, h: a.h ?? 0 }; const { m } = p;
  if (mine && !m.bed && !paused && Math.abs(m.y - s.y) < 1) { const to = headingOf(s.x - m.x, s.z - m.z), q = angleDiff(to, m.h); m.h += q * Math.min(1, dt * 3); m.look = Math.max(-0.6, Math.min(0.6, q)); giveWay(m, s); } return m;
}
// In bed: laid down once, in the posture of tonight, then only breathing.
function sleep(p, m) {
  const how = posture(p.name, today - (hour < 12 ? 1 : 0), p.body.swing), { root, bones, mesh } = p.body; if (p.bed?.m !== m || p.bed.how !== how) { getUp(p); const cover = layDown(p.body, how, m, { swing: p.body.swing, long: p.body.long, name: p.name, seed: hash(p.name), s: hash(p.name + today) < 0.5 ? -1 : 1 }); scene.add(cover); p.bed = { m, how, cover, x: root.position.clone(), q: root.quaternion.clone() }; if (mesh.material.userData.shut) mesh.material.userData.shut.value = 1; }
  root.position.copy(p.bed.x); root.quaternion.copy(p.bed.q); const air = Math.sin(performance.now() / 1000 * 1.3 + hash(p.name) * 9); bones.chest.scale.z = 1 + 0.018 * air; p.bed.cover.scale.y = 1 + 0.012 * air; p.bed.cover.visible = true;
}
function getUp(p) { if (!p.bed) return; const { bones, J, mesh, root } = p.body; scene.remove(p.bed.cover); p.bed.cover.geometry.dispose(); p.bed = null; wakeUp(bones, J); pickUp(mesh); bones.chest.scale.z = 1; root.rotation.set(0, 0, 0); if (mesh.material.userData.shut) mesh.material.userData.shut.value = 0; }
const tagOf = (n, name) => awake(n) ? name : `${name ? name + ', s' : 'S'}tunned ${Math.ceil(n.stun)}`;
let last = 0, acc = 0, n = 0, slow = 0;
function frame(ms) {
  requestAnimationFrame(frame); const dt = Math.min(0.1, (ms - last) / 1000 || 0.016); last = ms; n++; if (toastLeft > 0 && (toastLeft -= dt) <= 0) $('#toast').classList.remove('on');
  if (mode === 'menu') { if (online) meet(dt); sound.update(s, false); lobby.render(dt); return overlay(ms); }
  gamepad(dt); if (!paused) { acc += dt; while (acc >= 1 / 120 && !paused) { sim(1 / 120); acc -= 1 / 120; } hud(n); if (n % 2) drawMap();
    slow += ((dt > 1 / 42 ? 1 : 0) - slow) * 0.02; if (slow > 0.6 && easier.length) { easier.shift()(); slow = 0; } else if (slow > 0.6 && ratio > 0.75) { ratio = Math.max(0.75, ratio * 0.8); slow = 0; size(); } } // drop resolution if the device struggles
  if (!paused) { passTime(dt); chat(dt); } const still = n => n.act?.stop && n.act.t > 0 && !homes.inside && !sidestep(n, s);
  const roam = p => { if (still(p.n)) attend(p.n, s, dt, ground); else if (p.company) stroll(p.n, s, facing(), ground, dt, homes.inside); else if (p.pace) onStreet(p.n, p.pace, streets, s, facing(), ground, dt, homes.inside, Math.random, FIT[p.name]); else keepPost(p.n, s, dt, ground, homes.inside); };
  for (const p of everybody) {
    if (!p.body) continue; if (!awake(p.n)) p.n.v = 0; else if (!paused && town.step(p, hour, today, s, facing(), dt, homes.inside, roam) && !p.path) for (const o of everybody) if (o !== p && o.n) giveWay(p.n, o.n);
    const { root, mesh } = p.body, m = p.n ?? indoors(p, dt), d = m ? Math.hypot(m.x - camera.position.x, m.z - camera.position.z) : 1e9; root.visible = d < sight; if (p.bed && !m?.bed) getUp(p); if (!root.visible) { if (p.bed) p.bed.cover.visible = false; continue; } mesh.castShadow = d < sight * 0.3; if (p.n) m.y = homes.floor(m) ?? world.hill.at(m.x, m.z); m.bed ? sleep(p, m) : p.body.pose(m, paused || !awake(m) ? 0 : dt);
  }
  const live = paused ? party > 0 ? dt : 0 : dt; if (party > 0) party -= dt; s.face = mood; if (live) { const w = kind === 'walk'; if (bike.kit) tickMove(s, bike.kit, dt, { moving: asked && !paused, back: !w && s.v < -0.1, wall: stuck && !paused, ride: !w, off: w && (sights.on || !!held || blaster.out > 0) }); if (grab && (grab.left -= dt) <= 0) take(); } moves.show();
  creatures(paused ? 0 : dt); extras.step(paused ? 0 : dt, { hour, day: today, you: s, facing: facing(), camera, sight, indoors: homes.inside, night: lamps === 'night' ? 1 : 0, people: [s, ...everybody.filter(p => p.n).map(p => p.n)] }); aiming(paused ? 0 : dt); bike.pose(s, mates?.frozen ? 0 : live); if (online) meet(dt); if (held && bike.bones) cradle(bike.bones, holder()); shots(paused ? 0 : dt); sound.update(s, !paused, kind === 'rt5' || kind === 'car', kind === 'car' ? 0.6 : 1); if (beam.visible) beam.material.opacity = 0.28 + Math.sin(ms / 250) * 0.08;
  homes.update(s, paused ? 0 : dt); world.particles.floating.visible = !homes.inside; look(dt, ms / 1000); if (!paused) world.barriers(dt, [s, ...extras.near(), ...everybody.filter(p => p.name !== 'guard').map(p => p.n)]); world.update(s.x, s.z, camera, ms / 1000); const near = roads.nearest(s.x, s.z, 12); world.particles.update(s, dt, ms / 1000, renderer.domElement.height / (2 * Math.tan(camera.fov * Math.PI / 360)), near, !paused && homes.room < 0);
  talk(paused ? [] : [{ n: s, tall: kind === 'walk' && small() ? 1.02 : 1.72 }, ...everybody.filter(p => p.body).map(p => p.m && homes.here === p.home.h ? { n: p.m, tall: p.m.bed ? 0.3 : p.body.tall } : { n: p.n, tall: p.body.tall }), ...extras.seen().filter(p => Math.hypot(p.n.x - s.x, p.n.z - s.z) < 26 && clear(p.n)), ...(online && !homes.inside ? others.shown : [])], camera);
  nameTags((paused ? [] : homes.inside ? everybody.filter(p => p.m && (!p.m.bed || !awake(p.m)) && p.home.h === homes.here && Math.abs(p.m.y - s.y) < 1).map(p => ({ n: p.m, tall: p.m.bed ? 0.35 : p.body?.tall ?? 1.6, name: tagOf(p.m, NAMES[p.name]) })) : [...everybody.filter(p => p.n && p.body?.root.visible).map(p => ({ n: p.n, tall: p.body.tall, name: tagOf(p.n, NAMES[p.name]) })), ...extras.seen().map(p => ({ ...p, name: tagOf(p.n, p.name) })), ...[...extras.targets(), ...pets()].filter(t => t.wild && !awake(t.n)).map(t => ({ ...t, name: tagOf(t.n, t.pet ? t.label : '') })), ...cats.map((c, i) => ({ n: c.n, tall: 0.4, far: 9, name: c !== held && awake(c.n) && c.body?.root.visible ? names.of(CATS[i].coat) : '' }))]).concat(online && !paused ? others.shown : []).filter(p => p.n !== sights.target?.n), camera, s, homes.inside ? undefined : clear);
  fx.render(scene, camera, { reflect: true, air: world.air, back: [14, 80, 0, 0.12], rider: { x: s.x, y: s.y, z: s.z, size: kind === 'car' ? 2.6 : cam === 2 ? 0.4 : small() ? 0.65 : 1 }, dt: paused ? 0 : dt });
}
light(); showTime(); homes.lighting(h => lightsOf(h, hour, isIn)); atGrove(); openMenu();
const manReady = Promise.all([loadMan(), loadKid()]); // starts now, awaited below
// the lettering on the scooters is drawn with the web font, so give it a moment to arrive
await manReady; loadNeighbour().then(() => { her.body = Object.assign(makeNeighbour(), { tall: 1.6 }); her.body.root.visible = false; scene.add(her.body.root); }).catch(() => console.warn('The neighbour could not come today.')).then(async () => { for (const p of passers) try { p.body = makeWalkerBody(await loadWalker(p), p.swing, p.pace || 1, p.long, p.name === 'knit' ? '' : p.swing, ['jeans', 'tracksuit', 'turban'].includes(p.name)); p.body.root.visible = false; scene.add(p.body.root); } catch { console.warn(`${p.name} could not come today.`); } }); // the game does not wait for her
await Promise.race([Promise.allSettled(['800 90px', 'italic 800 90px', '600 44px'].map(f => document.fonts.load(`${f} "Barlow Condensed"`))), new Promise(r => setTimeout(r, 1800))]);
pick(kind, mine); lobby.portraits([...document.querySelectorAll('[data-who]:not([data-who=me])')].map(b => [b.dataset.who, b.querySelector('canvas')])); showMine(); document.body.classList.add('ready'); if (together?.invited) together.open(); setTimeout(nextAnimal, 600); setTimeout(() => { laser.load(); extras.load(); }, 1500); requestAnimationFrame(frame);
if (import.meta.env.DEV) window.game = { maker, online, others, together, mates, flock, cats, extras, sights, aiming, aimOn, aimOff, aimedShot, look3: look, cross, facing, view, get parked() { return parked; }, everybody, blaster, laser, shoot, shots, cars, get kind() { return kind; }, get s() { return s; }, get mode() { return mode; }, get gate() { return gateNo; }, get clock() { return clock; }, gates, W, renderer, keys, ride, setTime, placeAt, sim, finish, solids, set cam(c) { cam = c; }, cam3: camera, setCam(h) { camH = h; }, fx, world, scene, lobby, pick, get bike() { return bike; }, get pal() { return her.n; }, town, flock, cats, names, DOit: DO, get held() { return held; }, get crows() { return crows; }, get hour() { return hour; }, social, DO, get pace() { return pace; }, get neighbour() { return her.body; }, passers, streets, ground, get kind() { return kind; }, get parked() { return parked; }, hop, pushing: push, look: view };
