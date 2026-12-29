'use client';
import { useEffect, useRef, useState } from 'react';
import type { Mini, News } from '@/game/mini';
import { shops, type Shop } from '@/game/mini-places';
import info from '@/data/mini-map.json';
import type { Named } from '@/game/signs';
import type { Places } from '@/lib/places';
import stored from '@/data/places.json';
import { band } from '@/lib/air';

const KEY = 'lahore-mini';
const load = (): string[] => { try { const s = JSON.parse(localStorage.getItem(KEY) ?? '[]'); return Array.isArray(s) ? s : []; } catch { return []; } };

export function MiniWalk({ cloth, night: startNight, cloths, onCloth, onClose }: { cloth: string; night: boolean; cloths: string[]; onCloth(c: string): void; onClose(): void }) {
  const cv = useRef<HTMLCanvasElement>(null), game = useRef<Mini | null>(null), you = useRef<SVGGElement>(null), knob = useRef<HTMLElement>(null), hold = useRef<number | null>(null);
  const [state, setState] = useState<'loading' | 'on' | 'broken'>('loading');
  const [pc, setPc] = useState(0);
  const [near, setNear] = useState<Shop | null>(null);
  const [room, setRoom] = useState<Shop | null>(null);
  const [spot, setSpot] = useState(false);
  const [note, setNote] = useState('');
  const [name, setName] = useState('Mini Market');
  const [night, setNight] = useState(startNight);
  const [list, setList] = useState(false);
  const [busy, setBusy] = useState(false);
  const [shopsOn, setShopsOn] = useState<Named[]>([]);
  const [fresh, setFresh] = useState<{ at: number; live: boolean } | 'busy' | 'failed' | null>(null);
  const mapBox = useRef<SVGSVGElement>(null);
  const [seen, setSeen] = useState<string[]>([]);

  useEffect(() => {
    let gone = false; setSeen(load());
    const json = (u: string) => fetch(u).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    (async () => {
      const mod = await import('@/game/mini');
      const [kit, air, news, got] = await Promise.all([mod.load((p) => !gone && setPc(p)), json('/api/air'), json('/api/news'), Promise.race([json('/api/places'), new Promise<null>((f) => setTimeout(() => f(null), 9000))]) as Promise<Places | null>, document.fonts.load("700 60px 'Archivo Variable'"), document.fonts.load("60px 'Noto Nastaliq Urdu'", 'ایم')]);
      if (gone || !cv.current) return;
      const aqi: number | null = air?.aqi ?? null;
      const live: News = { air: { aqi, temp: air?.temp ?? null, word: aqi == null ? '' : band(aqi).name }, lines: ((news?.items ?? news ?? []) as { title?: string }[]).map((n) => n.title ?? '').filter(Boolean) };
      game.current = mod.start(cv.current, kit, { near: setNear, spot: setSpot, street: setName, progress: () => {}, busy: setBusy, inside: (s) => { setRoom(s); setNote(s?.hello ?? ''); }, pose: (x, z, yaw) => { you.current?.setAttribute('transform', `translate(${x} ${z}) rotate(${180 - (yaw * 180) / Math.PI})`); mapBox.current?.setAttribute('viewBox', `${x - 120} ${z - 120} 240 240`); } }, { kameez: cloth, night: startNight, aqi, news: live, places: got?.places ?? stored.places });
      setShopsOn(game.current.shops()); setFresh(got ? { at: got.at, live: got.live } : { at: Date.parse(stored.at), live: false });
      if (location.hash === '#qa') (window as unknown as { walk: Mini }).walk = game.current;
      setState('on');
    })().catch((e) => { console.error(e); if (!gone) setState('broken'); });
    return () => { gone = true; game.current?.stop(); game.current = null; };
    // Starts once, with the choices made on the first screen.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function act() {
    if (!room) return;
    if (room.id === 'khaadi') { const c = cloths[(cloths.indexOf(cloth) + 1) % cloths.length]; onCloth(c); game.current?.wear(c); }
    setNote(room.done);
    if (!seen.includes(room.id)) { const s = [...seen, room.id]; setSeen(s); try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {} }
  }
  async function refresh() {
    setFresh('busy');
    try {
      const r = await fetch('/api/refresh?only=places', { method: 'POST' });
      if (!r.ok) throw new Error(String(r.status));
      const d = (await r.json()) as { places: Places; ok: boolean };
      if (!d.ok) throw new Error('places');
      setShopsOn(game.current?.setPlaces(d.places.places) ?? []); setFresh({ at: d.places.at, live: true });
    } catch { setFresh('failed'); }
  }
  const day = (t: number) => new Date(t).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Karachi' });
  const stops: [string, string, number, number, number][] = [['Mini Market', 'Where the walk starts', -10, 29, 2.8], ['Hussain Chowk', 'The stepped round garden', -108, 1456, -0.55], ['Firdous Market', 'The underpass at the far end', -228.5, 1944, 0.1]];
  const steer = (e: React.PointerEvent<HTMLDivElement>, on: boolean) => {
    const b = e.currentTarget.getBoundingClientRect(), R = b.width / 2;
    let x = on ? (e.clientX - b.left - R) / (R * 0.72) : 0, y = on ? (e.clientY - b.top - R) / (R * 0.72) : 0;
    const l = Math.hypot(x, y), run = l > 1.25; if (l > 1) { x /= l; y /= l; }
    if (game.current) Object.assign(game.current.stick, { x, y: -y, run });
    if (knob.current) knob.current.style.transform = `translate(${x * R * 0.55}px, ${y * R * 0.55}px)`;
  };
  useEffect(() => {
    const f = (e: KeyboardEvent) => { if (e.key !== 'e' && e.key !== 'Enter') return; if ((e.target as HTMLElement).tagName === 'BUTTON') return; (document.querySelector('.act') as HTMLButtonElement | null)?.click(); };
    window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f);
  }, []);
  const poly = (p: number[][]) => p.map((q) => q.join()).join(' ');

  return (
    <div className="game">
      <canvas ref={cv} aria-label="Mini Market, Lahore, in 3D. Use the arrow keys to walk and Shift to run." />
      {state !== 'on' && (
        <div className="wait" role="status">
          {state === 'broken' ? <><p>The walk could not start. It needs a recent phone or computer with 3D graphics.</p><button onClick={onClose}>Go back</button></>
            : <><b>MM Alam Road</b><progress max={1} value={pc} /><p>{pc < 1 ? 'Loading the street, about 11 MB' : 'Setting up the light'}</p></>}
        </div>
      )}
      {state === 'on' && (
        <>
          <div className="hud">
            <button className="round" onClick={onClose} aria-label="Leave the walk"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18" /></svg></button>
            <p>{room ? room.name : near ? near.name : name}</p>
            <button className="round" aria-label={night ? 'Switch to day' : 'Switch to night'} onClick={() => { game.current?.setNight(!night); setNight(!night); }}>
              <svg viewBox="0 0 24 24">{night ? <><circle cx="12" cy="12" r="4.2" /><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4" /></> : <path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z" />}</svg>
            </button>
          </div>
          {!room && (
            <button className="mini block" onClick={() => setList(true)} aria-label="Shops you can go into">
              <svg ref={mapBox} viewBox="-130 -91 240 240" aria-hidden="true">
                {info.foot.map((p, i) => <polygon key={i} points={poly(p)} />)}
                <path className="road" fillRule="evenodd" d={info.rd.map((r) => `M${r.map((q) => q.join(' ')).join('L')}Z`).join('')} />
                {info.doors.map((d) => <circle key={d.id} cx={d.x} cy={d.z} r="6" className={seen.includes(d.id) ? 'seen' : ''} />)}
                <g ref={you}><path d="M0 -17 L11 12 L0 6 L-11 12z" /></g>
              </svg>
              <span>{seen.length} of {shops.length} visited</span>
            </button>
          )}
          {busy && <p className="busy" role="status">Loading the next stretch…</p>}
          {room && note && <div className="note" role="status"><p>{note}</p><small>Interior imagined</small></div>}
          <div className="stick" onPointerDown={(e) => { hold.current = e.pointerId; e.currentTarget.setPointerCapture(e.pointerId); steer(e, true); }} onPointerMove={(e) => hold.current === e.pointerId && steer(e, true)} onPointerUp={(e) => { hold.current = null; steer(e, false); }} onPointerCancel={(e) => { hold.current = null; steer(e, false); }}><i ref={knob} /></div>
          <div className="acts">{room && spot && <button className="act" onClick={act}>{room.act}</button>}</div>
          {list && (
            <div className="where" role="dialog" aria-label="Shops you can go into" onClick={(e) => e.target === e.currentTarget && setList(false)}>
              <div>
                <h2>Go to</h2>
                <ul>{stops.map(([n, d, x, z, a]) => <li key={n}><button onClick={() => { game.current?.goTo(x, z, a); setList(false); }}><span><b>{n}</b><small>{d}</small></span></button></li>)}</ul>
                <h3>Shops you can go into</h3>
                <ul>{shops.map((p) => <li key={p.id}><button onClick={() => { game.current?.ride(p.id); setList(false); }}><span><b>{p.name}</b><small>{p.kind}{seen.includes(p.id) ? ', visited' : ''}</small></span></button></li>)}</ul>
                <h3>Along the road, north to south</h3>
                <ul>{shopsOn.map((p) => <li key={`${p.n}${p.z}`}><button onClick={() => { game.current?.visit(p); setList(false); }}><span><b>{p.n}</b></span></button></li>)}</ul>
                <div className="fresh"><button onClick={refresh} disabled={fresh === 'busy'}><svg viewBox="0 0 24 24" aria-hidden="true" className={fresh === 'busy' ? 'spin' : ''}><path d="M20 11a8 8 0 1 0-2.3 6.2M20 5v6h-6" /></svg>{fresh === 'busy' ? 'Refreshing…' : 'Refresh shop names'}</button>
                  <p role="status">{fresh === 'failed' ? 'OpenStreetMap is busy, so these are the names from before. Try again in a minute.' : fresh && fresh !== 'busy' ? `Names from OpenStreetMap, ${day(fresh.at)}.` : ''}</p></div>
                <p className="fine">Wrong or missing shop? Correct it on <a href="https://www.openstreetmap.org/#map=18/31.5120/74.3508" target="_blank" rel="noreferrer">OpenStreetMap</a>, then refresh. Its volunteers’ names may be out of date.</p>
                <p className="fine">Streets, plots and trees traced from Esri World Imagery (Vantor, 8 October 2025). Building heights, and outlines south of Mini Market, from Google Open Buildings (CC BY 4.0). Shop names © OpenStreetMap contributors. Fronts and interiors are imagined. Not linked to any shop shown.</p>
                <button className="plain" onClick={() => setList(false)}>Keep walking</button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
