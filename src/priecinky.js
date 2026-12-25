// Priečinky vo Filmoch (Marvel, Harry Potter…). Zoznam názvov je v settings/movieFolders, film má názov v poli `folder`.
import { h, sheet, confirmButton, choice, fill, toast } from './ui.js';
import { saveSetting, updateMany } from './data.js';
import { icon } from './icons.js';

const saveNames = (names) => saveSetting('movieFolders', { names: [...new Set(names)] });
const failed = (e) => { console.error('[priečinky]', e); toast('Nepodarilo sa uložiť'); };

/** Všetky názvy podľa abecedy: uložené + tie, ktoré majú filmy. */
export const folderNames = (saved, movies) => [...new Set([...saved, ...movies.map((m) => m.folder).filter(Boolean)])]
  .sort((a, b) => a.localeCompare(b, 'sk'));

/** Rozdelí filmy podľa priečinkov: [[názov, filmy], …], bez priečinka posledné. Prázdne vynechá. */
export const byFolder = (movies, names) => [...names, ''].map((n) => [n, movies.filter((m) => (m.folder || '') === n)])
  .filter(([, l]) => l.length);

/** Prepínače v hlavičke: Všetko, priečinky a + na nový. */
export function folderChipsRow(names, current, onPick, onNew) {
  return h('div', { class: 'chips scroll-x' },
    ['', ...names].map((n) => h('button', { type: 'button', class: 'chip' + (n === current ? ' on' : ''), 'aria-pressed': String(n === current), onclick: () => onPick(n) }, n || 'Všetko')),
    h('button', { type: 'button', class: 'chip dashed', onclick: onNew }, icon('plus', 18), 'Priečinok'));
}

/** Výber priečinka vo formulári. value() vráti názov alebo null; nový priečinok pritom aj založí. */
export function folderField(names, preset) {
  let val = preset || '';
  const fresh = h('input', { class: 'input hidden', placeholder: 'Názov nového priečinka', maxlength: 30 });
  const pick = choice([['', 'Žiadny'], ...names.map((n) => [n, n])], val, (v) => { val = v; fresh.value = ''; fresh.classList.add('hidden'); });
  pick.classList.add('contents');
  const add = h('button', { type: 'button', class: 'chip dashed', onclick: () => { fresh.classList.remove('hidden'); fresh.focus(); } }, '+ Nový priečinok');
  return {
    el: h('div', { class: 'field' }, h('span', { class: 'small muted' }, 'Priečinok'), h('div', { class: 'chips' }, pick, add), fresh),
    value: () => {
      const n = fresh.value.trim();
      if (n && !names.includes(n)) saveNames([...names, n]).catch(failed);
      return n || val || null;
    },
  };
}

export function newFolder(names, onDone) {
  const name = h('input', { class: 'input', placeholder: 'Napr. Marvel, Harry Potter…', maxlength: 30, required: true });
  const close = sheet('Nový priečinok', h('form', {
    class: 'stack',
    onsubmit: (e) => {
      e.preventDefault();
      const n = name.value.trim();
      if (!n) return;
      close();
      if (!names.includes(n)) saveNames([...names, n]).catch(failed);
      onDone(n);
    },
  }, name, h('button', { class: 'btn primary big' }, 'Vytvoriť')));
  setTimeout(() => name.focus(), 300);
}

export function editFolder(old, names, movies, onDone) {
  const name = h('input', { class: 'input', value: old, maxlength: 30, required: true });
  const inside = movies.filter((m) => m.folder === old);
  const move = (folder) => updateMany('movies', inside.map((m) => [m.id, { folder }]));
  const close = sheet('Upraviť priečinok', h('form', {
    class: 'stack',
    onsubmit: (e) => {
      e.preventDefault();
      const n = name.value.trim();
      close();
      if (!n || n === old) return;
      Promise.all([saveNames(names.map((x) => (x === old ? n : x))), move(n)]).catch(failed);
      onDone(n);
    },
  }, name,
  h('button', { class: 'btn primary big' }, 'Uložiť'),
  confirmButton(inside.length ? 'Zmazať priečinok (filmy ostanú)' : 'Zmazať priečinok', () => {
    close();
    Promise.all([saveNames(names.filter((x) => x !== old)), move(null)]).catch(failed);
    toast('Priečinok zmazaný');
    onDone('');
  }, 'btn danger')));
}

/** Hromadné priradenie: ťukaním na plagáty sa označí, čo má ísť do priečinka. */
export function fillFolder(folder, movies, posterEl) {
  const rest = movies.filter((m) => m.folder !== folder).sort((a, b) => !!a.folder - !!b.folder);
  const picked = new Set();
  const btn = h('button', { type: 'button', class: 'btn primary big', onclick: () => {
    close();
    updateMany('movies', [...picked].map((id) => [id, { folder }])).catch(failed);
  } });
  const all = h('button', { type: 'button', class: 'link-btn', onclick: () => {
    const on = picked.size < rest.length;
    picked.clear();
    if (on) rest.forEach((m) => picked.add(m.id));
    draw();
  } });
  const items = rest.map((m) => h('button', { type: 'button', class: 'pick', onclick: () => { picked.has(m.id) ? picked.delete(m.id) : picked.add(m.id); draw(); } },
    h('span', { class: 'poster-box' }, posterEl(m, 'w185')), h('span', { class: 'small' }, m.title),
    m.folder && h('span', { class: 'small muted' }, `teraz ${m.folder}`)));
  const draw = () => {
    items.forEach((el, i) => { const on = picked.has(rest[i].id); el.classList.toggle('on', on); el.setAttribute('aria-pressed', String(on)); });
    btn.disabled = !picked.size;
    btn.textContent = picked.size ? `Pridať do priečinka (${picked.size})` : 'Označ filmy';
    all.textContent = picked.size < rest.length ? 'Označiť všetky' : 'Zrušiť označenie';
  };
  const box = h('div', { class: 'stack' });
  if (rest.length) { draw(); fill(box, all, h('div', { class: 'pick-grid' }, items), h('div', { class: 'pick-foot' }, btn)); } else fill(box, h('p', { class: 'muted' }, 'Všetky filmy už sú v tomto priečinku.'));
  const close = sheet(`Pridať do: ${folder}`, box);
}
