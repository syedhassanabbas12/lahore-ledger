'use client';
import { useState } from 'react';
import type { Project, State } from '@/data/projects';
import { daysLate, fmt, pos, stateLabel, verdict } from '@/lib/projects';

const filters: { label: string; test: (s: State) => boolean }[] = [
  { label: 'All', test: () => true },
  { label: 'Late or unconfirmed', test: (s) => s === 'late' || s === 'unconfirmed' },
  { label: 'In progress', test: (s) => s === 'building' || s === 'trial' || s === 'planned' },
  { label: 'Open', test: (s) => s === 'open' },
];
const years = [['2026-01-01', '2026'], ['2027-01-01', '2027']];

export function Ledger({ projects, now }: { projects: Project[]; now: number }) {
  const [f, setF] = useState(0);
  const today = new Date(now).toISOString().slice(0, 10);
  const dated = projects.filter((p) => p.opened && p.due && p.state === 'open');
  const onTime = dated.filter((p) => (daysLate(p) ?? 0) <= 0).length;

  return (
    <section id="promises" className="wrap">
      <h2>Promised and delivered</h2>
      <p className="lede">
        {projects.length} projects, each measured against the first completion date found.{' '}
        {dated.length > 0 && (onTime === 0
          ? `All ${dated.length} that have opened did so after that date.`
          : `${onTime} of the ${dated.length} that have opened did so by that date.`)}
      </p>
      <div className="chips" role="group" aria-label="Filter projects">
        {filters.map((x, i) => (
          <button key={x.label} aria-pressed={i === f} onClick={() => setF(i)}>
            {x.label} <span>{projects.filter((p) => x.test(p.state)).length}</span>
          </button>
        ))}
      </div>
      <p className="key" aria-hidden="true">
        <span><i className="k due" /> Promised</span><span><i className="k did" /> Opened</span><span><i className="k gap" /> Known delay</span><span><i className="k now" /> Today</span>
      </p>
      <ol className="ledger">
        {projects.filter((p) => filters[f].test(p.state)).map((p) => <Row key={p.id} p={p} now={now} today={today} />)}
      </ol>
    </section>
  );
}

function Row({ p, now, today }: { p: Project; now: number; today: string }) {
  const late = daysLate(p);
  const end = p.opened ?? (p.state === 'late' ? p.checked : undefined);
  return (
    <li id={p.id}>
      <div className="who">
        <h3>{p.name}</h3>
        <p>{p.what}</p>
      </div>
      <p className={`verdict ${p.state}`}>
        <span>{stateLabel[p.state]}</span>
        <b>{verdict(p, now)}</b>
      </p>
      {p.due ? (
        <div className="track" role="img" aria-label={`Promised ${p.dueText}.${p.opened ? ` Opened ${fmt(p.opened)}.` : ''}`}>
          {years.map(([d, y]) => <em key={y} style={{ left: `${pos(d)}%` }}>{y}</em>)}
          {late !== null && late > 0 && end && (
            <i className="gap" style={{ left: `${pos(p.due)}%`, width: `${pos(end) - pos(p.due)}%` }} />
          )}
          <i className="now" style={{ left: `${pos(today)}%` }} />
          <i className="due" style={{ left: `${pos(p.due)}%` }} />
          {p.opened && <i className="did" style={{ left: `${pos(p.opened)}%` }} />}
        </div>
      ) : null}
      <div className="detail">
        <p>
          {p.dueText && <>Promised for {p.dueText}. </>}
          {p.now}
        </p>
        <p className="src">
          {p.percent !== undefined && <strong>{p.percent}% reported</strong>}
          <span>Last report {fmt(p.checked)}</span>
          {p.sources.map((s) => <a key={s.url} href={s.url} target="_blank" rel="noreferrer">{s.label}</a>)}
        </p>
      </div>
    </li>
  );
}
