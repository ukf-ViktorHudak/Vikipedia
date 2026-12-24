// Spomienky – krátky zápis, dátum a až 3 fotky.
// Fotky sa NEukladajú do Firebase Storage (to je len na platenom pláne), ale zmenšené priamo do Firestore:
// malý náhľad je v spomienke, plná fotka v kolekcii memoryPhotos a načíta sa až po otvorení.
import { h, header, sheet, confirmButton, empty, fill, isoDate, toast } from '../ui.js';
import { watch, update, remove, removeMany, getOne, newId, put } from '../data.js';
import { face } from '../faces.js';
import { icon } from '../icons.js';
import { fitSize, onThisDay, yearsAgo } from '../calc.js';

export const MAX_PHOTOS = 3;
const FULL_PX = 1280;
const THUMB_PX = 360;
const MAX_CHARS = 900_000; // Firestore dovolí najviac ~1 MB na dokument

const MONTHS = ['januára', 'februára', 'marca', 'apríla', 'mája', 'júna', 'júla', 'augusta', 'septembra', 'októbra', 'novembra', 'decembra'];
const dayText = (iso) => { const [, m, d] = iso.split('-').map(Number); return `${d}. ${MONTHS[m - 1]}`; };
const dateText = (iso) => { const [y, m, d] = iso.split('-').map(Number); return `${d}. ${MONTHS[m - 1]} ${y}`; };

/** Zmenší fotku v telefóne a vráti ju ako text (data URL, JPEG). */
async function shrink(file, max, quality) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const [w, hgt] = fitSize(img.naturalWidth, img.naturalHeight, max);
    const c = document.createElement('canvas');
    c.width = w; c.height = hgt;
    c.getContext('2d').drawImage(img, 0, 0, w, hgt);
    return c.toDataURL('image/jpeg', quality);
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function prepare(file) {
  let full = await shrink(file, FULL_PX, 0.8);
  if (full.length > MAX_CHARS) full = await shrink(file, 1024, 0.65);
  if (full.length > MAX_CHARS) full = await shrink(file, 800, 0.55);
  const thumb = await shrink(file, THUMB_PX, 0.7);
  return { full, thumb };
}

export function render(el, ctx) {
  let memories = [];
  const list = h('div', { class: 'stack' });
  el.append(header('spomienky', 'Spomienky', h('button', { class: 'btn primary', onclick: () => edit() }, '+ Spomienka')), list);

  /** S fotkou: veľká fotka a pod ňou text. Bez fotky: farebný lístok. */
  const card = (m) => {
    const n = (m.thumbs || []).length;
    return h('button', { class: 'memory' + (n ? '' : ' block'), type: 'button', style: '--k: var(--s-spomienky)', onclick: () => open(m) },
      n > 0 && h('span', { class: 'memory-thumbs n' + n }, ...m.thumbs.map((t) => h('img', { src: t, alt: '', loading: 'lazy' }))),
      h('span', { class: 'stack-tight' },
        h('span', { class: 'small' }, dayText(m.date)),
        h('span', { class: 'memory-title' }, m.title),
        m.text && h('span', { class: 'clamp' }, m.text)));
  };

  const draw = () => {
    if (!memories.length) return fill(list, empty('Zapíšte si prvú spoločnú spomienku.'));
    const sorted = [...memories].sort((a, b) => b.date.localeCompare(a.date));
    const today = onThisDay(memories);
    const years = [...new Set(sorted.map((m) => m.date.slice(0, 4)))];
    fill(list,
      today.length > 0 && h('section', { class: 'stack' }, h('h2', { class: 'group-title' }, 'V tento deň'),
        ...today.map((m) => h('button', { class: 'block today', type: 'button', style: '--k: var(--s-rande)', onclick: () => open(m) },
          h('span', { class: 'strong' }, yearsAgo(m.date)), h('span', { class: 'memory-title' }, m.title)))),
      years.map((y) => h('section', { class: 'stack' }, h('h2', { class: 'home-title' }, y), ...sorted.filter((m) => m.date.startsWith(y)).map(card))));
  };

  async function open(m) {
    const photos = h('div', { class: 'stack' }, ...(m.thumbs || []).map((t) => h('img', { class: 'memory-photo', src: t, alt: '' })));
    const close = sheet(m.title, h('div', { class: 'stack' },
      h('div', { class: 'with-ico muted' }, m.owner && face(m.owner, 28), dateText(m.date)),
      m.text && h('p', { class: 'pre' }, m.text),
      photos,
      h('button', { class: 'btn', onclick: () => { close(); edit(m); } }, 'Upraviť')));
    // Plné fotky sa dočítajú až teraz (šetrí dáta aj limity zadarmo).
    const full = await Promise.all((m.photoIds || []).map((id) => getOne('memoryPhotos', id).catch(() => null)));
    full.forEach((p, i) => { if (p?.data && photos.children[i]) photos.children[i].src = p.data; });
  }

  function edit(m) {
    // existujúce fotky: { id, thumb }; nové: { file, thumb (náhľad v prehliadači) }
    const photos = (m?.photoIds || []).map((id, i) => ({ id, thumb: m.thumbs?.[i] }));
    const removed = [];
    const title = h('input', { class: 'input', value: m?.title || '', placeholder: 'Čo sa stalo? (napr. Prvý spoločný výlet)', maxlength: 100, required: true });
    const date = h('input', { class: 'input', type: 'date', value: m?.date || isoDate(), required: true });
    const text = h('textarea', { class: 'input', rows: 4, placeholder: 'Pár viet, nech si to pamätáte…', maxlength: 3000 }, m?.text || '');
    const grid = h('div', { class: 'photo-edit' });
    const picker = h('input', { type: 'file', accept: 'image/*', multiple: true, hidden: true, onchange: () => {
      const files = [...picker.files].slice(0, MAX_PHOTOS - photos.length);
      files.forEach((f) => photos.push({ file: f, thumb: URL.createObjectURL(f) }));
      if (picker.files.length > files.length) toast(`Najviac ${MAX_PHOTOS} fotky na spomienku`);
      picker.value = '';
      drawGrid();
    } });
    const drawGrid = () => fill(grid,
      photos.map((p, i) => h('div', { class: 'photo-tile' }, h('img', { src: p.thumb, alt: '' }),
        h('button', { type: 'button', class: 'photo-x', 'aria-label': 'Odstrániť fotku', onclick: () => { if (p.id) removed.push(p.id); photos.splice(i, 1); drawGrid(); } }, '✕'))),
      photos.length < MAX_PHOTOS && h('button', { type: 'button', class: 'photo-tile add', onclick: () => picker.click() }, icon('plus', 26), 'Fotka'));
    drawGrid();
    const saveBtn = h('button', { class: 'btn primary big' }, 'Uložiť');
    const err = h('p', { class: 'error' });

    const close = sheet(m ? 'Upraviť spomienku' : 'Nová spomienka', h('form', {
      class: 'stack',
      onsubmit: async (e) => {
        e.preventDefault();
        if (!title.value.trim() || !date.value) return;
        saveBtn.disabled = true; saveBtn.textContent = 'Ukladám fotky…';
        try {
          const id = m?.id || newId('memories');
          const photoIds = [];
          const thumbs = [];
          for (const p of photos) {
            if (p.id) { photoIds.push(p.id); thumbs.push(p.thumb); continue; }
            const { full, thumb } = await prepare(p.file);
            const pid = newId('memoryPhotos');
            await put('memoryPhotos', pid, { memoryId: id, data: full });
            photoIds.push(pid); thumbs.push(thumb);
          }
          const data = { title: title.value.trim(), date: date.value, md: date.value.slice(5), text: text.value.trim(), photoIds, thumbs };
          if (m) await update('memories', id, data); else await put('memories', id, data);
          if (removed.length) await removeMany('memoryPhotos', removed);
          close();
        } catch (ex) {
          console.error(ex);
          err.textContent = 'Uloženie sa nepodarilo. Skús menšiu fotku alebo to skús znova.';
          saveBtn.disabled = false; saveBtn.textContent = 'Uložiť';
        }
      },
    },
    title, date, text,
    h('div', { class: 'field' }, h('span', { class: 'small muted' }, `Fotky (najviac ${MAX_PHOTOS}, appka ich zmenší)`), grid, picker),
    err, saveBtn,
    m && confirmButton('Zmazať spomienku aj fotky', async () => {
      close();
      await removeMany('memoryPhotos', m.photoIds || []);
      await remove('memories', m.id);
    }, 'btn danger')));
    if (!m) setTimeout(() => title.focus(), 300);
  }

  const unsub = watch('memories', (v) => { memories = v.filter((m) => m.date); draw(); });
  return unsub;
}
