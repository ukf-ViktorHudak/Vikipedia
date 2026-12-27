// Viac – všetky sekcie, ktoré nie sú v spodnej lište. Každý blok rovno povie, čo je v ňom nové.
import { h, header, fill, isoDate } from '../ui.js';
import { icon } from '../icons.js';
import { watch, watchSetting, watchStatuses } from '../data.js';
import { nextTrip, countdown, choreWho, balance, money, plural, unrated } from '../calc.js';
import { whoseTurn } from './filmy.js';
import { countByMonth, monthKey } from './rande.js';
import { hasAgreement } from './rozhovor.js';
import { isToday, label } from './stav.js';
import * as spolu from './spolu.js';

const count = (n, forms) => `${n} ${plural(n, forms)}`;
// Čo treba načítať pre ktorú sekciu. Sleduje sa len to, čo je naozaj na obrazovke.
const NEEDS = {
  filmy: ['movies'], vylety: ['trips'], wishlist: ['wishes'], rande: ['dateLog', 'goal'], rozhovor: ['agreements'], stav: ['statuses'],
  povinnosti: ['chores'], vydavky: ['expenses'], odkazy: ['notes'], todo: ['todos'], nakup: ['shopping'], spomienky: [],
};

/** Jedna krátka veta pre každú sekciu z údajov s. */
function line(id, s, ctx) {
  const uid = ctx.user.uid;
  const partner = ctx.partner?.name || 'Partner';
  switch (id) {
    case 'filmy': {
      const n = unrated(s.movies, uid).length;
      if (n) return `Ohodnoť ${count(n, ['titul', 'tituly', 'titulov'])}`;
      const turn = whoseTurn(s.movies, [ctx.me, ctx.partner].filter(Boolean));
      return turn ? `Vyberá ${ctx.name(turn)}` : `${s.movies.filter((m) => m.status !== 'watched').length} na zozname`;
    }
    case 'vylety': { const t = nextTrip(s.trips); return t ? `${t.title}, ${countdown(t)}` : 'Naplánujte nejaký'; }
    case 'wishlist': { const n = s.wishes.filter((w) => w.owner !== uid && !w.received).length; return n ? `${partner} má ${count(n, ['želanie', 'želania', 'želaní'])}` : 'Čo by ťa potešilo?'; }
    case 'rande': { const n = countByMonth(s.dateLog)[monthKey()] || 0; return `${n}${s.goal.goal ? ` z ${s.goal.goal}` : ''} tento mesiac`; }
    case 'rozhovor': return hasAgreement(s.agreements) ? 'Tento mesiac hotový' : 'Tento mesiac vás čaká';
    case 'stav': { const x = s.statuses.find((v) => v.id === ctx.partner?.id); return isToday(x) ? `${partner}: ${label(x.emoji).toLowerCase()}` : 'Ako sa dnes máš?'; }
    case 'povinnosti': {
      const mine = s.chores.filter((c) => c.due && c.due <= isoDate() && [uid, 'both'].includes(choreWho(c)));
      return !mine.length ? 'Dnes nič' : mine.length === 1 ? `Dnes ${mine[0].title.toLowerCase()}` : `Dnes ${count(mine.length, ['vec', 'veci', 'vecí'])}`;
    }
    case 'vydavky': { const b = balance(s.expenses, uid); return b === 0 ? 'Ste vyrovnaní' : `${b > 0 ? `${partner} ti dlží` : `${partner} má u teba`} ${money(Math.abs(b)).replace(' €', '\u00a0€')}`; }
    case 'odkazy': return s.notes.length ? count(s.notes.length, ['lístok', 'lístky', 'lístkov']) : 'Chladnička je prázdna';
    case 'todo': return count(s.todos.filter((t) => !t.done).length, ['úloha', 'úlohy', 'úloh']);
    case 'nakup': { const n = s.shopping.filter((i) => !i.checked).length; return n ? count(n, ['vec', 'veci', 'vecí']) : 'Nič netreba'; }
    default: return 'Fotky a zážitky';
  }
}

export function render(el, ctx, sections) {
  const s = {};
  const lines = new Map(sections.map((x) => [x.id, h('span', {})]));
  const head = header('viac', 'Viac');
  // Tajné: 5 rýchlych ťuknutí na nadpis otvorí počítadlo „spolu“.
  spolu.secretTap(head.querySelector('h1'), spolu.open);
  const group = (g) => {
    const items = sections.filter((x) => x.group === g);
    return h('section', { class: 'menu-group' },
      h('h2', { class: 'group-title' }, g),
      h('div', { class: 'home-grid' }, ...items.map((x, i) => h('a', {
        class: 'block' + (items.length % 2 && i === items.length - 1 ? ' wide' : ''), href: `#/${x.id}`, style: `--k: var(--s-${x.id})`,
      }, h('div', { class: 'row between' }, h('h3', {}, x.label), icon(x.id, 24)), h('span', { class: 'low' }, lines.get(x.id))))));
  };
  el.append(head, ...[...new Set(sections.map((x) => x.group))].map(group),
    h('a', { class: 'btn big', href: '#/nastavenia' }, icon('nastavenia', 22), 'Nastavenia'));

  const draw = () => lines.forEach((span, id) => { if (NEEDS[id].every((k) => s[k])) fill(span, line(id, s, ctx)); });
  draw();
  const set = (k) => (v) => { s[k] = v; draw(); };
  const unsub = [...new Set(sections.flatMap((x) => NEEDS[x.id]))].map((k) => (
    k === 'goal' ? watchSetting('dates', set(k)) : k === 'statuses' ? watchStatuses(set(k)) : watch(k, set(k))));
  return () => unsub.forEach((u) => u());
}
