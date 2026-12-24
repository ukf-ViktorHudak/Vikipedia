// Veľké plus v spodnej lište: pridá úlohu, nákup, odkaz alebo výdavok odkiaľkoľvek.
import { h, sheet, fill } from './ui.js';
import { icon } from './icons.js';
import { todoForm } from './views/todo.js';
import { shopForm } from './views/nakup.js';
import { noteForm } from './views/odkazy.js';
import { expenseForm } from './views/vydavky.js';

const KINDS = [['todo', 'Úloha'], ['nakup', 'Nákup'], ['odkazy', 'Odkaz'], ['vydavky', 'Výdavok']];
export const isQuick = (id) => KINDS.some(([k]) => k === id);

/** kind = čo je predvolené, preset = priečinok novej úlohy ('f:…' / 't:…'). */
export function quickAdd(ctx, kind = 'todo', preset = null) {
  const kinds = h('div', { class: 'kinds', role: 'radiogroup', 'aria-label': 'Čo chceš pridať' });
  const box = h('div');
  let stop = null;
  const close = sheet('Pridať', h('div', { class: 'stack' }, kinds, box), () => stop?.());

  const draw = () => {
    stop?.(); stop = null;
    fill(kinds, KINDS.map(([k, l]) => h('button', {
      type: 'button', role: 'radio', 'aria-checked': String(k === kind), class: k === kind ? 'on' : '', style: `--k: var(--s-${k})`,
      onclick: () => { if (k !== kind) { kind = k; draw(); } },
    }, icon(k, 24), l)));
    if (kind === 'nakup') {
      const s = shopForm();
      stop = s.stop;
      fill(box, s.form);
    } else if (kind === 'odkazy') fill(box, noteForm(ctx, null, close));
    else if (kind === 'vydavky') fill(box, expenseForm(ctx, null, close));
    else fill(box, todoForm(ctx, null, { ...ctx.todoOpts(), preset }, close));
  };
  draw();
}
