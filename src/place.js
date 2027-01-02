// Where you were, kept in this tab, so that a refresh of the page brings you back there instead of to the guardhouse.
const KEY = 'grove-here', KINDS = ['walk', 'rt5', 'kid', 'car', 'bike'], LIFE = 12 * 3600e3; // no longer than this
const two = v => Math.round(v * 1000) / 1000, good = (...v) => v.every(Number.isFinite);
const spot = p => ({ x: two(p.x), y: two(p.y ?? 0), z: two(p.z), h: two(p.h), climb: two(p.climb ?? 0), tilt: two(p.tilt ?? 0) });
const sound = p => p && good(p.x, p.y, p.z, p.h, p.climb, p.tilt) && Math.abs(p.x) < 1e4 && Math.abs(p.z) < 1e4 && Math.abs(p.y) < 500;
// o: { name, kind, at, i, model, camH, yaw, pitch, cam, parked, home, cars, bikes }; i and model: the car or motorbike you are on;
// cars and bikes: { i, model, x, y, z, h } of those that no longer stand where the map has them
export function keep(store, o, now = Date.now()) {
  const moved = l => (l ?? []).map(c => ({ ...spot(c), i: c.i, model: c.model }));
  try { store.setItem(KEY, JSON.stringify({ ...o, t: now, at: spot(o.at), camH: two(o.camH), yaw: two(o.yaw), pitch: two(o.pitch), parked: o.parked && { ...spot(o.parked), kind: o.parked.kind }, cars: moved(o.cars), bikes: moved(o.bikes) })); } catch { /* private mode, or no room */ }
}
export function forget(store) { try { store.removeItem(KEY); } catch { /* private mode */ } }
// What was kept for this player, or null. Everything in it that makes no sense is left out.
export function recall(store, name, now = Date.now()) {
  let o; try { o = JSON.parse(store.getItem(KEY)); } catch { return null; }
  if (!o || !name || o.name !== name || !KINDS.includes(o.kind) || !sound(o.at) || !(now - o.t < LIFE)) return null;
  const moved = l => Array.isArray(l) ? l.filter(c => sound(c) && Number.isInteger(c.i)) : [], angle = v => good(v) ? v : 0;
  return { ...o, camH: good(o.camH) ? o.camH : o.at.h, yaw: angle(o.yaw), pitch: angle(o.pitch), cam: [0, 1, 2].includes(o.cam) ? o.cam : 0, parked: sound(o.parked) ? o.parked : null, home: o.home && typeof o.home.open === 'object' && Array.isArray(o.home.lit) ? o.home : null, cars: moved(o.cars), bikes: moved(o.bikes) };
}
