import { XMLParser } from 'fast-xml-parser';

export type Topic = 'Roads' | 'Smog & weather' | 'Utilities' | 'Projects' | 'Other';
export type Item = { title: string; url: string; source: string; at: number; topic: Topic };
export type News = { items: Item[]; failed: string[]; feeds: number };

export const feeds = [
  // Dawn and ARY News have feeds too, but they refuse requests from Vercel.
  { source: 'Daily Times', url: 'https://dailytimes.com.pk/tag/lahore/feed/' },
  { source: 'Express Tribune', url: 'https://tribune.com.pk/feed/pakistan/punjab' },
  { source: 'ProPakistani', url: 'https://propakistani.pk/feed/' },
];

const rules: [Topic, RegExp][] = [
  ['Smog & weather', /\b(smog|fog|aqi|air quality|pollution|rain|monsoon|weather|temperature|cold wave|heatwave)\b/i],
  ['Utilities', /\b(wasa|lesco|electricity|load-?shedding|power outage|sewer\w*|water supply|gas (supply|pressure)|sui northern)\b/i],
  ['Roads', /\b(traffic|road|roads|motorway|underpass|flyover|metro|orange line|bus|buses|tram|parking|commuters?|challans?)\b/i],
  ['Projects', /\b(lda|ruda|nespak|tepa|project|projects|construction|development (scheme|programme|plan))\b/i],
];
export const topicOf = (title: string): Topic => rules.find(([, re]) => re.test(title))?.[0] ?? 'Other';

const parser = new XMLParser({ ignoreAttributes: true, processEntities: true, htmlEntities: true });
const text = (v: unknown) =>
  String(v ?? '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();

export function parseFeed(xml: string, source: string, now: number): Item[] {
  const raw = parser.parse(xml)?.rss?.channel?.item ?? [];
  const list = Array.isArray(raw) ? raw : [raw];
  return list.flatMap((x: any) => {
    const title = text(x.title);
    const url = text(x.link);
    const at = Date.parse(text(x.pubDate));
    const body = `${title} ${text(x.description)} ${text(x['content:encoded'])}`;
    if (!title || !/^https?:\/\//.test(url) || Number.isNaN(at)) return [];
    if (!/\blahore/i.test(body)) return [];
    if (now - at > 14 * 86_400_000 || at - now > 3_600_000) return [];
    return [{ title, url, source, at, topic: topicOf(title) }];
  });
}

export async function getNews(fresh = false): Promise<News> {
  const now = Date.now();
  const got = await Promise.allSettled(
    feeds.map(async (f) => {
      const r = await fetch(f.url, { ...(fresh ? { cache: 'no-store' } : { next: { revalidate: 900 } }), signal: AbortSignal.timeout(8000) } as RequestInit);
      if (!r.ok) throw new Error(String(r.status));
      return parseFeed(await r.text(), f.source, now);
    }),
  );
  const seen = new Set<string>();
  const items = got
    .flatMap((g) => (g.status === 'fulfilled' ? g.value : []))
    .filter((i) => !seen.has(i.url) && seen.add(i.url))
    .sort((a, b) => b.at - a.at)
    .slice(0, 60);
  return { items, failed: feeds.filter((_, i) => got[i].status === 'rejected').map((f) => f.source), feeds: feeds.length };
}
