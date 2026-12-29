export type Hour = { t: string; aqi: number; temp: number | null };
export type Station = { name: string; aqi: number; at: [number, number]; time: string };
export type Air = {
  aqi: number | null;
  pm25: number | null;
  time: string | null;
  hours: Hour[];
  temp: number | null;
  visibilityKm: number | null;
  sky: string | null;
  stations: Station[];
  stationsOn: boolean;
};

// US EPA index bands.
export const bands = [
  { max: 50, name: 'Good', color: '#2e8b57', advice: 'A good time to be outside.' },
  { max: 100, name: 'Moderate', color: '#a87b00', advice: 'Fine for most people. If you are unusually sensitive, take it easier outside.' },
  { max: 150, name: 'Unhealthy for sensitive groups', color: '#c8601a', advice: 'Children, older people and anyone with asthma or heart disease should cut back on long outdoor effort.' },
  { max: 200, name: 'Unhealthy', color: '#c4302b', advice: 'Everyone should cut back on long outdoor effort. Sensitive groups should avoid it.' },
  { max: 300, name: 'Very unhealthy', color: '#84398a', advice: 'Avoid exercise outdoors. Children, older people and anyone with asthma should stay in.' },
  { max: Infinity, name: 'Hazardous', color: '#7a1f33', advice: 'Everyone should avoid being active outdoors.' },
] as const;
export const band = (aqi: number) => bands.find((b) => aqi <= b.max)!;

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);

/** WMO weather codes in everyday words. Low visibility wins, because that is what Lahore notices first. */
export function skyWord(code: number | null, vis: number | null): string | null {
  if (code !== null && code >= 95) return 'Thunderstorm';
  if (code !== null && code >= 51) return code >= 71 && code <= 77 ? 'Snow' : 'Rain';
  if (vis !== null && vis < 1000) return 'Fog';
  if (vis !== null && vis < 4000) return 'Haze';
  if (code === null) return null;
  return code === 0 ? 'Clear' : code <= 2 ? 'Partly cloudy' : code === 3 ? 'Cloudy' : 'Fog';
}

async function json(url: string, revalidate: number, fresh: boolean): Promise<any> {
  const r = await fetch(url, { ...(fresh ? { cache: 'no-store' } : { next: { revalidate } }), signal: AbortSignal.timeout(8000) } as RequestInit);
  if (!r.ok) throw new Error(`${new URL(url).host} answered ${r.status}`);
  return r.json();
}

/** `fresh` skips the saved copy and asks the sources again. */
export async function getAir(fresh = false): Promise<Air> {
  const where = 'latitude=31.5204&longitude=74.3587&timezone=Asia%2FKarachi';
  const token = process.env.WAQI_TOKEN;
  const [air, weather, waqi] = await Promise.allSettled([
    json(`https://air-quality-api.open-meteo.com/v1/air-quality?${where}&current=us_aqi,pm2_5&hourly=us_aqi&forecast_days=2`, 1800, fresh),
    json(`https://api.open-meteo.com/v1/forecast?${where}&current=temperature_2m,visibility,weather_code&hourly=temperature_2m&forecast_days=2`, 1800, fresh),
    token
      ? json(`https://api.waqi.info/map/bounds/?latlng=31.25,74.10,31.72,74.62&token=${token}`, 900, fresh)
      : Promise.resolve(null),
  ]);

  const a = air.status === 'fulfilled' ? air.value : null;
  const w = weather.status === 'fulfilled' ? weather.value : null;
  const now: string | null = a?.current?.time ?? null;

  const hours: Hour[] = (a?.hourly?.time ?? [])
    .map((t: string, i: number) => ({ t, aqi: a.hourly.us_aqi?.[i], temp: num(w?.hourly?.temperature_2m?.[w.hourly.time.indexOf(t)]) }))
    .filter((h: Hour) => num(h.aqi) !== null && now !== null && h.t >= now)
    .slice(0, 24);

  const s = waqi.status === 'fulfilled' && waqi.value?.status === 'ok' ? waqi.value.data : [];
  const stations: Station[] = s
    .map((x: any) => ({ name: x.station?.name ?? 'Station', aqi: Number(x.aqi), at: [x.lon, x.lat], time: x.station?.time ?? '' }))
    // WAQI sends "-" for a station with no reading, and keeps silent stations listed for months.
    .filter((x: Station) => Number.isFinite(x.aqi) && Date.now() - Date.parse(x.time) < 6 * 3_600_000);

  const vis = num(w?.current?.visibility);
  return {
    aqi: num(a?.current?.us_aqi),
    pm25: num(a?.current?.pm2_5),
    time: now,
    hours,
    temp: num(w?.current?.temperature_2m),
    visibilityKm: vis === null ? null : vis / 1000,
    sky: skyWord(num(w?.current?.weather_code), vis),
    stations,
    stationsOn: Boolean(token),
  };
}
