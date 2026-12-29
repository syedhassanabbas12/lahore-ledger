'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import type { Project } from '@/data/projects';
import { band, type Air } from '@/lib/air';
import { km } from '@/lib/areas';
import { helplines } from '@/lib/helplines';
import type { News } from '@/lib/news';
import { verdict } from '@/lib/projects';
import { clock, sun } from '@/lib/sky';
import { useArea, useMounted } from '@/lib/store';
import { ago } from './NewsList';
import { openAreas } from './Shell';

const hour = (t: string) => { const h = Number(t.slice(11, 13)); return `${h % 12 || 12} ${h < 12 ? 'am' : 'pm'}`; };
const day = (now: number) => new Date(now).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Asia/Karachi' });
/** Where a reading sits on the scale. Each of the six bands gets an equal share of the width. */
function along(aqi: number) {
  const e = [0, 50, 100, 150, 200, 300, 500], i = Math.min(5, e.findIndex((x, k) => aqi <= e[k + 1]) === -1 ? 5 : e.findIndex((x, k) => aqi <= e[k + 1]));
  return ((i + Math.min(1, (aqi - e[i]) / (e[i + 1] - e[i]))) / 6) * 100;
}

export function Today({ projects }: { projects: Project[] }) {
  const area = useArea();
  const mounted = useMounted();
  const [air, setAir] = useState<Air | null>(null);
  const [failed, setFailed] = useState(false);
  const [news, setNews] = useState<News | null>(null);

  useEffect(() => {
    const load = () => fetch('/api/air').then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((a: Air) => { setAir(a); setFailed(a.aqi === null); }).catch(() => setFailed(true));
    load();
    fetch('/api/news').then((r) => (r.ok ? r.json() : Promise.reject())).then(setNews).catch(() => {});
    const id = setInterval(load, 15 * 60_000);
    return () => clearInterval(id);
  }, []);

  const [fresh, setFresh] = useState<'idle' | 'busy' | 'failed' | number>('idle');
  const [shops, setShops] = useState<'busy' | 'ok' | 'failed'>('busy');
  async function refresh() {
    setFresh('busy'); setShops('busy');
    fetch('/api/refresh?only=places', { method: 'POST' }).then((r) => (r.ok ? r.json() : Promise.reject())).then((d: { ok: boolean }) => setShops(d.ok ? 'ok' : 'failed')).catch(() => setShops('failed'));
    try {
      const r = await fetch('/api/refresh', { method: 'POST' });
      if (!r.ok) throw new Error(String(r.status));
      const d = (await r.json()) as { at: number; air: Air; news: News };
      if (d.air.aqi !== null || d.air.temp !== null) { setAir(d.air); setFailed(d.air.aqi === null); }
      if (d.news.items.length) setNews(d.news);
      setFresh(d.at);
    } catch { setFresh('failed'); }
  }

  const now = mounted ? Date.now() : 0;
  const s = now ? sun(now) : null;
  const b = air?.aqi != null ? band(air.aqi) : null;
  const foggy = air?.visibilityKm != null && air.visibilityKm < 1;
  const near = area ? projects.filter((p) => p.at).map((p) => ({ p, d: km(p.at!, area.at) })).sort((x, y) => x.d - y.d).slice(0, 3) : [];
  const heads = (news?.items ?? []).filter((i) => i.topic !== 'Other').slice(0, 3);

  return (
    <div className="wrap today">
      <h1 className="sr">Lahore today</h1>
      <section className="now" aria-busy={!air && !failed}>
        <p className="date">{now ? day(now) : '\u00a0'}</p>
        {failed && air?.aqi == null ? <p className="oops">The air reading is not available. Trying again shortly.</p> : (
          <>
            <div className="temp">
              <b>{air ? (air.temp !== null ? `${Math.round(air.temp)}°` : '–') : <i className="sk" />}</b>
              <p>{air ? <>{air.sky ?? 'Lahore'}<br /><span>{s && `Sunrise ${clock(s.rise)}`}<br />{s && `Sunset ${clock(s.set)}`}</span></> : <i className="sk wide-sk" />}</p>
            </div>
            <div className="air">
              <p><span>Air quality</span>{b && air ? <strong style={{ color: `light-dark(${b.color}, color-mix(in oklab, ${b.color}, white 45%))` }}>{Math.round(air.aqi!)} {b.name}</strong> : <i className="sk wide-sk" />}</p>
              <div className="scale" aria-hidden="true">{air?.aqi != null && <i style={{ left: `${along(air.aqi)}%` }} />}</div>
              <p className="tip">{b && (foggy ? 'Thick fog. Check the motorway is open before you leave.' : b.advice)}</p>
            </div>
          </>
        )}
        {air && air.hours.length > 0 && (
          <ol className="hrs" aria-label="Air quality by the hour" tabIndex={0}>
            {air.hours.map((h, i) => (
              <li key={h.t}><span>{i ? hour(h.t) : 'Now'}</span><b style={{ background: band(h.aqi).color }}>{Math.round(h.aqi)}</b><span>{h.temp === null ? '' : `${Math.round(h.temp)}°`}</span></li>
            ))}
          </ol>
        )}
      </section>

      <div className="fresh">
        <button onClick={refresh} disabled={fresh === 'busy'}><svg viewBox="0 0 24 24" aria-hidden="true" className={fresh === 'busy' ? 'spin' : ''}><path d="M20 11a8 8 0 1 0-2.3 6.2M20 5v6h-6" /></svg>{fresh === 'busy' ? 'Refreshing…' : 'Refresh'}</button>
        <p role="status">{fresh === 'failed' ? 'Could not refresh. Check your connection and try again.' : typeof fresh === 'number' ? `Air, weather and news updated at ${new Date(fresh).toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Karachi' })}.${{ busy: ' Checking shop names…', ok: ' Shop names on MM Alam Road too.', failed: ' OpenStreetMap is busy, so shop names stay as they were.' }[shops]}` : 'Gets the latest air, weather, news and shop names.'}</p>
      </div>

      <Link className="walk" href="/walk"><span><b>MM Alam Road</b><small>Take a walk</small></span><span lang="ur" dir="rtl">ایم ایم عالم روڈ</span></Link>

      <section>
        <div className="hd"><h2>{area ? `Building work near ${area.name}` : 'Building work near you'}</h2></div>
        {area ? (
          <ul className="rows">
            {near.map(({ p, d }) => <li key={p.id}><Link href={`/projects/${p.id}`}><span className="hd"><b>{p.name}</b><em className={p.state}>{verdict(p, now)}</em></span><span className="soft">{d < 1 ? 'Under 1 km' : `${Math.round(d)} km`} away</span></Link></li>)}
          </ul>
        ) : <button className="line" onClick={openAreas}>Choose your area</button>}
        <Link className="line" href="/projects">All {projects.length} projects</Link>
      </section>

      {heads.length > 0 && (
        <section>
          <div className="hd"><h2>News</h2></div>
          <ul className="rows">{heads.map((i) => <li key={i.url}><a href={i.url} target="_blank" rel="noreferrer"><b>{i.title}</b><span className="soft">{i.source}, {ago(i.at)}</span></a></li>)}</ul>
          <Link className="line" href="/news">More news</Link>
        </section>
      )}

      <section>
        <div className="hd"><h2>Call</h2></div>
        <ul className="dial">{helplines.map((l) => <li key={l.n}><a href={`tel:${l.n}`}><b>{l.n}</b><span>{l.what}</span></a></li>)}</ul>
      </section>
      <p className="fine">Lahore Ledger is independent, not a government service. Air and weather are citywide estimates from <a href="https://open-meteo.com/">Open-Meteo</a>.</p>
    </div>
  );
}
