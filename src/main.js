import './fonts.js';
import './styles.css';
import { icon } from './icons.js';
import { h, fill, toast, segmented, header } from './ui.js';
import { login, logout, onUser, redirectResult } from './firebase.js';
import { setUid, ensureUser, watchUsers, checkAccess, setMyName, setMyTabs, exportAll, watch, watchStatuses, watchSetting, saveSetting, setRemoveError } from './data.js';
import { setFaces, shapeOf, shapeFace, face } from './faces.js';
import { quickAdd, isQuick } from './pridat.js';
import { applyTheme, getTheme, setTheme, paintBar } from './theme.js';
import { pushState, enablePush, disablePush, refreshPush } from './push.js';
import { unrated } from './calc.js';
import * as odkazy from './views/odkazy.js';
import * as nakup from './views/nakup.js';
import * as todo from './views/todo.js';
import * as filmy from './views/filmy.js';
import * as rande from './views/rande.js';
import * as rozhovor from './views/rozhovor.js';
import * as stav from './views/stav.js';
import * as povinnosti from './views/povinnosti.js';
import * as vydavky from './views/vydavky.js';
import * as vylety from './views/vylety.js';
import * as wishlist from './views/wishlist.js';
import * as spomienky from './views/spomienky.js';
import * as spolu from './views/spolu.js';
import * as viac from './views/viac.js';
import * as domov from './views/domov.js';

applyTheme();
setRemoveError(() => toast('Nepodarilo sa zmazať'));

// Všetky sekcie appky. Tie bez "view" sú označené ako „čoskoro“.
const SECTIONS = [
  { id: 'domov', label: 'Domov', view: domov },
  { id: 'odkazy', label: 'Odkazy', view: odkazy, group: 'Každý deň' },
  { id: 'todo', label: 'To-do', view: todo, group: 'Každý deň' },
  { id: 'nakup', label: 'Nákup', view: nakup, group: 'Každý deň' },
  { id: 'filmy', label: 'Filmy', view: filmy, group: 'Zábava a plány' },
  { id: 'vylety', view: vylety, label: 'Výlety', group: 'Zábava a plány' },
  { id: 'wishlist', view: wishlist, label: 'Wishlist', group: 'Zábava a plány' },
  { id: 'rande', label: 'Rande', view: rande, group: 'My dvaja' },
  { id: 'rozhovor', label: 'Rozhovor', view: rozhovor, group: 'My dvaja' },
  { id: 'stav', label: 'Stav dňa', view: stav, group: 'My dvaja' },
  { id: 'spomienky', view: spomienky, label: 'Spomienky', group: 'My dvaja' },
  { id: 'povinnosti', view: povinnosti, label: 'Povinnosti', group: 'Domácnosť' },
  { id: 'vydavky', view: vydavky, label: 'Výdavky', group: 'Domácnosť' },
];

const root = document.getElementById('app');
const ctx = { user: null, people: [], me: null, partner: null };
let cleanup = null;
let unsubUsers = null;
let unsubShared = [];

// Priečinky a výlety pre formulár novej úlohy (veľké plus funguje v každej sekcii).
const shared = { todos: [], trips: [], folders: [], movies: [] };
ctx.todoOpts = () => ({ folders: todo.ownFolders(shared.folders, shared.todos), trips: shared.trips });

function watchShared() {
  unsubShared = [
    watchStatuses((statuses) => setFaces({ statuses })),
    watchSetting('faces', (v) => setFaces({ square: v.square || null })),
    watch('todos', (v) => { shared.todos = v; }),
    watch('movies', (v) => { shared.movies = v; drawBadge(); }),
    watch('trips', (v) => { shared.trips = v; }),
    watchSetting('todoFolders', (v) => { shared.folders = v.names || []; }),
  ];
}

// Pomôcky pre „kto“ (ja / partner / obaja)
ctx.name = (id) => (id === 'both' ? 'Obaja' : ctx.people.find((p) => p.id === id)?.name || '?');
ctx.whoOptions = () => [
  ...[ctx.me, ctx.partner].filter(Boolean).map((p) => [p.id, p.name]),
  ['both', 'Obaja'],
];

/** Celá obrazovka s dvoma tvárami (prihlásenie, načítavanie, bez prístupu). */
function screen(mood, ...children) {
  root.replaceChildren(h('main', { class: 'hello' },
    h('div', { class: 'hello-faces', 'aria-hidden': 'true' }, shapeFace('square', mood, 170), shapeFace('flower', mood, 170)),
    h('h1', {}, 'Vikipedia'), ...children));
  paintBar();
}

function loginScreen(err) {
  screen('🙂',
    h('p', {}, 'Všetko naše na jednom mieste'),
    h('button', { class: 'btn big', onclick: () => login().catch((e) => loginScreen(e)) }, 'Prihlásiť sa cez Google'),
    err && h('p', { class: 'hello-error', role: 'alert' }, `Prihlásenie zlyhalo (${err.code || err.message}). Skús to znova.`),
  );
}

function noAccessScreen(user) {
  screen('😔',
    h('p', {}, `Účet ${user.email} sem nemá prístup. Appka je len pre nás dvoch.`),
    h('button', { class: 'btn big', onclick: logout }, 'Odhlásiť sa'),
  );
}

// Spodná lišta: Domov + 3 sekcie, ktoré si každý vyberie + Viac. Uložené pri účte.
const DEFAULT_TABS = ['odkazy', 'todo', 'nakup'];
const MAX_TABS = 3;
function myTabs() {
  const t = Array.isArray(ctx.me?.tabs) ? ctx.me.tabs.filter((id) => SECTIONS.some((s) => s.id === id && s.group)) : null;
  return t && t.length ? t.slice(0, MAX_TABS) : DEFAULT_TABS;
}
const inNav = (id) => id === 'domov' || myTabs().includes(id);

/** Číslo pri Filmoch: koľko pozretých filmov čaká na moje hodnotenie. Keď Filmy nie sú v lište, svieti pri „Viac“. */
function drawBadge() {
  document.querySelectorAll('.nav-badge').forEach((b) => b.remove());
  const n = unrated(shared.movies, ctx.user.uid).length;
  if (!n) return;
  const tab = inNav('filmy') ? 'filmy' : 'viac';
  document.querySelectorAll(`.tabbar a[data-id="${tab}"] .tab-ico, .side a[data-id="filmy"]`).forEach((el) => el.append(
    h('span', { class: 'nav-badge', role: 'img', 'aria-label': `Čaká na tvoje hodnotenie: ${n}` }, n > 9 ? '9+' : String(n))));
}

/** Veľké plus: v sekciách s vlastným formulárom otvorí ten, inde rýchle pridanie. */
function onPlus() {
  const id = location.hash.replace(/^#\//, '') || 'domov';
  const own = document.querySelector('.sec-head .head-add');
  if (own && !isQuick(id)) return own.click();
  quickAdd(ctx, isQuick(id) ? id : 'todo', id === 'todo' ? todo.currentFolder() : null);
}

function shell() {
  const content = h('div', { class: 'content', id: 'content' });
  const tab = (id, label) => h('a', { href: `#/${id}`, 'data-id': id }, h('span', { class: 'tab-ico' }, icon(id)), h('span', { class: 'tab-label' }, label));
  const nav = h('nav', { 'aria-label': 'Hlavné menu' },
    tab('domov', 'Domov'),
    ...myTabs().map((id) => tab(id, SECTIONS.find((s) => s.id === id).label)),
    tab('viac', 'Viac'));
  const brand = h('div', { class: 'side-brand' }, face('both', 40), h('strong', {}, 'Vikipedia'));
  spolu.secretTap(brand, spolu.open);
  const groups = [...new Set(SECTIONS.filter((s) => s.group).map((s) => s.group))];
  const link = (id, label) => h('a', { href: `#/${id}`, 'data-id': id }, icon(id, 21), h('span', {}, label));
  // Na PC je namiesto spodnej lišty bočné menu so všetkými sekciami (prepína sa v styles.css).
  const side = h('aside', { class: 'side' }, brand,
    h('button', { type: 'button', class: 'side-add', onclick: onPlus }, icon('plus', 22), 'Pridať'),
    h('nav', { 'aria-label': 'Všetky sekcie' }, link('domov', 'Domov'),
      ...groups.map((g) => [h('p', {}, g), ...SECTIONS.filter((s) => s.group === g).map((s) => link(s.id, s.label))]),
      h('p', {}, 'Appka'), link('nastavenia', 'Nastavenia')));
  root.replaceChildren(h('div', { class: 'shell' }, side, content, h('div', { class: 'tabbar' }, nav,
    h('button', { type: 'button', class: 'plus', 'aria-label': 'Pridať', onclick: onPlus }, icon('plus', 30)))));
  drawBadge();
}

function route() {
  if (!ctx.user) return;
  const id = location.hash.replace(/^#\//, '') || 'domov';
  if (cleanup) { cleanup(); cleanup = null; }
  const content = document.getElementById('content');
  if (!content) return;
  document.querySelectorAll('.tabbar a, .side a').forEach((a) => {
    const sec = SECTIONS.find((s) => s.id === id);
    const active = a.dataset.id === id || (a.dataset.id === 'viac' && (!sec || !inNav(sec.id)));
    a.classList.toggle('active', active);
    if (active) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  const sec = SECTIONS.find((s) => s.id === id);
  // V sekciách z „Viac“ je v hlavičke cesta späť.
  content.classList.toggle('sub', id === 'nastavenia' || (!!sec && !inNav(id)));
  content.dataset.sec = id;
  content.scrollTop = 0;
  window.scrollTo(0, 0);
  if (sec?.view) {
    content.replaceChildren();
    cleanup = sec.view.render(content, ctx) || null;
  } else if (sec) {
    content.replaceChildren(header(sec.id, sec.label), h('div', { class: 'empty' }, h('p', {}, 'Čoskoro. Na tejto sekcii sa ešte pracuje.')));
  } else if (id === 'nastavenia') {
    content.replaceChildren(settings());
  } else {
    content.replaceChildren();
    cleanup = viac.render(content, ctx, SECTIONS.filter((s) => s.group && !inNav(s.id)));
  }
  paintBar();
}

/** Kto má ktorú tvár. Platí pre oboch, dá sa len vymeniť. */
function facesCard() {
  const people = [ctx.me, ctx.partner].filter(Boolean);
  if (people.length < 2) return null;
  return h('section', { class: 'card stack' },
    h('h3', {}, 'Naše tváre'),
    h('div', { class: 'row' }, ...people.map((p) => h('div', { class: 'face-name' }, face(p.id, 64), p.name))),
    h('button', { class: 'btn', type: 'button', onclick: async () => {
      const square = people.find((p) => shapeOf(p.id) !== 'square').id;
      try { await saveSetting('faces', { square }); } catch (e) { toast('Nepodarilo sa uložiť'); }
    } }, 'Vymeniť tváre'));
}

function tabsCard() {
  let picked = [...myTabs()];
  const box = h('div', { class: 'chips' });
  const note = h('p', { class: 'muted small' });
  const draw = () => {
    note.textContent = `Vyber ${MAX_TABS} sekcie do spodnej lišty (vybrané: ${picked.length}/${MAX_TABS}). Domov a Viac sú tam vždy.`;
    box.replaceChildren(...SECTIONS.filter((s) => s.group).map((s) => h('button', {
      type: 'button', class: 'chip' + (picked.includes(s.id) ? ' on' : ''),
      onclick: () => {
        if (picked.includes(s.id)) picked = picked.filter((x) => x !== s.id);
        else if (picked.length < MAX_TABS) picked.push(s.id);
        else { picked.shift(); picked.push(s.id); }
        draw();
      },
    }, s.label)));
  };
  draw();
  return h('section', { class: 'card stack' },
    h('h3', {}, 'Spodná lišta'), note, box,
    h('button', { class: 'btn primary', type: 'button', onclick: async () => {
      if (picked.length !== MAX_TABS) return toast(`Vyber presne ${MAX_TABS}`);
      ctx.me = { ...ctx.me, tabs: picked };
      shell(); location.hash = '#/nastavenia'; route();
      try { await setMyTabs(picked); toast('Uložené'); } catch (e) { toast('Nepodarilo sa uložiť'); }
    } }, 'Uložiť lištu'));
}

function settings() {
  const nameInput = h('input', { class: 'input', value: ctx.me?.name || '', maxlength: 30 });
  const box = h('div', { class: 'stack cols cards' });
  fill(box,
    header('nastavenia', 'Nastavenia'),
    h('section', { class: 'card stack' },
      h('h3', {}, 'Vzhľad (len na tomto zariadení)'),
      segmented('theme', [['auto', 'Podľa telefónu'], ['light', 'Svetlý'], ['dark', 'Tmavý']], getTheme(), setTheme)),
    facesCard(),
    tabsCard(),
    pushCard(),
    h('section', { class: 'card stack' },
      h('h3', {}, 'Moje meno v appke'),
      h('form', { class: 'row', onsubmit: async (e) => { e.preventDefault(); const v = nameInput.value.trim(); if (v) { await setMyName(v); toast('Uložené'); } } },
        nameInput, h('button', { class: 'btn primary' }, 'Uložiť'))),
    h('section', { class: 'card stack' },
      h('h3', {}, 'Záloha'),
      h('p', { class: 'muted small' }, 'Stiahne všetky dáta, ktoré vidíš, do súboru.'),
      h('button', { class: 'btn', onclick: downloadExport }, 'Stiahnuť zálohu')),
    h('section', { class: 'card stack' },
      h('p', { class: 'muted small' }, `Prihlásený ako ${ctx.user.email}`),
      h('button', { class: 'btn danger', onclick: logout }, 'Odhlásiť sa')),
    h('p', { class: 'muted small center' }, 'Údaje o filmoch poskytuje TMDB. Táto appka nie je schválená ani podporovaná TMDB.'));
  return box;
}

// Upozornenia na nové odkazy (len na tomto zariadení).
function pushCard() {
  const body = h('div', { class: 'stack' });
  const card = h('section', { class: 'card stack' }, h('h3', {}, 'Upozornenia na nové odkazy'), body);
  const draw = async () => {
    const st = await pushState();
    const note = (t) => h('p', { class: 'muted small' }, t);
    if (st === 'needs-homescreen') {
      body.replaceChildren(note('Na iPhone fungujú upozornenia iba v appke pridanej na plochu. V Safari ťukni na Zdieľať → Pridať na plochu a otvor appku odtiaľ.'));
    } else if (st === 'unsupported') {
      body.replaceChildren(note('Tento prehliadač upozornenia nepodporuje.'));
    } else if (st === 'denied') {
      body.replaceChildren(note('Upozornenia sú zakázané. Na iPhone ich povolíš v Nastaveniach → Upozornenia → Vikipedia.'));
    } else if (st === 'on') {
      body.replaceChildren(
        note('Zapnuté. Keď partner pridá odkaz, hneď ti príde upozornenie.'),
        h('button', { class: 'btn', onclick: async () => { await disablePush(); toast('Upozornenia vypnuté'); draw(); } }, 'Vypnúť upozornenia'));
    } else {
      body.replaceChildren(
        note('Keď partner pridá odkaz, hneď ti príde upozornenie na toto zariadenie.'),
        h('button', { class: 'btn primary', onclick: async () => {
          try { await enablePush(ctx.user.uid); toast('Upozornenia zapnuté'); } catch (e) {
            console.warn('[push]', e);
            toast(e.message === 'denied' ? 'Upozornenia neboli povolené' : 'Nepodarilo sa zapnúť upozornenia');
          }
          draw();
        } }, 'Zapnúť upozornenia'));
    }
  };
  draw();
  return card;
}

async function downloadExport() {
  const data = await exportAll();
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const a = h('a', { href: URL.createObjectURL(blob), download: `vikipedia-${new Date().toISOString().slice(0, 10)}.json` });
  document.body.append(a); a.click(); a.remove();
}

window.addEventListener('hashchange', route);

redirectResult().then((r) => { if (r?.error) loginScreen(r.error); });

onUser(async (user) => {
  if (unsubUsers) { unsubUsers(); unsubUsers = null; }
  if (cleanup) { cleanup(); cleanup = null; }
  unsubShared.forEach((u) => u()); unsubShared = [];
  ctx.user = null;
  if (!user) return loginScreen();
  screen('🙂', h('p', { role: 'status' }, 'Načítavam…'));
  let ok;
  try { ok = await checkAccess(); } catch (e) { ok = true; } // offline: dôverujeme cache
  if (!ok) return noAccessScreen(user);
  setUid(user.uid);
  ctx.user = user;
  try { await ensureUser(user); } catch (e) { console.warn(e); }
  refreshPush(user.uid);
  shell();
  watchShared();
  let first = true;
  unsubUsers = watchUsers((users) => {
    const alone = !ctx.partner;
    ctx.people = users;
    ctx.me = users.find((u) => u.id === user.uid) || { id: user.uid, name: 'Ja' };
    ctx.partner = users.find((u) => u.id !== user.uid) || null;
    setFaces({ people: users });
    // Prekresliť aj vtedy, keď sa partner načíta až po mne (prvé prihlásenie na novom zariadení).
    if (first || (alone && ctx.partner)) { first = false; shell(); route(); }
  });
});

