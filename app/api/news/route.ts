import { getNews } from '@/lib/news';
export const dynamic = 'force-dynamic';
export async function GET() {
  return Response.json(await getNews(), { headers: { 'Cache-Control': 's-maxage=600, stale-while-revalidate=1800' } });
}
