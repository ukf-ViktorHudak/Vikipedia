// „Objav nový“ – náhodný tip z celej databázy TMDB podľa filtrov.
// Čistá logika bez siete (sieť dodá volajúci), aby sa dala otestovať.

// Žánre: slovenský názov → ID žánru vo filmoch a v seriáloch (null = seriály ho nemajú).
export const GENRES = [
  ['Akčný', 28, 10759], ['Animovaný', 16, 16], ['Dobrodružný', 12, 10759], ['Dráma', 18, 18],
  ['Fantasy', 14, 10765], ['Historický', 36, null], ['Horor', 27, null], ['Hudobný', 10402, null],
  ['Komédia', 35, 35], ['Krimi', 80, 80], ['Mysteriózny', 9648, 9648], ['Rodinný', 10751, 10751],
  ['Romantický', 10749, null], ['Sci-fi', 878, 10765], ['Thriller', 53, null], ['Vojnový', 10752, 10768],
  ['Western', 37, 37],
];
export const RATINGS = ['any', '6', '6.5', '7', '7.5', '8', '8.5', '9'];
export const YEARS = [['any', 'Hocikedy'], ['2020', 'Od 2020'], ['2010', 'Od 2010'], ['2000', 'Od 2000'], ['old', 'Pred 2000']];
export const NETFLIX = 8; // ID Netflixu v TMDB
const DOCUMENTARY = 99;
const MAX_PAGE = 500; // TMDB nedovolí ísť ďalej

/** Film alebo seriál? Pri „akomkoľvek“ type sa hodí mincou (ak žáner v seriáloch neexistuje, film). */
export function pickMedia(f, rnd = Math.random) {
  if (f.type === 'film' || f.type === 'dokument') return 'movie';
  if (f.type === 'serial') return 'tv';
  const g = GENRES.find(([n]) => n === f.genre);
  if (g && !g[2]) return 'movie';
  return rnd() < 0.5 ? 'movie' : 'tv';
}

/** Parametre pre TMDB /discover/{media}. */
export function discoverParams(f, media) {
  const p = { include_adult: 'false', sort_by: 'popularity.desc' };
  const g = GENRES.find(([n]) => n === f.genre);
  const genres = [];
  if (f.type === 'dokument') genres.push(DOCUMENTARY);
  else p.without_genres = String(DOCUMENTARY);
  if (g) genres.push(media === 'tv' ? g[2] : g[1]);
  if (genres.length) p.with_genres = genres.join(',');

  // Minimálny počet hlasov, aby nevyskakovali neznáme tituly s pár hlasmi a vysokým priemerom.
  p['vote_count.gte'] = String(f.type === 'dokument' ? 100 : media === 'tv' ? 150 : 300);
  if (f.rating && f.rating !== 'any') p['vote_average.gte'] = f.rating;

  if (f.len === 'short') p['with_runtime.lte'] = '90';
  if (f.len === 'mid') { p['with_runtime.gte'] = '90'; p['with_runtime.lte'] = '120'; }
  if (f.len === 'long') p['with_runtime.gte'] = '121';

  const dateKey = media === 'tv' ? 'first_air_date' : 'primary_release_date';
  if (f.year === 'old') p[`${dateKey}.lte`] = '1999-12-31';
  else if (f.year && f.year !== 'any') p[`${dateKey}.gte`] = `${f.year}-01-01`;

  if (f.netflix) {
    p.with_watch_providers = String(NETFLIX);
    p.watch_region = 'SK';
    p.with_watch_monetization_types = 'flatrate';
  }
  return p;
}

export const keyOf = (media, id) => `${media}:${id}`;

/**
 * Vylosuje náhodný titul. fetchPage(page) vráti odpoveď TMDB { results, total_pages, total_results }.
 * exclude = Set kľúčov „movie:123“, ktoré nechceme (už v zozname, pozreté, už ukázané).
 * Vráti { item, total } alebo { item: null, total }.
 */
export async function randomPick(fetchPage, exclude, rnd = Math.random) {
  const first = await fetchPage(1);
  const pages = Math.min(first.total_pages || 0, MAX_PAGE);
  const total = first.total_results || 0;
  if (!pages) return { item: null, total: 0 };
  const tried = new Set();
  const tryPage = async (n) => {
    tried.add(n);
    const d = n === 1 ? first : await fetchPage(n);
    const ok = (d.results || []).filter((r) => !exclude.has(keyOf(r.media, r.id)));
    return ok.length ? ok[Math.floor(rnd() * ok.length)] : null;
  };
  // najprv niekoľko náhodných strán, potom postupne od začiatku
  for (let i = 0; i < 4; i++) {
    const n = 1 + Math.floor(rnd() * pages);
    if (tried.has(n)) continue;
    const r = await tryPage(n);
    if (r) return { item: r, total };
  }
  for (let n = 1; n <= Math.min(pages, 10); n++) {
    if (tried.has(n)) continue;
    const r = await tryPage(n);
    if (r) return { item: r, total };
  }
  return { item: null, total };
}
