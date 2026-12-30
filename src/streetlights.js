// Street lights that are out for a few days, and the two or three that flicker. The same for everybody, because it only depends on the day.
// No rendering here, so it can be tested in Node.
import { hash } from './day.js';

export const nightOf = (day, hour) => day - (hour < 12 ? 1 : 0); // the night after midnight still belongs to the day before, so nothing gets mended while you look
// Each light has its own rhythm of three to five nights; in about one rhythm of nine it is broken
export const broken = (i, night) => { const long = 3 + Math.floor(hash(`long ${i}`) * 3), turn = Math.floor((night + Math.floor(hash(`from ${i}`) * long)) / long); return hash(`out ${i} ${turn}`) < 0.11; };
// Which ones flicker: two or three of the lights in The Grove, others every three nights
export function flickering(among, night) { const turn = Math.floor(night / 3), n = 2 + (hash(`how many ${turn}`) < 0.5 ? 0 : 1); return among.filter(i => !broken(i, night)).map(i => [hash(`flicker ${i} ${turn}`), i]).sort((a, b) => a[0] - b[0]).slice(0, n).map(q => q[1]); }
// How bright a flickering light is at time t in seconds, 0 to 1: steady for a while, then it stutters, and now and then it stays dark for a moment
export function flicker(i, t) {
  const at = t + hash(`phase ${i}`) * 100, part = Math.floor(at / 2.6), what = hash(`${i} ${part}`), k = at / 2.6 - part; if (what < 0.3) return 1; if (what > 0.85) return k < 0.1 ? 0.5 : 0.04;
  const q = hash(`${i} ${Math.floor(at * 14)}`); return q < 0.45 ? 0.08 : q < 0.6 ? 0.5 : 1;
}
