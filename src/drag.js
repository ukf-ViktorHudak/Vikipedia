// Presúvanie dlaždíc ťahaním, ako appky na ploche iPhonu.
// Dotyk: podržať a ťahať (bežný posun prstom stránku ďalej roluje). Myš: chytiť a ťahať.

const HOLD = 350; // ms podržania, kým sa dlaždica zdvihne
const SLOP = 8; // px, o ktoré sa prst alebo myš môže pohnúť, kým to nie je posun
const EDGE = 90; // px od kraja obrazovky, kde sa stránka sama roluje

/**
 * Zapne presúvanie detí mriežky. onDrop(from, to) sa zavolá po pustení na inom mieste.
 * Počas ťahania sa poradie v stránke nemení, dlaždice sa len posúvajú cez transform
 * (keby sa prvok počas dotyku premiestnil, prehliadač by dotyk stratil).
 */
export function sortable(grid, { onDrop, onEnd }) {
  let press = null; // stlačené, ešte sa neťahá
  let drag = null;
  let skipClick = false;

  const shift = (el, slot, home) => { el.style.transform = slot === home ? '' : `translate(${slot.x - home.x}px, ${slot.y - home.y}px)`; };

  function start() {
    clearTimeout(press.timer);
    const items = [...grid.children];
    const from = items.indexOf(press.el);
    if (from < 0) { press = null; return; }
    const slots = items.map((el) => ({ x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight }));
    drag = { ...press, items, slots, from, to: from, scroll: window.scrollY, frame: 0 };
    press = null;
    grid.classList.add('sorting');
    drag.el.classList.add('lifted');
    window.getSelection()?.removeAllRanges();
    place();
    tick();
  }

  /** Posunie zdvihnutú dlaždicu za prstom a ostatné uhnú. */
  function place() {
    const { el, items, slots, from } = drag;
    const dx = drag.x - drag.x0;
    const dy = drag.y - drag.y0 + window.scrollY - drag.scroll;
    el.style.transform = `translate(${dx}px, ${dy}px) scale(1.05)`;
    const cx = slots[from].x + dx;
    const cy = slots[from].y + dy;
    let to = 0;
    let best = Infinity;
    slots.forEach((s, i) => {
      const d = (s.x - cx) ** 2 + (s.y - cy) ** 2;
      if (d < best) { best = d; to = i; }
    });
    if (to === drag.to) return;
    drag.to = to;
    items.forEach((item, i) => {
      if (i === from) return;
      const at = i > from && i <= to ? i - 1 : i < from && i >= to ? i + 1 : i;
      shift(item, slots[at], slots[i]);
    });
  }

  /** Pri hornom a dolnom kraji obrazovky roluje stránku. */
  function tick() {
    if (!drag) return;
    const over = drag.y < EDGE ? drag.y - EDGE : Math.max(0, drag.y - (window.innerHeight - EDGE));
    if (over) {
      const y = window.scrollY;
      window.scrollBy(0, Math.max(-1, Math.min(1, over / EDGE)) * 16);
      if (window.scrollY !== y) place();
    }
    drag.frame = requestAnimationFrame(tick);
  }

  function finish(save) {
    clearTimeout(press?.timer);
    press = null;
    if (!drag) return;
    const d = drag;
    drag = null;
    cancelAnimationFrame(d.frame);
    // Klik, ktorý príde hneď po pustení, nemá otvoriť detail.
    skipClick = true;
    setTimeout(() => { skipClick = false; }, 50);
    const to = save ? d.to : d.from;
    if (!save) d.items.forEach((el) => { if (el !== d.el) el.style.transform = ''; });
    d.el.classList.add('landing');
    shift(d.el, d.slots[to], d.slots[d.from]);
    setTimeout(() => {
      grid.classList.remove('sorting');
      d.el.classList.remove('lifted', 'landing');
      d.items.forEach((el) => { el.style.transform = ''; });
      if (to !== d.from) onDrop(d.from, to);
      onEnd();
    }, 180);
  }

  grid.addEventListener('pointerdown', (e) => {
    // Druhý prst počas ťahania alebo iné než ľavé tlačidlo myši nič nerobí.
    if (drag || press || !e.isPrimary || e.button || grid.classList.contains('sorting')) return;
    const el = [...grid.children].find((c) => c.contains(e.target));
    if (!el) return;
    press = { el, id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, mouse: e.pointerType === 'mouse' };
    if (!press.mouse) press.timer = setTimeout(start, HOLD);
  });

  const move = (e) => {
    const p = drag || press;
    if (!p || e.pointerId !== p.id) return;
    p.x = e.clientX;
    p.y = e.clientY;
    if (drag) return place();
    if (Math.hypot(p.x - p.x0, p.y - p.y0) < SLOP) return;
    if (p.mouse) start();
    else { clearTimeout(p.timer); press = null; }
  };
  const up = (e) => { if (e.pointerId === (drag || press)?.id) finish(true); };
  const cancel = (e) => { if (e.pointerId === (drag || press)?.id) finish(false); };
  const key = (e) => { if (e.key === 'Escape' && drag) finish(false); };
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', cancel);
  window.addEventListener('keydown', key);

  // Kým držím dlaždicu, stránka sa nesmie rolovať (iPhone to počúva iba cez touchmove).
  grid.addEventListener('touchmove', (e) => { if (drag) e.preventDefault(); }, { passive: false });
  grid.addEventListener('contextmenu', (e) => { if (drag || press?.timer) e.preventDefault(); });
  grid.addEventListener('dragstart', (e) => e.preventDefault());
  grid.addEventListener('click', (e) => { if (skipClick) { e.stopPropagation(); e.preventDefault(); } }, true);

  return {
    /** Ťahá sa alebo dosadá; vtedy sa mriežka nesmie prekresliť. */
    busy: () => grid.classList.contains('sorting'),
    destroy: () => {
      clearTimeout(press?.timer);
      if (drag) cancelAnimationFrame(drag.frame);
      press = drag = null;
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', cancel);
      window.removeEventListener('keydown', key);
    },
  };
}
