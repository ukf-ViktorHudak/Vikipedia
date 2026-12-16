// Testy bezpečnostných pravidiel. Spúšťa: npm run test:rules (potrebuje Javu).
import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, deleteDoc, collection, query, where, getDocs } from 'firebase/firestore';

let env;
const A = { uid: 'viktor', email: 'a@example.com', email_verified: true };
const B = { uid: 'vika', email: 'b@example.com', email_verified: true };
const X = { uid: 'cudzi', email: 'x@example.com', email_verified: true };
const db = (u) => env.authenticatedContext(u.uid, { email: u.email, email_verified: u.email_verified }).firestore();

before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-vikipedia',
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 },
  });
});
after(() => env.cleanup());
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const d = ctx.firestore();
    await setDoc(doc(d, 'config/access'), { emails: [A.email, B.email] });
    await setDoc(doc(d, 'notes/spolocny'), { text: 'ahoj', owner: 'viktor', private: false });
    await setDoc(doc(d, 'notes/tajny'), { text: 'tajné', owner: 'viktor', private: true });
  });
});

test('cudzí účet nevidí nič', async () => {
  await assertFails(getDoc(doc(db(X), 'notes/spolocny')));
  await assertFails(setDoc(doc(db(X), 'notes/n'), { owner: X.uid, private: false }));
});

test('neprihlásený nevidí nič', async () => {
  await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), 'notes/spolocny')));
});

test('spoločnú položku vidia obaja', async () => {
  await assertSucceeds(getDoc(doc(db(A), 'notes/spolocny')));
  await assertSucceeds(getDoc(doc(db(B), 'notes/spolocny')));
});

test('súkromnú položku vidí iba vlastník', async () => {
  await assertSucceeds(getDoc(doc(db(A), 'notes/tajny')));
  await assertFails(getDoc(doc(db(B), 'notes/tajny')));
  await assertFails(deleteDoc(doc(db(B), 'notes/tajny')));
});

test('dotazy tak, ako ich robí appka', async () => {
  await assertSucceeds(getDocs(query(collection(db(B), 'notes'), where('private', '==', false))));
  await assertSucceeds(getDocs(query(collection(db(B), 'notes'), where('owner', '==', B.uid))));
  await assertFails(getDocs(collection(db(B), 'notes')));
});

test('nedá sa vytvoriť položka za druhého ani prevziať cudziu', async () => {
  await assertFails(setDoc(doc(db(B), 'notes/n'), { owner: A.uid, private: false }));
  await assertSucceeds(setDoc(doc(db(B), 'notes/n'), { owner: B.uid, private: false }));
  await assertFails(updateDoc(doc(db(B), 'notes/spolocny'), { owner: B.uid }));
  await assertSucceeds(updateDoc(doc(db(B), 'notes/spolocny'), { text: 'upravené' }));
  // Vika nemôže spraviť Viktorovu spoločnú položku súkromnou (zmizla by mu).
  await assertFails(updateDoc(doc(db(B), 'notes/spolocny'), { private: true }));
});

test('neoverený email nemá prístup', async () => {
  const u = env.authenticatedContext('viktor', { email: A.email, email_verified: false }).firestore();
  await assertFails(getDoc(doc(u, 'notes/spolocny')));
});

test('config/access sa nedá meniť z appky', async () => {
  await assertSucceeds(getDoc(doc(db(A), 'config/access')));
  await assertFails(setDoc(doc(db(A), 'config/access'), { emails: [X.email] }));
});

test('fáza 2: prekvapenie na rande vidí iba autor', async () => {
  await assertSucceeds(setDoc(doc(db(A), 'dates/prekvapko'), { title: 'večera', owner: A.uid, private: true }));
  await assertFails(getDoc(doc(db(B), 'dates/prekvapko')));
  await assertSucceeds(getDocs(query(collection(db(B), 'dates'), where('private', '==', false))));
});

test('fáza 2: záznamy o rande a dohody sú spoločné', async () => {
  await assertSucceeds(setDoc(doc(db(A), 'dateLog/l1'), { title: 'kino', date: '2026-12-14', owner: A.uid, private: false, ratings: {} }));
  await assertSucceeds(updateDoc(doc(db(B), 'dateLog/l1'), { 'ratings.vika': 5 }));
  await assertSucceeds(setDoc(doc(db(B), 'agreements/d1'), { text: 'nedeľa', month: '2026-12', owner: B.uid, private: false }));
  await assertSucceeds(updateDoc(doc(db(A), 'agreements/d1'), { state: 'done' }));
  await assertFails(getDoc(doc(db(X), 'agreements/d1')));
});

test('fáza 2: stav dňa môže meniť iba jeho majiteľ', async () => {
  await assertSucceeds(setDoc(doc(db(A), 'status/viktor'), { emoji: '🙂', date: '2026-12-14' }));
  await assertSucceeds(getDoc(doc(db(B), 'status/viktor')));
  await assertFails(setDoc(doc(db(B), 'status/viktor'), { emoji: '😤', date: '2026-12-14' }));
  await assertFails(getDoc(doc(db(X), 'status/viktor')));
});

test('fáza 2: nastavenia môžu meniť obaja, cudzí nie', async () => {
  await assertSucceeds(setDoc(doc(db(B), 'settings/dates'), { goal: 2 }));
  await assertFails(setDoc(doc(db(X), 'settings/dates'), { goal: 9 }));
});

test('fáza 3: tajné darčeky vidí iba autor (ani dotazom)', async () => {
  await assertSucceeds(setDoc(doc(db(A), 'gifts/g1'), { title: 'náušnice', owner: A.uid, private: true, wishId: 'w1' }));
  await assertSucceeds(getDoc(doc(db(A), 'gifts/g1')));
  await assertSucceeds(getDocs(query(collection(db(A), 'gifts'), where('owner', '==', A.uid))));
  await assertFails(getDoc(doc(db(B), 'gifts/g1')));
  await assertFails(getDocs(query(collection(db(B), 'gifts'), where('owner', '==', A.uid))));
  await assertFails(getDocs(query(collection(db(B), 'gifts'), where('private', '==', true))));
  await assertFails(updateDoc(doc(db(B), 'gifts/g1'), { title: 'x' }));
  await assertFails(deleteDoc(doc(db(B), 'gifts/g1')));
  await assertFails(getDoc(doc(db(X), 'gifts/g1')));
});

test('fáza 3: darček nemôže byť verejný ani cudzí', async () => {
  await assertFails(setDoc(doc(db(A), 'gifts/g2'), { title: 'x', owner: A.uid, private: false }));
  await assertFails(setDoc(doc(db(A), 'gifts/g3'), { title: 'x', owner: B.uid, private: true }));
  await assertSucceeds(setDoc(doc(db(A), 'gifts/g4'), { title: 'x', owner: A.uid, private: true }));
  await assertFails(updateDoc(doc(db(A), 'gifts/g4'), { private: false }));
  await assertSucceeds(updateDoc(doc(db(A), 'gifts/g4'), { bought: true }));
});

test('fáza 3: želania vidia obaja, meniť ich môže iba majiteľ', async () => {
  await assertSucceeds(setDoc(doc(db(B), 'wishes/w1'), { title: 'kniha', owner: B.uid, private: false }));
  await assertSucceeds(getDoc(doc(db(A), 'wishes/w1')));
  await assertFails(updateDoc(doc(db(A), 'wishes/w1'), { received: true }));
  await assertFails(deleteDoc(doc(db(A), 'wishes/w1')));
  await assertSucceeds(updateDoc(doc(db(B), 'wishes/w1'), { received: true }));
  await assertFails(getDoc(doc(db(X), 'wishes/w1')));
});

test('fáza 3: povinnosti, výdavky, výlety a spomienky sú spoločné', async () => {
  for (const col of ['chores', 'choreLog', 'expenses', 'trips', 'packing', 'memories', 'memoryPhotos']) {
    await assertSucceeds(setDoc(doc(db(A), `${col}/x`), { owner: A.uid, private: false }));
    await assertSucceeds(updateDoc(doc(db(B), `${col}/x`), { zmena: 1 }));
    await assertSucceeds(getDocs(query(collection(db(B), col), where('private', '==', false))));
    await assertFails(getDoc(doc(db(X), `${col}/x`)));
  }
  await assertSucceeds(getDocs(query(collection(db(B), 'memories'), where('private', '==', false), where('md', '==', '12-14'))));
});

test('upozornenia: adresu vytvorí a zmení iba majiteľ, čítať ju môžu obaja, cudzí nič', async () => {
  const sub = { endpoint: 'https://push.example/1', keys: { p256dh: 'x', auth: 'y' } };
  await assertSucceeds(setDoc(doc(db(A), 'pushSubs/a1'), { ...sub, owner: A.uid }));
  await assertFails(setDoc(doc(db(B), 'pushSubs/b1'), { ...sub, owner: A.uid }));
  await assertFails(setDoc(doc(db(B), 'pushSubs/a1'), { ...sub, owner: B.uid }));
  await assertSucceeds(getDoc(doc(db(B), 'pushSubs/a1')));
  await assertSucceeds(getDocs(collection(db(B), 'pushSubs')));
  await assertFails(setDoc(doc(db(X), 'pushSubs/x1'), { ...sub, owner: X.uid }));
  await assertFails(getDoc(doc(db(X), 'pushSubs/a1')));
  await assertFails(deleteDoc(doc(db(X), 'pushSubs/a1')));
  await assertSucceeds(deleteDoc(doc(db(B), 'pushSubs/a1')));
});

test('upozornenia: stav servera appka nečíta ani nemení', async () => {
  await assertFails(getDoc(doc(db(A), 'pushState/notes')));
  await assertFails(setDoc(doc(db(A), 'pushState/notes'), { cursor: 1 }));
});
