import * as maplibregl from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import { monumentsLayer } from './monuments.js';
import { BIHAR, MAJOR } from './regions.js';

// MapLibre 6 cannot find its own worker once Vite has bundled it.
maplibregl.setWorkerUrl(workerUrl);

const DEM = {
  type: 'raster-dem',
  url: 'https://tiles.mapterhorn.com/tilejson.json',
  attribution: '<a href="https://mapterhorn.com/attribution">Terrain © Mapterhorn</a>',
};

const NAME = ['coalesce', ['get', 'name:en'], ['get', 'name_en'], ['get', 'name']];
const LABEL = { 'text-color': '#ffffff', 'text-halo-color': '#12312b', 'text-halo-width': 1.4 };

const oneOf = (classes) => ['in', ['get', 'class'], ['literal', classes]];
const fill = (id, sourceLayer, classes, color) => ({
  id,
  type: 'fill',
  source: 'osm',
  'source-layer': sourceLayer,
  filter: oneOf(classes),
  paint: { 'fill-color': color },
});
const road = (id, classes, color, thin, wide, minzoom) => ({
  id,
  type: 'line',
  source: 'osm',
  'source-layer': 'transportation',
  minzoom,
  filter: oneOf(classes),
  layout: { 'line-cap': 'round', 'line-join': 'round' },
  paint: {
    'line-color': color,
    'line-width': ['interpolate', ['exponential', 1.5], ['zoom'], 11, thin, 17, wide],
  },
});
const label = (id, sourceLayer, font, size, minzoom, filter) => ({
  id,
  type: 'symbol',
  source: 'osm',
  'source-layer': sourceLayer,
  minzoom,
  ...(filter && { filter }),
  layout: { 'text-field': NAME, 'text-font': [font], 'text-size': size },
  paint: LABEL,
});

const style = {
  version: 8,
  projection: { type: 'mercator' }, // the three.js layer assumes mercator
  glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
  sources: {
    osm: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' },
    terrain: DEM,
    hillshade: DEM,
    satellite: {
      type: 'raster',
      tiles: ['https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2024_3857/default/g/{z}/{y}/{x}.jpg'],
      tileSize: 256,
      maxzoom: 14, // 10 m imagery has no more detail than this
      attribution:
        '<a href="https://s2maps.eu">Sentinel-2 cloudless - https://s2maps.eu</a> by <a href="https://eox.at">EOX IT Services GmbH</a> (Contains modified Copernicus Sentinel data 2024)',
    },
  },
  terrain: { source: 'terrain', exaggeration: 1 },
  layers: [
    { id: 'ground', type: 'background', paint: { 'background-color': '#b5b486' } },
    fill('grass', 'landcover', ['grass', 'farmland'], '#a3ad6c'),
    fill('rock', 'landcover', ['rock', 'sand'], '#a8957a'),
    fill('town', 'landuse', ['residential', 'commercial', 'industrial'], '#c3bba6'),
    fill('forest', 'landcover', ['wood'], '#53713f'),
    { id: 'satellite', type: 'raster', source: 'satellite', layout: { visibility: 'none' } },
    {
      id: 'relief',
      type: 'hillshade',
      source: 'hillshade',
      paint: {
        'hillshade-exaggeration': 0.45,
        'hillshade-shadow-color': '#24341f',
        'hillshade-highlight-color': '#fff2cf',
      },
    },
    { id: 'water', type: 'fill', source: 'osm', 'source-layer': 'water', paint: { 'fill-color': '#2d7084' } },
    {
      id: 'streams',
      type: 'line',
      source: 'osm',
      'source-layer': 'waterway',
      paint: { 'line-color': '#2d7084', 'line-width': 1.2 },
    },
    road('paths', ['path', 'track'], '#7d6238', 0.4, 2.5, 13),
    road('streets', ['minor', 'service'], '#f2ecda', 0.5, 7, 12),
    road('main-roads', ['tertiary', 'secondary'], '#fff6da', 1, 11, 9),
    road('highways', ['primary', 'trunk', 'motorway'], '#f0b94a', 1.6, 15, 6),
    road('railway', ['rail'], '#3f4543', 0.8, 3, 10),
    {
      id: 'buildings',
      type: 'fill-extrusion',
      source: 'osm',
      'source-layer': 'building',
      minzoom: 13,
      paint: {
        'fill-extrusion-color': '#dacfb9',
        // Where OpenStreetMap has no height, the tiles supply an estimate.
        'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 5],
        'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
      },
    },
    label('hill-names', 'mountain_peak', 'Noto Sans Italic', 14, 11),
    label('town-names', 'place', 'Noto Sans Bold', 15, 6, oneOf(['city', 'town', 'village'])),
  ],
};

const sky = (top, horizon, fog) => ({
  'sky-color': top,
  'horizon-color': horizon,
  'fog-color': fog,
  'sky-horizon-blend': 0.7,
  'horizon-fog-blend': 0.6,
  'fog-ground-blend': 0.75,
});

// Lighting is decorative: a sky plus one colour filter over the whole canvas.
export const MOODS = {
  Sunrise: { sky: sky('#7fa3c7', '#f6c79a', '#f1d6bd'), filter: 'sepia(0.18) brightness(0.96) saturate(1.1)' },
  Day: { sky: sky('#4f93cf', '#dbe9f0', '#d7e4e4'), filter: 'none' },
  Sunset: {
    sky: sky('#51618f', '#f2955a', '#e2a67e'),
    filter: 'sepia(0.3) saturate(1.35) brightness(0.86) hue-rotate(-8deg)',
  },
  Night: {
    sky: sky('#24386b', '#5b7196', '#4d6079'),
    filter: 'brightness(0.42) saturate(0.7) hue-rotate(18deg) contrast(1.1)',
  },
};

export function applyMood(map, mood) {
  map.setSky(MOODS[mood].sky);
  map.getCanvas().style.filter = MOODS[mood].filter;
}

const load = (file) =>
  fetch(`/geojson/${file}`)
    .then((r) => r.json())
    .catch(() => {
      console.warn(`public/geojson/${file} is missing. Run "npm run geo".`);
      return { type: 'FeatureCollection', features: [] };
    });

const toPlace = ({ geometry, properties }) => ({
  id: properties.osm,
  name: properties.name,
  coords: geometry.coordinates,
  coordSource: { label: 'OpenStreetMap', url: `https://www.openstreetmap.org/${properties.osm}` },
});

export function createMap(container, { landmarks, onSelect, onPlaces }) {
  const map = new maplibregl.Map({
    container,
    style,
    ...BIHAR,
    maxPitch: 80,
    canvasContextAttributes: { antialias: true },
  });

  map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'bottom-right');
  map.addControl(new maplibregl.FullscreenControl({ container: container.parentElement }), 'bottom-right');

  for (const place of landmarks) {
    const el = document.createElement('button');
    el.className = `marker ${place.side}${MAJOR.includes(place.id) ? ' major' : ''}`;
    el.setAttribute('aria-label', place.name);
    el.append(Object.assign(document.createElement('span'), { textContent: place.name }));
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      onSelect(place);
    });
    // The 6 px offset centres the dot, not the label, on the coordinate.
    new maplibregl.Marker({
      element: el,
      anchor: place.side,
      offset: [place.side === 'left' ? -6 : 6, 0],
    })
      .setLngLat(place.coords)
      .addTo(map);
  }

  const hideFarLabels = () => container.classList.toggle('far', map.getZoom() < 12.4);
  map.on('zoom', hideFarLabels);
  hideFarLabels();

  map.on('load', async () => {
    const [ropeways, places, sites] = await Promise.all(
      ['ropeways.geojson', 'places.geojson', 'sites.geojson'].map((file) => load(file)),
    );
    const stillness = matchMedia('(prefers-reduced-motion: reduce)').matches;
    map.addLayer(monumentsLayer({ ropeways: ropeways.features, sites: sites.features, animate: !stillness }));
    map.addSource('places', { type: 'geojson', data: places });
    map.addLayer({
      id: 'places',
      type: 'circle',
      source: 'places',
      minzoom: 13,
      paint: {
        'circle-radius': 4,
        'circle-color': '#ffffff',
        'circle-stroke-color': '#12312b',
        'circle-stroke-width': 2,
      },
    });
    map.addLayer({
      id: 'place-names',
      type: 'symbol',
      source: 'places',
      minzoom: 14.5,
      layout: {
        'text-field': ['get', 'name'],
        'text-font': ['Noto Sans Regular'],
        'text-size': 12,
        'text-anchor': 'top',
        'text-offset': [0, 0.7],
      },
      paint: LABEL,
    });

    map.on('click', 'places', (e) => onSelect(toPlace(e.features[0])));
    map.on('mouseenter', 'places', () => (map.getCanvas().style.cursor = 'pointer'));
    map.on('mouseleave', 'places', () => (map.getCanvas().style.cursor = ''));
    onPlaces(places.features.map(toPlace));
  });

  return map;
}

export const flyToPlace = (map, place) =>
  map.flyTo({ center: place.coords, zoom: 16, pitch: 65, bearing: 0, ...place.view, duration: 4000 });

export const flyToRegion = (map, view) => map.flyTo({ ...view, duration: 4500 });

// Illustrations, not current conditions. Only areas mapped as river change colour.
export const SEASONS = { 'Dry season': '#d2c08f', Monsoon: '#73857c' };
export const setSeason = (map, season) =>
  map.setPaintProperty('water', 'fill-color', ['match', ['get', 'class'], 'river', SEASONS[season], '#2d7084']);

// Plays a list of shots. Touching the map ends it; the returned function skips it.
export function playIntro(map, shots, { onShot, onEnd }) {
  const box = map.getCanvasContainer();
  const inputs = ['pointerdown', 'wheel', 'keydown'];
  let shot = 0;

  function end() {
    map.off('moveend', next);
    inputs.forEach((type) => box.removeEventListener(type, end, true));
    onEnd();
  }

  function next() {
    if (shot === shots.length) return end();
    onShot(shot);
    map.flyTo(shots[shot++]);
  }

  map.jumpTo(BIHAR);
  // Capture phase, so this runs before MapLibre reacts to the same input.
  inputs.forEach((type) => box.addEventListener(type, end, true));
  map.on('moveend', next);
  next();

  return () => {
    end();
    map.flyTo({ ...shots.at(-1), duration: 1500 });
  };
}
