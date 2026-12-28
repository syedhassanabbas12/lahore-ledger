export type Phase = 'night' | 'dawn' | 'day' | 'dusk';

/** Minutes after midnight, Lahore time. */
export function lahoreMinutes(now: number) {
  const d = new Date(now + 5 * 3_600_000);
  return d.getUTCHours() * 60 + d.getUTCMinutes();
}
/** Sunrise and sunset in Lahore as minutes after midnight, good to a couple of minutes. */
export function sun(now: number) {
  const d = new Date(now + 5 * 3_600_000);
  const n = Math.floor((Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - Date.UTC(d.getUTCFullYear(), 0, 0)) / 86_400_000);
  const g = (2 * Math.PI * (n - 1 + 0.5)) / 365;
  const eq = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const dec = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g);
  const lat = (31.52 * Math.PI) / 180;
  const ha = (Math.acos(Math.cos((90.833 * Math.PI) / 180) / (Math.cos(lat) * Math.cos(dec)) - Math.tan(lat) * Math.tan(dec)) * 180) / Math.PI;
  const noon = 720 - 4 * 74.35 - eq + 300;
  return { rise: Math.round(noon - 4 * ha), set: Math.round(noon + 4 * ha) };
}
export function phase(now: number): Phase {
  const m = lahoreMinutes(now);
  const { rise, set } = sun(now);
  if (Math.abs(m - rise) <= 40) return 'dawn';
  if (Math.abs(m - set) <= 40) return 'dusk';
  return m > rise && m < set ? 'day' : 'night';
}
export const clock = (min: number) => {
  const h = Math.floor(min / 60);
  return `${h % 12 || 12}:${String(min % 60).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
};
