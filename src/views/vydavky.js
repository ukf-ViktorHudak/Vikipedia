// Spoločné výdavky – kto platil, ako sa to delí, kto komu dlží.
import { h, header, sheet, segmented, choice, confirmButton, empty, fill, isoDate, toast } from '../ui.js';
import { watch, add, update, remove } from '../data.js';
import { money, parseMoney, owedFor, balance, monthlyTotals } from '../calc.js';
import { monthKey, monthName } from './rande.js';
import { facePicker } from '../faces.js';

export const CATS = [
  ['jedlo', '🍝 Jedlo'],
  ['domacnost', '🏠 Domácnosť'],
  ['zabava', '🎉 Zábava'],
  ['vylety', '✈️ Výlety'],
  ['ine', '📦 Iné'],
];
const catLabel = (c) => CATS.find(([k]) => k === c)?.[1] || '📦 Iné';
const dateText = (iso) => { const [, m, d] = iso.split('-').map(Number); return `${d}. ${m}.`; };

export function render(el, ctx) {
  let items = [];
  let tab = 'list';
  const top = h('div');
  const body = h('div', { class: 'stack' });
  el.append(
    header('vydavky', 'Výdavky', h('button', { class: 'btn primary', onclick: () => edit(ctx) }, '+ Výdavok')),
    top,
    segmented('tab', [['list', 'Zoznam'], ['months', 'Po mesiacoch']], tab, (v) => { tab = v; draw(); }),
    body);

  const drawTop = () => {
    const b = balance(items, ctx.user.uid);
    const p = ctx.partner?.name || 'partner';
    const text = b === 0 ? 'Ste vyrovnaní 🤝'
      : b > 0 ? `${p} ti dlží ${money(b)}` : `${p} má u teba ${money(-b)}`;
    fill(top, h('div', { class: 'card status-card' + (b === 0 ? ' balance-ok' : '') },
      h('div', { class: 'status-emoji' }, b === 0 ? '🤝' : '💶'),
      h('div', { class: 'grow stack-tight' }, h('div', { class: 'strong' }, text.replace(' €', '\u00a0€')),
        h('div', { class: 'small muted' }, 'Bilancia všetkých výdavkov')),
      b !== 0 && ctx.partner && h('button', { class: 'btn small', onclick: () => settle(ctx, b) }, 'Vyrovnať')));
  };

  const row = (e) => {
    const settleRow = e.kind === 'settle';
    const who = ctx.name(e.paidBy);
    const meta = settleRow ? `${who} vyrovnal(a) dlh`
      : `Platil(a) ${who} · ${{ half: 'napoly', other: 'celé za druhého', self: 'len pre seba' }[e.split] || `druhý ${money(e.owed)}`}`;
    return h('div', { class: 'todo-row' },
      h('button', { class: 'todo-main', type: 'button', onclick: () => (settleRow ? null : edit(ctx, e)) },
        h('span', { class: 'todo-title' }, settleRow ? '🤝 Vyrovnanie' : e.title),
        h('span', { class: 'small muted' }, `${dateText(e.date)} · ${settleRow ? '' : catLabel(e.category) + ' · '}${meta}`)),
      h('span', { class: 'strong money' }, money(e.amount)),
      settleRow && confirmButton('✕', () => remove('expenses', e.id)));
  };

  const drawList = () => {
    if (!items.length) return fill(body, empty('🧾', 'Zatiaľ žiadne výdavky. Prvý pridáš cez plus dole.'));
    const sorted = [...items].sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
    const months = [...new Set(sorted.map((e) => e.date.slice(0, 7)))];
    fill(body, months.map((m) => h('section', { class: 'card' },
      h('h3', { class: 'cat-title' }, monthName(m)),
      ...sorted.filter((e) => e.date.startsWith(m)).map(row))));
  };

  const drawMonths = () => {
    const t = monthlyTotals(items);
    const keys = Object.keys(t).sort().reverse();
    if (!keys.length) return fill(body, empty('📊', 'Prehľad sa ukáže po prvom výdavku.'));
    fill(body, keys.map((m) => h('section', { class: 'card stack-tight' },
      h('div', { class: 'row between' }, h('h3', { class: 'cat-title' }, monthName(m) + (m === monthKey() ? ' (teraz)' : '')), h('span', { class: 'strong' }, money(t[m].total))),
      ...CATS.filter(([c]) => t[m].cats[c]).map(([c, l]) => h('div', { class: 'row between small' },
        h('span', {}, l),
        h('span', { class: 'bar-wrap' }, h('span', { class: 'bar', style: { width: `${Math.round(100 * t[m].cats[c] / t[m].total)}%` } })),
        h('span', { class: 'money' }, money(t[m].cats[c])))))));
  };

  const draw = () => { drawTop(); if (tab === 'list') drawList(); else drawMonths(); };
  const unsub = watch('expenses', (v) => { items = v.filter((e) => e.date && e.amount); draw(); });
  return unsub;
}

function settle(ctx, b) {
  // b > 0: partner dlží mne → zaplatil partner; b < 0: platím ja.
  const payer = b > 0 ? ctx.partner.id : ctx.user.uid;
  const amt = Math.abs(b);
  const close = sheet('Vyrovnať', h('div', { class: 'stack' },
    h('p', {}, payer === ctx.user.uid ? 'Vrátiš ' : `${ctx.name(payer)} vráti `, h('b', {}, money(amt)), '.'),
    h('p', { class: 'small muted' }, 'Zapíše sa vyrovnanie a bilancia bude nula. Peniaze si pošlite sami (appka nie je napojená na banku).'),
    h('button', { class: 'btn primary big', onclick: async () => {
      close();
      await add('expenses', { kind: 'settle', title: 'Vyrovnanie', amount: amt, owed: amt, paidBy: payer, date: isoDate(), category: 'ine' });
      toast('Vyrovnané 🤝');
    } }, '🤝 Vyrovnané')));
}

function edit(ctx, e) {
  const close = sheet(e ? 'Upraviť výdavok' : 'Nový výdavok', expenseForm(ctx, e, () => close()));
}

/** Formulár výdavku (používa ho aj veľké plus). */
export function expenseForm(ctx, e, close) {
  const people = [ctx.me, ctx.partner].filter(Boolean);
  let paidBy = e?.paidBy || ctx.user.uid;
  let category = e?.category || 'jedlo';
  let split = e?.split || 'half';
  const amount = h('input', { class: 'input', inputmode: 'decimal', placeholder: 'Suma v €', value: e ? (e.amount / 100).toFixed(2).replace('.', ',') : '', required: true });
  const title = h('input', { class: 'input', value: e?.title || '', placeholder: 'Za čo? (napr. nákup Lidl)', maxlength: 80, required: true });
  const date = h('input', { class: 'input', type: 'date', value: e?.date || isoDate() });
  const custom = h('input', { class: 'input', inputmode: 'decimal', placeholder: 'Koľko z toho platí druhý (€)', value: e?.split === 'custom' ? (e.owed / 100).toFixed(2).replace('.', ',') : '' });
  const customBox = h('div');
  const drawCustom = () => fill(customBox, split === 'custom' && custom);
  drawCustom();
  const err = h('p', { class: 'error' });
  const form = h('form', {
    class: 'stack',
    onsubmit: async (ev) => {
      ev.preventDefault();
      const cents = parseMoney(amount.value);
      if (!cents) { err.textContent = 'Zadaj sumu, napr. 12,50'; return; }
      const data = {
        title: title.value.trim(), amount: cents, paidBy, category, split, date: date.value || isoDate(),
        owed: owedFor(cents, split, parseMoney(custom.value) || 0),
      };
      if (!data.title) return;
      close();
      if (e) await update('expenses', e.id, data); else await add('expenses', data);
    },
  },
  amount, title,
  h('div', { class: 'field' }, h('span', { class: 'small muted' }, 'Kto platil'), facePicker(people.map((p) => [p.id, p.name]), paidBy, (v) => { paidBy = v; })),
  h('div', { class: 'field' }, h('span', { class: 'small muted' }, 'Ako to rozdeliť'),
    choice([['half', 'Napoly'], ['other', 'Celé za druhého'], ['self', 'Len pre seba'], ['custom', 'Inak']], split, (v) => { split = v; drawCustom(); }),
    customBox),
  h('div', { class: 'field' }, h('span', { class: 'small muted' }, 'Kategória'), choice(CATS, category, (v) => { category = v; })),
  h('label', { class: 'field' }, h('span', { class: 'small muted' }, 'Dátum'), date),
  err,
  h('button', { class: 'btn primary big' }, 'Uložiť'),
  e && confirmButton('Zmazať výdavok', () => { close(); remove('expenses', e.id); }, 'btn danger'));
  if (!e) setTimeout(() => amount.focus(), 300);
  return form;
}
