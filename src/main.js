import * as THREE from 'three';
import W from '../data/world.json';
import { RoadIndex, angleDiff, blocks, forward, headingOf, inPolygon, right, toLocal } from './geo.js';
import { ON_FOOT, SPECS, keepToRoads, newRide, step, townSolids, zonesOf } from './ride.js';
import { buildWorld } from './world.js';
import { makeScooter, makeWalker } from './scooter.js';
import { makeCar } from './car.js';
import { loadMan } from './man.js';
import { loadKid } from './youngrider.js';
import { loadNeighbour, makeNeighbour } from './neighbour.js';
import { PEOPLE, loadWalker, makeWalkerBody } from './walkers.js';
import { Streets, keepPost, onStreet, postOf } from './passersby.js';
import { PACE, clockText, hash, partOf, worldClock, wrap } from './day.js';
import { NAMES, Neighbourhood, atHome, giveHomes, lightsOf, wants } from './residents.js';
import { appear, giveWay, newCompany, sidestep, stroll } from './company.js';
import { NEXT } from './gait.js';
import { bumpInto, cameraUnder, floorAt } from './villa.js';
import { FIT, HEAR, Social, attend, greeting, line, pitch, tick } from './greet.js';
import { makeBubbles } from './bubbles.js';
import { layDown, pickUp, posture, wakeUp } from './sleep.js';
import { followRate, lookBy, steering, stick, walkTowards } from './input.js';
import { Cars, keepClear, makeWay } from './drive.js';
import { KINDS } from './cars.js';
import { BIKES, Bikes, bikeWord, readBike } from './bikes.js';
import { bikeSky, makeBikePark, makeMotor } from './motor.js';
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
import { makeBigMap, pinText } from './bigmap.js';
import { encode } from './friends.js';
import { isChild, read, write } from './look.js';
import { makeMaker } from './maker.js';
import { makeOnline } from './online.js';
import { makeOthers } from './others.js';
import { IN } from './ride.js'; import { makeRules } from './rules.js'; import { forget, keep, recall } from './place.js'; import { Balls, Glide } from './balls.js'; import { FAR, cheer, owner } from './hoop.js'; import { LAND, shootPose } from './jumpshot.js'; import { makeBall } from './players.js'; import { makePlayers } from './hereby.js';
import { makeAccount } from './account.js';
import { accountsAt } from './username.js';
import { makeShared } from './shared.js';
import { makeMates } from './mates.js';
import { makeCast } from './storycast.js'; import { makeStoryPlay } from './storyplay.js';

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
camera.layers.enable(FLAT); let shine = []; Object.assign(opts, { renderer, onSky: (...a) => { shine = a; bikeSky(...a); laser?.setSky(...a); for (const b of Object.values(bikes)) b.setSky(...a); for (const m of others?.all ?? []) m.setSky(...a); lobby?.setSky(...a); } });
let lobby, others, laser; const bikes = {}, world = buildWorld(scene, W, roads, opts), sound = new Sound(saved.sound ?? true);

// ---- which scooter ----
let own = read(saved.look), mine = saved.who === 'me' && !!own; const ofMine = () => isChild(own) ? 'kid' : 'rt5'; // the player's own character, whether they play as it, and what it rides: a grown-up the RT5, a child the son's kick scooter
let chosen = mine ? ofMine() : saved.kind === 'walk' ? 'kid' : SPECS[saved.kind] ? saved.kind : 'rt5', kind = chosen, who = PERSON[kind] ?? 'kid', parked = null, // `chosen` in the menu; `kind` is what you are doing now
  paint = PAINTS[saved.paint] ? saved.paint : 0, bike;
const suit = k => mine && (k === 'bike' || isChild(own) === (k === 'walk' || k === 'kid')) ? own : null; // the player's own character, on the model it is made from
const build = k => bikes[k] ??= (m => { scene.add(m.root); m.root.visible = false; m.setSky(...shine); m.setLight(lamps); m.setPaint(paint); m.dress?.(suit(k)); return m; })(k === 'car' ? makeCar(world.carpark) : k === 'bike' ? makeMotor(motos) : k === 'adult' || k === 'walk' ? makeWalker(k === 'walk' ? 'kid' : k) : makeScooter(k, paint, renderer));
const body = () => kind !== 'walk' ? kind : who === 'adult' ? 'adult' : 'walk', small = () => body() === 'walk' || kind === 'kid' || kind === 'bike' && tooYoung(); // which model is moving, and whether it is child-sized
const useBike = () => { bike = build(body()); for (const k in bikes) bikes[k].root.visible = bikes[k] === bike || k === parked?.kind; for (const k of ['rt5', 'kid']) bikes[k]?.park(k === parked?.kind); document.body.classList.toggle('afoot', kind === 'walk'); };
const settle = t => { for (let i = 0; i < 4; i++) { solids.resolve(t, SPECS.walk.radius, true); homes.resolve(t, SPECS.walk.radius, true); } };
function leave(k, p) { parked = { kind: k, x: p.x, z: p.z, y: p.y, h: p.h, climb: p.climb, tilt: p.tilt }; build(k).pose({ ...newRide(p.x, p.z, p.h), y: p.y, climb: p.climb, tilt: p.tilt }, 0.5); }
const carHere = () => { const c = homes.inside ? null : cars.near(s, (x, z) => homes.floor({ x, z, y: s.y }) ?? world.hill.at(x, z)); return c && world.carpark.body(c.kind) ? c : null; }; // not before its shape has arrived
const cycling = () => kind === 'bike' && !!motos.ridden?.cycle, tooYoung = () => who !== 'adult', gap = b => { const [u, v] = toLocal(s.x, s.z, b); return Math.hypot(Math.max(0, Math.abs(u) - b.w / 2), Math.max(0, Math.abs(v) - b.d / 2)); };
const bikeHere = () => { const b = bikeBy(), c = b && tooYoung() && carHere(); return c && gap(c) < gap(b) ? null : b; }; // beside both, a child is told about the nearer one
const bikeBy = () => homes.inside ? null : motos.near(s, (x, z) => homes.floor({ x, z, y: s.y }) ?? world.hill.at(x, z));
function leaveBike() { motos.leave(s); garage.refresh(); }
const leftCars = new Map(); // car: where you left it
function leaveCar() { const c = cars.leave(s); if (c) { world.carpark.put(c.i, s); leftCars.set(c, { ...s }); } return c; }
const refuse = what => { sound.tone([330, 247], 0.14, 'square', 0.05); toast(`You're too young to ${what}!`, 3000, true); };
function hop() { // off the scooter, or back on
  if (held) return toast('Put the cat down first', 1400); if (ball()) return toast('Put the ball down first', 1400);
  if (kind === 'car') { if (!slowEnough(s)) return toast('Stop first', 900); stand(); const c = leaveCar(), t = stepOff(s, 'car', settle); kind = 'walk'; s = t; stand(); if (!c) return; }
  else if (kind === 'bike') { if (!slowEnough(s)) return toast('Stop first', 900); stand(); leaveBike(); const t = stepOff(s, 'bike', settle); kind = 'walk'; s = t; stand(); }
  else if (kind !== 'walk') { if (!slowEnough(s)) return toast('Stop first', 900); const k = kind, t = stepOff(s, k, settle); leave(k, s); kind = 'walk'; who = PERSON[k]; s = t; stand(); }
  else if (!canMount(s, parked) && bikeHere() && !bikeHere().cycle && tooYoung()) return refuse('ride a motorbike');
  else if (!canMount(s, parked) && bikeHere()) { const b = motos.take(bikeHere()); garage.refresh(); kind = 'bike'; build('bike').set(bikeWord(b.i, tooYoung())); s = Object.assign(newRide(b.x, b.z, b.h), { y: s.y }); camH = b.h; view.yaw = view.pitch = 0; stand(); sound.start(); toast(b.name, 1600); hint(b.cycle ? 'cycle' : 'bike', b.cycle ? touch ? 'Hold Go to pedal. Slide your left thumb to steer. Tap Get off when you have parked.' : 'W to pedal, S to brake, A and D to steer. F to get off.' : touch ? 'Hold Go. Slide your left thumb to steer. Tap Get off when you have parked.' : 'W to go, S to brake, A and D to steer. F to get off.'); }
  else if (!homes.inside && !canMount(s, parked) && carHere() && tooYoung()) return refuse('drive a car');
  else if (!homes.inside && !canMount(s, parked) && carHere()) { const c = cars.take(carHere()); world.carpark.take(c.i); kind = 'car'; build('car').set(c.kind); s = newRide(c.x, c.z, c.h); s.long = c.d; camH = c.h; view.yaw = view.pitch = 0; stand(); sound.start(); hint('car', touch ? 'Hold Go to drive, Brake to stop and reverse. Tap Get out when you have parked.' : 'W to drive, S to brake and reverse, A and D to steer. F to get out.'); }
  else { if (homes.inside || !canMount(s, parked)) return; const p = parked; kind = p.kind; parked = null; s = Object.assign(newRide(p.x, p.z, p.h), { y: p.y, climb: p.climb, tilt: p.tilt }); }
  useBike(); sound.thud(0.8); if (kind === 'walk') hintWalk();
}
const panel = $('#menu'); lobby = makeLobby(renderer, fx, $('#view'), () => { const r = (document.body.classList.contains('making') ? $('#maker') : panel).getBoundingClientRect(), bar = 72; return r.width < innerWidth * 0.9 ? { x: r.right, y: 0, w: innerWidth - r.right, h: innerHeight - bar } : (up => ({ x: 0, y: up, w: innerWidth, h: r.top - 92 - up }))(mine && !document.body.classList.contains('making') ? 46 : 0); }, world, scene.fog.color, touch);

const G = W.grove, solids = townSolids(W), openRoads = new RoadIndex(W.roads.filter(r => !r.s)), zones = zonesOf(W), homes = world.homes; for (const h of homes.all) h.box = solids.houses[h.n];
const cars = new Cars(W, solids, (x, z) => homes.all.reduce((m, h) => { const d = Math.hypot(h.x - x, h.z - z); return h.car && d < (m ? Math.hypot(m.x - x, m.z - z) : 7) ? h : m; }, null)), clearCar = s => keepClear(s, s.long, (p, r) => { solids.resolve(p, r); homes.resolve(p, r, false); keepOff(p, parked, r); motos.keepOff(p, r); if (world.villa) bumpInto(world.villa, p, r, false); });
const motos = new Bikes(W, solids), garage = makeBikePark(scene, motos, (x, z) => world.hill.at(x, z), { near: opts.shade, far: opts.far * 0.5 });

// ---- who lives here ----
const streets = new Streets(W.roads, (x, z) => inPolygon(x, z, W.outline)), passers = PEOPLE.map((w, at) => ({ ...w, code: 'r' + at, n: null, body: null })); // the neighbours; code: what the game server calls them
const ground = { settle(n) { solids.resolve(n, 0.25, true, true); keepOff(n, parked, 0.25); motos.keepOff(n, 0.25); keepToRoads(n, openRoads, zones); }, water: (x, z) => solids.inWater(x, z), road: (x, z) => (roads.nearest(x, z, 12)?.edge ?? 9) < 0.2, within: (x, z) => inPolygon(x, z, W.outline) };
const her = { code: 'r' + PEOPLE.length, name: 'neighbour', pace: 1.05, company: true, n: null, body: null }, everybody = [...passers, her], abodes = giveHomes(homes.all.filter(h => inPolygon(h.x, h.z, W.outline)), streets, W.start, ground); for (const p of everybody) p.home = abodes.get(p.name); // her: the neighbour who strolls near you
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
function putDown() { const { n } = held; if (shared?.on) { held.freed = 1.2; online.cat(0, false); } Object.assign(n, putAt(s, ground), { h: s.h, act: 'stand', rest: 3, met: 0, v: 0 }); held = null; }
const caw = b => sound.caw(0.3 * Math.max(0, 1 - Math.hypot(b.x - s.x, b.z - s.z, b.y) / 95) ** 2, 0.94 + b.i * 0.013);
function creatures(dt) {
  if (held && kind !== 'walk') putDown(); close = kind === 'walk' && !held && !homes.inside ? inReach(cats.filter(c => awake(c.n) && !c.by), s) : null;
  const far = Math.hypot(flock.cx - camera.position.x, flock.cz - camera.position.z), seen = far < 330 && !homes.inside;
  if (crows) { for (const k in crows.mesh) crows.mesh[k].visible = seen; if (seen) { if (!shared?.on) for (const b of flock.step(dt, hour, s)) caw(b); crows.update(); } }
  for (const c of cats) { const { n, body, pitch } = c; if (!body) continue; if (c === held) { if (dt) carry(n, s, holder()); } else { if (!shared?.on && dt && wander(n, s, facing(), ground, dt, homes.inside, kind === 'walk')) sound.meow(0.2, pitch); if (!(shared?.on && c.by)) n.y = world.hill.at(n.x, n.z); } const d = Math.hypot(n.x - camera.position.x, n.z - camera.position.z); body.root.visible = d < Math.min(sight, 90); if (body.root.visible) { body.mesh.castShadow = d < 35; body.pose(n, dt); } }
}
const extras = new Extras({ scene, W, cars: cars.all, world, ground, sound, inRoad: (x, z) => (roads.nearest(x, z, 12)?.edge ?? 9) < -1.5, houses: homes.all.filter(h => inPolygon(h.x, h.z, W.outline)), blocked: (x, z) => solids.inWater(x, z) || solids.houses.some(h => Math.hypot(h.x - x, h.z - z) < 9) });
const social = new Social(), clear = n => !solids.houses.some(h => Math.hypot(h.x - s.x, h.z - s.z) < 45 && blocks(h, n, s)), talk = makeBubbles($('#hud')); // clear: no house between you
// ---- the basketballs: one at #313, two at the main park. The same for everybody, see src/balls.js ----
const balls = new Balls(W, (x, z) => world.hill.at(x, z), extras.game), rubber = balls.all.map(b => { const mesh = makeBall(); mesh.visible = false; scene.add(mesh); return { b, mesh, glide: new Glide(), yaw: b.court.h }; }), me = () => shared?.on ? online.id : 1;
const ball = () => balls.all.find(b => (shared?.on ? b.mine : b.by === 1) && b.shot.held), shooting = () => ball() ?? balls.all.find(b => (shared?.on ? b.mine : b.from === 1) && b.shot.form >= 0); // in your hands; also while you come down from a shot
const LASER = $('#fire').title, ballHere = () => homes.inside || kind !== 'walk' ? null : balls.near(s);
function handle() { // pick it up, or put it down
  const b = ball(); if (b) { balls.drop(me()); if (shared?.on) online.ball('drop'); return sound.thud(0.3); } const c = ballHere(); if (!c) return; if (shared?.on) { balls.grab(c, me()); online.ball('take', c.i); } else balls.take(1, { ...s, afoot: true, indoors: false }, c.i); s.act = null; if (s.move) end(s); sound.ball('pass', 1); hint('ball', touch ? 'Tap Shoot to throw at the ring.' : 'Click or press X to shoot at the ring.');
}
function throwBall() {
  const b = ball(); if (!b || b.shot.state !== 'held' || paused || mates?.frozen) return false; const { court: C } = b, [u, z] = C.local(s.x, s.z); if (C.roofed?.(u, z, s.y - C.ground)) { toast('Step out from under the roof to shoot', 1800); return false; }
  const [x, q] = C.at(C.spec.ring, C.spec.mid); camH = facing(); view.yaw = 0; b.face = headingOf(x - s.x, q - s.z); s.act = null; if (shared?.on) online.ball('shoot'); return b.shot.shoot(owner(account?.name));
}
function scored(kind, run) { kind === 'in' ? toast(cheer(run), 1500) : toast('So close!', 1200); }
// Somebody else who has a ball: bent over it, and through the shot. After they are posed
function handling(p, m, q) { p.ball = null; const b = !p.zap && balls.with(p.id); if (!b || !m.bones?.armL) return; const o = shootPose(m, Math.max(0, b.shot.form), q.kind === 'walk'); m.root.position.y += o.hop; if (b.by === p.id) { m.root.updateMatrixWorld(); p.ball = m.person.localToWorld(o.ball); } }
function playBall(dt) { // after the bodies are posed
  const b = shooting(), far = b && b.shot.held && balls.far(b, s) > FAR; let at = null; if (b?.shot.held && (kind !== 'walk' || homes.inside || mates?.frozen || far)) { if (shared?.on) online.ball('drop'); if (mates?.frozen) balls.drop(me()); else { balls.home(b); toast(`The ball stays at ${b.court.name}`, 1600); } }
  if (b && (b.shot.held || b.shot.form >= 0) && bike.bones && kind === 'walk' && !mates?.frozen) { // dip, set, jump, let go, follow through (src/jumpshot.js); you turn to the ring first and stand till you have landed
    const { form } = b.shot; if (form >= 0 && form < LAND) { s.v *= Math.exp(-dt * 16); if (form > 0.2) s.v = 0; const d = angleDiff(b.face, s.h); s.h += form > 0.24 ? d : d * (1 - Math.exp(-dt * 16)); }
    const p = shootPose(bike, Math.max(0, form), small()); bike.root.position.y += p.hop; if (b.shot.held) { bike.root.updateMatrixWorld(); at = bike.person.localToWorld(p.ball); } }
  const hands = () => at ?? { x: s.x, y: s.y + 1, z: s.z }, loud = e => Math.min(1, 6 / Math.max(3, Math.hypot(e.x - camera.position.x, e.z - camera.position.z)));
  if (dt || at) for (const e of shared?.on ? balls.follow(dt, online.id, hands, s) : balls.step(dt, new Map([[1, { ...s, afoot: kind === 'walk', indoors: homes.inside }]]), hands)) {
    if (e.kind === 'in' || e.kind === 'out') { if (!shared?.on) scored(e.kind, e.much); } else if (e.kind === 'let') online.ball('drop'); else if (e.kind === 'lost') toast('Somebody else has that ball', 1400); else sound.ball(e.kind, loud(e)); }
  const g = extras.game, mine = ball(); for (const r of rubber) {
    const { b, mesh } = r, hers = !b.mine && b.by > 0 && b.by !== me() && online?.people.get(b.by), theirs = b.by < 0 || b === balls.npc, p = b === mine && at ? at : hers?.ball ?? (theirs && g.state === 'held' ? g.ball : balls.place(b)), on = !b.gone && !(homes.inside && b !== mine) && Math.hypot(p.x - camera.position.x, p.z - camera.position.z) < 90;
    if (mesh.visible = on) { const q = r.glide.to(b === mine ? 'me' : hers ? 'p' + b.by : theirs ? 'n' + (g.state === 'held' ? g.who?.i : '') : b.mine ? 'fly' : '', p, dt); mesh.position.set(q.x, q.y, q.z); if (b === mine) r.yaw = s.h; else if (hers?.at) r.yaw = hers.at.h; else if (theirs) r.yaw = b.court.h; mesh.rotation.set(-b.shot.turn, -r.yaw, 0, 'YXZ'); } else r.glide.at = null;
    if (shine[0] && mesh.material.envMap !== shine[0]) { Object.assign(mesh.material, { envMap: shine[0], envMapIntensity: shine[1] ?? 1 }); mesh.material.needsUpdate = true; } }
  const t = mine ? 'Shoot' : sights.on ? null : 'Laser', l = $('#fire span'); if (t && l.textContent !== t) { l.textContent = t; $('#fire').classList.toggle('ball', !!mine); $('#fire').title = mine ? 'Shoot at the ring (X)' : LASER; }
}
// ---- the stun blaster ----
laser = makeLaser(scene); laser.setSky(...shine); const blaster = new Blaster(), awake = n => !(n?.stun > 0);
/* every living thing: neighbours, also in bed, players, the delivery rider, werewolves, cats, crows and the ghost */ const pets = () => homes.inside ? [] : [...cats.filter(c => c !== held && c.body?.root.visible).map(c => ({ n: c.n, tall: 0.34, pet: true, wild: true, label: names.of(coatOf(c)) || 'Cat', shown: () => c.body.root.visible })), ...(crows?.mesh.body.visible ? flock.birds.map(b => ({ n: b, tall: 0.22, bird: true, wild: true, label: 'Crow', shown: () => crows.mesh.body.visible })) : [])];
const targets = () => homes.inside ? everybody.filter(p => p.m && p.home.h === homes.here && Math.abs(p.m.y - s.y) < 1 && p.body?.root.visible).map(p => ({ n: p.m, tall: p.m.bed ? 0.35 : p.body.tall, name: p.name, wild: !!p.m.bed })) : [...everybody.filter(p => p.n && p.body?.root.visible).map(p => ({ n: p.n, tall: p.body.tall, name: p.name, shown: () => p.body.root.visible })), ...extras.targets(), ...(mates?.targets() ?? []), ...pets()];
const sights = new Aim(), cross = makeCrosshair($('#hud')), open = () => { if (homes.inside) return () => true; const near = solids.houses.filter(h => Math.hypot(h.x - s.x, h.z - s.z) < 55).map(h => [h, world.hill.at(h.x, h.z)]), you = { x: s.x, y: s.y + tall() * 0.9, z: s.z }; return n => !near.some(([h, base]) => shuts(h, you, n, base)); }, woods = { x: 1e9, z: 0, list: [] }, grown = () => { if (Math.hypot(s.x - woods.x, s.z - woods.z) > 5) Object.assign(woods, { x: s.x, z: s.z, list: treesNear(W.trees, s, (x, z) => world.hill.at(x, z)) }); return woods.list; }, range = () => homes.inside ? { reach: 3.4, floor: () => s.y, roof: s.y + 2.75 } : { floor: (x, z) => world.hill.at(x, z), trees: grown() }, tall = () => small() ? 1.02 : 1.72; let press = null; // press: what is held down to aim, and since when
function aimOn() { if (mates?.frozen || paused || mode === 'menu' || kind !== 'walk' || sights.on) return false; if (ball()) return false; if (held) { toast('Put the cat down first', 1400); return false; } laser.load(); s.act = null; sights.start(s, facing(), targets(), open()); sound.tone([620, 930], 0.03, 'triangle', 0.05); hint('aim', touch ? 'Slide to aim. Let go to shoot.' : 'Move the mouse to aim, click or let go of X to shoot. The wheel zooms.'); return true; }
function aimOff() { if (!sights.on) return; sights.stop(); s.v = 0; view.pitch = 0; if (document.pointerLockElement) document.exitPointerLock(); }
// Hold to aim, let go to shoot; a quick press shoots at once at whoever you are facing
function pressAim(how) { if (press || paused || mode === 'menu') return; press = { how, t: 0 }; }
function letAim(how, fire = true) { if (press?.how !== how) return; const aimed = sights.on; press = null; if (fire) aimed ? aimedShot() : shoot(); aimOff(); }
function aimedShot() {
  if (paused || !sights.on || !sights.eye || !blaster.ready) return false; const { target, end } = sights.shot(s, targets(), open(), range()), m = laser.muzzle(s, s.h, small()); blaster.fire({ ...m }, end, target, laser.tone); mates?.shot(m, end, target, shared?.idOf(target?.n)); laser.flash(m, small() ? 0.16 : 0.24, 0.09); laser.kick(); sound.zap(); flock.scare(s.x, s.z, 30); sights.tilt = Math.min(UP, sights.tilt + 0.006); return true;
}
const fit = e => { homes.camera(head.set(s.x, s.y + tall() * 0.93, s.z), fitted.set(e.x, e.y, e.z)); return { x: fitted.x, y: fitted.y, z: fitted.z }; }, fitted = new THREE.Vector3();
function aiming(dt) {
  if (press && !ball() && !sights.on && dt && (press.t += dt) > 0.17 && !aimOn()) press = null; if (sights.on && (kind !== 'walk' || held || mode === 'menu')) { press = null; aimOff(); }
  const now = sights.step(dt, s, { tall: tall(), thin: innerHeight > innerWidth, first: cam === 2, fit: homes.room >= 0 ? fit : undefined }, sights.on ? targets() : [], sights.on ? open() : null, range()); if (now && awake(now.n)) sound.tone([1250], 0.02, 'sine', 0.045); if (sights.on) { camH = s.h = sights.h; view.yaw = 0; blaster.out = Math.max(blaster.out, 0.6); const e = sights.end, y = s.y + tall() * 0.82; blaster.pitch = Math.atan2(e.y - y, Math.hypot(e.x - s.x, e.z - s.z) || 1); }
  s.stance = sights.on ? sights.zoom >= 3 ? 'snipe' : 'shoot' : kind === 'walk' && !held && blaster.out > 0 ? 'shoot' : undefined; // everybody stands braced (src/gunhold.js), and the grown-up kneels when zoomed in close
  if (document.body.classList.contains('aiming') !== sights.on) { document.body.classList.toggle('aiming', sights.on); $('#fire span').textContent = sights.on && touch ? 'Let go to shoot' : 'Laser'; }
}
function shoot(from = null, dir = null, only = false) { // from, dir: the line of sight through the place you clicked. only: not unless somebody stands there
  if (mates?.frozen) return false; if (ball()) return !only && throwBall(); if (sights.on) return aimedShot(); if (paused || kind !== 'walk' || !blaster.ready) return false; laser.load(); if (held) { if (!only) toast('Put the cat down first', 1400); return false; }
  const free = open(), t = dir ? under(from, dir, s, targets(), free) : ahead(s, facing(), targets(), free); if (only && !t) return false; const kid = small(), high = s.y + (kid ? 0.72 : 1.42); let end;
  if (t) end = { x: t.n.x, y: (t.n.y ?? 0) + t.tall * 0.66, z: t.n.z }; else { const h = dir ? headingOf(dir.x, dir.z) : facing(), slope = dir ? dir.y / Math.max(0.05, Math.hypot(dir.x, dir.z)) : 0; end = farEnd(dir ? from : { x: s.x, y: high, z: s.z }, h, free, { slope, ...range() }); }
  /* you turn, the view stays */ const look = facing(); s.h = headingOf(end.x - s.x, end.z - s.z); camH = s.h; view.yaw = angleDiff(look, s.h); s.act = null; const flat = Math.hypot(end.x - s.x, end.z - s.z) || 1, aim = () => laser.hold(true, bike, s, kid, Math.atan2(end.y - high, flat), 1, camera, cam === 2); aim(); const m = laser.muzzle(s, s.h, kid);
  blaster.fire({ ...m }, end, t, laser.tone); mates?.shot(m, end, t, shared?.idOf(t?.n)); laser.flash(m, kid ? 0.3 : 0.42, 0.11); laser.kick(); sound.zap(); flock.scare(s.x, s.z, 30); return true;
}
function shots(dt) {
  if (dt) { const { hits, awake: up } = blaster.step(dt); for (const h of hits) { if (h.target) h.target.n.spark = h.tone; laser.flash(h, h.target ? 0.65 : 0.35, h.target ? 0.22 : 0.12, h.tone); if (h.target) cross.hit(); if (h.target) sound.crackle(Math.min(1, 9 / Math.max(3, Math.hypot(h.x - camera.position.x, h.z - camera.position.z)))); } for (const t of up) if (t.pet && t.shown()) sound.meow(0.2, 0.9); else if (!t.wild) t.n.act = { t: 0, len: 2.8, say: ['Huh? What happened?', 'Aduh, my head…', 'Eh? Where was I?', 'Alamak!'][Math.floor(Math.random() * 4)] }; }
  const posing = kind === 'walk' && !held && !(blaster.out > 0) && ['shoot', 'snipe'].includes(s.move?.id); if (posing) laser.load(); const on = posing || kind === 'walk' && !held && blaster.out > 0; if (on || laser.out > 0.005) laser.hold(on, bike.bones && kind === 'walk' ? bike : { bones: { armR: {}, foreR: {}, armL: {}, foreL: {} } }, s, small(), posing ? 0 : blaster.pitch, dt, camera, cam === 2 || kind !== 'walk'); laser.sight(sights.end, sights.on ? sights.near : 0, sights.eye); laser.draw(blaster, dt, camera, sight);
}
let pace = ON_FOOT[saved.pace] ? saved.pace : 'walk', running = false; // on foot: the pace you chose, and Shift held down
const spec = () => kind === 'bike' ? BIKES[motos.ridden.kind].ride : kind === 'walk' ? ON_FOOT[running ? 'run' : pace] : SPECS[kind], folk = () => (homes.inside ? hosts() : everybody).filter(p => awake(p.n)), hosts = () => everybody.filter(p => p.m && !p.m.bed && p.home.h === homes.here && Math.abs(p.m.y - s.y) < 1).map(p => ({ name: p.name, n: p.m }));
let mode = 'menu', paused = false, cam = 0, { hour, day: today } = worldClock(), lamps = 'day', // the clock is the same for everybody, see day.js
  s = newRide(0, 0, 0), lastRoad = null;
let toastLeft = 0; const toast = (m, ms = 2200, warn = false) => { const e = $('#toast'); e.textContent = m; e.classList.toggle('warn', warn); e.classList.add('on'); toastLeft = ms / 1000; }; // counted in frames you saw, so a slow start cannot swallow it
const hint = (id, text) => { if (!saved.hints?.includes(id)) { save({ hints: [...(saved.hints ?? []), id] }); toast(text, 5200); return true; } }; // each one is shown once
const leftOf = (x, z, h, road) => { const [rx, rz] = right(h), o = road && !road.o ? road.w / 4 : 0; return [x - rx * o, z - rz * o]; };
const placeAt = (x, z, h) => { const n = roads.nearest(x, z, 30); s = newRide(...leftOf(x, z, h, n?.road), h); camH = h; view.yaw = view.pitch = 0; };
let camH = 0;
const atGrove = () => { const a = -1.8 * Math.random(), [rx, rz] = right(IN.h); placeAt(IN.x + rx * a, IN.z + rz * a, IN.h); }; // a little apart, so that two who come in together do not stand in each other
function toRoad() {
  const n = openRoads.nearest(s.x, s.z, 400) ?? lastRoad; if (!n) return atGrove();
  let h = n.h; if (!n.road.o && Math.cos(angleDiff(s.h, h)) < 0) h += Math.PI; placeAt(n.x, n.z, h);
}
// Where you are is kept while you play, so that after a refresh you go on from there.
const nearby = (() => { try { return sessionStorage; } catch { return null; } })(); // of this tab only
function remember() {
  if (mode === 'menu' || !account || !nearby) return; const on = kind === 'car' ? cars.driven : kind === 'bike' ? motos.ridden : null, list = (all, at) => all.filter(c => c !== on).map(c => ({ i: c.i, model: c.kind, ...at(c) }));
  keep(nearby, { name: account.name, kind, i: on?.i, model: on?.kind, at: s, camH, yaw: view.yaw, pitch: view.pitch, cam, parked, home: homes.kept, cars: list([...leftCars.keys()], c => leftCars.get(c)), bikes: list(motos.all.filter(b => b.moved && !b.by), b => ({ ...b, model: b.kind, y: b.y ?? world.hill.at(b.x, b.z) })) });
}
addEventListener('pagehide', remember);
function goBack(o) { // false: there is no way back to it
  if (solids.inWater(o.at.x, o.at.z)) return false; const same = (all, c) => all[c.i]?.kind === c.model ? all[c.i] : null, put = p => { s = Object.assign(newRide(p.x, p.z, p.h), { y: p.y }); };
  for (const p of o.cars) { const c = same(cars.all, p); if (!c?.mine) continue; cars.take(c); world.carpark.take(c.i); s = Object.assign(newRide(p.x, p.z, p.h), p); leaveCar(); }
  for (const p of o.bikes) { const b = same(motos.all, p); if (b) { motos.take(b); motos.put(b, p); } } garage.refresh();
  const car = o.kind === 'car' && who === 'adult' ? same(cars.all, o) : null, bike0 = o.kind === 'bike' ? same(motos.all, o) : null, moto = bike0?.cycle || who === 'adult' ? bike0 : null;
  if (car) { leftCars.delete(car); cars.take(car); world.carpark.take(car.i); } else if (moto) { motos.take(moto); garage.refresh(); }
  if (o.home) homes.again(o.home); put(o.at); if (o.parked) leave(chosen, o.parked);
  if (car) { kind = 'car'; s.long = car.d; const set = () => { if (kind === 'car' && cars.driven === car) build('car').set(car.kind); }; set(); world.carpark.ready.then(set); } else if (moto) { kind = 'bike'; build('bike').set(bikeWord(moto.i, tooYoung())); } else if (o.parked || ['walk', 'car', 'bike'].includes(o.kind)) { kind = 'walk'; settle(s); } // its shape may still be on its way
  stand(); camH = o.camH; view.yaw = o.yaw; view.pitch = o.pitch; cam = o.cam; return true;
}
function ride(back = null) {
  if (kind === 'car') { stand(); leaveCar(); } else if (kind === 'bike') { stand(); leaveBike(); }
  kind = chosen; who = PERSON[kind] ?? 'kid'; parked = null; build(who === 'adult' ? who : 'walk'); mode = 'free'; paused = false; balls.forget(); const there = back && goBack(back); if (there) rules.skip(); else atGrove(); if (there) toast('Welcome back', 1800); else if (!hint('ride', touch ? 'Hold Go. Slide your left thumb to steer.' : 'W to go, A and D to steer. Drag to look around.')) toast('Welcome to The Grove', 3000);
  useBike(); if (!shared?.on) settleIn();
  sound.start(); resume(); rules.show();
}
function settleIn() { // everybody takes their place: the guard at the gate, the sweeper along your way, the others about the streets
  for (const p of passers) if (!p.pace) p.post = postOf(p.name, W, ground);
  blaster.clear(); extras.jump(); town.jump(hour, today, s, s.h, true); if (wants(her.name, hour, today) === 'out') { her.n = appear(newCompany(), s, s.h, ground, true); her.phase = 'out'; }
}
const hintWalk = () => hint('walk', touch ? 'Slide your left thumb to walk. Tap Walk to jog or run.' : 'W to walk, A and D to turn. Q changes pace, hold Shift to run.');
function openLobby() { mode = 'menu'; forget(nearby); if (kind === 'car' || kind === 'bike') { stand(); kind === 'car' ? leaveCar() : leaveBike(); kind = chosen; } openMenu(); lobby.resize(); }
const resume = () => { paused = false; document.body.classList.remove('menu', 'lobby'); lobby.active(false); document.activeElement?.blur?.(); };
function openMenu(title = 'Paused', lead) {
  if (bigMap.isOpen) bigMap.close();
  press = null; aimOff(); sights.near = 0; paused = true; moves.open(false); for (const k in keys) keys[k] = false; fingers.clear(); pressed(); letGo(); const inLobby = mode === 'menu', b = document.body.classList; b.add('menu'); b.toggle('lobby', inLobby); lobby.active(inLobby); $('#resume').hidden = $('#change').hidden = inLobby; $('#free').hidden = !inLobby; showChanges(); panel.scrollTop = 0;
  $('h1').textContent = inLobby ? 'The Grove\nSetia Eco Garden' : title; $('#lead').textContent = inLobby ? 'Pick Father or Son, or create your own character.' : lead ?? $('#street').textContent;
  $('#resume').textContent = kind === 'walk' ? 'Keep walking' : 'Keep riding'; if (!inLobby) $('#resume').focus({ preventScroll: true });
}

// ---- moves and expressions ----
let mood; const feel = id => { mood = mood === id ? undefined : id; moves.show(); }; // the expression you chose; none: it follows what you do
const moves = (() => { // the moves and expressions of whoever you are, beside the game
  const box = $('#moves'), knob = $('#movesbtn'), name = q => q.label ?? q.name; let drawn = {}, on = false;
  const group = (title, list, attr, click) => { const f = document.createElement('fieldset'), l = document.createElement('legend'), d = document.createElement('div'); l.textContent = title; f.append(l, d); for (const q of list) { const b = document.createElement('button'); b.type = 'button'; b.dataset[attr] = q.id; b.textContent = name(q); b.addEventListener('click', () => { click(q.id); b.blur(); }); d.append(b); } return f; };
  const fill = (where, kit, ride, key, play, face) => { if (drawn[key] === (kit && kit.MOVES) && drawn[key + 'r'] === ride) return; drawn[key] = kit && kit.MOVES; drawn[key + 'r'] = ride; where.replaceChildren(); if (!kit) return; const list = kit.MOVES.filter(m => onFoot(m) !== ride && !m.unlisted); if (list.length) where.append(group('Moves', list, 'move', play)); if (kit.FACES?.length) where.append(group('Expressions', kit.FACES, 'face', face)); };
  const mark = (where, m, f) => { for (const b of where.querySelectorAll('button')) { const v = String(b.dataset.move ? b.dataset.move === m : b.dataset.face === f); if (b.getAttribute('aria-pressed') !== v) b.setAttribute('aria-pressed', v); } };
  const turn = v => { if (kind !== 'car' && cam !== 2 && Math.abs(s.v) < 0.3) { view.yaw = v; view.pitch = 0; view.rest = 0; } }; // to see your own face
  return { get on() { return on; },
    open(v = !on) { if (v && !bike.kit) return; if (v === on) return; on = v; box.hidden = !on; document.body.classList.toggle('choosing', on); if (!on) camera.clearViewOffset(); knob.setAttribute('aria-expanded', on); turn(on ? 2.65 : 0); this.show(); },
    show() { if (mode === 'menu') return; if (knob.hidden !== !bike.kit) knob.hidden = !bike.kit; if (on && !bike.kit) this.open(false); if (!on) return; view.rest = Math.min(view.rest, 0); fill(box, bike.kit, kind !== 'walk', 'game', id => { if (s.move?.still || held || sights.on) return; if (s.move?.id === id && !s.move.auto) end(s); else begin(s, bike.kit, id); }, feel); mark(box, s.move?.id, mood); } };
})();

// ---- playing together ----
const online = SERVER && makeOnline(SERVER, {
  state(v) { players?.show(); if (v === 'on') lostFor = 0; if (['name', 'twice', 'full', 'refused', 'old'].includes(v)) turnedAway(v); }, come(name) { toast(`${name} is here`); players?.show(); }, go(name) { toast(`${name} has left`); players?.show(); },
  clock(m) { if (!m) return; rate = m.pace ?? PACE; const was = hour; hour = m.hour; today = m.day; if (Math.abs(was - hour) > 0.02) light(); }, world: m => shared?.world(m), ball(m) { const b = ball(); if (!b) return; if (m.no) { balls.lose(b); toast('Somebody else has that ball', 1400); } else if (b.shot.state === 'wind') b.shot.plan = { goes: m.goes, a: m.a }; },
  again: () => play?.again(), ...Object.fromEntries(['story', 'where', 'talk', 'scene'].map(k => [k, m => play?.on[k](m)])),
  ...Object.fromEntries(['say', 'said', 'shot', 'hit', 'five', 'tag', 'tagend'].map(k => [k, (...a) => mates?.on[k](...a)])),
}); let players = null, mates = null, shared = null, play = null, lostFor = 0, rate = PACE; // rate: how fast the clock runs, which is slower during a story
const cast = makeCast(scene, { onNew(m) { m.setSky?.(...shine); m.setLight?.(lamps); } });
const voice = { meow: (n, k, much, i) => k.d < 30 && sound.meow(0.2 * Math.min(1, 6 / Math.max(1, k.d)), cats[i]?.pitch ?? 1), caw: (n, k, much, i) => flock.birds[i] && caw(flock.birds[i]), horn: (n, k) => sound.beep(1 / Math.max(1, k.c / 14)), howl: (n, k, much, i) => sound.howl(Math.max(0.05, 1 / Math.max(1, k.c / 20)) * (homes.inside ? 0.3 : 1), 0.86 + i * 0.12) }; // what is heard from those who live here
shared = online && makeShared({ everybody, balls, cats, flock, extras, homes, blaster, cast, get you() { return s; }, get held() { return held; }, lost() { held = null; },
  holder: id => { const p = online.people.get(id); return p?.here && p.at && [p.at, p.at.kind === 'walk' || p.at.kind === 'kid' ? 'kid' : 'adult']; }, greeted(p) { if (kind === 'walk' && !s.act && Math.hypot(p.n.x - s.x, p.n.z - s.z) < 14 && Math.random() < 0.5) reply = 1.1; },
  hear(what, x, z, much, i) { if (what === 'in' || what === 'out') return i === online.id && scored(what, much); if (i === online.id && ['bounce', 'rim', 'net', 'pass'].includes(what) && balls.all.some(b => b.mine)) return; /* your own ball is heard at once */ const k = { d: Math.hypot(x - s.x, z - s.z), c: Math.hypot(x - camera.position.x, z - camera.position.z) }; if (voice[what]) return voice[what](null, k, much, i); const v = much / Math.max(1, k.c / 6); if (v > 0.12) sound.ball(what, v); } }, () => online.id);
// Everybody is in the one world while the server answers. Without it the same people move about by themselves, and only you see them.
function company(dt) {
  if (!online || mode === 'menu' && !shared.on) return; const up = online.state === 'on' && shared.heard; if (up && !shared.on) { if (held) held = null; balls.forget(); shared.begin(); } if (shared.on && online.state !== 'on' && performance.now() - (lostFor ||= performance.now()) > 8000) { shared.end(); play.off(); rate = PACE; balls.forget(); held = null; for (const c of cats) c.by = 0; settleIn(); toast('The connection is lost. You are playing alone for now.', 4000); } if (shared.on) shared.step(dt);
}
others = online && makeOthers(scene, { make: k => k === 'car' ? makeCar(world.carpark) : k === 'bike' ? makeMotor(motos, true) : k === 'adult' || k === 'walk' ? makeWalker(k === 'walk' ? 'kid' : k, true) : makeScooter(k, 0, renderer, true), onNew(m) { m.setSky(...shine); m.setLight(lamps); }, label: p => mates.label(p), hold(p, m, q, dt) { handling(p, m, q); if (!p.zap) laser.other(m, q, dt); if (m.bones?.armL && cats.some(c => c.by === p.id)) cradle(m.bones, q.kind === 'walk' ? 'kid' : 'adult'); } });
if (online) mates = makeMates($, online, others, { get you() { return s; }, get tall() { return kind === 'walk' ? tall() : 1.6; }, toast, sound, blaster, laser, stop() { press = null; aimOff(); end(s); s.act = null; blaster.out = 0; }, changed: () => players?.show(), letGo: () => quiet(),
  place({ x, z, h }) { const { long } = s; if (kind === 'walk') { s = newRide(x, z, h); camH = h; view.yaw = view.pitch = 0; } else placeAt(x, z, h); if (long) s.long = long; stand(); } });
if (online) play = makeStoryPlay($, online, { get you() { return s; }, get facing() { return facing(); }, get afoot() { return kind === 'walk'; }, get inside() { return !!homes.inside; }, get free() { return mode !== 'menu' && !paused && !rules.isOpen && !bigMap.isOpen && !players.isOpen && !naming.open && !mates.typing && !maker.isOpen && !document.body.classList.contains('back'); }, nodeOf: id => id[0] === 'z' ? cast.get(id) : everybody.find(p => p.code === id)?.n ?? null,
  toast, sound, scene, cast, letGo: () => { press = null; aimOff(); moves.open(false); quiet(); }, blink: () => world.blink(), ground: (x, z) => world.hill.at(x, z), zap(a, b) { const [p, q] = [a, b].map(([x, y, z]) => ({ x, y, z })); blaster.show(p, { ...q, wall: true }, laser.spend()); laser.flash(p, 0.35, 0.1); sound.zap(); } });
const quiet = () => { for (const k in keys) keys[k] = false; fingers.clear(); pressed(); letGo(); };
const rode = new Map(); // player: the bike they ride, which is then not where it stood, and stands where they get off
function theirBikes(people) {
  for (const [id, r] of rode) { const p = people.get(id), q = p?.here && p.at?.kind === 'bike' ? readBike(p.at.car) : null; if (q?.i === r.b.i) { r.at = { x: p.at.x, z: p.at.z, h: p.at.h, y: p.at.y }; continue; } rode.delete(id); if (r.b.by === id) { motos.put(r.b, r.at); garage.refresh(); } }
  for (const [id, p] of people) { const q = p.here && p.at?.kind === 'bike' ? readBike(p.at.car) : null, b = q && motos.all[q.i]; if (!b || rode.has(id) || b.by) continue; motos.take(b, id); rode.set(id, { b, at: { x: p.at.x, z: p.at.z, h: p.at.h, y: p.at.y } }); garage.refresh(); }
}
const meet = dt => { mates.step(mode !== 'menu'); online.tell(mode === 'menu' ? null : encode(s, { now: performance.now(), kind: body(), paint, car: kind === 'car' ? cars.driven?.kind : kind === 'bike' ? bikeWord(motos.ridden.i, who !== 'adult') : 0, facing: facing(), indoors: homes.inside, gun: kind === 'walk' && !held && blaster.out > 0 ? s.stance === 'snipe' ? 2 : 1 : 0, pitch: blaster.pitch })); theirBikes(online.people); if (mode !== 'menu') others.update(online.people, performance.now(), dt, camera, sight); };

const rules = makeRules($, { letGo: () => { for (const k in keys) keys[k] = false; fingers.clear(); pressed(); letGo(); } });

// ---- controls ----
const keys = { left: false, right: false, gas: false, brake: false }, MAP = { KeyW: 'gas', ArrowUp: 'gas', KeyS: 'brake', ArrowDown: 'brake', Space: 'brake', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right' };
const isIn = name => { const p = everybody.find(p => p.name === name); return p ? p.phase === 'home' : wants(name, hour, today) === 'home'; };
function light() { const l = world.setTime(hour, today).night > 0.6 ? 'night' : 'day'; if (l !== lamps) { lamps = l; for (const b of [...Object.values(bikes), ...others?.all ?? []]) b.setLight(l); } }
let shownTime = ''; function showTime() { const t = clockText(hour); if (t === shownTime) return; shownTime = t; $('#clock span').textContent = t; if (Math.floor(hour * 60) % 5 === 0) homes.lighting(h => lightsOf(h, hour, isIn)); }
function setTime(t) { hour = wrap(t); light(); showTime(); if (mode !== 'menu' && !shared?.on) { blaster.clear(); town.jump(hour, today, s, facing()); extras.jump(); } homes.lighting(h => lightsOf(h, hour, isIn)); } // only for trying things out
let ticks = 0; function passTime(dt) { hour += dt * rate; if (hour >= 24) { hour -= 24; today++; } if (++ticks % 6 === 0) light(); showTime(); }
const talkNow = o => { const q = play?.offer; return q && (!o || !q.heard) ? q : null; }; // somebody of the story who is beside you comes before a gate, until you have heard them
const DO = { pause: () => openMenu(), story: () => { if (!paused) play?.open(); }, act: () => { const o = homes.offer(s, kind === 'walk'); if (play?.talking) return play.next(); if (talkNow(o)) return play.ask(); if (!o) return; o.use(); o.kind === 'switch' ? sound.tone([o.on ? 1500 : 1100], 0.012, 'square', 0.05) : sound.thud(o.kind === 'gate' ? 1.6 : 1); if (o.kind === 'gate' && o.on && kind !== 'walk') toast(touch ? 'Get off to go inside' : 'Press F to get off and go inside'); }, cam: () => { cam = (cam + 1) % 3; }, hop, reset: () => { toRoad(); if (kind === 'walk' && parked) { stand(); const [rx, rz] = right(s.h), p = newRide(s.x - rx * 1.2, s.z - rz * 1.2, s.h), me = s; s = p; stand(); s = me; leave(parked.kind, p); } }, horn: () => { if (paused) return; if (kind === 'walk') return DO.hi(); flock.scare(s.x, s.z, 38); sound.horn(kind !== 'kid' && !cycling()); answer(14, true); },
  jump: () => { if (!paused && !held && !ball() && !sights.on && !s.move?.still && s.move?.id !== 'jump' && begin(s, bike.kit, 'jump')) sound.thud(0.25); }, crouch: () => { if (paused || held || ball() || sights.on) return; const id = kind === 'walk' ? 'crouch' : 'peek'; if (s.move?.id === id) end(s); else begin(s, bike.kit, id); }, moves: () => { if (!paused) moves.open(); }, map: () => { if (!paused) bigMap.open(); },
  cat: () => { if (paused || kind !== 'walk' || grab) return; if (ball() || !held && !close && ballHere()) return ball()?.shot.state === 'wind' ? null : handle(); if (held) { if (homes.inside) return toast('Put the cat down outside', 1600); putDown(); return sound.thud(0.3); } if (!close) return; grab = { c: close, left: begin(s, bike.kit, 'pick') ? 0.55 : 0 }; if (!grab.left) take(); },
  fire: () => shoot(),
  tag: () => { if (!paused && held && names.may) naming.ask(coatOf(held)); },
  hi: () => { if (paused || kind !== 'walk' || s.act) return; const a = greeting(folk(), s, Math.random, { time: partOf(hour) }); answer(a.high ? HEAR : 12); mates?.wave(); }, pace: () => { if (kind !== 'walk') return; pace = NEXT[pace]; save({ pace }); showPace(); } };
const answer = (reach, horn = false) => { if (shared?.on && !homes.inside) online.hi(reach, horn); else social.answer(folk(), s, reach, { time: partOf(hour), clear: homes.inside ? null : clear }); }; // whoever is near says something back
let grab = null; function take() { const { c } = grab; grab = null; if (kind !== 'walk' || held || homes.inside || !awake(c.n) || c.by || Math.hypot(c.n.x - s.x, c.n.z - s.z) > 2) return; if (s.move?.id === 'pick') end(s); held = c; if (shared?.on) online.cat(cats.indexOf(c), true); carry(held.n, s, holder()); sound.meow(0.22, held.pitch); if (!names.of(coatOf(held)) && names.may) hint('cat', touch ? 'Tap Name it to give this cat a name.' : 'Press T to give this cat a name.'); } // you bend down first
const showPace = () => { const p = running ? 'run' : pace; if ($('#pace').dataset.pace === p) return; $('#pace').dataset.pace = p; $('#pace span').textContent = { walk: 'Walk', jog: 'Jog', run: 'Run' }[p]; }; showPace();
const naming = makeNaming($, names, { say: t => toast(t, 1800), letGo() { for (const k in keys) keys[k] = false; fingers.clear(); pressed(); letGo(); } });
if (online) { players = makePlayers($, online, { letGo: quiet, mates }); $('#talkkey').hidden = false; for (const k of ['act', 'hop', 'jump', 'crouch', 'cat', 'fire', 'hi', 'horn', 'reset']) { const f = DO[k]; DO[k] = () => { if (!mates.frozen) f(); }; } DO.talk = () => mates.open(); }
// ---- your username, and starting ----
const registry = online && accountsAt(SERVER); let account = saved.account?.key ? saved.account : null, starting = false, choosing = false; // { name, key, left: changes of character, who: the one you play as }; choosing: a returning player has asked for another character
const ME = () => mine ? 'me:' + write(own) : chosen === 'rt5' ? 'dad' : 'son', CALLED = { dad: 'Father', son: 'Son' }, changing = () => !!(account?.who && account.who !== ME());
const setAccount = a => { account = a; save({ account: a ?? undefined }); showChanges(); };
function wearKept() { // the character that goes with the username, also on a new device
  const w = account?.who; if (!w || w === ME()) return; if (w.startsWith('me:')) { const look = read(w.slice(3)); if (!look) return; own = look; save({ look: w.slice(3) }); pick('rt5', true); showMine(); } else pick(w === 'dad' ? 'rt5' : 'kid');
}
// Somebody who has played before is not asked who to be: the menu greets them, and the characters are one press away.
const known = () => !!online && !!account?.who && mode === 'menu', returning = () => known() && !choosing && !changing();
function hello() {
  const on = returning(), left = account?.left ?? 0, who = CALLED[account?.who] ?? 'your own character', img = $('#hello img'), cv = $('#hello canvas'); document.body.classList.toggle('returning', on); $('#hello').hidden = !on;
  $('#as').hidden = !online || !account || mode !== 'menu' || known(); $('#other').hidden = !on || !left; $('#other').textContent = `Change character (${left} left)`; $('#notme').hidden = !on; $('#keep').hidden = on || !known(); $('#keep').textContent = `Stay as ${who}`; $('#have').hidden = !online || !!account || mode !== 'menu'; if (!starting) $('#free span').textContent = on ? 'Continue' : 'Start'; if (!on) return;
  $('#helloname span').textContent = account.name; $('#helloas').textContent = `Playing as ${who}`; img.hidden = mine; cv.hidden = !mine; if (mine) lobby.portrait(cv, own); else { const src = $(`[data-who=${ME()}] img`).getAttribute('src'); if (img.getAttribute('src') !== src) img.src = src; }
}
const choose = on => { choosing = on; if (!on) wearKept(); showChanges(); panel.scrollTop = 0; (on ? $('#picker [aria-pressed=true]') : $('#free')).focus({ preventScroll: true }); };
function showChanges() {
  const left = account?.left ?? 3, inLobby = mode === 'menu', spent = !!account?.who && !left, b = $('#change'), note = $('#changenote'); b.querySelector('small').textContent = online ? `(${left}x left)` : ''; b.disabled = !!online && spent;
  hello(); $('#asname').textContent = account?.name ?? ''; for (const c of document.querySelectorAll('[data-who]')) c.disabled = !!online && spent && !(account.who === c.dataset.who || account.who.startsWith('me:') && c.dataset.who === 'me'); $('#edit').disabled = !!online && spent;
  const t = !online || !account?.who || !inLobby ? '' : spent ? 'You have used all 3 character changes.' : changing() ? `Starting as ${mine ? 'your own character' : CALLED[ME()]} uses 1 of your ${left} ${left === 1 ? 'change' : 'changes'}.` : ''; note.textContent = t; note.hidden = !t;
}
async function again() { // the page was refreshed while you played: no start page, straight on from where you were
  const b = document.body.classList, o = b.contains('back') && account?.who && !changing() ? recall(nearby, account.name) : null; if (!o) return b.remove('back');
  try { ride(o); online.join(account); } catch (e) { console.error(e); forget(nearby); openLobby(); } await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); b.remove('back');
  const loud = () => { sound.start(); for (const t of ['pointerdown', 'keydown']) removeEventListener(t, loud, true); }; for (const t of ['pointerdown', 'keydown']) addEventListener(t, loud, true); // a page makes no sound before you touch it
}
async function start() { // the one button: into the world, where everybody is
  if (starting) return; sound.start(); if (!online) return ride(); if (!account) return panelOf.open('name');
  if (account.who !== ME()) { starting = true; const b = $('#free'), text = b.querySelector('span'); b.disabled = true; text.textContent = 'Starting…'; const r = await registry.change(account.name, account.key, ME()); starting = false; b.disabled = false; showChanges();
    if (r.ok) setAccount({ ...account, left: r.left, who: r.who }); else if (r.why === 'wrong') { setAccount(null); return panelOf.open('enter', 'Please enter your password again.'); } else if (r.why === 'none') { await refresh(); return; } else if (account.who) { wearKept(); return toast('The game server does not answer, so your character stays the same. Try again.', 4000); } }
  choosing = false; ride(); if (['off', 'name', 'twice', 'full', 'refused', 'old'].includes(online.state)) online.join(account);
}
const panelOf = online && makeAccount($, registry, { enter(a, back) { setAccount({ name: a.name, key: a.key, left: a.left, who: a.who }); if (back) { online.leave(); wearKept(); } start(); }, alone: () => ride() });
async function refresh() { if (!online || !account) return; const r = await registry.see(account.name, account.key); if (r.ok) { setAccount({ ...account, name: r.name, left: r.left, who: r.who }); wearKept(); } else if (r.why === 'wrong') setAccount(null); }
if (online) { panelOf.kept = a => setAccount({ name: a.name, key: a.key, left: a.left, who: a.who }); for (const b of ['#switch', '#notme', '#have']) $(b).addEventListener('click', () => panelOf.open('enter')); $('#other').addEventListener('click', () => choose(true)); $('#keep').addEventListener('click', () => choose(false)); }
function turnedAway(why) { players?.show(); if (why === 'name') { setAccount(null); if (mode !== 'menu') openLobby(); return panelOf.open('enter', 'Please enter your password again.'); } toast({ twice: 'You are now playing on another device or page.', full: 'The Grove is full. You are playing alone for now.', old: 'There is a new version of the game. Reload the page.' }[why] ?? 'The game server did not let you in. Reload the page.', 6000); if (shared.on) { shared.end(); settleIn(); } }
addEventListener('keydown', e => {
  if (mates?.typing) return;
  if (players?.isOpen) { if (e.code === 'Escape') players.close(); return; }
  if (panelOf?.isOpen) return;
  if (bigMap.isOpen) return bigMap.key(e);
  if (rules.isOpen) { if (e.code === 'Escape') rules.close(); return; }
  if (play?.typing) return; if (play?.isOpen) { if (e.code === 'Escape' || e.code === 'KeyN' && !e.repeat) play.close(); return; } if (play?.talking && e.code === 'Escape') return play.bye();
  if (naming.open) { if (e.code === 'Escape') naming.close(); return; } // typing a name
  if (e.key === 'Shift') { running = true; showPace(); }
  if (maker.isOpen && e.code === 'Escape') return maker.close();
  if (mode === 'menu') { if (pictured() || e.target.closest?.('button,a,input')) return; const t = { ArrowLeft: [0.15, 0], ArrowRight: [-0.15, 0], ArrowUp: [0, -0.1], ArrowDown: [0, 0.1] }[e.code]; if (t) { lobby.turn(...t); e.preventDefault(); } else if (e.key === '+' || e.key === '=') lobby.zoom(0.8); else if (e.key === '-') lobby.zoom(1.25); return; }
  if (e.code === 'Escape' && moves.on) return moves.open(false);
  if (document.body.classList.contains('menu')) { if (e.code === 'Escape' && mode !== 'menu') resume(); return; }
  if (e.code === 'KeyX') { if (!e.repeat) pressAim('key'); return; }
  if (/^Digit\d$/.test(e.code) && !e.repeat) { const f = bike.kit?.FACES?.[(+e.code[5] + 9) % 10]; if (f) feel(f.id); return; }
  if (MAP[e.code]) { keys[MAP[e.code]] = true; e.preventDefault(); } else if (!e.repeat) { if (e.code === 'KeyT') e.preventDefault(); DO[{ KeyE: 'act', KeyF: 'hop', KeyC: 'cam', KeyR: 'reset', KeyH: 'horn', KeyQ: 'pace', KeyG: 'cat', KeyT: 'tag', KeyJ: 'jump', KeyZ: 'crouch', KeyM: 'map', KeyB: 'moves', KeyN: 'story', Enter: 'talk', Escape: 'pause', KeyP: 'pause' }[e.code]]?.(); }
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
$('#free').addEventListener('click', start);
$('#resume').addEventListener('click', () => { sound.start(); resume(); }); $('#change').addEventListener('click', () => { choosing = true; openLobby(); });
function pictured() { const b = document.body.classList; return b.contains('pictured') && !b.contains('making'); } // the menu shows the front picture, not the 3D square
const pick = (k, my = false) => { // `kid` is the son, `rt5` the father; everybody begins on the scooter. my: the player's own character
  mine = my && !!own; if (mine) k = ofMine(); chosen = kind = k; save({ kind: k, who: mine ? 'me' : undefined }); const son = !mine && k !== 'rt5', now = mine ? 'me' : son ? 'son' : 'dad'; for (const b of document.querySelectorAll('[data-who]')) b.setAttribute('aria-pressed', b.dataset.who === now);
  for (const q in bikes) bikes[q].dress?.(suit(q)); $('#angles [data-view=top]').textContent = mine ? 'Back' : 'Top';
  document.body.classList.toggle('kid', son); document.body.classList.toggle('pictured', !mine); showChanges(); lobby.show(k, paint, mine); moves.show();
};
const mineButton = $('[data-who=me]'), showMine = () => { // the third card: an invitation, or the character with its name
  mineButton.querySelector('b').textContent = own ? 'Your character' : 'Create your own'; mineButton.querySelector('small').textContent = own ? 'The one you made' : 'Male or female, hair, clothes'; mineButton.querySelector('svg').toggleAttribute('hidden', !!own); mineButton.querySelector('canvas').hidden = $('#edit').hidden = !own; $('#edit').setAttribute('aria-label', `Edit ${'your character'}`); if (own) lobby.portrait(mineButton.querySelector('canvas'), own);
}, maker = makeMaker($, lobby, { saved: () => ({ look: own }), done(made) {
  if (made) { own = made.look; save({ look: write(own) }); showMine(); pick('rt5', true); mineButton.focus({ preventScroll: true }); }
  else { if (own) lobby.dress(own); pick(kind, mine); (own ? $('#edit') : mineButton).focus({ preventScroll: true }); }
} });
$('#edit').addEventListener('click', () => maker.open());
for (const b of document.querySelectorAll('[data-who]')) b.addEventListener('click', () => { const now = b.dataset.who; now === 'me' && !own ? maker.open() : pick(now !== 'son' ? 'rt5' : 'kid', now === 'me'); });
for (const v in VIEWS) { const b = document.createElement('button'); b.dataset.view = v; b.textContent = { orbit: 'Orbit', front: 'Front', side: 'Side', top: 'Top' }[v]; b.addEventListener('click', () => lobby.view(v)); $('#angles').append(b); }
lobby.onView = v => { for (const b of $('#angles').querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.view === v); }; $('#closer').addEventListener('click', () => lobby.zoom(0.76)); $('#further').addEventListener('click', () => lobby.zoom(1.3));
const mute = $('#mute'), showMute = () => { mute.querySelector('span').textContent = `Sound ${sound.on ? 'on' : 'off'}`; mute.setAttribute('aria-checked', sound.on); }; mute.addEventListener('click', () => { sound.set(!sound.on); save({ sound: sound.on }); showMute(); }); showMute();
let rated = 0, counted = 0; const badge = $('#badge span'); function overlay(ms) { counted++; if (ms - rated > 700) { if (rated) badge.textContent = `WebGL • ${Math.round(counted * 1000 / (ms - rated))} FPS`; rated = ms; counted = 0; } drawAxes($('#axes'), lobby.where); } // the frame rate is the real one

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
  const dot = (o, tone, size = 11) => { const c = Math.cos(-facing()), q = Math.sin(-facing()), a = (o.x - s.x) * k, b = (o.z - s.z) * k, x = a * c - b * q, y = a * q + b * c + 30, far = Math.max(1, Math.hypot(x, y) / 138); mg.setTransform(1, 0, 0, 1, 160 + x / far, 160 + y / far); mg.beginPath(); mg.arc(0, 0, size, 0, 7); mg.fillStyle = tone; mg.fill(); mg.lineWidth = 4; mg.strokeStyle = '#143a3a'; mg.stroke(); }; const tale = play?.dots() ?? []; if (parked) dot(parked, tale.length ? '#ffffff' : '#ffd23f'); for (const q of tale) dot(q, q.tone, q.small ? 8 : 12); if (bigMap.pin) { const o = bigMap.pin, c = Math.cos(-facing()), q = Math.sin(-facing()), a = (o.x - s.x) * k, b = (o.z - s.z) * k, x = a * c - b * q, y = a * q + b * c + 30, far = Math.max(1, Math.hypot(x, y) / 122), t = pinText(o.no); mg.setTransform(1, 0, 0, 1, 160 + x / far, 160 + y / far); mg.font = '800 30px "Barlow Condensed","Arial Narrow",Arial,sans-serif'; mg.textAlign = 'center'; mg.textBaseline = 'middle'; const w = mg.measureText(t).width + 16; mg.beginPath(); mg.roundRect(-w / 2, -18, w, 36, 10); mg.fillStyle = '#a3202e'; mg.fill(); mg.lineWidth = 3; mg.strokeStyle = '#fff'; mg.stroke(); mg.fillStyle = '#fff'; mg.fillText(t, 0, 1); } if (online) for (const p of online.people.values()) if (p.here && p.at) dot(p.at, mates.isIt(p) ? '#ff5a4d' : '#7fe3ff'); // your parked scooter and your friends, on the rim when they are far away
  mg.setTransform(1, 0, 0, 1, 160, 190); mg.rotate(s.h - facing()); mg.beginPath(); mg.moveTo(0, -17); mg.lineTo(12, 13); mg.lineTo(0, 6); mg.lineTo(-12, 13); mg.closePath(); mg.fillStyle = '#d6322a'; mg.fill(); mg.lineWidth = 3; mg.strokeStyle = '#fff'; mg.stroke();
}

const bigMap = makeBigMap($, W, { letGo: () => { press = null; aimOff(); moves.open(false); quiet(); }, look: () => ({ you: { x: s.x, z: s.z, h: s.h }, scooter: parked, others: online ? [...online.people.values()].filter(p => p.here && p.at).map(p => ({ x: p.at.x, z: p.at.z, name: p.name })) : [], marks: play?.dots() ?? [] }) });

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
  if (cam === 2) { eye.set(s.x - fx * (kid ? 0.05 : 0.1) + Math.cos(s.h) * Math.sin(s.lean) * 1.5, (kid ? 0.88 : kind === 'walk' ? 1.66 : kind === 'car' ? 1.22 : cycling() ? 1.42 : 1.56) * Math.cos(s.lean), s.z - fz * (kid ? 0.05 : 0.1) + Math.sin(s.h) * Math.sin(s.lean) * 1.5); aim.set(eye.x + fx * 10, eye.y - (kid ? 2.2 : 1.7) - view.pitch * 9, eye.z + fz * 10); camera.up.set(Math.cos(s.h) * Math.sin(s.lean * 0.6), 1, Math.sin(s.h) * Math.sin(s.lean * 0.6)); }
  else if (homes.inside) { eye.set(s.x - fx * 1.7, kid ? 1.32 : 1.95, s.z - fz * 1.7); aim.set(s.x + fx * 1.2, kid ? 0.62 : 1.15, s.z + fz * 1.2); camera.up.set(0, 1, 0); }
  else { const d = (cam ? 7.5 : 4.1) * S + v * 0.035, h = (cam ? 3.6 : 2.05) * (kid ? 0.72 : kind === 'car' ? 1.3 : 1); eye.set(s.x - fx * d, h, s.z - fz * d); aim.set(s.x + fx * 5, kid ? 0.6 : 1.0, s.z + fz * 5); camera.up.set(Math.cos(s.h) * Math.sin(s.lean * 0.12), 1, Math.sin(s.h) * Math.sin(s.lean * 0.12)); }
  if (cam !== 2) eye.y += view.pitch * Math.hypot(eye.x - s.x, eye.z - s.z); aim.y += s.y; eye.y = Math.max(eye.y + s.y, world.hill.at(eye.x, eye.z) + 0.5); if (homes.room >= 0 && cam !== 2) { head.set(s.x, s.y + (kid ? 0.95 : 1.6), s.z); homes.camera(head, eye); if (Math.hypot(eye.x - s.x, eye.z - s.z) < 0.42) { bike.person.visible = false; aim.copy(eye).addScaledVector(head.set(fx, -0.15, fz), 3); } } if (world.villa && cam !== 2) cameraUnder(world.villa, s, eye); camera.position.copy(eye); camera.lookAt(aim); camera.fov = (innerHeight > innerWidth ? 74 : 60) + Math.min(14, v * 0.4);
  if (sights.near > 0) { // in over your shoulder, and closer
    const k = sights.near, e = k * k * (3 - 2 * k); if (sights.on) scope.p.set(sights.eye.x, sights.eye.y, sights.eye.z), scope.d.set(Math.sin(sights.h) * Math.cos(sights.tilt), Math.sin(sights.tilt), -Math.cos(sights.h) * Math.cos(sights.tilt)); scope.q.copy(camera.quaternion); camera.position.lerp(scope.p, e); camera.up.set(0, 1, 0); aim.copy(camera.position).add(scope.d); camera.lookAt(aim); camera.quaternion.slerpQuaternions(scope.q, scope.r.copy(camera.quaternion), e); camera.fov = 2 / Math.PI * 180 * Math.atan(Math.tan(camera.fov * Math.PI / 360) / (1 + (sights.zoom - 1) * e));
  }
  if (moves.on) camera.setViewOffset(innerWidth, innerHeight, Math.min(182, innerWidth * 0.24), 0, innerWidth, innerHeight); // you stand beside the list
  camera.updateProjectionMatrix(); camera.updateMatrixWorld(); cross.draw(sights, dt, camera, sights.target && (NAMES[sights.target.name] ?? sights.target.label) || '', sights.target?.n.stun ?? 0);
}
let edgeT = 0, hitT = 0, asked = false, stuck = false; // asked: you want to go somewhere; stuck: something is in the way
const outside = (n, low) => { const G = world.villa; if (!G || Math.abs(n.x - G.x) > 25 || Math.abs(n.z - G.z) > 25) return null; const [u, z] = G.local(n.x, n.z); return floorAt(u, z, n.y, low); }; // the loft, its stairs and the pool of #313
function stand() { // on the ground, tipped the way it slopes
  const floor = homes.floor(s) ?? outside(s, kind === 'walk' && small()); if (floor !== null) { s.y = floor; s.climb = s.tilt = 0; return; }
  const [ax, az] = world.hill.slope(s.x, s.z), [fx, fz] = forward(s.h), [rx, rz] = right(s.h); s.y = world.hill.at(s.x, s.z); s.climb = Math.atan(ax * fx + az * fz); s.tilt = Math.atan(ax * rx + az * rz);
}
function roadway(dt) { if (Math.abs(s.v) > 0.3 && !shared?.on) for (const n of [...everybody.map(p => p.n), ...cats.map(c => c.n), ...extras.near()]) if (n && Math.abs(n.x - s.x) < 14 && Math.abs(n.z - s.z) < 14 && makeWay(n, s, KINDS[cars.driven.kind], dt)) ground.settle(n); }
function sim(dt) {
  const near = roads.nearest(s.x, s.z, 40), surface = near && near.edge < 1.8 ? (near.road.k === 'track' ? 0.8 : 1) : 0.5;
  const held0 = s.move?.still || mates?.frozen, x0 = s.x, z0 = s.z, steady = sights.on && kind === 'walk', p = push(), foot = kind === 'walk' && p.much > 0 && !mates?.frozen; if (steady) sights.walk(s, (keys.right ? 1 : 0) - (keys.left ? 1 : 0) || p.x, (keys.gas ? 1 : 0) - (keys.brake ? 1 : 0) || -p.y, dt); else if (foot) s.h = walkTowards(s.h, facing(), p, dt);
  if (!steady) step(s, held0 ? { gas: 0, brake: s.v > 0.1 ? 1 : 0, steer: 0 } : { gas: keys.gas ? 1 : foot ? p.much : joy.gas, brake: keys.brake ? 1 : joy.brake, steer: (keys.right ? 1 : 0) - (keys.left ? 1 : 0) || (foot ? 0 : steering(p.x)) }, surface, dt, spec()); if (kind === 'car') { clearCar(s); roadway(dt); } else { const r = spec().radius; solids.resolve(s, r, kind === 'walk'); homes.resolve(s, r, kind === 'walk'); if (world.villa) { bumpInto(world.villa, s, r, kind === 'walk'); if (s.y < -0.3) s.v = Math.min(s.v, 1.1); } if (kind !== 'walk') keepOff(s, parked, r); motos.keepOff(s, r); } if (kind === 'walk') keepOff(s, parked, SPECS.walk.radius); if (homes.inside) s.v = Math.min(s.v, 1.5); stand();
  asked = !steady && !held0 && (foot || keys.gas || keys.brake || joy.gas > 0.1 || joy.brake > 0.1); stuck = kind === 'walk' && asked && Math.hypot(s.x - x0, s.z - z0) < 0.25 * dt;
  if (s.hit > 2.5 && hitT <= 0) { sound.thud(s.hit); hitT = 0.4; if (s.hit > (kind === 'walk' ? 3.5 : 3) && !s.move?.still) begin(s, bike.kit, kind === 'walk' ? 'stumble' : 'crash', true); } hitT -= dt; edgeT -= dt;
  if (near && near.edge < 0) lastRoad = near;
  if (solids.inWater(s.x, s.z)) { toast('Splash! Back to the road.'); toRoad(); }
  if (keepToRoads(s, openRoads, zones) && edgeT <= 0) { toast('Stay near the road'); edgeT = 5; }
}
let shown = -1;
function hud(n) {
  { const v = Math.round(Math.abs(s.v) * 3.6); if (v !== shown) $('#speed b').textContent = shown = v; }
  if (n % 4 === 0) { const home = homes.offer(s, kind === 'walk'), o = play?.talking ? null : talkNow(home) ?? home, b = $('#act'); b.hidden = !o; if (o && b.lastChild.textContent !== o.say) b.lastChild.textContent = o.say;
    const back = kind !== 'walk' && s.v < 0.3 ? 'Back' : 'Brake', br = $('#brake'); if (br.textContent !== back) br.textContent = back;
    const h = $('#hop'), t = kind !== 'walk' ? slowEnough(s) && (kind === 'car' ? 'Get out' : 'Get off') : !homes.inside && !held && (canMount(s, parked) || bikeHere() ? 'Get on' : carHere() && 'Get in'); h.hidden = !t; if (t && h.lastChild.textContent !== t) h.lastChild.textContent = t;
    const c = held ?? close, cb = $('#cat'), tb = $('#tag'), ct = ball() ? 'Put down the ball' : c ? (held ? 'Put down ' : 'Pick up ') + nameless(c) : ballHere() && 'Pick up the ball', tt = held && names.may && (names.of(coatOf(held)) ? 'Change name' : 'Name it'); cb.hidden = !ct; tb.hidden = !tt; if (ct && cb.lastChild.textContent !== ct) cb.lastChild.textContent = ct; if (tt && tb.lastChild.textContent !== tt) tb.lastChild.textContent = tt; }
  if (n % 12) return; const r = roads.nearest(s.x, s.z, 40, r => r.n), text = r && r.edge < 1 ? r.road.n : homes.here?.home && homes.room >= 0 ? 'Home of ' + homes.here.home.names.map(n => NAMES[n]).join(', ').replace(/, ([^,]*)$/, ' and $1') : inPolygon(s.x, s.z, W.outline) || Math.hypot(s.x - G.x, s.z - G.z) < 30 ? 'The Grove' : r && r.edge < 6 ? r.road.n : ''; if ($('#street').textContent !== text) $('#street').textContent = text;
}
const size = () => { renderer.setPixelRatio(ratio); renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); lobby.resize(); }; addEventListener('resize', size); size();
let sight = touch ? 90 : 140; // how far away people are drawn
const easier = [() => { sight *= 0.6; }, () => { fx.mirror = false; }, () => { fx.streak = false; world.particles.thin(); }, () => { fx.haze = false; }, () => { world.streetTrees.thin(); world.parkTrees.thin(); }, () => world.scatter.thin(), () => { fx.ao = false; }, () => world.scatter.thin(), () => world.scatter.thin()]; // given up one at a time if the device struggles
if (matchMedia('(prefers-reduced-motion: reduce)').matches) fx.streak = false;
let visit = 0, reply = 0; // you answer a greeting a moment later
function chat(dt) {
  tick(s, dt); const o = { indoors: homes.inside, time: partOf(hour), who: who === 'adult' || kind === 'rt5' ? 'adult' : 'kid', clear }, all = (homes.inside ? hosts() : everybody.filter(p => p.n && p.body)).filter(p => awake(p.n));
  if (!shared?.on || homes.inside) for (const p of social.update(all, s, facing(), dt, o)) if (kind === 'walk' && !s.act && Math.hypot(p.n.x - s.x, p.n.z - s.z) < 14 && Math.random() < 0.6) reply = 1.1;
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
  if (mode === 'menu') { if (online) meet(dt); sound.update(s, false); if (pictured()) return lobby.still(); lobby.render(dt); return overlay(ms); }
  if (n % 60 === 0) remember(); gamepad(dt); company(dt); const alive = shared?.on ? dt : paused ? 0 : dt; if (!paused) { acc += dt; while (acc >= 1 / 120 && !paused) { sim(1 / 120); acc -= 1 / 120; } hud(n); if (n % 2 && !bigMap.isOpen) drawMap(); bigMap.step();
    slow += ((dt > 1 / 42 ? 1 : 0) - slow) * 0.02; if (slow > 0.6 && easier.length) { easier.shift()(); slow = 0; } else if (slow > 0.6 && ratio > 0.75) { ratio = Math.max(0.75, ratio * 0.8); slow = 0; size(); } } // drop resolution if the device struggles
  passTime(dt); if (!paused) chat(dt); play?.step(dt); cast.update(alive, camera, sight, n => homes.floor(n) ?? world.hill.at(n.x, n.z)); const still = n => n.act?.stop && n.act.t > 0 && !homes.inside && !sidestep(n, s);
  const roam = p => { if (still(p.n)) attend(p.n, s, dt, ground); else if (p.company) stroll(p.n, s, facing(), ground, dt, homes.inside); else if (p.pace) onStreet(p.n, p.pace, streets, s, facing(), ground, dt, homes.inside, Math.random, FIT[p.name]); else keepPost(p.n, s, dt, ground, homes.inside); };
  for (const p of everybody) {
    if (!p.body) continue; if (shared?.on) { /* the server moves them */ } else if (!awake(p.n)) p.n.v = 0; else if (!paused && town.step(p, hour, today, s, facing(), dt, homes.inside, roam) && !p.path) for (const o of everybody) if (o !== p && o.n) giveWay(p.n, o.n);
    const { root, mesh } = p.body, m = p.n ?? indoors(p, dt), d = m ? Math.hypot(m.x - camera.position.x, m.z - camera.position.z) : 1e9; root.visible = d < sight; if (p.bed && !m?.bed) getUp(p); if (!root.visible) { if (p.bed) p.bed.cover.visible = false; continue; } mesh.castShadow = d < sight * 0.3; if (p.n) m.y = homes.floor(m) ?? world.hill.at(m.x, m.z); m.bed ? sleep(p, m) : p.body.pose(m, awake(m) ? alive : 0);
  }
  const live = paused ? 0 : dt; s.face = mood; if (live) { const w = kind === 'walk'; if (bike.kit) tickMove(s, bike.kit, dt, { moving: asked && !paused, back: !w && s.v < -0.1, wall: stuck && !paused, ride: !w, off: w && (sights.on || !!held || !!ball() || blaster.out > 0) }); if (grab && (grab.left -= dt) <= 0) take(); } moves.show();
  garage.update(camera.position.x, camera.position.z); creatures(alive); extras.step(alive, { shared: !!shared?.on, hour, day: today, you: s, facing: facing(), camera, sight, indoors: homes.inside, night: lamps === 'night' ? 1 : 0, people: [s, ...everybody.filter(p => p.n).map(p => p.n)] }); aiming(paused ? 0 : dt); bike.pose(s, mates?.frozen ? 0 : live); if (online) meet(dt); if (held && bike.bones) cradle(bike.bones, holder()); playBall(paused && !shared?.on ? 0 : dt); shots(alive); sound.update(s, !paused, kind === 'rt5' || kind === 'car' || kind === 'bike' && !cycling(), kind === 'car' ? 0.6 : 1);
  if (!paused && world.villa) { const [x, z] = world.villa.spring; sound.fall(Math.max(0, 1 - Math.hypot(camera.position.x - x, camera.position.z - z) / 16) ** 2 * (homes.inside ? 0.3 : 1)); }
  homes.update(s, paused ? 0 : dt); world.particles.floating.visible = !homes.inside; look(dt, ms / 1000); if (!paused) world.barriers(dt, [s, ...extras.near(), ...everybody.filter(p => p.name !== 'guard').map(p => p.n)]); world.update(s.x, s.z, camera, ms / 1000); const near = roads.nearest(s.x, s.z, 12); world.particles.update(s, dt, ms / 1000, renderer.domElement.height / (2 * Math.tan(camera.fov * Math.PI / 360)), near, !paused && homes.room < 0);
  talk(paused ? [] : [{ n: s, tall: kind === 'walk' && small() ? 1.02 : 1.72 }, ...everybody.filter(p => p.body).map(p => p.m && homes.here === p.home.h ? { n: p.m, tall: p.m.bed ? 0.3 : p.body.tall } : { n: p.n, tall: p.body.tall }), ...cast.seen(), ...extras.seen().filter(p => Math.hypot(p.n.x - s.x, p.n.z - s.z) < 26 && clear(p.n)), ...(online && !homes.inside ? others.shown : [])], camera);
  nameTags((paused ? [] : homes.inside ? everybody.filter(p => p.m && (!p.m.bed || !awake(p.m)) && p.home.h === homes.here && Math.abs(p.m.y - s.y) < 1).map(p => ({ n: p.m, tall: p.m.bed ? 0.35 : p.body?.tall ?? 1.6, name: tagOf(p.m, NAMES[p.name]) })) : [...everybody.filter(p => p.n && p.body?.root.visible).map(p => ({ n: p.n, tall: p.body.tall, name: tagOf(p.n, play?.tag(p.code) ?? NAMES[p.name]) })), ...cast.seen().map(p => ({ n: p.n, tall: p.tall, name: play?.tag(p.id) ?? p.name })), ...extras.seen().map(p => ({ ...p, name: tagOf(p.n, p.name) })), ...[...extras.targets(), ...pets()].filter(t => t.wild && !awake(t.n)).map(t => ({ ...t, name: tagOf(t.n, t.pet ? t.label : '') })), ...cats.map((c, i) => ({ n: c.n, tall: 0.4, far: 9, name: c !== held && awake(c.n) && c.body?.root.visible ? names.of(CATS[i].coat) : '' }))]).concat(online && !paused ? others.shown : []).filter(p => p.n !== sights.target?.n), camera, s, homes.inside ? undefined : clear);
  fx.render(scene, camera, { reflect: true, air: world.air, back: [14, 80, 0, 0.12], rider: { x: s.x, y: s.y, z: s.z, size: kind === 'car' ? 2.6 : cam === 2 ? 0.4 : small() ? 0.65 : 1 }, dt: paused ? 0 : dt });
}
light(); showTime(); homes.lighting(h => lightsOf(h, hour, isIn)); atGrove(); openMenu();
const manReady = Promise.all([loadMan(), loadKid()]); // starts now, awaited below
// the lettering on the scooters is drawn with the web font, so give it a moment to arrive
await manReady; loadNeighbour().then(() => { her.body = Object.assign(makeNeighbour(), { tall: 1.6 }); her.body.root.visible = false; scene.add(her.body.root); }).catch(() => console.warn('The neighbour could not come today.')).then(async () => { for (const p of passers) try { p.body = makeWalkerBody(await loadWalker(p), p.swing, p.pace || 1, p.long, p.name === 'knit' ? '' : p.swing, ['jeans', 'tracksuit', 'turban'].includes(p.name), p.stands, p.ways); p.body.root.visible = false; scene.add(p.body.root); } catch { console.warn(`${p.name} could not come today.`); } }); // the game does not wait for her
await Promise.race([Promise.allSettled(['800 90px', 'italic 800 90px', '600 44px'].map(f => document.fonts.load(`${f} "Barlow Condensed"`))), new Promise(r => setTimeout(r, 1800))]);
pick(kind, mine); showMine(); wearKept(); document.body.classList.add('ready'); again(); refresh(); setTimeout(nextAnimal, 600); setTimeout(() => { laser.load(); extras.load(); }, 1500); requestAnimationFrame(frame);
if (import.meta.env.DEV) window.game = { play, cast, maker, balls, rubber, playBall, online, others, mates, flock, cats, extras, sights, aiming, aimOn, aimOff, aimedShot, look3: look, cross, facing, view, get parked() { return parked; }, everybody, blaster, laser, shoot, shots, cars, motos, garage, get kind() { return kind; }, get s() { return s; }, set s(v) { s = v; }, get mode() { return mode; }, shared, start, get account() { return account; }, W, renderer, keys, ride, setTime, placeAt, sim, solids, set cam(c) { cam = c; }, cam3: camera, setCam(h) { camH = h; }, fx, world, scene, lobby, pick, get bike() { return bike; }, get pal() { return her.n; }, town, flock, cats, names, DOit: DO, get held() { return held; }, get crows() { return crows; }, get hour() { return hour; }, social, DO, get pace() { return pace; }, get neighbour() { return her.body; }, passers, streets, ground, get kind() { return kind; }, get parked() { return parked; }, hop, pushing: push, look: view };
