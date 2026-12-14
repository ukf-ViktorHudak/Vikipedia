// Výlety – plánované výlety s odpočtom a zoznamom balenia.
import { h, header, sheet, segmented, confirmButton, empty, fill, toast } from '../ui.js';
import { watch, add, update, remove, removeMany, watchSetting, saveSetting } from '../data.js';
import { tripState, countdown } from '../calc.js';

const dateText = (iso) => { if (!iso) return ''; const [y, m, d] = iso.split('-').map(Number); return `${d}. ${m}.${y !== new Date().getFullYear() ? ' ' + y : ''}`; };
const range = (t) => (t.to && t.to !== t.from ? `${dateText(t.from)} – ${dateText(t.to)}` : dateText(t.from));

export function render(el, ctx) {
  let trips = [];
  let packing = [];
  let template = [];
  let openId = null;
  const body = h('div', { class: 'stack' });
  el.append(body);

  const tripCard = (t) => {
    const items = packing.filter((p) => p.tripId === t.id);
    const done = items.filter((p) => p.done).length;
    const state = tripState(t);
    return h('button', { class: 'card trip-card' + (state === 'past' ? ' muted-card' : ''), type: 'button', onclick: () => { openId = t.id; draw(); } },
      h('div', { class: 'row between' },
        h('span', { class: 'todo-title' }, t.title),
        state !== 'past' && h('span', { class: 'pill due' + (state === 'now' ? ' now' : '') }, countdown(t))),
      h('span', { class: 'small muted' }, [t.place, range(t)].filter(Boolean).join(' · ')),
      items.length > 0 && h('span', { class: 'small' }, `🧳 Zbalené ${done} / ${items.length}`));
  };

  const drawList = () => {
    const upcoming = trips.filter((t) => tripState(t) !== 'past').sort((a, b) => (a.from || '9').localeCompare(b.from || '9'));
    const past = trips.filter((t) => tripState(t) === 'past').sort((a, b) => b.from.localeCompare(a.from));
    fill(body,
      header('vylety', 'Výlety', h('button', { class: 'btn primary', onclick: () => edit() }, '+ Výlet')),
      !trips.length && empty('🗺️', 'Kam pôjdete? Pridajte prvý výlet.'),
      upcoming.length > 0 && h('h3', { class: 'cat-title' }, '✈️ Plánujeme'), upcoming.map(tripCard),
      past.length > 0 && h('h3', { class: 'cat-title' }, '📍 Boli sme'), past.map(tripCard));
  };

  let detail = null; // { id, dyn } – formulár sa vytvorí raz, aby sa pri písaní nestratil text
  const drawDetail = (t) => {
    if (detail?.id !== t.id || !body.contains(detail.dyn)) buildDetail(t);
    refreshDetail(t);
  };

  const buildDetail = (t) => {
    const who = { v: 'both' };
    const input = h('input', { class: 'input', placeholder: 'Čo zbaliť?', maxlength: 80, autocomplete: 'off', enterkeyhint: 'done' });
    const form = h('form', { class: 'stack', onsubmit: (e) => {
      e.preventDefault();
      const text = input.value.trim();
      if (!text) return;
      add('packing', { tripId: t.id, text, who: who.v, done: false });
      input.value = ''; input.focus();
    } }, h('div', { class: 'add-row' }, input, h('button', { class: 'btn primary' }, 'Pridať')),
    segmented('who', ctx.whoOptions().map(([v, l]) => [v, v === 'both' ? 'Spoločné' : l]), who.v, (v) => { who.v = v; }));
    const hero = h('div');
    const count = h('h3', { class: 'cat-title' });
    const dyn = h('div', { class: 'stack' });
    detail = { id: t.id, dyn, hero, count };
    fill(body,
      h('header', { class: 'page-head' },
        h('button', { class: 'btn small', onclick: () => { openId = null; draw(); } }, '← Výlety'),
        h('button', { class: 'btn small', onclick: () => edit(trips.find((x) => x.id === t.id)) }, 'Upraviť')),
      hero, count, form, dyn);
  };

  const refreshDetail = (t) => {
    const items = packing.filter((p) => p.tripId === t.id);
    const row = (p) => h('label', { class: 'check-row' + (p.done ? ' done' : '') },
      h('input', { type: 'checkbox', checked: p.done, onchange: (e) => update('packing', p.id, { done: e.target.checked }) }),
      h('span', { class: 'grow' }, p.text),
      h('span', { class: 'pill' }, p.who === 'both' ? 'Spoločné' : ctx.name(p.who)),
      confirmButton('✕', () => remove('packing', p.id)));
    const groups = [...ctx.whoOptions().map(([v]) => v)].map((w) => {
      const g = items.filter((p) => (p.who || 'both') === w).sort((a, b) => Number(a.done) - Number(b.done) || a.text.localeCompare(b.text, 'sk'));
      return g.length ? h('section', { class: 'card' }, h('h3', { class: 'cat-title' }, w === 'both' ? '🧳 Spoločné' : `👤 ${ctx.name(w)}`), ...g.map(row)) : null;
    });

    const addTemplate = async () => {
      const have = new Set(items.map((p) => p.text.toLowerCase()));
      const missing = template.filter((x) => !have.has(x.text.toLowerCase()));
      await Promise.all(missing.map((x) => add('packing', { tripId: t.id, text: x.text, who: x.who || 'both', done: false })));
      toast(missing.length ? `Pridané: ${missing.length}` : 'Všetko zo základu už je v zozname');
    };
    const saveTemplate = async () => {
      await saveSetting('packing', { items: items.map((p) => ({ text: p.text, who: p.who === 'both' ? 'both' : p.who })) });
      toast('Uložené ako základný zoznam');
    };
    const done = items.filter((p) => p.done).length;

    fill(detail.hero, h('section', { class: 'card trip-hero stack-tight' },
      h('h1', {}, t.title),
      h('div', { class: 'muted' }, [t.place, range(t)].filter(Boolean).join(' · ')),
      h('div', { class: 'trip-count' }, countdown(t)),
      t.note && h('p', { class: 'small pre' }, t.note)));
    detail.count.textContent = `🧳 Balenie ${items.length ? `(${done} / ${items.length})` : ''}`;
    fill(detail.dyn,
      h('div', { class: 'row wrap' },
        template.length > 0 && h('button', { class: 'btn small', onclick: addTemplate }, `+ Základ (${template.length})`),
        items.length > 0 && h('button', { class: 'btn small', onclick: saveTemplate }, 'Uložiť ako základ'),
        done > 0 && confirmButton('Odškrtnúť všetko', () => Promise.all(items.filter((p) => p.done).map((p) => update('packing', p.id, { done: false }))), 'btn small')),
      items.length ? groups : empty('🎒', template.length ? 'Zoznam je prázdny. Skús „+ Základ“.' : 'Pridaj, čo treba zbaliť. Neskôr si zoznam môžeš uložiť ako základ pre ďalšie výlety.'));
  };

  const draw = () => {
    const t = openId && trips.find((x) => x.id === openId);
    if (t) drawDetail(t); else { openId = null; detail = null; drawList(); }
  };

  function edit(t) {
    const title = h('input', { class: 'input', value: t?.title || '', placeholder: 'Názov (napr. Víkend v Tatrách)', maxlength: 80, required: true });
    const place = h('input', { class: 'input', value: t?.place || '', placeholder: 'Kam', maxlength: 80 });
    const from = h('input', { class: 'input', type: 'date', value: t?.from || '' });
    const to = h('input', { class: 'input', type: 'date', value: t?.to || '' });
    const note = h('textarea', { class: 'input', rows: 3, placeholder: 'Poznámka (ubytovanie, lístky…)', maxlength: 1000 }, t?.note || '');
    const close = sheet(t ? 'Upraviť výlet' : 'Nový výlet', h('form', {
      class: 'stack',
      onsubmit: async (e) => {
        e.preventDefault();
        const data = { title: title.value.trim(), place: place.value.trim(), from: from.value || null, to: to.value || null, note: note.value.trim() };
        if (!data.title) return;
        if (data.from && data.to && data.to < data.from) [data.from, data.to] = [data.to, data.from];
        close();
        if (t) await update('trips', t.id, data);
        else { const ref = await add('trips', data); openId = ref.id; draw(); }
      },
    },
    title, place,
    h('div', { class: 'grid2' },
      h('label', { class: 'field' }, h('span', { class: 'small muted' }, 'Od'), from),
      h('label', { class: 'field' }, h('span', { class: 'small muted' }, 'Do'), to)),
    note,
    h('button', { class: 'btn primary big' }, 'Uložiť'),
    t && confirmButton('Zmazať výlet aj zoznam balenia', async () => {
      close(); openId = null;
      await removeMany('packing', packing.filter((p) => p.tripId === t.id).map((p) => p.id));
      await remove('trips', t.id);
    }, 'btn danger')));
    if (!t) setTimeout(() => title.focus(), 300);
  }

  const u1 = watch('trips', (v) => { trips = v; draw(); });
  const u2 = watch('packing', (v) => { packing = v; draw(); });
  const u3 = watchSetting('packing', (v) => { template = v.items || []; draw(); });
  return () => { u1(); u2(); u3(); };
}
