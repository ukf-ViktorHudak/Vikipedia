// Nákupný zoznam – zoradený podľa kategórií, rýchle pridanie často kupovaných vecí.
import { h, header, sheet, choice, empty, confirmButton, privateToggle, fill, toast } from '../ui.js';
import { watch, add, put, update, remove, removeMany, bumpFreq, setFreqCategory, watchFreq } from '../data.js';
import { plural } from '../calc.js';
import { icon } from '../icons.js';
import { swipe, removeUndo } from '../swipe.js';

export const CATEGORIES = [
  ['ovocie', 'Ovocie a zelenina'],
  ['pecivo', 'Pečivo'],
  ['mliecne', 'Mliečne'],
  ['maso', 'Mäso'],
  ['drogeria', 'Drogéria'],
  ['ine', 'Iné'],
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

/** Pridá vec do zoznamu (ak tam už nie je nekúpená) a zapamätá si ju medzi často kupované. */
function addItem(items, name, category, priv) {
  name = name.trim();
  if (!name || items.some((i) => !i.checked && i.name.toLowerCase() === name.toLowerCase())) return;
  add('shopping', { name, category, checked: false, private: priv });
  bumpFreq(name, category);
}

/** Podržanie prsta (na PC pravé tlačidlo myši) zavolá fn; obyčajné ťuknutie ostane ťuknutím. */
function onHold(el, fn) {
  let timer = null;
  let held = false;
  let x = 0;
  let y = 0;
  const stop = () => { clearTimeout(timer); timer = null; };
  el.addEventListener('pointerdown', (e) => {
    held = false; x = e.clientX; y = e.clientY;
    stop();
    timer = setTimeout(() => { held = true; fn(); }, 450);
  });
  el.addEventListener('pointermove', (e) => { if (Math.hypot(e.clientX - x, e.clientY - y) > 10) stop(); });
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) el.addEventListener(ev, stop);
  // Po podržaní sa vec nesmie zároveň odškrtnúť.
  el.addEventListener('click', (e) => { if (held) { held = false; e.preventDefault(); } });
  el.addEventListener('contextmenu', (e) => { e.preventDefault(); if (!held) { stop(); held = true; fn(); } });
}

export function render(el, ctx) {
  let items = [];
  let freq = [];
  let priv = false;

  const input = h('input', { class: 'input', placeholder: 'Čo treba kúpiť?', 'aria-label': 'Čo treba kúpiť', maxlength: 80, autocomplete: 'off', enterkeyhint: 'done' });
  const lock = h('button', { type: 'button', class: 'lock' });
  const drawLock = () => {
    fill(lock, icon(priv ? 'zamok' : 'odomknute', 22));
    lock.classList.toggle('on', priv);
    lock.setAttribute('aria-pressed', String(priv));
    lock.setAttribute('aria-label', 'Len pre mňa');
  };
  lock.addEventListener('click', () => { priv = !priv; drawLock(); toast(priv ? 'Pridané veci uvidíš len ty' : 'Pridané veci uvidíte obaja'); });
  drawLock();

  const form = h('form', { class: 'shop-add', onsubmit: (e) => {
    e.preventDefault();
    addItem(items, input.value, guessCategory(input.value, freq), priv);
    input.value = '';
    input.focus();
  } }, input, lock);
  const sub = h('p', { class: 'sub' });
  const chips = h('div', { class: 'chips scroll-x' });
  const list = h('div', { class: 'stack' });
  el.append(header('nakup', 'Nákup', sub, form, chips), list);

  const row = (i) => {
    const r = h('label', { class: 'check-row' + (i.checked ? ' done' : '') },
      h('input', { type: 'checkbox', checked: i.checked, onchange: (e) => update('shopping', i.id, { checked: e.target.checked }) }),
      h('span', { class: 'grow' }, i.name),
      i.private && icon('zamok', 18));
    onHold(r, () => editItem(ctx, i));
    return swipe(r, () => removeUndo('shopping', i.id, `Zmazané: ${i.name}`));
  };

  const draw = () => {
    const todo = items.filter((i) => !i.checked);
    const done = items.filter((i) => i.checked);
    const open = new Set(todo.map((i) => i.name.toLowerCase()));
    const quick = freq.filter((f) => !open.has(f.name.toLowerCase()))
      .sort((a, b) => (b.count || 0) - (a.count || 0)).slice(0, 12);
    fill(chips, quick.map((f) => h('button', { class: 'chip', type: 'button', 'aria-label': `Pridať ${f.name}`, onclick: () => addItem(items, f.name, f.category || 'ine', priv) }, icon('plus', 16), f.name)));
    chips.classList.toggle('hidden', !quick.length);
    sub.textContent = todo.length ? `${todo.length} ${plural(todo.length, ['vec', 'veci', 'vecí'])} na kúpenie` : 'Všetko máte';

    const groups = CATEGORIES.map(([c, label]) => {
      const g = todo.filter((i) => (i.category || 'ine') === c).sort((a, b) => a.name.localeCompare(b.name, 'sk'));
      return g.length ? h('section', { class: 'aisle' }, h('h2', {}, label), h('div', {}, ...g.map(row))) : null;
    });
    fill(list,
      todo.length ? h('div', { class: 'aisles' }, ...groups.filter(Boolean)) : empty('Nič netreba kúpiť.'),
      items.length > 0 && h('p', { class: 'small muted' }, 'Podržaním vec upravíš, potiahnutím doľava zmažeš.'),
      done.length > 0 && h('section', { class: 'done-box' },
        h('div', { class: 'row between' }, h('h2', { class: 'group-title' }, `V košíku (${done.length})`),
          h('button', { type: 'button', class: 'btn small', onclick: () => clearBasket(done) }, 'Vyprázdniť')),
        ...done.map(row)));
  };

  const u1 = watch('shopping', (v) => { items = v; draw(); });
  const u2 = watchFreq((v) => { freq = v; draw(); });
  return () => { u1(); u2(); };
}

/** Zmaže kúpené veci; „Späť“ vráti moje aj partnerove (vlastníkom vrátených budem ja). */
function clearBasket(done) {
  removeMany('shopping', done.map((i) => i.id));
  toast('Košík je prázdny', () => done.forEach((i) => put('shopping', i.id, { name: i.name, category: i.category || 'ine', checked: true, private: i.private })));
}

function editItem(ctx, i) {
  let category = i.category || 'ine';
  let priv = i.private;
  const name = h('input', { class: 'input', value: i.name, maxlength: 80, required: true });
  const close = sheet('Upraviť vec', h('form', {
    class: 'stack',
    onsubmit: (e) => {
      e.preventDefault();
      const n = name.value.trim();
      if (!n) return;
      close();
      update('shopping', i.id, { name: n, category, private: priv });
      // Nabudúce ju appka zaradí rovno správne.
      if (category !== i.category) setFreqCategory(n, category);
    },
  }, name,
  h('div', { class: 'field' }, h('span', { class: 'small muted' }, 'Kde v obchode'), choice(CATEGORIES, category, (v) => { category = v; })),
  i.owner === ctx.user.uid && privateToggle(priv, (v) => { priv = v; }),
  h('button', { class: 'btn primary big' }, 'Uložiť'),
  confirmButton('Zmazať', () => { close(); remove('shopping', i.id); }, 'btn danger')));
}

/** Formulár pre veľké plus. Ostane otvorený, aby sa dalo pridať viac vecí za sebou. Vracia { form, stop }. */
export function shopForm() {
  let items = [];
  let freq = [];
  let priv = false;
  const name = h('input', { class: 'input', placeholder: 'Čo treba kúpiť?', maxlength: 80, autocomplete: 'off', required: true, enterkeyhint: 'done' });
  const added = h('p', { class: 'small muted', role: 'status' });
  const names = [];
  const form = h('form', { class: 'stack', onsubmit: (e) => {
    e.preventDefault();
    const n = name.value.trim();
    if (!n) return;
    addItem(items, n, guessCategory(n, freq), priv);
    names.push(n);
    added.textContent = `Pridané: ${names.join(', ')}`;
    name.value = ''; name.focus();
  } }, name, privateToggle(priv, (v) => { priv = v; }), added, h('button', { class: 'btn primary big' }, 'Pridať na nákup'));
  const u1 = watch('shopping', (v) => { items = v; });
  const u2 = watchFreq((v) => { freq = v; });
  setTimeout(() => name.focus(), 300);
  return { form, stop: () => { u1(); u2(); } };
}
