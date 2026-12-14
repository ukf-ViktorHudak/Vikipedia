// Easter egg: počítadlo, ako dlho sme spolu.
// Otvorí sa podržaním ikonky pri nadpise „Viac“ (1,5 s).
// Dátum začiatku je v databáze (settings/couple), nie v kóde.
import { h, sheet, fill, isoDate } from '../ui.js';
import { watchSetting, saveSetting } from '../data.js';
import { together, nextMilestone, plural } from '../calc.js';

const W = {
  y: ['rok', 'roky', 'rokov'],
  m: ['mesiac', 'mesiace', 'mesiacov'],
  d: ['deň', 'dni', 'dní'],
};

/**
 * „Tajné“ podržanie: drž prvok 1,5 s (ikonka sa pomaly nafukuje) a otvorí sa počítadlo.
 * Podržanie namiesto ťukania – rýchle ťukanie na iPhone priblíži (zoomne) stránku.
 */
export function secretHold(el, onOpen, ms = 1500) {
  let timer = null;
  const stop = () => { clearTimeout(timer); timer = null; el.classList.remove('holding'); };
  el.classList.add('egg');
  el.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    stop();
    el.classList.add('holding');
    timer = setTimeout(() => { stop(); if (navigator.vibrate) navigator.vibrate(30); onOpen(); }, ms);
  });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => el.addEventListener(ev, stop));
  el.addEventListener('contextmenu', (e) => e.preventDefault());
  return el;
}

export function open() {
  const body = h('div', { class: 'spolu' });
  const hearts = h('div', { class: 'spolu-hearts', 'aria-hidden': 'true' },
    ...Array.from({ length: 14 }, (_, i) => h('span', {
      style: { left: `${(i * 7.3 + 3) % 96}%`, animationDelay: `${(i * 0.37) % 3}s`, fontSize: `${14 + (i * 5) % 14}px` },
    }, i % 3 ? '🩵' : '💙')));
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
      h('p', { class: 'center' }, value ? 'Zmeniť dátum, odkedy ste spolu:' : 'Odkedy ste spolu? 💌'),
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
      h('div', { class: 'spolu-big' }, '💙'),
      h('p', { class: 'center' }, 'Spolu ste už'),
      h('p', { class: 'spolu-text center' }, text),
      h('p', { class: 'spolu-total center' }, `${tg.total} ${plural(tg.total, W.d)} 🩵`),
      ms && h('p', { class: 'muted small center' },
        ms.in === 0 ? `Dnes je ${ms.label}! 🎉` : `O ${ms.in} ${plural(ms.in, W.d)} oslávite ${ms.label}.`),
      h('button', { class: 'btn small', type: 'button', onclick: () => { editing = true; draw(); } }, 'Zmeniť dátum'));
  };

  const unsub = watchSetting('couple', (d) => { since = d.since || null; draw(); });
  const close = sheet('Psst… 🤫', body);
  // keď sa panel zavrie, prestaň sledovať databázu
  const obs = new MutationObserver(() => { if (!body.isConnected) { unsub(); obs.disconnect(); } });
  obs.observe(document.body, { childList: true });
  return close;
}
