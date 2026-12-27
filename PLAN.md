# Vikipedia – plán a stav

Súkromná zdieľaná appka pre Viktora a Viktóriu. Firebase Spark (Firestore + Google prihlásenie), Firebase Hosting.

## Fáza 1 – HOTOVÁ (14. 12. 2026)
- [x] Kostra appky, menu so všetkými sekciami („čoskoro“), svetlý/tmavý režim
- [x] Odkazy (lístky na chladničke)
- [x] Nákupný zoznam (kategórie, rýchle pridanie častých vecí)
- [x] To-do (termín, kto, zvýraznenie blížiacich sa a zmeškaných)
- [x] Filmy (TMDB, kto chce vidieť, hodnotenie, kto je na rade, randomizer)
- [x] Nasadenie cez GitHub Actions na Firebase Hosting

## Vzhľad a prehľadnosť
- [x] Paleta „Ruža a šalvia“, písma Lora + Nunito, vlastné SVG ikonky (PR #2)
- [x] Ružová sa nepáčila → paleta „Grafit a obloha“, písma Outfit + Inter (PR #5). **Žiadna ružová.**
- [x] Odkazy ako nalepovacie papieriky, farba automaticky, rukopisné písmo (PR #9)
- [ ] Domov s widgetmi (každý si zapne/skryje/zoradí; uložené v users/{uid}.home), spodné menu Domov · Odkazy · To-do · Nákup · Viac, Filmy presunuté do Viac, Viac v skupinách, plávajúce tlačidlo „+“ (PR #10, zlúčená)
- [x] Prehľadnejšie sekcie: jednotné nadpisy bez emoji, menovky osôb, oprava „0“ v Rande (PR #12)
- [ ] Spodná lišta: plávajúca, aktívna sekcia celá vyfarbená, väčšie tlačidlá; každý si v Nastaveniach vyberie 3 sekcie do lišty (uložené v users/{uid}.tabs), Viac ukazuje len zvyšok (náhľad, čaká na OK, v PR #12)

## Nový vzhľad „Modrá a oranžová“ 🟦🟧
Audit a klikací náhľad schválené 24. 12. 2026 (vybraná paleta modrá + oranžová, bez ružovej). Dáta sa nemenia.

### Prvá časť – HOTOVÁ (PR #17, zlúčená a nasadená 24. 12. 2026)
- [x] Paleta, písma Gabarito + Figtree (lístky ostávajú rukopisné), farebná hlavička v každej sekcii
- [x] Tváre: každý má svoj tvar a farbu, výraz ukazuje dnešný Stav dňa; všade ukazujú, koho sa vec týka. V Nastaveniach sa dajú vymeniť (`settings/faces`)
- [x] Spodná lišta s veľkým plusom: pridá úlohu, nákup, odkaz alebo výdavok odkiaľkoľvek; v ostatných sekciách pridá vec do danej sekcie
- [x] Domov: „Dnes ťa čaká“ (úlohy + povinnosti spolu), farebné bloky, nový widget „Najbližšie rande“
- [x] To-do: jeden rad prepínačov, okrúhle odškrtávanie, „Späť“ po odškrtnutí
- [x] Nákup: jeden súvislý zoznam, podržaním sa vec upraví / zmaže, kategória sa zapamätá, „Späť“ po vyprázdnení košíka
- [x] Opravené nečitateľné štítky pri zmeškaných úlohách a povinnostiach
- [x] Skúška na iPhone (24. 12. 2026)

### Druhá časť – HOTOVÁ (tiež PR #17)
- [x] Filmy: mriežka plagátov (bez plagátu appka nakreslí vlastný), tvár ukazuje, kto to chce vidieť
- [x] Výdavky: hojdačka s tvárami, kto zaplatil viac, je dole
- [x] Výlety: veľký odpočet dní, pruh balenia; plus v detaile výletu pridáva do balenia / vybavovačiek
- [x] Povinnosti: odškrtávanie krúžkom ako v To-do, „Späť“, skóre za mesiac pri tvárach
- [x] Rande (srdiečka podľa cieľa), Wishlist, Rozhovor (tváre pri otázkach), Spomienky (veľké fotky)
- [x] Viac: každý blok ukazuje, čo je v ňom nové (`src/views/viac.js`)
- [x] Prihlásenie a ikona appky s dvoma tvárami, bez ružovej (zdroj ikony `public/icon.svg`)
- [x] Emoji nahradené ikonkami, texty bez „(a)“. V databáze emoji ostávajú (nálady), menia sa len pri zobrazení
- [ ] Skúška na iPhone po nasadení; novú ikonu iPhone ukáže až po odstránení appky z plochy a novom pridaní

### Rozloženie pre PC a opravy na mobile – HOTOVÉ (PR #18, zlúčené a nasadené 24. 12. 2026)
- [x] PC (okno od 1000 px): bočné menu so všetkými sekciami a tlačidlom Pridať namiesto spodnej lišty, obsah v 2 stĺpcoch, na veľkom monitore v 3
- [x] PC: formuláre sa otvárajú v strede obrazovky
- [x] Mobil: pozadie stránky má farbu hlavičky, aby pri hodinách nebol biely pruh
- [x] Mobil: celé názvy v spodnej lište (napr. Spomienky)
- [x] Skúška farby pruhu pri hodinách na iPhone (24. 12. 2026)

## Fáza 2 – HOTOVÁ (PR #3, zlúčená a nasadená 14. 12. 2026)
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

### Generátor nápadov na rande ✨ – HOTOVÝ (PR #11)
- [x] Rande → „🎲 Vyber“ → prepínač „Odkiaľ: Náš zásobník / ✨ Od appky“
- [x] Zabudovaná banka 309 nápadov (src/dateBank/doma.js, vonku.js) a 102 bonusov (bonusy.js) – obyčajný text, žiadna AI, funguje aj offline
- [x] Filtre: kde, najviac za, ako dlho + nová „nálada“ (romantické / akčné / pokojné / kreatívne); ročné obdobie sa berie automaticky podľa dátumu
- [x] Nenavrhne, čo už je v zásobníku, a neopakuje nápady, kým neprejde všetky (počas otvorenej appky)
- [x] Tlačidlá „🎲 Ešte raz“, „➕ Do zásobníka“, „💘 Berieme“ (uloží a hneď pýta dátum); bonus sa uloží do poznámky
- Nové nápady sa pridávajú jednoducho: jeden riadok v súbore v src/dateBank/
- [x] Horný pásik na každej obrazovke: stav partnera + pripomienka rozhovoru
- [x] Pravidlá Firestore pre nové časti + testy

### Technika
- Nové kolekcie vo Firestore: `dates`, `agreements`, `status` + pravidlá rovnaké ako vo fáze 1 (prístup len vy dvaja, „len pre mňa“ chránené pravidlami)
- Všetko zadarmo v rámci Spark plánu, nič nové netreba zapínať
- Nové obrazovky používajú existujúce farebné premenné, takže sa prispôsobia novej palete

## Fáza 3 – HOTOVÁ (PR #4)
Plán schválený 14. 12. 2026. Všetkých 5 častí je v jednom PR, aby stačilo zlúčiť raz.

Poradie: 1) Povinnosti doma, 2) Výdavky, 3) Výlety, 4) Wishlist, 5) Spomienky.
Jednoduché veci prvé, fotky nakoniec (najviac obmedzení).

### Povinnosti doma 🧹
- Povinnosť: názov, ako často (každý deň / týždeň / 2 týždne / mesiac / vlastný počet dní)
- Rotácia: kto je na rade sa po „hotovo“ prehodí na druhého; dá sa nastaviť aj „vždy ja“ / „vždy Vika“
- Po „hotovo“ appka vypočíta ďalší termín (od dnes + interval)
- Zvýraznenie: dnes / zmeškané (rovnako ako To-do)
- Malá história: kto a kedy to urobil naposledy, počet za mesiac (kto koľko)

### Výdavky 💶
- Výdavok: suma, za čo, kategória (Jedlo, Domácnosť, Zábava, Výlety, Iné), kto platil, dátum
- Rozdelenie: napoly (predvolené), „celé za mňa“ / „celé za Viku“, alebo vlastný pomer
- Bilancia hore: „Vika dlží Viktorovi 23,50 €“
- „Vyrovnať“ = zapíše sa vyrovnanie, bilancia sa vynuluje (história zostane)
- Prehľad po mesiacoch a kategóriách (jednoduché súčty, bez grafov)
- Iba evidencia, appka sa nepripája na banku

### Výlety ✈️
- Výlet: názov, kam, od–do, poznámka
- Odpočet: „ešte 12 dní“; najbližší výlet sa ukáže aj v hornom pásiku na úvodnej stránke
- Balenie: zoznam vecí pre výlet, pri každej kto ju balí (ja / Vika / spoločné), odškrtávanie
- Šablóna balenia: uložený základný zoznam (doklady, nabíjačka, …), jedným ťuknutím sa skopíruje do nového výletu
- Po výlete sa presunie do „Boli sme“

### Wishlist 🎁 (skrytý pred druhým)
- Návrh: každý má dve časti
  1. **Moje želania** – čo by som chcel dostať; druhý ich VIDÍ (aby vedel, čo kúpiť)
  2. **Darčeky pre partnera** – moje tajné nápady a „toto kúpim“; druhý ich NIKDY nevidí
- Pri želaní partnera môžem ťuknúť „kúpim to ja“ → uloží sa do mojich tajných darčekov, partner nič nevidí
- Utajenie vynútia pravidlá Firestore (nie iba appka): tajné darčeky môže čítať iba ich autor

### Spomienky 📸
- Spomienka: názov, dátum, krátky text, 1–3 fotky (voliteľne)
- Časová os po rokoch; na úvodnej stránke „Pred rokom…“, ak taká spomienka existuje
- **Fotky – Firebase Storage NEPOUŽIJEME**: od 30. 10. 2024 nové projekty potrebujú na Storage platený plán Blaze (vyžaduje kartu)
- Namiesto toho: appka fotku pred uložením zmenší (cca 1280 px, JPEG) a uloží ju priamo do Firestore
  - náhľad (~20 KB) sa načíta v zozname, plná fotka (~150–250 KB) až po otvorení
  - limity zadarmo: 1 GB dát → zhruba 3 000–5 000 fotiek
  - fotky budú ostré na telefóne, ale nie v plnom rozlíšení (nie je to záloha originálov)

### Technika
- Nové kolekcie: `chores`, `expenses`, `trips`, `packing`, `wishes`, `gifts`, `memories`, `memoryPhotos`
- Pravidlá Firestore ako doteraz + `gifts` vždy súkromné (číta iba autor), testy pravidiel
- Všetko v rámci Spark plánu, nič nové netreba zapínať vo Firebase

### Hotové vo fáze 3
- [x] Povinnosti doma: interval, striedanie / pevne / spolu, „Hotovo“ posunie termín a prehodí, kto je na rade, počet za mesiac
- [x] Výdavky: napoly / celé za druhého / len pre seba / inak, bilancia, vyrovnanie, prehľad po mesiacoch a kategóriách
- [x] Výlety: odpočet, balenie (kto čo balí), základný zoznam (šablóna)
- [x] Wishlist: moje želania (vidí aj partner, meniť ich môžem iba ja), tajné darčeky (pravidlá: iba autor)
- [x] Spomienky: až 3 fotky zmenšené vo Firestore, časová os po rokoch, „V tento deň“
- [x] Horný pásik: moje povinnosti na dnes, najbližší výlet (do 30 dní), spomienka „pred rokom“
- [x] Testy pravidiel (16) + testy výpočtov (`npm run test:calc`)

## Filmy: „Objav nový“ – HOTOVÉ (PR #6, zlúčené 14. 12. 2026)
Plán schválený 14. 12. 2026.
- [x] V záložke „🎲 Vyber“ prepínač „Z nášho zoznamu“ / „✨ Objav nový“
- [x] Objav nový: náhodný titul z celej TMDB (typ, žáner, min. hodnotenie 6–9, dĺžka, rok, voliteľne len Netflix SK)
- [x] Neponúkne, čo už máte v zozname / pozreté, ani to isté dvakrát za sebou
- [x] Minimálny počet hlasov (filmy 300, seriály 150, dokumenty 100), aby nevyskakovali neznáme tituly
- [x] „+ Do zoznamu“ otvorí bežný formulár (kto chce vidieť, predvolene obaja)
- [ ] Ostrá skúška s TMDB po nasadení (Viktor)

## Filmy: vlastné poradie ťahaním a súčet minút – HOTOVÉ (PR #19, nasadené 25. 12. 2026)
- [x] V záložke „Chceme“: na iPhone film podržať a potiahnuť, na PC chytiť myšou a potiahnuť; pri kraji sa stránka sama roluje
- [x] Poradie je spoločné a hneď sa zmení aj u druhého (pole `order` pri filme, pravidlá Firestore netreba meniť)
- [x] Novo pridaný film ide navrch ako doteraz
- [x] Tlačidlo „Zoradiť podľa vydania“: celý zoznam naraz od najstaršieho, presný dátum z TMDB sa uloží do poľa `released`, dá sa vrátiť cez „Späť“ (PR #20)
- [x] Súčet minút všetkých filmov v „Chceme“ aj „Videli sme“ (seriály sa nerátajú, appka nepozná počet dielov)
- [x] Skúška na iPhone po nasadení

## Filmy: priečinky (Marvel, Harry Potter…) – HOTOVÉ (PR #20, nasadené 25. 12. 2026)
- [x] Prepínače v hlavičke: „Všetko“ (filmy pod nadpismi priečinkov), jednotlivé priečinky, „+ Priečinok“; platí aj vo „Videli sme“
- [x] Filmy, ktoré už v zozname sú, sa do priečinka priradia naraz označením plagátov; pri novom filme sa priečinok vyberie vo formulári
- [x] Poradie, zoradenie podľa vydania aj súčet minút fungujú pre každý priečinok zvlášť
- [x] Zmazanie priečinka nechá filmy v zozname. Názvy sú v `settings/movieFolders`, film má pole `folder`
- [x] Skúška na iPhone po nasadení

## Filmy: polovičné hviezdičky – HOTOVÉ (PR #21, nasadené 26. 12. 2026)
- [x] Hodnotenie po pol bode (0,5 až 5): ľavá polovica hviezdičky = pol, pravá = celá; dá sa aj potiahnuť prstom
- [x] Vedľa hviezdičiek sa ukazuje číslo (napr. 3,5); platí v okne „Pozreli sme“ aj pri úprave vo „Videli sme“
- [x] Staré hodnotenia ostávajú, pravidlá Firestore netreba meniť; srdiečka pri rande ostali celé
- [ ] Skúška na iPhone po nasadení

## Filmy: každý hodnotí sám za seba – HOTOVÉ (PR #22, nasadené 27. 12. 2026)
- [x] V oknách „Pozreli sme“ aj pri pozretom filme nastavím len svoje hviezdičky, hodnotenie druhého iba vidím
- [x] Kým pozretému filmu chýba moje hodnotenie, svieti mi oranžový pruh na Domove a vo Filmoch, číslo v menu (pri Filmoch alebo „Viac“) a štítok „Ohodnoť“ pri filme
- [x] Ťuknutie na pruh otvorí všetky neohodnotené filmy naraz; po ohodnotení upozornenie zmizne
- [x] Staré hodnotenia ostávajú, pravidlá Firestore netreba meniť (obmedzenie je v appke, nie v pravidlách)
- [ ] Skúška na oboch iPhonoch po nasadení

## Prehľadnejší dizajn – HOTOVÉ (PR #23, nasadené 27. 12. 2026)
Vybrané 27. 12. 2026 z klikateľnej ukážky šiestich zmien (zmeny 1, 3, 4, 5, 6). Zlúčenie sekcií (zmena 2) Viktor nechcel, sekcie ostávajú.
- [x] Filmy: nižšia hlavička, plagáty začínajú vyššie; pri posúvaní ostane hore len riadok s priečinkami. Zoradenie, celkový čas a úpravy priečinka sú pod tromi bodkami
- [x] Všetky sekcie: šípka späť a názov v jednom riadku
- [x] Farby s významom: svetlomodrá = Viktor, oranžová = Vika, červená = mešká (aj číslo v menu); hlavičky a bloky neutrálne, plus a pruh „Ohodnoť“ sýtomodré, hviezdičky žlté
- [x] Spodná lišta je prilepená k spodku s plným pozadím
- [x] Mazanie potiahnutím doľava so „Späť“ (To-do, Nákup, Balenie, Výdavky, Povinnosti, Tajné darčeky, Boli sme, Dohody); na PC kôš pri prejdení myšou. Lístok v Odkazoch sa zvesí v jeho okne
- [x] Zmazaná vec zmizne hneď, z databázy (a u druhého) až o 5 sekúnd, preto „Späť“ zachová aj autora (`src/pending.js`, `src/swipe.js`)
- [x] Výdavky na PC: zoznam vľavo, súhrn po mesiacoch vpravo; pribudlo porovnanie posledných 6 mesiacov
- [x] Pravidlá Firestore netreba meniť; testy zmazania so „Späť“ v `npm run test:calc`
- [ ] Skúška na oboch iPhonoch po nasadení (hlavne potiahnutie a lišta)

## Okná sa zatvárajú gestom – NAPROGRAMOVANÉ (po zlúčení sa nasadí)
Viktor 27. 12. 2026: okno sa dalo zavrieť len krížikom a pri ťahaní sa posúvala stránka za ním.
- [x] Každé vyskakovacie okno sa zavrie potiahnutím nadol alebo švihnutím; dlhé okno sa najprv posunie na začiatok, potom sa ťahá (`src/potiahnutie.js`)
- [x] Funguje aj krížik, ťuknutie vedľa okna a na PC kláves Esc
- [x] Stránka za otvoreným oknom stojí
- [x] Názov okna a krížik ostávajú pri posúvaní hore, na mobile je nad nimi úchytka
- [x] Rozpísaný formulár zavretý gestom sa dá 4,5 sekundy vrátiť cez „Späť“; krížik zatvára hneď
- [x] Testy v `npm run test:calc`
- [ ] Skúška na oboch iPhonoch po nasadení

## Easter egg: ako dlho sme spolu 💙 – HOTOVÉ (PR #7)
Návrh schválený 14. 12. 2026.
- [x] Skryté: v sekcii „Viac“ 5× rýchlo ťuknúť na nadpis „Viac“
- [x] Okno so srdiečkami: roky, mesiace, dni + dni celkom + najbližší míľnik (každých 100 dní alebo výročie)
- [x] Dátum začiatku sa zadá v appke, uloží sa vo Firestore (`settings/couple`), nie v kóde; zmeniť ho môžu obaja
- [x] Testy výpočtov (`npm run test:calc`)
- [ ] Po nasadení zadať dátum 5. 10. 2026 v appke (Viktor alebo Vika)

## Upozornenie na nový odkaz 🔔
### Pokus 1 – GitHub Actions (PR #13, zlúčený 15. 12. 2026) – NEFUNGOVAL
- GitHub naplánovanú kontrolu za 13 hodín spustil iba raz → upozornenia nechodili

### Pokus 2 – Cloudflare „poštár“ – HOTOVÉ (PR #14, zlúčené a nasadené 16. 12. 2026, na iPhone funguje)
- Po uložení odkazu appka hneď zavolá poštára (Cloudflare Worker, bezplatný plán)
- Poštár si odkaz prečíta z Firestore s prihlásením toho, kto ho pridal (platia pravidlá Firestore, cudzí nič neprečíta)
  a hneď pošle upozornenie partnerovi na všetky jeho zariadenia; odkaz „len pre mňa“ sa neposiela
- Sám nič neukladá; jediné tajomstvo vo Workeri je `VAPID_PRIVATE_KEY`
- Nasadzuje ho GitHub Actions spolu s appkou (secrets `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`)
- Limity zadarmo: 100 000 volaní denne, 10 ms výpočtu na volanie; po prekročení nič neplatíte, iba nechodia upozornenia
- Pomalá kontrola cez GitHub je odstránená
- [x] Testy pravidiel (18) + logiky poštára, skúška so skúšobnou databázou
- [x] Viktor: Cloudflare účet + 2 secrets; skúška na iPhone – funguje (16. 12. 2026)

## Priečinky v To-do + vybavovačky k výletom 📁 – HOTOVÉ (PR #16, zlúčené 16. 12. 2026)
Variant C vybraný 16. 12. 2026 (po klikacom náhľade s variantmi A / B / C).
- [x] V To-do hore priečinky: „Všetko“, vlastné priečinky (napr. Domov, Práca) a každý výlet, ktorý ešte len bude alebo práve prebieha (✈️ Japonsko)
- [x] Vlastný priečinok sa dá založiť cez „+ Priečinok“ alebo priamo vo formulári novej úlohy („+ Nový priečinok“); premenovať / zmazať cez „✏️ Upraviť priečinok“ (pri zmazaní úlohy ostanú, len bez priečinka)
- [x] Priečinok výletu vznikne sám; po skončení výletu z To-do zmizne (úlohy ostanú vo výlete aj v „Všetko“)
- [x] Vo výlete prepínač 🧳 Balenie / 📋 Vybavovačky; vybavovačky sú bežné úlohy (termín, kto, zvýraznenie zmeškaných), rovnaké ako v priečinku výletu v To-do
- [x] Karta výletu ukazuje „📋 Vybavené x / y“; zmazanie výletu zmaže aj jeho vybavovačky
- [x] Úlohy majú nové polia `folder` (názov) a `tripId`; zoznam priečinkov je v `settings/todoFolders` – pravidlá Firestore netreba meniť
- [x] Testy výpočtov (`npm run test:calc`), skúška s lokálnou databázou

## Neskôr
Ranné zhrnutia (úlohy, povinnosti, výlety), „pridať do kalendára“ (.ics) – odložené 14. 12. 2026.
