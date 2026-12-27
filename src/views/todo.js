// To-do – úloha, termín, kto ju má urobiť. Zmeškané majú výrazný štítok „mešká“.
// Úlohy sa dajú triediť do priečinkov: vlastné (Domov, Práca…) a výlety (každý výlet má svoj priečinok).
import { h, header, sheet, confirmButton, privateToggle, lockMark, empty, isoDate, fill, choice, toast } from '../ui.js';
import { watch, add, update, remove, removeMany, watchSetting, saveSetting } from '../data.js';
import { todoFolder, folderChips, plural } from '../calc.js';
import { face, facePicker } from '../faces.js';
import { icon } from '../icons.js';
import { swipe, removeUndo } from '../swipe.js';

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

/** Termín pri úlohe: zmeškaný ako výrazný štítok, inak obyčajný text. */
export function dueTag(due) {
  const n = daysUntil(due);
  return n < 0
    ? h('span', { class: 'late' }, `mešká ${-n} ${plural(-n, ['deň', 'dni', 'dní'])}`)
    : h('span', {}, dueLabel(due));
}

/** Odškrtne úlohu a ponúkne „Späť“ (aby sa omyl dal hneď vrátiť). */
export function setDone(t, done) {
  update('todos', t.id, { done });
  if (done) toast('Hotovo', () => update('todos', t.id, { done: false }));
}

/** Názvy vlastných priečinkov: uložené v nastaveniach + tie, ktoré majú úlohy (ak by niekto priečinok zmazal). */
export const ownFolders = (saved, todos) => [...new Set([...saved, ...todos.map((t) => t.folder).filter(Boolean)])];

/** Názov priečinka podľa kľúča ('f:Domov' → 'Domov', 't:id' → 'Japonsko'). */
export function folderName(key, trips) {
  if (!key) return null;
  if (key.startsWith('f:')) return key.slice(2);
  const t = trips.find((x) => x.id === key.slice(2));
  return t ? t.title : null;
}

/** Menovka na prepínač: výlet má pred názvom kufor. */
const folderLabel = (key, name) => (key.startsWith('t:') ? [icon('vylety', 18), name] : name);

/** Jeden riadok úlohy. opts.trips = výlety (na menovku priečinka), opts.showFolder = ukázať menovku. */
export function todoRow(t, ctx, opts = {}) {
  const folder = opts.showFolder && folderName(todoFolder(t, opts.trips || []), opts.trips || []);
  return swipe(h('div', { class: 'todo-row' + (t.done ? ' done' : '') },
    h('input', { type: 'checkbox', checked: !!t.done, 'aria-label': `Hotovo: ${t.title}`, onchange: (e) => setDone(t, e.target.checked) }),
    h('button', { class: 'todo-main', type: 'button', onclick: () => opts.onEdit?.(t) },
      h('span', { class: 'todo-title' }, t.title, lockMark(t)),
      h('span', { class: 'todo-meta' },
        t.due && (t.done ? h('span', {}, dueLabel(t.due)) : dueTag(t.due)),
        folder && h('span', {}, folder))),
    face(t.who || 'both', 32)), () => removeUndo('todos', t.id, 'Úloha zmazaná'));
}

/** Zoznam úloh rozdelený na Teraz (zmeškané a najbližšie dni) / Neskôr / Bez termínu + zbaliteľné Hotové. */
export function todoList(shown, row, state, redraw, emptyText = 'Všetko hotové!') {
  const open = shown.filter((t) => !t.done)
    .sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999') || (a.createdAt?.seconds || 0) - (b.createdAt?.seconds || 0));
  const done = shown.filter((t) => t.done);
  const group = (title, arr) => arr.length ? h('section', {}, h('h2', { class: 'group-title' }, title), ...arr.map(row)) : null;
  const now = open.filter((t) => t.due && daysUntil(t.due) <= SOON_DAYS);
  const later = open.filter((t) => t.due && daysUntil(t.due) > SOON_DAYS);
  const nodate = open.filter((t) => !t.due);
  return [
    ...(open.length ? [
      group('Teraz', now),
      group('Neskôr', later),
      group('Bez termínu', nodate),
    ] : [empty(emptyText)]),
    done.length ? h('section', { class: 'done-box' },
      h('div', { class: 'row between' },
        h('button', { class: 'link-btn', onclick: () => { state.showDone = !state.showDone; redraw(); } }, `${state.showDone ? '▾' : '▸'} Hotové (${done.length})`),
        confirmButton('Vymazať hotové', () => removeMany('todos', done.map((t) => t.id)), 'btn small')),
      ...(state.showDone ? done.map(row) : [])) : null,
  ];
}

/** Práve otvorený priečinok, aby sa nová úloha zaradila rovno doň. */
export function currentFolder() {
  const k = localStorage.getItem('todoFolder') || '';
  return /^[ft]:/.test(k) ? k : null;
}

export function render(el, ctx) {
  let todos = [];
  let trips = [];
  let saved = [];
  // 'all' = všetko, 'mine' = moje, 'f:…' = priečinok, 't:…' = výlet
  let folder = localStorage.getItem('todoFolder') || 'all';
  const ui = { showDone: false };
  const chipsBox = h('div');
  const sub = h('p', { class: 'sub' });
  const tools = h('div');
  const list = h('div', { class: 'stack cols' });
  const folders = () => ownFolders(saved, todos);
  const openEdit = (t) => editTodo(ctx, t, { folders: folders(), trips });
  el.append(
    header('todo', 'To-do', sub, chipsBox),
    tools,
    list);

  const setFolder = (k) => { folder = k; localStorage.setItem('todoFolder', k); draw(); };

  const draw = () => {
    const chips = folderChips(folders(), trips);
    if (!['all', 'mine'].includes(folder) && !chips.some(([k]) => k === folder)) folder = 'all';
    const tripId = folder.startsWith('t:') ? folder.slice(2) : null;
    fill(chipsBox, h('div', { class: 'chips scroll-x' },
      [['all', 'Všetko'], ['mine', 'Moje'], ...chips].map(([k, l]) => h('button', { type: 'button', class: 'chip' + (k === folder ? ' on' : ''), onclick: () => setFolder(k) }, folderLabel(k, l))),
      h('button', { type: 'button', class: 'chip dashed', 'aria-label': 'Nový priečinok', onclick: () => newFolder(folders(), saved, setFolder) }, icon('plus', 18))));
    fill(tools, folder.startsWith('f:') && h('div', { class: 'row folder-tools' },
      h('button', { class: 'btn small', onclick: () => editFolder(folder.slice(2), saved, todos, setFolder) }, 'Upraviť priečinok')),
    tripId && h('div', { class: 'row folder-tools' },
      h('button', { class: 'btn small', onclick: () => { sessionStorage.setItem('openTrip', tripId); sessionStorage.setItem('openTripTab', 'todo'); location.hash = '#/vylety'; } }, 'Otvoriť výlet')));

    const mine = (t) => t.who === 'both' || t.who === ctx.user.uid || !t.who;
    const shown = todos.filter((t) => folder === 'all' || (folder === 'mine' ? mine(t) : todoFolder(t, trips) === folder));
    const row = (t) => todoRow(t, ctx, { trips, showFolder: folder === 'all' || folder === 'mine', onEdit: openEdit });
    const openCount = shown.filter((t) => !t.done).length;
    const late = shown.filter((t) => !t.done && t.due && daysUntil(t.due) < 0).length;
    sub.textContent = !openCount ? 'Všetko hotové'
      : `${openCount} ${plural(openCount, ['otvorená', 'otvorené', 'otvorených'])}${late ? `, ${late} ${plural(late, ['mešká', 'meškajú', 'mešká'])}` : ''}`;
    fill(list, todoList(shown, row, ui, draw, folder === 'all' || folder === 'mine' ? 'Všetko hotové!' : 'V tomto priečinku je všetko hotové.'));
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
  const close = sheet(t ? 'Upraviť úlohu' : 'Nová úloha', todoForm(ctx, t, opts, () => close()));
}

/** Samotný formulár úlohy (používa ho aj veľké plus). */
export function todoForm(ctx, t, opts, close) {
  const trips = opts.trips || [];
  let who = t?.who || 'both';
  let priv = t?.private || false;
  let fkey = t ? (todoFolder(t, trips) || '') : (opts.preset || '');
  const title = h('input', { class: 'input', value: t?.title || '', placeholder: 'Čo treba urobiť?', maxlength: 120, required: true });
  const due = h('input', { class: 'input', type: 'date', value: t?.due || '' });
  const quick = h('div', { class: 'chips' });
  const drawQuick = () => fill(quick, [['Dnes', 0], ['Zajtra', 1], ['O týždeň', 7], ['Bez termínu', null]].map(([l, n]) => {
    const v = n === null ? '' : isoDate(new Date(Date.now() + n * DAY));
    return h('button', { type: 'button', class: 'chip' + (due.value === v ? ' on' : ''), onclick: () => { due.value = v; drawQuick(); } }, l);
  }));
  due.addEventListener('change', drawQuick);
  drawQuick();
  const folderOpts = [['', 'Žiadny'], ...folderChips(opts.folders || [], trips).map(([k, l]) => [k, folderLabel(k, l)])];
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
  const form = h('form', {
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
  h('div', { class: 'field' }, h('span', { class: 'small muted' }, 'Kto to urobí'), facePicker(ctx.whoOptions(), who, (v) => { who = v; })),
  h('div', { class: 'field' }, h('span', { class: 'small muted' }, 'Priečinok'), h('div', { class: 'chips' }, folderChoice, newBtn), newName),
  canPrivate && privateToggle(priv, (v) => { priv = v; }),
  h('button', { class: 'btn primary big' }, 'Uložiť'),
  t && confirmButton('Zmazať úlohu', () => { close(); remove('todos', t.id); }, 'btn danger'));
  if (!t) setTimeout(() => title.focus(), 300);
  return form;
}
