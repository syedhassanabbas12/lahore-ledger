import type { Metadata } from 'next';
import { Suspense } from 'react';
import { City3D } from '@/components/City3D';
import { projects } from '@/data/projects';
export const metadata: Metadata = { title: 'Lahore in 3D' };
export default function Page() {
  return <Suspense><City3D projects={projects} traffic={Boolean(process.env.TOMTOM_KEY)} /></Suspense>;
}
