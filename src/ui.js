// Malé pomôcky na tvorbu HTML bez frameworku.
import { icon } from './icons.js';
import { face } from './faces.js';
import { lockPage, unlockPage, pullToClose } from './potiahnutie.js';

/** h('button', { class: 'x', onclick: fn }, 'Text', ...) */
export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k in el && typeof v !== 'string') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat(Infinity)) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

/** Krátka správa dole. undo = funkcia pre tlačidlo „Späť“ (nepovinné). */
export function toast(msg, undo) {
  document.querySelectorAll('.toast').forEach((x) => x.remove());
  const t = h('div', { class: 'toast', role: 'status' }, msg,
    undo && h('button', { type: 'button', onclick: () => { undo(); t.remove(); } }, 'Späť'));
  document.body.append(t);
  setTimeout(() => t.classList.add('show'), 10);
  setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 300); }, undo ? 4500 : 2500);
}

/** Tlačidlo, ktoré treba ťuknúť dvakrát (namiesto otravného potvrdzovacieho okna). */
export function confirmButton(label, onConfirm, cls = 'icon-btn') {
  let armed = false;
  let timer;
  const b = h('button', {
    class: cls, type: 'button', 'aria-label': 'Zmazať',
    onclick: (e) => {
      e.stopPropagation();
      if (armed) { clearTimeout(timer); onConfirm(); return; }
      armed = true;
      b.classList.add('armed');
      b.textContent = 'Naozaj?';
      timer = setTimeout(() => { armed = false; b.classList.remove('armed'); b.textContent = label; }, 3000);
    },
  }, label);
  return b;
}

const sheets = []; // otvorené okná, posledné je navrchu
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !e.defaultPrevented) sheets.at(-1)?.(); });

/**
 * Spodný panel (bottom sheet) s formulárom. Vráti funkciu na zatvorenie; onClose sa zavolá pri každom zatvorení.
 * Zavrie sa krížikom, potiahnutím nadol, ťuknutím vedľa alebo klávesom Esc.
 * Keď človek zavrie rozrobený formulár inak než krížikom, na chvíľu sa ponúkne „Späť“.
 */
export function sheet(title, content, onClose) {
  let state = 'closed';
  let touched = false;
  let timer;
  const finish = () => { clearTimeout(timer); timer = null; onClose?.(); };
  const show = () => {
    state = 'open';
    lockPage();
    sheets.push(dismiss);
    document.body.append(wrap);
    requestAnimationFrame(() => wrap.classList.add('open'));
  };
  const hide = () => {
    state = 'closed';
    sheets.splice(sheets.indexOf(dismiss), 1);
    unlockPage();
    if (wrap.contains(document.activeElement)) document.activeElement.blur();
    wrap.classList.remove('open');
    setTimeout(() => { if (state === 'closed') wrap.remove(); }, 250);
  };
  const close = () => { if (state === 'open') { hide(); finish(); } };
  const unsaved = () => content.dataset.keep || touched
    || [...wrap.querySelectorAll('form :is(input:not([type="checkbox"], [type="file"]), textarea)')].some((x) => x.value !== x.defaultValue);
  function dismiss() {
    if (state !== 'open') return;
    if (!unsaved()) { close(); return; }
    hide();
    timer = setTimeout(finish, 5000);
    toast('Neuložené, okno je zavreté', () => { if (timer && state === 'closed') { clearTimeout(timer); timer = null; show(); } });
  }
  const panel = h('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
    h('div', { class: 'sheet-head' }, h('h2', {}, title), h('button', { class: 'sheet-x', type: 'button', onclick: close, 'aria-label': 'Zavrieť' }, '✕')),
    content);
  const wrap = h('div', { class: 'sheet-wrap', onclick: (e) => { if (e.target === wrap) dismiss(); } }, panel);
  // Zmena voľby vo formulári (čip, tvár, prepínač) je tiež rozrobená práca.
  panel.addEventListener('click', (e) => { if (e.target.closest('form [role="radio"], form .chip, form input[type="checkbox"]')) touched = true; });
  pullToClose(wrap, panel, dismiss);
  show();
  return close;
}

/** Prepínač s voľbami (segmented control). */
export function segmented(name, options, value, onChange) {
  const box = h('div', { class: 'seg', role: 'radiogroup' });
  const draw = (val) => {
    box.replaceChildren(...options.map(([v, label]) => h('button', {
      type: 'button', role: 'radio', 'aria-checked': String(v === val), class: v === val ? 'on' : '',
      onclick: () => { draw(v); onChange(v); },
    }, label)));
  };
  draw(value);
  return box;
}

export function privateToggle(checked, onChange) {
  return h('label', { class: 'switch-row' },
    h('input', { type: 'checkbox', checked, onchange: (e) => onChange(e.target.checked) }),
    h('span', { class: 'switch' }),
    h('span', { class: 'with-ico' }, icon('zamok', 18), 'Len pre mňa'));
}

/** Malý zámok pri veciach „len pre mňa“. */
export const lockMark = (x) => x.private && h('span', { class: 'lock-mark', role: 'img', 'aria-label': 'Len pre teba' }, icon('zamok', 15));

/** Prázdny zoznam: naše dve tváre a veta, čo s tým. */
export const empty = (text) => h('div', { class: 'empty' }, face('both', 64), h('p', {}, text));

// Sekcie bez farebnej hlavičky.
const PLAIN = ['viac', 'nastavenia'];

/**
 * Hlavička sekcie: pole s veľkým názvom a šípkou späť (pri sekciách z „Viac“).
 * Tlačidlo „+ Nová…“ sa neukazuje, spúšťa ho veľké plus v spodnej lište (main.js).
 */
export function header(id, title, ...extra) {
  extra.filter((x) => x instanceof HTMLElement && x.matches('.btn.primary')).forEach((b) => b.classList.add('head-add'));
  return h('header', { class: 'sec-head' + (PLAIN.includes(id) ? ' plain' : '') },
    h('div', { class: 'title-row' }, h('a', { class: 'back', href: '#/viac', 'aria-label': 'Späť na Viac' }, icon('back', 24)), h('h1', {}, title)), ...extra);
}

/** Dátum ako 'YYYY-MM-DD' v miestnom čase. */
export function isoDate(d = new Date()) {
  const z = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
}

/** Nahradí obsah prvku; null/false položky preskočí. */
export function fill(el, ...children) {
  el.replaceChildren(...children.flat(Infinity).filter((c) => c != null && c !== false));
}

/** Hodnotenie 1–5. symbol = 'hviezda' alebo 'srdce'. */
export function stars(value, onSet, symbol = 'hviezda') {
  const box = h('div', { class: 'stars', role: 'radiogroup' });
  const draw = (v) => box.replaceChildren(...[1, 2, 3, 4, 5].map((n) => h('button', {
    type: 'button', class: 'star' + (n <= v ? ' on' : ''), 'aria-label': `${n} z 5`,
    onclick: () => { draw(n); onSet(n); },
  }, icon(symbol, 28))));
  draw(value);
  return box;
}

/**
 * Hviezdičky 0,5–5 po polovičkách. Ľavá polovica hviezdičky = pol, pravá = celá.
 * Dá sa ťuknúť aj potiahnuť prstom; onSet sa zavolá až po pustení. Na PC sa hodnota ukáže už pri prejdení myšou.
 */
export function halfStars(value, onSet, label = 'Hodnotenie') {
  const cells = [1, 2, 3, 4, 5].map(() => h('span', { class: 'star' }, icon('hviezda', 28), h('span', { class: 'star-fill' }, icon('hviezda', 28))));
  const row = h('div', {
    class: 'stars half', role: 'slider', tabindex: '0', 'aria-label': label, 'aria-valuemin': '0', 'aria-valuemax': '5',
  }, ...cells);
  const out = h('span', { class: 'star-value', 'aria-hidden': 'true' });
  let pressed = false;
  const draw = (v) => {
    cells.forEach((c, i) => {
      c.classList.toggle('on', v >= i + 1);
      c.classList.toggle('part', v === i + 0.5);
    });
    const text = String(v).replace('.', ',');
    out.textContent = v ? text : '';
    row.setAttribute('aria-valuenow', String(v));
    row.setAttribute('aria-valuetext', v ? `${text} z 5` : 'bez hodnotenia');
  };
  const at = (e) => {
    const r = row.getBoundingClientRect();
    return Math.min(5, Math.max(0.5, Math.ceil(((e.clientX - r.left) / r.width) * 10) / 2));
  };
  const set = (v) => { value = v; draw(v); onSet(v); };
  const cancel = () => { pressed = false; draw(value); };
  row.addEventListener('pointerdown', (e) => {
    if (e.button || !e.isPrimary) return;
    pressed = true;
    row.setPointerCapture(e.pointerId);
    draw(at(e));
  });
  row.addEventListener('pointermove', (e) => { if (e.isPrimary && (pressed || e.pointerType === 'mouse')) draw(at(e)); });
  row.addEventListener('pointerup', (e) => { if (pressed && e.isPrimary) { pressed = false; set(at(e)); } });
  row.addEventListener('pointercancel', cancel);
  row.addEventListener('pointerleave', () => { if (!pressed) draw(value); });
  row.addEventListener('keydown', (e) => {
    const step = { ArrowRight: 0.5, ArrowUp: 0.5, ArrowLeft: -0.5, ArrowDown: -0.5 }[e.key];
    if (!step) return;
    e.preventDefault();
    const v = Math.min(5, Math.max(0.5, value + step));
    if (v !== value) set(v);
  });
  draw(value);
  return h('div', { class: 'star-row' }, row, out);
}

/** Hviezdičky len na pozretie (hodnotenie toho druhého). */
export function starsView(value, label) {
  const text = String(value).replace('.', ',');
  return h('div', { class: 'star-row' },
    h('div', { class: 'stars view', role: 'img', 'aria-label': `${label}: ${text} z 5` }, ...[1, 2, 3, 4, 5].map((n) => h('span', {
      class: 'star' + (value >= n ? ' on' : value === n - 0.5 ? ' part' : ''),
    }, icon('hviezda', 28), h('span', { class: 'star-fill' }, icon('hviezda', 28))))),
    h('span', { class: 'star-value', 'aria-hidden': 'true' }, text));
}

/** Výber jednej možnosti ako „čipy“ (zalomia sa na viac riadkov, keď je možností veľa). */
export function choice(options, value, onChange) {
  const box = h('div', { class: 'chips', role: 'radiogroup' });
  const draw = (val) => box.replaceChildren(...options.map(([v, label]) => h('button', {
    type: 'button', role: 'radio', 'aria-checked': String(v === val), class: 'chip' + (v === val ? ' on' : ''),
    onclick: () => { draw(v); onChange(v); },
  }, label)));
  draw(value);
  return box;
}
