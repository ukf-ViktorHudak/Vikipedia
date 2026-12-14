// Wishlist – moje želania (druhý ich vidí) + tajné darčeky pre partnera (druhý ich nikdy nevidí).
import { h, header, sheet, segmented, confirmButton, empty, fill, toast } from '../ui.js';
import { watch, watchMine, add, update, remove } from '../data.js';

const safeUrl = (u) => { try { const x = new URL(u); return /^https?:$/.test(x.protocol) ? x.href : null; } catch { return null; } };
const linkEl = (u) => safeUrl(u) && h('a', { class: 'small link', href: safeUrl(u), target: '_blank', rel: 'noopener noreferrer', onclick: (e) => e.stopPropagation() }, '🔗 odkaz');

export function render(el, ctx) {
  let wishes = [];
  let gifts = [];
  let tab = localStorage.getItem('wishTab') || 'mine';
  const pName = () => ctx.partner?.name || 'Partner';
  const tabs = h('div');
  const body = h('div', { class: 'stack' });
  const addBtn = h('button', { class: 'btn primary', onclick: () => (tab === 'gifts' ? editGift(ctx) : editWish()) }, '+ Pridať');
  el.append(header('wishlist', 'Wishlist', addBtn), tabs, body);

  const drawTabs = () => fill(tabs, segmented('tab', [['mine', 'Moje želania'], ['theirs', `${pName()} si želá`], ['gifts', '🤫 Darčeky']], tab,
    (v) => { tab = v; localStorage.setItem('wishTab', v); draw(); }));

  const giftFor = (w) => gifts.find((g) => g.wishId === w.id);

  const wishCard = (w, mine) => {
    const g = !mine && giftFor(w);
    return h('article', { class: 'card date-idea' + (w.received ? ' muted-card' : '') },
      h('button', { class: 'date-main', type: 'button', onclick: () => mine && editWish(w) },
        h('span', { class: 'todo-title' }, w.title),
        w.note && h('span', { class: 'small muted pre' }, w.note),
        h('span', { class: 'todo-meta' }, w.price && h('span', { class: 'pill' }, '💶 ', w.price), linkEl(w.link))),
      mine
        ? h('div', { class: 'row' }, w.received
          ? h('button', { class: 'btn small', onclick: () => update('wishes', w.id, { received: false }) }, 'Vrátiť medzi želania')
          : h('button', { class: 'btn small', onclick: () => update('wishes', w.id, { received: true }) }, '🎉 Dostal(a) som'))
        : h('div', { class: 'row' }, g
          ? h('span', { class: 'pill soon-pill' }, g.bought ? '✓ Kúpené (vieš len ty)' : '🎁 Kupuješ ty (vieš len ty)')
          : h('button', { class: 'btn small primary', onclick: () => reserve(w) }, '🎁 Kúpim to ja')));
  };

  const reserve = async (w) => {
    await add('gifts', { title: w.title, note: w.note || '', link: w.link || '', price: w.price || '', wishId: w.id, bought: false, private: true });
    toast('Pridané medzi tvoje tajné darčeky 🤫');
  };

  const giftRow = (g) => h('div', { class: 'todo-row' + (g.bought ? ' done' : '') },
    h('input', { type: 'checkbox', checked: !!g.bought, 'aria-label': 'Kúpené', onchange: (e) => update('gifts', g.id, { bought: e.target.checked }) }),
    h('button', { class: 'todo-main', type: 'button', onclick: () => editGift(ctx, g) },
      h('span', { class: 'todo-title' }, g.title),
      g.note && h('span', { class: 'small muted pre' }, g.note),
      h('span', { class: 'todo-meta' },
        g.wishId && h('span', { class: 'pill' }, '⭐ z wishlistu'),
        g.price && h('span', { class: 'pill' }, '💶 ', g.price),
        linkEl(g.link))),
    confirmButton('✕', () => remove('gifts', g.id)));

  const draw = () => {
    drawTabs();
    addBtn.hidden = tab === 'theirs';
    if (tab === 'mine') {
      const mine = wishes.filter((w) => w.owner === ctx.user.uid);
      const open = mine.filter((w) => !w.received);
      const got = mine.filter((w) => w.received);
      fill(body,
        h('p', { class: 'small muted' }, `${pName()} tieto želania vidí, aby vedel(a), čo ti kúpiť. Neuvidíš, či už niečo kúpil(a).`),
        open.length ? open.map((w) => wishCard(w, true)) : empty('⭐', 'Čo by si chcel(a) dostať? Pridaj prvé želanie.'),
        got.length > 0 && h('h3', { class: 'cat-title' }, '🎉 Splnené'), got.map((w) => wishCard(w, true)));
    } else if (tab === 'theirs') {
      const theirs = wishes.filter((w) => w.owner !== ctx.user.uid && !w.received);
      fill(body,
        h('p', { class: 'small muted' }, `Keď ťukneš „Kúpim to ja“, uloží sa to medzi tvoje tajné darčeky. ${pName()} to neuvidí.`),
        theirs.length ? theirs.map((w) => wishCard(w, false)) : empty('🤔', `${pName()} zatiaľ nemá žiadne želania.`));
    } else {
      const open = gifts.filter((g) => !g.bought);
      const bought = gifts.filter((g) => g.bought);
      fill(body,
        h('div', { class: 'card secret-note small' }, `🔒 Tento zoznam vidíš iba ty. ${pName()} ho nemôže otvoriť – stráži to databáza, nie len appka.`),
        gifts.length
          ? [open.length > 0 && h('section', { class: 'card' }, h('h3', { class: 'cat-title' }, '💡 Nápady a plán'), ...open.map(giftRow)),
            bought.length > 0 && h('section', { class: 'card muted-card' }, h('h3', { class: 'cat-title' }, '✓ Kúpené'), ...bought.map(giftRow))]
          : empty('🎁', 'Sem si zapisuj nápady na darčeky. Nikto iný ich neuvidí.'));
    }
  };

  function editWish(w) {
    const title = h('input', { class: 'input', value: w?.title || '', placeholder: 'Čo by si chcel(a)?', maxlength: 100, required: true });
    const note = h('textarea', { class: 'input', rows: 2, placeholder: 'Poznámka (veľkosť, farba…)', maxlength: 500 }, w?.note || '');
    const price = h('input', { class: 'input', value: w?.price || '', placeholder: 'Približná cena (nepovinné)', maxlength: 30 });
    const link = h('input', { class: 'input', type: 'url', value: w?.link || '', placeholder: 'Odkaz na obchod (nepovinné)', maxlength: 500 });
    const close = sheet(w ? 'Upraviť želanie' : 'Nové želanie', h('form', {
      class: 'stack',
      onsubmit: async (e) => {
        e.preventDefault();
        const data = { title: title.value.trim(), note: note.value.trim(), price: price.value.trim(), link: safeUrl(link.value.trim()) || '' };
        if (!data.title) return;
        close();
        if (w) await update('wishes', w.id, data); else await add('wishes', { ...data, received: false });
      },
    }, title, note, price, link,
    h('button', { class: 'btn primary big' }, 'Uložiť'),
    w && confirmButton('Zmazať želanie', () => { close(); remove('wishes', w.id); }, 'btn danger')));
    if (!w) setTimeout(() => title.focus(), 300);
  }

  const u1 = watch('wishes', (v) => { wishes = v; draw(); });
  const u2 = watchMine('gifts', (v) => { gifts = v; draw(); });
  return () => { u1(); u2(); };
}

function editGift(ctx, g) {
  const title = h('input', { class: 'input', value: g?.title || '', placeholder: 'Nápad na darček', maxlength: 100, required: true });
  const note = h('textarea', { class: 'input', rows: 2, placeholder: 'Poznámka (na kedy, kde kúpiť…)', maxlength: 500 }, g?.note || '');
  const price = h('input', { class: 'input', value: g?.price || '', placeholder: 'Cena (nepovinné)', maxlength: 30 });
  const link = h('input', { class: 'input', type: 'url', value: g?.link || '', placeholder: 'Odkaz (nepovinné)', maxlength: 500 });
  const close = sheet(g ? 'Upraviť darček' : 'Tajný nápad na darček', h('form', {
    class: 'stack',
    onsubmit: async (e) => {
      e.preventDefault();
      const data = { title: title.value.trim(), note: note.value.trim(), price: price.value.trim(), link: safeUrl(link.value.trim()) || '' };
      if (!data.title) return;
      close();
      if (g) await update('gifts', g.id, data); else await add('gifts', { ...data, bought: false, wishId: null, private: true });
    },
  }, title, note, price, link,
  h('p', { class: 'small muted' }, '🔒 Vidíš iba ty.'),
  h('button', { class: 'btn primary big' }, 'Uložiť'),
  g && confirmButton('Zmazať', () => { close(); remove('gifts', g.id); }, 'btn danger')));
  if (!g) setTimeout(() => title.focus(), 300);
}
