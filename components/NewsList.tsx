'use client';
import { useEffect, useState } from 'react';
import type { News, Topic } from '@/lib/news';

const topics: Topic[] = ['Roads', 'Smog & weather', 'Utilities', 'Projects', 'Other'];
const ago = (at: number) => {
  const h = Math.floor((Date.now() - at) / 3_600_000);
  if (h < 1) return 'under an hour ago';
  if (h < 24) return `${h} hr ago`;
  const d = Math.floor(h / 24);
  return `${d} ${d === 1 ? 'day' : 'days'} ago`;
};

export function NewsList() {
  const [news, setNews] = useState<News | null>(null);
  const [failed, setFailed] = useState(false);
  const [topic, setTopic] = useState<Topic | 'City life'>('City life');

  useEffect(() => {
    fetch('/api/news').then((r) => (r.ok ? r.json() : Promise.reject())).then(setNews).catch(() => setFailed(true));
  }, []);

  // "City life" is everything that affects getting around and living here, without crime and politics.
  const pick = (t: Topic | 'City life') =>
    (news?.items ?? []).filter((i) => (t === 'City life' ? i.topic !== 'Other' : i.topic === t));
  const list = pick(topic);
  const allDown = failed || (news !== null && news.failed.length === news.feeds);

  return (
    <section id="news" className="wrap">
      <h2>Lahore headlines</h2>
      <p className="lede">From the last seven days. Topics are sorted automatically and can be wrong.</p>
      <div className="chips" role="group" aria-label="News topic">
        {(['City life', ...topics] as const).map((t) => (
          <button key={t} aria-pressed={t === topic} onClick={() => setTopic(t)}>{t} {news && <span>{pick(t).length}</span>}</button>
        ))}
      </div>
      {!news && !failed && <p role="status">Getting headlines…</p>}
      {allDown && <p role="status">The news feeds are not answering right now. Try again in a few minutes.</p>}
      {news && !allDown && list.length === 0 && <p>No headlines on this topic in the last seven days.</p>}
      <ul className="news">
        {list.slice(0, 12).map((i) => (
          <li key={i.url}>
            <a href={i.url} target="_blank" rel="noreferrer">{i.title}</a>
            <small>{i.source}, {ago(i.at)}</small>
          </li>
        ))}
      </ul>
      {news && !allDown && news.failed.length > 0 && <p className="note">Not answering right now: {news.failed.join(', ')}.</p>}
    </section>
  );
}
