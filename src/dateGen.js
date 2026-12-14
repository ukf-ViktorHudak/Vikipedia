// Generátor nápadov na rande – obyčajný kód (bez AI) nad zabudovanou bankou nápadov.
import doma from './dateBank/doma.js';
import vonku from './dateBank/vonku.js';
import bonusy from './dateBank/bonusy.js';

export const MOODS = [['romanticke', '💕 Romantické'], ['akcne', '⚡ Akčné'], ['pokojne', '🌿 Pokojné'], ['kreativne', '🎨 Kreatívne']];

const PLACE = { d: 'doma', v: 'vonku' };
const LENGTH = { k: 'kratke', p: 'pol', c: 'den' };
const MOOD = { r: 'romanticke', a: 'akcne', p: 'pokojne', k: 'kreativne' };
const SEASON = { j: 'jar', l: 'leto', e: 'jesen', z: 'zima' };

const lines = (text) => text.split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('//'));

/** Rozbalí riadok „kód|Názov|Poznámka|obdobia“ na objekt. */
export function parseIdea(line) {
  const [code, title, note = '', seasons = ''] = line.split('|');
  const m = /^([dv])([0-3])([kpc])([rapk])$/.exec(code);
  if (!m || !title) throw new Error(`Zlý riadok v banke nápadov: ${line}`);
  return {
    id: `${code}:${title}`,
    title: title.trim(),
    note: note.trim(),
    place: PLACE[m[1]],
    cost: Number(m[2]),
    length: LENGTH[m[3]],
    mood: MOOD[m[4]],
    seasons: [...seasons.trim()].map((s) => SEASON[s]).filter(Boolean),
  };
}

export const IDEAS = [...lines(doma), ...lines(vonku)].map(parseIdea);
export const BONUSES = lines(bonusy).map((l) => {
  const [where, text] = l.split('|');
  return { place: where === 'd' ? 'doma' : where === 'v' ? 'vonku' : 'any', text: text.trim() };
});

/** Ročné obdobie podľa mesiaca (0 = január). */
export function seasonOf(date = new Date()) {
  const m = date.getMonth();
  return m <= 1 || m === 11 ? 'zima' : m <= 4 ? 'jar' : m <= 7 ? 'leto' : 'jesen';
}

const norm = (s) => s.toLocaleLowerCase('sk').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();

/**
 * Nápady z banky, ktoré vyhovujú filtrom a ročnému obdobiu
 * a ešte nie sú v zásobníku (podľa názvu).
 */
export function appMatching(f, { season = seasonOf(), ownTitles = [] } = {}) {
  const own = new Set(ownTitles.map(norm));
  return IDEAS.filter((i) => (f.place === 'any' || i.place === f.place)
    && (f.cost === 'any' || i.cost <= f.cost)
    && (f.length === 'any' || i.length === f.length)
    && (!f.mood || f.mood === 'any' || i.mood === f.mood)
    && (!i.seasons.length || i.seasons.includes(season))
    && !own.has(norm(i.title)));
}

/**
 * Vylosuje nápad, ktorý nebol medzi nedávno ukázanými (seen = zoznam id).
 * Keď sa minú všetky, začne odznova, ale nezopakuje hneď posledný.
 */
export function pickFresh(pool, seen, rnd = Math.random) {
  if (!pool.length) return null;
  const seenSet = new Set(seen);
  let fresh = pool.filter((i) => !seenSet.has(i.id));
  if (!fresh.length) fresh = pool.length > 1 ? pool.filter((i) => i.id !== seen[seen.length - 1]) : pool;
  return fresh[Math.floor(rnd() * fresh.length)];
}

/** Bonus k nápadu – asi v 2 z 3 prípadov, inak null. */
export function pickBonus(place, rnd = Math.random) {
  if (rnd() >= 0.67) return null;
  const pool = BONUSES.filter((b) => b.place === 'any' || b.place === place);
  return pool[Math.floor(rnd() * pool.length)].text;
}

/** Dáta na uloženie vygenerovaného nápadu do zásobníka. */
export function toStoredIdea(idea, bonus) {
  const note = [idea.note, bonus && `Bonus: ${bonus}`].filter(Boolean).join(' ');
  return { title: idea.title, note: note.slice(0, 300), place: idea.place, cost: idea.cost, length: idea.length, private: false, source: 'appka' };
}
