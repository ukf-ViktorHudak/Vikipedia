// Filmy – čo chceme vidieť, čo sme videli, kto je na rade a randomizer.
import { h, header, sheet, segmented, confirmButton, privateToggle, empty, toast, isoDate, stars } from '../ui.js';
import { watch, add, update, remove } from '../data.js';
import { search, details, poster, discover } from '../tmdb.js';
import { GENRES, RATINGS, YEARS, keyOf } from '../discover.js';

export const TYPES = [['film', 'Film'], ['serial', 'Seriál'], ['dokument', 'Dokument']];
export const MOODS = ['😌 Na oddych', '😂 Na smiech', '😱 Napínavé', '💕 Romantické', '🤔 Na premýšľanie', '👻 Strašidelné'];
export const LENGTHS = [['any', 'Hocijako dlhé'], ['short', 'Do 90 min'], ['mid', '90–120 min'], ['long', 'Nad 2 h']];
const typeLabel = (t) => TYPES.find(([v]) => v === t)?.[1] || t;

/**
 * Kto je na rade: z posledných 10 pozretých vyberá ten, kto vyberal menej.
 * Pri rovnosti ten, kto nevyberal naposledy.
 */
export function whoseTurn(movies, people) {
  const ids = people.map((p) => p.id);
  if (ids.length < 2) return null;
  const recent = movies.filter((m) => m.status === 'watched' && ids.includes(m.pickedBy))
    .sort((a, b) => (b.watchedAt || '').localeCompare(a.watchedAt || '')).slice(0, 10);
  if (!recent.length) return null;
  const count = (id) => recent.filter((m) => m.pickedBy === id).length;
  const [a, b] = ids;
  if (count(a) !== count(b)) return count(a) < count(b) ? a : b;
  return recent[0].pickedBy === a ? b : a;
}

export function streak(movies) {
  const w = movies.filter((m) => m.status === 'watched' && m.pickedBy)
    .sort((a, b) => (b.watchedAt || '').localeCompare(a.watchedAt || ''));
  let n = 0;
  while (n < w.length && w[n].pickedBy === w[0].pickedBy) n++;
  return { by: w[0]?.pickedBy, n };
}

export function matchLength(runtime, len) {
  if (len === 'any') return true;
  if (!runtime) return false;
  if (len === 'short') return runtime <= 90;
  if (len === 'mid') return runtime > 90 && runtime <= 120;
  return runtime > 120;
}

export function render(el, ctx) {
  let movies = [];
  let tab = 'want';
  const turnBox = h('div');
  const body = h('div', { class: 'stack' });
  el.append(
    header('filmy', 'Filmy', h('button', { class: 'btn primary', onclick: () => addSheet(ctx) }, '+ Pridať')),
    turnBox,
    segmented('tab', [['want', 'Chceme vidieť'], ['watched', 'Pozreté'], ['random', '🎲 Vyber']], tab, (v) => { tab = v; draw(); }),
    body,
    h('p', { class: 'muted small center tmdb-note' }, 'Údaje a plagáty: TMDB'));

  const filters = { type: 'any', genre: 'any', len: 'any', mood: 'any', turnOnly: false, mode: 'ours' };
  const disc = { type: 'film', genre: 'any', rating: '7', len: 'any', year: 'any', netflix: false, last: null, shown: new Set() };

  const draw = () => {
    const turn = whoseTurn(movies, [ctx.me, ctx.partner].filter(Boolean));
    const s = streak(movies);
    turnBox.replaceChildren(h('div', { class: 'turn card' },
      h('span', { class: 'turn-ico' }, '👉'),
      h('div', {},
        h('strong', {}, turn ? `Vyberá ${ctx.name(turn)}` : 'Vyberá ktokoľvek'),
        s.n >= 2 && h('div', { class: 'small muted' }, `${ctx.name(s.by)} vyberal(a) ${s.n}× po sebe`))));

    if (tab === 'want') {
      const want = movies.filter((m) => m.status !== 'watched').sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
      body.replaceChildren(...(want.length ? want.map((m) => card(ctx, m, movies)) : [empty('🍿', 'Zoznam je prázdny. Pridaj, čo chcete vidieť.')]));
    } else if (tab === 'watched') {
      const w = movies.filter((m) => m.status === 'watched').sort((a, b) => (b.watchedAt || '').localeCompare(a.watchedAt || ''));
      body.replaceChildren(...(w.length ? w.map((m) => card(ctx, m, movies)) : [empty('📼', 'Zatiaľ ste nič nepozreli.')]));
    } else {
      body.replaceChildren(
        segmented('rmode', [['ours', 'Z nášho zoznamu'], ['new', '✨ Objav nový']], filters.mode, (v) => { filters.mode = v; draw(); }),
        filters.mode === 'new' ? discoverer(ctx, movies, disc) : randomizer(ctx, movies, filters, turn));
    }
  };

  const unsub = watch('movies', (v) => { movies = v; draw(); });
  return unsub;
}

function card(ctx, m, all) {
  const ratings = Object.values(m.ratings || {}).filter(Boolean);
  const avg = ratings.length ? (ratings.reduce((a, b) => a + b, 0) / ratings.length).toFixed(1) : null;
  return h('article', { class: 'movie card', onclick: () => detailSheet(ctx, m, all) },
    m.poster ? h('img', { class: 'poster', src: poster(m.poster), alt: '', loading: 'lazy' }) : h('div', { class: 'poster ph' }, '🎬'),
    h('div', { class: 'movie-info' },
      h('strong', {}, m.title, m.private ? ' 🔒' : ''),
      h('div', { class: 'small muted' }, [typeLabel(m.type), m.year, m.runtime && `${m.runtime} min${m.type === 'serial' ? '/diel' : ''}`].filter(Boolean).join(' · ')),
      m.genres?.length ? h('div', { class: 'small muted' }, m.genres.slice(0, 3).join(', ')) : null,
      h('div', { class: 'pills' },
        m.status === 'watched'
          ? [h('span', { class: 'pill' }, '🎯 vybral(a) ', ctx.name(m.pickedBy)), avg && h('span', { class: 'pill' }, '⭐ ', avg)]
          : [h('span', { class: 'pill' }, '👀 ', ctx.name(m.wants || 'both')), ...(m.moods || []).map((x) => h('span', { class: 'pill' }, x))])));
}

function moodPicker(selected) {
  const box = h('div', { class: 'chips' });
  const draw = () => box.replaceChildren(...MOODS.map((x) => h('button', {
    type: 'button', class: 'chip' + (selected.has(x) ? ' on' : ''),
    onclick: () => { selected.has(x) ? selected.delete(x) : selected.add(x); draw(); },
  }, x)));
  draw();
  return box;
}

function addSheet(ctx) {
  const q = h('input', { class: 'input', type: 'search', placeholder: 'Hľadaj film alebo seriál…', autocomplete: 'off' });
  const results = h('div', { class: 'results' });
  let timer;
  q.addEventListener('input', () => {
    clearTimeout(timer);
    const v = q.value.trim();
    if (v.length < 2) return results.replaceChildren();
    timer = setTimeout(async () => {
      results.replaceChildren(h('p', { class: 'muted small' }, 'Hľadám…'));
      try {
        const r = await search(v);
        if (q.value.trim() !== v) return;
        results.replaceChildren(...(r.length ? r.map((x) => h('button', { type: 'button', class: 'result', onclick: () => { close(); formSheet(ctx, x); } },
          x.poster ? h('img', { src: poster(x.poster, 'w92'), alt: '' }) : h('div', { class: 'ph' }, '🎬'),
          h('span', {}, h('strong', {}, x.title), h('br'), h('span', { class: 'small muted' }, [typeLabel(x.type), x.year].filter(Boolean).join(' · '))))) : [h('p', { class: 'muted small' }, 'Nič som nenašiel.')]));
      } catch (e) {
        results.replaceChildren(h('p', { class: 'error small' }, 'Vyhľadávanie nefunguje (si offline?). Môžeš pridať ručne.'));
      }
    }, 400);
  });
  const close = sheet('Pridať film', h('div', { class: 'stack' }, q, results,
    h('button', { type: 'button', class: 'link-btn', onclick: () => { close(); formSheet(ctx, { title: q.value.trim(), type: 'film' }, true); } }, '✍️ Pridať ručne')));
  setTimeout(() => q.focus(), 300);
}

async function formSheet(ctx, base, manual = false) {
  let info = { type: base.type };
  let type = base.type;
  let wants = 'both';
  let priv = false;
  const moods = new Set();
  const title = h('input', { class: 'input', value: base.title || '', placeholder: 'Názov', required: true, maxlength: 120 });
  const runtime = h('input', { class: 'input', type: 'number', min: 1, max: 600, placeholder: 'Dĺžka (min)' });
  const genres = h('input', { class: 'input', placeholder: 'Žánre (oddeľ čiarkou)' });
  const typeSeg = h('div');
  const drawType = () => typeSeg.replaceChildren(segmented('type', TYPES, type, (v) => { type = v; }));
  drawType();
  const status = h('p', { class: 'small muted' }, manual ? '' : 'Načítavam podrobnosti…');

  const close = sheet(manual ? 'Pridať ručne' : base.title, h('form', {
    class: 'stack',
    onsubmit: async (e) => {
      e.preventDefault();
      const data = {
        title: title.value.trim(),
        type,
        year: base.year || null,
        poster: base.poster || null,
        tmdbId: base.tmdbId || null,
        media: base.media || null,
        runtime: Number(runtime.value) || info.runtime || null,
        genres: genres.value ? genres.value.split(',').map((g) => g.trim()).filter(Boolean) : info.genres || [],
        wants,
        moods: [...moods],
        status: 'want',
        ratings: {},
        private: priv,
      };
      if (!data.title) return;
      close();
      await add('movies', data);
    },
  },
  manual ? title : null,
  !manual && status,
  h('div', { class: 'field' }, h('span', { class: 'small muted' }, 'Typ'), typeSeg),
  h('div', { class: 'field' }, h('span', { class: 'small muted' }, 'Kto to chce vidieť'), segmented('w', ctx.whoOptions(), wants, (v) => { wants = v; })),
  h('div', { class: 'field' }, h('span', { class: 'small muted' }, 'Nálada'), moodPicker(moods)),
  manual ? h('div', { class: 'row' }, runtime, genres) : null,
  privateToggle(priv, (v) => { priv = v; }),
  h('button', { class: 'btn primary big' }, 'Pridať do zoznamu')));

  if (!manual && base.tmdbId) {
    try {
      info = await details(base.media, base.tmdbId);
      type = info.type; drawType();
      status.textContent = [info.runtime && `${info.runtime} min`, info.genres.join(', ')].filter(Boolean).join(' · ');
    } catch {
      status.textContent = 'Podrobnosti sa nepodarilo načítať.';
    }
  }
}

function detailSheet(ctx, m, all) {
  const watched = m.status === 'watched';
  let wants = m.wants || 'both';
  const moods = new Set(m.moods || []);
  let priv = !!m.private;
  const canPrivate = m.owner === ctx.user.uid;
  const close = sheet(m.title, h('div', { class: 'stack' },
    h('p', { class: 'small muted' }, [typeLabel(m.type), m.year, m.runtime && `${m.runtime} min`, ...(m.genres || [])].filter(Boolean).join(' · ')),
    watched ? h('div', { class: 'stack' },
      h('p', {}, `🎯 Vybral(a): ${ctx.name(m.pickedBy)}${m.watchedAt ? ` · ${m.watchedAt.split('-').reverse().join('. ')}` : ''}`),
      ...[ctx.me, ctx.partner].filter(Boolean).map((p) => h('div', { class: 'field' }, h('span', { class: 'small muted' }, `Hodnotenie: ${p.name}`),
        stars(m.ratings?.[p.id] || 0, (n) => update('movies', m.id, { [`ratings.${p.id}`]: n })))),
      h('button', { class: 'btn', onclick: () => { close(); update('movies', m.id, { status: 'want', pickedBy: null, watchedAt: null }); } }, '↩️ Vrátiť do „Chceme vidieť“'))
      : h('form', {
        class: 'stack',
        onsubmit: async (e) => { e.preventDefault(); close(); await update('movies', m.id, { wants, moods: [...moods], ...(canPrivate ? { private: priv } : {}) }); toast('Uložené'); },
      },
      h('div', { class: 'field' }, h('span', { class: 'small muted' }, 'Kto to chce vidieť'), segmented('w', ctx.whoOptions(), wants, (v) => { wants = v; })),
      h('div', { class: 'field' }, h('span', { class: 'small muted' }, 'Nálada'), moodPicker(moods)),
      canPrivate && privateToggle(priv, (v) => { priv = v; }),
      h('button', { class: 'btn' }, 'Uložiť zmeny'),
      h('button', { type: 'button', class: 'btn primary big', onclick: () => { close(); watchedSheet(ctx, m, all); } }, '✓ Pozreli sme')),
    confirmButton('Zmazať zo zoznamu', () => { close(); remove('movies', m.id); }, 'btn danger')));
}

function watchedSheet(ctx, m, all) {
  const people = [ctx.me, ctx.partner].filter(Boolean);
  let pickedBy = whoseTurn(all, people) || ctx.user.uid;
  const ratings = {};
  const today = isoDate();
  const close = sheet('Pozreli sme', h('form', {
    class: 'stack',
    onsubmit: async (e) => {
      e.preventDefault();
      close();
      await update('movies', m.id, { status: 'watched', pickedBy, watchedAt: today, ratings: { ...(m.ratings || {}), ...ratings } });
      toast('Uložené do „Pozreté“');
    },
  },
  h('strong', {}, m.title),
  h('div', { class: 'field' }, h('span', { class: 'small muted' }, 'Kto vyberal'), segmented('p', people.map((p) => [p.id, p.name]), pickedBy, (v) => { pickedBy = v; })),
  ...people.map((p) => h('div', { class: 'field' }, h('span', { class: 'small muted' }, `Hodnotenie: ${p.name}`), stars(0, (n) => { ratings[p.id] = n; }))),
  h('button', { class: 'btn primary big' }, 'Uložiť')));
}

function randomizer(ctx, movies, f, turn) {
  const want = movies.filter((m) => m.status !== 'watched');
  const genres = [...new Set(want.flatMap((m) => m.genres || []))].sort((a, b) => a.localeCompare(b, 'sk'));
  const result = h('div');
  const sel = (key, opts) => h('select', { class: 'input select', onchange: (e) => { f[key] = e.target.value; } },
    ...opts.map(([v, l]) => h('option', { value: v, selected: f[key] === v }, l)));

  const pick = () => {
    const pool = want.filter((m) =>
      (f.type === 'any' || m.type === f.type)
      && (f.genre === 'any' || (m.genres || []).includes(f.genre))
      && matchLength(m.runtime, f.len)
      && (f.mood === 'any' || (m.moods || []).includes(f.mood))
      && (!f.turnOnly || !turn || m.wants === turn || m.wants === 'both' || !m.wants));
    if (!pool.length) return result.replaceChildren(empty('🤷', 'Nič nespĺňa tieto filtre.'));
    const m = pool[Math.floor(Math.random() * pool.length)];
    result.replaceChildren(h('div', { class: 'stack pop' },
      h('p', { class: 'small muted center' }, `Vybrané z ${pool.length}`),
      card(ctx, m, movies),
      h('div', { class: 'row' },
        h('button', { class: 'btn grow', onclick: pick }, '🎲 Iný'),
        h('button', { class: 'btn primary grow', onclick: () => watchedSheet(ctx, m, movies) }, '✓ Pozreli sme'))));
  };

  return h('div', { class: 'stack' },
    h('section', { class: 'card stack' },
      h('div', { class: 'grid2' },
        sel('type', [['any', 'Akýkoľvek typ'], ...TYPES]),
        sel('genre', [['any', 'Akýkoľvek žáner'], ...genres.map((g) => [g, g])]),
        sel('len', LENGTHS),
        sel('mood', [['any', 'Akákoľvek nálada'], ...MOODS.map((x) => [x, x])])),
      turn && h('label', { class: 'switch-row' },
        h('input', { type: 'checkbox', checked: f.turnOnly, onchange: (e) => { f.turnOnly = e.target.checked; } }),
        h('span', { class: 'switch' }),
        h('span', {}, `Len to, čo chce ${ctx.name(turn)} (je na rade)`)),
      h('button', { class: 'btn primary big', onclick: pick }, '🎲 Vyber nám niečo!')),
    result);
}

// Režim „Objav nový“: náhodný tip z celej TMDB, ktorý ešte nemáte v zozname.
function discoverer(ctx, movies, d) {
  const result = h('div');
  const sel = (key, opts) => h('select', { class: 'input select', onchange: (e) => { d[key] = e.target.value; } },
    ...opts.map(([v, l]) => h('option', { value: v, selected: d[key] === v }, l)));
  const mine = new Set(movies.filter((m) => m.tmdbId && m.media).map((m) => keyOf(m.media, m.tmdbId)));

  const show = () => {
    const x = d.last;
    if (!x) return;
    const inList = mine.has(keyOf(x.media, x.tmdbId));
    result.replaceChildren(h('div', { class: 'stack pop' },
      h('p', { class: 'small muted center' }, `Vybrané z ${x.total.toLocaleString('sk-SK')} titulov`),
      h('article', { class: 'movie card discover-card' },
        x.poster ? h('img', { class: 'poster', src: poster(x.poster, 'w342'), alt: '' }) : h('div', { class: 'poster ph' }, '🎬'),
        h('div', { class: 'movie-info' },
          h('strong', {}, x.title),
          x.originalTitle && x.originalTitle !== x.title && h('div', { class: 'small muted' }, x.originalTitle),
          h('div', { class: 'small muted' }, [typeLabel(x.type), x.year, x.runtime && `${x.runtime} min${x.type === 'serial' ? '/diel' : ''}`].filter(Boolean).join(' · ')),
          x.genres?.length ? h('div', { class: 'small muted' }, x.genres.slice(0, 3).join(', ')) : null,
          h('div', { class: 'pills' }, x.vote && h('span', { class: 'pill' }, `⭐ ${String(x.vote).replace('.', ',')} / 10`), h('span', { class: 'pill' }, `${x.votes.toLocaleString('sk-SK')} hlasov`)))),
      x.overview && h('p', { class: 'small overview' }, x.overview),
      h('div', { class: 'row' },
        h('button', { class: 'btn grow', onclick: pick }, '🎲 Iný'),
        inList
          ? h('button', { class: 'btn primary grow', disabled: true }, '✓ Je v zozname')
          : h('button', { class: 'btn primary grow', onclick: () => formSheet(ctx, x) }, '+ Do zoznamu'))));
  };

  const pick = async () => {
    result.replaceChildren(h('p', { class: 'muted small center' }, '🎲 Hľadám…'));
    const exclude = new Set([...mine, ...d.shown]);
    try {
      const { item, total } = await discover(d, exclude);
      if (!item) {
        d.last = null;
        return result.replaceChildren(empty('🤷', total ? 'Všetky nájdené tituly už poznáte. Skús iné filtre.' : 'Nič sa nenašlo. Skús znížiť hodnotenie alebo zmeniť filtre.'));
      }
      d.shown.add(keyOf(item.media, item.tmdbId));
      d.last = { ...item, total };
      show();
      try {
        const info = await details(item.media, item.tmdbId);
        if (d.last?.tmdbId !== item.tmdbId) return;
        Object.assign(d.last, { runtime: info.runtime, genres: info.genres, overview: info.overview || item.overview });
        show();
      } catch { /* podrobnosti nie sú nutné */ }
    } catch {
      result.replaceChildren(h('p', { class: 'error small center' }, 'TMDB teraz neodpovedá (si offline?). Skús to o chvíľu.'));
    }
  };

  show();
  return h('div', { class: 'stack' },
    h('section', { class: 'card stack' },
      h('div', { class: 'grid2' },
        sel('type', [['any', 'Film aj seriál'], ...TYPES]),
        sel('genre', [['any', 'Akýkoľvek žáner'], ...GENRES.map(([n]) => [n, n])]),
        sel('rating', RATINGS.map((r) => [r, r === 'any' ? 'Akékoľvek hodnotenie' : `⭐ aspoň ${r.replace('.', ',')}`])),
        sel('len', LENGTHS),
        sel('year', YEARS)),
      h('label', { class: 'switch-row' },
        h('input', { type: 'checkbox', checked: d.netflix, onchange: (e) => { d.netflix = e.target.checked; } }),
        h('span', { class: 'switch' }),
        h('span', {}, 'Len to, čo je na Netflixe (SK)')),
      h('button', { class: 'btn primary big', onclick: pick }, '✨ Nájdi nám niečo nové!'),
      h('p', { class: 'small muted' }, 'Hodnotenie je priemer hlasov používateľov TMDB (nie IMDb ani ČSFD). Neznáme tituly s malým počtom hlasov sa neponúkajú. Čo už máte v zozname alebo ste videli, sa neponúkne.')),
    result);
}
