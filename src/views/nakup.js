// Nákupný zoznam – zoradený podľa kategórií, rýchle pridanie často kupovaných vecí.
import { h, header, empty, confirmButton, fill } from '../ui.js';
import { watch, add, update, remove, removeMany, bumpFreq, watchFreq } from '../data.js';

export const CATEGORIES = [
  ['ovocie', '🍎 Ovocie a zelenina'],
  ['pecivo', '🥖 Pečivo'],
  ['mliecne', '🥛 Mliečne'],
  ['maso', '🍗 Mäso'],
  ['drogeria', '🧴 Drogéria'],
  ['ine', '📦 Iné'],
];

// Hrubý odhad kategórie podľa názvu (keď vec ešte nikdy nebola kúpená).
const GUESS = {
  ovocie: 'jablk banán banan hrušk pomaranč mandarín citrón limet hrozn jahod malin čučoried paradaj rajčin uhork paprik cibuľ cesnak zemiak mrkv šalát salat brokolic karfiol avokád avokad kivi ananás melón tekvic cuketa špenát hrib šampiň zelenin ovocie petržlen',
  pecivo: 'chlieb chleba rožk rozk bagel bageta croissant pečivo pecivo žeml zeml toast vianočk koláč buchta tortill',
  mliecne: 'mlieko mlie syr jogurt maslo smotan tvaroh bryndz kefír kefir acidk mozzarel parmezán parmezan eidam vajc vajic',
  maso: 'mäso maso kurac kurča bravč hovädz šunk sunk saláma salam klobás párk park slanin ryb losos tuniak mlet steak kača morčac',
  drogeria: 'šampón sampon mydlo zubn pasta toaletn papier prací praci aviváž avivaz dezodor sprchov gél gel vložk tampón tampon holiac krém krem utierk servít servit vrecia saponát jar čistiac',
};
export function guessCategory(name, freq) {
  const n = name.trim().toLowerCase();
  const known = freq.find((f) => f.name.toLowerCase() === n);
  if (known?.category) return known.category;
  for (const [cat, words] of Object.entries(GUESS)) {
    if (words.split(' ').some((w) => n.includes(w))) return cat;
  }
  return 'ine';
}

export function render(el, ctx) {
  let items = [];
  let freq = [];
  let priv = false;
  let catTouched = false;

  const input = h('input', { class: 'input', placeholder: 'Čo kúpiť?', maxlength: 80, autocomplete: 'off', enterkeyhint: 'done' });
  const cat = h('select', { class: 'input select', 'aria-label': 'Kategória', onchange: () => { catTouched = true; } },
    ...CATEGORIES.map(([v, l]) => h('option', { value: v }, l)));
  input.addEventListener('input', () => { if (!catTouched) cat.value = guessCategory(input.value, freq); });
  const lock = h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Len pre mňa', title: 'Len pre mňa', onclick: () => { priv = !priv; lock.textContent = priv ? '🔒' : '🔓'; lock.classList.toggle('on', priv); } }, '🔓');

  const addItem = async (name, category) => {
    name = name.trim();
    if (!name) return;
    if (items.some((i) => !i.checked && i.name.toLowerCase() === name.toLowerCase())) return;
    add('shopping', { name, category, checked: false, private: priv });
    bumpFreq(name, category);
  };

  const form = h('form', { class: 'add-row', onsubmit: (e) => {
    e.preventDefault();
    addItem(input.value, cat.value);
    input.value = ''; catTouched = false; cat.value = 'ine';
    input.focus();
  } }, input, cat, lock, h('button', { class: 'btn primary' }, 'Pridať'));

  const chips = h('div', { class: 'chips' });
  const list = h('div', { class: 'stack' });
  el.append(header('nakup', 'Nákup'), form, chips, list);

  const draw = () => {
    const open = new Set(items.filter((i) => !i.checked).map((i) => i.name.toLowerCase()));
    const quick = freq.filter((f) => !open.has(f.name.toLowerCase()))
      .sort((a, b) => (b.count || 0) - (a.count || 0)).slice(0, 12);
    chips.replaceChildren(...(quick.length ? [h('span', { class: 'small muted' }, 'Rýchlo pridať:')] : []),
      ...quick.map((f) => h('button', { class: 'chip', type: 'button', onclick: () => addItem(f.name, f.category || 'ine') }, '+ ', f.name)));

    const todo = items.filter((i) => !i.checked);
    const done = items.filter((i) => i.checked);
    const row = (i) => h('label', { class: 'check-row' + (i.checked ? ' done' : '') },
      h('input', { type: 'checkbox', checked: i.checked, onchange: (e) => update('shopping', i.id, { checked: e.target.checked }) }),
      h('span', { class: 'grow' }, i.name, i.private ? ' 🔒' : ''),
      confirmButton('✕', () => remove('shopping', i.id)));

    const groups = CATEGORIES.map(([c, label]) => {
      const g = todo.filter((i) => (i.category || 'ine') === c).sort((a, b) => a.name.localeCompare(b.name, 'sk'));
      return g.length ? h('section', { class: 'card' }, h('h3', { class: 'cat-title' }, label), ...g.map(row)) : null;
    });
    fill(list,
      ...(todo.length ? groups : [empty('🧺', 'Nič netreba kúpiť.')]),
      done.length ? h('section', { class: 'card muted-card' },
        h('div', { class: 'row between' }, h('h3', { class: 'cat-title' }, `✔️ V košíku (${done.length})`),
          confirmButton('Vymazať kúpené', () => removeMany('shopping', done.map((i) => i.id)), 'btn small')),
        ...done.map(row)) : null);
  };

  const u1 = watch('shopping', (v) => { items = v; draw(); });
  const u2 = watchFreq((v) => { freq = v; draw(); });
  return () => { u1(); u2(); };
}
