import { initializeApp } from 'firebase/app';
import {
  getAuth, GoogleAuthProvider, signInWithRedirect, signInWithPopup, getRedirectResult,
  onAuthStateChanged, signOut, connectAuthEmulator, signInWithCredential,
} from 'firebase/auth';
import {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager, connectFirestoreEmulator,
} from 'firebase/firestore';
import { firebaseConfig } from './config.js';

const useEmulators = import.meta.env.VITE_EMULATORS === '1';

export const app = initializeApp(useEmulators ? { ...firebaseConfig, projectId: 'demo-vikipedia' } : firebaseConfig);
export const auth = getAuth(app);
auth.languageCode = 'sk';

// Offline cache: appka funguje aj bez signálu a po pripojení sa zosynchronizuje.
export const db = initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
});

if (useEmulators) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
  // Len pre testy s emulátorom: prihlásenie bez Google okna.
  window.__devLogin = (email, name) => signInWithCredential(auth, GoogleAuthProvider.credential(
    JSON.stringify({ sub: email, email, email_verified: true, name })));
}

const isStandalone = () =>
  window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;

export async function login() {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  // V appke pridanej na plochu iPhonu nefungujú vyskakovacie okná, preto presmerovanie.
  if (isStandalone()) return signInWithRedirect(auth, provider);
  try {
    return await signInWithPopup(auth, provider);
  } catch (e) {
    if (e.code === 'auth/popup-blocked') return signInWithRedirect(auth, provider);
    throw e;
  }
}

export const logout = () => signOut(auth);
export const onUser = (cb) => onAuthStateChanged(auth, cb);
export const redirectResult = () => getRedirectResult(auth).catch((e) => ({ error: e }));
