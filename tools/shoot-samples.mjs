// The small pictures in the character maker: every figure, face, haircut, top and pair of trousers, side by side in src/man/samples.webp for men, samples-f.webp for women.
// Run the game's dev server first (npx vite --port 5199), then: node tools/shoot-samples.mjs [address]. Needs Playwright.
import fs from 'node:fs'; import { createRequire } from 'node:module';
import { FIRST, offers, RACKS, SAMPLES, SAMPLE_COLUMNS, SEXES, SUITS } from '../src/look.js';
const { chromium } = createRequire(import.meta.url)('playwright'), at = process.argv[2] ?? 'http://localhost:5199', SIZE = 168;
const HOW = { body: { at: 0.89, far: 5.3, turn: 0.3 }, face: { at: 1.61, far: 1.2, turn: 0.12 }, hair: { at: 1.59, far: 1.32, turn: 0.62 }, top: { at: 1.17, far: 2.75, turn: 0.35 }, legs: { at: 0.46, far: 3.05, turn: 0.45 } };
const plain = { ...FIRST, hairColour: 2, topColour: 6, wrapColour: 6 }, BEHIND = { pony: 1, half: 1, bandana: 1 }, HATS = new Set(['cap', 'beanie', 'bucket', 'bandana']);
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage(); await p.goto(at + '/tools/samples.html'); await p.waitForFunction('window.ready', null, { timeout: 60000 });
const done = []; // written at the end: a changed file makes the dev server reload the page
for (const sex of SEXES.keys()) {
const jobs = SAMPLES.map(([part, i, id]) => [{ ...plain, sex, ...SUITS[sex], ...(part === 'top' && sex ? { hair: 6 } : {}), ...(HATS.has(id) ? { wrapColour: 0 } : {}), [part]: i }, { ...HOW[part], ...(id === 'kid' ? { at: 0.5, far: 3.3 } : {}), turn: BEHIND[id] ?? HOW[part].turn, w: SIZE * 2, h: SIZE * 2 }, part === 'hair' && !offers(sex, id) || part === 'top' && !RACKS[sex].includes(id)]); // hair and tops that are not offered to them stay empty
const url = await p.evaluate(async ([jobs, size, cols]) => {
  const c = Object.assign(document.createElement('canvas'), { width: size * cols, height: size * Math.ceil(jobs.length / cols) }), g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
  for (const [i, [look, how, left]] of jobs.entries()) { if (left) continue; const im = new Image(); im.src = await window.shoot(look, how); await im.decode(); g.drawImage(im, i % cols * size, Math.floor(i / cols) * size, size, size); } return c.toDataURL('image/webp', 0.86);
}, [jobs, SIZE, SAMPLE_COLUMNS]);
done.push([new URL(`../src/man/samples${sex ? '-f' : ''}.webp`, import.meta.url), Buffer.from(url.split(',')[1], 'base64')]); console.log(jobs.length, 'pictures');
}
await b.close(); for (const [to, bytes] of done) fs.writeFileSync(to, bytes);
