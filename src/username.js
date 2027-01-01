// Usernames: what one may look like, and what the game asks the server about them. The server uses the same rules (server/accounts.mjs).
export const SHORT = 2, LONG = 20, CHANGES = 3; // characters; how often somebody may change their character
const clean = t => String(t ?? '').normalize('NFKC').replace(/\p{C}/gu, '').replace(/\s+/g, ' ').trim();
// { name } or { why }: what is wrong with it, for the player to read
export function check(text) {
  const name = clean(text), n = [...name].length; if (!n) return { why: '' }; if (n < SHORT) return { why: `Use at least ${SHORT} characters.` }; if (n > LONG) return { why: `Use ${LONG} characters at most.` };
  if (!/^[\p{L}\p{M}\p{N} ._-]+$/u.test(name)) return { why: 'Use only letters, numbers, spaces, dots, dashes and underscores.' }; if (!/[\p{L}\p{N}]/u.test(name)) return { why: 'Use at least one letter or number.' }; return { name };
}
export const same = name => clean(name).toLowerCase(); // capitals make no difference: Ali and ALI are one name
export const WHO = /^(dad|son|me:\d{1,2}(\.\d{1,2}){12,23})$/; // which character: Father, Son, or one somebody made (src/look.js)

const within = (p, ms) => { let t; return Promise.race([p, new Promise((_, no) => { t = setTimeout(() => no(new Error('slow')), ms); })]).finally(() => clearTimeout(t)); };
// server: wss://... Every answer is { ok: true, ... } or { ok: false, why }; why is 'taken', 'bad', 'wrong', 'often', 'none' (no changes left) or 'away' (no connection)
export function accountsAt(server, { ask = (...a) => fetch(...a), wait = 10000 } = {}) {
  const base = server.replace(/^ws/, 'http').replace(/\/?$/, '/') + 'players'; const go = async (path, body) => { try { const r = await within(ask(base + path, body ? { method: 'POST', body: JSON.stringify(body) } : { cache: 'no-store' }), wait), m = await r.json().catch(() => ({})); return r.ok ? { ok: true, ...m } : { ok: false, why: m.why ?? 'away' }; } catch { return { ok: false, why: 'away' }; } };
  return { free: name => go('/name/' + encodeURIComponent(name)), register: name => go('', { name }), enter: (name, code) => go('/enter', { name, code }), change: (name, key, who) => go('/character', { name, key, who }), see: (name, key) => go('/me', { name, key }) };
}
