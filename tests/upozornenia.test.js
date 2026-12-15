// Testy logiky upozornení na nové odkazy. Spúšťa: npm run test:calc
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildMessages, nextCursor, MAX_AGE_MS } from '../scripts/upozornenia-logika.mjs';

const now = 1_800_000_000_000;
const names = { viktor: 'Viktor', vika: 'Vika' };
const subs = [{ id: 's1', owner: 'viktor' }, { id: 's2', owner: 'vika' }, { id: 's3', owner: 'vika' }];
const note = (owner, text, ago = 60_000, priv = false) => ({ id: text, owner, text, private: priv, createdMs: now - ago });

test('odkaz dostane iba druhý (na všetky jeho zariadenia)', () => {
  const m = buildMessages([note('viktor', 'kúp mlieko')], subs, names, now);
  assert.deepEqual(m.map((x) => x.sub.id), ['s2', 's3']);
  assert.equal(m[0].payload.title, '📌 Viktor');
  assert.equal(m[0].payload.body, 'kúp mlieko');
  assert.equal(m[0].payload.url, '/#/odkazy');
});

test('súkromný a príliš starý odkaz sa neposiela', () => {
  assert.equal(buildMessages([note('viktor', 'tajné', 1000, true)], subs, names, now).length, 0);
  assert.equal(buildMessages([note('viktor', 'staré', MAX_AGE_MS + 1)], subs, names, now).length, 0);
});

test('viac odkazov naraz = jedno súhrnné upozornenie', () => {
  const m = buildMessages([note('vika', 'a', 3000), note('vika', 'b', 2000), note('viktor', 'c', 1000)], subs, names, now);
  const toViktor = m.find((x) => x.sub.id === 's1');
  assert.equal(toViktor.payload.title, '📌 2 nové odkazy od Vika');
  assert.equal(toViktor.payload.body, 'a · b');
  assert.equal(m.filter((x) => x.sub.owner === 'vika').length, 2);
});

test('dlhý text sa skráti', () => {
  const m = buildMessages([note('viktor', 'x'.repeat(500))], subs, names, now);
  assert.ok(m[0].payload.body.length <= 140);
});

test('značka sa posunie na najnovší odkaz', () => {
  assert.equal(nextCursor([note('viktor', 'a', 5000), note('vika', 'b', 1000)], 0), now - 1000);
  assert.equal(nextCursor([], 42), 42);
});
