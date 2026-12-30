// node tools/cell.mjs F7 ... prints each grid cell's corner and centre in map metres.
import { readFileSync } from 'node:fs';
const { x0, z0, size, cols, rows, above } = JSON.parse(readFileSync('data/corrections.json')).grid;
for (const name of process.argv.slice(2)) {
  const m = /^([A-Z])(-?\d+)$/i.exec(name), c = m && m[1].toUpperCase().charCodeAt(0) - 65, r = m && m[2] - 1;
  if (!m || c >= cols || r < -above || r >= rows) { console.log(name, 'is not on the grid'); continue; }
  const x = x0 + c * size, z = z0 + r * size;
  console.log(name.toUpperCase(), { x: [x, x + size], z: [z, z + size], centre: [x + size / 2, z + size / 2] });
}
