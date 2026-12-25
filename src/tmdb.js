// Vyhľadávanie filmov a seriálov cez TMDB (po slovensky).
import { TMDB_API_KEY } from './config.js';
import { pickMedia, discoverParams, randomPick } from './discover.js';

const BASE = 'https://api.themoviedb.org/3';
export const poster = (path, size = 'w185') => (path ? `https://image.tmdb.org/t/p/${size}${path}` : null);
const DOCUMENTARY = 99;

async function get(path, params = {}) {
  const q = new URLSearchParams({ api_key: TMDB_API_KEY, language: 'sk-SK', ...params });
  const r = await fetch(`${BASE}${path}?${q}`);
  if (!r.ok) throw new Error(`TMDB ${r.status}`);
  return r.json();
}

export async function search(query) {
  const d = await get('/search/multi', { query, include_adult: 'false' });
  return d.results
    .filter((r) => r.media_type === 'movie' || r.media_type === 'tv')
    .slice(0, 12)
    .map((r) => ({
      tmdbId: r.id,
      media: r.media_type,
      title: r.title || r.name,
      originalTitle: r.original_title || r.original_name,
      year: (r.release_date || r.first_air_date || '').slice(0, 4),
      released: r.release_date || r.first_air_date || null,
      poster: r.poster_path || null,
      type: r.genre_ids?.includes(DOCUMENTARY) ? 'dokument' : r.media_type === 'tv' ? 'serial' : 'film',
    }));
}

export async function details(media, id) {
  const d = await get(`/${media}/${id}`);
  const genres = (d.genres || []).map((g) => g.name);
  const runtime = media === 'movie' ? d.runtime || null : d.episode_run_time?.[0] || d.last_episode_to_air?.runtime || null;
  return {
    genres,
    runtime,
    seasons: d.number_of_seasons || null,
    overview: d.overview || '',
    type: d.genres?.some((g) => g.id === DOCUMENTARY) ? 'dokument' : media === 'tv' ? 'serial' : 'film',
  };
}

/** Presný dátum vydania 'YYYY-MM-DD' (pri seriáli prvý diel), alebo null. */
export async function releaseDate(media, id) {
  const d = await get(`/${media}/${id}`);
  return d.release_date || d.first_air_date || null;
}

/** Náhodný tip z celej TMDB podľa filtrov (režim „Objav nový“). */
export async function discover(f, exclude) {
  const media = pickMedia(f);
  const params = discoverParams(f, media);
  const fetchPage = async (page) => {
    const d = await get(`/discover/${media}`, { ...params, page: String(page) });
    return { ...d, results: (d.results || []).map((r) => ({ ...r, media })) };
  };
  const { item: r, total } = await randomPick(fetchPage, exclude);
  if (!r) return { item: null, total };
  return {
    total,
    item: {
      tmdbId: r.id,
      media,
      title: r.title || r.name,
      originalTitle: r.original_title || r.original_name,
      year: (r.release_date || r.first_air_date || '').slice(0, 4),
      released: r.release_date || r.first_air_date || null,
      poster: r.poster_path || null,
      vote: r.vote_average ? Math.round(r.vote_average * 10) / 10 : null,
      votes: r.vote_count || 0,
      overview: r.overview || '',
      type: r.genre_ids?.includes(DOCUMENTARY) ? 'dokument' : media === 'tv' ? 'serial' : 'film',
    },
  };
}
