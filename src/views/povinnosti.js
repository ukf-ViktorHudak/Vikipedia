// Povinnosti doma – opakované úlohy, ktoré sa striedajú (alebo má každý svoje).
import { h, header, sheet, segmented, choice, confirmButton, empty, fill, toast, isoDate } from '../ui.js';
import { watch, add, update, remove } from '../data.js';
import { INTERVALS, choreDone, choreWho } from '../calc.js';
import { daysUntil, dueLabel, SOON_DAYS } from './todo.js';
import { monthKey } from './rande.js';

/** Označí povinnosť ako hotovú: nový termín, prípadne je na rade ten druhý. */
export async function markDone(ctx, c) {
  const people = [ctx.me?.id, ctx.partner?.id].filter(Boolean);
  await update('chores', c.id, choreDone(c, ctx.user.uid, people));
  add('choreLog', { choreId: c.id, title: c.title, by: ctx.user.uid, date: isoDate() });
  toast('Hotovo');
}

export function render(el, ctx) {
  let chores = [];
  let log = [];
  let filter = localStorage.getItem('choreFilter') || 'all';
  const stats = h('div');
  const list = h('div', { class: 'stack' });
  el.append(
    header('povinnosti', 'Povinnosti doma', h('button', { class: 'btn primary', onclick: () => edit(ctx) }, '+ Nová')),
    stats,
    segmented('f', [['all', 'Všetky'], ['mine', 'Moje']], filter, (v) => { filter = v; localStorage.setItem('choreFilter', v); draw(); }),
    list);

  const intervalText = (n) => INTERVALS.find(([d]) => d === n)?.[1] || `Každých ${n} dní`;

  const row = (c) => {
    const n = c.due ? daysUntil(c.due) : null;
    const state = n == null ? '' : n < 0 ? ' overdue' : n <= SOON_DAYS ? ' soon' : '';
    return h('div', { class: 'todo-row' + state },
      h('button', { class: 'todo-main', type: 'button', onclick: () => edit(ctx, c) },
        h('span', { class: 'todo-title' }, c.title),
        h('span', { class: 'todo-meta' },
          c.due && h('span', { class: 'pill due' }, dueLabel(c.due)),
          h('span', { class: 'pill who' }, c.mode === 'rotate' ? 'Na rade: ' : '', ctx.name(choreWho(c))),
          h('span', { class: 'pill' }, intervalText(c.every))),
        c.last && h('span', { class: 'small muted' }, `Naposledy: ${ctx.name(c.last.by)}, ${dueLabel(c.last.date)}`)),
      h('button', { class: 'btn small primary', onclick: () => markDone(ctx, c) }, '✓ Hotovo'));
  };

  const draw = () => {
    const shown = chores.filter((c) => filter === 'all' || choreWho(c) === ctx.user.uid || choreWho(c) === 'both')
      .sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999'));
    const group = (title, arr, cls = '') => arr.length ? h('section', { class: 'card ' + cls }, h('h3', { class: 'cat-title' }, title), ...arr.map(row)) : null;
    const overdue = shown.filter((c) => c.due && daysUntil(c.due) < 0);
    const soon = shown.filter((c) => c.due && daysUntil(c.due) >= 0 && daysUntil(c.due) <= SOON_DAYS);
    const later = shown.filter((c) => !c.due || daysUntil(c.due) > SOON_DAYS);
    fill(list, shown.length
      ? [group('Zmeškané', overdue, 'card-overdue'), group('Teraz', soon, 'card-soon'), group('Neskôr', later)]
      : empty('🧽', chores.length ? 'Teraz nemáš nič na práci.' : 'Pridaj prvú povinnosť, napr. vysávanie alebo smeti.'));

    // Kto koľko urobil tento mesiac
    const m = monthKey();
    const count = (id) => log.filter((l) => l.by === id && l.date?.startsWith(m)).length;
    const ppl = [ctx.me, ctx.partner].filter(Boolean);
    fill(stats, log.length ? h('div', { class: 'card row between' },
      h('span', { class: 'small muted' }, 'Tento mesiac'),
      h('div', { class: 'row' }, ...ppl.map((p) => h('span', { class: 'pill' }, `${p.name}: ${count(p.id)}×`)))) : null);
  };

  const u1 = watch('chores', (v) => { chores = v; draw(); });
  const u2 = watch('choreLog', (v) => { log = v; draw(); });
  const onVis = () => document.visibilityState === 'visible' && draw();
  document.addEventListener('visibilitychange', onVis);
  return () => { u1(); u2(); document.removeEventListener('visibilitychange', onVis); };
}

function edit(ctx, c) {
  const people = [ctx.me, ctx.partner].filter(Boolean);
  let mode = c?.mode || 'rotate';
  let every = c?.every || 7;
  let turn = c?.turn || ctx.user.uid;
  const title = h('input', { class: 'input', value: c?.title || '', placeholder: 'Napr. vysávanie, smeti, kúpeľňa', maxlength: 80, required: true });
  const custom = h('input', { class: 'input', type: 'number', min: 1, max: 365, inputmode: 'numeric', value: INTERVALS.some(([d]) => d === every) ? '' : every, placeholder: 'Vlastný počet dní' });
  const due = h('input', { class: 'input', type: 'date', value: c?.due || isoDate() });
  const turnBox = h('div', { class: 'field' });
  const drawTurn = () => fill(turnBox, mode === 'rotate' && [h('span', { class: 'small muted' }, 'Kto je na rade teraz'),
    segmented('turn', people.map((p) => [p.id, p.name]), turn, (v) => { turn = v; })]);
  drawTurn();
  const close = sheet(c ? 'Upraviť povinnosť' : 'Nová povinnosť', h('form', {
    class: 'stack',
    onsubmit: async (e) => {
      e.preventDefault();
      const n = parseInt(custom.value, 10);
      const data = { title: title.value.trim(), every: n > 0 ? Math.min(n, 365) : every, mode, due: due.value || null };
      if (mode === 'rotate') data.turn = turn;
      if (!data.title) return;
      close();
      if (c) await update('chores', c.id, data); else await add('chores', data);
    },
  },
  title,
  h('div', { class: 'field' }, h('span', { class: 'small muted' }, 'Ako často'),
    choice(INTERVALS, every, (v) => { every = v; custom.value = ''; }), custom),
  h('div', { class: 'field' }, h('span', { class: 'small muted' }, 'Kto to robí'),
    choice([['rotate', '🔄 Striedame sa'], ...people.map((p) => [p.id, `Vždy ${p.name}`]), ['both', 'Spolu']], mode, (v) => { mode = v; drawTurn(); })),
  turnBox,
  h('label', { class: 'field' }, h('span', { class: 'small muted' }, 'Najbližší termín'), due),
  h('button', { class: 'btn primary big' }, 'Uložiť'),
  c && confirmButton('Zmazať povinnosť', () => { close(); remove('chores', c.id); }, 'btn danger')));
  if (!c) setTimeout(() => title.focus(), 300);
}
