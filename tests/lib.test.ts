import test from 'node:test';
import assert from 'node:assert/strict';
import { projects } from '../data/projects.ts';
import { daysLate, verdict } from '../lib/projects.ts';
import { parseFeed, topicOf } from '../lib/news.ts';
import { band, skyWord } from '../lib/air.ts';
import { clock, phase, sun } from '../lib/sky.ts';
import { readFileSync } from 'node:fs';

const now = Date.parse('2026-12-29T00:00:00Z');
const get = (id: string) => projects.find((p) => p.id === id)!;

test('delay is counted to the last evidence, never to today', () => {
  assert.equal(daysLate(get('burki-road')), 128);
  assert.equal(daysLate(get('bhati-underpass')), 21);
  assert.equal(daysLate(get('cancer-institute')), 367);
  assert.equal(daysLate(get('ldp-2')), null);
  assert.equal(verdict(get('ldp-2'), now), 'Due date passed');
  assert.equal(verdict(get('yellow-line'), now), 'Not due yet');
  assert.equal(verdict(get('tram'), now), 'Started on time');
});
test('every project has two https sources and sane dates', () => {
  for (const p of projects) {
    assert.ok(p.sources.length >= 2 && p.sources.every((s) => s.url.startsWith('https://')), p.id);
    assert.ok(Date.parse(p.checked) <= now, p.id);
    if (p.at) assert.ok(p.at[0] > 74 && p.at[0] < 74.7 && p.at[1] > 31.2 && p.at[1] < 31.8, p.id);
  }
  assert.equal(new Set(projects.map((p) => p.id)).size, projects.length);
});
test('feed parsing keeps recent Lahore items only', () => {
  const item = (t: string, d: string, link = 'https://x.pk/1') => `<item><title><![CDATA[${t}]]></title><link>${link}</link><pubDate>${d}</pubDate></item>`;
  const xml = `<rss><channel>${item('Fog shuts Lahore motorway', 'Mon, 28 Dec 26 02:50:42 +0500')}${item('Multan news', 'Mon, 28 Dec 2026 02:50:42 +0500')}${item('Old Lahore story', 'Mon, 01 Dec 2025 02:50:42 +0500')}${item('Lahore bad link', 'Mon, 28 Dec 2026 02:50:42 +0500', 'javascript:alert(1)')}</channel></rss>`;
  const got = parseFeed(xml, 'T', now);
  assert.equal(got.length, 1);
  assert.equal(got[0].topic, 'Smog & weather');
});
test('topics and bands', () => {
  assert.equal(topicOf('LESCO announces shutdown'), 'Utilities');
  assert.equal(topicOf('Infrastructure, traffic issues behind Ferozepur Road mess'), 'Roads');
  assert.equal(topicOf('Assembly speaker on differences'), 'Other');
  assert.equal(band(205).name, 'Very unhealthy');
  assert.equal(band(50).name, 'Good');
});

test('sun times match Lahore in winter and summer', () => {
  const w = sun(now), j = sun(Date.parse('2026-06-21T00:00:00Z'));
  assert.ok(Math.abs(w.rise - 421) <= 4 && Math.abs(w.set - 1027) <= 4, `${clock(w.rise)} ${clock(w.set)}`);
  assert.ok(Math.abs(j.rise - 298) <= 5 && Math.abs(j.set - 1150) <= 5, `${clock(j.rise)} ${clock(j.set)}`);
  assert.equal(phase(Date.parse('2026-12-29T07:00:00Z')), 'day');
  assert.equal(phase(Date.parse('2026-12-28T20:00:00Z')), 'night');
});
test('sky words put fog and haze first', () => {
  assert.equal(skyWord(0, 600), 'Fog'); assert.equal(skyWord(0, 3300), 'Haze'); assert.equal(skyWord(0, 9000), 'Clear'); assert.equal(skyWord(63, 900), 'Rain'); assert.equal(skyWord(null, null), null);
});
test('the border is one closed ring close to the official area', () => {
  const b = JSON.parse(readFileSync(new URL('../data/lahore.json', import.meta.url), 'utf8')).border as [number, number][];
  assert.deepEqual(b[0], b.at(-1));
  let a = 0; for (let i = 1; i < b.length; i++) a += b[i - 1][0] * b[i][1] - b[i][0] * b[i - 1][1];
  const km2 = (Math.abs(a) / 2) * 94.9 * 110.9; assert.ok(km2 > 1700 && km2 < 1850, String(km2));
});
