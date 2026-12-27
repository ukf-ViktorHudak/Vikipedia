// Wishlist – moje želania (druhý ich vidí) + tajné darčeky pre partnera (druhý ich nikdy nevidí).
import { h, header, sheet, segmented, confirmButton, empty, fill, toast } from '../ui.js';
import { icon } from '../icons.js';
import { swipe, removeUndo } from '../swipe.js';
import { watch, watchMine, add, update, remove } from '../data.js';

const safeUrl = (u) => { try { const x = new URL(u); return /^https?:$/.test(x.protocol) ? x.href : null; } catch { return null; } };
const linkEl = (u) => safeUrl(u) && h('a', { class: 'link with-ico', href: safeUrl(u), target: '_blank', rel: 'noopener noreferrer', onclick: (e) => e.stopPropagation() }, icon('odkaz', 17), 'Otvoriť odkaz');

export function render(el, ctx) {
  let wishes = [];
  let gifts = [];
  let tab = localStorage.getItem('wishTab') || 'mine';
  const pName = () => ctx.partner?.name || 'Partner';
  const tabs = h('div');
  const body = h('div', { class: 'stack cols' });
  const addBtn = h('button', { class: 'btn primary', onclick: () => (tab === 'gifts' ? editGift(ctx) : editWish()) }, '+ Pridať');
  const sub = h('p', { class: 'sub' });
  el.append(header('wishlist', 'Wishlist', addBtn, sub, tabs), body);

  const drawTabs = () => fill(tabs, segmented('tab', [['mine', 'Moje želania'], ['theirs', `${pName()} si želá`], ['gifts', 'Tajné darčeky']], tab,
    (v) => { tab = v; localStorage.setItem('wishTab', v); draw(); }));

  const giftFor = (w) => gifts.find((g) => g.wishId === w.id);

  // Text je tlačidlo len pri mojich želaniach; odkaz je vždy samostatne vedľa.
  const wishRow = (w, mine) => {
    const g = !mine && giftFor(w);
    const text = [h('span', { class: 'todo-title' }, w.title),
      w.note && h('span', { class: 'small muted pre' }, w.note),
      w.price && h('span', { class: 'small strong' }, w.price)];
    return h('article', { class: 'todo-row wish' + (w.received ? ' done' : '') },
      h('div', { class: 'grow' },
        mine ? h('button', { class: 'todo-main', type: 'button', onclick: () => editWish(w) }, ...text) : h('div', { class: 'todo-main still' }, ...text),
        linkEl(w.link)),
      mine
        ? h('button', { class: 'btn small', onclick: () => update('wishes', w.id, { received: !w.received }) }, w.received ? 'Vrátiť' : 'Už to mám')
        : g ? h('span', { class: 'pill soon-pill' }, g.bought ? 'Kúpené' : 'Kupuješ ty')
          : h('button', { class: 'btn small primary', onclick: () => reserve(w) }, 'Kúpim to ja'));
  };

  const reserve = async (w) => {
    await add('gifts', { title: w.title, note: w.note || '', link: w.link || '', price: w.price || '', wishId: w.id, bought: false, private: true });
    toast('Pridané medzi tvoje tajné darčeky');
  };

  const giftRow = (g) => swipe(h('div', { class: 'todo-row' + (g.bought ? ' done' : '') },
    h('input', { type: 'checkbox', checked: !!g.bought, 'aria-label': 'Kúpené', onchange: (e) => update('gifts', g.id, { bought: e.target.checked }) }),
    h('button', { class: 'todo-main', type: 'button', onclick: () => editGift(ctx, g) },
      h('span', { class: 'todo-title' }, g.title),
      g.note && h('span', { class: 'small muted pre' }, g.note),
      h('span', { class: 'todo-meta' },
        g.wishId && h('span', {}, 'z wishlistu'),
        g.price && h('span', { class: 'strong' }, g.price))),
    linkEl(g.link)), () => removeUndo('gifts', g.id));

  const draw = () => {
    drawTabs();
    sub.textContent = {
      mine: `${pName()} ich vidí. Či už je niečo kúpené, sa nedozvieš.`,
      theirs: `Čo si vezmeš na starosť, vidíš iba ty.`,
      gifts: `Vidíš ich iba ty. ${pName()} ich otvoriť nemôže, stráži to databáza.`,
    }[tab];
    addBtn.hidden = tab === 'theirs';
    if (tab === 'mine') {
      const mine = wishes.filter((w) => w.owner === ctx.user.uid);
      const open = mine.filter((w) => !w.received);
      const got = mine.filter((w) => w.received);
      fill(body,
        open.length ? h('section', {}, open.map((w) => wishRow(w, true))) : empty('Čo by ťa potešilo? Pridaj prvé želanie.'),
        got.length > 0 && h('section', {}, h('h2', { class: 'group-title' }, 'Splnené'), got.map((w) => wishRow(w, true))));
    } else if (tab === 'theirs') {
      const theirs = wishes.filter((w) => w.owner !== ctx.user.uid && !w.received);
      fill(body,
        theirs.length ? h('section', {}, theirs.map((w) => wishRow(w, false))) : empty(`${pName()} zatiaľ nemá žiadne želania.`));
    } else {
      const open = gifts.filter((g) => !g.bought);
      const bought = gifts.filter((g) => g.bought);
      fill(body,
        gifts.length
          ? [open.length > 0 && h('section', {}, h('h2', { class: 'group-title' }, 'Nápady a plán'), ...open.map(giftRow)),
            bought.length > 0 && h('section', {}, h('h2', { class: 'group-title' }, 'Kúpené'), ...bought.map(giftRow))]
          : empty('Sem si zapisuj nápady na darčeky. Nikto iný ich neuvidí.'));
    }
  };

  function editWish(w) {
    const title = h('input', { class: 'input', value: w?.title || '', placeholder: 'Čo by ťa potešilo?', maxlength: 100, required: true });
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
  h('p', { class: 'small muted with-ico' }, icon('zamok', 16), 'Vidíš iba ty.'),
  h('button', { class: 'btn primary big' }, 'Uložiť'),
  g && confirmButton('Zmazať', () => { close(); remove('gifts', g.id); }, 'btn danger')));
  if (!g) setTimeout(() => title.focus(), 300);
}
