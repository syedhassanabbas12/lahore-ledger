import { getPlaces } from '@/lib/places';
export const dynamic = 'force-dynamic';
export const maxDuration = 30;
export async function GET() {
  const p = await getPlaces();
  return Response.json(p, { headers: { 'Cache-Control': p.live ? 's-maxage=3600, stale-while-revalidate=86400' : 's-maxage=300' } });
}
