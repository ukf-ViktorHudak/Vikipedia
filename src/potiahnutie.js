// Vyskakovacie okno na dotyk: potiahnutím nadol sa zavrie a stránka za ním sa nehýbe.

const CLOSE_PART = 0.28; // časť výšky okna, po ktorej sa okno po pustení zavrie
const CLOSE_MAX = 170; // px, viac netreba potiahnuť ani pri vysokom okne
const FLICK = 0.5; // px za ms: rýchle švihnutie nadol zavrie aj kratším ťahom

/** Má sa okno po pustení zavrieť? dy = potiahnutie v px, speed = rýchlosť na konci v px/ms. */
export const shouldClose = (dy, speed, height) => dy > Math.min(CLOSE_MAX, height * CLOSE_PART) || (dy > 24 && speed > FLICK);

// --- Stránka za oknom stojí, kým je otvorené aspoň jedno okno ---
let open = 0;
export function lockPage() {
  if (open++ > 0) return;
  const root = document.documentElement;
  const bar = window.innerWidth - root.clientWidth; // posuvník na PC, aby stránka neposkočila
  root.classList.add('locked');
  if (bar > 0) root.style.paddingRight = `${bar}px`;
}
export function unlockPage() {
  if (--open > 0) return;
  open = 0;
  document.documentElement.classList.remove('locked');
  document.documentElement.style.paddingRight = '';
}

/** Prvky od miesta dotyku až po okno, ktoré sa dajú v danom smere posúvať. */
function scrollers(target, sheet, axis) {
  const out = [];
  for (let el = target; el && el !== sheet.parentElement; el = el.parentElement) {
    const o = getComputedStyle(el)[axis === 'y' ? 'overflowY' : 'overflowX'];
    const more = axis === 'y' ? el.scrollHeight > el.clientHeight + 1 : el.scrollWidth > el.clientWidth + 1;
    if (more && (o === 'auto' || o === 'scroll')) out.push(el);
  }
  return out;
}

/** Zapne potiahnutie nadol. onClose sa zavolá, keď ho človek potiahne dosť. */
export function pullToClose(wrap, sheet, onClose) {
  let start = null; // { x, y, target }
  let mode = null; // 'pull' = ťahá sa okno, 'scroll' = posúva sa obsah, 'still' = nič sa nehýbe
  let dy = 0;
  let trail = []; // posledné polohy prsta { y, t } na výpočet rýchlosti

  const reset = () => { sheet.style.transition = sheet.style.transform = wrap.style.transition = wrap.style.background = ''; };
  const decide = (x, y) => {
    if (Math.abs(x) > Math.abs(y)) return scrollers(start.target, sheet, 'x').length || start.target.matches('input, textarea') ? 'scroll' : 'still';
    if (!sheet.contains(start.target)) return 'still';
    const list = scrollers(start.target, sheet, 'y');
    if (y > 0) return start.target.closest('.sheet-head') || list.every((el) => el.scrollTop <= 0) ? 'pull' : 'scroll';
    return list.some((el) => el.scrollTop + el.clientHeight < el.scrollHeight - 1) ? 'scroll' : 'still';
  };

  wrap.addEventListener('touchstart', (e) => {
    if (e.touches.length > 1) { if (mode === 'pull') reset(); start = null; mode = null; return; }
    const t = e.touches[0];
    start = { x: t.clientX, y: t.clientY, target: e.target };
    mode = null;
    dy = 0;
    trail = [{ y: t.clientY, t: e.timeStamp }];
  }, { passive: true });

  wrap.addEventListener('touchmove', (e) => {
    if (!start || e.touches.length > 1) return; // dva prsty = priblíženie
    const t = e.touches[0];
    if (!mode) {
      const x = t.clientX - start.x;
      const y = t.clientY - start.y;
      if (!x && !y) return;
      mode = decide(x, y);
      if (mode === 'pull') { start.y = t.clientY; sheet.style.transition = wrap.style.transition = 'none'; }
    }
    if (mode === 'scroll') return;
    if (e.cancelable) e.preventDefault();
    if (mode !== 'pull') return;
    dy = Math.max(0, t.clientY - start.y);
    trail = [...trail.filter((p) => e.timeStamp - p.t < 100), { y: t.clientY, t: e.timeStamp }];
    sheet.style.transform = `translateY(${dy}px)`;
    wrap.style.background = `rgba(8, 14, 28, ${0.5 * Math.max(0, 1 - dy / sheet.offsetHeight)})`;
  }, { passive: false });

  const end = (e) => {
    const pulled = mode === 'pull';
    // Prst, ktorý pred pustením zastal, už nešviha.
    const [a, b] = [trail[0], trail.at(-1)];
    const speed = b && b.t > a.t && e.timeStamp - b.t < 80 ? (b.y - a.y) / (b.t - a.t) : 0;
    start = null;
    mode = null;
    if (!pulled) return;
    const close = e.type === 'touchend' && shouldClose(dy, speed, sheet.offsetHeight);
    reset();
    if (close) onClose();
  };
  wrap.addEventListener('touchend', end);
  wrap.addEventListener('touchcancel', end);
}
