'use client';
import { useEffect, useRef, useState } from 'react';
import type { Map as MlMap, Marker } from 'maplibre-gl';
import type { Project } from '@/data/projects';
import { band, type Station } from '@/lib/air';
import { stateLabel, verdict } from '@/lib/projects';

type Layer = 'projects' | 'air' | 'traffic';

function frame(projects: Project[]): [number, number, number, number] {
  const at = projects.flatMap((p) => (p.at ? [p.at] : []));
  const x = at.map((a) => a[0]);
  const y = at.map((a) => a[1]);
  return [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)];
}

export function CityMap({ projects, traffic }: { projects: Project[]; traffic: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<MlMap | null>(null);
  const markers = useRef<Marker[]>([]);
  const [ready, setReady] = useState(false);
  const [broken, setBroken] = useState(false);
  const [layer, setLayer] = useState<Layer>('projects');
  const [stations, setStations] = useState<Station[]>([]);
  const [stationsOn, setStationsOn] = useState(false);

  useEffect(() => {
    fetch('/api/air').then((r) => r.json()).then((a) => {
      setStations(a.stations ?? []);
      setStationsOn(Boolean(a.stationsOn));
    }).catch(() => {});
  }, []);

  // The map library is large, so it loads only when the map is about to be seen.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    let gone = false;
    const io = new IntersectionObserver(async ([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      try {
        const ml = await import('maplibre-gl');
        if (gone) return;
        // Bundlers do not emit the library's worker file, so it is copied to /public at build time.
        ml.setWorkerUrl(`${location.origin}/maplibre-worker.mjs`);
        const m = new ml.Map({
          container: el,
          style: 'https://tiles.openfreemap.org/styles/positron',
          // Opens framed on every mapped project, whatever the screen width.
          bounds: frame(projects),
          fitBoundsOptions: { padding: { top: 50, bottom: 40, left: 36, right: 56 } },
          minZoom: 8.5,
          maxZoom: 17,
          maxBounds: [[73.6, 30.95], [75.1, 32.05]],
          cooperativeGestures: true,
          attributionControl: { compact: true },
        });
        m.addControl(new ml.NavigationControl({ showCompass: false }), 'top-right');
        m.on('load', () => { map.current = m; setBroken(false); setReady(true); });
        m.on('error', () => { if (!map.current) setBroken(true); });
      } catch { setBroken(true); }
    }, { rootMargin: '300px' });
    io.observe(el);
    return () => { gone = true; io.disconnect(); map.current?.remove(); map.current = null; };
  }, [projects]);

  useEffect(() => {
    const m = map.current;
    if (!ready || !m) return;
    let gone = false;
    import('maplibre-gl').then((ml) => {
      if (gone) return;
      markers.current.forEach((x) => x.remove());
      markers.current = [];
      const add = (at: [number, number], cls: string, label: string, text: string, color: string | null, lines: string[]) => {
        const el = document.createElement('button');
        el.className = `pin ${cls}`;
        el.textContent = text;
        if (color) el.style.background = color;
        const body = document.createElement('div');
        lines.forEach((t, i) => {
          const n = document.createElement(i ? 'p' : 'b');
          n.textContent = t;
          body.append(n);
        });
        const popup = new ml.Popup({ offset: 16, maxWidth: '240px' }).setDOMContent(body);
        const mk = new ml.Marker({ element: el }).setLngLat(at).setPopup(popup).addTo(m);
        el.setAttribute('aria-label', label);
        // Centre the marker so its popup always fits on a narrow screen.
        el.addEventListener('click', () => m.easeTo({ center: at, duration: 300 }));
        markers.current.push(mk);
      };
      if (layer === 'projects')
        projects.forEach((p) => p.at && add(p.at, p.state, `${p.name}, ${stateLabel[p.state]}`, '', null,
          [p.name, `${stateLabel[p.state]}. ${verdict(p, Date.now())}.`, p.atText ?? 'Location is approximate']));
      if (layer === 'air')
        stations.forEach((s) => add(s.at, 'aq', `${s.name}, index ${s.aqi}`, String(s.aqi), band(s.aqi).color, [s.name, `${band(s.aqi).name}, ${s.aqi}`]));

      if (traffic && !m.getSource('flow')) {
        m.addSource('flow', { type: 'raster', tiles: [`${location.origin}/api/traffic/{z}/{x}/{y}`], tileSize: 256, minzoom: 9, maxzoom: 17, attribution: 'Traffic: TomTom' });
        m.addLayer({ id: 'flow', type: 'raster', source: 'flow', layout: { visibility: 'none' } });
      }
      if (m.getLayer('flow')) m.setLayoutProperty('flow', 'visibility', layer === 'traffic' ? 'visible' : 'none');
    });
    return () => { gone = true; };
  }, [ready, layer, stations, projects, traffic]);

  const tabs: [Layer, string][] = [['projects', 'Projects']];
  if (stationsOn) tabs.push(['air', 'Air stations']);
  if (traffic) tabs.push(['traffic', 'Traffic']);
  const off = projects.filter((p) => !p.at).length;

  return (
    <section id="map" className="wrap">
      <h2>On the map</h2>
      <p className="lede">
        {layer === 'projects' && `Tap a marker for its status. Positions are approximate, and ${off} projects are not mapped.`}
        {layer === 'air' && (stations.length ? 'Readings from stations that reported in the last six hours.' : 'No station has reported in the last six hours.')}
        {layer === 'traffic' && 'Live road speeds compared with free-flowing traffic.'}
      </p>
      {tabs.length > 1 && (
        <div className="chips" role="group" aria-label="Map layer">
          {tabs.map(([id, label]) => <button key={id} aria-pressed={id === layer} onClick={() => setLayer(id)}>{label}</button>)}
        </div>
      )}
      <div className="map" ref={box}>
        {broken && <p className="map-msg">The map could not load on this device. The project list above has the same information.</p>}
      </div>
    </section>
  );
}
