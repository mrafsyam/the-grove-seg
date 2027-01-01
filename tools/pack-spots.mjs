// Writes data/spots.json: the places in the trees where the crows sit, and those on roofs, lamps and trees where the ghost stands. The game server needs them, and
// they come from the shapes that only the game draws. Run it again after trees, lamps or roofs have changed: npx vite --port 5211, then
// NODE_PATH=$(npm root -g) node tools/pack-spots.mjs http://localhost:5211
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright'), b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 200, height: 120 } })).newPage();
await p.goto(process.argv[2] ?? 'http://localhost:5211', { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.game?.world, null, { timeout: 120000 });
const spots = await p.evaluate(() => { const r = v => Math.round(v * 100) / 100, { perches, haunts } = window.game.world; return { perches: perches.map(q => [...q].map(r)), haunts: haunts.map(q => [q.kind, r(q.x), r(q.y), r(q.z)]) }; });
if (process.argv[3]) writeFileSync(process.argv[3], JSON.stringify(await p.evaluate(() => window.game.everybody.map(q => [q.name, q.home?.h.n, q.home?.h.y, q.home?.way.map(w => [w.x, w.z])])))); // to compare homes
await b.close(); writeFileSync(new URL('../data/spots.json', import.meta.url), JSON.stringify(spots)); console.log(spots.perches.length, 'perches,', spots.haunts.length, 'haunts');
