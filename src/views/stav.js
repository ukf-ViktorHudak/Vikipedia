// Stav dňa – každý si nastaví náladu (tvár + krátka veta). Platí len dnes.
import { h, header, sheet, confirmButton, fill, isoDate } from '../ui.js';
import { watchStatuses, setMyStatus, clearMyStatus } from '../data.js';
import { face, moodFace } from '../faces.js';

// Emoji ostáva v databáze ako kľúč nálady; na obrazovke sa kreslí ako tvár.
export const MOODS = [
  ['😄', 'Super'], ['🙂', 'Dobre'], ['😐', 'Nič moc'], ['😴', 'Únava'],
  ['😔', 'Smútok'], ['😤', 'Nervy'], ['🤒', 'Choroba'], ['🥰', 'Láska'],
];

/** Stav platí iba v deň, keď bol nastavený. */
export const isToday = (s, today = isoDate()) => !!s && s.date === today;
export const label = (emoji) => MOODS.find(([e]) => e === emoji)?.[1] || '';

/** Výber mojej nálady. Vracia { el, set(statuses) }; onSave sa zavolá po ťuknutí na tvár. */
function picker(ctx, onSave) {
  let my = null;
  let filled = false;
  // Pole na vetu sa vytvorí raz, aby sa rozpísaný text nezmazal, keď druhý zmení stav.
  const text = h('input', { class: 'input', maxlength: 80, placeholder: 'Krátka veta (nepovinné)', 'aria-label': 'Krátka veta' });
  const grid = h('div', { class: 'mood-grid', role: 'radiogroup' });
  const tools = h('div');
  const save = (emoji) => { setMyStatus({ emoji, text: text.value.trim(), date: isoDate() }); onSave?.(emoji); };
  const draw = () => {
    fill(grid, MOODS.map(([e, l]) => h('button', {
      type: 'button', role: 'radio', 'aria-checked': String(my?.emoji === e), class: 'mood' + (my?.emoji === e ? ' on' : ''), onclick: () => save(e),
    }, moodFace(ctx.user.uid, e, 54), l)));
    fill(tools, my && h('div', { class: 'row between' },
      h('button', { type: 'button', class: 'btn small', onclick: () => save(my.emoji) }, 'Uložiť vetu'),
      confirmButton('Zrušiť môj stav', clearMyStatus, 'btn small')));
  };
  draw();
  return {
    el: h('div', { class: 'stack' }, text, grid, tools, h('p', { class: 'small muted' }, 'Platí len dnes, o polnoci zmizne.')),
    set(statuses) {
      const mine = statuses.find((s) => s.id === ctx.user.uid);
      my = isToday(mine) ? mine : null;
      if (!filled) { text.value = text.defaultValue = my?.text || ''; filled = true; }
      draw();
    },
  };
}

/** Rýchly výber nálady v paneli (ťuknutie na svoju tvár na Domove). */
export function moodSheet(ctx, statuses, onSave) {
  const p = picker(ctx, () => { close(); onSave?.(); });
  p.set(statuses);
  const close = sheet('Ako sa dnes máš?', p.el);
}

export function render(el, ctx) {
  let statuses = [];
  const theirsBox = h('div');
  const p = picker(ctx);
  el.append(header('stav', 'Stav dňa', theirsBox), h('h2', { class: 'group-title' }, 'Ako sa dnes máš?'), p.el);

  const draw = () => {
    const theirs = ctx.partner && statuses.find((s) => s.id === ctx.partner.id);
    fill(theirsBox, ctx.partner && h('div', { class: 'head-who' }, face(ctx.partner.id, 72),
      h('div', {}, h('strong', {}, ctx.partner.name),
        h('div', {}, isToday(theirs) ? (theirs.text || label(theirs.emoji)) : 'Dnes zatiaľ bez nálady'))));
    p.set(statuses);
  };

  const unsub = watchStatuses((v) => { statuses = v; draw(); });
  const onVis = () => document.visibilityState === 'visible' && draw();
  document.addEventListener('visibilitychange', onVis);
  return () => { unsub(); document.removeEventListener('visibilitychange', onVis); };
}
