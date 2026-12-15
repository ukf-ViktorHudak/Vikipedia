// Spúšťa GitHub Actions každých pár minút (.github/workflows/upozornenia.yml).
// Pozrie, či pribudli nové odkazy, a druhému pošle upozornenie na telefón.
// POZOR: záznamy z behu sú verejné (verejné repo) – nikdy nevypisuj text odkazov ani mená.
import { initializeApp, applicationDefault } from 'firebase-admin/app';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';
import webpush from 'web-push';
import { buildMessages, nextCursor } from './upozornenia-logika.mjs';

const VAPID_PUBLIC = 'BPtbpPlh3NWwLZ1eWeRItplkFs8B1iS8-xMTkFtwJkZSH7Usi8o521673xqrCmVGzIYeT4v9AeeD6BokVMArr4o';
const { VAPID_PRIVATE_KEY } = process.env;
if (!VAPID_PRIVATE_KEY) {
  console.log('::warning::Chýba secret VAPID_PRIVATE_KEY, upozornenia sa neposielajú.');
  process.exit(0);
}
webpush.setVapidDetails('https://vikipedia-cebae.web.app', VAPID_PUBLIC, VAPID_PRIVATE_KEY);

initializeApp({ credential: applicationDefault(), projectId: 'vikipedia-cebae' });
const db = getFirestore();
const stateRef = db.doc('pushState/notes');
const now = Date.now();

const state = await stateRef.get();
if (!state.exists) {
  // Prvý beh: staré odkazy neposielame, len si zapamätáme „odteraz“.
  await stateRef.set({ cursor: Timestamp.fromMillis(now) });
  console.log('Prvý beh: začínam sledovať nové odkazy.');
  process.exit(0);
}
const cursorMs = state.data().cursor.toMillis();

const snap = await db.collection('notes').where('createdAt', '>', Timestamp.fromMillis(cursorMs)).get();
const notes = snap.docs.map((d) => {
  const x = d.data();
  return { id: d.id, text: x.text, owner: x.owner, private: x.private, createdMs: x.createdAt.toMillis() };
});
if (!notes.length) {
  console.log('Žiadne nové odkazy.');
  process.exit(0);
}

const [subsSnap, usersSnap] = await Promise.all([db.collection('pushSubs').get(), db.collection('users').get()]);
const subs = subsSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
const names = Object.fromEntries(usersSnap.docs.map((d) => [d.id, d.data().name]));

let sent = 0, gone = 0, failed = 0;
for (const { sub, payload } of buildMessages(notes, subs, names, now)) {
  try {
    await webpush.sendNotification({ endpoint: sub.endpoint, keys: sub.keys }, JSON.stringify(payload),
      { TTL: 24 * 60 * 60, urgency: 'normal' });
    sent++;
  } catch (e) {
    if (e.statusCode === 404 || e.statusCode === 410) {
      // Telefón už adresu nepozná (appka zmazaná / upozornenia vypnuté) → zmažeme ju.
      await db.collection('pushSubs').doc(sub.id).delete();
      gone++;
    } else {
      failed++;
      console.log(`Odoslanie zlyhalo (kód ${e.statusCode || '?'}).`);
    }
  }
}
await stateRef.set({ cursor: Timestamp.fromMillis(nextCursor(notes, cursorMs)) });
console.log(`Nové odkazy: ${notes.length}, odoslané: ${sent}, neplatné adresy: ${gone}, chyby: ${failed}.`);
if (failed && !sent) process.exitCode = 1;
