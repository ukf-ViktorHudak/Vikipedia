// Testy režimu „Objav nový“ (bez siete, TMDB je nahradené falošnými dátami).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { discoverParams, pickMedia, randomPick, keyOf } from '../src/discover.js';

test('parametre: dráma, aspoň 8,5, film, od 2000, Netflix', () => {
  const p = discoverParams({ type: 'film', genre: 'Dráma', rating: '8.5', len: 'any', year: '2000', netflix: true }, 'movie');
  assert.equal(p.with_genres, '18');
  assert.equal(p.without_genres, '99');
  assert.equal(p['vote_average.gte'], '8.5');
  assert.equal(p['vote_count.gte'], '300');
  assert.equal(p['primary_release_date.gte'], '2000-01-01');
  assert.equal(p.with_watch_providers, '8');
  assert.equal(p.watch_region, 'SK');
});

test('parametre: seriál používa seriálové žánre a dátum prvého vysielania', () => {
  const p = discoverParams({ type: 'serial', genre: 'Sci-fi', rating: 'any', len: 'short', year: 'old' }, 'tv');
  assert.equal(p.with_genres, '10765');
  assert.equal(p['first_air_date.lte'], '1999-12-31');
  assert.equal(p['with_runtime.lte'], '90');
  assert.equal(p['vote_average.gte'], undefined);
  assert.equal(p.with_watch_providers, undefined);
});

test('parametre: dokument = film so žánrom dokument', () => {
  const f = { type: 'dokument', genre: 'Historický', rating: '7', len: 'long', year: 'any' };
  assert.equal(pickMedia(f), 'movie');
  const p = discoverParams(f, 'movie');
  assert.equal(p.with_genres, '99,36');
  assert.equal(p.without_genres, undefined);
  assert.equal(p['with_runtime.gte'], '121');
});

test('typ „film aj seriál“: žáner, ktorý seriály nemajú, ide do filmov', () => {
  assert.equal(pickMedia({ type: 'any', genre: 'Horor' }, () => 0.9), 'movie');
  assert.equal(pickMedia({ type: 'any', genre: 'Dráma' }, () => 0.9), 'tv');
  assert.equal(pickMedia({ type: 'any', genre: 'Dráma' }, () => 0.1), 'movie');
});

const fakeTmdb = (pages, perPage = 3) => {
  const calls = [];
  const fetchPage = async (n) => {
    calls.push(n);
    const results = n <= pages ? Array.from({ length: perPage }, (_, i) => ({ id: (n - 1) * perPage + i + 1, media: 'movie' })) : [];
    return { results, total_pages: pages, total_results: pages * perPage };
  };
  return { fetchPage, calls };
};

test('losovanie vynechá, čo už máme', async () => {
  const { fetchPage } = fakeTmdb(1, 3);
  const exclude = new Set([keyOf('movie', 1), keyOf('movie', 3)]);
  for (let i = 0; i < 20; i++) {
    const { item, total } = await randomPick(fetchPage, exclude);
    assert.equal(item.id, 2);
    assert.equal(total, 3);
  }
});

test('keď je všetko vylúčené, vráti nič; prázdny výsledok tiež', async () => {
  const { fetchPage } = fakeTmdb(2, 2);
  const all = new Set([1, 2, 3, 4].map((i) => keyOf('movie', i)));
  assert.equal((await randomPick(fetchPage, all)).item, null);
  assert.deepEqual(await randomPick(fakeTmdb(0).fetchPage, new Set()), { item: null, total: 0 });
});

test('nikdy nežiada stranu nad 500', async () => {
  const { fetchPage, calls } = fakeTmdb(9999, 1);
  await randomPick(fetchPage, new Set(), () => 0.99999);
  assert.ok(Math.max(...calls) <= 500);
});
