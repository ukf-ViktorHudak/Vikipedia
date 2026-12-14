// Odkazy – lístky na chladničke. Zostanú, kým ich niekto nezmaže.
import { h, header, sheet, confirmButton, privateToggle, empty } from '../ui.js';
import { watch, add, update, remove } from '../data.js';

const COLORS = ['yellow', 'pink', 'mint', 'sky', 'lilac'];

export function render(el, ctx) {
  const list = h('div', { class: 'notes-grid' });
  el.append(
    header('odkazy', 'Odkazy', h('button', { class: 'btn primary', onclick: () => edit(ctx) }, '+ Nový')),
    list);

  return watch('notes', (notes) => {
    notes.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
    if (!notes.length) return list.replaceChildren(empty('🧲', 'Chladnička je prázdna. Nechaj odkaz!'));
    list.replaceChildren(...notes.map((n) => h('article', {
      class: `note note-${n.color || 'yellow'}`, onclick: () => edit(ctx, n),
    },
      h('p', { class: 'note-text' }, n.text),
      h('footer', {},
        h('span', { class: 'small' }, n.private ? '🔒 ' : '', ctx.name(n.owner)),
        confirmButton('✕', () => remove('notes', n.id))))));
  });
}

function edit(ctx, note) {
  let color = note?.color || COLORS[Math.floor(Math.random() * COLORS.length)];
  let priv = note?.private || false;
  const text = h('textarea', { class: 'input', rows: 4, maxlength: 500, placeholder: 'Napíš odkaz…', required: true }, note?.text || '');
  const swatches = h('div', { class: 'swatches' });
  const drawSw = () => swatches.replaceChildren(...COLORS.map((c) => h('button', {
    type: 'button', class: `swatch note-${c}` + (c === color ? ' on' : ''), 'aria-label': c,
    onclick: () => { color = c; drawSw(); },
  })));
  drawSw();
  const canPrivate = !note || note.owner === ctx.user.uid;
  const close = sheet(note ? 'Upraviť odkaz' : 'Nový odkaz', h('form', {
    class: 'stack',
    onsubmit: async (e) => {
      e.preventDefault();
      const data = { text: text.value.trim(), color, private: priv };
      if (!data.text) return;
      close();
      if (note) await update('notes', note.id, data); else await add('notes', data);
    },
  }, text, swatches, canPrivate && privateToggle(priv, (v) => { priv = v; }),
  h('button', { class: 'btn primary big' }, 'Uložiť')));
  setTimeout(() => text.focus(), 300);
}
