import type { Metadata } from 'next';
import { helplines } from '@/lib/helplines';
export const metadata: Metadata = { title: 'Helplines' };
export default function Page() {
  return (
    <div className="wrap page">
      <h1>Helplines</h1>
      <ul className="rows lines">{helplines.map((l) => <li key={l.n}><a href={`tel:${l.n}`}><b>{l.n}</b><span>{l.long}<small>{l.who}</small></span></a></li>)}</ul>
    </div>
  );
}
