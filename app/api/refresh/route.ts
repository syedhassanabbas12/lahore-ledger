import { revalidateTag } from 'next/cache';
import { getAir } from '@/lib/air';
import { getNews } from '@/lib/news';
import { fetchPlaces, getPlaces, type Places } from '@/lib/places';

export const dynamic = 'force-dynamic';
export const maxDuration = 40;

// The sources are free and shared, so one server asks each of them at most this often, however many people press the button.
const GAP = { quick: 60_000, places: 10 * 60_000 };
const last = { quick: 0, places: 0, tried: 0 };
let shops: Places | null = null;

/** `?only=places` for shop names, which can take 20 seconds; anything else for air, weather and news. */
export async function POST(req: Request) {
  const now = Date.now(), head = { headers: { 'Cache-Control': 'no-store' } };
  if (new URL(req.url).searchParams.get('only') === 'places') {
    if (now - last.places > GAP.places || !shops) {
      if (now - last.tried < 15_000) return Response.json({ ok: false, places: shops ?? (await getPlaces()) }, head);
      last.tried = now;
      try { shops = await fetchPlaces(); last.places = now; revalidateTag('places', { expire: 0 }); }
      catch { return Response.json({ ok: false, places: shops ?? (await getPlaces()) }, head); }
    }
    return Response.json({ ok: true, places: shops }, head);
  }
  const fresh = now - last.quick > GAP.quick; if (fresh) last.quick = now;
  const [air, news] = await Promise.all([getAir(fresh), getNews(fresh)]);
  return Response.json({ at: now, air, news }, head);
}
