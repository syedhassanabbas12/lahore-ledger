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

export async function fetchPlaces(): Promise<Places> {
  for (const url of SERVERS) {
    try {
      const r = await fetch(url, { method: 'POST', cache: 'no-store', signal: AbortSignal.timeout(9000), headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'LahoreLedger/1.0 (+https://lahore-ledger.vercel.app)' }, body: 'data=' + encodeURIComponent(QUERY) });
      if (!r.ok) continue;
      const places = read(await r.json());
      // A nearly empty answer means a server hiccup, not an empty street.
      if (places.length >= 25) return { at: Date.now(), live: true, places };
    } catch {}
  }
  throw new Error('No OpenStreetMap server answered');
}

const cached = unstable_cache(fetchPlaces, ['places-v2'], { revalidate: 86_400, tags: ['places'] });
export const saved: Places = { at: Date.parse(stored.at), live: false, places: stored.places };
export const getPlaces = (): Promise<Places> => cached().catch(() => saved);
