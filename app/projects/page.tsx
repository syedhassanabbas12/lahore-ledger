import type { Metadata } from 'next';
import { ProjectList } from '@/components/ProjectList';
import { projects } from '@/data/projects';
import { daysLate } from '@/lib/projects';
export const metadata: Metadata = { title: 'Projects' };
export const revalidate = 3600;
export default function Page() {
  const opened = projects.filter((p) => p.state === 'open' && p.due);
  const late = opened.filter((p) => (daysLate(p) ?? 0) > 0).length;
  return (
    <div className="wrap page">
      <h1>Projects</h1>
      <p className="soft">{opened.length} of these {projects.length} projects have opened, {late === opened.length ? 'all' : late} after the date first promised.</p>
      <p className="key" aria-hidden="true"><span><i className="due" />Promised</span><span><i className="did" />Opened</span><span><i className="gap" />Delay</span><span><i className="now" />Today</span></p>
      <ProjectList projects={projects} now={Date.now()} />
    </div>
  );
}
