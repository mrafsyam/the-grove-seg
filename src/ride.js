// Scooter handling and collisions. No rendering here, so it can be tested in Node.
import { PACES } from './gait.js';
import { streetCars } from './cars.js';
import { HOOP, propSolids } from './props.js';
import { Grid, closestOnSegment, corners, forward, inPolygon, right, toLocal } from './geo.js';

// Cyclone RT5 figures: 247 cc, 19.5 kW, 190 kg dry, 1545 mm wheelbase.
export const RT5 = { power: 19500 * 0.85, mass: 215 + 75, drag: 0.32, roll: 45, launch: 3.6, brake: 8, wheelbase: 1.545, maxLean: 0.72, radius: 0.45 };
// Three-wheeled kick scooter: no engine, so the 'power' is a leg. Tops out at about 25 km/h.
export const KICK = { power: 118, mass: 32, drag: 0.25, roll: 4, launch: 1.5, brake: 4, wheelbase: 0.6, maxLean: 0.3, radius: 0.25 };
// A family car: automatic, and calmer in corners than the scooter. sway: it leans outwards a little. back: how fast it reverses.
export const RIM = 0.86; // half its width, without the mirrors
export const CAR = { power: 78000 * 0.8, mass: 1250, drag: 0.42, roll: 190, launch: 3.1, brake: 8.5, wheelbase: 2.6, maxLean: 0.5, radius: RIM, sway: -0.1, back: 4 };
// On foot: turns on the spot. Walks at 2 metres a second, jogs at 1.5 times that and runs at 3 times.
export const WALK_SPEED = 2;
export const WALK = { top: WALK_SPEED, power: 0, mass: 14, drag: 3, roll: 20, launch: 9, brake: 6, wheelbase: 0.6, maxLean: 0.3, radius: 0.2, turn: 2.3 };
export const ON_FOOT = Object.fromEntries(Object.entries(PACES).map(([k, x]) => [k, { ...WALK, top: WALK_SPEED * x }]));
export const SPECS = { rt5: RT5, kid: KICK, walk: WALK, car: CAR };
const G = 9.81;

export const newRide = (x, z, h) => ({ x, z, h, v: 0, steer: 0, lean: 0, y: 0, climb: 0, tilt: 0, hit: 0, throttle: 0, braking: false });

// input: { gas 0..1, brake 0..1, steer -1..1 }; surface: 1 on tarmac, lower on grass
export function step(s, input, surface, dt, spec = RT5) {
  s.hit = 0; s.clear = (s.clear ?? 1) + dt; if (spec.turn && surface < 1) surface = 1; // feet manage on grass
  s.throttle += (input.gas - s.throttle) * Math.min(1, dt * 6);
  s.braking = input.brake > 0 && s.v > 0.2;
  const speed = Math.abs(s.v);
  let a = s.throttle * Math.min(spec.launch, spec.power / (spec.mass * Math.max(speed, 1))) * (surface < 1 ? 0.6 : 1);
  a -= G * 0.22 * Math.sin(s.climb); // softened, so that a push scooter still gets up a bank
  const resist = (spec.drag * speed * speed + spec.roll) / spec.mass + (surface < 1 ? 0.12 * speed : 0) + (input.gas ? 0 : spec.turn ? 7 : 0.5); // feet stop when you stop walking
  if (input.brake && s.v <= 0.05) { // paddle backwards with your feet
    s.v = Math.max(-(spec.back ?? 1.6), s.v - 2 * dt);
  } else if (spec.top && input.gas && !input.brake) { // on foot you settle at the pace you chose, a little slower uphill
    const more = spec.top * input.gas * (1 - 0.35 * Math.sin(s.climb)) - s.v; s.v += Math.max(-spec.launch, Math.min(spec.launch, more * 7)) * dt;
  } else {
    a -= input.brake * spec.brake * (surface < 1 ? 0.6 : 1);
    s.v += a * dt;
    const loss = resist * dt;
    s.v = Math.abs(s.v) <= loss && !input.gas ? 0 : s.v - Math.sign(s.v) * loss;
    if (input.brake && s.v < 0) s.v = 0;
  }
  s.steer += (input.steer - s.steer) * Math.min(1, dt * (input.steer ? 4.5 : 7));
  // Slow: handlebar angle decides the turn. Fast: how far the scooter can lean decides it.
  const byBar = speed * Math.tan(0.6) / spec.wheelbase, byLean = G * Math.tan(spec.maxLean) * (surface < 1 ? 0.6 : 1) / Math.max(speed, 0.5);
  const yaw = spec.turn ? s.steer * spec.turn : s.steer * Math.min(byBar, byLean, 1.7) * Math.sign(s.v || 1);
  s.h += yaw * dt;
  s.lean += (Math.atan(speed * yaw / G) * (spec.sway ?? (spec.turn ? 0.3 : 1)) - s.lean) * Math.min(1, dt * 9);
  const [fx, fz] = forward(s.h);
  s.x += fx * s.v * dt; s.z += fz * s.v * dt;
  return s;
}

// Speed lost against something solid. The first touch costs the speed that went into it; after that you slide along it.
export function bump(s, into, walking) {
  const square = Math.min(1, into / Math.abs(s.v)), fresh = s.clear > 0.25; s.clear = 0; if (fresh) s.hit = Math.max(s.hit, into);
  s.v *= square > 0.85 ? 1 - square ** 1.5 * (walking ? 0.4 : 1) : walking ? 1 : 1 - square ** 1.5 * (fresh ? 1 : 0.012);
}

export class Solids {
  constructor(boxes, posts, water) {
    this.boxes = new Grid(30); this.posts = new Grid(15); this.water = water;
    for (const b of boxes) { const c = corners(b), xs = c.map(p => p[0]), zs = c.map(p => p[1]); this.boxes.add(b, Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)); }
    for (const p of posts) this.posts.add(p, p.x, p.z, p.x, p.z);
  }
  // Pushes the rider out of anything solid and removes the speed that went into it.
  resolve(s, r = RT5.radius, walking = false, all = false) { // all: even houses you can go into, and the lawns behind a fence, which are not for neighbours and cats
    const push = (nx, nz, depth) => {
      s.x += nx * depth; s.z += nz * depth;
      const [fx, fz] = forward(s.h), into = -(fx * nx + fz * nz) * s.v;
      if (into > 0) bump(s, into, walking);
    };
    for (const b of this.boxes.near(s.x, s.z, r)) {
      if (b.gone || (b.off || b.lawn) && !all) continue;
      const [u, v] = toLocal(s.x, s.z, b), w = b.w / 2, d = b.d / 2;
      if (Math.abs(u) >= w + r || Math.abs(v) >= d + r) continue;
      const [fx, fz] = forward(b.h), [rx, rz] = right(b.h);
      const pu = w + r - Math.abs(u), pv = d + r - Math.abs(v);
      if (pu < pv) push(rx * Math.sign(u || 1), rz * Math.sign(u || 1), pu); else push(fx * Math.sign(v || 1), fz * Math.sign(v || 1), pv);
    }
    for (const p of this.posts.near(s.x, s.z, 1)) {
      const dx = s.x - p.x, dz = s.z - p.z, d = Math.hypot(dx, dz) || 0.01;
      if (d < p.r + r) push(dx / d, dz / d, p.r + r - d);
    }
    return s;
  }
  inWater(x, z) { return this.water.some(p => inPolygon(x, z, p)); }
}

// Everything in the generated world that you can ride into
export function townSolids(W) {
  const part = (b, u, v, w, d) => { const [fx, fz] = forward(b.h), [rx, rz] = right(b.h); return { x: b.x + rx * u - fx * v, z: b.z + rz * u - fz * v, h: b.h, w, d }; }; // u right, v towards the back
  const G = W.grove, houses = W.houses.map(([t, x, z, h, w, d]) => t === 3 ? part({ x, z, h }, 0, 0.7, w, d + 1.4) : { x, z, h, w, d }); // the yard behind a home in The Grove belongs to it
  const cars = streetCars(W), props = propSolids(W.props), all = new Solids([...houses, ...W.fence.map(([x, z, h, w]) => ({ x, z, h, w: w + 0.3, d: 0.16 })), ...cars, ...W.shops, ...W.cafes, ...W.substations, ...W.gardens.flatMap(g => g.p ? g.p.slice(1).map((q, i) => { const [x, z] = g.p[i], l = Math.hypot(q[0] - x, q[1] - z); return { x: (x + q[0]) / 2, z: (z + q[1]) / 2, h: Math.atan2(q[1] - z, q[0] - x), w: l, d: 0.16 }; }).concat({ x: g.x, z: g.z, h: g.h, w: g.w, d: g.d, lawn: true }) : [g]), ...W.items.flatMap(([kind, x, z, h]) => kind === 'cabinet' ? [{ x, z, h, w: 1, d: 0.66 }] : kind === 'planter' ? [{ x, z, h, w: 0.7, d: 0.7 }] : []), { ...W.mercanto, w: 5, d: 0.5 }, ...W.landmarks, ...W.blocks.map(b => ({ ...b, w: b.w + 2, d: 0.6 })), ...props.boxes, part(G, -12.3, 0, 1.3, 5), part(G, 12.3, 0, 1.3, 5), part(G, -14.6, 0.6, 3.1, 0.2), part(G, 14.6, 0.6, 3.1, 0.2), part(G, 0, -0.3, 3, 5.5)],
    [...W.trees.map(([t, x, z, s]) => ({ x, z, r: (t === 1 ? 0.4 : 0.22) * s })), ...W.lamps.map(([x, z]) => ({ x, z, r: 0.1 })), ...W.items.flatMap(([kind, x, z]) => kind === 'stop' ? [{ x, z, r: 0.06 }] : kind === 'marker' ? [{ x, z, r: 0.14 }] : []), ...props.posts, ...W.garden.posts.map(([x, z, r]) => ({ x, z, r })), { x: W.court.x + forward(W.court.h)[0] * HOOP, z: W.court.z + forward(W.court.h)[1] * HOOP, r: 0.25 }], W.areas.water); all.houses = houses; all.cars = cars; return all; // in the order of W.houses
}

// Evenly spaced checkpoints along the route; the last one is the finish.
export function checkpoints(route, gap = 220) {
  const total = route.reduce((s, p, i) => i ? s + Math.hypot(p[0] - route[i - 1][0], p[1] - route[i - 1][1]) : 0, 0);
  const n = Math.round(total / gap), out = [];
  let run = 0, next = total / n;
  for (let i = 1; i < route.length; i++) {
    const [ax, az] = route[i - 1], [bx, bz] = route[i], len = Math.hypot(bx - ax, bz - az);
    while (out.length < n - 1 && next <= run + len) { const t = (next - run) / len; out.push([ax + (bx - ax) * t, az + (bz - az) * t]); next += total / n; }
    run += len;
  }
  out.push(route.at(-1));
  return { points: out, total };
}

// Inside a zone you can ride anywhere. Elsewhere you can use the verge, and beyond that you are eased back.
export const zonesOf = W => [W.outline, W.mercanto.outline];
export function keepToRoads(s, open, zones = [], verge = 5) {
  if (zones.some(p => inPolygon(s.x, s.z, p))) return false;
  const n = open.nearest(s.x, s.z, 80);
  if (n && n.edge <= verge) return false;
  let best = n ? { x: n.x, z: n.z, d: n.d, by: n.edge - verge } : null;
  for (const p of zones) p.forEach((b, i) => { const c = closestOnSegment(s.x, s.z, ...p.at(i - 1), ...b); if (!best || c.d < best.by) best = { x: c.x, z: c.z, d: c.d, by: c.d }; });
  if (!best) return false;
  const k = best.by / (best.d || 1); s.x += (best.x - s.x) * k; s.z += (best.z - s.z) * k; s.v *= 0.99;
  return true;
}
