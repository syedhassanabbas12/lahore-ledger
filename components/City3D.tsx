'use client';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import type { Map as MlMap, Marker } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import lahore from '@/data/lahore.json';
import type { Project } from '@/data/projects';
import { band, type Station } from '@/lib/air';
import { landmarks, models } from '@/lib/landmarks';
import { stateLabel, verdict } from '@/lib/projects';
import { useArea } from '@/lib/store';

type Card = { title: string; ur?: string; text: string; href?: string; link?: string; more?: boolean };
type Show = 'landmarks' | 'projects' | 'air' | 'traffic';
const MM_ALAM: [number, number] = [74.3507, 31.5125];

const borderCard: Card = {
  title: 'Lahore’s border', ur: 'لاہور کی حد',
  text: 'The green line is Lahore District, as mapped by OpenStreetMap this autumn.', more: true,
};

export function City3D({ projects, traffic }: { projects: Project[]; traffic: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<MlMap | null>(null);
  const pins = useRef<Marker[]>([]);
  const [ready, setReady] = useState(false);
  const [broken, setBroken] = useState(false);
  const [show, setShow] = useState<Show>('landmarks');
  const [split, setSplit] = useState(false);
  const [photo, setPhoto] = useState(false);
  const [card, setCard] = useState<Card | null>(null);
  const [stations, setStations] = useState<Station[] | null>(null);
  const area = useArea();
  const wanted = useSearchParams().get('p');

  // The district is long from south-west to north-east, so on a phone it is turned to stand upright.
  const view = (low = 0) => {
    const b = box.current!, w = b.clientWidth, h = b.clientHeight, tall = h > w;
    const zoom = tall ? Math.min(8.92 + Math.log2(w / 390), 9.3 + Math.log2((h - low) / 727)) : 9.75 + Math.log2(Math.min(w / 1280, h / 740));
    return { center: (tall ? [74.355, 31.45] : [74.335, 31.462]) as [number, number], zoom, pitch: tall ? 46 : 56, bearing: tall ? 52 : -8, padding: { top: 30, bottom: low, left: 0, right: 0 } };
  };
  const whole = (m: MlMap, low = 0) => m.easeTo({ ...view(low), duration: 1800 });

  useEffect(() => {
    fetch('/api/air').then((r) => r.json()).then((a) => { if (a.stationsOn) setStations(a.stations); }).catch(() => {});
    let gone = false;
    (async () => {
      try {
        const ml = await import('maplibre-gl');
        if (gone || !box.current) return;
        // Bundlers do not emit the library's worker file, so it is copied to /public at build time.
        ml.setWorkerUrl(`${location.origin}/maplibre-worker.mjs`);
        // Building tiles are plain gzipped files in /public/b. A missing file means open land.
        ml.addProtocol('houses', async ({ url }, stop) => {
          const r = await fetch(url.replace('houses://', '/b/'), { signal: stop.signal });
          if (r.status === 404) return { data: new ArrayBuffer(0) };
          if (!r.ok) throw new Error(String(r.status));
          return { data: await new Response(r.body!.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() };
        });
        const m = new ml.Map({
          container: box.current, style: 'https://tiles.openfreemap.org/styles/positron',
          ...view(),
          minZoom: 7.5, maxZoom: 18.5, maxPitch: 75, maxBounds: [[73.1, 30.5], [75.6, 32.5]],
          attributionControl: { compact: true }, canvasContextAttributes: { antialias: window.devicePixelRatio < 2 },
        });
        map.current = m;
        m.addControl(new ml.NavigationControl({ visualizePitch: true }), 'bottom-right');
        m.on('load', () => { if (gone) return; build(m); setBroken(false); setReady(true); });
        m.on('error', () => { if (!m.isStyleLoaded() && !m.getLayer('wall')) setBroken(true); });
      } catch { setBroken(true); }
    })();
    return () => { gone = true; map.current?.remove(); map.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function build(m: MlMap) {
    const border = lahore.border as [number, number][];
    // Loaded only when asked for: a hidden layer fetches no tiles.
    m.addSource('photo', { type: 'raster', tiles: ['https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2025_3857/default/g/{z}/{y}/{x}.jpg'], tileSize: 256, maxzoom: 14,
      attribution: '<a href="https://cloudless.eox.at">EOxCloudless https://cloudless.eox.at</a> by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2025)' });
    m.addLayer({ id: 'photo', type: 'raster', source: 'photo', layout: { visibility: 'none' }, paint: { 'raster-brightness-min': 0.06, 'raster-contrast': 0.08 } });
    m.addSource('outside', { type: 'geojson', data: { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [[[70, 28], [78, 28], [78, 35], [70, 35], [70, 28]], border] } } });
    m.addLayer({ id: 'outside', type: 'fill', source: 'outside', paint: { 'fill-color': '#2b3338', 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 9, 0.62, 14, 0.4] } });

    // Every building: outlines and heights estimated by Google from satellite pictures.
    m.addSource('houses', { type: 'vector', tiles: ['houses://{z}/{x}/{y}.bin'], minzoom: 13, maxzoom: 15, bounds: [74.0, 31.2, 74.66, 31.72],
      attribution: '<a href="https://sites.research.google/gr/open-buildings/">Google Open Buildings</a> (CC BY 4.0)' });
    const paint = (h: unknown) => ({
      'fill-extrusion-color': ['interpolate', ['linear'], h, 3, '#eadccd', 8, '#dfc0a8', 15, '#cd9a80', 30, '#a9786a', 60, '#8fa6b5'],
      'fill-extrusion-height': ['interpolate', ['linear'], ['zoom'], 13, 0, 13.8, h],
      'fill-extrusion-opacity': 0.96,
    });
    m.addLayer({ id: 'houses', type: 'fill-extrusion', source: 'houses', 'source-layer': 'b', minzoom: 13, paint: paint(['/', ['get', 'h'], 2]) } as Parameters<MlMap['addLayer']>[0]);
    // Google's estimate flattens towers, so tall ones that OpenStreetMap has measured are drawn over it.
    if (m.getSource('openmaptiles')) m.addLayer({
      id: 'towers', type: 'fill-extrusion', source: 'openmaptiles', 'source-layer': 'building', minzoom: 13,
      filter: ['>=', ['coalesce', ['get', 'render_height'], 0], 24], paint: paint(['coalesce', ['get', 'render_height'], 7]),
    } as unknown as Parameters<MlMap['addLayer']>[0]);
    const tall = (e: { features?: { properties: Record<string, unknown> }[] }) => {
      const q = e.features?.[0]?.properties; if (!q) return;
      const h = q.h ? Number(q.h) / 2 : Number(q.render_height);
      setCard({ title: `About ${Math.round(h)} m tall`, text: q.h ? 'Estimated by Google from 2023 satellite pictures. It can be a storey out, and towers come out too low.' : 'Height from OpenStreetMap.' });
    };
    m.on('click', 'houses', tall); m.on('click', 'towers', tall);

    m.addSource('wall', { type: 'geojson', data: { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: lahore.wall } } });
    m.addLayer({ id: 'wall', type: 'fill-extrusion', source: 'wall', paint: {
      'fill-extrusion-color': '#00744a', 'fill-extrusion-opacity': 0.95,
      'fill-extrusion-height': ['interpolate', ['linear'], ['zoom'], 9, 1500, 12, 260, 15, 30],
    } });
    m.addSource('split', { type: 'geojson', data: { type: 'Feature', properties: {}, geometry: { type: 'MultiLineString', coordinates: lahore.split } } });
    m.addLayer({ id: 'split', type: 'line', source: 'split', layout: { visibility: 'none', 'line-cap': 'round' }, paint: { 'line-color': '#b3201a', 'line-width': 3.5, 'line-dasharray': [1.5, 2] } });

    for (const [id, min, max, scale, all, room] of [['a', 7, 10.6, 42, false, 1900], ['b', 10.6, 12.2, 17, false, 800], ['c', 12.2, 14, 5, true, 420], ['d', 14, 24, 1.15, true, 9999]] as const) {
      m.addSource(`lm-${id}`, { type: 'geojson', data: models(scale, all, room) });
      m.addLayer({ id: `lm-${id}`, type: 'fill-extrusion', source: `lm-${id}`, minzoom: min, maxzoom: max, paint: {
        'fill-extrusion-color': ['get', 'c'], 'fill-extrusion-height': ['get', 'h'], 'fill-extrusion-base': ['get', 'b'],
      } });
      m.on('click', `lm-${id}`, (e) => {
        const l = landmarks.find((x) => x.id === e.features?.[0]?.properties.id);
        if (l) see(l.id);
      });
    }
    if (traffic) {
      m.addSource('flow', { type: 'raster', tiles: [`${location.origin}/api/traffic/{z}/{x}/{y}`], tileSize: 256, minzoom: 9, maxzoom: 17, attribution: 'Traffic: TomTom' });
      m.addLayer({ id: 'flow', type: 'raster', source: 'flow', layout: { visibility: 'none' } }, 'wall');
    }
  }

  function see(id: string) {
    const l = landmarks.find((x) => x.id === id);
    if (!l) return;
    setCard({ title: l.name, ur: l.ur, text: l.note });
    map.current?.flyTo({ center: l.at, zoom: 15.6, pitch: 62, bearing: 24, duration: 3200 });
  }
  const seeProject = (p: Project) => {
    setCard({ title: p.name, text: `${stateLabel[p.state]}. ${verdict(p, Date.now())}. ${p.atText ?? 'The marker is approximate.'}`, href: `/projects/${p.id}`, link: 'Read more' });
    map.current?.flyTo({ center: p.at!, zoom: 15, pitch: 58, duration: 2600 });
  };

  // Labels and pins for whatever is being shown.
  useEffect(() => {
    const m = map.current;
    if (!ready || !m) return;
    let gone = false;
    import('maplibre-gl').then((ml) => {
      if (gone) return;
      pins.current.forEach((x) => x.remove());
      pins.current = [];
      const pin = (at: [number, number], cls: string, text: string, tap: () => void, label = text) => {
        const el = document.createElement('button');
        el.className = `pin ${cls}`; el.textContent = text;
        el.addEventListener('click', (e) => { e.stopPropagation(); tap(); });
        const mk = new ml.Marker({ element: el, anchor: cls.includes('dot') ? 'center' : 'bottom' }).setLngLat(at).addTo(m);
        el.setAttribute('aria-label', label);
        pins.current.push(mk);
      };
      if (show === 'landmarks') {
        landmarks.forEach((l) => pin(l.at, 'name', l.name, () => see(l.id)));
        pin(MM_ALAM, 'name go', 'MM Alam Road', () => {
          setCard({ title: 'MM Alam Road', ur: 'ایم ایم عالم روڈ', text: 'This one you can walk.', href: '/walk', link: 'Start walking' });
          m.flyTo({ center: MM_ALAM, zoom: 15.8, pitch: 62, bearing: 10, duration: 3000 });
        });
      }
      if (show === 'projects') projects.forEach((p) => p.at && pin(p.at, `dot ${p.state}`, '', () => seeProject(p), `${p.name}, ${stateLabel[p.state]}`));
      if (show === 'air') stations?.forEach((s) => pin(s.at, 'dot aq', String(s.aqi), () => setCard({ title: s.name, text: `${band(s.aqi).name}, ${s.aqi}` }), `${s.name}, ${s.aqi}`));
      if (area) pin(area.at, 'dot me', '', () => setCard({ title: area.name, ur: area.ur, text: 'Your area.' }), `Your area, ${area.name}`);
      if (m.getLayer('flow')) m.setLayoutProperty('flow', 'visibility', show === 'traffic' ? 'visible' : 'none');
    });
    return () => { gone = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, show, stations, area]);

  useEffect(() => { if (ready) map.current?.setLayoutProperty('photo', 'visibility', photo ? 'visible' : 'none'); }, [ready, photo]);
  useEffect(() => { if (ready) map.current?.setLayoutProperty('split', 'visibility', split ? 'visible' : 'none'); }, [ready, split]);

  useEffect(() => {
    if (!ready || !wanted) return;
    const p = projects.find((x) => x.id === wanted && x.at);
    if (p) { setShow('projects'); seeProject(p); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, wanted]);

  // Names are hidden while they would sit on top of one another. Earlier ones win.
  useEffect(() => {
    const m = map.current;
    if (!ready || !m) return;
    let queued = 0;
    const tidy = () => {
      queued = 0;
      const kept: DOMRect[] = [];
      const els = pins.current.map((x) => x.getElement()).filter((e) => e.classList.contains('name')).sort((a, b) => Number(b.classList.contains('go')) - Number(a.classList.contains('go')));
      for (const e of els) {
        const r = e.getBoundingClientRect();
        const clash = kept.some((k) => r.left < k.right + 4 && r.right + 4 > k.left && r.top < k.bottom + 10 && r.bottom + 10 > k.top);
        e.classList.toggle('hush', clash);
        if (!clash) kept.push(r);
      }
    };
    const ask = () => { queued ||= requestAnimationFrame(tidy); };
    m.on('render', ask); m.triggerRepaint();
    return () => { m.off('render', ask); cancelAnimationFrame(queued); };
  }, [ready]);

  const kinds: [Show, string][] = [['landmarks', 'Landmarks'], ['projects', 'Projects']];
  if (stations) kinds.push(['air', 'Air']);
  if (traffic) kinds.push(['traffic', 'Traffic']);

  return (
    <>
      <h1 className="sr">Lahore in 3D</h1>
      <div className="city" ref={box} />
      {broken && <p className="city-msg">The 3D map could not load on this device. <Link href="/projects">See the project list instead</Link></p>}
      {!ready && !broken && <p className="city-msg" role="status">Building Lahore…</p>}
      <div className="float">
        {kinds.map(([id, t]) => <button key={id} aria-pressed={show === id} onClick={() => { setShow(id); setCard(null); }}>{t}</button>)}
        <button aria-pressed={photo} onClick={() => setPhoto(!photo)}>Satellite</button>
        <button onClick={() => { setCard(borderCard); if (map.current) whole(map.current, window.innerWidth < 760 ? 230 : 0); }}>Border</button>
        {area && <button onClick={() => map.current?.flyTo({ center: area.at, zoom: 14.6, pitch: 60, duration: 2600 })}>{area.name}</button>}
      </div>
      {card && (
        <div className="city-card" role="status">
          <button className="x" aria-label="Close" onClick={() => { setCard(null); if (map.current) whole(map.current); }}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </button>
          <h2>{card.title}</h2>
          {card.ur && <p lang="ur" dir="rtl">{card.ur}</p>}
          <p>{card.text}</p>
          {card.more && (
            <>
              <details><summary>What about the new boundary?</summary>
                <p>In December the LDA approved a 2050 master plan with an urban boundary. We found no published map of that line, so it is not drawn here.</p>
                <p>In January the chief minister approved, in principle, splitting Lahore into North and South districts. We found no final notification.</p>
                <p><a href="https://www.dawn.com/news/2049359" target="_blank" rel="noreferrer">Dawn on the master plan</a> <a href="https://www.dawn.com/news/1968834" target="_blank" rel="noreferrer">Dawn on the split</a></p>
              </details>
              <label><input type="checkbox" checked={split} onChange={(e) => setSplit(e.target.checked)} /> Show the likely North and South line</label>
              {split && <p className="small">Approximate, drawn from the older tehsil borders. Reports differ on which tehsils go where.</p>}
            </>
          )}
          {card.href && <Link className="main" href={card.href}>{card.link}</Link>}
        </div>
      )}
    </>
  );
}
