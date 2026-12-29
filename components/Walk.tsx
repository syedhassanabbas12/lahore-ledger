'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import type { Game } from '@/game/world';
import { places, streets, type Place } from '@/game/places';
import street from '@/data/mm-alam.json';
import { phase } from '@/lib/sky';
import { MiniWalk } from './MiniWalk';

const cloths = ['#f1ece1', '#1f6d5b', '#2f4f8f', '#a02f5d', '#c2571f', '#22262e'];
const names = ['White', 'Green', 'Blue', 'Pink', 'Orange', 'Black'];
const KEY = 'lahore-walk';
type Saved = { seen: string[]; cloth: string };
const load = (): Saved => { try { const s = JSON.parse(localStorage.getItem(KEY) ?? ''); return { seen: Array.isArray(s.seen) ? s.seen : [], cloth: cloths.includes(s.cloth) ? s.cloth : cloths[0] }; } catch { return { seen: [], cloth: cloths[0] }; } };
const save = (s: Saved) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {} };

export function Walk() {
  const cv = useRef<HTMLCanvasElement>(null), game = useRef<Game | null>(null), you = useRef<SVGGElement>(null), audio = useRef<AudioContext | null>(null);
  const world = useRef<typeof import('@/game/world') | null>(null);
  const [state, setState] = useState<'intro' | 'loading' | 'on' | 'broken'>('intro');
  const [seen, setSeen] = useState<string[]>([]);
  const [cloth, setCloth] = useState(cloths[0]);
  const [near, setNear] = useState<Place | null>(null);
  const [room, setRoom] = useState<Place | null>(null);
  const [spot, setSpot] = useState(false);
  const [note, setNote] = useState<{ title: string; text: string } | null>(null);
  const [name, setName] = useState('MM Alam Road');
  const [night, setNight] = useState(false);
  const [list, setList] = useState(false);
  const [doors, setDoors] = useState<{ id: string; x: number; z: number }[]>([]);
  const [mini, setMini] = useState(false);
  const aqi = useRef<number | null>(null);

  useEffect(() => {
    const s = load(); setSeen(s.seen); setCloth(s.cloth); const p = phase(Date.now()); setNight(p === 'night' || p === 'dusk');
    fetch('/api/air').then((r) => r.json()).then((a) => { aqi.current = a.aqi; }).catch(() => {});
    return () => { audio.current?.close(); audio.current = null; };
  }, []);

  /** Struck-string and drum sounds made on the spot, so there is nothing to download. */
  function sound(n: number) {
    const a = (audio.current ??= new AudioContext()); a.resume();
    const t = a.currentTime, f = [146.8, 165, 185, 220, 247, 293.7][n], g = a.createGain(); g.connect(a.destination);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.32, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.5);
    [1, 2.01, 3.02].forEach((k, i) => { const o = a.createOscillator(), v = a.createGain(); o.type = i ? 'sine' : 'triangle'; o.frequency.setValueAtTime(f * k * 1.03, t); o.frequency.exponentialRampToValueAtTime(f * k, t + 0.09); v.gain.value = [1, 0.4, 0.18][i]; o.connect(v).connect(g); o.start(t); o.stop(t + 1.6); });
  }

  const begin = () => { setState('loading'); Promise.all([import('@/game/world'), document.fonts.load("38px 'Noto Nastaliq Urdu'", 'ک'), document.fonts.load("650 44px 'Archivo Variable'")]).then(([w]) => w).then((w) => { world.current = w; setState('on'); }, () => setState('broken')); };
  useEffect(() => {
    const w = world.current;
    if (state !== 'on' || !w || !cv.current) return;
    // Waiting one tick means a quick unmount never builds a scene it has to throw away.
    const later = setTimeout(() => {
      try {
        setDoors(w.plan.doors.map((d) => ({ id: d.place.id, x: d.x, z: d.z })));
        game.current = w.start(cv.current!, {
          near: setNear, spot: setSpot, street: setName, pad: sound,
          inside: (p) => { setRoom(p); setNear(null); setNote(p ? { title: p.name, text: p.hello } : null); },
          pose: (x, z, yaw) => you.current?.setAttribute('transform', `translate(${x} ${z}) rotate(${(-yaw * 180) / Math.PI})`),
        }, { kameez: cloth, night, aqi: aqi.current });
      } catch { setState('broken'); }
    });
    return () => { clearTimeout(later); game.current?.stop(); game.current = null; };
    // Starts once, with the choices made on the first screen.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);
  const wear = (c: string) => { setCloth(c); game.current?.wear(c); save({ seen, cloth: c }); };
  function act() {
    if (!room) return;
    let text = room.done;
    if (room.id === 'cloth') wear(cloths[(cloths.indexOf(cloth) + 1) % cloths.length]);
    if (room.id === 'music') game.current?.glide();
    if (!seen.includes(room.id)) {
      const s = [...seen, room.id]; setSeen(s); save({ seen: s, cloth: room.id === 'cloth' ? cloths[(cloths.indexOf(cloth) + 1) % cloths.length] : cloth });
      if (s.length === places.length) text += ' That was the last one. You have been everywhere on the road.';
    }
    setNote({ title: room.name, text });
  }

  // Thumb stick.
  const knob = useRef<HTMLElement>(null), hold = useRef<number | null>(null);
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

  if (mini) return <MiniWalk cloth={cloth} night={false} cloths={cloths} onCloth={wear} onClose={() => setMini(false)} />;
  if (state === 'intro' || state === 'loading' || state === 'broken') return (
    <div className="intro">
      <Link className="ghost" href="/">Close</Link>
      <div>
        <p lang="ur" dir="rtl">ایم ایم عالم روڈ</p>
        <h1>MM Alam Road</h1>
        {state === 'broken' ? <p>The walk needs 3D graphics, and this browser has them switched off. Try the site in Chrome or Safari.</p> : (
          <>
            <p>The whole road, from Mini Market past Hussain Chowk to Firdous Market. Streets traced from a satellite photo, building heights from Google.</p>
            <fieldset><legend>Your kameez</legend>{cloths.map((c, i) => <button key={c} aria-label={names[i]} aria-pressed={c === cloth} style={{ background: c }} onClick={() => wear(c)} />)}</fieldset>
            <button className="main" onClick={() => setMini(true)} disabled={state === 'loading'}>Start walking</button>
            <button className="alt" onClick={begin} disabled={state === 'loading'}>{state === 'loading' ? 'Loading…' : 'Try the first cartoon version'}</button>
            <p className="tiny">Traced from Esri World Imagery (Vantor, October 2025). Heights: Google Open Buildings. Shop names © OpenStreetMap contributors. Fronts and interiors are imagined.</p>
          </>
        )}
      </div>
    </div>
  );

  const M = street.main;
  return (
    <div className="game">
      <canvas ref={cv} aria-label="MM Alam Road in 3D. Use the arrow keys to walk and E to go through a door." />
      <div className="hud">
        <Link className="round" href="/" aria-label="Leave the walk"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18" /></svg></Link>
        <p>{room ? room.name : name}</p>
        <button className="round" aria-label={night ? 'Switch to day' : 'Switch to night'} onClick={() => { game.current?.setNight(!night); setNight(!night); }}>
          <svg viewBox="0 0 24 24">{night ? <><circle cx="12" cy="12" r="4.2" /><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4" /></> : <path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z" />}</svg>
        </button>
      </div>
      {!room && (
        <button className="mini" onClick={() => setList(true)} aria-label="Places on this road">
          <svg viewBox="-260 -1470 700 2060" aria-hidden="true">
            {streets.map((s) => <polyline key={s.name} points={s.pts.map((p) => p.join()).join(' ')} strokeWidth="16" opacity=".45" />)}
            <polyline points={M.map((p) => p.join()).join(' ')} strokeWidth="38" />
            {doors.map((d) => <circle key={d.id} cx={d.x} cy={d.z} r="34" className={seen.includes(d.id) ? 'seen' : ''} />)}
            <g ref={you}><path d="M0 85 L-48 -45 L0 -15 L48 -45z" /></g>
          </svg>
          <span>{seen.length} of {places.length}</span>
        </button>
      )}
      {note && <div className="note" role="status"><b>{note.title}</b><p>{note.text}</p></div>}
      <div className="stick" onPointerDown={(e) => { hold.current = e.pointerId; e.currentTarget.setPointerCapture(e.pointerId); steer(e, true); }} onPointerMove={(e) => hold.current === e.pointerId && steer(e, true)} onPointerUp={(e) => { hold.current = null; steer(e, false); }} onPointerCancel={(e) => { hold.current = null; steer(e, false); }}><i ref={knob} /></div>
      <div className="acts">
        {room && <button className="out" onClick={() => game.current?.leave()}>Go outside</button>}
        {room && spot && <button className="act" onClick={act}>{room.act}</button>}
        {!room && near && <button className="act" onClick={() => game.current?.enter(near.id)}>Go into {near.name}</button>}
      </div>
      {list && (
        <div className="where" role="dialog" aria-label="Places on this road" onClick={(e) => e.target === e.currentTarget && setList(false)}>
          <div>
            <h2>Take a rickshaw to</h2>
            <ul>{places.map((p) => <li key={p.id}><button onClick={() => { game.current?.ride(p.id); setList(false); }}><i style={{ background: p.color }} /><span><b>{p.name}</b><small>{p.kind}{seen.includes(p.id) ? ', visited' : ''}</small></span><span lang="ur" dir="rtl">{p.ur}</span></button></li>)}</ul>
            <button className="plain" onClick={() => setList(false)}>Keep walking</button>
          </div>
        </div>
      )}
    </div>
  );
}
