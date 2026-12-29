import type { Place } from '@/lib/places';
export type Slot = [x: number, y: number, z: number, nx: number, nz: number, w: number, kind: string];
export type Named = Place & { sec: number; slot: number };

/** Give each shop the nearest free shopfront, closest pairs first. Shops with none within 30 m stay off the street. */
export function assign(places: Place[], slots: Slot[][]): Named[] {
  const pairs: [number, number, number, number][] = [];
  places.forEach((p, i) => slots.forEach((l, k) => l.forEach((s, j) => { const d = Math.hypot(p.x - s[0], p.z - s[2]); if (d < 30) pairs.push([d, i, k, j]); })));
  pairs.sort((a, b) => a[0] - b[0]);
  const done = new Set<number>(), used = new Set<string>(), out: Named[] = [];
  for (const [, i, k, j] of pairs) { if (done.has(i) || used.has(`${k}.${j}`)) continue; done.add(i); used.add(`${k}.${j}`); out.push({ ...places[i], sec: k, slot: j }); }
  return out.sort((a, b) => a.z - b.z);
}

// Plain boards in our own colours. None of these copy a shop's logo or brand colours.
const looks: [string, string, string][] = [
  ['#1d1b1a', '#f5efe3', '500'], ['#f4f0e7', '#23201d', '600'], ['#12284c', '#ffffff', '600'], ['#3b2216', '#f0d9a8', '500'], ['#7a1f1c', '#ffe9c4', '650'],
  ['#ffffff', '#1c1c1c', '700'], ['#24312b', '#f0e7d2', '500'], ['#e7e0d2', '#7c2434', '600'], ['#2a2a2a', '#e9d9b0', '500'], ['#40304f', '#f1e6fb', '600'],
];
export function board(name: string, w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = 768; c.height = Math.round((768 * h) / w); const g = c.getContext('2d')!;
  let n = 7; for (const q of name) n = (n * 31 + q.charCodeAt(0)) >>> 0;
  const [bg, fg, wt] = looks[n % looks.length], F = "'Archivo Variable', 'Noto Nastaliq Urdu', sans-serif";
  g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  let s = c.height * 0.62; g.font = `${wt} ${s}px ${F}`; const m = g.measureText(name).width; if (m > c.width * 0.9) { s *= (c.width * 0.9) / m; g.font = `${wt} ${s}px ${F}`; }
  g.fillText(name, c.width / 2, c.height * 0.53); return c;
}
