// Upozornenia na nové odkazy (Web Push). Posiela ich GitHub Actions (scripts/upozornenia.mjs).
import { doc, setDoc, deleteDoc, serverTimestamp } from 'firebase/firestore';
import { db, auth } from './firebase.js';
import { VAPID_PUBLIC_KEY } from './config.js';

const isStandalone = () =>
  window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent)
  || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

/** 'unsupported' | 'needs-homescreen' | 'denied' | 'on' | 'off' */
export async function pushState() {
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
    return isIOS() && !isStandalone() ? 'needs-homescreen' : 'unsupported';
  }
  if (Notification.permission === 'denied') return 'denied';
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = reg && await reg.pushManager.getSubscription();
  return sub && Notification.permission === 'granted' ? 'on' : 'off';
}

function keyBytes(b64) {
  const s = atob((b64 + '='.repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
}

async function subId(endpoint) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(endpoint));
  return [...new Uint8Array(hash)].slice(0, 16).map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Musí sa volať priamo z ťuknutia (iPhone to inak nedovolí). */
export async function enablePush(uid) {
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') throw new Error('denied');
  const reg = await navigator.serviceWorker.ready;
  const sub = await reg.pushManager.getSubscription()
    || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(VAPID_PUBLIC_KEY) });
  const json = sub.toJSON();
  await setDoc(doc(db, 'pushSubs', await subId(json.endpoint)), {
    owner: uid, endpoint: json.endpoint, keys: json.keys, device: isIOS() ? 'iPhone' : 'počítač', updatedAt: serverTimestamp(),
  });
}

export async function disablePush() {
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = reg && await reg.pushManager.getSubscription();
  if (!sub) return;
  await deleteDoc(doc(db, 'pushSubs', await subId(sub.endpoint))).catch(() => {});
  await sub.unsubscribe();
}

/** Pri každom otvorení appky obnoví uloženú adresu (telefón ju občas zmení). */
export async function refreshPush(uid) {
  try {
    if (await pushState() !== 'on') return;
    const reg = await navigator.serviceWorker.getRegistration();
    const json = (await reg.pushManager.getSubscription()).toJSON();
    await setDoc(doc(db, 'pushSubs', await subId(json.endpoint)), {
      owner: uid, endpoint: json.endpoint, keys: json.keys, device: isIOS() ? 'iPhone' : 'počítač', updatedAt: serverTimestamp(),
    });
  } catch (e) { console.warn('[push]', e); }
}

// Adresa „poštára“ (Cloudflare Worker). Doplní ju GitHub Actions pri nasadení.
const POSTAR_URL = import.meta.env.VITE_POSTAR_URL || '';

/** Povie poštárovi, že pribudol odkaz – ten hneď pošle upozornenie partnerovi. */
export async function notifyNote(noteId) {
  if (!POSTAR_URL || !auth.currentUser) return;
  try {
    const token = await auth.currentUser.getIdToken();
    await fetch(`${POSTAR_URL}/odkaz`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ noteId }),
    });
  } catch (e) { console.warn('[push]', e); }
}
