// Rande – zásobník nápadov, randomizer, naplánované rande a počítadlo za mesiac.
import { h, header, sheet, segmented, confirmButton, privateToggle, lockMark, empty, toast, isoDate, stars, fill } from '../ui.js';
import { watch, add, update, remove, watchSetting, saveSetting } from '../data.js';
import { face } from '../faces.js';
import { icon } from '../icons.js';
import { swipe, removeUndo } from '../swipe.js';
import { MOODS, appMatching, pickFresh, pickBonus, toStoredIdea } from '../dateGen.js';

export const PLACES = [['doma', 'Doma'], ['vonku', 'Vonku']];
export const COSTS = [[0, 'Zadarmo'], [1, '€'], [2, '€€'], [3, '€€€']];
export const LENGTHS = [['kratke', 'Krátke'], ['pol', 'Pol dňa'], ['den', 'Celý deň']];
const MONTHS = ['január', 'február', 'marec', 'apríl', 'máj', 'jún', 'júl', 'august', 'september', 'október', 'november', 'december'];

const label = (list, v) => list.find(([k]) => k === v)?.[1] || '';
export const monthKey = (d = new Date()) => isoDate(d).slice(0, 7);
export const monthName = (key) => { const [y, m] = key.split('-').map(Number); return `${MONTHS[m - 1]} ${y}`; };

/** Nápady, ktoré vyhovujú filtrom (any = hocičo; cost = najviac toľko). Naplánované vynechá. */
export function matching(ideas, f) {
  return ideas.filter((i) => !i.plannedFor
    && (f.place === 'any' || i.place === f.place)
    && (f.cost === 'any' || (i.cost ?? 0) <= f.cost)
    && (f.length === 'any' || i.length === f.length));
}

/** Náhodný nápad; ak sa dá, iný než ten predchádzajúci. */
export function pickRandom(list, prevId, rnd = Math.random) {
  const pool = list.length > 1 ? list.filter((i) => i.id !== prevId) : list;
  return pool.length ? pool[Math.floor(rnd() * pool.length)] : null;
}

/** Počet rande v mesiacoch, napr. { '2026-12': 2 }. */
export function countByMonth(log) {
  const out = {};
  for (const l of log) if (l.date) out[l.date.slice(0, 7)] = (out[l.date.slice(0, 7)] || 0) + 1;
  return out;
}

/** „vonku, zadarmo, krátke“ */
const traits = (i) => [label(PLACES, i.place), label(COSTS, i.cost ?? 0), label(LENGTHS, i.length)].filter(Boolean).join(', ').toLowerCase();
const WEEKDAYS = ['nedeľa', 'pondelok', 'utorok', 'streda', 'štvrtok', 'piatok', 'sobota'];
const dayText = (iso) => { const [y, m, d] = iso.split('-').map(Number); return `${WEEKDAYS[new Date(y, m - 1, d).getDay()]} ${d}. ${m}.`; };
const dateText = (iso) => { const [y, m, d] = iso.split('-').map(Number); return `${d}. ${m}. ${y !== new Date().getFullYear() ? y : ''}`.trim(); };

export function render(el, ctx) {
  let ideas = [];
  let loaded = false;
  let log = [];
  let goal = 0;
  let tab = 'ideas';
  let lastPick = null;
  let source = 'ours'; // 'ours' = náš zásobník, 'app' = nápad od appky
  let appPick = null; // { idea, bonus }
  const seen = []; // id nápadov od appky, ktoré už padli (aby sa neopakovali)
  const filters = { place: 'any', cost: 'any', length: 'any', mood: 'any' };

  const counter = h('div');
  const body = h('div', { class: 'stack cols' });
  el.append(
    header('rande', 'Rande', h('button', { class: 'btn primary', onclick: () => edit(ctx) }, '+ Nápad'), counter,
      segmented('tab', [['ideas', 'Nápady'], ['random', 'Vylosovať'], ['history', 'Boli sme']], tab, (v) => { tab = v; draw(); })),
    body);

  const drawCounter = () => {
    const n = countByMonth(log)[monthKey()] || 0;
    fill(counter, h('div', { class: 'date-count' },
      h('div', { class: 'grow' },
        h('p', { class: 'sub' }, goal ? `${n} z ${goal} tento mesiac${n >= goal ? ', cieľ splnený' : ''}` : `${n} tento mesiac`),
        goal > 0 && h('div', { class: 'dots', 'aria-hidden': 'true' }, ...Array.from({ length: Math.max(goal, Math.min(n, 8)) }, (_, i) => h('i', { class: i < n ? 'on' : '' }, icon('srdce', 26))))),
      h('button', { class: 'btn', onclick: () => goalSheet(goal) }, goal ? 'Zmeniť cieľ' : 'Dať si cieľ')));
  };

  const ideaRow = (i) => h('div', { class: 'todo-row' },
    h('button', { class: 'todo-main', type: 'button', onclick: () => edit(ctx, i) },
      h('span', { class: 'todo-title' }, i.title, lockMark(i)),
      h('span', { class: 'small muted' }, traits(i)),
      i.note && h('span', { class: 'small muted clamp' }, i.note)),
    h('button', { class: 'btn small', onclick: () => planSheet(i) }, 'Naplánovať'));

  const plannedBlock = (i) => h('article', { class: 'block wide planned' },
    h('button', { class: 'todo-main', type: 'button', onclick: () => edit(ctx, i) },
      h('span', { class: 'strong' }, dayText(i.plannedFor)),
      h('h2', {}, i.title, lockMark(i)),
      h('span', { class: 'small' }, traits(i)),
      i.note && h('span', { class: 'small' }, i.note)),
    h('div', { class: 'row' },
      h('button', { class: 'btn small on-dark', onclick: () => doneSheet(ctx, i) }, 'Už bolo'),
      h('button', { class: 'btn small on-quiet', onclick: () => update('dates', i.id, { plannedFor: null }) }, 'Zrušiť plán')));

  const drawIdeas = () => {
    const planned = ideas.filter((i) => i.plannedFor).sort((a, b) => a.plannedFor.localeCompare(b.plannedFor));
    const rest = ideas.filter((i) => !i.plannedFor).sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
    if (!ideas.length) return fill(body, loaded && empty('Zásobník je prázdny. Pridaj prvý nápad na rande!'));
    fill(body,
      planned.length > 0 && h('div', { class: 'stack' }, planned.map(plannedBlock)),
      rest.length > 0 && h('section', {}, h('h2', { class: 'group-title' }, 'Zásobník'), rest.map(ideaRow)));
  };

  const drawRandom = () => {
    const chips = (key, opts) => h('div', { class: 'chips' },
      ...[['any', 'Hocičo'], ...opts].map(([v, l]) => h('button', {
        type: 'button', class: 'chip' + (filters[key] === v ? ' on' : ''),
        onclick: () => { filters[key] = v; lastPick = null; appPick = null; draw(); },
      }, l)));
    const sourceSwitch = h('div', { class: 'field' }, h('span', { class: 'small muted' }, 'Odkiaľ'),
      segmented('source', [['ours', 'Náš zásobník'], ['app', 'Od appky']], source, (v) => { source = v; lastPick = null; appPick = null; draw(); }));
    const filterCard = h('section', { class: 'card stack' },
      sourceSwitch,
      h('div', { class: 'field' }, h('span', { class: 'small muted' }, 'Kde'), chips('place', PLACES)),
      h('div', { class: 'field' }, h('span', { class: 'small muted' }, 'Najviac za'), chips('cost', COSTS)),
      h('div', { class: 'field' }, h('span', { class: 'small muted' }, 'Ako dlho'), chips('length', LENGTHS)),
      source === 'app' && h('div', { class: 'field' }, h('span', { class: 'small muted' }, 'Nálada'), chips('mood', MOODS)));
    if (source === 'app') return drawGenerator(filterCard);
    const pool = matching(ideas, filters);
    const result = h('div');
    const roll = () => showPick(pickRandom(pool, lastPick?.id));
    const showPick = (pick) => {
      lastPick = pick;
      fill(result, pick
        ? h('div', { class: 'pick-card stack pop' },
          h('div', { class: 'strong' }, 'Čo tak…'),
          h('h2', {}, pick.title),
          pick.note && h('p', {}, pick.note),
          h('p', { class: 'small' }, traits(pick)),
          h('div', { class: 'row' },
            h('button', { class: 'btn on-quiet', onclick: roll }, 'Ešte raz'),
            h('button', { class: 'btn on-dark', onclick: () => planSheet(pick) }, 'Berieme')))
        : null);
      result.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    };
    fill(body,
      filterCard,
      pool.length
        ? h('button', { class: 'btn primary big', onclick: roll }, icon('kocka', 22), `Vylosovať z ${pool.length === 1 ? '1 nápadu' : `${pool.length} nápadov`}`)
        : empty('Týmto filtrom nevyhovuje žiadny nápad.'),
      result);
    // Po zmene dát ponechaj zobrazený vylosovaný nápad, ak stále vyhovuje.
    const still = lastPick && pool.find((i) => i.id === lastPick.id);
    if (still) showPick(still); else lastPick = null;
  };

  // Generátor: nápad z banky zabudovanej v appke (dateBank/), nie z vášho zásobníka.
  const drawGenerator = (filterCard) => {
    const pool = appMatching(filters, { ownTitles: ideas.map((i) => i.title) });
    const result = h('div');
    const roll = () => {
      const idea = pickFresh(pool, seen);
      if (idea) { seen.push(idea.id); if (seen.length > 200) seen.shift(); }
      appPick = idea && { idea, bonus: pickBonus(idea.place) };
      showPick(true);
    };
    const save = async (plan) => {
      const { idea, bonus } = appPick;
      appPick = null; // skry kartu hneď, aby sa nedala uložiť dvakrát
      draw();
      const ref = await add('dates', { ...toStoredIdea(idea, bonus), plannedFor: null });
      if (plan) planSheet({ id: ref.id, title: idea.title });
      else toast('Pridané do zásobníka');
    };
    const showPick = (scroll) => {
      const p = appPick;
      fill(result, p
        ? h('div', { class: 'pick-card stack pop' },
          h('div', { class: 'strong' }, 'Appka navrhuje…'),
          h('h2', {}, p.idea.title),
          p.idea.note && h('p', {}, p.idea.note),
          h('p', { class: 'small' }, `${traits(p.idea)}, ${label(MOODS, p.idea.mood).toLowerCase()}`),
          p.bonus && h('p', { class: 'small' }, h('strong', {}, 'Bonus: '), p.bonus),
          h('div', { class: 'row wrap' },
            h('button', { class: 'btn on-quiet', onclick: roll }, 'Ešte raz'),
            h('button', { class: 'btn on-quiet', onclick: () => save(false) }, 'Do zásobníka'),
            h('button', { class: 'btn on-dark', onclick: () => save(true) }, 'Berieme')))
        : null);
      if (scroll) result.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    };
    fill(body,
      filterCard,
      pool.length
        ? h('button', { class: 'btn primary big', onclick: roll }, icon('kocka', 22), `Vymyslieť rande z ${pool.length === 1 ? '1 nápadu' : `${pool.length} nápadov`}`)
        : empty('Na tieto filtre a ročné obdobie appka nič nemá. Skúste ich uvoľniť.'),
      result);
    // Po zmene dát (napr. nápad pribudol do zásobníka) ponechaj ukázaný nápad.
    if (appPick) showPick(false);
  };

  const drawHistory = () => {
    const byMonth = countByMonth(log);
    const sorted = [...log].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    if (!sorted.length) return fill(body, empty('Zatiaľ tu nič nie je. Po rande ťuknite na „Už bolo“.'));
    const months = [...new Set(sorted.map((l) => l.date.slice(0, 7)))];
    const people = [ctx.me, ctx.partner].filter(Boolean);
    fill(body, months.map((m) => h('section', {},
      h('h2', { class: 'group-title' }, `${monthName(m)}, ${byMonth[m]}×`),
      sorted.filter((l) => l.date.startsWith(m)).map((l) => swipe(h('div', { class: 'todo-row' },
        h('div', { class: 'grow stack-tight date-log' },
          h('span', { class: 'todo-title' }, l.title),
          h('span', { class: 'small muted' }, dateText(l.date)),
          people.map((p) => h('div', { class: 'row' }, face(p.id, 28),
            h('span', { class: 'hearts mini' }, stars(l.ratings?.[p.id] || 0, (n) => update('dateLog', l.id, { [`ratings.${p.id}`]: n }), 'srdce')))))), () => removeUndo('dateLog', l.id))))));
  };

  const draw = () => {
    drawCounter();
    if (tab === 'ideas') drawIdeas();
    else if (tab === 'random') drawRandom();
    else drawHistory();
  };

  const u1 = watch('dates', (v) => { ideas = v; loaded = true; draw(); });
  const u2 = watch('dateLog', (v) => { log = v; drawCounter(); if (tab === 'history') drawHistory(); });
  const u3 = watchSetting('dates', (s) => { goal = s.goal || 0; drawCounter(); });
  return () => { u1(); u2(); u3(); };
}

function edit(ctx, i) {
  let place = i?.place || 'doma';
  let cost = i?.cost ?? 0;
  let length = i?.length || 'kratke';
  let priv = i?.private || false;
  const title = h('input', { class: 'input', value: i?.title || '', placeholder: 'Napr. piknik pri jazere', maxlength: 100, required: true });
  const note = h('textarea', { class: 'input', rows: 2, maxlength: 300, placeholder: 'Poznámka (nepovinné)' }, i?.note || '');
  const canPrivate = !i || i.owner === ctx.user.uid;
  const close = sheet(i ? 'Upraviť nápad' : 'Nový nápad na rande', h('form', {
    class: 'stack',
    onsubmit: async (e) => {
      e.preventDefault();
      const data = { title: title.value.trim(), note: note.value.trim(), place, cost, length, private: priv };
      if (!data.title) return;
      close();
      if (i) await update('dates', i.id, data); else await add('dates', { ...data, plannedFor: null });
    },
  },
  title, note,
  h('div', { class: 'field' }, h('span', { class: 'small muted' }, 'Kde'), segmented('place', PLACES, place, (v) => { place = v; })),
  h('div', { class: 'field' }, h('span', { class: 'small muted' }, 'Koľko to stojí'), segmented('cost', COSTS, cost, (v) => { cost = v; })),
  h('div', { class: 'field' }, h('span', { class: 'small muted' }, 'Ako dlho'), segmented('length', LENGTHS, length, (v) => { length = v; })),
  canPrivate && privateToggle(priv, (v) => { priv = v; }),
  canPrivate && h('p', { class: 'small muted' }, 'Tip: „Len pre mňa“ sa hodí na prekvapenie. Druhý nápad neuvidí.'),
  h('button', { class: 'btn primary big' }, 'Uložiť'),
  i && !i.plannedFor && h('button', { class: 'btn', type: 'button', onclick: () => { close(); doneSheet(ctx, i); } }, 'Toto sme už zažili'),
  i && confirmButton('Zmazať nápad', () => { close(); remove('dates', i.id); }, 'btn danger')));
  if (!i) setTimeout(() => title.focus(), 300);
}

function planSheet(i) {
  const day = h('input', { class: 'input', type: 'date', value: i.plannedFor || isoDate(), required: true });
  const close = sheet('Kedy pôjdeme?', h('form', {
    class: 'stack',
    onsubmit: async (e) => {
      e.preventDefault();
      if (!day.value) return;
      close();
      await update('dates', i.id, { plannedFor: day.value });
      toast(`Naplánované: ${i.title}`);
    },
  }, h('p', {}, i.title), day, h('button', { class: 'btn primary big' }, 'Naplánovať')));
}

function doneSheet(ctx, i) {
  const people = [ctx.me, ctx.partner].filter(Boolean);
  const ratings = {};
  const day = h('input', { class: 'input', type: 'date', value: i.plannedFor && i.plannedFor <= isoDate() ? i.plannedFor : isoDate(), max: isoDate(), required: true });
  const close = sheet('Aké to bolo?', h('form', {
    class: 'stack',
    onsubmit: async (e) => {
      e.preventDefault();
      if (!day.value) return;
      close();
      // Záznam o rande je vždy spoločný (aj z prekvapenia – po rande už nie je tajné).
      await add('dateLog', { ideaId: i.id, title: i.title, date: day.value, ratings, private: false });
      await update('dates', i.id, { plannedFor: null });
      toast('Zapísané');
    },
  },
  h('p', {}, i.title),
  h('label', { class: 'field' }, h('span', { class: 'small muted' }, 'Kedy'), day),
  ...people.map((p) => h('div', { class: 'field' }, h('span', { class: 'small muted' }, `Hodnotenie: ${p.name} (nepovinné)`),
    h('span', { class: 'hearts' }, stars(0, (n) => { ratings[p.id] = n; }, 'srdce')))),
  h('p', { class: 'small muted' }, 'Nápad zostane v zásobníku, aby sa dal zopakovať.'),
  h('button', { class: 'btn primary big' }, 'Zapísať')));
}

function goalSheet(goal) {
  let g = goal || 0;
  const close = sheet('Mesačný cieľ', h('div', { class: 'stack' },
    h('p', { class: 'muted' }, 'Koľko rande za mesiac chcete stihnúť?'),
    segmented('goal', [[0, 'Bez cieľa'], [1, '1'], [2, '2'], [3, '3'], [4, '4']], g, (v) => { g = v; }),
    h('button', { class: 'btn primary big', onclick: async () => { close(); await saveSetting('dates', { goal: g }); } }, 'Uložiť')));
}
