// The small pictures in the character maker: every figure, face, haircut and top, side by side in src/man/samples.webp for men, samples-f.webp for women; the bottoms in samples-legs.webp and the shoes in samples-shoes.webp, men above women.
// Run the game's dev server first (npx vite --port 5199), then: node tools/shoot-samples.mjs [address] [lower: only the bottoms and the shoes]. Needs Playwright.
import fs from 'node:fs'; import { createRequire } from 'node:module';
import { FIELDS, FIRST, FOR, offers, RACKS, SAMPLES, SAMPLE_COLUMNS, SEXES, SUITS, idOf, usualShoe } from '../src/look.js';
const { chromium } = createRequire(import.meta.url)('playwright'), at = process.argv[2] ?? 'http://localhost:5199', SIZE = 168;
const HOW = { body: { at: 0.89, far: 5.3, turn: 0.3 }, face: { at: 1.61, far: 1.2, turn: 0.12 }, hair: { at: 1.59, far: 1.32, turn: 0.62 }, top: { at: 1.17, far: 2.75, turn: 0.35 } };
const plain = { ...FIRST, hairColour: 2, topColour: 6, wrapColour: 6 }, BEHIND = { pony: 1, half: 1, bandana: 1 }, HATS = new Set(['cap', 'beanie', 'bucket', 'bandana']);
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage(); await p.goto(at + '/tools/samples.html'); await p.waitForFunction('window.ready', null, { timeout: 60000 });
const done = []; // written at the end: a changed file makes the dev server reload the page
if (process.argv[3] !== 'lower') for (const sex of SEXES.keys()) {
const jobs = SAMPLES.map(([part, i, id]) => [{ ...plain, sex, ...SUITS[sex], ...(part === 'top' && sex ? { hair: 6 } : {}), ...(HATS.has(id) ? { wrapColour: 0 } : {}), [part]: i }, { ...HOW[part], ...(id === 'kid' ? { at: 0.5, far: 3.3 } : {}), turn: BEHIND[id] ?? HOW[part].turn, w: SIZE * 2, h: SIZE * 2 }, part === 'hair' && !offers(sex, id) || part === 'top' && !RACKS[sex].includes(id)]); // hair and tops that are not offered to them stay empty
const url = await p.evaluate(async ([jobs, size, cols]) => {
  const c = Object.assign(document.createElement('canvas'), { width: size * cols, height: size * Math.ceil(jobs.length / cols) }), g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
  for (const [i, [look, how, left]] of jobs.entries()) { if (left) continue; const im = new Image(); im.src = await window.shoot(look, how); await im.decode(); g.drawImage(im, i % cols * size, Math.floor(i / cols) * size, size, size); } return c.toDataURL('image/webp', 0.86);
}, [jobs, SIZE, SAMPLE_COLUMNS]);
done.push([new URL(`../src/man/samples${sex ? '-f' : ''}.webp`, import.meta.url), Buffer.from(url.split(',')[1], 'base64')]); console.log(jobs.length, 'pictures');
}
for (const [part, w, h, how] of [['legs', 150, 200, { at: 0.47, far: 2.95, turn: 0.45 }], ['shoes', 150, 150, { at: 0.11, far: 1.3, turn: 0.75 }]]) {
  const cols = FOR[part][0].length, jobs = [0, 1].flatMap(sex => FOR[part][sex].map(id => { const look = { ...plain, ...SUITS[sex], sex, [part]: FIELDS[part].findIndex(c => c[0] === id) }; look.shoeColour = usualShoe(idOf(look, 'shoes'), sex); if (part === 'shoes') look.legs = FIELDS.legs.findIndex(c => c[0] === 'bike'); return [look, { ...how, w: w * 2, h: h * 2 }]; }));
  const url = await p.evaluate(async ([jobs, w, h, cols]) => { const c = Object.assign(document.createElement('canvas'), { width: w * cols, height: h * 2 }), g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; for (const [i, [look, how]] of jobs.entries()) { const im = new Image(); im.src = await window.shoot(look, how); await im.decode(); g.drawImage(im, i % cols * w, Math.floor(i / cols) * h, w, h); } return c.toDataURL('image/webp', 0.88); }, [jobs, w, h, cols]);
  done.push([new URL(`../src/man/samples-${part}.webp`, import.meta.url), Buffer.from(url.split(',')[1], 'base64')]); console.log(part, jobs.length, 'pictures');
}
await b.close(); for (const [to, bytes] of done) fs.writeFileSync(to, bytes);
