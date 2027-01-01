// The cats' names. They live on the game server, or in the shared store of the page if it has one, so that everybody who
// plays sees the same ones, and a change reaches the others while they play. Without either they are kept on this device.
export const LONGEST = 14;
export const tidy = t => [...String(t ?? '').normalize('NFC').replace(/\p{C}/gu, '').replace(/\s+/g, ' ').trim()].slice(0, LONGEST).join('').trim();
const within = (p, ms) => { let t; return Promise.race([p, new Promise((_, no) => { t = setTimeout(() => no({ code: 'timeout' }), ms); })]).finally(() => clearTimeout(t)); };

// The address of the names, from that of the game server
export const catsAt = server => server ? new URL('cats', server.replace(/^ws/, 'http').replace(/\/?$/, '/')).href : '';

// at: where the game server keeps the names, if there is one, asked again every `every` ms; claude: the page's window.claude, if any; box: { get(), set(names) } on this device; changed(names) is called at every change
export function catNames({ at, ask = (...a) => fetch(...a), every = 30000, claude, box, wait = 10000, pause = 1200 }, changed = () => {}) {
  let names = {}, where = 'waiting', may = null, db = null; // where: 'waiting', 'shared' or 'device'; may: whether this player may change names, null if not told
  const put = n => { names = n; changed(names); }, here = () => { where = 'device'; put(kept()); };
  const listen = () => db.collection('cats').onSnapshot(s => put(Object.fromEntries(s.docs.map(d => [d.id, tidy(d.data()?.name)]).filter(([, v]) => v))), e => { if (e?.code === 'unavailable') setTimeout(listen, pause * 5); });
  const kept = () => Object.fromEntries(Object.entries(box.get() ?? {}).map(([k, v]) => [k, tidy(v)]).filter(([, v]) => v));
  // from the server: shown at once as they were last time, then as they are. An answer that set out before a change of your own is dropped.
  let turn = 0; const take = cats => { const n = Object.fromEntries(Object.entries(cats ?? {}).map(([k, v]) => [k, tidy(v)]).filter(([, v]) => v)); if (JSON.stringify(n) !== JSON.stringify(names)) { put(n); box.set(n); } };
  const look = async () => { const mine = turn; try { const r = await within(ask(at, { cache: 'no-store' }), wait); if (r.ok) { const { cats } = await r.json(); if (mine === turn) take(cats); } } catch { /* next time */ } };
  const give = async (cat, name) => { turn++; try { const r = await within(ask(`${at}/${cat}`, { method: 'POST', body: JSON.stringify({ name }) }), wait); if (r.ok) { take((await r.json()).cats); return 'saved'; } return { 403: 'refused', 429: 'often' }[r.status] ?? 'later'; } catch { return 'later'; } finally { turn++; } };
  const ready = (async () => {
    if (at) { where = 'shared'; put(kept()); await look(); const t = setInterval(() => { if (!globalThis.document?.hidden) look(); }, every); t.unref?.(); return; }
    db = claude?.use ? await claude.use('db').catch(() => null) : null; if (!db) return here(); where = 'shared'; listen();
    try { may = await (await claude.use('user'))?.can('data.write') ?? null; } catch { may = null; }
  })();
  const write = async (cat, name) => { const once = () => within(db.doc('cats/' + cat).set({ name }), wait); try { await once(); } catch (e) { if (e?.code !== 'unavailable') throw e; await new Promise(r => setTimeout(r, pause)); await once(); } };
  return {
    ready, get where() { return where; }, get may() { return may !== false; }, of: cat => names[cat] ?? '',
    // Resolves to 'saved', or why not: 'empty', 'refused' (this player may not), 'later' (no connection), 'often' (too many changes)
    async set(cat, text) {
      const name = tidy(text); if (!name) return 'empty'; if (where === 'waiting') try { await within(ready, wait); } catch { return 'later'; }
      if (name === names[cat]) return 'saved'; if (where === 'device') { put({ ...names, [cat]: name }); box.set(names); return 'saved'; }
      if (at) return give(cat, name); if (may === false) return 'refused'; try { await write(cat, name); } catch (e) { if (e?.code === 'invalid_argument') { may = false; return 'refused'; } return 'later'; }
      put({ ...names, [cat]: name }); return 'saved';
    },
  };
}
