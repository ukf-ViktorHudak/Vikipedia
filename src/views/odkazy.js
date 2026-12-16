// Odkazy – lístky na chladničke. Zostanú, kým ich niekto nezmaže.
import { h, header, sheet, confirmButton, privateToggle, empty } from '../ui.js';
import { watch, add, update, remove } from '../data.js';
import { notifyNote } from '../push.js';

// Farby papierikov. Každý lístok dostane farbu automaticky podľa svojho ID
// (stále rovnakú), a dva lístky vedľa seba nikdy nemajú rovnakú farbu.
export const COLORS = ['yellow', 'orange', 'lime', 'mint', 'sky', 'blue'];

export function hash(str) {
  let x = 0;
  for (const ch of String(str)) x = (x * 31 + ch.codePointAt(0)) >>> 0;
  return x;
}

/** Farby pre zoradený zoznam lístkov: podľa ID, ale nikdy rovnaká ako susedná. */
export function noteColors(ids) {
  const out = [];
  ids.forEach((id, i) => {
    let c = hash(id) % COLORS.length;
    while (i > 0 && c === out[i - 1]) c = (c + 1) % COLORS.length;
    out.push(c);
  });
  return out.map((c) => COLORS[c]);
}

/** Mierne náklonenie lístka (-3° až 3°), stále rovnaké pre ten istý lístok. */
export const tilt = (id) => ((hash(id + 't') % 61) - 30) / 10;

export function render(el, ctx) {
  const list = h('div', { class: 'notes-grid' });
  el.append(
    header('odkazy', 'Odkazy', h('button', { class: 'btn primary', onclick: () => edit(ctx) }, '+ Nový')),
    list);

  return watch('notes', (notes) => {
    notes.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
    if (!notes.length) return list.replaceChildren(empty('🧲', 'Chladnička je prázdna. Nechaj odkaz!'));
    const colors = noteColors(notes.map((n) => n.id));
    list.replaceChildren(...notes.map((n, i) => h('article', {
      class: `note note-${colors[i]}`, style: `--tilt: ${tilt(n.id)}deg`, onclick: () => edit(ctx, n),
    },
      h('p', { class: 'note-text' }, n.text),
      h('footer', {},
        h('span', { class: 'small' }, n.private ? '🔒 ' : '', ctx.name(n.owner)),
        confirmButton('✕', () => remove('notes', n.id))))));
  });
}

function edit(ctx, note) {
  let priv = note?.private || false;
  const text = h('textarea', { class: 'input', rows: 4, maxlength: 500, placeholder: 'Napíš odkaz…', required: true }, note?.text || '');
  const canPrivate = !note || note.owner === ctx.user.uid;
  const close = sheet(note ? 'Upraviť odkaz' : 'Nový odkaz', h('form', {
    class: 'stack',
    onsubmit: async (e) => {
      e.preventDefault();
      const data = { text: text.value.trim(), private: priv };
      if (!data.text) return;
      close();
      if (note) await update('notes', note.id, data);
      else {
        const ref = await add('notes', data);
        if (!data.private) notifyNote(ref.id); // partnerovi hneď príde upozornenie
      }
    },
  }, text, canPrivate && privateToggle(priv, (v) => { priv = v; }),
  h('button', { class: 'btn primary big' }, 'Uložiť')));
  setTimeout(() => text.focus(), 300);
}
