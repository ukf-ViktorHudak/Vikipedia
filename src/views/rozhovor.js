// Mesačný rozhovor – prebieha naživo. Appka je len sprievodca 4 otázkami
// a ukladá sa iba dohoda, na ktorej sa zhodnete.
import { h, header, sheet, confirmButton, empty, toast, fill } from '../ui.js';
import { watch, add, update, remove } from '../data.js';
import { monthKey, monthName } from './rande.js';

export const STEPS = [
  { emoji: '💛', title: 'Čo si na tebe cením', hint: 'Každý povie aspoň jednu vec z tohto mesiaca, ktorá ho potešila. Konkrétne, napr. „keď si mi v utorok uvaril“.' },
  { emoji: '🌧️', title: 'Čo ma trápi', hint: 'Hovor o sebe („ja sa cítim…“), nie „ty vždy…“. Druhý len počúva a nepreruší. Potom sa vymeníte.' },
  { emoji: '🔧', title: 'Čo skúsime zmeniť', hint: 'Spolu hľadajte malé, konkrétne kroky. Stačí jedna-dve veci, nie všetko naraz.' },
  { emoji: '🤝', title: 'Jedna dohoda', hint: 'Vyberte jednu vec, ktorú budete tento mesiac naozaj robiť. Zapíšte ju nižšie.' },
];

/** Či už je dohoda za daný mesiac. */
export const hasAgreement = (agreements, key = monthKey()) => agreements.some((a) => a.month === key);

const STATES = { active: '💪 Plníme', done: '✅ Splnené' };

export function render(el, ctx) {
  let agreements = [];
  const top = h('div', { class: 'stack' });
  const list = h('div', { class: 'stack' });
  el.append(header('rozhovor', 'Mesačný rozhovor'), top, list);

  const draw = () => {
    const doneThisMonth = hasAgreement(agreements);
    fill(top, h('section', { class: 'card stack talk-intro' + (doneThisMonth ? '' : ' card-soon') },
      doneThisMonth
        ? h('p', {}, `Rozhovor za ${monthName(monthKey())} máte za sebou. 💞`)
        : h('p', {}, `Rozhovor za ${monthName(monthKey())} vás ešte čaká.`),
      h('p', { class: 'small' }, 'Sadnite si spolu, odložte telefóny a appka vás prevedie štyrmi otázkami. Odpovede sa nikam nepíšu, uloží sa iba dohoda.'),
      h('button', { class: 'btn primary big', onclick: () => guide(ctx) }, doneThisMonth ? 'Začať znova' : 'Začať rozhovor')));

    const sorted = [...agreements].sort((a, b) => (b.month || '').localeCompare(a.month || '') || (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
    fill(list,
      h('h3', { class: 'cat-title' }, '🤝 Naše dohody'),
      sorted.length ? sorted.map((a) => h('article', { class: 'card agreement' + (a.state === 'done' ? ' muted-card' : '') },
        h('div', { class: 'small muted' }, monthName(a.month)),
        h('p', { class: 'agreement-text' }, a.text),
        h('div', { class: 'row between' },
          h('div', { class: 'chips' }, ...Object.entries(STATES).map(([k, l]) => h('button', {
            type: 'button', class: 'chip' + ((a.state || 'active') === k ? ' on' : ''),
            onclick: () => update('agreements', a.id, { state: k }),
          }, l))),
          confirmButton('✕', () => remove('agreements', a.id)))))
        : empty('🤝', 'Zatiaľ žiadna dohoda. Prvá vznikne po prvom rozhovore.'));
  };

  return watch('agreements', (v) => { agreements = v; draw(); });
}

function guide() {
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
        h('div', { class: 'talk-emoji' }, s.emoji),
        h('div', { class: 'small muted' }, `${step + 1}. z ${STEPS.length}`),
        h('h2', {}, s.title),
        h('p', { class: 'muted' }, s.hint)),
      last && text,
      h('div', { class: 'row' },
        step > 0 && h('button', { class: 'btn', type: 'button', onclick: () => { step--; draw(); } }, '← Späť'),
        last
          ? h('button', { class: 'btn primary grow', type: 'button', onclick: save }, 'Uložiť dohodu')
          : h('button', { class: 'btn primary grow', type: 'button', onclick: () => { step++; draw(); } }, 'Ďalej →')));
    if (last) setTimeout(() => text.focus(), 100);
  };
  async function save() {
    const t = text.value.trim();
    if (!t) { text.focus(); return; }
    close();
    await add('agreements', { text: t, month: monthKey(), state: 'active', private: false });
    toast('Dohoda uložená 🤝');
  }
  draw();
}
