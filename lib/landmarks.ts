import type { Feature, FeatureCollection, Polygon } from 'geojson';

// Simple block models. Heights are close to life at scale 1, and are drawn larger when the whole
// city is in view, so the skyline can still be read. Positions are approximate.
type Part = { r?: number; box?: [number, number]; x?: number; y?: number; from: number; to: number; c: string };
export type Landmark = { id: string; name: string; ur: string; at: [number, number]; far: boolean; note: string; parts: Part[] };

const RED = '#a84c3a', MARBLE = '#f0e9df', CONCRETE = '#d9d2c5', GLASS = '#6d93ab', GREEN = '#5f8f5e';
const minar = (x: number, y: number, h: number): Part[] => [
  { r: 4, x, y, from: 0, to: h, c: RED }, { r: 5.4, x, y, from: h * 0.86, to: h * 0.9, c: MARBLE }, { r: 3, x, y, from: h, to: h * 1.09, c: MARBLE },
];
const dome = (x: number, y: number, r: number, base: number): Part[] =>
  [1, 0.93, 0.76, 0.48, 0.16].map((k, i) => ({ r: r * k, x, y, from: base + i * r * 0.3, to: base + (i + 1) * r * 0.3, c: MARBLE }));

export const landmarks: Landmark[] = [
  {
    id: 'minar', name: 'Minar-e-Pakistan', ur: 'مینارِ پاکستان', at: [74.3095, 31.5925], far: true, note: 'The tower in Greater Iqbal Park.',
    parts: [
      { r: 34, from: 0, to: 4, c: CONCRETE }, { r: 24, from: 4, to: 8, c: MARBLE }, { r: 12, from: 8, to: 14, c: CONCRETE }, { r: 7, from: 14, to: 30, c: CONCRETE },
      { r: 6, from: 30, to: 46, c: MARBLE }, { r: 5, from: 46, to: 58, c: CONCRETE }, { r: 6.4, from: 58, to: 60, c: MARBLE }, { r: 3, from: 60, to: 68, c: '#c8b27a' },
    ],
  },
  {
    id: 'badshahi', name: 'Badshahi Mosque', ur: 'بادشاہی مسجد', at: [74.3103, 31.5881], far: false, note: 'The Mughal mosque beside Lahore Fort.',
    parts: [
      { box: [170, 170], from: 0, to: 3, c: '#b9765f' }, { box: [44, 86], x: -58, from: 3, to: 20, c: RED },
      ...dome(-58, 0, 12, 20), ...dome(-58, 29, 9, 20), ...dome(-58, -29, 9, 20),
      ...minar(-82, 82, 54), ...minar(82, 82, 54), ...minar(-82, -82, 54), ...minar(82, -82, 54),
    ],
  },
  {
    id: 'gaddafi', name: 'Gaddafi Stadium', ur: 'قذافی اسٹیڈیم', at: [74.3335, 31.5134], far: true, note: 'Home of cricket in Lahore.',
    parts: [
      { r: 112, from: 0, to: 9, c: RED }, { r: 98, from: 9, to: 18, c: '#c06a55' }, { r: 76, from: 18, to: 18.6, c: GREEN },
      ...[0, 1, 2, 3].map((i) => ({ r: 3.5, x: 120 * Math.cos((i * Math.PI) / 2 + 0.78), y: 120 * Math.sin((i * Math.PI) / 2 + 0.78), from: 0, to: 55, c: CONCRETE })),
    ],
  },
  {
    id: 'arfa', name: 'Arfa Tower', ur: 'ارفع ٹاور', at: [74.3426, 31.4757], far: true, note: 'The technology park on Ferozepur Road.',
    parts: [{ box: [70, 46], from: 0, to: 14, c: CONCRETE }, { box: [46, 30], from: 14, to: 78, c: GLASS }, { box: [30, 20], from: 78, to: 90, c: '#547b94' }],
  },
  {
    id: 'shalimar', name: 'Shalimar Gardens', ur: 'شالیمار باغ', at: [74.382, 31.586], far: true, note: 'Mughal gardens laid out in terraces.',
    parts: [
      { box: [250, 200], y: -180, from: 0, to: 3, c: GREEN }, { box: [250, 120], y: -10, from: 0, to: 7, c: '#6f9f68' }, { box: [250, 200], y: 160, from: 0, to: 11, c: GREEN },
      { box: [26, 14], y: 60, from: 11, to: 20, c: MARBLE }, { box: [26, 14], y: 245, from: 11, to: 20, c: MARBLE },
    ],
  },
  {
    id: 'station', name: 'Lahore Railway Station', ur: 'لاہور ریلوے اسٹیشن', at: [74.3366, 31.577], far: false, note: 'The fort-like station from the railway age.',
    parts: [
      { box: [190, 34], from: 0, to: 14, c: RED }, ...[-20, 20].map((x) => ({ r: 7, x, from: 0, to: 32, c: '#b9614c' })),
      ...[-92, 92].map((x) => ({ r: 9, x, from: 0, to: 22, c: '#b9614c' })), ...[-20, 20].map((x) => ({ r: 4, x, from: 32, to: 38, c: MARBLE })),
    ],
  },
  {
    id: 'chauburji', name: 'Chauburji', ur: 'چوبرجی', at: [74.3049, 31.5541], far: false, note: 'The gateway with four towers on Multan Road.',
    parts: [{ box: [20, 12], from: 0, to: 12, c: RED }, ...[[-10, -6], [10, -6], [-10, 6], [10, 6]].map(([x, y]) => ({ r: 2.6, x, y, from: 0, to: 19, c: '#5c93a3' }))],
  },
  {
    id: 'airport', name: 'Allama Iqbal Airport', ur: 'علامہ اقبال ایئرپورٹ', at: [74.4036, 31.5216], far: true, note: 'The international airport.',
    parts: [{ box: [90, 260], from: 0, to: 16, c: RED }, { box: [60, 90], from: 16, to: 24, c: MARBLE }, { r: 5, x: 70, y: 170, from: 0, to: 42, c: CONCRETE }, { r: 9, x: 70, y: 170, from: 42, to: 50, c: GLASS }],
  },
];

/** `room` caps how wide a model may get, in metres, so big sites do not swallow the city when enlarged. */
export function models(want: number, all: boolean, room: number): FeatureCollection<Polygon> {
  const features: Feature<Polygon>[] = [];
  for (const l of landmarks) {
    if (!all && !l.far) continue;
    const reach = Math.max(...l.parts.map((p) => Math.max(Math.abs(p.x ?? 0), Math.abs(p.y ?? 0)) + (p.r ?? Math.max(...p.box!) / 2)));
    const scale = Math.min(want, room / reach);
    for (const p of l.parts) {
      const pts: [number, number][] = p.box
        ? [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [(a * p.box![0]) / 2, (b * p.box![1]) / 2])
        : Array.from({ length: 20 }, (_, i) => [Math.cos((i * Math.PI) / 10) * p.r!, Math.sin((i * Math.PI) / 10) * p.r!]);
      const ring = pts.map(([x, y]) => [l.at[0] + (((p.x ?? 0) + x) * scale) / 94900, l.at[1] + (((p.y ?? 0) + y) * scale) / 110900]);
      ring.push(ring[0]);
      features.push({ type: 'Feature', properties: { c: p.c, b: p.from * scale, h: p.to * scale, id: l.id }, geometry: { type: 'Polygon', coordinates: [ring] } });
    }
  }
  return { type: 'FeatureCollection', features };
}
