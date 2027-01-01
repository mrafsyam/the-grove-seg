// The clock: what the light is like at each hour, and how fast time goes by. Hours run from 0 to 24. No rendering here, so it can be tested in Node.
export const PACE = 1 / 120; // hours a second: a day takes 48 minutes
// The one clock: worked out from the real time, so that it is the same for everybody and goes on while the server is restarted. Nobody can change it.
export const worldClock = (ms = Date.now()) => { const t = ms / 1000 * PACE; return { hour: t % 24, day: Math.floor(t / 24) }; };
const KEYS = [[0, 'night'], [6.4, 'night'], [7.15, 'dusk'], [8.4, 'day'], [17.4, 'day'], [18.95, 'dusk'], [19.9, 'night'], [24, 'night']]; // sunrise is at about seven all year, sunset twelve hours later
const ease = k => k * k * (3 - 2 * k);
export const wrap = h => ((h % 24) + 24) % 24;
// The two looks of the sky that this hour lies between, and how far it is from the first to the second.
export function lookAt(h) { h = wrap(h); const i = KEYS.findIndex(([t]) => t > h), [t0, a] = KEYS[i - 1], [t1, b] = KEYS[i]; return { a, b, k: a === b ? 0 : ease((h - t0) / (t1 - t0)) }; }
// Where the light comes from: the sun from east through south to west, then the moon. az: 0 is east, a quarter turn is south.
export function sunAt(h) { h = wrap(h); const up = h >= 7 && h < 19, t = up ? (h - 7) / 12 : wrap(h - 19) / 12; return { az: up ? 0.12 + t * 2.52 : 2.64 + t * 3.763, el: Math.max(0.2, Math.sin(Math.PI * t) * (up ? 1.15 : 1)) }; }
export const isDark = h => wrap(h) < 7 || wrap(h) >= 18.9;
const LIT = [[0, 0.2], [1.5, 0.05], [5, 0.06], [6, 0.35], [7, 0.4], [8, 0.1], [18, 0.25], [19.5, 0.8], [22, 0.75], [23, 0.45], [24, 0.2]];
export function litAt(h) { h = wrap(h); const i = LIT.findIndex(([t]) => t > h), [t0, a] = LIT[i - 1], [t1, b] = LIT[i]; return a + (b - a) * (h - t0) / (t1 - t0); } // the share of homes with a light on
export const partOf = h => (h = wrap(h), h >= 5 && h < 12 ? 'morning' : h >= 12 && h < 14 ? 'noon' : h >= 14 && h < 19 ? 'day' : 'night');
export const clockText = h => { const m = Math.floor(wrap(h) * 60 + 1e-6), q = Math.floor(m / 60); return `${q % 12 || 12}:${String(m % 60).padStart(2, '0')} ${q < 12 ? 'am' : 'pm'}`; };
export const hash = text => { let a = 2166136261; for (const c of String(text)) a = Math.imul(a ^ c.charCodeAt(0), 16777619); a ^= a >>> 15; a = Math.imul(a, 0x2c1b3c6d); a ^= a >>> 12; a = Math.imul(a, 0x297a2d39); return ((a ^ (a >>> 15)) >>> 0) / 4294967296; };
