// Čistá logika poštára (bez siete), aby sa dala otestovať.

/** Na odkaz starší ako toto sa už upozornenie neposiela (ochrana proti opakovaniu). */
export const MAX_AGE_MS = 10 * 60 * 1000;

/** Prevedie dokument z Firestore REST API na obyčajný objekt (iba typy, ktoré používame). */
export function fromFirestore(doc) {
  const val = (v) => {
    if ('stringValue' in v) return v.stringValue;
    if ('booleanValue' in v) return v.booleanValue;
    if ('integerValue' in v) return Number(v.integerValue);
    if ('doubleValue' in v) return v.doubleValue;
    if ('timestampValue' in v) return Date.parse(v.timestampValue);
    if ('nullValue' in v) return null;
    if ('mapValue' in v) return Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k, x]) => [k, val(x)]));
    if ('arrayValue' in v) return (v.arrayValue.values || []).map(val);
    return undefined;
  };
  const out = Object.fromEntries(Object.entries(doc.fields || {}).map(([k, v]) => [k, val(v)]));
  out.id = doc.name.split('/').pop();
  return out;
}

const short = (t, n = 140) => {
  const s = String(t || '').replace(/\s+/g, ' ').trim();
  return s.length > n ? `${s.slice(0, n - 1)}…` : s;
};

/**
 * Rozhodne, komu a čo poslať. Vráti { error } alebo { targets, payload }.
 * note: odkaz z Firestore, uid: kto volá, subs: všetky adresy, name: meno autora.
 */
export function plan(note, uid, subs, name, nowMs) {
  if (!note) return { error: 'odkaz neexistuje' };
  if (note.owner !== uid) return { error: 'nie je tvoj odkaz' };
  if (note.private !== false) return { error: 'súkromný odkaz' };
  if (!(nowMs - note.createdAt <= MAX_AGE_MS)) return { error: 'starý odkaz' };
  const targets = subs.filter((s) => s.owner && s.owner !== uid && s.endpoint && s.keys?.p256dh && s.keys?.auth);
  return {
    targets,
    payload: { title: `📌 ${name || 'Nový odkaz'}`, body: short(note.text), url: '/#/odkazy', tag: `odkaz-${note.id}` },
  };
}

/** Súkromný VAPID kľúč (base64url „d“) + verejný kľúč → JWK, ako ho chce knižnica. */
export function vapidJwk(publicKeyB64, privateD) {
  const raw = Uint8Array.from(atob(publicKeyB64.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
  const b64u = (b) => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return { kty: 'EC', crv: 'P-256', x: b64u(raw.slice(1, 33)), y: b64u(raw.slice(33, 65)), d: privateD.trim() };
}

/** uid z Firebase tokenu (podpis overí samotný Firestore pri čítaní). */
export function uidFromToken(token) {
  try {
    const p = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    return p.user_id || p.sub || null;
  } catch { return null; }
}
