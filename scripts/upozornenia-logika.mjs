// Čistá logika upozornení na nové odkazy (bez Firebase), aby sa dala otestovať.

/** Odkazy staršie ako toto sa už neposielajú (napr. keď GitHub dlhšie nebežal). */
export const MAX_AGE_MS = 6 * 60 * 60 * 1000;

const short = (t, n = 140) => {
  const s = String(t || '').replace(/\s+/g, ' ').trim();
  return s.length > n ? `${s.slice(0, n - 1)}…` : s;
};

/**
 * notes: [{ id, text, owner, private, createdMs }]
 * subs:  [{ id, owner, ... }]  (adresy telefónov)
 * names: { uid: 'Meno' }
 * Vráti zoznam { sub, payload } – každý telefón dostane jedno upozornenie
 * (pri viacerých odkazoch naraz jedno súhrnné).
 */
export function buildMessages(notes, subs, names, nowMs) {
  const fresh = notes.filter((n) => n.private === false && nowMs - n.createdMs <= MAX_AGE_MS)
    .sort((a, b) => a.createdMs - b.createdMs);
  const out = [];
  for (const sub of subs) {
    const mine = fresh.filter((n) => n.owner !== sub.owner);
    if (!mine.length) continue;
    let title, body;
    if (mine.length === 1) {
      title = `📌 ${names[mine[0].owner] || 'Nový odkaz'}`;
      body = short(mine[0].text);
    } else {
      const who = [...new Set(mine.map((n) => names[n.owner]).filter(Boolean))].join(' a ');
      title = `📌 ${mine.length} ${mine.length < 5 ? 'nové odkazy' : 'nových odkazov'}${who ? ` od ${who}` : ''}`;
      body = short(mine.map((n) => n.text).join(' · '));
    }
    out.push({ sub, payload: { title, body, url: '/#/odkazy', tag: 'odkazy' } });
  }
  return out;
}

/** Nová značka „kam sme došli“: čas najnovšieho spracovaného odkazu. */
export function nextCursor(notes, prevMs) {
  return notes.reduce((m, n) => Math.max(m, n.createdMs), prevMs);
}
