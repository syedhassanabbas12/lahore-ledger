'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useRef } from 'react';
import { areas } from '@/lib/areas';
import { setArea, useArea } from '@/lib/store';

const icon: Record<string, React.ReactNode> = {
  today: <path d="M12 3v2M4.6 6.6 6 8M19.4 6.6 18 8M2 14h2M20 14h2M6.5 14a5.5 5.5 0 0 1 11 0M3 18h18M7 21h10" />,
  map: <path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15" />,
  walk: <path d="M13 4.5a1.5 1.5 0 1 0 0-.01M9 21l2.5-6L14 17v4M11.5 15 10 12l2-4.5 3 3 3 .5M10 12l1-4-3.5 1.5L7 13" />,
  projects: <path d="M4 21V9l5-3v15M9 21h11V4h-7v17M16 8h1M16 12h1M16 16h1" />,
  news: <path d="M4 5h13v14H6a2 2 0 0 1-2-2zM17 9h3v8a2 2 0 0 1-2 2M7.5 9h6M7.5 12.5h6M7.5 16h3" />,
};
const tabs = [
  ['/', 'Today', 'today'], ['/map', 'Map', 'map'], ['/walk', 'Walk', 'walk'], ['/projects', 'Projects', 'projects'], ['/news', 'News', 'news'],
] as const;

export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const area = useArea();
  const dialog = useRef<HTMLDialogElement>(null);
  if (path === '/walk') return <>{children}</>;
  const on = (h: string) => (h === '/' ? path === '/' : path.startsWith(h));

  return (
    <div className={path === '/map' ? 'app full' : 'app'}>
      <header className="top">
        <button className="sign" onClick={() => dialog.current?.showModal()} aria-label={`${area?.name ?? 'Lahore'}. Change area`}>
          <b>{area?.name ?? 'Lahore'}</b><span lang="ur" dir="rtl">{area?.ur ?? 'لاہور'}</span>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 10 5 5 5-5" /></svg>
        </button>
        <nav className="wide" aria-label="Main">
          {tabs.map(([h, t]) => <Link key={h} href={h} aria-current={on(h) ? 'page' : undefined}>{t}</Link>)}
        </nav>
        <Link className="call" href="/help" aria-label="Helplines"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h4l1.6 4.4L8.2 10a12 12 0 0 0 5.8 5.8l1.6-2.4L20 15v4a1.6 1.6 0 0 1-1.7 1.6A15.4 15.4 0 0 1 3.4 5.700 1.6 1.6 0 0 1 5 4z" /></svg></Link>
      </header>
      <main>{children}</main>
      <nav className="tabs" aria-label="Main">
        {tabs.map(([h, t, i]) => (
          <Link key={h} href={h} aria-current={on(h) ? 'page' : undefined}>
            <svg viewBox="0 0 24 24" aria-hidden="true">{icon[i]}</svg>{t}
          </Link>
        ))}
      </nav>
      <dialog ref={dialog} className="sheet" aria-labelledby="pick" onClick={(e) => e.target === dialog.current && dialog.current.close()}>
        <div>
          <h2 id="pick">Choose your area</h2>
          <ul>
            {areas.map((a) => (
              <li key={a.id}>
                <button aria-pressed={a.id === area?.id} onClick={() => { setArea(a.id); dialog.current?.close(); }}>
                  {a.name}<span lang="ur" dir="rtl">{a.ur}</span>
                </button>
              </li>
            ))}
          </ul>
          <button className="plain" onClick={() => { setArea(null); dialog.current?.close(); }}>{area ? 'Show all of Lahore' : 'Not now'}</button>
        </div>
      </dialog>
    </div>
  );
}
export const openAreas = () => (document.querySelector('.sign') as HTMLButtonElement | null)?.click();
