// To-do – úloha, termín, kto ju má urobiť. Zmeškané sú červené, blížiace sa oranžové.
import { h, header, sheet, segmented, confirmButton, privateToggle, empty, isoDate, fill } from '../ui.js';
import { watch, add, update, remove, removeMany } from '../data.js';

const DAY = 86400000;
export const SOON_DAYS = 2;

/** Počet dní od dneška do termínu (záporné = zmeškané). */
export function daysUntil(due, today = new Date()) {
  const [y, m, d] = due.split('-').map(Number);
  const t = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((new Date(y, m - 1, d) - t) / DAY);
}

export function dueLabel(due) {
  const n = daysUntil(due);
  if (n === 0) return 'dnes';
  if (n === 1) return 'zajtra';
  if (n === -1) return 'včera';
  if (n > 1 && n < 5) return `o ${n} dni`;
  if (n >= 5 && n < 7) return `o ${n} dní`;
  if (n < -1 && n > -7) return `pred ${-n} dňami`;
  const [y, m, d] = due.split('-').map(Number);
  return `${d}. ${m}.${y !== new Date().getFullYear() ? ' ' + y : ''}`;
}

export function render(el, ctx) {
  let todos = [];
  let filter = localStorage.getItem('todoFilter') || 'all';
  let showDone = false;
  const list = h('div', { class: 'stack' });
  el.append(
    header('todo', 'To-do', h('button', { class: 'btn primary', onclick: () => edit(ctx) }, '+ Nová')),
    segmented('f', [['all', 'Všetky'], ['mine', 'Moje']], filter, (v) => { filter = v; localStorage.setItem('todoFilter', v); draw(); }),
    list);

  const row = (t) => {
    const n = t.due ? daysUntil(t.due) : null;
    const state = t.done ? '' : n == null ? '' : n < 0 ? ' overdue' : n <= SOON_DAYS ? ' soon' : '';
    return h('div', { class: 'todo-row' + state + (t.done ? ' done' : '') },
      h('input', { type: 'checkbox', checked: !!t.done, 'aria-label': 'Hotovo', onchange: (e) => update('todos', t.id, { done: e.target.checked }) }),
      h('button', { class: 'todo-main', type: 'button', onclick: () => edit(ctx, t) },
        h('span', { class: 'todo-title' }, t.title, t.private ? ' 🔒' : ''),
        h('span', { class: 'todo-meta' },
          t.due && h('span', { class: 'pill due' }, '📅 ', dueLabel(t.due)),
          h('span', { class: 'pill' }, '👤 ', ctx.name(t.who || 'both')))));
  };

  const draw = () => {
    const mine = (t) => t.who === 'both' || t.who === ctx.user.uid || !t.who;
    const shown = todos.filter((t) => filter === 'all' || mine(t));
    const open = shown.filter((t) => !t.done)
      .sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999') || (a.createdAt?.seconds || 0) - (b.createdAt?.seconds || 0));
    const done = shown.filter((t) => t.done);
    const group = (title, arr, cls = '') => arr.length ? h('section', { class: 'card ' + cls }, h('h3', { class: 'cat-title' }, title), ...arr.map(row)) : null;
    const overdue = open.filter((t) => t.due && daysUntil(t.due) < 0);
    const soon = open.filter((t) => t.due && daysUntil(t.due) >= 0 && daysUntil(t.due) <= SOON_DAYS);
    const later = open.filter((t) => t.due && daysUntil(t.due) > SOON_DAYS);
    const nodate = open.filter((t) => !t.due);
    fill(list,
      ...(open.length ? [
        group('⏰ Zmeškané', overdue, 'card-overdue'),
        group('🔥 Čoskoro', soon, 'card-soon'),
        group('🗓️ Neskôr', later),
        group('📝 Bez termínu', nodate),
      ] : [empty('🎉', 'Všetko hotové!')]),
      done.length ? h('section', { class: 'card muted-card' },
        h('div', { class: 'row between' },
          h('button', { class: 'link-btn', onclick: () => { showDone = !showDone; draw(); } }, `${showDone ? '▾' : '▸'} Hotové (${done.length})`),
          confirmButton('Vymazať hotové', () => removeMany('todos', done.map((t) => t.id)), 'btn small')),
        ...(showDone ? done.map(row) : [])) : null);
  };

  const unsub = watch('todos', (v) => { todos = v; draw(); });
  // Prekresliť o polnoci / po návrate do appky, aby sedeli farby termínov.
  const onVis = () => document.visibilityState === 'visible' && draw();
  document.addEventListener('visibilitychange', onVis);
  return () => { unsub(); document.removeEventListener('visibilitychange', onVis); };
}

function edit(ctx, t) {
  let who = t?.who || 'both';
  let priv = t?.private || false;
  const title = h('input', { class: 'input', value: t?.title || '', placeholder: 'Čo treba urobiť?', maxlength: 120, required: true });
  const due = h('input', { class: 'input', type: 'date', value: t?.due || '' });
  const quick = h('div', { class: 'chips' },
    ...[['Dnes', 0], ['Zajtra', 1], ['O týždeň', 7]].map(([l, n]) => h('button', {
      type: 'button', class: 'chip', onclick: () => { due.value = isoDate(new Date(Date.now() + n * DAY)); },
    }, l)),
    h('button', { type: 'button', class: 'chip', onclick: () => { due.value = ''; } }, 'Bez termínu'));
  const canPrivate = !t || t.owner === ctx.user.uid;
  const close = sheet(t ? 'Upraviť úlohu' : 'Nová úloha', h('form', {
    class: 'stack',
    onsubmit: async (e) => {
      e.preventDefault();
      const data = { title: title.value.trim(), due: due.value || null, who, private: priv };
      if (!data.title) return;
      close();
      if (t) await update('todos', t.id, data); else await add('todos', { ...data, done: false });
    },
  },
  title,
  h('label', { class: 'field' }, h('span', { class: 'small muted' }, 'Termín'), due), quick,
  h('div', { class: 'field' }, h('span', { class: 'small muted' }, 'Kto to urobí'), segmented('who', ctx.whoOptions(), who, (v) => { who = v; })),
  canPrivate && privateToggle(priv, (v) => { priv = v; }),
  h('button', { class: 'btn primary big' }, 'Uložiť'),
  t && confirmButton('Zmazať úlohu', () => { close(); remove('todos', t.id); }, 'btn danger')));
  if (!t) setTimeout(() => title.focus(), 300);
}
