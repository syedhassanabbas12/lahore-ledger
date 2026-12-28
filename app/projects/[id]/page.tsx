import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Track } from '@/components/Track';
import { projects } from '@/data/projects';
import { fmt, stateLabel, verdict } from '@/lib/projects';

export const revalidate = 3600;
export const dynamicParams = false;
export const generateStaticParams = () => projects.map((p) => ({ id: p.id }));
type Props = { params: Promise<{ id: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  return { title: projects.find((p) => p.id === id)?.name };
}
export default async function Page({ params }: Props) {
  const { id } = await params;
  const p = projects.find((x) => x.id === id);
  if (!p) notFound();
  const now = Date.now();
  return (
    <article className="wrap page one">
      <Link className="back" href="/projects"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14 6-6 6 6 6" /></svg>Projects</Link>
      <h1>{p.name}</h1>
      <p className="soft">{p.what}</p>
      <p className={`big ${p.state}`}>{verdict(p, now)}</p>
      <Track p={p} now={now} labels />
      <dl>
        <div><dt>Status</dt><dd>{stateLabel[p.state]}</dd></div>
        <div><dt>Promised</dt><dd>{p.due ? fmt(p.due) : 'No public date found'}</dd></div>
        {p.opened && <div><dt>{p.state === 'trial' ? 'Started' : 'Opened'}</dt><dd>{fmt(p.opened)}</dd></div>}
        {p.percent !== undefined && <div><dt>Reported progress</dt><dd>{p.percent}%</dd></div>}
      </dl>
      <p>{p.now}</p>
      {p.at && <p><Link className="main" href={`/map?p=${p.id}`}>See it on the map</Link></p>}
      <h2>Sources</h2>
      <ul className="src">{p.sources.map((s) => <li key={s.url}><a href={s.url} target="_blank" rel="noreferrer">{s.label}</a></li>)}</ul>
      <p className="soft small">Last report found {fmt(p.checked)}. Delays are counted up to that date.</p>
    </article>
  );
}
