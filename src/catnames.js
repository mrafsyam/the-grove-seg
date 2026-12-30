// The cats' names. Inside the published page they live in the page's shared store, so that everybody who plays sees the
// same ones, and a change reaches the others while they play. Without that store they are kept on this device.
export const LONGEST = 14;
export const tidy = t => [...String(t ?? '').normalize('NFC').replace(/\p{C}/gu, '').replace(/\s+/g, ' ').trim()].slice(0, LONGEST).join('').trim();
const within = (p, ms) => { let t; return Promise.race([p, new Promise((_, no) => { t = setTimeout(() => no({ code: 'timeout' }), ms); })]).finally(() => clearTimeout(t)); };

// claude: the page's window.claude, if any; box: { get(), set(names) } on this device; changed(names) is called at every change
export function catNames({ claude, box, wait = 10000, pause = 1200 }, changed = () => {}) {
  let names = {}, where = 'waiting', may = null, db = null; // where: 'waiting', 'shared' or 'device'; may: whether this player may change names, null if not told
  const put = n => { names = n; changed(names); }, here = () => { where = 'device'; put(Object.fromEntries(Object.entries(box.get() ?? {}).map(([k, v]) => [k, tidy(v)]).filter(([, v]) => v))); };
  const listen = () => db.collection('cats').onSnapshot(s => put(Object.fromEntries(s.docs.map(d => [d.id, tidy(d.data()?.name)]).filter(([, v]) => v))), e => { if (e?.code === 'unavailable') setTimeout(listen, pause * 5); });
  const ready = (async () => {
    db = claude?.use ? await claude.use('db').catch(() => null) : null; if (!db) return here(); where = 'shared'; listen();
    try { may = await (await claude.use('user'))?.can('data.write') ?? null; } catch { may = null; }
  })();
  const write = async (cat, name) => { const once = () => within(db.doc('cats/' + cat).set({ name }), wait); try { await once(); } catch (e) { if (e?.code !== 'unavailable') throw e; await new Promise(r => setTimeout(r, pause)); await once(); } };
  return {
    ready, get where() { return where; }, get may() { return may !== false; }, of: cat => names[cat] ?? '',
    // Resolves to 'saved', or why not: 'empty', 'refused' (this player may not), 'later' (no connection)
    async set(cat, text) {
      const name = tidy(text); if (!name) return 'empty'; if (where === 'waiting') try { await within(ready, wait); } catch { return 'later'; }
      if (name === names[cat]) return 'saved'; if (where === 'device') { put({ ...names, [cat]: name }); box.set(names); return 'saved'; }
      if (may === false) return 'refused'; try { await write(cat, name); } catch (e) { if (e?.code === 'invalid_argument') { may = false; return 'refused'; } return 'later'; }
      put({ ...names, [cat]: name }); return 'saved';
    },
  };
}
