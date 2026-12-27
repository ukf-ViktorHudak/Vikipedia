// Mesačný rozhovor – prebieha naživo. Appka je len sprievodca 4 otázkami
// a ukladá sa iba dohoda, na ktorej sa zhodnete.
import { h, header, sheet, empty, toast, fill } from '../ui.js';
import { watch, add, update } from '../data.js';
import { monthKey, monthName } from './rande.js';
import { swipe, removeUndo } from '../swipe.js';
import { moodFace } from '../faces.js';

// mood = výraz našich dvoch tvárí pri otázke (kľúč zo Stavu dňa).
export const STEPS = [
  { mood: '🥰', title: 'Čo si na tebe cením', hint: 'Každý povie aspoň jednu vec z tohto mesiaca, ktorá ho potešila. Konkrétne, napr. „keď si mi v utorok uvaril“.' },
  { mood: '😔', title: 'Čo ma trápi', hint: 'Hovor o sebe („ja sa cítim…“), nie „ty vždy…“. Druhý len počúva a nepreruší. Potom sa vymeníte.' },
  { mood: '🙂', title: 'Čo skúsime zmeniť', hint: 'Spolu hľadajte malé, konkrétne kroky. Stačí jedna-dve veci, nie všetko naraz.' },
  { mood: '😄', title: 'Jedna dohoda', hint: 'Vyberte jednu vec, ktorú budete tento mesiac naozaj robiť. Zapíšte ju nižšie.' },
];

/** Či už je dohoda za daný mesiac. */
export const hasAgreement = (agreements, key = monthKey()) => agreements.some((a) => a.month === key);

export function render(el, ctx) {
  let agreements = [];
  let loaded = false;
  const sub = h('p', { class: 'sub' });
  const start = h('button', { class: 'btn big', type: 'button', onclick: () => guide(ctx) });
  const list = h('div', { class: 'stack cols' });
  el.append(
    header('rozhovor', 'Rozhovor', sub,
      h('p', { class: 'sub small' }, 'Sadnite si spolu a odložte telefóny. Appka vás prevedie štyrmi otázkami, uloží sa iba dohoda.'), start,
      h('button', { class: 'btn primary', type: 'button', onclick: () => guide(ctx) }, 'Začať')),
    list);

  const draw = () => {
    const doneThisMonth = hasAgreement(agreements);
    const month = monthName(monthKey()).split(' ')[0];
    sub.textContent = !loaded ? '' : doneThisMonth ? `Za ${month} to už máte za sebou` : `Za ${month} vás ešte čaká`;
    start.textContent = doneThisMonth ? 'Začať znova' : 'Začať rozhovor';

    const sorted = [...agreements].sort((a, b) => (b.month || '').localeCompare(a.month || '') || (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
    const row = (a) => swipe(h('div', { class: 'todo-row' + (a.state === 'done' ? ' done' : '') },
      h('input', { type: 'checkbox', checked: a.state === 'done', 'aria-label': `Splnené: ${a.text}`, onchange: (e) => update('agreements', a.id, { state: e.target.checked ? 'done' : 'active' }) }),
      h('div', { class: 'todo-main still' }, h('span', { class: 'todo-title' }, a.text), h('span', { class: 'small muted' }, monthName(a.month)))), () => removeUndo('agreements', a.id, 'Dohoda zmazaná'));
    const group = (title, arr) => arr.length > 0 && h('section', {}, h('h2', { class: 'group-title' }, title), arr.map(row));
    fill(list, sorted.length
      ? [group('Na čom sme sa dohodli', sorted.filter((a) => a.state !== 'done')), group('Splnené', sorted.filter((a) => a.state === 'done'))]
      : loaded && empty('Zatiaľ žiadna dohoda. Prvá vznikne po prvom rozhovore.'));
  };

  return watch('agreements', (v) => { agreements = v; loaded = true; draw(); });
}

function guide(ctx) {
  let step = 0;
  const box = h('div', { class: 'stack' });
  const text = h('textarea', { class: 'input', rows: 3, maxlength: 300, placeholder: 'Napr. V nedeľu večer si spolu naplánujeme týždeň.' });
  const close = sheet('Mesačný rozhovor', box);
  const draw = () => {
    const s = STEPS[step];
    const last = step === STEPS.length - 1;
    fill(box,
      h('div', { class: 'steps' }, STEPS.map((_, n) => h('span', { class: 'step-dot' + (n <= step ? ' on' : '') }))),
      h('div', { class: 'talk-step' },
        h('div', { class: 'talk-faces', 'aria-hidden': 'true' }, [ctx.me, ctx.partner].filter(Boolean).map((p) => moodFace(p.id, s.mood, 92))),
        h('div', { class: 'small muted' }, `${step + 1}. otázka zo ${STEPS.length}`),
        h('h2', {}, s.title),
        h('p', { class: 'muted' }, s.hint)),
      last && text,
      h('div', { class: 'row' },
        step > 0 && h('button', { class: 'btn', type: 'button', onclick: () => { step--; draw(); } }, 'Späť'),
        last
          ? h('button', { class: 'btn primary grow', type: 'button', onclick: save }, 'Uložiť dohodu')
          : h('button', { class: 'btn primary grow', type: 'button', onclick: () => { step++; box.dataset.keep = '1'; draw(); } }, 'Ďalej')));
    if (last) setTimeout(() => text.focus(), 100);
  };
  async function save() {
    const t = text.value.trim();
    if (!t) { text.focus(); return; }
    close();
    await add('agreements', { text: t, month: monthKey(), state: 'active', private: false });
    toast('Dohoda uložená');
  }
  draw();
}
