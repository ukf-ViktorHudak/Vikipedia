// Easter egg: počítadlo, ako dlho sme spolu.
// Otvorí sa 5 rýchlymi ťuknutiami na nadpis „Viac“.
// Dátum začiatku je v databáze (settings/couple), nie v kóde.
import { h, sheet, fill, isoDate } from '../ui.js';
import { watchSetting, saveSetting } from '../data.js';
import { moodFace, people } from '../faces.js';
import { icon } from '../icons.js';
import { together, nextMilestone, plural } from '../calc.js';

const W = {
  y: ['rok', 'roky', 'rokov'],
  m: ['mesiac', 'mesiace', 'mesiacov'],
  d: ['deň', 'dni', 'dní'],
};

/** Pripojí k prvku „tajné“ ťukanie: 5× do 2 sekúnd. */
export function secretTap(el, onOpen) {
  let taps = [];
  el.addEventListener('click', () => {
    const now = Date.now();
    taps = taps.filter((t) => now - t < 2000).concat(now);
    if (taps.length >= 5) { taps = []; onOpen(); }
  });
  return el;
}

export function open() {
  const body = h('div', { class: 'spolu' });
  const hearts = h('div', { class: 'spolu-hearts', 'aria-hidden': 'true' },
    ...Array.from({ length: 14 }, (_, i) => h('span', {
      style: { left: `${(i * 7.3 + 3) % 96}%`, animationDelay: `${(i * 0.37) % 3}s`, color: `var(--p-${i % 2 ? 'square' : 'flower'})` },
    }, icon('srdce', 16 + (i * 5) % 14))));
  let editing = false;
  let since = null;

  const form = (value) => {
    const input = h('input', { class: 'input', type: 'date', value: value || '', max: isoDate(), required: true });
    return h('form', { class: 'stack', onsubmit: async (e) => {
      e.preventDefault();
      if (!input.value) return;
      editing = false;
      await saveSetting('couple', { since: input.value });
    } },
      h('p', { class: 'center' }, value ? 'Zmeniť dátum, odkedy ste spolu:' : 'Odkedy ste spolu?'),
      input,
      h('button', { class: 'btn primary' }, 'Uložiť'));
  };

  const draw = () => {
    const tg = together(since);
    if (editing || !tg) return fill(body, hearts, form(since));
    const parts = [[tg.years, W.y], [tg.months, W.m], [tg.days, W.d]]
      .filter(([n]) => n > 0).map(([n, w]) => `${n} ${plural(n, w)}`);
    const text = parts.length ? parts.join(', ').replace(/, ([^,]*)$/, ' a $1') : 'odo dneška';
    const ms = nextMilestone(since);
    fill(body, hearts,
      h('div', { class: 'spolu-big' }, people().map((p) => moodFace(p.id, '🥰', 84))),
      h('p', { class: 'center' }, 'Spolu ste už'),
      h('p', { class: 'spolu-text center' }, text),
      h('p', { class: 'spolu-total center' }, `${tg.total} ${plural(tg.total, W.d)}`),
      ms && h('p', { class: 'muted small center' },
        ms.in === 0 ? `Dnes je ${ms.label}!` : `O ${ms.in} ${plural(ms.in, W.d)} oslávite ${ms.label}.`),
      h('button', { class: 'btn small', type: 'button', onclick: () => { editing = true; draw(); } }, 'Zmeniť dátum'));
  };

  const unsub = watchSetting('couple', (d) => { since = d.since || null; draw(); });
  const close = sheet('Psst…', body);
  // keď sa panel zavrie, prestaň sledovať databázu
  const obs = new MutationObserver(() => { if (!body.isConnected) { unsub(); obs.disconnect(); } });
  obs.observe(document.body, { childList: true });
  return close;
}
