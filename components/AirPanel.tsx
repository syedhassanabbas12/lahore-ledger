'use client';
import { useEffect, useState } from 'react';
import { band, type Air } from '@/lib/air';

const clock = (t: string) => {
  const h = Number(t.slice(11, 13));
  return `${h % 12 || 12} ${h < 12 ? 'am' : 'pm'}`;
};

export function AirPanel() {
  const [air, setAir] = useState<Air | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const load = () =>
      fetch('/api/air')
        .then((r) => (r.ok ? r.json() : Promise.reject()))
        .then((a: Air) => { setAir(a); setFailed(a.aqi === null); })
        .catch(() => setFailed(true));
    load();
    const id = setInterval(load, 15 * 60_000);
    return () => clearInterval(id);
  }, []);

  const aqi = air?.aqi ?? null;
  const b = aqi === null ? null : band(aqi);
  // The skyline fades as the air gets worse: clear at 0, nearly gone at 400.
  const clear = aqi === null ? 0.5 : Math.max(0.07, 1 - aqi / 400);
  const hours = air?.hours ?? [];
  const best = hours.length ? hours.reduce((m, h) => (h.aqi < m.aqi ? h : m)) : null;
  const top = Math.max(200, ...hours.map((h) => h.aqi));

  return (
    <section id="air" className="air">
      <Skyline clear={clear} />
      <div className="wrap air-in">
        <h1>Lahore’s air right now</h1>
        {b && aqi !== null ? (
          <>
            <p className="aqi" style={{ color: b.color }}>
              <b>{Math.round(aqi)}</b>
              <span>{b.name}</span>
            </p>
            <p className="advice">{b.advice}</p>
          </>
        ) : (
          <p className="advice" role="status">
            {failed ? 'No air reading is available right now. It will retry in 15 minutes.' : 'Getting the latest reading…'}
          </p>
        )}
        {air && (
          <dl className="facts">
            {air.pm25 !== null && <div><dt>PM2.5</dt><dd>{Math.round(air.pm25)} µg/m³</dd></div>}
            {air.temp !== null && <div><dt>Temperature</dt><dd>{Math.round(air.temp)}°C</dd></div>}
            {air.visibilityKm !== null && <div><dt>Visibility</dt><dd>{air.visibilityKm.toFixed(1)} km</dd></div>}
          </dl>
        )}
        {best && (
          <figure className="hours">
            <figcaption>
              Next {hours.length} hours. Cleanest around <b>{clock(best.t)}</b>, at {Math.round(best.aqi)}.
            </figcaption>
            <div className="bars" aria-hidden="true">
              {hours.map((h) => (
                <i key={h.t} style={{ height: `${(h.aqi / top) * 100}%`, background: band(h.aqi).color }} title={`${clock(h.t)}: ${Math.round(h.aqi)}`} />
              ))}
            </div>
            <div className="ticks" aria-hidden="true">
              {hours.filter((_, i) => i % 6 === 0).map((h) => <span key={h.t}>{clock(h.t)}</span>)}
            </div>
          </figure>
        )}
        {b && (
          <p className="note">
            US air quality index, citywide model estimate{air?.time ? ` for ${clock(air.time)}` : ''}. Your street can be better or worse.
          </p>
        )}
      </div>
    </section>
  );
}

function Skyline({ clear }: { clear: number }) {
  return (
    <svg className="sky" viewBox="0 0 1200 260" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <g fill="#8c4a3c" style={{ opacity: clear * 0.45, transition: 'opacity 1.2s' }}>
        <path d="M0 260V190h70v-30h60v40h50v-60h40v50h80v-34h70v44h90v-60h34v60h76v-26h60v36h80v-70h44v60h86v-40h60v50h90v-66h50v56h60v-30h100v90z" />
      </g>
      <g fill="#8c4a3c" style={{ opacity: clear, transition: 'opacity 1.2s' }}>
        {/* tower */}
        <path d="M890 260l14-26h12l5-150 5-34 5 34 5 150h12l14 26z" />
        <path d="M912 214h28v7h-28zM914 168h24v6h-24zM916 122h20v5h-20z" />
        {/* mosque */}
        <path d="M560 260v-52h28v-6q0-34 30-46v-10h4v10q30 12 30 46v6h22v-10q0-46 42-62v-14h4v14q42 16 42 62v10h22v-6q0-34 30-46v-10h4v10q30 12 30 46v6h28v52z" />
        <path d="M530 260V96h-5v-8h5q0-14 8-20 8 6 8 20h5v8h-5v164zM872 260V96h-5v-8h5q0-14 8-20 8 6 8 20h5v8h-5v164z" />
      </g>
    </svg>
  );
}
