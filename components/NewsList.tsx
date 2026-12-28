'use client';
import { useEffect, useState } from 'react';
import type { Item, News } from '@/lib/news';

export const ago = (at: number) => {
  const h = Math.floor((Date.now() - at) / 3_600_000);
  if (h < 1) return 'just now';
  if (h < 24) return `${h} hr ago`;
  const d = Math.floor(h / 24);
  return `${d} ${d === 1 ? 'day' : 'days'} ago`;
};

export function NewsList() {
  const [news, setNews] = useState<News | null>(null);
  const [failed, setFailed] = useState(false);
  const [topic, setTopic] = useState<string>('City life');
  useEffect(() => {
    fetch('/api/news').then((r) => (r.ok ? r.json() : Promise.reject())).then(setNews).catch(() => setFailed(true));
  }, []);

  const items = news?.items ?? [];
  // "City life" is everything that affects getting around and living here, without crime and politics.
  const pick = (t: string): Item[] => items.filter((i) => (t === 'All' ? true : t === 'City life' ? i.topic !== 'Other' : i.topic === t));
  // Only offer topics that have something in them today.
  const topics = ['City life', ...['Roads', 'Smog & weather', 'Utilities', 'Projects'].filter((t) => pick(t).length && pick(t).length < pick('City life').length), 'All'];
  const down = failed || (news !== null && news.failed.length === news.feeds);

  if (down) return <p role="status">The news feeds are not answering. Try again in a few minutes.</p>;
  if (!news) return <p role="status">Getting headlines…</p>;
  return (
    <>
      <div className="seg" role="group" aria-label="News topic">
        {topics.map((t) => <button key={t} aria-pressed={t === topic} onClick={() => setTopic(t)}>{t}</button>)}
      </div>
      <ul className="rows">
        {pick(topic).slice(0, 20).map((i) => (
          <li key={i.url}><a href={i.url} target="_blank" rel="noreferrer"><b>{i.title}</b><span className="soft">{i.source}, {ago(i.at)}</span></a></li>
        ))}
      </ul>
      {pick(topic).length === 0 && <p>Nothing on this in the last two weeks.</p>}
      <p className="fine">From the last two weeks.</p>
    </>
  );
}
