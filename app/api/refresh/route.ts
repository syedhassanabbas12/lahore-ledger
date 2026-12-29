import { revalidateTag } from 'next/cache';
import { getAir } from '@/lib/air';
import { getNews } from '@/lib/news';
import { fetchPlaces, getPlaces, type Places } from '@/lib/places';

export const dynamic = 'force-dynamic';
export const maxDuration = 40;

// The sources are free and shared, so one server asks each of them at most this often, however many people press the button.
const GAP = { quick: 60_000, places: 10 * 60_000 };
const last = { quick: 0, places: 0 };
let shops: Places | null = null;

export async function POST() {
  const now = Date.now(), quick = now - last.quick > GAP.quick, places = now - last.places > GAP.places;
  if (quick) last.quick = now;
  if (places) last.places = now;
  const [air, news, got] = await Promise.all([
    getAir(quick), getNews(quick),
    places ? fetchPlaces().then((p) => { shops = p; revalidateTag('places', { expire: 0 }); return p; }).catch(() => { last.places = 0; return null; }) : shops,
  ]);
  return Response.json({ at: now, air, news, places: got ?? (await getPlaces()), placesOk: Boolean(got) }, { headers: { 'Cache-Control': 'no-store' } });
}
