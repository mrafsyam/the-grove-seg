// What stands along the way in from the main road, as in the film of the real drive: how much room each thing takes. No rendering here, so it can be tested in Node.
import { RoadIndex, forward, right } from './geo.js';

// What you bump into: boxes [sideways, forwards, width, depth] or posts [sideways, forwards, radius], from the middle of the thing. Whatever is not listed can be walked through or stepped over.
export const ROOM = {
  bin: { posts: [[0, 0, 0.26]] }, binFull: { posts: [[0, 0, 0.26]] }, hydrant: { posts: [[0, 0, 0.16]] }, roadSign: { posts: [[0, 0, 0.07]] }, creamPost: { posts: [[0, 0, 0.17]] }, pole: { posts: [[0, 0, 0.07]] }, flood: { posts: [[0, 0, 0.14]] }, rack: { boxes: [[0, 0, 1.5, 0.4]] },
  cypress: { posts: [[0, 0, 0.3]] }, pine: { posts: [[0, 0, 0.18]] }, layered: { posts: [[0, 0, 0.16]] }, motorbike: { boxes: [[0, 0, 0.5, 1.8]] }, tourer: { boxes: [[0, 0, 0.55, 1.95]] }, barrierRed: { boxes: [[0, 0, 1.5, 0.46]] }, barrierWhite: { boxes: [[0, 0, 1.5, 0.46]] }, divider: { boxes: [[0, 0, 0.46, 1]] },
  generator: { boxes: [[0, 0, 1.9, 1.05]] }, telecom: { boxes: [[0, 0, 1.25, 0.55]] }, planks: { boxes: [[0, 0, 2.3, 0.7]] }, signWall: { boxes: [[0.9, 0, 11, 0.4], [-5.9, 0, 2, 0.5]] }, cornerWall: { boxes: [[0, 0, 4, 0.4]] }, hoarding: { boxes: [[0, 0, 2.5, 0.14]] }, container: { boxes: [[0, 0, 13, 3.2]] },
  gable: { posts: [-1, 1].flatMap(s => [-1, 1].map(t => [s * 1.45, t * 2.05, 0.3])) , boxes: [[0, 1.35, 1.9, 0.5], [0, -1.35, 1.9, 0.5]] }, bench: { boxes: [[0, 0, 1.9, 0.45]] }, cube: { boxes: [[0, 0, 0.95, 0.45]] }, blueBin: { posts: [[0, 0, 0.3]] }, firPosts: { boxes: [[0, 0, 0.55, 0.2]] }, roundSign: { posts: [[0, 0, 0.06]] }, bikePink: { boxes: [[0, 0, 0.4, 1.2]] }, bikeBlue: { boxes: [[0, 0, 0.4, 1.2]] },
  walker: { boxes: [[0, 0, 1.4, 0.9]] }, wheels: { boxes: [[0, 0, 0.6, 0.9]] }, legPress: { boxes: [[0, 0.1, 0.5, 1.2]] }, skip: { boxes: [[0, 0, 1.75, 3.1]] }, topiary: { posts: [[0, 0, 0.3]] }, hedgeDark: { boxes: [[0, 0, 2, 0.9]] }, hedgeGreen: { boxes: [[0, 0, 2, 0.9]] }, hedgeRed: { boxes: [[0, 0, 2, 0.8]] },
  steps: { boxes: [[-1.25, 3.2, 0.22, 5.6], [1.25, 3.2, 0.22, 5.6]] }, hut: { posts: [[-1.8, -1.55, 0.2], [1.8, -1.55, 0.2], [-1.8, 1.55, 0.2], [1.8, 1.55, 0.2]] }, playground: { boxes: [[0, 0, 2.2, 2.2], [0, -3.1, 0.7, 3.4]] }, pedestal: { posts: [[0, 0, 0.24]] },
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
export function parkPaving(W) { const at = courtPlace(W.court); return [...W.park?.paved ?? [], ...W.park ? [W.park.rubber] : []].map(p => p.map(q => at(...q))); }
export const HOOP = 8.85; // where the post of the hoop stands, from the middle of the court
