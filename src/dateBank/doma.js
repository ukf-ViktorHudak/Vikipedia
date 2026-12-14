// Banka nápadov na rande – DOMA.
// Formát riadku: „kód|Názov|Poznámka|obdobia“
// kód = miesto (d = doma, v = vonku) + cena (0 = zadarmo … 3 = €€€)
//       + dĺžka (k = krátke, p = pol dňa, c = celý deň)
//       + nálada (r = romantické, a = akčné, p = pokojné, k = kreatívne)
// Voliteľne 4. pole = ročné obdobia, kedy sa nápad hodí (j = jar, l = leto, e = jeseň, z = zima).
// Bez neho sa nápad hodí kedykoľvek.
export default `
d0kr|Večera pri sviečkach v obývačke|Prestrite ako v reštaurácii a napíšte rukou menu.
d0kr|Tanec v obývačke|Každý pridá do playlistu 5 pesničiek, ktoré mu pripomínajú toho druhého.
d0kr|Večer listov|Každý napíše druhému list a potom si ich prečítate nahlas.
d0kr|Prezeranie starých fotiek|Vyberte fotky z vašich prvých mesiacov a spomínajte, čo si kto pamätá.
d0kr|36 otázok na zblíženie|Známe otázky psychológa Arthura Arona. Pýtajte sa pri sviečkach, striedavo.
d0kr|Masáž s vonným olejom|Najprv jeden, potom druhý. Pokojná hudba a stlmené svetlo.
d1kr|Syrové fondue|Na namáčanie pečivo, zemiaky, zelenina. Stačí aj obyčajný hrniec.
d1kr|Čokoládové fondue|Ovocie, piškóty a marshmallow na namáčanie.
d1kr|Domáca degustácia vína naslepo|Kúpte 3 rôzne vína, ochutnajte naslepo a hádajte, ktoré je ktoré.
d0kr|Raňajky do postele|Jeden pripraví raňajky, druhý sa nechá rozmaznávať. Nabudúce sa vymeníte.
d0kr|Piknik na koberci|Deka na zemi, jedlo do ruky a žiadne stoly ani stoličky.
d1pr|Domáce wellness|Teplý kúpeľ, pleťové masky, župany a bylinkový čaj.
d0kr|Hviezdy z okna alebo balkóna|Deka, čaj a aplikácia na rozpoznávanie súhvezdí.|jle
d0kr|Spoločný zoznam snov|Napíšte 20 vecí, ktoré chcete spolu zažiť, a jednu si hneď naplánujte.
d0kr|Čítanie nahlas|Vyberte poviedku alebo knihu a čítajte si navzájom kapitolu po kapitole.
d1kr|Zopakujte si prvé rande doma|Uvarte čo najpodobnejšie jedlo a obnovte atmosféru vášho prvého rande.
d0kr|Kapsula času|Napíšte si listy, zapečaťte ich a otvorte ich až o rok.
d1kr|Degustácia čokolád|Kúpte 5 druhov čokolády a hodnoťte ich od 1 do 10.
d0kr|Čo by bolo, keby…|Vymyslite si spoločný život v inej krajine alebo inom storočí. Do detailov.
d0pr|Pomalé ráno bez budíka|Žiadne plány do obeda, káva v posteli a dlhé rozhovory.
d0kr|Večer komplimentov|Striedajte sa: každý povie jednu vec, ktorú má na druhom rád. Kto prvý nevie, prehral.
d0kr|Pesnička pre teba|Každý pustí pesničku, ktorá vystihuje vzťah, a vysvetlí prečo.
d1kr|Romantická večera na balkóne|Lampáše, deka a jednoduché jedlo.|jl
d0kr|Spomienková mapa|Na papier nakreslite mapu miest, kde ste spolu boli, a doplňte k nim príhody.
d0kr|Pomalý film pri svetle sviečok|Vyberte romantickú klasiku, ktorú ešte ani jeden nevidel.
d1kr|Domáca kaviareň|Jeden je barista, druhý hosť. Dezert a káva na objednávku.
d0kr|Otázky na budúcnosť|Kde sa vidíte o 5 rokov? Kam chcete cestovať? Aký dom by ste chceli?
d0kr|Pyžamový večer|Nové pyžamo alebo aspoň najpohodlnejšie tepláky a obľúbený film.
d1kr|Večera z troch chodov|Každý pripraví jeden chod a tretí robíte spolu.
d0kr|Večer bez telefónov pri krbe alebo sviečkach|Len vy dvaja, deka a rozhovor.|ez
d0kr|Rozprávanie o detstve|Každý ukáže fotku z detstva a povie k nej príbeh, ktorý druhý ešte nepozná.
d1kr|Vonné sviečky a čaj na gauči|Kúpte si novú vôňu sviečky a vyberte ju spolu.
d0kr|Tichá diskotéka pre dvoch|Spoločné slúchadlá alebo dvoje slúchadiel s rovnakou pesničkou, tancujte potme.
d0kp|Pevnosť z vankúšov a film|Postavte pevnosť z dek a vankúšov a pozrite film vnútri.
d0pp|Skladanie puzzle|Aspoň 500 dielikov, čaj a pokojná hudba.
d0kp|Večer spoločenských hier|Vytiahnite hry zo skrine, ktoré ste dlho nehrali.
d1pp|Maratón seriálu s nachos|Domáce nachos so syrom a 3 diely niečoho nového.
d0kp|Každý svoja kniha na gauči|Ticho, deka, čaj. Na konci si poviete, čo ste čítali.
d1pp|Pečenie domáceho chleba|Stačí aj jednoduchý recept bez kvásku. A potom teplý chlieb s maslom.
d0kp|Večer podcastov|Vypočujte si spolu jeden diel a potom sa o ňom rozprávajte.
d0kp|Dokumentárny večer|Vyberte dokument o téme, o ktorej ani jeden nič neviete.
d1kp|Čajový obrad|Kúpte 3 druhy sypaného čaju a ochutnajte ich pomaly, bez ponáhľania.
d0kp|Plánovanie budúceho výletu|Mapa, rozpočet, zoznam miest, ktoré chcete vidieť.
d0kp|Joga pre páry|Nájdite video pre začiatočníkov a smejte sa, keď to nepôjde.
d0kp|Večer bez elektriny|Vypnite svetlá aj wifi. Len sviečky, hry a rozhovory.
d1kp|Starostlivosť o rastliny|Presaďte kvety a kúpte jednu novú rastlinu spoločne.|jl
d0kp|Spoločná meditácia|10 minút s aplikáciou alebo videom, potom pomalý čaj.
d1pp|Veľké upratovanie s odmenou|Hlasná hudba, rozdelené úlohy a na konci objednané jedlo.
d1kp|Jedlo z reštaurácie, kde ste nikdy neboli|Objednajte si domov niečo úplne nové.
d0kp|Krížovky a hlavolamy spolu|Riešte jednu veľkú krížovku spolu, nie každý zvlášť.
d0kp|Filmy z detstva|Každý vyberie jeden film, ktorý miloval ako dieťa.
d0pp|Deň v pyžame|Žiadne vychádzanie, žiadne povinnosti, len pohoda.
d0kp|Triedenie fotiek v mobile|Spolu vytrieďte fotky a vytvorte album „najlepšie z tohto roka“.
d1kp|Pomalé varenie polievky|Hrniec poctivej polievky, ktorá sa varí hodiny, a medzitým hry.|ez
d0kp|Večer s audioknihou|Ľahnite si a počúvajte spolu detektívku alebo rozprávku.
d0kp|Prestavba playlistov|Vymeňte si playlisty a každý ohodnotí ten druhý.
d0kp|Spoločné písanie denníka|Napíšte spolu jednu stranu o tom, čo sa vám tento mesiac podarilo.
d1kp|Ochutnávka čajov a sušienok|Domáce sušienky alebo kúpené, k tomu tri druhy čaju.
d0kp|Večerná strečingová rutina|15 minút naťahovania, potom masáž chodidiel.
d0kp|Pozeranie dažďa z okna|Keď prší, uvarte kakao a jednoducho sa pozerajte von a rozprávajte.|jle
d0kp|Rozhovor o obľúbených knihách|Každý prerozpráva knihu, ktorá ho najviac ovplyvnila.
d1pp|Domáci filmový festival|Tri filmy od jedného režiséra, medzi nimi prestávky s jedlom.
d0kp|Večer zahraničných videí|Pozerajte cestovateľské videá o mieste, kam by ste raz chceli ísť.
d0kp|Zoraďovanie knižnice|Usporiadajte knihy podľa farieb a pri tom si o nich rozprávajte.
d0kp|Hudba z platní alebo starých CD|Vytiahnite staré albumy a počúvajte ich celé, od začiatku do konca.
d1kp|Večer so zmrzlinou|Kúpte 4 rôzne príchute a ochutnajte všetky.|jl
d0kp|Pozeranie východu slnka z okna|Budík, deka a teplý čaj. Potom späť do postele.|jl
d1kk|Maľovanie portrétov navzájom|15 minút na portrét. Bez talentu je to ešte zábavnejšie.
d2pk|Maľovanie podľa čísel|Kúpte jeden obraz a maľujte ho spolu, každý svoju polovicu.
d1pk|Pečenie a zdobenie perníkov|Vykrajovačky, poleva a vianočná hudba.|z
d0kk|Vision board na budúci rok|Staré časopisy, nožnice a lepidlo. Čo chcete spolu dosiahnuť?
d1kk|Výroba sviečok|Vosk, knôty a vonné oleje. Každý vyrobí sviečku pre druhého.
d1kk|Domáca pizza od cesta|Každý si ozdobí svoju polovicu. Kto má krajšiu?
d2kk|Sushi doma|Ryža, riasy a bambusová podložka. Prvé kúsky budú škaredé, to je v poriadku.
d0kk|Spoločná rozprávka|Každý píše jednu vetu, striedate sa. Na konci si ju prečítate nahlas.
d2pk|Fotokniha z vašich fotiek|Vyberte fotky, navrhnite fotoknihu online a objednajte ju.
d1kk|Modelovanie z hliny|Hlina, ktorá schne na vzduchu. Vyrobte si navzájom hrnček alebo misku.
d0kk|Krátky film na mobil|Vymyslite scenár na 2 minúty a natočte ho. Žáner losujte.
d1kk|Vymyslite vlastný drink|Pomenujte ho po sebe a napíšte recept na kartičku.
d1kk|Výroba vianočných ozdôb|Slané cesto, šišky alebo papier. Ozdobte s nimi stromček.|z
d1kk|Vyrezávanie tekvíc|Každý vyreže tvár, ktorá pripomína toho druhého.|e
d1kk|Maľovanie veľkonočných vajíčok|Vyskúšajte techniku, ktorú ste ešte nerobili.|j
d0kk|Playlist „naša pieseň mesiaca“|Na každý mesiac jedna pesnička, ktorá vám ho pripomína.
d0kk|Origami večer|Nájdite návod na žeriava a skúste ich spolu poskladať desať.
d1kk|Súťaž v zdobení muffinov|Rovnaké muffiny, rôzne ozdoby, hodnotí sa naslepo.
d0kk|Módna prehliadka zo skrine|Každý oblečie toho druhého. Fotky povinné.
d1kk|Háčkovanie alebo pletenie pre začiatočníkov|Návod z YouTube a jedno klbko pre každého.
d0kk|Preusporiadajte izbu|Vymyslite spolu nové rozloženie nábytku a hneď ho vyskúšajte.
d1kk|Domáca zmrzlina alebo smoothie|Mixér, ovocie a vlastné kombinácie s menami.|jl
d0kk|Komix o tom, ako ste sa spoznali|Štyri až šesť okienok, každý kreslí striedavo.
d1kk|Terárium v pohári|Sklenený pohár, zemina, mach a malé rastlinky.
d0kk|Básne na papieriky|Každý napíše 3 krátke básne o druhom a schová ich po byte.
d1pk|Domáce cestoviny|Múka a vajcia, valček a trpezlivosť. Potom spolu večera.
d0kk|Navrhnite si erb|Čo by bolo na vašom rodinnom erbe? Nakreslite ho.
d1kk|Domáce pralinky|Čokoláda, oriešky a formičky. Polovicu zjedzte hneď.
d0kk|Spoločná mapa snov|Nakreslite mapu sveta a zaznačte, kam chcete raz ísť.
d1pk|Kurz kreslenia z YouTube|Jedno video, dva výsledky. Vystavte ich na chladničku.
d1kk|Domáci burger večer|Každý si zostaví svoj burger z prísad, ktoré druhý nevidel.
d0kk|Pomenujte veci v byte|Dajte mená rastlinám, spotrebičom a gauču. Vymyslite im príbehy.
d1kk|Výroba náramkov|Korálky alebo bavlnky. Každý vyrobí náramok pre druhého.
d1kk|Vlastný čajový mix|Kúpte bylinky a ovocie a vymiešajte čaj s vlastným názvom.|ez
d1pk|Domáce knedle alebo pirohy|Spoločná výroba, kopa múky všade a výborná večera.
d0kk|Fotenie v byte|Urobte si fotenie s rekvizitami, ktoré nájdete doma.
d1kk|Batikovanie tričiek|Biele tričká a farby na textil.|jl
d1kk|Výroba pohľadníc|Napíšte pohľadnice rodine a priateľom, ručne kreslené.|z
d0kk|Napíšte spolu pesničku|Text o vašom bežnom dni na melódiu známej pesničky.
d1kk|Ochutnávka korenín|Uvarte rovnaké jedlo s tromi rôznymi korením a porovnajte.
d1kk|Varenie z krajiny, ktorú vylosujete|Zatvorte oči, ukážte na mapu a uvarte typické jedlo odtiaľ.
d0ka|Turnaj v kartách|Prší, žolík alebo nová hra. Víťaz vyberá dezert.
d0ka|Karaoke doma|Karaoke verzie pesničiek na YouTube a hrebeň ako mikrofón.
d0ka|Kvíz o sebe navzájom|Každý pripraví 10 otázok o tom druhom. Kto vie viac?
d0ka|Naučte sa jednu choreografiu|Vyberte tanec z YouTube a naučte sa ho celý.
d0ka|Hľadanie pokladu po byte|Jeden schová stopy a hádanky, druhý hľadá poklad.
d0ka|Domáci escape room|Jeden pripraví 5 hádaniek a zámok, druhý má 30 minút.
d0ka|Pantomíma pre dvoch|Napíšte na papieriky filmy a zvieratá a striedajte sa.
d0ka|Spoločný tréning|20 minút cvičenia z YouTube, potom zdravá večera.
d0ka|Kooperatívna videohra|Hra pre dvoch, kde musíte spolupracovať.
d1ka|Kuchársky súboj|Rovnaké suroviny, každý uvarí niečo iné a hodnotíte naslepo.
d1ka|Ochutnávka zvláštnych chutí|Kúpte 5 vecí, ktoré ste nikdy neochutnali.
d0ka|Domáci pong|Poháre, loptička na stolný tenis a džús alebo pivo.
d0ka|Online kvíz pre dvoch|Nájdite kvíz o vedomostiach a súťažte.
d0ka|Improvizačné divadlo na gauči|Losujte postavy a situácie a hrajte scénky.
d1ka|Domáce kasíno|Žetóny z cukríkov, poker a ruleta nakreslená na papieri.
d0ka|Vankúšová bitka|A potom spoločné upratovanie peria.
d0ka|Twister alebo iná pohybová hra|Kto vydrží dlhšie?
d0ka|Večer „áno“|Na všetky (rozumné) návrhy toho druhého dnes večer hovoríte len áno.
d0ka|Súťaž v rýchlom upratovaní|Každý jedna izba, časovač na 15 minút.
d0ka|Večer hádaniek|Vytlačte hlavolamy a logické úlohy a riešte ich na čas.
d1ka|Ochutnávka chipsov naslepo|Päť druhov, zaviazané oči, hádajte príchute.
d0ka|Kreslené hádanie|Jeden kreslí, druhý háda. Ako Activity, ale len pre vás dvoch.
d0ka|Domáca olympiáda|Hod ponožkou do koša, chôdza s knihou na hlave, rýchle obliekanie.
d0ka|Súťaž v stavaní veží|Z kariet, kociek alebo pohárov. Kto postaví vyššiu?
d0ka|Tanečná výzva|Každý vyberie pesničku a druhý na ňu musí vymyslieť tanec.
d1ka|Pečenie na čas|Recept, ktorý nepoznáte, a časovač na hodinu.
d0ka|Večer šachu|Aj keď to ani jeden nevie hrať. Pravidlá sa dajú naučiť za 10 minút.
d0ka|Vymeňte si úlohy|Na jeden večer robíte to, čo zvyčajne robí ten druhý.
d0ka|Hra „dva pravdy a jedna lož“|Každý povie tri veci o sebe, druhý háda, ktorá je lož.
d0ka|Nočný pokec do rána|Kto prvý zaspí, robí raňajky.
d1ka|Ping-pong na kuchynskom stole|Sieťku nahradí rad kníh.
d0ka|Súťaž v rýchlom písaní|Online test písania na klávesnici, kto je rýchlejší?
d1ka|Hra na reštauráciu|Jeden je čašník s menu a druhý hosť, potom sa vymeníte.
d0ka|Kvíz o vašom vzťahu|Kedy sme sa prvý raz pobozkali? Čo som mal oblečené na prvom rande?
d2pa|Nová stolová hra|Kúpte spolu novú stolovú hru pre dvoch a hrajte ju celý večer.
d0kr|Večer vďačnosti|Každý napíše 10 vecí, za ktoré je v tomto vzťahu vďačný, a prečítate si ich.
d1kr|Raclette alebo grilovanie na stole|Pomalá večera, pri ktorej si každý pripravuje svoje.|ez
d0kp|Spoločné plánovanie víkendu snov|Ako by vyzeral dokonalý víkend, keby peniaze nehrali rolu?
d0kk|Vymyslite si vlastnú stolovú hru|Papier, kocka a pravidlá, ktoré sa menia počas hry.
d1kk|Vlastná limonáda|Citróny, mäta, ovocie a súťaž o najlepší recept.|jl
d0ka|Hra na detektívov|Jeden vymyslí „zločin“ v byte, druhý ho vyrieši podľa stôp.
d0kp|Večer starých rozprávok|Večerníčky alebo rozprávky z detstva a kakao.
d1kr|Kúpeľ s penou a hudbou|Sviečky, pena a obľúbený playlist.
`;
