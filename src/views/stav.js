// Stav dňa – každý si nastaví náladu (emoji + krátka veta). Platí len dnes.
import { h, header, confirmButton, fill, isoDate } from '../ui.js';
import { watchStatuses, setMyStatus, clearMyStatus } from '../data.js';

export const MOODS = [
  ['😄', 'Super'], ['🙂', 'Dobre'], ['😐', 'Nič moc'], ['😴', 'Unavený/á'],
  ['😔', 'Smutno'], ['😤', 'Nervózny/a'], ['🤒', 'Chorý/á'], ['🥰', 'Zamilovane'],
];

/** Stav platí iba v deň, keď bol nastavený. */
export const isToday = (s, today = isoDate()) => !!s && s.date === today;

export function render(el, ctx) {
  let statuses = [];
  const body = h('div', { class: 'stack' });
  // Pole na vetu sa vytvorí raz, aby sa rozpísaný text nezmazal, keď druhý zmení stav.
  const text = h('input', { class: 'input', maxlength: 80, placeholder: 'Krátka veta (nepovinné)' });
  let filled = false;
  el.append(header('stav', 'Stav dňa'), body);

  const draw = () => {
    const mine = statuses.find((s) => s.id === ctx.user.uid);
    const theirs = ctx.partner && statuses.find((s) => s.id === ctx.partner.id);
    const my = isToday(mine) ? mine : null;
    if (!filled) { text.value = my?.text || ''; filled = true; }
    const save = (emoji) => setMyStatus({ emoji, text: text.value.trim(), date: isoDate() });
    fill(body,
      ctx.partner && h('section', { class: 'card status-card' },
        h('div', { class: 'status-emoji' }, isToday(theirs) ? theirs.emoji : '❔'),
        h('div', { class: 'grow' },
          h('div', { class: 'strong' }, ctx.partner.name),
          h('div', { class: 'muted' }, isToday(theirs) ? (theirs.text || label(theirs.emoji)) : 'Dnes ešte nič nenastavil(a).'))),
      h('section', { class: 'card stack' },
        h('h3', {}, 'Ako sa dnes máš?'),
        h('div', { class: 'mood-grid' }, MOODS.map(([e, l]) => h('button', {
          type: 'button', class: 'mood' + (my?.emoji === e ? ' on' : ''), onclick: () => save(e),
        }, h('span', { class: 'mood-emoji' }, e), h('span', { class: 'small' }, l)))),
        text,
        my && h('div', { class: 'row between' },
          h('button', { class: 'btn small', onclick: () => save(my.emoji) }, 'Uložiť vetu'),
          confirmButton('Zrušiť môj stav', clearMyStatus, 'btn small')),
        h('p', { class: 'small muted' }, 'Stav platí len dnes. O polnoci zmizne sám.')));
  };

  const unsub = watchStatuses((v) => { statuses = v; draw(); });
  const onVis = () => document.visibilityState === 'visible' && draw();
  document.addEventListener('visibilitychange', onVis);
  return () => { unsub(); document.removeEventListener('visibilitychange', onVis); };
}

export const label = (emoji) => MOODS.find(([e]) => e === emoji)?.[1] || '';
