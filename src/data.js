import {
  collection, doc, query, where, onSnapshot, addDoc, updateDoc, deleteDoc, setDoc, getDoc,
  serverTimestamp, increment, writeBatch, getDocs,
} from 'firebase/firestore';
import { db } from './firebase.js';
import { createPending } from './pending.js';

let uid = null;
export const setUid = (u) => { uid = u; };

// --- Zmazanie, ktoré sa dá vrátiť ---
const redraws = new Set(); // { col, emit } každého otvoreného zoznamu
let onRemoveError = () => {};
export const setRemoveError = (fn) => { onRemoveError = fn; };
const pending = createPending({
  commit: (col, id) => deleteDoc(doc(db, col, id)),
  changed: (col) => redraws.forEach((r) => r.col === col && r.emit()),
  failed: (e) => { console.error('[zmazanie]', e); onRemoveError(); },
});
/** Vec hneď zmizne, z databázy sa zmaže o 5 sekúnd. Vráti funkciu „Späť“. */
export const removeLater = (col, id) => pending.remove(col, id);
export const flushRemoved = () => pending.flush();
/** Zapíše zoznam na prekreslenie pri skrytí alebo vrátení veci. */
function onRemoved(col, emit) {
  const r = { col, emit };
  redraws.add(r);
  return () => redraws.delete(r);
}

/**
 * Sleduje kolekciu: spoločné položky + moje (aj súkromné).
 * Druhého súkromné položky sa sem nikdy nedostanú – nepustia ich pravidlá Firestore.
 */
export function watch(col, cb) {
  const shared = new Map();
  const mine = new Map();
  const emit = () => {
    const all = new Map([...shared, ...mine]);
    cb([...all.values()].filter((x) => !pending.isHidden(col, x.id)));
  };
  const toMap = (snap, map) => {
    map.clear();
    snap.forEach((d) => map.set(d.id, { id: d.id, ...d.data({ serverTimestamps: 'estimate' }) }));
    emit();
  };
  const onErr = (e) => console.error(`[${col}]`, e);
  const u1 = onSnapshot(query(collection(db, col), where('private', '==', false)), (s) => toMap(s, shared), onErr);
  const u2 = onSnapshot(query(collection(db, col), where('owner', '==', uid)), (s) => toMap(s, mine), onErr);
  const u3 = onRemoved(col, emit);
  return () => { u1(); u2(); u3(); };
}

/** Sleduje iba moje položky (napr. tajné darčeky). */
export function watchMine(col, cb) {
  let items = [];
  const emit = () => cb(items.filter((x) => !pending.isHidden(col, x.id)));
  const u1 = onSnapshot(query(collection(db, col), where('owner', '==', uid)),
    (s) => { items = s.docs.map((d) => ({ id: d.id, ...d.data({ serverTimestamps: 'estimate' }) })); emit(); },
    (e) => console.error(`[${col}]`, e));
  const u2 = onRemoved(col, emit);
  return () => { u1(); u2(); };
}

/** Sleduje spoločné položky, kde pole == hodnota (napr. spomienky z dnešného dňa). */
export function watchWhere(col, field, value, cb) {
  return onSnapshot(query(collection(db, col), where('private', '==', false), where(field, '==', value)),
    (s) => cb(s.docs.map((d) => ({ id: d.id, ...d.data() }))),
    (e) => console.error(`[${col}]`, e));
}

export async function getOne(col, id) {
  const s = await getDoc(doc(db, col, id));
  return s.exists() ? { id: s.id, ...s.data() } : null;
}

/** Nové ID vopred (keď treba prepojiť viac dokumentov). */
export const newId = (col) => doc(collection(db, col)).id;

/** Uloží dokument s vopred daným ID. */
export function put(col, id, data) {
  return setDoc(doc(db, col, id), { private: false, ...data, owner: uid, createdAt: serverTimestamp() });
}

export function add(col, data) {
  return addDoc(collection(db, col), {
    private: false,
    ...data,
    owner: uid,
    createdAt: serverTimestamp(),
  });
}

export const update = (col, id, data) => updateDoc(doc(db, col, id), data);
/** Uloží zmeny viacerých položiek naraz: [[id, zmeny], …]. */
export async function updateMany(col, changes) {
  const b = writeBatch(db);
  changes.forEach(([id, data]) => b.update(doc(db, col, id), data));
  await b.commit();
}
export const remove = (col, id) => deleteDoc(doc(db, col, id));

export async function removeMany(col, ids) {
  const b = writeBatch(db);
  ids.forEach((id) => b.delete(doc(db, col, id)));
  await b.commit();
}

// --- Používatelia ---
export function watchUsers(cb) {
  return onSnapshot(collection(db, 'users'), (s) => cb(s.docs.map((d) => ({ id: d.id, ...d.data() }))));
}
export async function ensureUser(user) {
  const ref = doc(db, 'users', user.uid);
  const snap = await getDoc(ref);
  if (!snap.exists()) {
    const first = (user.displayName || user.email || '').split(/[ @]/)[0];
    await setDoc(ref, { name: first, email: user.email });
  }
}
export const setMyName = (name) => setDoc(doc(db, 'users', uid), { name }, { merge: true });
export const setMyTabs = (tabs) => setDoc(doc(db, 'users', uid), { tabs }, { merge: true });
export const setMyHome = (home) => setDoc(doc(db, 'users', uid), { home }, { merge: true });

/** Overí, či je účet na zozname povolených (config/access). */
export async function checkAccess() {
  try {
    await getDoc(doc(db, 'config', 'access'));
    return true;
  } catch (e) {
    if (e.code === 'permission-denied') return false;
    throw e;
  }
}

// --- Často kupované ---
const freqId = (name) => name.trim().toLowerCase().replace(/[\/\s]+/g, '-').slice(0, 100);
export function bumpFreq(name, category) {
  return setDoc(doc(db, 'shoppingFreq', freqId(name)),
    { name: name.trim(), category, count: increment(1) }, { merge: true });
}
/** Zapamätá si správnu kategóriu veci (bez zmeny počítadla). */
export const setFreqCategory = (name, category) => setDoc(doc(db, 'shoppingFreq', freqId(name)),
  { name: name.trim(), category }, { merge: true });
export function watchFreq(cb) {
  return onSnapshot(collection(db, 'shoppingFreq'), (s) => cb(s.docs.map((d) => ({ id: d.id, ...d.data() }))));
}
export const removeFreq = (id) => deleteDoc(doc(db, 'shoppingFreq', id));

// --- Stav dňa (jeden dokument na človeka) ---
export function watchStatuses(cb) {
  return onSnapshot(collection(db, 'status'), (s) => cb(s.docs.map((d) => ({ id: d.id, ...d.data() }))),
    (e) => console.error('[status]', e));
}
export const setMyStatus = (data) => setDoc(doc(db, 'status', uid), { ...data, updatedAt: serverTimestamp() });
export const clearMyStatus = () => deleteDoc(doc(db, 'status', uid));

// --- Spoločné nastavenia (napr. mesačný cieľ rande) ---
export function watchSetting(id, cb) {
  return onSnapshot(doc(db, 'settings', id), (d) => cb(d.exists() ? d.data() : {}), (e) => console.error('[settings]', e));
}
export const saveSetting = (id, data) => setDoc(doc(db, 'settings', id), data, { merge: true });

// --- Export všetkých dát, ktoré vidím ---
export async function exportAll() {
  const out = {};
  const cols = ['notes', 'shopping', 'todos', 'movies', 'dates', 'dateLog', 'agreements',
    'chores', 'choreLog', 'expenses', 'trips', 'packing', 'wishes', 'gifts', 'memories'];
  for (const col of cols) {
    const m = new Map();
    const qs = col === 'gifts' ? [where('owner', '==', uid)] : [where('private', '==', false), where('owner', '==', uid)];
    for (const w of qs) {
      const snap = await getDocs(query(collection(db, col), w));
      snap.docs.forEach((d) => m.set(d.id, { id: d.id, ...d.data() }));
    }
    out[col] = [...m.values()];
  }
  out.shoppingFreq = (await getDocs(collection(db, 'shoppingFreq'))).docs.map((d) => ({ id: d.id, ...d.data() }));
  out.status = (await getDocs(collection(db, 'status'))).docs.map((d) => ({ id: d.id, ...d.data() }));
  out.settings = (await getDocs(collection(db, 'settings'))).docs.map((d) => ({ id: d.id, ...d.data() }));
  // Fotky v plnej veľkosti sa do zálohy nedávajú (súbor by bol obrovský); náhľady sú v memories.
  return out;
}
