// Mazanie riadkov: na iPhone potiahnutím doľava, na PC košom, ktorý sa ukáže pri prejdení myšou.
import { h, toast } from './ui.js';
import { icon } from './icons.js';
import { removeLater, flushRemoved } from './data.js';

const START = 10; // px, od ktorých je to potiahnutie a nie ťuknutie
const LIMIT = 110; // px, od ktorých sa po pustení zmaže

/** Zmaže vec a na chvíľu ponúkne „Späť“. */
export function removeUndo(col, id, text = 'Zmazané') {
  const undo = removeLater(col, id);
  toast(text, () => { if (!undo()) toast('Už sa to nedá vrátiť'); });
}

// Keď appka odíde na pozadie, čakajúce zmazania sa dokončia a „Späť“ zmizne.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'hidden') return;
  if (flushRemoved()) document.querySelectorAll('.toast').forEach((t) => t.remove());
});

/** Obalí riadok tak, že sa dá potiahnutím doľava zmazať. */
export function swipe(row, onDelete) {
  // Tlačidlo je na telefóne skryté len očiam, čítačka obrazovky ho nájde.
  const button = h('button', { type: 'button', class: 'swipe-del', 'aria-label': 'Zmazať', onclick: onDelete }, icon('kos', 21));
  const wrap = h('div', { class: 'swipe' }, h('div', { class: 'swipe-back', 'aria-hidden': 'true' }, icon('kos', 21), 'Zmazať'), row, button);
  let press = null;
  let dx = 0;
  let swiped = false;
  const move = (x, smooth) => {
    row.style.transition = smooth ? 'transform .2s' : 'none';
    row.style.transform = x ? `translateX(${x}px)` : '';
    if (x) wrap.classList.add('open');
    else setTimeout(() => { if (!row.style.transform) wrap.classList.remove('open'); }, 200);
    wrap.classList.toggle('ready', x < -LIMIT);
  };
  row.addEventListener('pointerdown', (e) => {
    swiped = false;
    if (e.button || !e.isPrimary || e.pointerType === 'mouse') return;
    press = { x: e.clientX, y: e.clientY };
    dx = 0;
  });
  row.addEventListener('pointermove', (e) => {
    if (!press || !e.isPrimary) return;
    const x = e.clientX - press.x;
    if (!swiped) {
      if (Math.abs(e.clientY - press.y) > START || x > START) { press = null; return; }
      if (x > -START) return;
      swiped = true;
      row.setPointerCapture(e.pointerId);
    }
    dx = Math.min(0, x);
    move(dx);
  });
  row.addEventListener('pointerup', () => {
    if (!press) return;
    press = null;
    if (!swiped) return;
    if (dx >= -LIMIT) { move(0, true); return; }
    move(-wrap.offsetWidth, true);
    setTimeout(onDelete, 180);
  });
  row.addEventListener('pointercancel', () => { if (press && swiped) move(0, true); press = null; });
  // Po potiahnutí sa riadok nesmie zároveň otvoriť alebo odškrtnúť.
  wrap.addEventListener('click', (e) => { if (swiped) { swiped = false; e.preventDefault(); e.stopPropagation(); } }, true);
  return wrap;
}
