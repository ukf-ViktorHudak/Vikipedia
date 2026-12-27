// Povinnosti doma – opakované úlohy, ktoré sa striedajú (alebo má každý svoje).
import { h, header, sheet, segmented, choice, confirmButton, empty, fill, toast, isoDate } from '../ui.js';
import { watch, add, update, remove } from '../data.js';
import { INTERVALS, choreDone, choreWho } from '../calc.js';
import { daysUntil, dueTag, SOON_DAYS } from './todo.js';
import { face, facePicker, hop } from '../faces.js';
import { monthKey } from './rande.js';
import { swipe, removeUndo } from '../swipe.js';

/** Označí povinnosť ako hotovú: nový termín, prípadne je na rade ten druhý. */
export async function markDone(ctx, c) {
  const people = [ctx.me?.id, ctx.partner?.id].filter(Boolean);
  const before = { due: c.due ?? null, last: c.last ?? null, ...(c.mode === 'rotate' ? { turn: c.turn ?? null } : {}) };
  const log = add('choreLog', { choreId: c.id, title: c.title, by: ctx.user.uid, date: isoDate() });
  toast('Hotovo', async () => {
    update('chores', c.id, before);
    remove('choreLog', (await log).id);
  });
  await update('chores', c.id, choreDone(c, ctx.user.uid, people));
}

export function render(el, ctx) {
  let chores = [];
  let loaded = false;
  let log = [];
  let filter = localStorage.getItem('choreFilter') || 'all';
  const stats = h('div');
  const list = h('div', { class: 'stack cols' });
  el.append(
    header('povinnosti', 'Povinnosti', h('button', { class: 'btn primary', onclick: () => edit(ctx) }, '+ Nová'), stats,
      segmented('f', [['all', 'Všetky'], ['mine', 'Moje']], filter, (v) => { filter = v; localStorage.setItem('choreFilter', v); draw(); })),
    list);

  const intervalText = (n) => INTERVALS.find(([d]) => d === n)?.[1] || `Každých ${n} dní`;

  const row = (c) => swipe(h('div', { class: 'todo-row' },
    h('input', { type: 'checkbox', 'aria-label': `Hotovo: ${c.title}`, onchange: () => { hop(ctx.user.uid, stats); markDone(ctx, c); } }),
    h('button', { class: 'todo-main', type: 'button', onclick: () => edit(ctx, c) },
      h('span', { class: 'todo-title' }, c.title),
      h('span', { class: 'todo-meta' }, c.due && c.due !== isoDate() && dueTag(c.due),
        h('span', {}, `${intervalText(c.every).toLowerCase()}${c.mode === 'rotate' ? ', striedate sa' : ''}`))),
    face(choreWho(c), 32)), () => removeUndo('chores', c.id, 'Povinnosť zmazaná'));

  const draw = () => {
    const shown = chores.filter((c) => filter === 'all' || choreWho(c) === ctx.user.uid || choreWho(c) === 'both')
      .sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999'));
    const group = (title, arr) => arr.length ? h('section', {}, h('h2', { class: 'group-title' }, title), ...arr.map(row)) : null;
    const now = shown.filter((c) => c.due && daysUntil(c.due) <= 0);
    const soon = shown.filter((c) => c.due && daysUntil(c.due) > 0 && daysUntil(c.due) <= SOON_DAYS);
    const later = shown.filter((c) => !c.due || daysUntil(c.due) > SOON_DAYS);
    fill(list, shown.length
      ? [group('Dnes', now), group('Čoskoro', soon), group('Neskôr', later)]
      : loaded && empty(chores.length ? 'Teraz nemáš nič na práci.' : 'Pridaj prvú povinnosť, napríklad vysávanie alebo smeti.'));

    // Kto koľko urobil tento mesiac
    const m = monthKey();
    const count = (id) => log.filter((l) => l.by === id && l.date?.startsWith(m)).length;
    const ppl = [ctx.me, ctx.partner].filter(Boolean);
    if (stats.childElementCount !== ppl.length) fill(stats, h('p', { class: 'sub' }, 'Hotové tento mesiac'), h('div', { class: 'score' }, ...ppl.map((p) => h('div', {}, face(p.id, 58), h('strong', {}, '0'), h('span', { class: 'sr' }, p.name)))));
    stats.querySelectorAll('.score strong').forEach((x, i) => { x.textContent = count(ppl[i].id); });
  };

  const u1 = watch('chores', (v) => { chores = v; loaded = true; draw(); });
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
    facePicker(people.map((p) => [p.id, p.name]), turn, (v) => { turn = v; })]);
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
    choice([['rotate', 'Striedame sa'], ...people.map((p) => [p.id, `Vždy ${p.name}`]), ['both', 'Spolu']], mode, (v) => { mode = v; drawTurn(); })),
  turnBox,
  h('label', { class: 'field' }, h('span', { class: 'small muted' }, 'Najbližší termín'), due),
  h('button', { class: 'btn primary big' }, 'Uložiť'),
  c && confirmButton('Zmazať povinnosť', () => { close(); remove('chores', c.id); }, 'btn danger')));
  if (!c) setTimeout(() => title.focus(), 300);
}
