// To-do – úloha, termín, kto ju má urobiť. Zmeškané sú červené, blížiace sa oranžové.
// Úlohy sa dajú triediť do priečinkov: vlastné (Domov, Práca…) a výlety (každý výlet má svoj priečinok).
import { h, header, sheet, segmented, confirmButton, privateToggle, empty, isoDate, fill, choice, toast } from '../ui.js';
import { watch, add, update, remove, removeMany, watchSetting, saveSetting } from '../data.js';
import { todoFolder, folderChips } from '../calc.js';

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

/** Názvy vlastných priečinkov: uložené v nastaveniach + tie, ktoré majú úlohy (ak by niekto priečinok zmazal). */
export const ownFolders = (saved, todos) => [...new Set([...saved, ...todos.map((t) => t.folder).filter(Boolean)])];

/** Názov priečinka podľa kľúča ('f:Domov' → 'Domov', 't:id' → '✈️ Japonsko'). */
export function folderName(key, trips) {
  if (!key) return null;
  if (key.startsWith('f:')) return key.slice(2);
  const t = trips.find((x) => x.id === key.slice(2));
  return t ? '✈️ ' + t.title : null;
}

/** Jeden riadok úlohy. opts.trips = výlety (na menovku priečinka), opts.showFolder = ukázať menovku. */
export function todoRow(t, ctx, opts = {}) {
  const n = t.due ? daysUntil(t.due) : null;
  const state = t.done ? '' : n == null ? '' : n < 0 ? ' overdue' : n <= SOON_DAYS ? ' soon' : '';
  const folder = opts.showFolder && folderName(todoFolder(t, opts.trips || []), opts.trips || []);
  return h('div', { class: 'todo-row' + state + (t.done ? ' done' : '') },
    h('input', { type: 'checkbox', checked: !!t.done, 'aria-label': 'Hotovo', onchange: (e) => update('todos', t.id, { done: e.target.checked }) }),
    h('button', { class: 'todo-main', type: 'button', onclick: () => opts.onEdit?.(t) },
      h('span', { class: 'todo-title' }, t.title, t.private ? ' 🔒' : ''),
      h('span', { class: 'todo-meta' },
        t.due && h('span', { class: 'pill due' }, dueLabel(t.due)),
        h('span', { class: 'pill who' }, ctx.name(t.who || 'both')),
        folder && h('span', { class: 'pill folder' }, folder))));
}

/** Zoznam úloh rozdelený na Zmeškané / Čoskoro / Neskôr / Bez termínu + zbaliteľné Hotové. */
export function todoList(shown, row, state, redraw, emptyText = 'Všetko hotové!') {
  const open = shown.filter((t) => !t.done)
    .sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999') || (a.createdAt?.seconds || 0) - (b.createdAt?.seconds || 0));
  const done = shown.filter((t) => t.done);
  const group = (title, arr, cls = '') => arr.length ? h('section', { class: 'card ' + cls }, h('h3', { class: 'cat-title' }, title), ...arr.map(row)) : null;
  const overdue = open.filter((t) => t.due && daysUntil(t.due) < 0);
  const soon = open.filter((t) => t.due && daysUntil(t.due) >= 0 && daysUntil(t.due) <= SOON_DAYS);
  const later = open.filter((t) => t.due && daysUntil(t.due) > SOON_DAYS);
  const nodate = open.filter((t) => !t.due);
  return [
    ...(open.length ? [
      group('Zmeškané', overdue, 'card-overdue'),
      group('Čoskoro', soon, 'card-soon'),
      group('Neskôr', later),
      group('Bez termínu', nodate),
    ] : [empty('🎉', emptyText)]),
    done.length ? h('section', { class: 'card muted-card' },
      h('div', { class: 'row between' },
        h('button', { class: 'link-btn', onclick: () => { state.showDone = !state.showDone; redraw(); } }, `${state.showDone ? '▾' : '▸'} Hotové (${done.length})`),
        confirmButton('Vymazať hotové', () => removeMany('todos', done.map((t) => t.id)), 'btn small')),
      ...(state.showDone ? done.map(row) : [])) : null,
  ];
}

export function render(el, ctx) {
  let todos = [];
  let trips = [];
  let saved = [];
  let filter = localStorage.getItem('todoFilter') || 'all';
  let folder = localStorage.getItem('todoFolder') || 'all';
  const ui = { showDone: false };
  const chipsBox = h('div');
  const list = h('div', { class: 'stack' });
  const folders = () => ownFolders(saved, todos);
  const openEdit = (t) => editTodo(ctx, t, { folders: folders(), trips, preset: folder === 'all' ? null : folder });
  el.append(
    header('todo', 'To-do', h('button', { class: 'btn primary', onclick: () => openEdit() }, '+ Nová')),
    segmented('f', [['all', 'Všetky'], ['mine', 'Moje']], filter, (v) => { filter = v; localStorage.setItem('todoFilter', v); draw(); }),
    chipsBox,
    list);

  const setFolder = (k) => { folder = k; localStorage.setItem('todoFolder', k); draw(); };

  const draw = () => {
    const chips = folderChips(folders(), trips);
    if (folder !== 'all' && !chips.some(([k]) => k === folder)) folder = 'all';
    const tripId = folder.startsWith('t:') ? folder.slice(2) : null;
    fill(chipsBox, h('div', { class: 'chips scroll-x' },
      [['all', 'Všetko'], ...chips].map(([k, l]) => h('button', { type: 'button', class: 'chip' + (k === folder ? ' on' : ''), onclick: () => setFolder(k) }, l)),
      h('button', { type: 'button', class: 'chip dashed', onclick: () => newFolder(folders(), saved, setFolder) }, '+ Priečinok')),
    folder.startsWith('f:') && h('div', { class: 'row folder-tools' },
      h('button', { class: 'btn small', onclick: () => editFolder(folder.slice(2), saved, todos, setFolder) }, '✏️ Upraviť priečinok')),
    tripId && h('div', { class: 'row folder-tools' },
      h('button', { class: 'btn small', onclick: () => { sessionStorage.setItem('openTrip', tripId); sessionStorage.setItem('openTripTab', 'todo'); location.hash = '#/vylety'; } }, 'Otvoriť výlet →')));

    const mine = (t) => t.who === 'both' || t.who === ctx.user.uid || !t.who;
    const shown = todos.filter((t) => (filter === 'all' || mine(t)) && (folder === 'all' || todoFolder(t, trips) === folder));
    const row = (t) => todoRow(t, ctx, { trips, showFolder: folder === 'all', onEdit: openEdit });
    fill(list, todoList(shown, row, ui, draw, folder === 'all' ? 'Všetko hotové!' : 'V tomto priečinku je všetko hotové.'));
  };

  const u1 = watch('todos', (v) => { todos = v; draw(); });
  const u2 = watch('trips', (v) => { trips = v; draw(); });
  const u3 = watchSetting('todoFolders', (v) => { saved = v.names || []; draw(); });
  // Prekresliť o polnoci / po návrate do appky, aby sedeli farby termínov.
  const onVis = () => document.visibilityState === 'visible' && draw();
  document.addEventListener('visibilitychange', onVis);
  return () => { u1(); u2(); u3(); document.removeEventListener('visibilitychange', onVis); };
}

function newFolder(existing, saved, onDone) {
  const name = h('input', { class: 'input', placeholder: 'Napr. Domov, Práca, Svadba…', maxlength: 30, required: true });
  const close = sheet('Nový priečinok', h('form', {
    class: 'stack',
    onsubmit: async (e) => {
      e.preventDefault();
      const n = name.value.trim();
      if (!n) return;
      close();
      if (!existing.includes(n)) await saveSetting('todoFolders', { names: [...saved, n] });
      onDone('f:' + n);
    },
  }, name, h('p', { class: 'small muted' }, 'Výlety majú svoj priečinok automaticky, netreba ho zakladať.'),
  h('button', { class: 'btn primary big' }, 'Pridať')));
  setTimeout(() => name.focus(), 300);
}

function editFolder(old, saved, todos, onDone) {
  const name = h('input', { class: 'input', value: old, maxlength: 30, required: true });
  const inside = todos.filter((t) => t.folder === old && !t.tripId);
  const close = sheet('Upraviť priečinok', h('form', {
    class: 'stack',
    onsubmit: async (e) => {
      e.preventDefault();
      const n = name.value.trim();
      if (!n || n === old) { close(); return; }
      close();
      await saveSetting('todoFolders', { names: [...new Set(saved.map((x) => (x === old ? n : x)).concat(saved.includes(old) ? [] : [n]))] });
      await Promise.all(inside.map((t) => update('todos', t.id, { folder: n })));
      onDone('f:' + n);
    },
  }, name,
  h('button', { class: 'btn primary big' }, 'Uložiť'),
  confirmButton(inside.length ? `Zmazať priečinok (${inside.length} úloh ostane v „Všetko“)` : 'Zmazať priečinok', async () => {
    close();
    await saveSetting('todoFolders', { names: saved.filter((x) => x !== old) });
    await Promise.all(inside.map((t) => update('todos', t.id, { folder: null })));
    toast('Priečinok zmazaný');
    onDone('all');
  }, 'btn danger')));
}

/**
 * Formulár novej / upravenej úlohy.
 * opts.folders = vlastné priečinky, opts.trips = výlety, opts.preset = predvolený priečinok ('f:…' / 't:…').
 */
export function editTodo(ctx, t, opts = {}) {
  const trips = opts.trips || [];
  let who = t?.who || 'both';
  let priv = t?.private || false;
  let fkey = t ? (todoFolder(t, trips) || '') : (opts.preset || '');
  const title = h('input', { class: 'input', value: t?.title || '', placeholder: 'Čo treba urobiť?', maxlength: 120, required: true });
  const due = h('input', { class: 'input', type: 'date', value: t?.due || '' });
  const quick = h('div', { class: 'chips' },
    ...[['Dnes', 0], ['Zajtra', 1], ['O týždeň', 7]].map(([l, n]) => h('button', {
      type: 'button', class: 'chip', onclick: () => { due.value = isoDate(new Date(Date.now() + n * DAY)); },
    }, l)),
    h('button', { type: 'button', class: 'chip', onclick: () => { due.value = ''; } }, 'Bez termínu'));
  const folderOpts = [['', 'Žiadny'], ...folderChips(opts.folders || [], trips)];
  // Úloha z výletu, ktorý už bol, si svoj výlet ponechá aj vo výbere.
  if (fkey && !folderOpts.some(([k]) => k === fkey)) folderOpts.push([fkey, folderName(fkey, trips) || fkey.slice(2)]);
  // Nový priečinok sa dá založiť priamo tu, bez odchodu z formulára.
  const newName = h('input', { class: 'input hidden', placeholder: 'Názov nového priečinka', maxlength: 30 });
  const folderChoice = choice(folderOpts, fkey, (v) => { fkey = v; newName.classList.add('hidden'); newName.value = ''; });
  const newBtn = h('button', { type: 'button', class: 'chip dashed', onclick: () => {
    newName.classList.remove('hidden'); newName.focus();
    folderChoice.querySelectorAll('.chip').forEach((c) => { c.classList.remove('on'); c.setAttribute('aria-checked', 'false'); });
  } }, '+ Nový priečinok');
  folderChoice.classList.add('contents');
  const canPrivate = !t || t.owner === ctx.user.uid;
  const close = sheet(t ? 'Upraviť úlohu' : 'Nová úloha', h('form', {
    class: 'stack',
    onsubmit: async (e) => {
      e.preventDefault();
      const fresh = newName.classList.contains('hidden') ? '' : newName.value.trim();
      if (fresh) fkey = 'f:' + fresh;
      const data = {
        title: title.value.trim(), due: due.value || null, who, private: priv,
        folder: fkey.startsWith('f:') ? fkey.slice(2) : null,
        tripId: fkey.startsWith('t:') ? fkey.slice(2) : null,
      };
      if (!data.title) return;
      close();
      if (fresh && !(opts.folders || []).includes(fresh)) await saveSetting('todoFolders', { names: [...(opts.folders || []), fresh] });
      if (t) await update('todos', t.id, data); else await add('todos', { ...data, done: false });
    },
  },
  title,
  h('label', { class: 'field' }, h('span', { class: 'small muted' }, 'Termín'), due), quick,
  h('div', { class: 'field' }, h('span', { class: 'small muted' }, 'Kto to urobí'), segmented('who', ctx.whoOptions(), who, (v) => { who = v; })),
  h('div', { class: 'field' }, h('span', { class: 'small muted' }, 'Priečinok'), h('div', { class: 'chips' }, folderChoice, newBtn), newName),
  canPrivate && privateToggle(priv, (v) => { priv = v; }),
  h('button', { class: 'btn primary big' }, 'Uložiť'),
  t && confirmButton('Zmazať úlohu', () => { close(); remove('todos', t.id); }, 'btn danger')));
  if (!t) setTimeout(() => title.focus(), 300);
}
