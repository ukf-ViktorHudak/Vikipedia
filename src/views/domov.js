// Domov – prehľad na jednom mieste: čo je dnes dôležité a rýchle odkazy do sekcií.
import { h, fill, isoDate, sheet, toast } from '../ui.js';
import { icon } from '../icons.js';
import { watch, watchStatuses, watchWhere, setMyHome } from '../data.js';
import { nextTrip, countdown, choreWho, onThisDay, yearsAgo, balance, money, plural } from '../calc.js';
import { face, hop } from '../faces.js';
import { daysUntil, dueTag, setDone, SOON_DAYS } from './todo.js';
import { markDone } from './povinnosti.js';
import { whoseTurn, rateNudge } from './filmy.js';
import { noteColors, tilt } from './odkazy.js';
import * as stav from './stav.js';
import * as rozhovor from './rozhovor.js';

// Widgety na Domove. Každý si zapne, vypne a zoradí svoje (uloží sa k jeho účtu).
// small = pol šírky (dve vedľa seba).
export const WIDGETS = [
  { id: 'stav', title: 'Naše tváre' },
  { id: 'todo', title: 'Dnes ťa čaká' },
  { id: 'pripomienky', title: 'Pripomienky' },
  { id: 'nakup', title: 'Nákup', small: true },
  { id: 'filmy', title: 'Filmy', small: true },
  { id: 'odkazy', title: 'Na chladničke' },
  { id: 'vylety', title: 'Najbližší výlet', small: true },
  { id: 'vydavky', title: 'Výdavky', small: true },
  { id: 'rande', title: 'Najbližšie rande' },
  { id: 'povinnosti', title: 'Povinnosti oboch' },
];
export const DEFAULT_HOME = ['stav', 'todo', 'nakup', 'vylety', 'filmy', 'rande', 'pripomienky', 'odkazy'];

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

/** Farebný blok, ktorý vedie do sekcie. */
const block = (id, cls, ...body) => h('a', { class: 'block ' + cls, href: `#/${id}` }, ...body);
const pill = (id, text) => h('a', { class: 'home-pill', href: `#/${id}` }, icon(id, 20), h('span', {}, text));
const WEEKDAYS = ['v nedeľu', 'v pondelok', 'v utorok', 'v stredu', 'vo štvrtok', 'v piatok', 'v sobotu'];

export function render(el, ctx) {
  const s = { todos: [], shopping: [], movies: [], notes: [], statuses: [], agreements: null, trips: [], chores: [], memories: [], expenses: [], dates: [] };
  // Čo sa už načítalo. Dovtedy netvrdíme, že „nič nemáš“.
  const loaded = new Set();
  const has = (...keys) => keys.every((k) => loaded.has(k));
  let list = homeList(ctx.me?.home);
  const hero = h('div');
  const body = h('div', { class: 'stack' });
  el.append(hero, h('div', { class: 'panel' }, body));

  const uid = ctx.user.uid;
  const isMine = (who) => !who || who === 'both' || who === uid;

  // Horné pole s tvárami. Moja je vľavo a dá sa na ňu ťuknúť.
  const drawHero = () => {
    const on = list.includes('stav');
    const status = (p) => { const x = s.statuses.find((v) => v.id === p?.id); return stav.isToday(x) ? x : null; };
    const mine = status(ctx.me);
    const theirs = status(ctx.partner);
    const openMood = () => stav.moodSheet(ctx, s.statuses, () => hop(uid, hero));
    fill(hero, h('header', { class: 'hero' + (on ? '' : ' small-hero') },
      h('p', {}, today()),
      h('h1', {}, `${greeting()}, ${ctx.me?.name || ''}`),
      on && h('div', { class: 'hero-faces' },
        h('button', { type: 'button', class: 'hero-who', 'aria-label': 'Nastaviť môj stav dňa', onclick: openMood },
          h('span', { class: 'bubble' }, mine ? (mine.text || stav.label(mine.emoji)) : 'Ako sa dnes máš?'), face(uid, 150)),
        ctx.partner && h('a', { class: 'hero-who', href: '#/stav', 'aria-label': `Stav dňa: ${ctx.partner.name}` },
          theirs ? h('span', { class: 'bubble' }, theirs.text || stav.label(theirs.emoji)) : has('statuses') && h('span', { class: 'bubble quiet' }, `${ctx.partner.name} zatiaľ bez nálady`),
          face(ctx.partner.id, 150)))));
  };

  // Jednotlivé widgety. Každý vráti prvok alebo null (keď nemá čo ukázať).
  const W = {
    stav: () => null, // tváre sú v hornom poli
    pripomienky() {
      const pills = [];
      if (s.agreements && !rozhovor.hasAgreement(s.agreements)) pills.push(pill('rozhovor', 'Mesačný rozhovor vás ešte čaká'));
      const trip = nextTrip(s.trips);
      if (trip && !list.includes('vylety') && Math.round((new Date(trip.from) - new Date(isoDate())) / 86400000) <= 30) pills.push(pill('vylety', `${trip.title}: ${countdown(trip)}`));
      const memory = onThisDay(s.memories)[0];
      if (memory) pills.push(pill('spomienky', `${yearsAgo(memory.date)}: ${memory.title}`));
      return pills.length ? h('div', { class: 'home-pills' }, ...pills) : null;
    },
    todo() {
      const iso = isoDate();
      const byDue = (a, b) => a.due.localeCompare(b.due);
      const near = s.todos.filter((t) => !t.done && t.due && daysUntil(t.due) <= SOON_DAYS && isMine(t.who)).sort(byDue);
      const now = near.filter((t) => daysUntil(t.due) <= 0);
      const soon = near.filter((t) => daysUntil(t.due) > 0);
      const chores = s.chores.filter((c) => c.due && c.due <= iso && isMine(choreWho(c))).sort(byDue);
      const n = now.length + chores.length;
      const row = (x, note, onCheck, href) => h('div', { class: 'todo-row' },
        h('input', { type: 'checkbox', 'aria-label': `Hotovo: ${x.title}`, onchange: () => { hop(uid, hero); onCheck(); } }),
        h('a', { class: 'todo-main', href }, h('span', { class: 'todo-title' }, x.title), h('span', { class: 'todo-meta' }, note)));
      const todoRow = (t) => row(t, dueTag(t.due), () => setDone(t, true), '#/todo');
      return h('section', {},
        h('h2', { class: 'home-title' }, n ? `Dnes ťa ${plural(n, ['čaká', 'čakajú', 'čaká'])} ${n} ${plural(n, ['vec', 'veci', 'vecí'])}` : has('todos', 'chores') ? 'Na dnes nič nemáš' : 'Dnes'),
        ...now.map(todoRow),
        ...chores.map((c) => row(c, [c.due < iso ? dueTag(c.due) : null, h('span', {}, 'povinnosť doma')], () => markDone(ctx, c), '#/povinnosti')),
        soon.length ? h('h3', { class: 'group-title' }, 'Čoskoro') : null,
        ...soon.map(todoRow));
    },
    nakup(tall) {
      const items = s.shopping.filter((i) => !i.checked);
      const max = tall ? 5 : 2;
      return block('nakup', tall ? 'tall' : '', h('h2', {}, 'Nákup'),
        items.length ? h('ul', {}, ...items.slice(0, max).map((i) => h('li', { class: 'ellipsis' }, i.name))) : null,
        h('span', { class: 'low' }, !items.length ? (has('shopping') ? 'Nič netreba' : '') : items.length > max ? `a ešte ${items.length - max}` : ''));
    },
    filmy() {
      const turn = whoseTurn(s.movies, [ctx.me, ctx.partner].filter(Boolean));
      const want = s.movies.filter((m) => m.status !== 'watched').length;
      return block('filmy', '', h('h2', {}, turn ? `Film vyberá ${ctx.name(turn)}` : 'Filmy'),
        turn ? h('span', { class: 'corner' }, face(turn, 84)) : has('movies') && h('span', { class: 'low' }, `${want} na zozname`));
    },
    odkazy() {
      const notes = [...s.notes].sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0)).slice(0, 2);
      const colors = noteColors(notes.map((n) => n.id));
      return h('section', {},
        h('div', { class: 'row between' }, h('h2', { class: 'home-title' }, 'Na chladničke'), h('a', { class: 'more', href: '#/odkazy' }, 'Všetky')),
        notes.length ? h('div', { class: 'notes-grid' }, ...notes.map((n, i) => h('a', { class: `note note-${colors[i]}`, style: `--tilt: ${tilt(n.id)}deg`, href: '#/odkazy' },
          h('p', { class: 'note-text' }, n.text), h('footer', {}, face(n.owner, 30)))))
          : has('notes') && h('p', { class: 'muted' }, 'Chladnička je prázdna.'));
    },
    vylety() {
      const trip = nextTrip(s.trips);
      const n = trip && daysUntil(trip.from);
      return block('vylety', '', h('h2', {}, trip ? trip.title : 'Výlety'),
        n > 0 ? [h('strong', { class: 'big' }, String(n)), h('span', { class: 'small' }, `${plural(n, ['deň', 'dni', 'dní'])} do odchodu`)]
          : h('span', { class: 'low' }, trip ? 'Práve ste na ceste' : has('trips') ? 'Naplánujte nejaký' : ''));
    },
    vydavky() {
      const b = balance(s.expenses, uid);
      const p = ctx.partner?.name || 'Partner';
      return block('vydavky', '', h('h2', {}, 'Výdavky'),
        has('expenses') && h('strong', { class: 'big mid' }, b === 0 ? '0 €' : money(Math.abs(b))),
        has('expenses') && h('span', { class: 'small' }, b === 0 ? 'ste vyrovnaní' : b > 0 ? `ti dlží ${p}` : `má u teba ${p}`));
    },
    rande() {
      const d = s.dates.filter((x) => x.plannedFor && x.plannedFor >= isoDate()).sort((a, b) => a.plannedFor.localeCompare(b.plannedFor))[0];
      if (!d) return null;
      const n = daysUntil(d.plannedFor);
      const [y, m, day] = d.plannedFor.split('-').map(Number);
      const when = n === 0 ? 'dnes' : n === 1 ? 'zajtra' : n < 7 ? WEEKDAYS[new Date(y, m - 1, day).getDay()] : `${day}. ${m}.`;
      return block('rande', 'wide', h('h2', {}, d.title), h('span', { class: 'low' }, `Rande ${when}${d.note ? `. ${d.note}` : ''}`));
    },
    povinnosti() {
      const due = s.chores.filter((c) => c.due && c.due <= isoDate()).slice(0, 4);
      return h('section', {},
        h('div', { class: 'row between' }, h('h2', { class: 'home-title' }, 'Povinnosti'), h('a', { class: 'more', href: '#/povinnosti' }, 'Všetky')),
        due.length ? due.map((c) => h('a', { class: 'home-row', href: '#/povinnosti' }, h('span', { class: 'grow' }, c.title), face(choreWho(c), 30)))
          : has('chores') && h('p', { class: 'muted' }, 'Dnes nič netreba.'));
    },
  };

  /** Skupina malých blokov po dvoch. Pri nepárnom počte je Nákup vysoký, inak je posledný blok cez celú šírku. */
  const grid = (ids) => {
    const odd = ids.length % 2 === 1;
    const tall = odd && ids.length > 1 && ids.includes('nakup');
    const nodes = ids.map((id) => W[id](id === 'nakup' && tall));
    if (odd && !tall) nodes[nodes.length - 1].classList.add('wide');
    return h('div', { class: 'home-grid' }, ...nodes);
  };

  const draw = () => {
    const out = [];
    let small = [];
    const flush = () => { if (small.length) out.push(grid(small)); small = []; };
    for (const id of list) {
      if (WIDGETS.find((x) => x.id === id).small) { small.push(id); continue; }
      const node = W[id]();
      if (node) { flush(); out.push(node); }
    }
    flush();
    drawHero();
    fill(body, rateNudge(ctx, s.movies), ...out,
      !out.length && h('p', { class: 'muted center' }, 'Domov je prázdny. Pridaj si widgety.'),
      h('button', { class: 'btn big', type: 'button', onclick: editHome }, 'Upraviť Domov'));
  };

  function editHome() {
    let tmp = [...list];
    const rows = h('div', { class: 'stack' });
    const drawRows = () => {
      const on = tmp.map((id) => WIDGETS.find((w) => w.id === id));
      const off = WIDGETS.filter((w) => !tmp.includes(w.id));
      const move = (i, d) => { const j = i + d; [tmp[i], tmp[j]] = [tmp[j], tmp[i]]; rows.dataset.keep = '1'; drawRows(); };
      rows.replaceChildren(
        h('p', { class: 'muted small' }, 'Zapni, čo chceš vidieť, a šípkami zmeň poradie. Platí len pre teba.'),
        ...on.map((w, i) => h('div', { class: 'widget-row on' },
          h('span', { class: 'home-ico' }, icon(w.id === 'pripomienky' ? 'rozhovor' : w.id, 18)),
          h('span', { class: 'grow' }, w.title),
          h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Vyššie', disabled: i === 0, onclick: () => move(i, -1) }, '↑'),
          h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Nižšie', disabled: i === on.length - 1, onclick: () => move(i, 1) }, '↓'),
          h('button', { type: 'button', class: 'btn small', onclick: () => { tmp = tmp.filter((x) => x !== w.id); rows.dataset.keep = '1'; drawRows(); } }, 'Skryť'))),
        off.length ? h('h3', { class: 'group-title' }, 'Skryté') : null,
        ...off.map((w) => h('div', { class: 'widget-row' },
          h('span', { class: 'home-ico' }, icon(w.id === 'pripomienky' ? 'rozhovor' : w.id, 18)),
          h('span', { class: 'grow' }, w.title),
          h('button', { type: 'button', class: 'btn small primary-soft', onclick: () => { tmp.push(w.id); rows.dataset.keep = '1'; drawRows(); } }, '+ Pridať'))),
        h('button', { type: 'button', class: 'btn primary big', onclick: async () => {
          list = tmp; draw(); close();
          try { await setMyHome(list); } catch (e) { toast('Nepodarilo sa uložiť'); }
        } }, 'Uložiť'),
        h('button', { type: 'button', class: 'link-btn center', onclick: () => { tmp = [...DEFAULT_HOME]; drawRows(); } }, 'Obnoviť pôvodné'));
    };
    drawRows();
    const close = sheet('Upraviť Domov', rows);
  }

  draw(); // hneď, kým sa načítajú dáta
  const set = (k) => (v) => { s[k] = v; loaded.add(k); draw(); };
  const unsub = [
    watch('todos', set('todos')), watch('shopping', set('shopping')), watch('movies', set('movies')),
    watch('notes', set('notes')), watchStatuses(set('statuses')), watch('agreements', set('agreements')),
    watch('trips', set('trips')), watch('chores', set('chores')), watch('expenses', set('expenses')), watch('dates', set('dates')),
    watchWhere('memories', 'md', isoDate().slice(5), set('memories')),
  ];
  const onVis = () => document.visibilityState === 'visible' && draw();
  document.addEventListener('visibilitychange', onVis);
  return () => { unsub.forEach((u) => u()); document.removeEventListener('visibilitychange', onVis); };
}
