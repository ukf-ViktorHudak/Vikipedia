import './fonts.js';
import './styles.css';
import { icon } from './icons.js';
import { h, toast, segmented, header } from './ui.js';
import { login, logout, onUser, redirectResult } from './firebase.js';
import { setUid, ensureUser, watchUsers, checkAccess, setMyName, exportAll } from './data.js';
import { applyTheme, getTheme, setTheme } from './theme.js';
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
import { watch, watchStatuses, watchWhere } from './data.js';
import { nextTrip, countdown, choreWho, onThisDay, yearsAgo } from './calc.js';
import { isoDate } from './ui.js';

applyTheme();

// Všetky sekcie appky. Tie bez "view" sú označené ako „čoskoro“.
const SECTIONS = [
  { id: 'odkazy', label: 'Odkazy', view: odkazy, nav: true },
  { id: 'todo', label: 'To-do', view: todo, nav: true },
  { id: 'nakup', label: 'Nákup', view: nakup, nav: true },
  { id: 'filmy', label: 'Filmy', view: filmy, nav: true },
  { id: 'rande', label: 'Rande', view: rande },
  { id: 'rozhovor', label: 'Mesačný rozhovor', view: rozhovor },
  { id: 'stav', label: 'Stav dňa', view: stav },
  { id: 'wishlist', view: wishlist, label: 'Wishlist' },
  { id: 'vylety', view: vylety, label: 'Výlety' },
  { id: 'spomienky', view: spomienky, label: 'Spomienky' },
  { id: 'vydavky', view: vydavky, label: 'Výdavky' },
  { id: 'povinnosti', view: povinnosti, label: 'Povinnosti doma' },
];

const root = document.getElementById('app');
const ctx = { user: null, people: [], me: null, partner: null };
let cleanup = null;
let unsubUsers = null;

// Pomôcky pre „kto“ (ja / partner / obaja)
ctx.name = (id) => (id === 'both' ? 'Obaja' : ctx.people.find((p) => p.id === id)?.name || '?');
ctx.whoOptions = () => [
  ...[ctx.me, ctx.partner].filter(Boolean).map((p) => [p.id, p.name]),
  ['both', 'Obaja'],
];

function screen(...children) {
  root.replaceChildren(h('main', { class: 'center-screen' }, ...children));
}

function loginScreen(err) {
  screen(
    h('div', { class: 'logo-big' }, '💞'),
    h('h1', { class: 'brand' }, 'Vikipedia'),
    h('p', { class: 'muted' }, 'Naša spoločná appka'),
    h('button', { class: 'btn primary big', onclick: () => login().catch((e) => loginScreen(e)) }, 'Prihlásiť sa cez Google'),
    err && h('p', { class: 'error' }, `Prihlásenie zlyhalo (${err.code || err.message}). Skús to znova.`),
  );
}

function noAccessScreen(user) {
  screen(
    h('div', { class: 'logo-big' }, '🔐'),
    h('h1', {}, 'Tento účet nemá prístup'),
    h('p', { class: 'muted' }, `Prihlásený ako ${user.email}. Appka je len pre nás dvoch.`),
    h('button', { class: 'btn', onclick: logout }, 'Odhlásiť sa'),
  );
}

// Horný pásik: dnešný stav partnera, pripomienka rozhovoru, najbližší výlet,
// moje povinnosti na dnes a spomienka „v tento deň“.
const strip = { statuses: [], agreements: null, trips: [], chores: [], memories: [], day: null, el: null, unsub: [] };
function drawStrip() {
  if (!strip.el) return;
  const theirs = ctx.partner && strip.statuses.find((s) => s.id === ctx.partner.id);
  const items = [];
  if (stav.isToday(theirs)) {
    items.push(h('a', { class: 'strip-pill', href: '#/stav' }, h('span', { class: 'strip-emoji' }, theirs.emoji),
      h('span', {}, h('b', {}, ctx.partner.name), ': ', theirs.text || stav.label(theirs.emoji))));
  }
  if (strip.agreements && !rozhovor.hasAgreement(strip.agreements)) {
    items.push(h('a', { class: 'strip-pill soon', href: '#/rozhovor' }, '💬 Mesačný rozhovor vás ešte čaká'));
  }
  const today = isoDate();
  const myChores = strip.chores.filter((c) => c.due && c.due <= today && [ctx.user?.uid, 'both'].includes(choreWho(c)));
  if (myChores.length) {
    items.push(h('a', { class: 'strip-pill', href: '#/povinnosti' }, '🧹', h('span', {},
      myChores.length === 1 ? `Na rade si: ${myChores[0].title}` : `Na rade si: ${myChores.length} povinnosti`)));
  }
  const trip = nextTrip(strip.trips);
  if (trip) {
    const days = Math.round((new Date(trip.from) - new Date(today)) / 86400000);
    if (days <= 30) items.push(h('a', { class: 'strip-pill', href: '#/vylety' }, '✈️', h('span', {}, `${trip.title}: ${countdown(trip)}`)));
  }
  const memory = onThisDay(strip.memories)[0];
  if (memory) items.push(h('a', { class: 'strip-pill', href: '#/spomienky' }, '🕰️', h('span', {}, `${yearsAgo(memory.date)}: ${memory.title}`)));
  strip.el.replaceChildren(...items);
  strip.el.hidden = !items.length;
}
function startStrip() {
  strip.unsub.forEach((u) => u());
  strip.unsub = [
    watchStatuses((v) => { strip.statuses = v; drawStrip(); }),
    watch('agreements', (v) => { strip.agreements = v; drawStrip(); }),
    watch('trips', (v) => { strip.trips = v; drawStrip(); }),
    watch('chores', (v) => { strip.chores = v; drawStrip(); }),
  ];
  watchMemoriesToday();
}
// Spomienky sa načítajú len z dnešného dňa (nie všetky s fotkami) – po polnoci sa dotaz obnoví.
let unsubMem = null;
function watchMemoriesToday() {
  if (unsubMem) unsubMem();
  strip.day = isoDate();
  unsubMem = watchWhere('memories', 'md', strip.day.slice(5), (v) => { strip.memories = v; drawStrip(); });
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible' || !strip.el) return;
  if (strip.day !== isoDate()) watchMemoriesToday();
  drawStrip();
});

function shell() {
  strip.el = h('div', { class: 'top-strip', hidden: true });
  const content = h('div', { class: 'content', id: 'content' });
  const nav = h('nav', { class: 'tabbar' },
    ...SECTIONS.filter((s) => s.nav).map((s) => h('a', { href: `#/${s.id}`, 'data-id': s.id }, h('span', { class: 'tab-ico' }, icon(s.id)), h('span', {}, s.label))),
    h('a', { href: '#/viac', 'data-id': 'viac' }, h('span', { class: 'tab-ico' }, icon('viac')), h('span', {}, 'Viac')));
  root.replaceChildren(h('div', { class: 'shell' }, strip.el, content, nav));
}

function route() {
  if (!ctx.user) return;
  const id = location.hash.replace(/^#\//, '') || localStorage.getItem('lastTab') || 'odkazy';
  if (cleanup) { cleanup(); cleanup = null; }
  const content = document.getElementById('content');
  if (!content) return;
  document.querySelectorAll('.tabbar a').forEach((a) => {
    const sec = SECTIONS.find((s) => s.id === id);
    const active = a.dataset.id === id || (a.dataset.id === 'viac' && (!sec || !sec.nav));
    a.classList.toggle('active', active);
  });
  const sec = SECTIONS.find((s) => s.id === id);
  content.scrollTop = 0;
  window.scrollTo(0, 0);
  if (sec?.view) {
    localStorage.setItem('lastTab', id);
    content.replaceChildren();
    cleanup = sec.view.render(content, ctx) || null;
  } else if (sec) {
    content.replaceChildren(header(sec.id, sec.label), h('div', { class: 'empty' }, h('div', { class: 'empty-emoji' }, '🚧'), h('p', {}, 'Čoskoro. Na tejto sekcii sa ešte pracuje.')));
  } else if (id === 'nastavenia') {
    content.replaceChildren(settings());
  } else {
    content.replaceChildren(more());
  }
}

// Tajné: 5 rýchlych ťuknutí na ikonku pri nadpise otvorí počítadlo „spolu“.
function hideEgg(head) {
  spolu.secretTap(head.querySelector('.head-ico'), spolu.open);
  return head;
}

function more() {
  return h('div', {},
    hideEgg(header('viac', 'Viac')),
    h('div', { class: 'menu-grid' },
      ...SECTIONS.map((s) => h('a', { class: 'menu-tile' + (s.view ? '' : ' soon'), href: `#/${s.id}` },
        h('span', { class: 'menu-ico' }, icon(s.id, 28)), h('span', {}, s.label), !s.view && h('span', { class: 'badge' }, 'čoskoro'))),
      h('a', { class: 'menu-tile', href: '#/nastavenia' }, h('span', { class: 'menu-ico' }, icon('nastavenia', 28)), h('span', {}, 'Nastavenia'))));
}

function settings() {
  const nameInput = h('input', { class: 'input', value: ctx.me?.name || '', maxlength: 30 });
  return h('div', { class: 'stack' },
    header('nastavenia', 'Nastavenia'),
    h('section', { class: 'card stack' },
      h('h3', {}, 'Vzhľad (len na tomto zariadení)'),
      segmented('theme', [['auto', 'Podľa telefónu'], ['light', 'Svetlý'], ['dark', 'Tmavý']], getTheme(), setTheme)),
    h('section', { class: 'card stack' },
      h('h3', {}, 'Moje meno v appke'),
      h('form', { class: 'row', onsubmit: async (e) => { e.preventDefault(); const v = nameInput.value.trim(); if (v) { await setMyName(v); toast('Uložené'); } } },
        nameInput, h('button', { class: 'btn primary' }, 'Uložiť'))),
    h('section', { class: 'card stack' },
      h('h3', {}, 'Záloha'),
      h('p', { class: 'muted small' }, 'Stiahne všetky dáta, ktoré vidíš, do súboru.'),
      h('button', { class: 'btn', onclick: downloadExport }, '⬇️ Exportovať dáta')),
    h('section', { class: 'card stack' },
      h('p', { class: 'muted small' }, `Prihlásený ako ${ctx.user.email}`),
      h('button', { class: 'btn danger', onclick: logout }, 'Odhlásiť sa')),
    h('p', { class: 'muted small center' }, 'Údaje o filmoch poskytuje TMDB. Táto appka nie je schválená ani podporovaná TMDB.'));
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
  strip.unsub.forEach((u) => u()); strip.unsub = []; strip.el = null;
  if (unsubMem) { unsubMem(); unsubMem = null; }
  ctx.user = null;
  if (!user) return loginScreen();
  screen(h('div', { class: 'logo-big spin' }, '💞'));
  let ok;
  try { ok = await checkAccess(); } catch (e) { ok = true; } // offline: dôverujeme cache
  if (!ok) return noAccessScreen(user);
  setUid(user.uid);
  ctx.user = user;
  try { await ensureUser(user); } catch (e) { console.warn(e); }
  shell();
  let first = true;
  unsubUsers = watchUsers((users) => {
    ctx.people = users;
    ctx.me = users.find((u) => u.id === user.uid) || { id: user.uid, name: 'Ja' };
    ctx.partner = users.find((u) => u.id !== user.uid) || null;
    if (first) { first = false; route(); startStrip(); }
    drawStrip();
  });
});

