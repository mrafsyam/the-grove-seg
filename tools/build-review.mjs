// Writes review/map.json, the slimmed-down world used by the map checking page.
import { readFileSync, writeFileSync } from 'node:fs';
const w = JSON.parse(readFileSync('data/world.json'));
const { about, ...grid } = JSON.parse(readFileSync('data/corrections.json')).grid;
const { grove, roads, areas, hills, landmarks, outline, mercanto, cafes, substations, court, garden, gardens, shops, houses, route } = w;
writeFileSync('review/map.json', JSON.stringify({ grid, grove, roads, areas, hills, landmarks, outline, mercanto, cafes, substations, court, path: garden.path, gardens, shops: shops.map(({ x, z, h, w, d }) => ({ x, z, h, w, d })), houses: houses.map(h => h.slice(0, 6)), route }));
