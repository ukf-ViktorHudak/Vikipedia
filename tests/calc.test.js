// Testy výpočtov fázy 3. Spúšťa: node --test tests/calc.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  addDays, choreDone, choreWho, money, parseMoney, owedFor, balance, monthlyTotals,
  tripState, countdown, nextTrip, onThisDay, yearsAgo, fitSize, todoFolder, folderChips, sortMovies, moveMovie, totalRuntime, minutesText, releaseOrder, unrated,
} from '../src/calc.js';

const D = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 15); };

test('povinnosť: po hotovo je na rade druhý a termín sa posunie', () => {
  const c = { every: 7, mode: 'rotate', turn: 'viktor' };
  const n = choreDone(c, 'viktor', ['viktor', 'vika'], D('2026-12-14'));
  assert.equal(n.turn, 'vika');
  assert.equal(n.due, '2026-12-21');
  assert.deepEqual(n.last, { by: 'viktor', date: '2026-12-14' });
  // keď to urobí ten, kto nebol na rade, na rade je zase ten druhý
  assert.equal(choreDone(c, 'vika', ['viktor', 'vika'], D('2026-12-14')).turn, 'viktor');
  // pevne určený človek sa nemení
  assert.equal(choreDone({ every: 1, mode: 'vika' }, 'vika', ['viktor', 'vika'], D('2026-12-31')).turn, undefined);
  assert.equal(choreDone({ every: 1, mode: 'vika' }, 'vika', [], D('2026-12-31')).due, '2027-01-01');
  assert.equal(choreWho({ mode: 'rotate', turn: 'vika' }), 'vika');
  assert.equal(choreWho({ mode: 'both' }), 'both');
});

test('peniaze: formát a čítanie sumy', () => {
  assert.equal(money(1234), '12,34 €');
  assert.equal(money(123456789), '1 234 567,89 €');
  assert.equal(money(-50), '−0,50 €');
  assert.equal(parseMoney('12,5'), 1250);
  assert.equal(parseMoney('12.50 €'), 1250);
  assert.equal(parseMoney('0'), null);
  assert.equal(parseMoney('abc'), null);
  assert.equal(parseMoney('1,999'), null);
});

test('výdavky: delenie a bilancia', () => {
  assert.equal(owedFor(1001, 'half'), 501);
  assert.equal(owedFor(1000, 'other'), 1000);
  assert.equal(owedFor(1000, 'self'), 0);
  assert.equal(owedFor(1000, 'custom', 300), 300);
  assert.equal(owedFor(1000, 'custom', 5000), 1000);
  const ex = [
    { paidBy: 'viktor', amount: 4000, owed: 2000, date: '2026-12-01', category: 'jedlo' },
    { paidBy: 'vika', amount: 1000, owed: 500, date: '2026-12-02', category: 'zabava' },
  ];
  assert.equal(balance(ex, 'viktor'), 1500);
  assert.equal(balance(ex, 'vika'), -1500);
  // vyrovnanie: Vika zaplatí 15 €
  ex.push({ kind: 'settle', paidBy: 'vika', amount: 1500, owed: 1500, date: '2026-12-03' });
  assert.equal(balance(ex, 'viktor'), 0);
  const t = monthlyTotals(ex);
  assert.equal(t['2026-12'].total, 5000); // vyrovnanie sa do míňania nepočíta
  assert.equal(t['2026-12'].cats.jedlo, 4000);
});

test('výlety: stav a odpočet', () => {
  const t = { from: '2026-12-26', to: '2026-12-28' };
  assert.equal(tripState(t, D('2026-12-14')), 'upcoming');
  assert.equal(countdown(t, D('2026-12-14')), 'ešte 12 dní');
  assert.equal(countdown(t, D('2026-12-23')), 'ešte 3 dni');
  assert.equal(countdown(t, D('2026-12-25')), 'zajtra!');
  assert.equal(tripState(t, D('2026-12-27')), 'now');
  assert.equal(tripState(t, D('2026-12-29')), 'past');
  assert.equal(tripState({ from: '2026-12-14' }, D('2026-12-14')), 'now');
  const n = nextTrip([{ id: 'a', from: '2026-01-01' }, { id: 'b', from: '2027-02-01' }, { id: 'c', from: '2026-12-20' }], D('2026-12-14'));
  assert.equal(n.id, 'c');
});

test('spomienky: v tento deň a zmenšenie fotky', () => {
  const m = [{ date: '2025-12-14', title: 'a' }, { date: '2026-12-14', title: 'dnes' }, { date: '2023-12-14', title: 'b' }, { date: '2025-12-15' }];
  assert.deepEqual(onThisDay(m, D('2026-12-14')).map((x) => x.title), ['a', 'b']);
  assert.equal(yearsAgo('2025-12-14', D('2026-12-14')), 'Pred rokom');
  assert.equal(yearsAgo('2023-12-14', D('2026-12-14')), 'Pred 3 rokmi');
  assert.deepEqual(fitSize(4032, 3024, 1280), [1280, 960]);
  assert.deepEqual(fitSize(800, 600, 1280), [800, 600]);
});

test('spolu: roky, mesiace, dni a celkový počet dní', async () => {
  const { together, nextMilestone, plural } = await import('../src/calc.js');
  assert.deepEqual(together('2026-10-05', D('2026-12-14')), { years: 0, months: 2, days: 9, total: 70 });
  assert.deepEqual(together('2026-10-05', D('2026-10-05')), { years: 0, months: 0, days: 0, total: 0 });
  assert.deepEqual(together('2026-01-31', D('2026-03-01')), { years: 0, months: 1, days: 1, total: 29 });
  assert.deepEqual(together('2024-12-20', D('2026-12-14')), { years: 1, months: 11, days: 24, total: 724 });
  assert.equal(together('2027-01-01', D('2026-12-14')), null);
  assert.equal(together('', D('2026-12-14')), null);
  assert.deepEqual(nextMilestone('2026-10-05', D('2026-12-14')), { in: 30, label: '100 dní' });
  assert.deepEqual(nextMilestone('2026-10-05', D('2027-09-20')), { in: 15, label: 'prvé výročie' });
  assert.equal(plural(1, ['deň', 'dni', 'dní']), 'deň');
  assert.equal(plural(3, ['deň', 'dni', 'dní']), 'dni');
  assert.equal(plural(0, ['deň', 'dni', 'dní']), 'dní');
});

test('to-do: úloha patrí do priečinka výletu, vlastného alebo žiadneho', () => {
  const trips = [{ id: 'jp', title: 'Japonsko', from: '2027-03-20' }];
  assert.equal(todoFolder({ tripId: 'jp', folder: 'Domov' }, trips), 't:jp');
  assert.equal(todoFolder({ folder: 'Domov' }, trips), 'f:Domov');
  assert.equal(todoFolder({ tripId: 'zmazany' }, trips), null);
  assert.equal(todoFolder({}, trips), null);
});

test('to-do: priečinky = vlastné + výlety, ktoré ešte len budú', () => {
  const trips = [
    { id: 'b', title: 'Tatry', from: '2027-01-10' },
    { id: 'a', title: 'Japonsko', from: '2026-12-20', to: '2026-12-30' },
    { id: 'old', title: 'Viedeň', from: '2026-11-01' },
  ];
  assert.deepEqual(folderChips(['Práca', 'Domov', 'Domov'], trips, D('2026-12-16')),
    [['f:Domov', 'Domov'], ['f:Práca', 'Práca'], ['t:a', 'Japonsko'], ['t:b', 'Tatry']]);
  // počas výletu priečinok ostáva, po ňom zmizne
  assert.equal(folderChips([], trips, D('2026-12-25')).length, 2);
  assert.equal(folderChips([], trips, D('2026-12-31')).length, 1);
});

const film = (id, seconds, order) => ({ id, createdAt: { seconds, nanoseconds: 0 }, ...(order == null ? {} : { order }) });
const ids = (l) => sortMovies(l).map((m) => m.id).join('');
const move = (l, from, to) => {
  const changes = new Map(moveMovie(sortMovies(l), from, to));
  return { n: changes.size, list: l.map((m) => (changes.has(m.id) ? { ...m, order: changes.get(m.id) } : m)) };
};

test('filmy: bez presúvania je najnovší hore', () => {
  assert.equal(ids([film('a', 100), film('b', 300), film('c', 200)]), 'bca');
});

test('filmy: presun zmení iba jeden film a nový film ide stále hore', () => {
  const l = [film('a', 400), film('b', 300), film('c', 200), film('d', 100)];
  for (const [from, to, want] of [[0, 2, 'bcad'], [3, 0, 'dabc'], [0, 3, 'bcda'], [2, 1, 'acbd']]) {
    const r = move(l, from, to);
    assert.equal(ids(r.list), want);
    assert.equal(r.n, 1);
  }
  assert.equal(ids([...move(l, 3, 0).list, film('n', 500)]), 'ndabc');
});

test('filmy: poradie sedí aj po stovkách presunov na to isté miesto', () => {
  let l = [film('a', 100), film('b', 100), film('c', 100)];
  for (let i = 0; i < 300; i++) {
    const s = ids(l);
    l = move(l, 2, 1).list;
    assert.equal(ids(l), s[0] + s[2] + s[1]);
  }
});

test('filmy: súčet minút bez seriálov a filmov bez dĺžky', () => {
  const l = [{ type: 'film', runtime: 127 }, { type: 'dokument', media: 'movie', runtime: 60 }, { type: 'film', runtime: null },
    { type: 'serial', runtime: 45 }, { type: 'dokument', media: 'tv', runtime: 50 }];
  assert.deepEqual(totalRuntime(l), { minutes: 187, unknown: 1, series: 2 });
  assert.equal(minutesText(187), '187 min (3 h 7 min)');
  assert.equal(minutesText(120), '120 min (2 h)');
  assert.equal(minutesText(45), '45 min');
});

test('filmy: zoradenie podľa vydania, bez roku na koniec, nový film stále navrch', () => {
  const l = [{ ...film('a', 400), year: '2025' }, { ...film('b', 300), released: '2023-11-08' }, film('c', 200),
    { ...film('d', 100), year: '2023' }, { ...film('e', 50), released: '2008-04-30' }];
  const o = new Map(releaseOrder(sortMovies(l), { d: '2023-05-03' }));
  const after = l.map((m) => ({ ...m, order: o.get(m.id) }));
  assert.equal(ids(after), 'edbac');
  assert.equal(ids([...after, film('n', 500)]), 'nedbac');
});

test('filmy bez môjho hodnotenia: len pozreté, najnovšie prvé', () => {
  const list = [
    { id: 'chceme', status: 'want' },
    { id: 'bezo mna', status: 'watched', watchedAt: '2026-12-20', ratings: { vika: 4.5 } },
    { id: 'hotovy', status: 'watched', watchedAt: '2026-12-22', ratings: { vika: 4, viktor: 0.5 } },
    { id: 'nikto', status: 'watched', watchedAt: '2026-12-24' },
  ];
  assert.deepEqual(unrated(list, 'viktor').map((m) => m.id), ['nikto', 'bezo mna']);
  assert.deepEqual(unrated(list, 'vika').map((m) => m.id), ['nikto']);
});
