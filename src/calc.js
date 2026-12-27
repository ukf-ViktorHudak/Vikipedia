// Fáza 3 – výpočty bez obrazovky (dajú sa otestovať samostatne).

const DAY = 86400000;
const z = (n) => String(n).padStart(2, '0');
const iso = (d) => `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
const parse = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const midnight = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

/** Počet dní medzi dvoma dátumami 'YYYY-MM-DD' (b − a). */
export const daysBetween = (a, b) => Math.round((parse(b) - parse(a)) / DAY);

/** Pripočíta dni k dátumu 'YYYY-MM-DD'. */
export const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };

// ---------- Povinnosti doma ----------

export const INTERVALS = [[1, 'Každý deň'], [7, 'Každý týždeň'], [14, 'Každé 2 týždne'], [30, 'Každý mesiac']];

/**
 * Čo sa stane, keď niekto označí povinnosť ako hotovú.
 * - ďalší termín = dnes + interval
 * - pri striedaní je potom na rade ten druhý (nie ten, kto to práve urobil)
 */
export function choreDone(chore, doneBy, people, today = new Date()) {
  const next = { due: addDays(iso(midnight(today)), chore.every || 7), last: { by: doneBy, date: iso(midnight(today)) } };
  if (chore.mode === 'rotate') {
    const other = people.find((p) => p !== doneBy);
    next.turn = other || doneBy;
  }
  return next;
}

/** Kto má povinnosť urobiť: pri striedaní ten, kto je na rade; inak pevne určený človek. */
export const choreWho = (c) => (c.mode === 'rotate' ? c.turn : c.mode);

// ---------- Výdavky ----------

/** Eurá ako text: 1234 centov → „12,34 €“. */
export function money(cents) {
  const neg = cents < 0;
  const abs = Math.abs(Math.round(cents));
  const e = Math.floor(abs / 100).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return `${neg ? '−' : ''}${e},${z(abs % 100)} €`;
}

/** Text „12,5“ alebo „12.50“ → centy (1250). Neplatné → null. */
export function parseMoney(text) {
  const s = String(text).trim().replace(/\s|€/g, '').replace(',', '.');
  if (!/^\d+(\.\d{0,2})?$/.test(s)) return null;
  const c = Math.round(parseFloat(s) * 100);
  return c > 0 ? c : null;
}

/**
 * Koľko dlží ten, kto NEplatil, tomu, kto platil.
 * split: 'half' = napoly, 'other' = celé za druhého, 'self' = celé za seba (nič), 'custom' = vlastná suma
 */
export function owedFor(amount, split, custom = 0) {
  if (split === 'half') return Math.round(amount / 2);
  if (split === 'other') return amount;
  if (split === 'self') return 0;
  return Math.min(Math.max(0, custom || 0), amount);
}

/**
 * Bilancia z pohľadu „me“: kladné = partner dlží mne, záporné = ja dlžím partnerovi.
 * Vyrovnanie sa ukladá ako záznam, kde dlžník „zaplatil“ celé za druhého.
 */
export function balance(expenses, me) {
  let b = 0;
  for (const e of expenses) {
    if (!e.owed) continue;
    b += e.paidBy === me ? e.owed : -e.owed;
  }
  return b;
}

/** Súčty míňania (bez vyrovnaní) podľa mesiaca a kategórie: { '2026-12': { total, cats: { jedlo: 1200 } } } */
export function monthlyTotals(expenses) {
  const out = {};
  for (const e of expenses) {
    if (e.kind === 'settle' || !e.date) continue;
    const m = e.date.slice(0, 7);
    out[m] ??= { total: 0, cats: {} };
    out[m].total += e.amount;
    out[m].cats[e.category || 'ine'] = (out[m].cats[e.category || 'ine'] || 0) + e.amount;
  }
  return out;
}

// ---------- Výlety ----------

/** Stav výletu: 'upcoming' (pred), 'now' (práve prebieha), 'past' (po). */
export function tripState(trip, today = new Date()) {
  const t = iso(midnight(today));
  if (trip.from && t < trip.from) return 'upcoming';
  if (trip.to ? t <= trip.to : t === trip.from) return 'now';
  return trip.from ? 'past' : 'upcoming';
}

/** Text odpočtu: „ešte 12 dní“, „zajtra“, „práve prebieha“… */
export function countdown(trip, today = new Date()) {
  const state = tripState(trip, today);
  if (state === 'now') return 'práve prebieha';
  if (state === 'past') return 'bolo';
  if (!trip.from) return 'bez dátumu';
  const n = daysBetween(iso(midnight(today)), trip.from);
  if (n === 1) return 'zajtra!';
  if (n >= 2 && n <= 4) return `ešte ${n} dni`;
  return `ešte ${n} dní`;
}

/** Najbližší výlet, ktorý ešte len bude (alebo práve prebieha). */
export function nextTrip(trips, today = new Date()) {
  return trips.filter((t) => t.from && tripState(t, today) !== 'past')
    .sort((a, b) => a.from.localeCompare(b.from))[0] || null;
}

// ---------- Spomienky ----------

/** Spomienky z rovnakého dňa v minulých rokoch. */
export function onThisDay(memories, today = new Date()) {
  const md = iso(today).slice(5);
  const y = today.getFullYear();
  return memories.filter((m) => m.date && m.date.slice(5) === md && Number(m.date.slice(0, 4)) < y)
    .sort((a, b) => b.date.localeCompare(a.date));
}

/** „pred rokom“, „pred 2 rokmi“… */
export function yearsAgo(date, today = new Date()) {
  const n = today.getFullYear() - Number(date.slice(0, 4));
  return n === 1 ? 'Pred rokom' : `Pred ${n} rokmi`;
}

/** Nová veľkosť obrázka tak, aby dlhšia strana mala najviac max px. */
export function fitSize(w, h, max) {
  const s = Math.min(1, max / Math.max(w, h));
  return [Math.round(w * s), Math.round(h * s)];
}

// ---------- Easter egg: ako dlho sme spolu ----------

const daysInMonth = (y, m) => new Date(y, m + 1, 0).getDate();

/**
 * Koľko sme spolu: roky, mesiace, dni a dni celkom.
 * since = 'YYYY-MM-DD'. Vráti null, ak dátum chýba alebo je v budúcnosti.
 */
export function together(since, today = new Date()) {
  if (!since) return null;
  const t = midnight(today);
  const s = parse(since);
  if (s > t) return null;
  // pripočítaj k začiatku celé mesiace (31. → posledný deň kratšieho mesiaca)
  const plus = (n) => {
    const y = s.getFullYear() + Math.floor((s.getMonth() + n) / 12);
    const m = (s.getMonth() + n) % 12;
    return new Date(y, m, Math.min(s.getDate(), daysInMonth(y, m)));
  };
  let n = (t.getFullYear() - s.getFullYear()) * 12 + t.getMonth() - s.getMonth();
  if (plus(n) > t) n -= 1;
  const years = Math.floor(n / 12);
  const months = n % 12;
  const days = daysBetween(iso(plus(n)), iso(t));
  return { years, months, days, total: daysBetween(since, iso(t)) };
}

/** Najbližší míľnik: každých 100 dní alebo výročie. Vráti { in: dní do neho, label }. */
export function nextMilestone(since, today = new Date()) {
  const tg = together(since, today);
  if (!tg) return null;
  const hundred = (Math.floor(tg.total / 100) + 1) * 100;
  const s = parse(since);
  const y = tg.years + 1;
  const anniv = iso(new Date(s.getFullYear() + y, s.getMonth(), Math.min(s.getDate(), daysInMonth(s.getFullYear() + y, s.getMonth()))));
  const toAnniv = daysBetween(iso(midnight(today)), anniv);
  const toHundred = hundred - tg.total;
  if (toAnniv <= toHundred) return { in: toAnniv, label: y === 1 ? 'prvé výročie' : `${y}. výročie` };
  return { in: toHundred, label: `${hundred} dní` };
}

/** Slovenské tvary: plural(2, ['rok', 'roky', 'rokov']) → 'roky'. */
export function plural(n, [one, few, many]) {
  if (n === 1) return one;
  if (n >= 2 && n <= 4) return few;
  return many;
}

// ---------- Priečinky v To-do ----------

/**
 * Do ktorého priečinka patrí úloha: 't:<id výletu>', 'f:<názov>' alebo null (bez priečinka).
 * Výlet má prednosť; úloha zmazaného alebo neviditeľného výletu je bez priečinka.
 */
export function todoFolder(todo, trips) {
  if (todo.tripId && trips.some((t) => t.id === todo.tripId)) return 't:' + todo.tripId;
  if (todo.folder) return 'f:' + todo.folder;
  return null;
}

/**
 * Priečinky na prepínanie v To-do: vlastné (podľa abecedy) + výlety, ktoré ešte len budú
 * alebo práve prebiehajú (najbližší prvý). Výlet, ktorý už bol, priečinok nemá.
 * Vráti [[kľúč, názov], …].
 */
export function folderChips(folders, trips, today = new Date()) {
  const own = [...new Set(folders)].sort((a, b) => a.localeCompare(b, 'sk')).map((f) => ['f:' + f, f]);
  const tr = trips.filter((t) => tripState(t, today) !== 'past')
    .sort((a, b) => (a.from || '9').localeCompare(b.from || '9'))
    .map((t) => ['t:' + t.id, t.title]);
  return [...own, ...tr];
}

// ---------- Filmy: vlastné poradie ----------

/**
 * Miesto filmu v zozname „Chceme“ (menšie číslo = vyššie).
 * Kým filmom nikto nehýbal, platí čas pridania: najnovší je hore.
 */
export const movieOrder = (m) => m.order ?? -((m.createdAt?.seconds || 0) + (m.createdAt?.nanoseconds || 0) / 1e9);

export const sortMovies = (movies) => [...movies].sort((a, b) => movieOrder(a) - movieOrder(b) || (a.id < b.id ? -1 : 1));

/**
 * Presunie film v zoradenom zozname z miesta `from` na miesto `to`.
 * Vráti [[id, order], …], ktoré treba uložiť: zvyčajne iba presunutý film (dostane číslo medzi susedmi).
 * Keď sa medzi susedov už žiadne číslo nezmestí, prečísluje celý zoznam.
 */
export function moveMovie(sorted, from, to) {
  const list = [...sorted];
  const [m] = list.splice(from, 1);
  list.splice(to, 0, m);
  const before = list[to - 1] && movieOrder(list[to - 1]);
  const after = list[to + 1] && movieOrder(list[to + 1]);
  if (before == null && after == null) return [];
  const order = before == null ? after - 1 : after == null ? before + 1 : (before + after) / 2;
  if ((before == null || order > before) && (after == null || order < after)) return [[m.id, order]];
  const first = Math.min(...list.map(movieOrder));
  return list.map((x, i) => [x.id, first + i]);
}

/**
 * Spoločná dĺžka filmov. Seriály sa nerátajú: poznáme len dĺžku jedného dielu, nie počet dielov.
 * unknown = filmy, pri ktorých dĺžka chýba.
 */
export function totalRuntime(movies) {
  const isSeries = (m) => m.type === 'serial' || m.media === 'tv';
  const films = movies.filter((m) => !isSeries(m));
  return {
    minutes: films.reduce((sum, m) => sum + (m.runtime || 0), 0),
    unknown: films.filter((m) => !m.runtime).length,
    series: movies.length - films.length,
  };
}

/** Pozreté filmy, ktoré daný človek ešte neohodnotil, naposledy pozreté prvé. */
export const unrated = (movies, uid) => movies.filter((m) => m.status === 'watched' && !m.ratings?.[uid])
  .sort((a, b) => (b.watchedAt || '').localeCompare(a.watchedAt || ''));

/** 3905 → „3 905 min (65 h 5 min)“ */
export function minutesText(n) {
  const min = `${n.toLocaleString('sk-SK')} min`;
  const rest = n % 60;
  return n < 60 ? min : `${min} (${Math.floor(n / 60)} h${rest ? ` ${rest} min` : ''})`;
}

/**
 * Zoradí filmy podľa vydania, najstarší prvý. dates = { id: 'YYYY-MM-DD' } pre filmy, ktoré dátum ešte nemajú uložený.
 * Bez dátumu platí rok, filmy bez roku idú na koniec. Vráti [[id, order], …] pre celý zoznam.
 */
export function releaseOrder(sorted, dates = {}) {
  const when = (m) => m.released || dates[m.id] || (m.year ? String(m.year) : '9999');
  const first = Math.min(...sorted.map(movieOrder));
  return [...sorted].sort((a, b) => when(a).localeCompare(when(b))).map((m, i) => [m.id, first + i]);
}
