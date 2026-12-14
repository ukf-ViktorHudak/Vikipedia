# Vikipedia 💞

Naša spoločná appka (PWA) namiesto Apple Poznámok. Beží na **https://vikipedia-cebae.firebaseapp.com**.

## Čo vie (fáza 1)
- **Odkazy** – lístky na chladničke, zostanú, kým ich niekto nezmaže
- **To-do** – úloha, termín, kto ju urobí; zmeškané červené, do 2 dní oranžové
- **Nákup** – podľa kategórií, rýchle pridanie často kupovaných vecí
- **Filmy** – vyhľadávanie cez TMDB, kto chce vidieť, hodnotenia, kto je na rade, randomizer
- Pri každej položke „🔒 Len pre mňa“ (vynútené pravidlami Firestore, nie len skryté)
- Tmavý/svetlý režim pre každé zariadenie zvlášť, funguje aj offline

## Technika
- Čistý JavaScript (bez frameworku) + [Vite](https://vite.dev), Firebase (Auth + Firestore), Spark plán
- `src/views/*.js` – jednotlivé sekcie, `src/data.js` – práca s databázou, `src/styles.css` – farby (premenné hore)
- `firestore.rules` – kto čo vidí; prístup majú len emaily v dokumente `config/access` (pole `emails`), ktorý sa upravuje ručne vo Firebase konzole

## Vývoj
```bash
npm install
npm run test:rules     # testy súkromia (potrebuje Javu 21+)
npm run emulators      # lokálna databáza
VITE_EMULATORS=1 npm run dev
```

## Nasadenie
Každý push do `main` spustí testy a nasadí appku aj pravidlá (GitHub Actions, secret `FIREBASE_SERVICE_ACCOUNT`).

Údaje o filmoch poskytuje [TMDB](https://www.themoviedb.org). Táto appka nie je schválená ani podporovaná TMDB.
