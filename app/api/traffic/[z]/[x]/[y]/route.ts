// Proxies TomTom flow tiles so the key stays on the server. Only tiles over Lahore are
// served, so nobody can spend your free quota on the rest of the world.
const BOX = { w: 74.0, s: 31.2, e: 74.7, n: 31.8 };
const lon = (x: number, z: number) => (x / 2 ** z) * 360 - 180;
const lat = (y: number, z: number) => (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / 2 ** z))) * 180) / Math.PI;

export async function GET(_: Request, ctx: { params: Promise<{ z: string; x: string; y: string }> }) {
  const key = process.env.TOMTOM_KEY;
  if (!key) return new Response('Traffic layer is off', { status: 404 });
  const p = await ctx.params;
  const [z, x, y] = [p.z, p.x, p.y].map(Number);
  const ok =
    [z, x, y].every(Number.isInteger) && z >= 9 && z <= 17 &&
    lon(x + 1, z) > BOX.w && lon(x, z) < BOX.e && lat(y, z) > BOX.s && lat(y + 1, z) < BOX.n;
  if (!ok) return new Response('Outside Lahore', { status: 404 });

  const r = await fetch(`https://api.tomtom.com/traffic/map/4/tile/flow/relative0/${z}/${x}/${y}.png?key=${key}`, {
    cache: 'no-store',
    signal: AbortSignal.timeout(8000),
  }).catch(() => null);
  if (!r?.ok) return new Response('Traffic unavailable', { status: 502 });
  return new Response(r.body, {
    headers: { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=120, s-maxage=300' },
  });
}
