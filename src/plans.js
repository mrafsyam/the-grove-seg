// The three homes of The Grove, drawn after the developer's floor plans: Maple (20 ft wide, four bedrooms), Pine A (18 ft, four) and Pine B (18 ft, three and a family area).
// All have three bathrooms: 3 downstairs, 2 upstairs, and 1 inside the master bedroom. x runs across a home 7 wide, before it is fitted to its lot; z runs from the street to the back lane, in metres.
export const ROOMS = ['living', 'hall', 'master', 'bed2', 'porch', 'bed3', 'bed4', 'bath1', 'bath2', 'bath3', 'kitchen', 'yard'], [LIVING, HALL, MASTER, BED2, PORCH, BED3, BED4, BATH1, BATH2, BATH3, KITCHEN, YARD] = ROOMS.keys();
export const F = -2.7, R = 7.4, LOT = 9.9, SIDE = 3.4, LOW = 0.1, UP = 3.2, GATE = -8.25;
export const EAVES = { z: -8.72, post: -8.2, box: [2.46, 3.46], gate: [-3.13, 2.46] }; // the front of #313: the edge of its longer porch roof, its two pillars in line with the gate, the narrow meter box on the side of the neighbour, and the wide gate
export const WICKET = { x: -4.9, w: 1.38, z: -8.15 }; // its small gate under the arch: the hinge, as wide as the opening
const S = SIDE, HALF = 0.95; // HALF: a wall you can look over, beside the stairs

// walls: [axis, at, from, to, room before it, room behind it, holes, options]. axis 'x' runs along x at z = at; axis 'z' runs along z at x = at.
// A hole is [from, to] for an opening, or [from, to, name, hinge (0: at from, 1: at to), side it swings to] for a door. well: it goes down beside the stairs.
// stairs: treads in order, [x0, x1, z0, z1, along, up]: flights of `up` risers that climb towards along (+x, -x, +z or -z); without along it is a landing.
const maple = {
  name: 'Maple', over: -2.8, door: 0.75, inner: [0.9, -0.4], back: [2.05, 0.86], yard: 2.45,
  rear: [[-2.0, 1, 1.6, 1.3], [0.5, 1.6, 0.6, 0.7], [2.95, 1.2, 0.5, 1.1], [-1.9, 4.1, 1.6, 1.3], [1.7, 4.1, 1.7, 1.3]],
  rooms: { [LIVING]: [[-S, S, F, 3.5]], [KITCHEN]: [[-0.45, S, 3.5, 4.75], [1.38, S, 4.75, R]], [BATH3]: [[-0.45, 1.38, 4.75, R]], [BED4]: [[-S, -0.45, 3.5, R]], [MASTER]: [[-S, 0.52, -2.8, -0.87], [-S, 2.05, -0.87, 2.1]], [BATH1]: [[0.52, S, -2.8, -0.87]], [BATH2]: [[-S, -0.45, 2.1, 3.5]], [BED3]: [[-S, -0.45, 3.5, R]], [BED2]: [[-0.45, S, 4.75, R], [1.4, S, 3.5, 4.75]], [HALL]: [[-0.45, 1.4, 2.1, 4.75]] },
  stairs: [[2.1, S, -1.42, 2.15, '+z', 13], [2.2, S, 2.15, 3.5], [1.4, 2.2, 2.15, 3.5, '-x', 4]], well: [[2.05, S, -0.87, 3.5], [1.4, 2.1, 2.1, 3.5]],
  down: [['x', 3.5, -S, -0.45, LIVING, BED4], ['x', 3.5, 1.38, S, LIVING, KITCHEN], ['z', -0.45, 3.5, 4.75, BED4, KITCHEN, [[3.65, 4.5, 'bed4', 0, -1]]], ['z', -0.45, 4.75, R, BED4, BATH3], ['x', 4.75, -0.45, 1.38, KITCHEN, BATH3], ['z', 1.38, 4.75, R, BATH3, KITCHEN, [[5.5, 6.3, 'bath3', 0, -1]]], ['z', 2.12, 0.2, 3.5, LIVING, LIVING, [[2.45, 3.25, 'store', 1, -1]]]],
  up: [['z', 0.52, -2.8, -0.87, MASTER, BATH1], ['x', -0.87, 0.52, 2.05, BATH1, MASTER, [[0.72, 1.55, 'bath1', 0, -1]]], ['x', -0.87, 2.05, S, BATH1, HALL, [], { well: 1 }], ['z', 2.05, -0.87, 2.1, MASTER, HALL, [], { well: 1 }], ['x', 2.1, -S, -0.45, MASTER, BATH2], ['x', 2.1, -0.45, 1.4, MASTER, HALL, [[-0.2, 0.7, 'bed1', 1, -1]]], ['x', 2.1, 1.4, 2.05, MASTER, HALL, [], { well: 1 }], ['z', -0.45, 2.1, 3.5, BATH2, HALL, [[2.5, 3.3, 'bath2', 0, -1]]], ['x', 3.5, -S, -0.45, BATH2, BED3], ['z', -0.45, 3.5, 4.75, BED3, HALL, [[3.7, 4.6, 'bed3', 0, -1]]], ['z', -0.45, 4.75, R, BED3, BED2], ['x', 4.75, -0.45, 1.4, HALL, BED2], ['z', 1.4, 3.5, 4.75, HALL, BED2, [[3.7, 4.6, 'bed2', 0, 1]]], ['x', 3.5, 1.4, S, HALL, BED2, [], { well: 1 }]],
  // furniture: [kind, room, x, z of the middle of its back, the way it faces (0: +z, 1: +x, 2: -z, 3: -x), and more]
  things: [['sofa', LIVING, -S, -0.6, 1], ['table', LIVING, -1.75, -0.6, 1], ['tv', LIVING, 2.05, 1.1, 3], ['plant', LIVING, -3.05, -2.3, 0], ['dining', LIVING, -1.6, 2.45, 0], ['shoes', LIVING, 1.75, F + 0.14, 0], ['kitchen', KITCHEN, S, 5.0, 3, 2.7], ['fridge', KITCHEN, S, 6.85, 3], ['single', BED4, -S, 6.2, 1, '#6f8f7d', '#e8e2cf'], ['robe', BED4, -2.6, 3.55, 0, 1.2], ['wc', BATH3, 0.95, R - 0.14, 2], ['basin', BATH3, -0.42, 5.35, 1], ['shower', BATH3, -0.42, 6.55, 1],
    ['double', MASTER, -S, -0.35, 1, '#4f7078', '#e0c48a'], ['robe', MASTER, -2.35, 2.05, 2, 1.7], ['desk', MASTER, 0.46, -1.95, 3, 1], ['rug', MASTER, -0.9, -0.3, 0], ['wc', BATH1, 2.35, -0.93, 2], ['basin', BATH1, 0.58, -1.75, 1], ['shower', BATH1, S, -2.1, 3], ['wc', BATH2, -2.2, 3.44, 2], ['basin', BATH2, -1.25, 2.16, 0], ['shower', BATH2, -S, 2.85, 1], ['single', BED2, S, 6.2, 3, '#c8463c', '#f2c94c'], ['desk', BED2, -0.4, 6.4, 1, 1.2], ['robe', BED2, 2.7, 3.56, 0, 1], ['single', BED3, -S, 6.2, 1, '#7a6c9c', '#e8d9ea'], ['robe', BED3, -2.6, 3.56, 0, 1.2], ['picture', HALL, 0.45, 4.7, 2]],
  lamps: [[LIVING, -0.6, -0.8], [LIVING, -0.9, 2.3], [KITCHEN, 0.6, 4.1], [KITCHEN, 2.3, 5.6], [BATH3, 0.5, 6.1], [BED4, -1.9, 5.4], [HALL, 0.5, 3.2], [HALL, 2.75, 1.3], [MASTER, -1.2, -0.3], [BATH1, 1.9, -1.8], [BATH2, -1.9, 2.8], [BED2, 1.6, 5.8], [BED3, -1.9, 5.4]],
  beside: [['x', F + 0.14, -0.1, LIVING, 1], ['z', 2.02, 3.38, LIVING, -1, KITCHEN], ['x', 2.16, 1.0, HALL, 1]], // switches that are not next to a door of their own room
  evening: [[0.7, 0.2, -3, -0.4], [2.0, 5.2, 3.3, 5.2], [-1.6, 0.9, 0.6, 0.4]], daytime: [[2.0, 5.2, 3.3, 5.2], [0.7, 0.2, 2, 1.1], [0.2, -1.9, -0.6, -4]],
};
const pineA = {
  name: 'Pine A', over: -3.65, door: 1.05, inner: [0.9, -0.4], back: [-1.15, 0.9], yard: 2.65,
  rear: [[-2.6, 1.15, 1.2, 1.2], [0.7, 1.6, 0.7, 0.7], [2.85, 1.1, 0.8, 1.3], [-1.75, 4.1, 1.6, 1.3], [1.7, 4.1, 1.6, 1.3]],
  rooms: { [LIVING]: [[-S, S, F, 3.4]], [KITCHEN]: [[-S, -0.38, 3.4, R]], [BATH3]: [[-0.38, 2.25, 5.8, R]], [BED4]: [[-0.38, S, 3.4, 5.8], [2.25, S, 5.8, R]], [MASTER]: [[-1.25, S, -3.65, -0.75], [-S, 2, -0.75, 1]], [BATH1]: [[-S, -1.25, -3.65, -0.75]], [BATH2]: [[-S, -1.5, 1, 3.4]], [BED2]: [[-S, -0.02, 3.4, R]], [BED3]: [[-0.02, S, 3.4, R]], [HALL]: [[-1.5, 1.98, 1, 2.3], [-1.5, 1.3, 2.3, 3.4]] },
  stairs: [[2, S, -1.64, 2.3, '+z', 14], [2.05, S, 2.3, 3.4], [1.3, 2.05, 2.3, 3.4, '-x', 3]], well: [[2, S, -0.75, 3.4], [1.3, 2, 2.3, 3.4]],
  down: [['x', 3.4, -0.38, S, LIVING, BED4], ['z', -0.38, 3.4, 5.8, KITCHEN, BED4, [[3.6, 4.45, 'bed4', 0, 1]]], ['z', -0.38, 5.8, R, KITCHEN, BATH3, [[5.95, 6.75, 'bath3', 0, 1]]], ['x', 5.8, -0.38, 2.25, BED4, BATH3], ['z', 2.25, 5.8, R, BATH3, BED4], ['z', 2.02, 0.2, 3.4, LIVING, LIVING, [[2.4, 3.2, 'store', 1, -1]]]],
  up: [['z', -1.25, -3.65, -0.75, BATH1, MASTER], ['x', -0.75, -S, -1.25, BATH1, MASTER, [[-2.3, -1.45, 'bath1', 0, -1]]], ['x', -0.75, 2, S, MASTER, HALL, [], { well: 1 }], ['z', 2, -0.75, 1, MASTER, HALL, [], { well: 1 }], ['x', 1, -S, -1.5, MASTER, BATH2], ['x', 1, -1.5, 2, MASTER, HALL, [[0.7, 1.6, 'bed1', 0, -1]]], ['z', 2, 1, 2.3, HALL, HALL, [], { well: 1, high: HALF }], ['z', -1.5, 1, 3.4, BATH2, HALL, [[2.4, 3.2, 'bath2', 1, -1]]], ['x', 3.4, -S, -1.5, BATH2, BED2], ['x', 3.4, -1.5, -0.02, HALL, BED2, [[-1.25, -0.35, 'bed2', 1, 1]]], ['x', 3.4, -0.02, 1.3, HALL, BED3, [[0.3, 1.2, 'bed3', 0, 1]]], ['x', 3.4, 1.3, S, HALL, BED3, [], { well: 1 }], ['z', -0.02, 3.4, R, BED2, BED3]],
  things: [['sofa', LIVING, -S, -0.6, 1], ['table', LIVING, -1.6, -0.6, 1], ['tv', LIVING, 1.95, 1.1, 3], ['plant', LIVING, -3.0, -2.3, 0], ['dining', LIVING, -1.75, 2.05, 0], ['shoes', LIVING, 2.75, F + 0.14, 0], ['kitchen', KITCHEN, -S, 4.95, 1, 2.7], ['fridge', KITCHEN, -S, 6.8, 1], ['single', BED4, S, 4.6, 3, '#6f8f7d', '#e8e2cf'], ['robe', BED4, 0.95, 5.74, 2, 1], ['wc', BATH3, 0.75, R - 0.14, 2], ['basin', BATH3, 0.7, 5.86, 0], ['shower', BATH3, 2.19, 6.6, 3],
    ['double', MASTER, S, -2.1, 3, '#4f7078', '#e0c48a'], ['robe', MASTER, -2.4, 0.94, 2, 1.4], ['desk', MASTER, -1.19, -2.4, 1, 1], ['rug', MASTER, 0.4, -1.6, 0], ['wc', BATH1, -S, -2.0, 1], ['basin', BATH1, -1.31, -1.5, 3], ['shower', BATH1, -2.35, -3.5, 0], ['wc', BATH2, -S, 2.35, 1], ['basin', BATH2, -1.56, 1.65, 3], ['shower', BATH2, -2.7, 1.06, 0], ['single', BED2, -S, 6.2, 1, '#c8463c', '#f2c94c'], ['robe', BED2, -2.65, 3.46, 0, 1], ['desk', BED2, -0.08, 6.4, 3, 1.1], ['single', BED3, S, 6.2, 3, '#7a6c9c', '#e8d9ea'], ['robe', BED3, 2.55, 3.46, 0, 1.1], ['picture', HALL, -0.4, 1.06, 0]],
  lamps: [[LIVING, -0.6, -0.8], [LIVING, -0.9, 2.2], [KITCHEN, -1.8, 5.3], [BATH3, 0.8, 6.5], [BED4, 1.3, 4.6], [HALL, 0, 2.3], [HALL, 2.7, 1.3], [MASTER, 0.9, -2.0], [MASTER, -0.6, 0.1], [BATH1, -2.3, -2.2], [BATH2, -2.4, 2.1], [BED2, -1.6, 5.3], [BED3, 1.6, 5.3]],
  beside: [['x', F + 0.14, 0.3, LIVING, 1], ['x', 3.34, 0.0, LIVING, -1, KITCHEN], ['z', -1.44, 2.2, HALL, 1]],
  evening: [[0.7, 0.2, -3, -0.4], [-1.9, 5.1, -3.3, 5.1], [-1.6, 0.9, 0.6, 0.4]], daytime: [[-1.9, 5.1, -3.3, 5.1], [0.7, 0.2, 2, 1.1], [0.4, -1.9, -0.6, -4]],
};
const pineB = {
  name: 'Pine B', over: -3.65, door: 2.6, inner: [2.5, -0.5], back: [-0.5, 0.9], yard: 2.65,
  rear: [[-2.4, 1.15, 1.6, 1.2], [2.0, 1.6, 0.7, 0.7], [-1.5, 4.1, 1.6, 1.3], [1.9, 4.1, 1.7, 1.3]],
  rooms: { [LIVING]: [[-S, S, F, 4.2], [0.4, S, 4.2, 5.7]], [KITCHEN]: [[-S, 0.4, 4.2, R]], [BATH3]: [[0.4, S, 5.7, R]], [MASTER]: [[-1.4, S, -3.65, -1.3], [-S, S, -1.3, 0.18]], [BATH1]: [[-S, -1.4, -3.65, -1.3]], [BED2]: [[-S, 0.38, 0.18, 2.92]], [BATH2]: [[-S, -0.32, 2.92, 4.45]], [BED3]: [[-S, 0.38, 4.45, R]], [HALL]: [[0.38, 2, 0.18, 4.45], [-0.32, 0.38, 2.92, 4.45], [2, S, 0.18, 1.37], [0.38, S, 4.45, R]] },
  stairs: [[0.95, 2, 4.45, 5.65, '+x', 4], [2, S, 4.45, 5.65], [2, S, 1.37, 4.45, '-z', 13]], well: [[2, S, 1.37, 4.45]],
  down: [['x', 5.7, 0.4, S, LIVING, BATH3], ['z', 0.4, 5.7, R, KITCHEN, BATH3, [[5.9, 6.7, 'bath3', 0, 1]]], ['x', 0.2, 2.02, S, LIVING, LIVING], ['z', 2.02, 0.2, 4.45, LIVING, LIVING, [[0.4, 1.2, 'store', 1, -1]]]],
  up: [['z', -1.4, -3.65, -1.3, BATH1, MASTER], ['x', -1.3, -S, -1.4, BATH1, MASTER, [[-2.5, -1.65, 'bath1', 0, -1]]], ['x', 0.18, -S, 0.38, MASTER, BED2], ['x', 0.18, 0.38, S, MASTER, HALL, [[0.65, 1.55, 'bed1', 0, -1]]], ['z', 0.38, 0.18, 2.92, BED2, HALL, [[1.9, 2.75, 'bed2', 0, -1]]], ['x', 2.92, -S, -0.32, BED2, BATH2], ['x', 2.92, -0.32, 0.38, BED2, HALL], ['z', -0.32, 2.92, 4.45, BATH2, HALL, [[3.1, 3.9, 'bath2', 0, -1]]], ['x', 4.45, -S, -0.32, BATH2, BED3], ['x', 4.45, -0.32, 0.38, HALL, BED3], ['z', 0.38, 4.45, R, BED3, HALL, [[4.65, 5.55, 'bed3', 0, -1]]], ['z', 2, 1.37, 4.45, HALL, HALL, [], { well: 1, high: HALF }], ['x', 4.45, 2, S, HALL, HALL, [], { well: 1, high: HALF }]],
  things: [['sofa', LIVING, 1.0, -0.9, 3], ['table', LIVING, -0.85, -0.9, 1], ['tv', LIVING, -S, -0.9, 1], ['plant', LIVING, -3.0, -2.3, 0], ['dining', LIVING, -1.5, 2.6, 0], ['kitchen', KITCHEN, -S, 5.4, 1, 2.2], ['fridge', KITCHEN, -S, 6.95, 1], ['wc', BATH3, 1.55, R - 0.14, 2], ['basin', BATH3, 1.5, 5.76, 0], ['shower', BATH3, S, 6.55, 3],
    ['double', MASTER, S, -2.0, 3, '#4f7078', '#e0c48a'], ['robe', MASTER, -2.4, 0.12, 2, 1.4], ['desk', MASTER, -1.34, -2.5, 1, 1], ['rug', MASTER, 0.4, -1.6, 0], ['wc', BATH1, -S, -2.4, 1], ['basin', BATH1, -1.46, -2.3, 3], ['shower', BATH1, -2.5, -3.5, 0], ['wc', BATH2, -1.9, 4.39, 2], ['basin', BATH2, -1.2, 2.98, 0], ['shower', BATH2, -S, 3.7, 1], ['single', BED2, -S, 1.1, 1, '#c8463c', '#f2c94c'], ['robe', BED2, -2.5, 2.86, 2, 1.2], ['single', BED3, -S, 6.2, 1, '#7a6c9c', '#e8d9ea'], ['robe', BED3, -2.4, 4.51, 0, 1.3], ['sofa', HALL, 0.44, 6.45, 1], ['tv', HALL, S, 6.2, 3]],
  lamps: [[LIVING, -0.6, -0.8], [LIVING, -0.9, 2.6], [KITCHEN, -1.4, 5.6], [BATH3, 1.9, 6.5], [HALL, 1.2, 2.2], [HALL, 1.9, 5.8], [MASTER, 0.9, -1.8], [BATH1, -2.3, -2.4], [BATH2, -1.9, 3.7], [BED2, -1.5, 1.4], [BED3, -1.5, 5.8]],
  beside: [['x', F + 0.14, 1.75, LIVING, 1], ['z', 0.34, 7.1, KITCHEN, -1], ['z', 0.44, 0.7, HALL, 1]],
  evening: [[0.9, 0.9, -3, -0.4], [-1.9, 5.3, -3.3, 5.3], [-1.6, 0.9, 0.6, 0.4]], daytime: [[-1.9, 5.3, -3.3, 5.3], [0.9, 0.9, 1.9, -0.1], [1.7, -1.9, -0.6, -4]],
};
// The Maple of #313: its kitchen runs on over the yard to where the back gate was (long), with its back door at the side, towards the garden.
const longMaple = { ...maple, name: 'Maple', long: LOT, back: [0, 0.86], side: 8.72,
  rear: [[0.75, 1.08, 2.7, 1.15], ...maple.rear.filter(w => w[1] > 3)],
  rooms: { ...maple.rooms, [KITCHEN]: [...maple.rooms[KITCHEN], [-S, S, R, LOT]] },
  down: [...maple.down.map(w => w[1] === -0.45 && w[3] === R ? w.with(3, R - 0.1) : w), ['x', R - 0.05, -S, -0.45, BED4, KITCHEN], ['x', R - 0.05, -0.45, 1.38, BATH3, KITCHEN]],
  things: [...maple.things, ['worktop', KITCHEN, 0.75, LOT - 0.16, 2, 4.0], ['bar', KITCHEN, -0.5, R + 0.02, 0, 1.7]],
  lamps: [...maple.lamps, [KITCHEN, -1.6, 8.6], [KITCHEN, 1.7, 8.6]],
};
export const PLANS = [maple, pineA, pineB];
// What is in the number of a home: 1 mirrored, 2 the other front of a Maple, 4 and 8 a corner lot, 16 Pine, 32 Pine B, 64 a gate to the back lane.
// 128 a corner lot whose porch is open to its lawn, 256 as built: bare windows standing open and no car.
// 512 an empty porch, 1024 the renovated corner home with the long kitchen (see villa.js).
// lawnOf: on which side of the plan the lawn of an open corner lot lies, -1 or 1 (0: none). On side -1 the gate and the meter pillar change places.
export const lawnOf = v => v & 128 ? (v & 4 ? -1 : 1) * (v & 1 ? -1 : 1) : 0;
export const planOf = v => v & 1024 ? longMaple : v & 16 ? v & 32 ? pineB : pineA : maple;
export const inside = (rects, x, z, pad = 0) => rects.some(([a, b, c, d]) => x > a - pad && x < b + pad && z > c - pad && z < d + pad);
// A point of a thing against a wall: u along it and v away from it in metres, for a home fitted by k. Returns [x, z] on the plan.
export const beside = (x, z, turn, u, v, k) => [[x + u / k, z + v], [x + v / k, z - u], [x - u / k, z - v], [x - v / k, z + u]][turn];
export const RISE = (UP - LOW) / 17;
export function treads(p) { // every step and landing: { x0, x1, z0, z1, y, landing }
  const out = []; let y = LOW; for (const [x0, x1, z0, z1, along, up] of p.stairs) {
    if (!along) { out.push({ x0, x1, z0, z1, y, landing: true }); continue; } const n = up - 1, w = (along[1] === 'x' ? x1 - x0 : z1 - z0) / n;
    for (let i = 0; i < n; i++) { y += RISE; const a = along[0] === '+' ? i * w : (n - 1 - i) * w; out.push(along[1] === 'x' ? { x0: x0 + a, x1: x0 + a + w, z0, z1, y } : { x0, x1, z0: z0 + a, z1: z0 + a + w, y }); } y += RISE;
  } return out;
}
export function slopeAt(p, x, z) { // how high you are on the stairs at a point, or null; smooth, so a walk up does not jolt
  let y = LOW; for (const [x0, x1, z0, z1, along, up] of p.stairs) { if (!along) { if (x >= x0 && x <= x1 && z >= z0 && z <= z1) return y; continue; } const top = y + up * RISE; if (x >= x0 && x <= x1 && z >= z0 && z <= z1) { let t = along[1] === 'x' ? (x - x0) / (x1 - x0) : (z - z0) / (z1 - z0); if (along[0] === '-') t = 1 - t; return y + t * (top - y); } y = top; } return null;
}
// Where people sleep: the two sides of the master bed, then the bed in bedroom 2. On the plan: the middle of the pillow, the way to the headboard and the way to the edge of the bed.
export function bedsOf(p, k) { const at = kind => p.things.find(q => q[0] === kind && q[1] === (kind === 'double' ? MASTER : BED2)); return [[at('double'), 0.42, 0.42, MASTER], [at('double'), -0.42, 0.42, MASTER], [at('single'), 0, 0.46, BED2]].map(([[, , x, z, turn], u, half, room], i) => { const [a, c] = beside(x, z, turn, u, 0.42, k), [b, d] = beside(x, z, turn, u, 1.42, k), [e, g] = beside(x, z, turn, u + (i === 1 ? -1 : 1), 0.42, k); return { x: a, z: c, head: [(a - b) * k, c - d], across: [(e - a) * k, g - c], half, room }; }); }
