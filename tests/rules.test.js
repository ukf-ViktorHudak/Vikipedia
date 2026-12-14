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
