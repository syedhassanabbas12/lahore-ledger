import test from 'node:test';
import assert from 'node:assert/strict';
import { projects } from '../data/projects.ts';
import { daysLate, verdict } from '../lib/projects.ts';
import { parseFeed, topicOf } from '../lib/news.ts';
import { band } from '../lib/air.ts';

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
