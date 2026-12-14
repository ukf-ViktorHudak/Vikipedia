# Vikipedia – plán a stav

Súkromná zdieľaná appka pre Viktora a Viktóriu. Firebase Spark (Firestore + Google prihlásenie), Firebase Hosting.

## Fáza 1 – HOTOVÁ (14. 12. 2026)
- [x] Kostra appky, menu so všetkými sekciami („čoskoro“), svetlý/tmavý režim
- [x] Odkazy (lístky na chladničke)
- [x] Nákupný zoznam (kategórie, rýchle pridanie častých vecí)
- [x] To-do (termín, kto, zvýraznenie blížiacich sa a zmeškaných)
- [x] Filmy (TMDB, kto chce vidieť, hodnotenie, kto je na rade, randomizer)
- [x] Nasadenie cez GitHub Actions na Firebase Hosting

## Vzhľad – HOTOVÝ (PR #2, zlúčený 14. 12. 2026)
- [x] Paleta „Ruža a šalvia“, písma Lora + Nunito, vlastné SVG ikonky

## Fáza 2 – NAPROGRAMOVANÁ (PR #3), čaká na zlúčenie
### Rande 💘
- Zásobník nápadov: názov, poznámka, typ (doma / vonku), cena (zadarmo / € / €€ / €€€), dĺžka (krátke / pol dňa / celý deň), voliteľne „len pre mňa“ (prekvapenie)
- Randomizer: vyber filtre (typ, cena, dĺžka) → appka vylosuje nápad, dá sa „ešte raz“ alebo „berieme“
- „Berieme“ → nápad dostane dátum; po rande ho označíte „bolo“ (+ voliteľne hodnotenie ❤️ 1–5)
- Nápad po rande zostáva v zásobníku (dá sa zopakovať) alebo sa dá vymazať
- Počítadlo: „Tento mesiac: 2 rande“ + voliteľný mesačný cieľ (napr. 2), história po mesiacoch

### Mesačný rozhovor 💬
- Rozhovor prebieha naživo, appka je len sprievodca (odpovede sa nikam nepíšu)
- „Začať rozhovor“ → appka ukáže 4 otázky po jednej: Čo si cením → Čo ma trápi → Čo skúsime zmeniť → Jedna dohoda
- Na konci zapíšete len jednu dohodu (to je jediné, čo sa uloží)
- Zoznam všetkých dohôd (najnovšie hore), dohodu môžete označiť „plníme“ / „splnené“
- Pripomienka v appke: ak tento mesiac ešte nie je dohoda, na úvodnej stránke sa ukáže lístok

### Stav dňa 🌤️
- Každý si nastaví emoji nálady (napr. 😄 🙂 😐 😴 😔 😤 🤒) + voliteľne krátku vetu („som unavený, dnes radšej doma“)
- Stav platí len pre dnešok, o polnoci sa vynuluje
- Stav druhého vidno hore na úvodnej stránke (menu), aby ho človek videl hneď po otvorení
- Bez histórie (jednoduché); dá sa doplniť neskôr

### Hotové vo fáze 2
- [x] Rande: zásobník, randomizer s filtrami, naplánovanie, „bolo“ s hodnotením ♥, počítadlo + mesačný cieľ, história
- [x] Mesačný rozhovor: sprievodca 4 otázkami, dohody so stavom „plníme / splnené“
- [x] Stav dňa: 8 nálad + krátka veta, platí len dnes
- [x] Horný pásik na každej obrazovke: stav partnera + pripomienka rozhovoru
- [x] Pravidlá Firestore pre nové časti + testy

### Technika
- Nové kolekcie vo Firestore: `dates`, `agreements`, `status` + pravidlá rovnaké ako vo fáze 1 (prístup len vy dvaja, „len pre mňa“ chránené pravidlami)
- Všetko zadarmo v rámci Spark plánu, nič nové netreba zapínať
- Nové obrazovky používajú existujúce farebné premenné, takže sa prispôsobia novej palete

## Fáza 3 – neskôr
Wishlist (skrytý pred druhým), výlety + balenie + odpočet, spomienky s fotkou (overiť Firebase Storage zadarmo), spoločné výdavky, rotácia povinností doma.

## Neskôr
Push pripomienky (iOS web push), „pridať do kalendára“ (.ics).
