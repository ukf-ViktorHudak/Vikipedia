// Tváre: každý z páru má svoj tvar a farbu. Výraz tváre ukazuje jeho dnešný Stav dňa.
import { h, isoDate } from './ui.js';

const INK = 'var(--face-ink)';

/** Kvetinový tvar: kruh so zvlneným okrajom. */
const FLOWER = (() => {
  let d = '';
  for (let i = 0; i < 120; i++) {
    const a = (i / 120) * Math.PI * 2;
    const r = 44 + 3.6 * Math.cos(a * 9);
    d += `${i ? 'L' : 'M'}${(50 + r * Math.cos(a)).toFixed(1)} ${(50 + r * Math.sin(a)).toFixed(1)}`;
  }
  return d + 'z';
})();
const SHAPES = { square: 'M50 4C85 4 96 15 96 50S85 96 50 96 4 85 4 50 15 4 50 4z', flower: FLOWER };

const line = (d, w = 5) => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const eyes = (ry = 6) => `<g class="eye" fill="${INK}"><ellipse cx="35" cy="42" rx="5" ry="${ry}"/><ellipse cx="65" cy="42" rx="5" ry="${ry}"/></g>`;
const heart = (x) => `<path transform="translate(${x} 42)" d="M0 9C-16-2-8-12 0-5 8-12 16-2 0 9z" fill="${INK}"/>`;
// Kľúčom je emoji uložené v databáze (kolekcia status), aby staré stavy fungovali ďalej.
const LOOKS = {
  '😄': eyes() + `<path d="M31 57h38c0 26-38 26-38 0z" fill="${INK}"/>`,
  '🙂': eyes() + line('M35 60c8 11 22 11 30 0'),
  '😐': eyes() + line('M37 65h26'),
  '😴': line('M27 43c4 5 11 5 15 0M58 43c4 5 11 5 15 0') + `<ellipse cx="50" cy="66" rx="6" ry="7" fill="${INK}"/>`,
  '😔': eyes() + line('M36 70c7-10 21-10 28 0'),
  '😤': eyes(5) + line('M25 29l16 7M75 29l-16 7') + line('M36 67l7-5 7 5 7-5 7 5', 4.5),
  '🤒': line('M29 37l11 10M40 37L29 47M60 37l11 10M71 37L60 47', 4.5) + line('M36 66c5-6 9 5 14 0s9 5 14 0', 4.5),
  '🥰': heart(34) + heart(66) + line('M35 61c8 10 22 10 30 0'),
};
export const NEUTRAL = '🙂';

const state = { people: [], square: null, statuses: [] };

export const people = () => state.people.slice(0, 2);

/** Kto má ktorý tvar. Predvolene má kvetinu ten, komu meno končí na „a“; v Nastaveniach sa to dá vymeniť. */
export function shapeOf(id, all = state.people, square = state.square) {
  if (square && all.some((p) => p.id === square)) return id === square ? 'square' : 'flower';
  const flower = all.find((p) => /a$/i.test((p.name || '').trim())) || (all.length > 1 && all[1]);
  return flower && flower.id === id ? 'flower' : 'square';
}

/** Dnešná nálada človeka (emoji) alebo null, keď si ju dnes nenastavil. */
export function moodOf(id) {
  const s = state.statuses.find((x) => x.id === id);
  return s && s.date === isoDate() ? s.emoji : null;
}

function svg(shape, emoji) {
  return `<svg viewBox="0 0 100 100" aria-hidden="true"><path d="${SHAPES[shape]}" fill="var(--p-${shape})"/>${LOOKS[emoji] || LOOKS[NEUTRAL]}</svg>`;
}

/** Tvár podľa tvaru, bez človeka (prihlásenie ešte nevie, kto sme). Obsah je pevný, nie od používateľa, preto innerHTML. */
export function shapeFace(shape, emoji, size = 56) {
  const el = h('span', { class: `face face-${shape}`, style: { width: `${size}px`, height: `${size}px` } });
  el.innerHTML = svg(shape, emoji);
  return el;
}

/** Tvár človeka s pevne daným výrazom (napr. vo výbere nálady). */
export const moodFace = (id, emoji, size) => shapeFace(shapeOf(id), emoji, size);

/** Živá tvár človeka; keď si zmení náladu, prekreslí sa sama. id 'both' = obe tváre. */
export function face(id, size = 32) {
  if (id === 'both') {
    return h('span', { class: 'duo', role: 'img', 'aria-label': 'Obaja' }, ...people().map((p) => face(p.id, size - 2)));
  }
  const el = moodFace(id, moodOf(id) || NEUTRAL, size);
  el.dataset.who = id;
  el.setAttribute('role', 'img');
  el.setAttribute('aria-label', state.people.find((p) => p.id === id)?.name || '');
  return el;
}

/** Nové údaje o ľuďoch, tvaroch alebo náladách; prekreslí všetky tváre na obrazovke. */
export function setFaces(patch) {
  Object.assign(state, patch);
  document.querySelectorAll('.face[data-who]').forEach((el) => {
    const id = el.dataset.who;
    el.className = `face face-${shapeOf(id)}`;
    el.innerHTML = svg(shapeOf(id), moodOf(id) || NEUTRAL);
  });
}

/** Krátke poskočenie tváre (odmena za hotovú vec). */
export function hop(id, root = document) {
  const el = root.querySelector(`.face[data-who="${id}"]`);
  if (!el) return;
  el.classList.remove('hop');
  void el.offsetWidth;
  el.classList.add('hop');
}

/** Výber človeka ťuknutím na tvár. options = [[id, meno], …] */
export function facePicker(options, value, onChange) {
  const box = h('div', { class: 'face-pick', role: 'radiogroup' });
  const draw = (val) => box.replaceChildren(...options.map(([v, label]) => h('button', {
    type: 'button', role: 'radio', 'aria-checked': String(v === val), class: v === val ? 'on' : '',
    onclick: () => { draw(v); onChange(v); },
  }, face(v, 40), h('span', {}, label))));
  draw(value);
  return box;
}
