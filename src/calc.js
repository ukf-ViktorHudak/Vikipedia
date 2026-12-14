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
  if (state === 'now') return 'práve prebieha 🎉';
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
