// Testy generátora nápadov na rande (banka nápadov v src/dateBank/).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { IDEAS, BONUSES, appMatching, pickFresh, pickBonus, seasonOf, toStoredIdea } from '../src/dateGen.js';

const any = { place: 'any', cost: 'any', length: 'any', mood: 'any' };

test('banka má aspoň 300 nápadov a 100 bonusov, bez duplicít', () => {
  assert.ok(IDEAS.length >= 300, `nápadov je ${IDEAS.length}`);
  assert.ok(BONUSES.length >= 100, `bonusov je ${BONUSES.length}`);
  const titles = IDEAS.map((i) => i.title.toLowerCase());
  const dup = titles.filter((t, i) => titles.indexOf(t) !== i);
  assert.deepEqual(dup, []);
  const texts = BONUSES.map((b) => b.text);
  assert.equal(new Set(texts).size, texts.length);
});

test('každý nápad má platné hodnoty a zmestí sa do zásobníka', () => {
  for (const i of IDEAS) {
    assert.ok(['doma', 'vonku'].includes(i.place), i.title);
    assert.ok(['kratke', 'pol', 'den'].includes(i.length), i.title);
    assert.ok(i.title.length <= 100, i.title);
    assert.ok(i.note.length <= 220, i.title);
  }
});

test('v každom ročnom období je pre každú náladu a miesto dosť nápadov', () => {
  for (const season of ['jar', 'leto', 'jesen', 'zima']) {
    for (const place of ['doma', 'vonku']) {
      for (const mood of ['romanticke', 'akcne', 'pokojne', 'kreativne']) {
        const n = appMatching({ ...any, place, mood }, { season }).length;
        assert.ok(n >= 10, `${season}/${place}/${mood}: len ${n}`);
      }
    }
  }
});

test('filtre: cena „najviac“, ročné obdobie a vynechanie toho, čo je v zásobníku', () => {
  const free = appMatching({ ...any, cost: 0 }, { season: 'leto' });
  assert.ok(free.every((i) => i.cost === 0));
  const summer = appMatching(any, { season: 'leto' });
  assert.ok(!summer.some((i) => i.title === 'Sánkovanie'));
  assert.ok(appMatching(any, { season: 'zima' }).some((i) => i.title === 'Sánkovanie'));
  const without = appMatching(any, { season: 'zima', ownTitles: ['  sankovanie '] });
  assert.ok(!without.some((i) => i.title === 'Sánkovanie'));
});

test('ročné obdobia podľa mesiaca', () => {
  assert.equal(seasonOf(new Date(2026, 11, 14)), 'zima');
  assert.equal(seasonOf(new Date(2026, 2, 1)), 'jar');
  assert.equal(seasonOf(new Date(2026, 6, 1)), 'leto');
  assert.equal(seasonOf(new Date(2026, 9, 1)), 'jesen');
});

test('neopakuje nápady, kým neprejde všetky', () => {
  const pool = IDEAS.slice(0, 5);
  const seen = [];
  for (let k = 0; k < 5; k++) seen.push(pickFresh(pool, seen).id);
  assert.equal(new Set(seen).size, 5);
  const next = pickFresh(pool, seen);
  assert.notEqual(next.id, seen[seen.length - 1]);
  assert.equal(pickFresh([], []), null);
});

test('bonus sedí k miestu a uloží sa do poznámky', () => {
  for (let k = 0; k < 200; k++) {
    const b = pickBonus('doma', () => k / 200 * 0.66);
    assert.ok(!BONUSES.some((x) => x.text === b && x.place === 'vonku'));
  }
  assert.equal(pickBonus('doma', () => 0.9), null);
  const saved = toStoredIdea(IDEAS[0], 'Telefóny do šuplíka.');
  assert.match(saved.note, /Bonus: Telefóny do šuplíka\.$/);
  assert.equal(saved.source, 'appka');
  assert.ok(saved.note.length <= 300);
});
