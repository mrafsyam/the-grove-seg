// Downloads the raw OpenStreetMap tiles for the play area into data/osm/.
import { mkdirSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const boxes = ['103.568,1.481,103.575,1.491', '103.568,1.491,103.575,1.501',
  '103.575,1.481,103.585,1.491', '103.585,1.481,103.595,1.491',
  '103.575,1.491,103.585,1.501', '103.585,1.491,103.595,1.501',
  '103.568,1.501,103.575,1.511', '103.575,1.501,103.585,1.511', '103.585,1.501,103.595,1.511'];
mkdirSync('data/osm', { recursive: true });
for (const [i, b] of boxes.entries()) {
  const url = `https://api.openstreetmap.org/api/0.6/map.json?bbox=${b}`;
  // curl honours proxy settings that Node's fetch ignores
  const body = execFileSync('curl', ['-sSf', '-m', '60', '-A', 'osm-map-build/1.0', url], { maxBuffer: 1 << 28 });
  writeFileSync(`data/osm/${i}.json`, body);
  console.log(b, body.length);
}
