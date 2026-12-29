import { unstable_cache } from 'next/cache';
import stored from '@/data/places.json';

/** A shop or restaurant on MM Alam Road, in metres from the Mini Market fountain (x east, z south). */
export type Place = { n: string; k: string; x: number; z: number };
export type Places = { at: number; live: boolean; places: Place[] };

const LAT = 31.52092874, LON = 74.35132871, KX = 111320 * Math.cos((LAT * Math.PI) / 180), KY = 110860;
const BOX = '31.5025,74.3480,31.5190,74.3535';
const QUERY = `[out:json][timeout:20];(nwr[name][shop](${BOX});nwr[name][amenity~"^(restaurant|cafe|fast_food|bank|ice_cream|cinema|clinic|pharmacy|fuel)$"](${BOX});nwr[name][office](${BOX});nwr[name][tourism~"^(hotel|gallery)$"](${BOX}););out center 400;`;
// Volunteer-run servers. The next one is tried when the one before is busy.
const SERVERS = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter'];

type Tags = Record<string, string | undefined>;
const kind = (t: Tags) => {
  if (t.amenity === 'fast_food') return 'diner';
  if (t.amenity === 'ice_cream') return 'icecream';
  if (t.amenity === 'restaurant' || t.amenity === 'cafe') return 'dining';
  if (t.shop === 'shoes') return 'shoes';
  if (t.shop === 'books') return 'books';
  if (t.shop === 'furniture' || t.shop === 'interior_decoration') return 'furniture';
  if (t.shop === 'bakery' || t.shop === 'confectionery' || t.shop === 'pastry') return 'sweets';
  if (t.shop && /^(clothes|boutique|fashion|fabric|mall|department_store|tailor|bag|jewelry)$/.test(t.shop)) return 'clothes';
  return 'office';
};

export function read(json: unknown): Place[] {
  const list = (json as { elements?: { lat?: number; lon?: number; center?: { lat: number; lon: number }; tags?: Tags }[] })?.elements ?? [];
  const seen = new Set<string>();
  return list.flatMap((e) => {
    const lat = e.lat ?? e.center?.lat, lon = e.lon ?? e.center?.lon, t = e.tags ?? {};
    // Anyone can edit OpenStreetMap, so keep names short and plain before they go on a sign.
    const n = (t['name:en'] ?? t.name ?? '').replace(/[^\p{L}\p{N}\p{M} .,&'’\-+/()]/gu, '').replace(/\s+/g, ' ').trim().replace(/^(.{0,30})(\s.*)$/s, (all, a) => (all.length > 32 ? a.replace(/[\s,&\-(]+$/, '') : all)).slice(0, 32);
    if (!n || lat == null || lon == null || t.disused || t.abandoned) return [];
    const x = Math.round((lon - LON) * KX * 10) / 10, z = Math.round(-(lat - LAT) * KY * 10) / 10, key = `${n.toLowerCase()}|${Math.round(x / 40)}|${Math.round(z / 40)}`;
    if (seen.has(key)) return []; seen.add(key);
    return [{ n, k: kind(t), x, z }];
  });
}

async function ask(url: string, wait: number, stop: AbortSignal): Promise<Places> {
  await new Promise<void>((ok, no) => { const t = setTimeout(ok, wait); stop.addEventListener('abort', () => { clearTimeout(t); no(new Error('not needed')); }, { once: true }); });
  const r = await fetch(url, { method: 'POST', cache: 'no-store', signal: AbortSignal.any([stop, AbortSignal.timeout(22_000)]), headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'LahoreLedger/1.0 (+https://lahore-ledger.vercel.app)' }, body: 'data=' + encodeURIComponent(QUERY) });
  if (!r.ok) throw new Error(`${new URL(url).host} answered ${r.status}`);
  const places = read(await r.json());
  // A nearly empty answer means a server hiccup, not an empty street.
  if (places.length < 25) throw new Error(`${new URL(url).host} sent ${places.length} places`);
  return { at: Date.now(), live: true, places };
}
/** Ask the first server, bring in the next if it is slow, and take whichever answers first. */
export async function fetchPlaces(): Promise<Places> {
  const stop = new AbortController();
  try { return await Promise.any(SERVERS.map((u, i) => ask(u, i * 3500, stop.signal))); }
  catch (e) { console.warn('Shop names:', e instanceof AggregateError ? e.errors.map((x) => String(x?.message ?? x)).join('; ') : e); throw new Error('No OpenStreetMap server answered'); }
  finally { stop.abort(); }
}

const cached = unstable_cache(fetchPlaces, ['places-v2'], { revalidate: 86_400, tags: ['places'] });
export const saved: Places = { at: Date.parse(stored.at), live: false, places: stored.places };
export const getPlaces = (): Promise<Places> => cached().catch(() => saved);
