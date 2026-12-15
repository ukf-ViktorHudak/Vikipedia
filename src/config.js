// Verejná konfigurácia (nie je tajná – je viditeľná v kóde každej webovej appky).
export const firebaseConfig = {
  apiKey: 'AIzaSyAZH2g69-ZlZ5YVIf1n7cRKMkOoFUm0mMU',
  // Appka beží na tej istej doméne ako prihlásenie, preto funguje aj ako PWA na iPhone.
  authDomain: 'vikipedia-cebae.firebaseapp.com',
  projectId: 'vikipedia-cebae',
  storageBucket: 'vikipedia-cebae.firebasestorage.app',
  messagingSenderId: '38273137427',
  appId: '1:38273137427:web:45434c4ea70816d56f78e6',
};

// TMDB kľúč (v3). Súkromné, nekomerčné použitie.
export const TMDB_API_KEY = '136b7322194fb719b61bb6cc314cb23a';

// Verejný kľúč pre upozornenia (Web Push). Nie je tajný – tajná polovica je iba v GitHub secrets.
export const VAPID_PUBLIC_KEY = 'BPtbpPlh3NWwLZ1eWeRItplkFs8B1iS8-xMTkFtwJkZSH7Usi8o521673xqrCmVGzIYeT4v9AeeD6BokVMArr4o';
