import { getAir } from '@/lib/air';
export const dynamic = 'force-dynamic';
export async function GET() {
  return Response.json(await getAir(), { headers: { 'Cache-Control': 's-maxage=600, stale-while-revalidate=1800' } });
}
