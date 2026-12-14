// Domov – prehľad na jednom mieste: čo je dnes dôležité a rýchle odkazy do sekcií.
import { h, fill, isoDate, sheet, toast } from '../ui.js';
import { icon } from '../icons.js';
import { watch, watchStatuses, watchWhere, update, setMyHome } from '../data.js';
import { nextTrip, countdown, choreWho, onThisDay, yearsAgo, balance, money } from '../calc.js';
import { daysUntil, dueLabel, SOON_DAYS } from './todo.js';
import { whoseTurn } from './filmy.js';
import { noteColors } from './odkazy.js';
import * as stav from './stav.js';
import * as rozhovor from './rozhovor.js';

// Widgety na Domove. Každý si zapne, vypne a zoradí svoje (uloží sa k jeho účtu).
// small = pol šírky (dve vedľa seba).
export const WIDGETS = [
  { id: 'stav', title: 'Stav dňa' },
  { id: 'pripomienky', title: 'Pripomienky' },
  { id: 'todo', title: 'Úlohy na dnes' },
  { id: 'nakup', title: 'Nákup', small: true },
  { id: 'filmy', title: 'Filmový večer', small: true },
  { id: 'odkazy', title: 'Na chladničke' },
  { id: 'vylety', title: 'Najbližší výlet', small: true },
  { id: 'vydavky', title: 'Výdavky', small: true },
  { id: 'povinnosti', title: 'Povinnosti' },
];
export const DEFAULT_HOME = ['stav', 'pripomienky', 'todo', 'nakup', 'filmy', 'odkazy'];

/** Platný zoznam widgetov: neznáme vyhodí, duplicity tiež. */
export function homeList(saved) {
  const known = new Set(WIDGETS.map((w) => w.id));
  if (!Array.isArray(saved)) return [...DEFAULT_HOME];
  return [...new Set(saved.filter((id) => known.has(id)))];
}

export function greeting(hour = new Date().getHours()) {
  if (hour < 5) return 'Dobrú noc';
  if (hour < 10) return 'Dobré ráno';
  if (hour < 18) return 'Ahoj';
  return 'Dobrý večer';
}

const DAYS = ['nedeľa', 'pondelok', 'utorok', 'streda', 'štvrtok', 'piatok', 'sobota'];
const MONTHS = ['januára', 'februára', 'marca', 'apríla', 'mája', 'júna', 'júla', 'augusta', 'septembra', 'októbra', 'novembra', 'decembra'];
const today = (d = new Date()) => `${DAYS[d.getDay()]} ${d.getDate()}. ${MONTHS[d.getMonth()]}`;

/** Karta s nadpisom a odkazom „Všetko“. */
const box = (id, title, link, ...body) => h('section', { class: 'card home-card' },
  h('a', { class: 'home-card-head', href: `#/${id}` },
    h('span', { class: 'home-ico' }, icon(id, 20)), h('h2', {}, title), h('span', { class: 'home-more' }, link, ' ›')),
  ...body);

const tile = (id, ...body) => h('a', { class: 'card home-tile', href: `#/${id}` }, h('span', { class: 'home-ico' }, icon(id, 20)), ...body);

export function render(el, ctx) {
  const s = { todos: [], shopping: [], movies: [], notes: [], statuses: [], agreements: null, trips: [], chores: [], memories: [], expenses: [] };
  let list = homeList(ctx.me?.home);
  const body = h('div', { class: 'stack' });
  el.append(body);

  // Jednotlivé widgety. Každý vráti prvok alebo null (keď nemá čo ukázať).
  const W = {
    stav() {
      const theirs = ctx.partner && s.statuses.find((x) => x.id === ctx.partner.id);
      if (!ctx.partner) return null;
      return stav.isToday(theirs)
        ? h('a', { class: 'home-pill', href: '#/stav' }, h('span', { class: 'strip-emoji' }, theirs.emoji),
          h('span', {}, h('b', {}, ctx.partner.name), ': ', theirs.text || stav.label(theirs.emoji)))
        : h('a', { class: 'home-pill muted-pill', href: '#/stav' }, icon('stav', 18), h('span', {}, `${ctx.partner.name} ešte nenastavil(a) stav dňa`));
    },
    pripomienky() {
      const iso = isoDate();
      const pills = [];
      if (s.agreements && !rozhovor.hasAgreement(s.agreements)) {
        pills.push(h('a', { class: 'home-pill accent', href: '#/rozhovor' }, icon('rozhovor', 18), h('span', {}, 'Mesačný rozhovor vás ešte čaká')));
      }
      const mine = s.chores.filter((c) => c.due && c.due <= iso && [ctx.user.uid, 'both'].includes(choreWho(c)));
      if (mine.length) {
        pills.push(h('a', { class: 'home-pill', href: '#/povinnosti' }, icon('povinnosti', 18), h('span', {},
          mine.length === 1 ? `Na rade si: ${mine[0].title}` : `Na rade si: ${mine.length} povinnosti`)));
      }
      const trip = nextTrip(s.trips);
      if (trip && Math.round((new Date(trip.from) - new Date(iso)) / 86400000) <= 30) {
        pills.push(h('a', { class: 'home-pill', href: '#/vylety' }, icon('vylety', 18), h('span', {}, `${trip.title}: ${countdown(trip)}`)));
      }
      const memory = onThisDay(s.memories)[0];
      if (memory) pills.push(h('a', { class: 'home-pill', href: '#/spomienky' }, icon('spomienky', 18), h('span', {}, `${yearsAgo(memory.date)}: ${memory.title}`)));
      return pills.length ? h('div', { class: 'home-pills' }, ...pills) : null;
    },
    todo() {
      const uid = ctx.user.uid;
      const mine = (t) => !t.who || t.who === 'both' || t.who === uid;
      const urgent = s.todos.filter((t) => !t.done && t.due && daysUntil(t.due) <= SOON_DAYS && mine(t))
        .sort((a, b) => a.due.localeCompare(b.due));
      const openCount = s.todos.filter((t) => !t.done).length;
      const row = (t) => h('label', { class: 'home-row' + (daysUntil(t.due) < 0 ? ' late' : '') },
        h('input', { type: 'checkbox', 'aria-label': 'Hotovo', onchange: () => update('todos', t.id, { done: true }) }),
        h('span', { class: 'grow' }, t.title),
        h('span', { class: 'pill due' }, dueLabel(t.due)));
      return box('todo', 'Na dnes', openCount ? `Všetky (${openCount})` : 'Otvoriť',
        urgent.length ? h('div', { class: 'home-list' }, ...urgent.slice(0, 4).map(row)) : h('p', { class: 'muted' }, 'Nič nehorí. Pekný deň!'),
        urgent.length > 4 ? h('p', { class: 'muted small' }, `a ďalšie: ${urgent.length - 4}`) : null);
    },
    nakup() {
      const n = s.shopping.filter((i) => !i.checked);
      return tile('nakup', h('strong', { class: 'home-big' }, String(n.length)),
        h('span', {}, n.length === 1 ? 'vec na kúpenie' : n.length >= 2 && n.length <= 4 ? 'veci na kúpenie' : 'vecí na kúpenie'),
        n.length ? h('span', { class: 'muted small ellipsis' }, n.slice(0, 3).map((i) => i.name).join(', ')) : null);
    },
    filmy() {
      const turn = whoseTurn(s.movies, [ctx.me, ctx.partner].filter(Boolean));
      const want = s.movies.filter((m) => m.status !== 'watched').length;
      return tile('filmy', h('strong', { class: 'home-big small-big' }, turn ? `Vyberá ${ctx.name(turn)}` : 'Filmový večer'),
        h('span', { class: 'muted small' }, `${want} na zozname`));
    },
    odkazy() {
      const notes = [...s.notes].sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0)).slice(0, 2);
      const colors = noteColors(notes.map((n) => n.id));
      return box('odkazy', 'Na chladničke', 'Všetky',
        notes.length ? h('div', { class: 'home-notes' }, ...notes.map((n, i) => h('a', { class: `note mini note-${colors[i]}`, href: '#/odkazy' },
          h('p', { class: 'note-text' }, n.text))))
          : h('p', { class: 'muted' }, 'Chladnička je prázdna.'));
    },
    vylety() {
      const trip = nextTrip(s.trips);
      return tile('vylety', h('strong', { class: 'home-big small-big' }, trip ? trip.title : 'Žiadny výlet'),
        h('span', { class: 'muted small' }, trip ? countdown(trip) : 'Naplánujte nejaký'));
    },
    vydavky() {
      const b = balance(s.expenses, ctx.user.uid);
      const p = ctx.partner?.name || 'Partner';
      return tile('vydavky', h('strong', { class: 'home-big small-big' }, b === 0 ? 'Ste vyrovnaní' : money(Math.abs(b))),
        h('span', { class: 'muted small' }, b === 0 ? 'Nikto nikomu nedlží' : b > 0 ? `${p} ti dlží` : `${p} má u teba`));
    },
    povinnosti() {
      const iso = isoDate();
      const due = s.chores.filter((c) => c.due && c.due <= iso).slice(0, 4);
      return box('povinnosti', 'Povinnosti', 'Všetky',
        due.length ? h('div', { class: 'home-list' }, ...due.map((c) => h('a', { class: 'home-row', href: '#/povinnosti' },
          h('span', { class: 'grow' }, c.title), h('span', { class: 'pill' }, ctx.name(choreWho(c))))))
          : h('p', { class: 'muted' }, 'Dnes nič netreba.'));
    },
  };

  const draw = () => {
    // Malé widgety idú do mriežky po dvoch, veľké cez celú šírku.
    const out = [];
    let pair = null;
    for (const id of list) {
      const w = WIDGETS.find((x) => x.id === id);
      const node = W[id]?.();
      if (!node) continue;
      if (w.small) {
        if (!pair) { pair = h('div', { class: 'home-grid' }); out.push(pair); }
        pair.append(node);
        if (pair.children.length === 2) pair = null;
      } else { pair = null; out.push(node); }
    }
    fill(body,
      h('header', { class: 'home-head' },
        h('p', { class: 'muted' }, today()),
        h('h1', {}, `${greeting()}, ${ctx.me?.name || ''}`)),
      ...out,
      !out.length && h('p', { class: 'muted center' }, 'Domov je prázdny. Pridaj si widgety.'),
      h('button', { class: 'btn home-edit', type: 'button', onclick: editHome }, 'Upraviť Domov'));
  };

  function editHome() {
    let tmp = [...list];
    const rows = h('div', { class: 'stack' });
    const drawRows = () => {
      const on = tmp.map((id) => WIDGETS.find((w) => w.id === id));
      const off = WIDGETS.filter((w) => !tmp.includes(w.id));
      const move = (i, d) => { const j = i + d; [tmp[i], tmp[j]] = [tmp[j], tmp[i]]; drawRows(); };
      rows.replaceChildren(
        h('p', { class: 'muted small' }, 'Zapni, čo chceš vidieť, a šípkami zmeň poradie. Platí len pre teba.'),
        ...on.map((w, i) => h('div', { class: 'widget-row on' },
          h('span', { class: 'home-ico' }, icon(w.id === 'pripomienky' ? 'rozhovor' : w.id, 18)),
          h('span', { class: 'grow' }, w.title),
          h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Vyššie', disabled: i === 0, onclick: () => move(i, -1) }, '↑'),
          h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Nižšie', disabled: i === on.length - 1, onclick: () => move(i, 1) }, '↓'),
          h('button', { type: 'button', class: 'btn small', onclick: () => { tmp = tmp.filter((x) => x !== w.id); drawRows(); } }, 'Skryť'))),
        off.length ? h('h3', { class: 'menu-group-title' }, 'Skryté') : null,
        ...off.map((w) => h('div', { class: 'widget-row' },
          h('span', { class: 'home-ico' }, icon(w.id === 'pripomienky' ? 'rozhovor' : w.id, 18)),
          h('span', { class: 'grow' }, w.title),
          h('button', { type: 'button', class: 'btn small primary-soft', onclick: () => { tmp.push(w.id); drawRows(); } }, '+ Pridať'))),
        h('button', { type: 'button', class: 'btn primary big', onclick: async () => {
          list = tmp; draw(); close();
          try { await setMyHome(list); } catch (e) { toast('Nepodarilo sa uložiť'); }
        } }, 'Uložiť'),
        h('button', { type: 'button', class: 'link-btn center', onclick: () => { tmp = [...DEFAULT_HOME]; drawRows(); } }, 'Obnoviť pôvodné'));
    };
    drawRows();
    const close = sheet('Upraviť Domov', rows);
  }

  const set = (k) => (v) => { s[k] = v; draw(); };
  const unsub = [
    watch('todos', set('todos')), watch('shopping', set('shopping')), watch('movies', set('movies')),
    watch('notes', set('notes')), watchStatuses(set('statuses')), watch('agreements', set('agreements')),
    watch('trips', set('trips')), watch('chores', set('chores')), watch('expenses', set('expenses')),
    watchWhere('memories', 'md', isoDate().slice(5), set('memories')),
  ];
  const onVis = () => document.visibilityState === 'visible' && draw();
  document.addEventListener('visibilitychange', onVis);
  return () => { unsub.forEach((u) => u()); document.removeEventListener('visibilitychange', onVis); };
}
