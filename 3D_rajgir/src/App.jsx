import { useEffect, useRef, useState } from 'react';
import landmarks from './landmarks.json';
import { MOODS, SEASONS, applyMood, createMap, flyToPlace, flyToRegion, playIntro, setSeason } from './map.js';
import { INTROS, PROJECT, REGIONS, TOURS, regionOf } from './regions.js';

const landmark = (id) => landmarks.find((l) => l.id === id);

export default function App() {
  const box = useRef(null);
  const map = useRef(null);
  const skip = useRef(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [scene, setScene] = useState(null); // { intro, shot } while an intro plays
  const [region, setRegion] = useState('all');
  const [tour, setTour] = useState(null); // { id, step }
  const [selected, setSelected] = useState(null);
  const [places, setPlaces] = useState([]);
  const [satellite, setSatellite] = useState(false);
  const [mood, setMood] = useState('Day');
  const [season, setSeasonName] = useState('Dry season');
  const [height, setHeight] = useState(1);

  const show = (place) => {
    setSelected(place);
    flyToPlace(map.current, place);
  };

  const pick = (place) => {
    setTour(null);
    show(place);
  };

  const goTo = (id) => {
    setTour(null);
    setSelected(null);
    setRegion(id);
    flyToRegion(map.current, REGIONS[id].view);
  };

  const visit = (id, step) => {
    setTour({ id, step });
    show(landmark(TOURS[id].stops[step]));
  };

  const play = (id) => {
    const intro = INTROS[id];
    setTour(null);
    setSelected(null);
    skip.current = playIntro(map.current, intro.shots, {
      onShot: (shot) => setScene({ intro, shot }),
      onEnd: () => setScene(null),
    });
  };

  useEffect(() => {
    try {
      map.current = createMap(box.current, { landmarks, onSelect: pick, onPlaces: setPlaces });
    } catch (error) {
      console.error(error);
      setFailed(true);
      return;
    }
    map.current.once('load', () => {
      setReady(true);
      play('magadh');
    });
    return () => map.current.remove();
  }, []);

  useEffect(() => {
    if (ready) map.current.setLayoutProperty('satellite', 'visibility', satellite ? 'visible' : 'none');
  }, [ready, satellite]);

  useEffect(() => {
    if (ready) applyMood(map.current, mood);
  }, [ready, mood]);

  useEffect(() => {
    if (ready) setSeason(map.current, season);
  }, [ready, season]);

  useEffect(() => {
    if (ready) map.current.setTerrain({ source: 'terrain', exaggeration: height });
  }, [ready, height]);

  const searchable = [...landmarks, ...places];
  const search = (e) => {
    const hit = searchable.find((p) => p.name === e.target.value);
    if (!hit) return;
    pick(hit);
    e.target.value = '';
  };

  const listed = landmarks.filter((l) => region === 'all' || regionOf(l.coords) === region);
  const caption = scene?.intro.shots[scene.shot].caption;
  const stops = tour && TOURS[tour.id].stops;

  return (
    <div className="app">
      <div ref={box} className="map" />
      {failed && (
        <p className="notice">
          The 3D map needs WebGL 2. Turn on hardware acceleration in your browser, or try another one.
        </p>
      )}
      {!ready && !failed && <p className="notice">Loading the map…</p>}
      {scene && (
        <>
          <div className="caption" key={scene.shot} aria-live="polite">
            {caption ? (
              <p>{caption}</p>
            ) : (
              <>
                <h1 lang="hi">{scene.intro.hindi}</h1>
                <p className="tagline">
                  {scene.intro.name}. {scene.intro.tagline}
                </p>
              </>
            )}
          </div>
          <button className="skip glass" onClick={() => skip.current()}>
            Skip intro
          </button>
        </>
      )}
      {ready && !scene && (
        <>
          <nav className="side glass" aria-label="Places">
            <h1>
              <span lang="hi">{PROJECT.hindi}</span> {PROJECT.name}
            </h1>
            <div className="regions" role="group" aria-label="Regions">
              {Object.entries(REGIONS).map(([id, { name }]) => (
                <button key={id} aria-pressed={region === id} onClick={() => goTo(id)}>
                  {name}
                </button>
              ))}
            </div>
            <input
              type="search"
              list="place-names"
              placeholder="Search places"
              aria-label="Search places"
              onChange={search}
            />
            <datalist id="place-names">
              {searchable.map((p) => (
                <option key={p.id} value={p.name} />
              ))}
            </datalist>
            <ul>
              {listed.map((p) => (
                <li key={p.id}>
                  <button aria-current={selected?.id === p.id} onClick={() => pick(p)}>
                    {p.name}
                  </button>
                </li>
              ))}
            </ul>
            <select aria-label="Guided tours" value={tour?.id ?? ''} onChange={(e) => visit(e.target.value, 0)}>
              <option value="" disabled>
                Take a guided tour
              </option>
              {Object.entries(TOURS).map(([id, { name }]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </nav>
          {tour && (
            <div className="tour glass" aria-live="polite">
              <span>
                {TOURS[tour.id].name}, stop {tour.step + 1} of {stops.length}. A flyover, not a road route.
              </span>
              <button disabled={tour.step === 0} onClick={() => visit(tour.id, tour.step - 1)}>
                Previous
              </button>
              <button disabled={tour.step === stops.length - 1} onClick={() => visit(tour.id, tour.step + 1)}>
                Next
              </button>
              <button onClick={() => setTour(null)}>Exit tour</button>
            </div>
          )}
          <div className="controls glass">
            <button aria-pressed={satellite} onClick={() => setSatellite(!satellite)}>
              Satellite
            </button>
            <label>
              Light
              <select value={mood} onChange={(e) => setMood(e.target.value)}>
                {Object.keys(MOODS).map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
            </label>
            <label title="An illustration, not current water levels">
              Rivers
              <select value={season} onChange={(e) => setSeasonName(e.target.value)}>
                {Object.keys(SEASONS).map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
            <label>
              Hill height {height.toFixed(1)}×
              <input
                type="range"
                min="1"
                max="3"
                step="0.1"
                value={height}
                onChange={(e) => setHeight(Number(e.target.value))}
              />
            </label>
            <button onClick={() => play(region === 'rajgir' ? 'rajgir' : 'magadh')}>Replay intro</button>
          </div>
          {selected && (
            <aside className="panel glass" aria-label={selected.name}>
              <button className="close" aria-label="Close" onClick={() => setSelected(null)}>
                ✕
              </button>
              {selected.hindi && (
                <p className="hindi" lang="hi">
                  {selected.hindi}
                </p>
              )}
              <h2>{selected.name}</h2>
              <p>
                {selected.text ??
                  'This place is mapped in OpenStreetMap. Its history has not been added here yet.'}
              </p>
              {selected.approx && <p className="approx">Approximate position. {selected.approx}</p>}
              <p className="small">
                {selected.coords[1].toFixed(5)}° N, {selected.coords[0].toFixed(5)}° E, from{' '}
                <a href={selected.coordSource.url} target="_blank" rel="noreferrer">
                  {selected.coordSource.label}
                </a>
                {selected.source && (
                  <>
                    . History from{' '}
                    <a href={selected.source.url} target="_blank" rel="noreferrer">
                      {selected.source.label}
                    </a>
                  </>
                )}
              </p>
              <a
                className="directions"
                href={`https://www.google.com/maps/dir/?api=1&destination=${selected.coords[1]},${selected.coords[0]}`}
                target="_blank"
                rel="noreferrer"
              >
                Get directions
              </a>
            </aside>
          )}
        </>
      )}
    </div>
  );
}
