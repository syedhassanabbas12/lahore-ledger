import type { Project, State } from '../data/projects.ts';

export const stateLabel: Record<State, string> = {
  open: 'Open',
  trial: 'On trial',
  late: 'Late',
  unconfirmed: 'Unconfirmed',
  building: 'Being built',
  planned: 'Planned',
};

const DAY = 86_400_000;
const time = (iso: string) => Date.parse(`${iso}T00:00:00Z`);

/**
 * Days past the promised date, counted only as far as the evidence goes:
 * to the opening date, or to the last report that said it was unfinished.
 * It never counts up to today, because a project may have finished unreported.
 */
export function daysLate(p: Project): number | null {
  if (!p.due) return null;
  if (p.opened) return Math.round((time(p.opened) - time(p.due)) / DAY);
  if (p.state !== 'late') return null;
  return Math.round((time(p.checked) - time(p.due)) / DAY);
}

export function span(days: number): string {
  if (days < 45) return `${days} ${days === 1 ? 'day' : 'days'}`;
  const m = Math.round(days / 30.44);
  return `${m} months`;
}

export function verdict(p: Project, now: number): string {
  const d = daysLate(p);
  if (p.opened && d !== null) return d > 0 ? `Opened ${span(d)} late` : 'Started on time';
  if (p.state === 'late' && d !== null) return `At least ${span(d)} late`;
  if (!p.due) return 'No date given';
  return time(p.due) + DAY <= now ? 'Due date passed' : 'Not due yet';
}

// One shared time axis, so a gap on one row can be compared with a gap on another.
export const AXIS = { from: '2025-07-01', to: '2027-01-31' };
export function pos(iso: string): number {
  const a = time(AXIS.from);
  const b = time(AXIS.to);
  return Math.min(100, Math.max(0, ((time(iso) - a) / (b - a)) * 100));
}

export const fmt = (iso: string) =>
  new Date(time(iso)).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
