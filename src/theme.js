// Tmavý/svetlý režim – uložený len v tomto zariadení.
export const getTheme = () => localStorage.getItem('theme') || 'auto';

/**
 * Pruh s hodinami hore dostane farbu hlavičky práve otvorenej sekcie.
 * iPhone (iOS 26+) ju berie z pozadia stránky, staršie telefóny z theme-color, preto nastavujeme oboje.
 */
export function paintBar() {
  const el = document.querySelector('.hello, .hero, .sec-head:not(.plain)') || document.querySelector('.shell') || document.body;
  const c = document.createElement('canvas').getContext('2d');
  c.fillStyle = getComputedStyle(el).backgroundColor;
  c.fillRect(0, 0, 1, 1);
  const [r, g, b] = c.getImageData(0, 0, 1, 1).data;
  const color = `rgb(${r}, ${g}, ${b})`;
  document.documentElement.style.setProperty('--bar', color);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', color);
}

export function applyTheme() {
  const t = getTheme();
  const dark = t === 'dark' || (t === 'auto' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  paintBar();
}
export function setTheme(t) { localStorage.setItem('theme', t); applyTheme(); }
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);
