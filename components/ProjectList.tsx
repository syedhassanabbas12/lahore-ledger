'use client';
import Link from 'next/link';
import { useState } from 'react';
import type { Project, State } from '@/data/projects';
import { km } from '@/lib/areas';
import { stateLabel, verdict } from '@/lib/projects';
import { useArea } from '@/lib/store';
import { Track } from './Track';

const filters: { label: string; test: (s: State) => boolean }[] = [
  { label: 'All', test: () => true },
  { label: 'Behind', test: (s) => s === 'late' || s === 'unconfirmed' },
  { label: 'Under way', test: (s) => s === 'building' || s === 'trial' || s === 'planned' },
  { label: 'Open', test: (s) => s === 'open' },
];

export function ProjectList({ projects, now }: { projects: Project[]; now: number }) {
  const [f, setF] = useState(0);
  const area = useArea();
  const list = projects.filter((p) => filters[f].test(p.state));
  if (area) list.sort((a, b) => (a.at ? km(a.at, area.at) : 999) - (b.at ? km(b.at, area.at) : 999));
  return (
    <>
      <div className="seg" role="group" aria-label="Filter projects">
        {filters.map((x, i) => <button key={x.label} aria-pressed={i === f} onClick={() => setF(i)}>{x.label}</button>)}
      </div>
      {area && <p className="soft small">Nearest to {area.name} first</p>}
      <ul className="rows">
        {list.map((p) => (
          <li key={p.id}><Link href={`/projects/${p.id}`}>
            <span className="hd"><b>{p.name}</b><em className={p.state}>{verdict(p, now) === 'No date given' ? stateLabel[p.state] : verdict(p, now)}</em></span>
            <span className="soft">{p.what}</span>
            {p.due && <Track p={p} now={now} />}
          </Link></li>
        ))}
      </ul>
    </>
  );
}
