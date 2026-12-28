import type { Project } from '@/data/projects';
import { daysLate, fmt, pos } from '@/lib/projects';

/** Promised date against what happened, on the same time axis for every project. */
export function Track({ p, now, labels = false }: { p: Project; now: number; labels?: boolean }) {
  if (!p.due) return null;
  const late = daysLate(p);
  const end = p.opened ?? (p.state === 'late' ? p.checked : undefined);
  return (
    <span className={labels ? 'track big' : 'track'} role="img" aria-label={`Promised ${p.dueText}.${p.opened ? ` Opened ${fmt(p.opened)}.` : ''}`}>
      {late !== null && late > 0 && end && <i className="gap" style={{ left: `${pos(p.due)}%`, width: `${pos(end) - pos(p.due)}%` }} />}
      <i className="now" style={{ left: `${pos(new Date(now).toISOString().slice(0, 10))}%` }} />
      <i className="due" style={{ left: `${pos(p.due)}%` }} />
      {p.opened && <i className="did" style={{ left: `${pos(p.opened)}%` }} />}
    </span>
  );
}
