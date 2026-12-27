// Filmy – čo chceme vidieť, čo sme videli, kto je na rade a randomizer.
import { h, fill, header, sheet, segmented, confirmButton, privateToggle, lockMark, empty, toast, isoDate, halfStars, starsView } from '../ui.js';
import { watch, watchSetting, add, update, updateMany, remove } from '../data.js';
import { sortMovies, moveMovie, totalRuntime, minutesText, movieOrder, releaseOrder, plural, unrated } from '../calc.js';
import { sortable } from '../drag.js';
import { search, details, poster, discover, releaseDate } from '../tmdb.js';
import { GENRES, RATINGS, YEARS, keyOf } from '../discover.js';
import { face, facePicker } from '../faces.js';
import { icon } from '../icons.js';
import { folderNames, byFolder, folderChipsRow, folderField, newFolder, editFolder, fillFolder } from '../priecinky.js';
import { hash } from './odkazy.js';

export const TYPES = [['film', 'Film'], ['serial', 'Seriál'], ['dokument', 'Dokument']];
export const MOODS = ['😌 Na oddych', '😂 Na smiech', '😱 Napínavé', '💕 Romantické', '🤔 Na premýšľanie', '👻 Strašidelné'];
/** Názov nálady bez emoji (emoji ostáva iba v uložených údajoch, aby staré filmy sedeli). */
const moodLabel = (m) => m.replace(/^[^\p{L}]+/u, '');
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
  let loaded = false;
  let tab = 'want';
  let saved = [];
  // Otvorený priečinok ('' = Všetko), pamätá si ho každé zariadenie samo.
  let folder = localStorage.getItem('movieFolder') || '';
  const names = () => folderNames(saved, movies);
  const folderOpts = () => ({ names: names(), preset: folder });
  const turnBox = h('div', { class: 'turn-box' });
  const chipsBox = h('div');
  const body = h('div', { class: 'stack' });
  // Zoradenie, celkový čas a úpravy priečinka sú v ponuke pod tromi bodkami.
  let info = {};
  const menuBtn = h('button', { type: 'button', class: 'film-menu', 'aria-label': 'Zoradenie a priečinok', onclick: () => menuSheet() }, icon('bodky', 24));
  const bar = h('div', { class: 'film-bar' }, chipsBox, menuBtn);
  const head = header('filmy', 'Filmy', h('button', { class: 'btn primary', onclick: () => addSheet(ctx, folderOpts()) }, '+ Pridať'),
      segmented('tab', [['want', 'Chceme'], ['watched', 'Videli sme'], ['random', 'Vylosovať']], tab, (v) => { tab = v; draw(); }), bar);
  head.classList.add('film-sticky');
  head.querySelector('.title-row').append(turnBox);
  // Pri posúvaní ostane hore len posledný riadok hlavičky (priečinky, pri losovaní prepínač).
  const pin = () => {
    const last = tab === 'random' ? head.querySelector('.seg') : bar;
    head.style.top = `calc(${8 - last.offsetTop}px + env(safe-area-inset-top))`;
  };
  const pinner = new ResizeObserver(pin);
  pinner.observe(head);
  el.append(
    h('div', { class: 'film-cap' }),
    head,
    body,
    h('p', { class: 'muted small center tmdb-note' }, 'Údaje a plagáty: TMDB'));

  const filters = { type: 'any', genre: 'any', len: 'any', mood: 'any', turnOnly: false, mode: 'ours' };
  const disc = { type: 'film', genre: 'any', rating: '7', len: 'any', year: 'any', netflix: false, last: null, shown: new Set() };

  // Každý priečinok má svoju mriežku. Mriežky aj dlaždice ostávajú tie isté, aby plagáty pri zmene neblikali.
  const grids = new Map();
  const tiles = new Map();
  let groups = [];
  let redraw = false;
  const gridOf = (name) => {
    if (!grids.has(name)) {
      const grid = h('div', { class: 'posters sortable' });
      const sorter = sortable(grid, {
        onDrop: (from, to) => {
          const changes = moveMovie(groups.find(([n]) => n === name)[1], from, to);
          movies = movies.map((m) => { const c = changes.find(([id]) => id === m.id); return c ? { ...m, order: c[1] } : m; });
          redraw = true;
          updateMany('movies', changes.map(([id, order]) => [id, { order }]))
            .catch((e) => { console.error('[movies]', e); toast('Poradie sa nepodarilo uložiť'); });
        },
        onEnd: () => { if (redraw) { redraw = false; draw(); } },
      });
      grids.set(name, { grid, sorter });
    }
    return grids.get(name);
  };
  /** Zoradí zobrazené filmy podľa vydania, každý priečinok zvlášť. Chýbajúce dátumy si vypýta z TMDB a uloží, nabudúce ich už netreba. */
  const sortByRelease = async () => {
    const lists = groups.map(([, l]) => l);
    const want = lists.flat();
    const dates = {};
    let failed = 0;
    await Promise.all(want.filter((m) => !m.released && m.tmdbId && m.media).map(async (m) => {
      try { const d = await releaseDate(m.media, m.tmdbId); if (d) dates[m.id] = d; } catch { failed++; }
    }));
    const before = want.map((m) => [m.id, { order: movieOrder(m) }]);
    const save = (changes) => updateMany('movies', changes)
      .catch((e) => { console.error('[movies]', e); toast('Poradie sa nepodarilo uložiť'); });
    save(lists.flatMap((l) => releaseOrder(l, dates)).map(([id, order]) => [id, { order, ...(dates[id] ? { released: dates[id] } : {}) }]));
    toast(failed ? 'Zoradené, niektoré filmy len podľa roku' : 'Zoradené od najstaršieho', () => save(before));
    draw();
  };
  const menuSheet = () => {
    const item = (label, fn) => h('button', { type: 'button', class: 'btn big', onclick: () => { close(); fn(); } }, label);
    const close = sheet(folder || 'Všetky filmy', h('div', { class: 'stack' },
      info.list?.length ? totalLine(tab === 'watched' ? 'Zabralo nám to' : 'Spolu', info.list, info.movable && 'Poradie zmeníš tak, že film podržíš a potiahneš.') : h('p', { class: 'muted' }, 'Zatiaľ tu nič nie je.'),
      info.movable && item('Zoradiť podľa vydania', sortByRelease),
      folder && item('Pridať filmy do priečinka', () => fillFolder(folder, movies, posterEl)),
      folder && item('Upraviť priečinok', () => editFolder(folder, names(), movies, openFolder))));
  };
  const wantTile = (m) => {
    const sig = JSON.stringify([m.title, m.poster, m.type, m.year, m.runtime, m.wants, m.private, ctx.people.length]);
    if (tiles.get(m.id)?.sig !== sig) {
      tiles.set(m.id, { sig, el: tile(ctx, m, () => detailSheet(ctx, movies.find((x) => x.id === m.id) || m, movies, folderOpts())) });
    }
    return tiles.get(m.id).el;
  };

  const openFolder = (n) => {
    if (n && !names().includes(n)) saved = [...saved, n];
    folder = n;
    localStorage.setItem('movieFolder', n);
    draw();
  };

  const draw = () => {
    // Zmena od partnera počas ťahania počká, kým film pustím.
    if ([...grids.values()].some((g) => g.sorter.busy())) { redraw = true; return; }
    const turn = whoseTurn(movies, [ctx.me, ctx.partner].filter(Boolean));
    const s = streak(movies);
    turnBox.replaceChildren(h('div', { class: 'head-who' }, h('div', {},
        h('strong', {}, turn ? `Vyberá ${ctx.name(turn)}` : 'Vyberá ktokoľvek'),
        s.n >= 2 && h('div', { class: 'small' }, `${ctx.name(s.by)} ${s.n}× po sebe`)), face(turn || 'both', 42)));
    menuBtn.classList.toggle('hidden', tab === 'random');

    if (loaded && folder && !names().includes(folder)) folder = '';
    const scroll = chipsBox.firstChild?.scrollLeft || 0;
    fill(chipsBox, tab !== 'random' && folderChipsRow(names(), folder, openFolder, () => newFolder(names(), (n) => { openFolder(n); fillFolder(n, movies, posterEl); })));
    if (chipsBox.firstChild) chipsBox.firstChild.scrollLeft = scroll;

    if (tab !== 'random') {
      const watched = tab === 'watched';
      const inTab = movies.filter((m) => (m.status === 'watched') === watched && (!folder || m.folder === folder));
      const list = watched ? inTab.sort((a, b) => (b.watchedAt || '').localeCompare(a.watchedAt || '')) : sortMovies(inTab);
      groups = byFolder(list, folder ? [folder] : names());
      const heads = !folder && groups.some(([n]) => n);
      const movable = !watched && groups.some(([, l]) => l.length > 1);
      info = { list, movable };
      fill(body,
        rateNudge(ctx, movies),
        groups.map(([n, l]) => {
          let box;
          if (watched) box = h('div', {}, ...l.map((m) => seenRow(ctx, m, movies, folderOpts())));
          else { box = gridOf(n).grid; box.replaceChildren(...l.map(wantTile)); }
          return heads ? h('section', { class: 'film-group' }, groupHead(n, l, n && (() => openFolder(n))), box) : box;
        }),
        !list.length && loaded && empty(folder ? 'V tomto priečinku tu zatiaľ nič nie je.' : watched ? 'Zatiaľ ste nič nepozreli.' : 'Zoznam je prázdny. Pridaj, čo chcete vidieť.'));
    } else {
      body.replaceChildren(
        segmented('rmode', [['ours', 'Z nášho zoznamu'], ['new', 'Objav nový']], filters.mode, (v) => { filters.mode = v; draw(); }),
        filters.mode === 'new' ? discoverer(ctx, movies, disc, folderOpts) : randomizer(ctx, movies, filters, turn, folderOpts));
    }
  };

  const unwatch = watch('movies', (v) => { movies = v; loaded = true; draw(); });
  const unwatchFolders = watchSetting('movieFolders', (v) => { saved = v.names || []; draw(); });
  return () => { pinner.disconnect(); unwatch(); unwatchFolders(); grids.forEach((g) => g.sorter.destroy()); };
}

// Film bez plagátu dostane nakreslený: pozadie, [farba, tvary]. Obsah je pevný, preto innerHTML.
const ART = [
  ['#a94f16', '<circle cx="112" cy="104" r="36" fill="#ffc27a"/><path d="M0 172Q60 126 160 164V240H0z" fill="#7c3510"/><path d="M0 206Q80 168 160 202V240H0z" fill="#54230b"/>'],
  ['#2348d6', '<circle cx="80" cy="176" r="66" fill="#a5c8ff"/><circle cx="104" cy="160" r="54" fill="#2348d6"/>'],
  ['#16233b', '<path d="M56 118 160 82v158H92z" fill="#ff9a3d"/><circle cx="50" cy="132" r="17" fill="#cbdcff"/>'],
  ['#2b5596', '<path d="M0 240V166h40v74zM40 240v-104h40v104zM80 240v-52h40v52zM120 240V120h40v120z" fill="#cbdcff"/><path d="M40 136h40v26H40zM120 120h40v26h-40z" fill="#ff9a3d"/>'],
  ['#7a3a1d', '<circle cx="80" cy="162" r="58" fill="#ffd3a6"/><circle cx="80" cy="162" r="36" fill="#ff9a3d"/><circle cx="80" cy="162" r="14" fill="#7a3a1d"/>'],
  ['#1c3a8f', '<path d="M0 150q40-34 80 0t80 0v90H0z" fill="#5b8fe0"/><path d="M0 186q40-34 80 0t80 0v54H0z" fill="#a5c8ff"/><circle cx="118" cy="104" r="19" fill="#ffc27a"/>'],
];

/** Plagát: z TMDB, a keď chýba alebo sa nenačíta, nakreslený s názvom. */
function posterEl(m, size = 'w342') {
  const drawn = () => {
    const n = hash(m.title || '');
    const [bg, shapes] = ART[((n ^ (n >>> 9)) >>> 0) % ART.length];
    const art = h('span', { class: 'art' });
    art.innerHTML = `<svg viewBox="0 0 160 240" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${shapes}</svg>`;
    return h('span', { class: 'poster drawn', style: { background: bg } }, art, h('b', {}, m.title));
  };
  if (!m.poster) return drawn();
  const img = h('img', { class: 'poster', src: poster(m.poster, size), alt: '', loading: 'lazy' });
  img.addEventListener('error', () => img.replaceWith(drawn()));
  return img;
}

const metaText = (m) => [typeLabel(m.type), m.year, m.runtime && `${m.runtime} min${m.type === 'serial' ? ' na diel' : ''}`].filter(Boolean).join(', ');

/** Veľký plagát s tvárou toho, kto to chce vidieť. */
function tile(ctx, m, onclick) {
  return h('button', { class: 'tile', type: 'button', onclick },
    h('span', { class: 'poster-box' }, posterEl(m), h('span', { class: 'tile-who' }, face(m.wants || 'both', 36))),
    h('span', { class: 'todo-title' }, m.title),
    h('span', { class: 'small muted' }, metaText(m), lockMark(m)));
}

/** Nadpis priečinka v pohľade „Všetko“; ťuknutím sa otvorí. */
function groupHead(name, movies, onclick) {
  const { minutes } = totalRuntime(movies);
  const info = [`${movies.length} ${plural(movies.length, ['titul', 'tituly', 'titulov'])}`, minutes && minutesText(minutes)].filter(Boolean).join(', ');
  return h(onclick ? 'button' : 'div', { class: 'film-head', ...(onclick ? { type: 'button', onclick } : {}) },
    h('h2', { class: 'group-title' }, name || 'Bez priečinka'), h('span', { class: 'small muted' }, info));
}

/** Koľko minút majú filmy dokopy; seriály a filmy bez dĺžky sa len spomenú. */
function totalLine(label, movies, hint) {
  const { minutes, unknown, series } = totalRuntime(movies);
  const missing = [series && 'seriálov', unknown && `filmov bez dĺžky (${unknown})`].filter(Boolean).join(' a ');
  if (!minutes && !hint) return null;
  return h('div', { class: 'total-line' },
    minutes > 0 && h('p', {}, `${label} `, h('strong', {}, minutesText(minutes))),
    minutes > 0 && missing && h('p', { class: 'muted small' }, `Bez ${missing}`),
    hint && h('p', { class: 'muted small' }, hint));
}

/** Uloží moje hodnotenie. Mení len moje políčko, hodnotenie druhého ostáva. */
const rate = (ctx, m, n) => update('movies', m.id, { [`ratings.${ctx.user.uid}`]: n })
  .catch((e) => { console.error('[movies]', e); toast('Hodnotenie sa nepodarilo uložiť'); });

/** Upozornenie, že pozretým filmom chýba moje hodnotenie. Keď nič nechýba, vráti null. */
export function rateNudge(ctx, movies) {
  const list = unrated(movies, ctx.user.uid);
  if (!list.length) return null;
  const n = list.length;
  return h('button', { type: 'button', class: 'home-pill rate-nudge', onclick: () => rateSheet(ctx, list) },
    icon('hviezda', 22),
    h('span', {}, n === 1 ? `Ohodnoť: ${list[0].title}` : `Na tvoje hodnotenie ${plural(n, ['čaká', 'čakajú', 'čaká'])} ${n} ${plural(n, ['titul', 'tituly', 'titulov'])}`));
}

function rateSheet(ctx, list) {
  const close = sheet('Tvoje hodnotenie', h('div', { class: 'stack' },
    ...list.map((m) => h('div', { class: 'rate-row' },
      h('span', { class: 'mini-poster' }, posterEl(m, 'w92')),
      h('div', {}, h('strong', {}, m.title), halfStars(0, (n) => rate(ctx, m, n), `Tvoje hodnotenie: ${m.title}`)))),
    h('button', { type: 'button', class: 'btn primary big', onclick: () => close() }, 'Hotovo')));
}

/** Pozretý film: malý plagát, spoločné hodnotenie a kto ho vybral. */
function seenRow(ctx, m, all, fo) {
  const ratings = Object.values(m.ratings || {}).filter(Boolean);
  const avg = ratings.length ? (ratings.reduce((a, b) => a + b, 0) / ratings.length).toFixed(1).replace('.', ',') : null;
  return h('div', { class: 'todo-row seen-row' },
    h('span', { class: 'mini-poster' }, posterEl(m, 'w92')),
    h('button', { class: 'todo-main', type: 'button', onclick: () => detailSheet(ctx, m, all, fo) },
      h('span', { class: 'todo-title' }, m.title, lockMark(m)),
      h('span', { class: 'todo-meta' },
        avg ? h('span', { class: 'with-ico score-star' }, icon('hviezda', 16), avg) : h('span', {}, 'bez hodnotenia'),
        !m.ratings?.[ctx.user.uid] && h('span', { class: 'todo-tag' }, 'Ohodnoť'),
        m.watchedAt && h('span', {}, dayText(m.watchedAt)))),
    face(m.pickedBy || 'both', 32));
}

const dayText = (iso) => { const [y, m, d] = iso.split('-').map(Number); return `${d}. ${m}. ${y}`; };

function moodPicker(selected) {
  const box = h('div', { class: 'chips' });
  const draw = () => box.replaceChildren(...MOODS.map((x) => h('button', {
    type: 'button', class: 'chip' + (selected.has(x) ? ' on' : ''),
    onclick: () => { selected.has(x) ? selected.delete(x) : selected.add(x); draw(); },
  }, moodLabel(x))));
  draw();
  return box;
}

function addSheet(ctx, fo) {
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
        results.replaceChildren(...(r.length ? r.map((x) => h('button', { type: 'button', class: 'result', onclick: () => { close(); formSheet(ctx, x, false, fo); } },
          x.poster ? h('img', { src: poster(x.poster, 'w92'), alt: '' }) : h('span', { class: 'ph' }, icon('filmy', 22)),
          h('span', {}, h('strong', {}, x.title), h('br'), h('span', { class: 'small muted' }, [typeLabel(x.type), x.year].filter(Boolean).join(', '))))) : [h('p', { class: 'muted small' }, 'Nič som nenašiel.')]));
      } catch (e) {
        results.replaceChildren(h('p', { class: 'error small' }, 'Vyhľadávanie nefunguje (si offline?). Môžeš pridať ručne.'));
      }
    }, 400);
  });
  const close = sheet('Pridať film', h('div', { class: 'stack' }, q, results,
    h('button', { type: 'button', class: 'link-btn', onclick: () => { close(); formSheet(ctx, { title: q.value.trim(), type: 'film' }, true, fo); } }, 'Pridať ručne')));
  setTimeout(() => q.focus(), 300);
}

async function formSheet(ctx, base, manual, fo) {
  const folder = folderField(fo.names, fo.preset);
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
        released: base.released || null,
        poster: base.poster || null,
        tmdbId: base.tmdbId || null,
        media: base.media || null,
        runtime: Number(runtime.value) || info.runtime || null,
        genres: genres.value ? genres.value.split(',').map((g) => g.trim()).filter(Boolean) : info.genres || [],
        wants,
        moods: [...moods],
        folder: folder.value(),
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
  h('div', { class: 'field' }, h('span', { class: 'small muted' }, 'Kto to chce vidieť'), facePicker(ctx.whoOptions(), wants, (v) => { wants = v; })),
  h('div', { class: 'field' }, h('span', { class: 'small muted' }, 'Nálada'), moodPicker(moods)),
  folder.el,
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

function detailSheet(ctx, m, all, fo) {
  const folder = folderField(fo.names, m.folder);
  const watched = m.status === 'watched';
  let wants = m.wants || 'both';
  const moods = new Set(m.moods || []);
  let priv = !!m.private;
  const canPrivate = m.owner === ctx.user.uid;
  const close = sheet(m.title, h('div', { class: 'stack' },
    h('div', { class: 'sheet-movie' }, h('span', { class: 'mini-poster big' }, posterEl(m, 'w185')),
      h('div', { class: 'stack-tight' }, h('span', { class: 'strong' }, metaText(m)), h('span', { class: 'muted' }, (m.genres || []).join(', ')),
        watched && h('span', { class: 'with-ico' }, face(m.pickedBy || 'both', 28), `Výber: ${ctx.name(m.pickedBy)}`),
        watched && m.watchedAt && h('span', { class: 'muted' }, dayText(m.watchedAt)))),
    watched ? h('div', { class: 'stack' },
      h('div', { class: 'field' }, h('span', { class: 'small muted' }, 'Tvoje hodnotenie'),
        halfStars(m.ratings?.[ctx.user.uid] || 0, (n) => rate(ctx, m, n), 'Tvoje hodnotenie')),
      ctx.partner && !m.private && h('div', { class: 'field' }, h('span', { class: 'small muted' }, `Hodnotenie: ${ctx.partner.name}`),
        m.ratings?.[ctx.partner.id] ? starsView(m.ratings[ctx.partner.id], `Hodnotenie: ${ctx.partner.name}`) : h('span', {}, 'Zatiaľ bez hodnotenia')),
      h('button', { class: 'btn', onclick: () => { close(); update('movies', m.id, { status: 'want', pickedBy: null, watchedAt: null }); } }, 'Vrátiť do „Chceme“'))
      : h('form', {
        class: 'stack',
        onsubmit: async (e) => { e.preventDefault(); close(); await update('movies', m.id, { wants, moods: [...moods], folder: folder.value(), ...(canPrivate ? { private: priv } : {}) }); toast('Uložené'); },
      },
      h('div', { class: 'field' }, h('span', { class: 'small muted' }, 'Kto to chce vidieť'), facePicker(ctx.whoOptions(), wants, (v) => { wants = v; })),
      h('div', { class: 'field' }, h('span', { class: 'small muted' }, 'Nálada'), moodPicker(moods)),
      folder.el,
      canPrivate && privateToggle(priv, (v) => { priv = v; }),
      h('button', { class: 'btn' }, 'Uložiť zmeny'),
      h('button', { type: 'button', class: 'btn primary big', onclick: () => { close(); watchedSheet(ctx, m, all); } }, 'Pozreli sme')),
    confirmButton('Zmazať zo zoznamu', () => { close(); remove('movies', m.id); }, 'btn danger')));
}

function watchedSheet(ctx, m, all) {
  const people = [ctx.me, ctx.partner].filter(Boolean);
  let pickedBy = whoseTurn(all, people) || ctx.user.uid;
  let mine = m.ratings?.[ctx.user.uid] || 0;
  const today = isoDate();
  const close = sheet('Pozreli sme', h('form', {
    class: 'stack',
    onsubmit: async (e) => {
      e.preventDefault();
      close();
      await update('movies', m.id, { status: 'watched', pickedBy, watchedAt: today, ...(mine ? { [`ratings.${ctx.user.uid}`]: mine } : {}) });
      toast('Uložené do „Videli sme“');
    },
  },
  h('strong', {}, m.title),
  h('div', { class: 'field' }, h('span', { class: 'small muted' }, 'Kto vyberal'), facePicker(people.map((p) => [p.id, p.name]), pickedBy, (v) => { pickedBy = v; })),
  h('div', { class: 'field' }, h('span', { class: 'small muted' }, 'Tvoje hodnotenie'), halfStars(mine, (n) => { mine = n; }, 'Tvoje hodnotenie'),
    ctx.partner && !m.private && !m.ratings?.[ctx.partner.id] && h('span', { class: 'small muted' }, `${ctx.partner.name} uvidí vo svojej appke upozornenie, že má film ohodnotiť.`)),
  h('button', { class: 'btn primary big' }, 'Uložiť')));
}

function randomizer(ctx, movies, f, turn, folderOpts) {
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
    if (!pool.length) return result.replaceChildren(empty('Nič nespĺňa tieto filtre.'));
    const m = pool[Math.floor(Math.random() * pool.length)];
    result.replaceChildren(h('div', { class: 'stack pop' },
      h('p', { class: 'small muted center' }, `Vybrané z ${pool.length}`),
      h('div', { class: 'picked' }, tile(ctx, m, () => detailSheet(ctx, m, movies, folderOpts()))),
      h('div', { class: 'row' },
        h('button', { class: 'btn grow', onclick: pick }, 'Iný'),
        h('button', { class: 'btn primary grow', onclick: () => watchedSheet(ctx, m, movies) }, 'Pozreli sme'))));
  };

  return h('div', { class: 'stack' },
    h('section', { class: 'card stack' },
      h('div', { class: 'grid2' },
        sel('type', [['any', 'Každý typ'], ...TYPES]),
        sel('genre', [['any', 'Každý žáner'], ...genres.map((g) => [g, g])]),
        sel('len', LENGTHS),
        sel('mood', [['any', 'Každá nálada'], ...MOODS.map((x) => [x, moodLabel(x)])])),
      turn && h('label', { class: 'switch-row' },
        h('input', { type: 'checkbox', checked: f.turnOnly, onchange: (e) => { f.turnOnly = e.target.checked; } }),
        h('span', { class: 'switch' }),
        h('span', {}, `Len to, čo chce ${ctx.name(turn)} (je na rade)`)),
      h('button', { class: 'btn primary big', onclick: pick }, icon('kocka', 22), 'Vylosovať film')),
    result);
}

// Režim „Objav nový“: náhodný tip z celej TMDB, ktorý ešte nemáte v zozname.
function discoverer(ctx, movies, d, folderOpts) {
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
      h('div', { class: 'picked' }, h('div', { class: 'tile' }, h('span', { class: 'poster-box' }, posterEl(x)),
        h('span', { class: 'todo-title' }, x.title),
        x.originalTitle && x.originalTitle !== x.title && h('span', { class: 'small muted' }, x.originalTitle),
        h('span', { class: 'small muted' }, metaText(x)),
        x.genres?.length ? h('span', { class: 'small muted' }, x.genres.slice(0, 3).join(', ')) : null,
        x.vote && h('span', { class: 'with-ico score-star small' }, icon('hviezda', 16), `${String(x.vote).replace('.', ',')} z 10, ${x.votes.toLocaleString('sk-SK')} hlasov`))),
      x.overview && h('p', { class: 'small overview' }, x.overview),
      h('div', { class: 'row' },
        h('button', { class: 'btn grow', onclick: pick }, 'Iný'),
        inList
          ? h('button', { class: 'btn primary grow', disabled: true }, 'Je v zozname')
          : h('button', { class: 'btn primary grow', onclick: () => formSheet(ctx, x, false, folderOpts()) }, '+ Do zoznamu'))));
  };

  const pick = async () => {
    result.replaceChildren(h('p', { class: 'muted small center' }, 'Hľadám…'));
    const exclude = new Set([...mine, ...d.shown]);
    try {
      const { item, total } = await discover(d, exclude);
      if (!item) {
        d.last = null;
        return result.replaceChildren(empty(total ? 'Všetky nájdené tituly už poznáte. Skús iné filtre.' : 'Nič sa nenašlo. Skús znížiť hodnotenie alebo zmeniť filtre.'));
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
        sel('genre', [['any', 'Každý žáner'], ...GENRES.map(([n]) => [n, n])]),
        sel('rating', RATINGS.map((r) => [r, r === 'any' ? 'Každé hodnotenie' : `Aspoň ${r.replace('.', ',')}`])),
        sel('len', LENGTHS),
        sel('year', YEARS)),
      h('label', { class: 'switch-row' },
        h('input', { type: 'checkbox', checked: d.netflix, onchange: (e) => { d.netflix = e.target.checked; } }),
        h('span', { class: 'switch' }),
        h('span', {}, 'Len to, čo je na Netflixe (SK)')),
      h('button', { class: 'btn primary big', onclick: pick }, icon('kocka', 22), 'Nájsť niečo nové'),
      h('p', { class: 'small muted' }, 'Hodnotenie je priemer hlasov používateľov TMDB (nie IMDb ani ČSFD). Neznáme tituly s malým počtom hlasov sa neponúkajú. Čo už máte v zozname alebo ste videli, sa neponúkne.')),
    result);
}
