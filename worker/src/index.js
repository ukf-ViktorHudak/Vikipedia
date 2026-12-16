// „Poštár“: appka mu po uložení odkazu pošle jeho ID a prihlasovací token Firebase.
// Poštár si odkaz prečíta z Firestore AKO TEN POUŽÍVATEĽ (platia teda pravidlá Firestore –
// cudzí token nič neprečíta) a hneď pošle upozornenie partnerovi.
// Sám nič neukladá. Jediné tajomstvo: VAPID_PRIVATE_KEY (secret vo Workeri).
import { buildPushHTTPRequest } from '@pushforge/builder';
import { plan, fromFirestore, vapidJwk, uidFromToken } from './logika.js';

const VAPID_PUBLIC = 'BPtbpPlh3NWwLZ1eWeRItplkFs8B1iS8-xMTkFtwJkZSH7Usi8o521673xqrCmVGzIYeT4v9AeeD6BokVMArr4o';
const FS_PROD = 'https://firestore.googleapis.com/v1/projects/vikipedia-cebae/databases/(default)/documents';
const ORIGINS = ['https://vikipedia-cebae.web.app', 'https://vikipedia-cebae.firebaseapp.com', 'http://localhost:5173'];

const cors = (origin) => ({
  'Access-Control-Allow-Origin': ORIGINS.includes(origin) ? origin : ORIGINS[0],
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Authorization, Content-Type',
  'Access-Control-Max-Age': '86400',
  Vary: 'Origin',
});

export default {
  async fetch(req, env) {
    const origin = req.headers.get('Origin') || '';
    const h = cors(origin);
    const reply = (status, data) => new Response(JSON.stringify(data), { status, headers: { ...h, 'Content-Type': 'application/json' } });
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: h });
    if (req.method !== 'POST' || new URL(req.url).pathname !== '/odkaz') return reply(404, { error: 'nič tu nie je' });

    const token = (req.headers.get('Authorization') || '').replace(/^Bearer /, '');
    const uid = uidFromToken(token);
    let noteId;
    try { ({ noteId } = await req.json()); } catch { /* nižšie */ }
    if (!uid || typeof noteId !== 'string' || !/^[A-Za-z0-9]{1,40}$/.test(noteId)) return reply(400, { error: 'zlá požiadavka' });

    // FS_BASE sa nastavuje iba pri skúškach s emulátorom.
    const FS = env.FS_BASE || FS_PROD;
    const auth = { Authorization: `Bearer ${token}` };
    const get = async (path) => {
      const r = await fetch(`${FS}/${path}`, { headers: auth });
      if (r.status === 404) return null;
      if (!r.ok) throw Object.assign(new Error('firestore'), { status: r.status });
      return r.json();
    };

    try {
      const noteDoc = await get(`notes/${noteId}`);
      const note = noteDoc && fromFirestore(noteDoc);
      const [userDoc, subsList] = await Promise.all([get(`users/${uid}`), get('pushSubs?pageSize=50')]);
      const subs = (subsList?.documents || []).map(fromFirestore);
      const p = plan(note, uid, subs, userDoc && fromFirestore(userDoc).name, Date.now());
      if (p.error) return reply(200, { sent: 0, reason: p.error });

      const privateJWK = vapidJwk(VAPID_PUBLIC, env.VAPID_PRIVATE_KEY);
      let sent = 0;
      await Promise.all(p.targets.map(async (s) => {
        try {
          const { endpoint, headers, body } = await buildPushHTTPRequest({
            privateJWK,
            subscription: { endpoint: s.endpoint, keys: s.keys },
            message: { payload: p.payload, adminContact: 'https://vikipedia-cebae.web.app', options: { ttl: 86400, urgency: 'high' } },
          });
          const r = await fetch(endpoint, { method: 'POST', headers, body });
          if (r.ok) sent++;
          else if (r.status === 404 || r.status === 410) {
            // Telefón adresu už nepozná → zmažeme ju (pravidlá to dovolia obom z vás).
            await fetch(`${FS}/pushSubs/${s.id}`, { method: 'DELETE', headers: auth });
          } else console.error('push', r.status);
        } catch (e) { console.error('push', e.message); }
      }));
      return reply(200, { sent });
    } catch (e) {
      // Text odkazov sa nikam nezapisuje, iba typ chyby.
      console.error('chyba', e.status || '', e.message);
      return reply(e.status >= 400 && e.status < 500 ? 403 : 500, { error: 'nepodarilo sa' });
    }
  },
};
