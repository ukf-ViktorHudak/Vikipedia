// Tmavý/svetlý režim – uložený len v tomto zariadení.
export const getTheme = () => localStorage.getItem('theme') || 'auto';
export function applyTheme() {
  const t = getTheme();
  const dark = t === 'dark' || (t === 'auto' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#1c1517' : '#fbf5f2');
}
export function setTheme(t) { localStorage.setItem('theme', t); applyTheme(); }
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);
