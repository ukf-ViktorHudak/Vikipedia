// Spoločné výdavky – kto platil, ako sa to delí, kto komu dlží.
import { h, header, sheet, segmented, choice, confirmButton, empty, fill, isoDate, toast } from '../ui.js';
import { watch, add, update, remove } from '../data.js';
import { money, parseMoney, owedFor, balance, monthlyTotals } from '../calc.js';
import { monthName } from './rande.js';
import { face, facePicker } from '../faces.js';
import { swipe, removeUndo } from '../swipe.js';

export const CATS = [
  ['jedlo', 'Jedlo'],
  ['domacnost', 'Domácnosť'],
  ['zabava', 'Zábava'],
  ['vylety', 'Výlety'],
  ['ine', 'Iné'],
];
const catLabel = (c) => CATS.find(([k]) => k === c)?.[1] || 'Iné';
const dateText = (iso) => { const [, m, d] = iso.split('-').map(Number); return `${d}. ${m}.`; };

/** Hojdačka: kto zaplatil viac, je dole. tilt() nastaví sklon podľa bilancie (v centoch). */
function seesaw(ctx) {
  const beam = h('div', { class: 'beam' }, face(ctx.user.uid, 78), ctx.partner && face(ctx.partner.id, 78));
  return {
    el: h('div', { class: 'seesaw', 'aria-hidden': 'true' }, beam, h('div', { class: 'pivot' })),
    tilt(b) {
      const deg = b === 0 ? 0 : -Math.sign(b) * Math.min(12, 4 + Math.abs(b) / 1000);
      beam.style.setProperty('--tilt', `${deg}deg`);
    },
  };
}

const SPLIT = { half: 'napoly', other: 'celé za druhého', self: 'len pre seba' };

export function render(el, ctx) {
  let items = [];
  const saw = seesaw(ctx);
  const top = h('div', { class: 'saw-text' });
  // Na PC sú zoznam a súhrn vedľa seba, na telefóne sa medzi nimi prepína (styles.css).
  const list = h('div', { class: 'stack exp-list' });
  const months = h('aside', { class: 'stack exp-months' });
  const cols = h('div', { class: 'exp-cols' }, list, months);
  el.append(
    header('vydavky', 'Výdavky', h('button', { class: 'btn primary', onclick: () => edit(ctx) }, '+ Výdavok'), saw.el, top),
    h('div', { class: 'exp-seg' }, segmented('tab', [['list', 'Zoznam'], ['months', 'Po mesiacoch']], 'list', (v) => cols.classList.toggle('show-months', v === 'months'))),
    cols);

  const drawTop = () => {
    const b = balance(items, ctx.user.uid);
    const p = ctx.partner?.name || 'Partner';
    saw.tilt(b);
    fill(top,
      h('p', { class: 'saw-big' }, b === 0 ? 'Ste vyrovnaní' : `${b > 0 ? `${p} ti dlží` : `${p} má u teba`} ${money(Math.abs(b)).replace(' €', '\u00a0€')}`),
      b !== 0 && ctx.partner && h('button', { class: 'btn', onclick: () => settle(ctx, b) }, 'Vyrovnať'));
  };

  const row = (e) => {
    const settleRow = e.kind === 'settle';
    const text = [
      h('span', { class: 'todo-title' }, settleRow ? 'Vyrovnanie' : e.title),
      h('span', { class: 'small muted' }, [dateText(e.date), !settleRow && catLabel(e.category), settleRow ? `dlh vracia ${ctx.name(e.paidBy)}` : SPLIT[e.split] || `druhý ${money(e.owed)}`].filter(Boolean).join(', '))];
    return swipe(h('div', { class: 'todo-row' },
      settleRow ? h('div', { class: 'todo-main still' }, ...text) : h('button', { class: 'todo-main', type: 'button', onclick: () => edit(ctx, e) }, ...text),
      h('span', { class: 'strong money' }, money(e.amount)),
      face(e.paidBy, 32)), () => removeUndo('expenses', e.id, settleRow ? 'Vyrovnanie zmazané' : 'Výdavok zmazaný'));
  };

  const drawList = () => {
    if (!items.length) return fill(list, empty('Zatiaľ žiadne výdavky. Prvý pridáš cez plus.'));
    const sorted = [...items].sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
    const keys = [...new Set(sorted.map((e) => e.date.slice(0, 7)))];
    fill(list, keys.map((m) => h('section', {},
      h('h2', { class: 'group-title' }, monthName(m)),
      ...sorted.filter((e) => e.date.startsWith(m)).map(row))));
  };

  const barRow = (label, sum, of) => h('div', { class: 'cat-row' },
    h('span', {}, label), h('span', { class: 'money' }, money(sum)),
    h('span', { class: 'bar-wrap' }, h('span', { class: 'bar', style: { width: `${Math.round(100 * sum / of)}%` } })));

  const drawMonths = () => {
    const t = monthlyTotals(items);
    const keys = Object.keys(t).sort().reverse();
    if (!keys.length) return fill(months, empty('Prehľad sa ukáže po prvom výdavku.'));
    const max = Math.max(...keys.map((m) => t[m].total));
    fill(months, keys.length > 1 && h('section', { class: 'card' }, h('h2', { class: 'group-title' }, 'Spolu za mesiac'),
      keys.slice(0, 6).map((m) => barRow(monthName(m), t[m].total, max))),
    keys.map((m) => h('section', { class: 'month' },
      h('div', { class: 'row between' }, h('h2', { class: 'group-title' }, monthName(m)), h('span', { class: 'strong money' }, money(t[m].total))),
      ...CATS.filter(([c]) => t[m].cats[c]).sort(([a], [b]) => t[m].cats[b] - t[m].cats[a]).map(([c, l]) => barRow(l, t[m].cats[c], t[m].total)))));
  };

  const draw = () => { drawTop(); drawList(); drawMonths(); };
  return watch('expenses', (v) => { items = v.filter((e) => e.date && e.amount); draw(); });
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
      toast('Vyrovnané');
    } }, 'Vyrovnané')));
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
