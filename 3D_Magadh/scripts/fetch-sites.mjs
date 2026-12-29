// Downloads the real outlines the models stand on: the lake, the ancient wall,
// the Nalanda ruins and the Venu Vana park.
import { mkdir, writeFile } from 'node:fs/promises';

const RAJGIR = '24.94,85.34,25.06,85.55';
const NALANDA = '25.1325,85.4405,25.1405,85.4475';
const GHORA_KATORA = 338613654;
const VENU_VANA = 215457512;

const query = `[out:json][timeout:120];
(
  way(${GHORA_KATORA});
  way(${VENU_VANA});
  way[natural=water](around:200,25.01612,85.41829);
  way[barrier=city_wall](${RAJGIR});
  way[historic=citywalls](${RAJGIR});
  way[name~"cyclopean",i](${RAJGIR});
  way[building=ruins](${NALANDA});
  way[ruins](${NALANDA});
  way[historic~"^(ruins|archaeological_site|monument|temple|monastery|building)$"](${NALANDA});
  nw[name~"temple.*3|sariput|सारिपुत्र",i](${NALANDA});
  nw[name~"buddh|बुद्ध",i](around:700,25.018,85.4983);
);
out geom;`;

const response = await fetch('https://overpass-api.de/api/interpreter', {
  method: 'POST',
  headers: { 'User-Agent': 'rajgir-3d-map (local development)' },
  body: new URLSearchParams({ data: query }),
});

if (!response.ok) {
  throw new Error(`Overpass answered ${response.status}. Wait a minute and run "npm run geo" again.`);
}

const { elements } = await response.json();

const EAST = 111_320 * Math.cos((25.05 * Math.PI) / 180); // metres per degree of longitude
const NORTH = 111_320;

const area = (ring) =>
  Math.abs(
    ring
      .slice(1)
      .reduce((sum, [x, y], i) => sum + (ring[i][0] * y - x * ring[i][1]) * EAST * NORTH, 0) / 2,
  );

const range = (values) => [Math.min(...values), Math.max(...values)];

function kindOf({ id, type, tags = {} }, lng) {
  const name = `${tags['name:en'] ?? ''} ${tags.name ?? ''}`;
  if (type === 'way' && id === VENU_VANA) return 'grove';
  if (tags.natural === 'water') return 'water';
  if (/temple.*\b3\b|sariput|सारिपुत्र/i.test(name)) return 'temple-3';
  if (tags.barrier === 'city_wall' || tags.historic === 'citywalls' || /cyclopean/i.test(name)) return 'wall';
  return lng > 85.48 ? 'statue' : 'ruin';
}

const features = [];
for (const element of elements) {
  const line = element.geometry?.map((p) => [p.lon, p.lat]) ?? [[element.lon, element.lat]];
  const [west, east] = range(line.map((p) => p[0]));
  const [south, north] = range(line.map((p) => p[1]));
  const centre = [(west + east) / 2, (south + north) / 2];
  const kind = kindOf(element, centre[0]);
  const closed = line.length > 3 && String(line[0]) === String(line.at(-1));

  let geometry;
  if (kind === 'statue' || kind === 'temple-3') geometry = { type: 'Point', coordinates: centre };
  else if (kind === 'wall') geometry = line.length > 1 && { type: 'LineString', coordinates: line };
  else if (closed) geometry = { type: 'Polygon', coordinates: [line] };
  if (!geometry) continue;

  // The outline of the whole Nalanda site is not a building.
  if (kind === 'ruin' && (area(line) < 20 || area(line) > 12_000)) continue;

  const size = ((east - west) * EAST + (north - south) * NORTH) / 2;
  features.push({ type: 'Feature', geometry, properties: { kind, size, osm: `${element.type}/${element.id}` } });
}

const out = new URL('../public/geojson/', import.meta.url);
await mkdir(out, { recursive: true });
await writeFile(new URL('sites.geojson', out), JSON.stringify({ type: 'FeatureCollection', features }));

const MISSING = {
  water: 'no animated water',
  wall: 'the Cyclopean Wall will not be drawn',
  ruin: 'the Nalanda monastery walls will not be drawn',
  'temple-3': 'Nalanda Temple 3 will not be drawn',
  grove: 'no bamboo at Venu Vana',
  statue: 'the Buddha will stand at the centre of the lake outline',
};

console.log('\nOutlines for the 3D models:');
for (const [kind, effect] of Object.entries(MISSING)) {
  const count = features.filter((f) => f.properties.kind === kind).length;
  console.log(count ? `ok   ${kind}: ${count}` : `none ${kind}: ${effect}`);
}
