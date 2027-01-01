// What stands along the way in from the main road, as in the film of the real drive: how much room each thing takes. No rendering here, so it can be tested in Node.
import { RoadIndex, forward, right } from './geo.js';

// The playground of the main park: where it stands from the middle of the court, and its three tall fir trees of see-through mesh: [u, v, turn, how high they begin].
export const PLAY = [-24, 8], MESH_FIRS = [[-27.9, 9.4, 20, 3.7], [-24.4, 12.9, 75, 3.5], [-19.3, 9.2, 50, 3.3]];
const P = (u, v, r) => [u - PLAY[0], v - PLAY[1], r], PLAY_ROOM = { posts: [...MESH_FIRS.map(([u, v]) => P(u, v, 0.1)), P(-22.9, 8.3, 0.2), P(-22.1, 7.6, 0.2), P(-21.6, 8.35, 0.2), P(-20.75, 7.95, 0.06), ...[-0.55, 0, 0.55].map(x => P(-17.75 - 0.08 * x, 9.55 - x, 0.42)), ...[-0.6, 0, 0.6].map(i => P(-21.9 - 0.47 * i, 10 - 0.88 * i, 0.75)), ...[-1.3, -0.65, 0, 0.65, 1.3].map(x => P(-19.9 - 0.9 * x, 14 - 0.42 * x, 0.5)), ...[2.4, 3, 3.6].map(x => P(-19.9 - 0.9 * x, 14 - 0.42 * x, 0.45))],
  boxes: [[-30.3, 5.4, 1.7, 1.7], [-27.8, 6.3, 1.5, 1.5], [-29.1, 5.9, 1.5, 1], [-25.9, 7.5, 1.15, 1.15], [-26, 10.9, 1.15, 1.15], [-25.7, 9.2, 0.3, 2.4], [-24.1, 6.85, 2.6, 0.8], [-26.7, 12.5, 1, 2.1], [-31.6, 3.2, 3, 2.6], [-29.6, 2.1, 1.6, 1.4], [-33.6, 3.1, 1.4, 2], [-26.8, 6.8, 1, 0.9]].map(([u, v, w, d]) => [...P(u, v, w), d]) };

// What you bump into: boxes [sideways, forwards, width, depth] or posts [sideways, forwards, radius], from the middle of the thing. Whatever is not listed can be walked through or stepped over.
export const ROOM = {
  bin: { posts: [[0, 0, 0.26]] }, binFull: { posts: [[0, 0, 0.26]] }, hydrant: { posts: [[0, 0, 0.16]] }, roadSign: { posts: [[0, 0, 0.07]] }, creamPost: { posts: [[0, 0, 0.17]] }, pole: { posts: [[0, 0, 0.07]] }, flood: { posts: [[0, 0, 0.14]] }, rack: { boxes: [[0, 0, 1.5, 0.4]] },
  cypress: { posts: [[0, 0, 0.3]] }, pine: { posts: [[0, 0, 0.18]] }, layered: { posts: [[0, 0, 0.16]] }, motorbike: { boxes: [[0, 0, 0.5, 1.8]] }, tourer: { boxes: [[0, 0, 0.55, 1.95]] }, barrierRed: { boxes: [[0, 0, 1.5, 0.46]] }, barrierWhite: { boxes: [[0, 0, 1.5, 0.46]] }, divider: { boxes: [[0, 0, 0.46, 1]] },
  generator: { boxes: [[0, 0, 1.9, 1.05]] }, telecom: { boxes: [[0, 0, 1.25, 0.55]] }, planks: { boxes: [[0, 0, 2.3, 0.7]] }, signWall: { boxes: [[0.9, 0, 11, 0.4], [-5.9, 0, 2, 0.5]] }, cornerWall: { boxes: [[0, 0, 4, 0.4]] }, hoarding: { boxes: [[0, 0, 2.5, 0.14]] }, container: { boxes: [[0, 0, 13, 3.2]] },
  gable: { posts: [-1, 1].flatMap(s => [-1, 1].map(t => [s * 1.45, t * 2.05, 0.3])) , boxes: [[0, 1.35, 1.9, 0.5], [0, -1.35, 1.9, 0.5]] }, bench: { boxes: [[0, 0, 1.9, 0.45]] }, cube: { boxes: [[0, 0, 0.95, 0.45]] }, blueBin: { posts: [[0, 0, 0.3]] }, firPosts: { boxes: [[0, 0, 0.55, 0.2]] }, roundSign: { posts: [[0, 0, 0.06]] }, bikePink: { boxes: [[0, 0, 0.4, 1.2]] }, bikeBlue: { boxes: [[0, 0, 0.4, 1.2]] },
  walker: { boxes: [[0, 0, 1.4, 0.9]] }, wheels: { boxes: [[0, 0, 0.6, 0.9]] }, legPress: { boxes: [[0, 0.1, 0.5, 1.2]] }, skip: { boxes: [[0, 0, 1.75, 3.1]] }, topiary: { posts: [[0, 0, 0.3]] }, hedgeDark: { boxes: [[0, 0, 2, 0.9]] }, hedgeGreen: { boxes: [[0, 0, 2, 0.9]] }, hedgeRed: { boxes: [[0, 0, 2, 0.8]] },
  playset: PLAY_ROOM, norfolk: { posts: [[0, 0, 0.14]] }, stakes: { posts: [[0, 0, 0.5]] }, armWheels: { boxes: [[0, 0, 1.6, 1.1]] }, rower: { boxes: [[0, 0, 1.5, 1.1]] }, twister: { posts: [[0, 0, 0.65]] }, bollard: { posts: [[0, 0, 0.11]] }, lowWall: { boxes: [[0, 0, 2, 0.24]] }, switchgear: { boxes: [[0, 0, 1.5, 1.1]] }, hedgeLight: { boxes: [[0, 0, 2, 1]] }, bikeOrange: { boxes: [[0, 0, 0.4, 1.2]] },
  steps: { boxes: [[-1.25, 3.2, 0.22, 5.6], [1.25, 3.2, 0.22, 5.6]] }, hut: { posts: [[-1.8, -1.55, 0.2], [1.8, -1.55, 0.2], [-1.8, 1.55, 0.2], [1.8, 1.55, 0.2]] }, pedestal: { posts: [[0, 0, 0.24]] },
  crash: { boxes: [[0, 0.05, 4, 0.3]] }, crashEnd: { posts: [[-0.5, -0.1, 0.3]] }, crashEndB: { posts: [[0.5, -0.1, 0.3]] }, markerTall: { posts: [[0, 0, 0.16]] }, nameSign: { posts: [[0, 0, 0.07]] }, boxTree: { posts: [[0, 0, 0.3]] }, slimTree: { posts: [[0, 0, 0.3]] }, binGreen: { posts: [[0, 0, 0.26]] }, planterDark: { boxes: [[0, 0, 0.9, 0.62]] },
  pergola: { posts: [-1.4, 1.4].flatMap(x => [-2.25, 0, 2.25].map(z => [x, z, 0.08])) }, pergolaLow: { posts: [-2.05, 2.05].flatMap(x => [-1.45, 0, 1.45].map(z => [x, z, 0.08])) }, clothesTree: { posts: [[0, 0, 0.05]] }, calathea: { posts: [[0, 0, 0.3]] },
};
export function propSolids(props) {
  const boxes = [], posts = [];
  for (const [kind, x, z, h] of props ?? []) { const q = ROOM[kind], [fx, fz] = forward(h), [rx, rz] = right(h), at = (u, v) => ({ x: x + rx * u + fx * v, z: z + rz * u + fz * v }); for (const [u, v, w, d] of q?.boxes ?? []) boxes.push({ ...at(u, v), h, w, d }); for (const [u, v, r] of q?.posts ?? []) posts.push({ ...at(u, v), r }); }
  return { boxes, posts };
}
// The concrete strip from each gate to the road; between two of them the verge stays green.
export function driveways(W, roads = new RoadIndex(W.roads)) {
  const out = []; for (const [t, x, z, h, w, d, v] of W.houses) {
    if (t !== 3) continue; const [fx, fz] = forward(h), [rx, rz] = right(h), at = (u, o) => [x + rx * u + fx * o, z + rz * u + fz * o], n = roads.nearest(...at(0, d / 2), 12, r => r.k === 'street'); if (!n || n.edge > 9 || n.edge < 1) continue;
    const s = v & 1 ? -1 : 1, k = w / 7, open = v & 128 && (v & 4 ? -1 : 1) * s < 0, [a, b] = (open ? [-1.5, 3.3] : [-3.3, 1.5]).map(q => q * s * k); out.push([at(a, d / 2 - 0.3), at(b, d / 2 - 0.3), at(b, d / 2 + n.edge + 0.15), at(a, d / 2 + n.edge + 0.15)]);
  } return out;
}
// The paving around the court of the main park: [x, z] for a place [u, v] measured from the middle of the court, and every paved piece as an outline on the map.
export const courtPlace = C => { const [fx, fz] = forward(C.h), [rx, rz] = right(C.h); return (u, v) => [C.x + rx * u + fx * v, C.z + rz * u + fz * v]; };
export function parkPaths(W) { const at = courtPlace(W.court); return (W.park?.paths ?? []).map(([p, w]) => [p.map(q => at(...q)), w]); }
export function parkPaving(W) { const at = courtPlace(W.court); return [...W.park?.paved ?? [], ...W.park?.play ? [W.park.play.edge, W.park.gym, W.park.pebbles] : [], ...W.park ? [W.park.rubber] : []].map(p => p.map(q => at(...q))); }
export const HOOP = 8.85; // where the post of the hoop stands, from the middle of the court
