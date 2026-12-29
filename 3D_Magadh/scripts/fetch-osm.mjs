// Downloads the ropeway route and named places from OpenStreetMap,
// then compares src/landmarks.json with what OpenStreetMap has.
import { mkdir, readFile, writeFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const landmarks = JSON.parse(await readFile(new URL('src/landmarks.json', root), 'utf8'));

// south, west, north, east: Rajgir, the Nature Safari, Ghora Katora and Nalanda
const query = `[out:json][timeout:120][bbox:24.64,84.92,25.16,85.58];
way[aerialway~"^(chair_lift|gondola|cable_car|mixed_lift)$"];
out geom;
(
  nwr[name][historic];
  nwr[name][tourism~"^(attraction|museum|viewpoint|zoo|theme_park)$"];
  nwr[name][natural~"^(peak|hill|cave_entrance|hot_spring|water)$"];
  nwr[name][amenity=place_of_worship];
  nwr[name][leisure=park];
);
out center;`;

const response = await fetch('https://overpass-api.de/api/interpreter', {
  method: 'POST',
  headers: { 'User-Agent': 'rajgir-3d-map (local development)' },
  body: new URLSearchParams({ data: query }),
});

if (!response.ok) {
  throw new Error(
    `Overpass answered ${response.status}. It is often busy: wait a minute and run "npm run geo" again.`,
  );
}

const { elements } = await response.json();

// shortcut: flat-earth distance, fine within one district
const metres = ([lng1, lat1], [lng2, lat2]) =>
  Math.hypot((lng2 - lng1) * Math.cos((lat1 * Math.PI) / 180), lat2 - lat1) * 111_320;

const feature = (geometry, properties) => ({ type: 'Feature', geometry, properties });

const ropeways = elements
  .filter((e) => e.geometry && e.tags?.aerialway)
  .map((e) =>
    feature(
      { type: 'LineString', coordinates: e.geometry.map((p) => [p.lon, p.lat]) },
      {
        kind: e.tags.aerialway,
        name: e.tags['name:en'] ?? e.tags.name ?? 'Ropeway',
        osm: `way/${e.id}`,
      },
    ),
  );

const places = elements
  .filter((e) => !e.geometry && e.tags?.name && (e.center || e.lat))
  .map((e) =>
    feature(
      { type: 'Point', coordinates: [e.lon ?? e.center.lon, e.lat ?? e.center.lat] },
      {
        name: e.tags['name:en'] ?? e.tags.name,
        search: `${e.tags['name:en'] ?? ''} ${e.tags.name}`,
        osm: `${e.type}/${e.id}`,
      },
    ),
  );

const matches = (landmark, place) => new RegExp(landmark.match, 'i').test(place.properties.search);

console.log('\nLandmark positions compared with OpenStreetMap:');
for (const landmark of landmarks) {
  const distances = places
    .filter((p) => matches(landmark, p))
    .map((p) => ({ d: metres(landmark.coords, p.geometry.coordinates), p }))
    .sort((a, b) => a.d - b.d);
  const best = distances[0];
  console.log(
    best
      ? `${best.d > 250 ? 'CHECK' : 'ok '} ${landmark.name}: ${Math.round(best.d)} m from "${best.p.properties.name}" at [${best.p.geometry.coordinates}]`
      : `? ${landmark.name}: no matching name in OpenStreetMap`,
  );
}

// Places already shown as landmarks would otherwise appear twice.
const extra = places.filter(
  (p) => !landmarks.some((l) => matches(l, p) && metres(l.coords, p.geometry.coordinates) < 500),
);

const out = new URL('public/geojson/', root);
await mkdir(out, { recursive: true });
const save = (file, features) =>
  writeFile(new URL(file, out), JSON.stringify({ type: 'FeatureCollection', features }));

await save('ropeways.geojson', ropeways);
await save('places.geojson', extra);

console.log(`\nSaved ${ropeways.length} ropeway line(s) and ${extra.length} other places.`);
if (!ropeways.length) {
  console.log(
    'No ropeway is mapped here. Draw it at geojson.io as a LineString from the lower to the upper\n' +
      'station, then save it as public/geojson/ropeways.geojson.',
  );
}
