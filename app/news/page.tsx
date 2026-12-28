import type { Metadata } from 'next';
import { NewsList } from '@/components/NewsList';
export const metadata: Metadata = { title: 'News' };
export default function Page() { return <div className="wrap page"><h1>News</h1><NewsList /></div>; }
