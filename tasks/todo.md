# Rangiraj, faza 1 (MVP)

## Plan
- [x] Postavljanje: Vite, React, TypeScript, Dexie, PWA, fontovi, Vitest
- [x] Logika: rang (omjer s kilažom, dob), DOTS, kondicija, XP s dnevnim maksimumom, niz s jokerom, staž, progresija, plan po splitu, zamjene za bolne zglobove, Navy, trofej, značke, CSV uvoz i izvoz
- [x] Baza i stanje: Dexie tablice, živi upiti, izračun pregleda, akcije
- [x] Ekrani: prvo pokretanje, Danas, Trening, Novi rang, Kraj treninga
- [x] Ekrani: Napredak (snaga, kondicija, tijelo), Povijest, detalj treninga, detalj vježbe, Liga, Profil, Postavke
- [x] Kartica za dijeljenje (PNG 1080×1920, bez kilaže)
- [x] Ikone, manifest, vercel.json, README
- [x] Provjera: testovi, tsc, build, prolaz kroz aplikaciju u pregledniku
- [ ] Push na GitHub kad repo postoji, spajanje s Vercelom

## Faza 2 (kasnije)
- [ ] Računi (Supabase) i tjedna liga Mouse → Gorilla
- [ ] DOTS ljestvica prijatelja i grada
- [ ] Napredno mjerenje s pametnom vagom

## Pregled
- 39 testova prolazi, `tsc -b` bez grešaka, build 151 KB gzip za glavni JS (kartica za dijeljenje se učitava tek na klik).
- Prošao sam cijeli tok u Chromeu na 390×844: prvo pokretanje s problemom s koljenima, trening s tri vježbe, "Nešto boli?", kraj s novim rangom, Napredak, Povijest, Liga, Profil, Postavke, tamna tema, uvoz Hevy CSV-a (drugi uvoz istog filea preskače duplikate), izvoz CSV-a. Bez grešaka u konzoli.
- Popravljeno usput: trening se nije otvarao odmah nakon "Kreni" (živi upit kasni), krivi oblici množine, "tesko" bez kvačice, izvoz u UTC umjesto lokalnog vremena, timer odmora je kratko pokazivao 2:01.

## Pregled koda (7. 12. 2026.)
Tri neovisna pregleda (logika, podaci, ekrani) plus moj. Svaki nalaz provjeren u kodu ili testom prije popravka.

- [x] Unos: sheet više ne krade fokus (tipkanje u pretrazi i mjerenjima gubilo je slova)
- [x] Dvostruki dodir: Kreni, Završi i Uvezi rade samo jednom (provjera i upis u istoj transakciji)
- [x] Trening: štoperica sprema izmjereno vrijeme, zagrijavajuća serija se odznači sama, zamjena vježbe prekida uređivanje, redni brojevi nakon brisanja, 61,25 kg ostaje 61,25
- [x] Bodovi: tjedni bonus jednom tjedno i broji samo treninge s bodovima, test i mjerenje najviše jednom tjedno, dnevni maksimum broji samo treninge
- [x] Plan: nikad vježba koja opterećuje bolni zglob (ni kad su druge isključene), zamjene poštuju zglobove iz profila, vježbe s rangom do 10 ponavljanja, sljedeći dan je onaj iza zadnjeg odrađenog
- [x] Progresija: kilaža raste tek kad su sve planirane serije na vrhu; teška glavna serija blokira povećanje
- [x] Rang: ukupni rang tek s rezultatom u tri skupine, "koliko fali" zaokružuje cilj prema gore, značke i trofej gledaju samu vježbu, trofej prati godinu u kojoj si
- [x] Unosi s greškom: provjera raspona za mjerenja, testove i serije; mjerenja i testovi se mogu obrisati; brisanje treninga briše i njegove značke
- [x] Uvoz i izvoz: Strong F i D serije, asistirane, Smith i strojne varijante ostaju vlastite vježbe, izvoz za hrvatski Excel (točka-zarez, decimalni zarez, BOM, bez formula)
- [x] Sitnice: Natrag ne izlazi iz aplikacije, novi ekran kreće od vrha, ime nije obavezno, sakrivena kilaža se ne vidi ni u trofeju i značkama, množina, kontrast boja ranga, tipke 44 px
- [x] Pojednostavljeno: mrtvi kod, duplikati (opis serije, DOTS, nazivi zglobova i opreme, Natrag, preuzimanje), jedno učitavanje podataka za ekran i akcije

### Rezultat
- 63 testa (24 nova, od toga 10 integracijskih nad pravom bazom u fake-indexeddb), `tsc -b` čist, build prolazi.
- Prolaz u Chromeu na 360×780 s 32 provjere, sve prolaze, konzola bez grešaka. Ista skripta na staroj verziji pada već na četvrtoj provjeri.
- Ostavljeno za kasnije: brzina s puno povijesti (svaka spremljena serija ponovno čita sve tablice; osjetit će se tek nakon par godina podataka ili velikog uvoza).

## Faze 1 do 4 (8. 12. 2026.)
- [x] Sigurnosna kopija: jedna JSON datoteka sa svim tablicama, provjera prije vraćanja, vraćanje iz Postavki ili s prvog ekrana na novom mobitelu, podsjetnik na Danas nakon 5 treninga ako kopija nije rađena 30 dana
- [x] Ekran ostaje upaljen dok je otvoren trening (Wake Lock, ponovno nakon povratka u aplikaciju); dva kratka zvuka i vibracija na kraju odmora, prekidač u Postavkama
- [x] Trajna zamjena vježbe u planu: dodir na vježbu u Postavkama, nude se samo vježbe iz iste skupine koje odgovaraju opremi i zglobovima (i vlastite); zamjena ostaje kad se plan ponovno složi, može se vratiti; brisanje vlastite vježbe vraća izvornu
- [x] Promjena cilja, opreme ili zglobova zadrži odabrani split
- [x] Testovi na GitHubu: tipovi, Vitest, build i Playwright prolaz kroz aplikaciju na svaki push
- [ ] Faza 5, računi i liga: nakon GitHuba

### Rezultat
- 69 testova (Vitest) prolazi u četiri vremenske zone; tipovi aplikacije i e2e testa čisti; build prolazi.
- E2e test (`e2e/rangiraj.spec.ts`) prolazi lokalno, i u UTC-u kao na GitHubu. Kad sam namjerno vratio grešku sa sheetom, test je pao na tom koraku.

## Prve primjedbe s mobitela (8. 12. 2026.)
- [x] Prvi ekran: "Tvoj put od miša do gorile." umjesto imena; na početnom zaslonu "Gorila" (interni ključ `rangiraj` ostaje u bazi i kopiji)
- [x] Cilj bez raspona ponavljanja u opisu; izolacijske vježbe imaju svoj raspon (ramena i listovi 12 do 20, ruke 10 do 15) bez obzira na cilj
- [x] Zglobovi: lijevo i desno koljeno, donja leđa, kukovi, gležnjevi, ramena, laktovi, zapešća
  - dvije razine po vježbi: `opterecuje` (plan je izbjegava) i `oprez` (plan je smije dati, uz savjet)
  - savjet u treningu po zglobu; kod jednog koljena "kreni slabijom nogom" ili "ne prebacuj težinu"; "Više ne prikazuj" po vježbi, vraćanje u Postavkama
  - stari profili s jednim `koljeno` rade kao oba koljena
- [x] Više mjesta: glavno je najbolje opremljeno; na Danas "Teretana / Doma" za taj dan; "Trbuh i trup radim doma" pravi zaseban trening (+20 XP jednom dnevno, ne broji se u tjedni cilj ni niz)
- [x] Odabir rasporeda umjesto broja dana; novi Push, Pull, Noge za 3 dana
- [x] Predlošci: Cijelo tijelo 2 i 3 dana = Nikolin F1; Push, Pull, Noge + Gornji i Donji = Nikolin F3; ostali složeni po istim pravilima; 19 novih vježbi (sprave i sajle iz njegovih planova)
- [x] Ekran "Tvoj plan" nakon pitanja i iz Postavki: promjena vježbe (popis po skupinama, traženje, "Dodaj svoju vježbu"), serije i ponavljanja, makni, dodaj, povlačenje za ručku (i strelice na tipkovnici), promjena rasporeda
  - ručno uređen plan nosi oznaku; promjena cilja, trajanja, mjesta ili zglobova pita prije nego ga složi ispočetka; zamjene ostaju
- [x] U treningu "Zamijeni" za zauzetu spravu: bilo koja vježba, serije idu pod nju (npr. sprava za prsa umjesto bencha i dalje ulazi u rang)
- [x] Testovi za sve gore, e2e prolaz, provjera na GitHubu

### Rezultat
- 81 test (Vitest) prolazi u četiri vremenske zone, uključujući provjeru da predlošci spominju samo postojeće vježbe (tako je ulovljena i krivo sklonjena rečenica "na desnom nogu").
- E2e prolazi lokalno i u UTC-u: novi tok prvog pokretanja, povlačenje u planu, dan doma, uređivanje plana iz Postavki.
- Pregledao sam ekrane na 360×780 u tamnoj temi: pitanja, plan, odabir vježbe, Danas, savjet u treningu.
- Otvoreno: dan doma koristi automatski plan za dom, ne ručne izmjene; dan "Noge i trbuh" kad trup ide doma nema trbuh, ime ostaje.

## Zgibovi s pomoći (8. 12. 2026.)
- [x] Zgibovi, zgibovi pothvatom i propadanja imaju polje "Pomoć (kg)"; prazno je bez pomoći
- [x] Serija s pomoći vrijedi kao zgibovi bez pomoći: (kilaža − pomoć) kroz Epley, natrag na kilažu. Manja pomoć je rekord, rang tek kad vrijedi bar malo bez pomoći
- [x] Prijedlog: sve serije do vrha = pomoć −2,5 kg; na 2,5 kg sljedeći korak je bez pomoći
- [x] Detalj vježbe s pomoći pokazuje snagu u % tjelesne težine (100 % = jedno ponavljanje bez pomoći)
- [x] Posebna vježba "Zgibovi s pomoći" spojena u Zgibove; stari id se prepiše u serijama, treninzima, planu, profilu i nakon vraćanja kopije
- [x] Testovi (86) i e2e s upisom pomoći

## Za kasnije (nakon lige)
- [ ] Ciljana kilaža: korisnik upiše željenu kilažu, app predloži realan rok; može upisati svoj rok, ali ne ekstreman (ograničenje tjednog gubitka prema kilaži i dobi, npr. najviše oko 1 % tjelesne mase tjedno)

## Drugi krug s mobitela (8. 12. 2026.)
- [x] Trajanje bez opisa "Do 5 vježbi i trup"
- [x] Superserije i drop serije: prekidači na vježbi u planu, u predlošcima prema Nikolinom planu, u treningu A pa B bez odmora pa odmor; drop serija odmah nakon zadnje s ~20 % manje (na korak šipke ili bučice), ne mijenja prijedlog kilaže
- [x] Trajanje broji blokove: superserija je jedan blok
- [x] Push: tri vježbe za biceps (sprava za pregib u superseriji s letenjem, kosa klupa u superseriji s potiskom iznad glave, čekić)
- [x] Gotove serije: nema novog reda, ide se na sljedeću nedovršenu vježbu; "Dodaj seriju"; nakon zadnje serije zadnje vježbe otvara se Završi trening s istezanjem
- [x] Ocjena "Kako je bilo?" ostaje i kad se prebaci na drugu vježbu
- [x] Mišićne skupine: Prsa, Leđa, Ramena, Ruke, Noge, Trup s 18 podskupina; biranje vježbi s čipovima skupina, vlastita vježba bira mišić, zamjene nude isti mišić; nova Abdukcija; rang i dalje po obrascima pokreta
- [x] Boostcamp pregledan (tasks/boostcamp.md), prijedlog poslan
- [x] 94 testa, dva e2e testa (drugi: superserija, drop, prelazak, Dodaj seriju, kraj)

## Treći krug: engleski, animacije, Boostcamp prijedlozi (8. 12. 2026.)
- [x] Animacije značaka: kovanica koja padne i okrene se, zrake, iskre, zvuk; XP se broji, stavke ulaze jedna po jedna
- [x] Superserija nikad isti mišić u predlošcima; korisnik može sam spojiti (uz upozorenje)
- [x] Cijelo sučelje na engleskom, 336 vježbi (76 starih id-jeva ostaje, 260 novih); bez bugarskog čučnja, dodan običan split čučanj
- [x] 1. Odmor po vježbi (teške 2:30, složene 2:00, izolacija 1:15) i ručno u planu
- [x] 2. Generator zagrijavajućih serija (40/60/80 %) i kalkulator ploča po strani, težina šipke u Postavkama
- [x] 3. RIR ili RPE umjesto osjećaja (Postavke), ocjena vodi progresiju
- [x] 4. Rekordi po broju ponavljanja na stranici vježbe
- [x] 5. Bilješka uz vježbu (ostaje za idući put) i uz trening
- [x] 6. Dodir na "Last time" prepiše prošlu seriju
- [x] 7. Serije po mišiću s toplinskom kartom tijela (Napredak → Muscles), cilj po mišiću
- [x] 8. Tjedni pregled nedjeljom i ponedjeljkom, dijeljenje slike
- [x] 9. Tjedni i faze (3+1 deload, blokovi), postotak serija i napor po fazi, "Start from week 1"
- [x] 10. RPE i % 1RM po vježbi u planu, 1RM se upiše jednom, AMRAP zadnja serija
- [x] Knjižnica programa: StrongLifts, Starting Strength, GZCLP, 5/3/1 BBB (valovi po serijama), PHUL, Reddit PPL, PHAT, Arnold, Bro split, Glute focus, Home dumbbell, Bodyweight
- [x] Popravak: uređivač plana nije vidio upravo pokrenut program (sad prati spremljeni plan dok nema promjena)
- [x] Popravak: program nije "your edits" dok ga korisnik ne promijeni
- [x] 114 testova, tri e2e testa (treći: knjižnica, 1RM, postoci, zagrijavanje, ploče, bilješke, karta mišića)
- [x] Loopday prijedlozi (tasks/loopday.md): Nikola ne želi provjeru spremnosti, "samo X minuta", +15/-15, sliku sažetka ni ništa s propuštenim danima
- [x] Bugarski čučanj u popisu za druge korisnike (4 verzije, zastavica `rucno`), plan, programi i zamjene ga nikad ne biraju; uvoz iz Hevyja/Stronga ga sad prepoznaje
- [x] Kartica zagrijavanja: kad su zagrijavanje i razgibavanje označeni, kratko piše "Warmed up. Let's go" pa se skupi i makne
- [x] Kraj treninga: popis Warm-up, Joint mobility, Workout, Core, Stretching se redom označava kvačicama s animacijom i zvukom, pa tek onda bodovi
- [x] Tjedan odmora: nakon 8 tjedana treninga zaredom tjedan pauze (kartica na Danas, "Train anyway", niz tjedana ostaje, faze i valovi stoje); tjedan bez treninga resetira brojanje; isključivo u Postavkama
- [x] Propušteni dani: jedan propušten dan se ne dira (rotacija ide dalje). Tri tjedna zaredom manje treninga od plana: kartica na Danas nudi split s manje dana (prosjek tih tjedana, najmanje 2), "Keep" je skriva dok ne prođu još tri takva tjedna; ne za programe iz knjižnice

## Četvrti krug (8. 12. 2026. navečer)
- [x] Pitanje nakon serije prati način ocjenjivanja (Feel / RIR / RPE), u seriji piše "1 RIR" ili "RPE 8"
- [x] Rang po mišiću: Napredak → Muscles → "Rank per muscle" (karta tijela u bojama ranga, legenda, popis s vježbom koja je dala rang); glavni dizovi po svojim standardima, izolacija po standardima sa Strength Levela (omjer s kilažom, ponavljanja do 20 računaju se kao najviše 15); "Sets per muscle" ostaje kao druga kartica

## Peti krug: zagrijavanje, prvi trening, opisi vježbi (9. 12. 2026.)
- [x] Zagrijavanje se može urediti (Postavke → Warm-up): opće zagrijavanje i popis razgibavanja, predloženo kao početno, "Reset to suggested"
- [x] Obavezne zagrijavajuće serije na svakoj compound vježbi s kilažom: 3 serije (40/60/80 %) iz radne kilaže (prijedlog iz prošlog puta, % od 1RM ili upisano), glavni gumb prvo ide kroz njih (Nikola: 3 na svakoj, ne samo na prvoj)
- [x] Uputa na prvom treningu nekog dana: kilaže upisuješ sam, idući put ih app stavlja i podiže
- [x] Opis za svih 340 vježbi (koraci + glavna napomena), na stranici vježbe i u treningu ("How to")
- [x] Jeff Nippard YouTube link gdje stvarno postoji njegov video za tu vježbu, inače ništa (14 vježbi, 13 videa)
- [x] Testovi, e2e, slike ekrana, push

## Šesti krug (10. 12. 2026.)
- [x] Ocjena serije (osjećaj / RIR / RPE prema Postavkama) unosi se uz kilažu i ponavljanja, u vlastitoj kućici, i obavezna je za svaku novu radnu i drop seriju; više se ne pita nakon serije (ni na idućoj vježbi)
- [x] Kartica zagrijavanja: dva kratka reda s kvačicom; dodir otvara pregledan popis (opće zagrijavanje, numerirano razgibavanje s brojem ponavljanja), "Mark done" i "Done, let's go"
- [x] Superset jasno označen: ljubičasta traka "Superset A" s A1/A2 iznad vježbe (dodir prebacuje), ista oznaka u donjoj traci, spojeni segmenti na traci napretka, A1/A2 u popisu vježbi
- [x] Prijelaz između vježbi: nova vježba uklizi sa strane s koje dolazi (0,28 s, jaki ease-out); kvačica gotove serije "pukne"
- [x] Odmor u donjoj traci iznad glavnog gumba: veliki brojevi, traka koja se prazni, Skip; kad istekne, narančasto "Go"; superset i drop serija gase stari odmor
- [x] Ispod gumba piše kamo serija vodi ("Up next: A2 Preacher Curl, no rest", "Then rest, and the next set", "Last set of the workout")
- [x] Iz videa o dizajnu: tabular brojevi, balansirani naslovi, gumbi koji se lagano stisnu, sheet koji klizne gore, jedan ease-out za sve
- [x] Iz videa o pravnim stvarima: Postavke → Privacy and health (podaci samo na mobitelu, bez praćenja i kolačića, savjeti nisu medicinski savjet); fontovi su već lokalni (nema Google Fonts)
- [x] Kad odmor istekne ili se stisne Skip, ponavljanja se isprazne (zadnji broj ostaje kao sivi nagovještaj), kilaža ostaje; ako si za vrijeme odmora već upisao ponavljanja, ne dira ih

## Sedmi krug: "9 zakona" (11. 12. 2026.)
- [x] Doherty: ekran s logom odmah pri otvaranju (u index.html, u pravoj temi prije prvog crtanja), isti ekran dok se učitavaju podaci i trening; kostur dok se učitava opis vježbe
- [x] Peak-end: na kraju uvođenja "You're all set!" s kvačicom koja se sama nacrta, sažetkom plana i "Let's go", jednom
- [x] Goal-gradient: traka u uvođenju se glatko puni (već kreće od 1/7)
- [x] Jakob, Hick, Fitts, Von Restorff, Miller, aesthetic-usability: app ih već poštuje (standardna donja traka, jedan glavni gumb dolje pod palcem, uvođenje u koracima)

## Osmi krug (11. 12. 2026.)
- [x] Zagrijavajuće serije više se ne dodaju same (ni na compound vježbama): samo kvačica "Warm-up set" ili "Add warm-up sets" (rampa iz radne kilaže, po jedan dodir)
- [x] Kilaža i ponavljanja uvijek prazni; prijedlog (zadnja serija, napredak, % od 1RM, drop -20 %) samo kao sivi placeholder, i u redu "Today" blijedo dok ništa nije upisano; ploče po strani računaju se iz upisanog ili prijedloga
- [x] "Last time" dodir i uređivanje stare serije i dalje upisuju vrijednosti (to je svjestan odabir)
- [x] Uvođenje: novi korak "How do you want to rate your sets?" (osjećaj / RIR / RPE), ništa unaprijed odabrano, sprema se u profil
- [x] Provjera: tsc, vitest 130, build, Playwright 4/4, slike ekrana

## Deveti krug: faze sam (11. 12. 2026.)
- [x] "This week is week N" u Weeks and phases (umjesto "Start from week 1"): početak plana na ponedjeljak, tjedni odmora se ne broje; faze sjednu na pravi tjedan
- [x] Svaka faza pokazuje svoje tjedne ("Weeks 11 to 16 · this week")
- [x] Napomena kad faze imaju svoj deload, a uključen je tjedan odmora nakon 8 tjedana (link na Postavke)
- [x] Raspored polja faze na uskom ekranu: "Sets %" više ne ispada desno izvan kartice
- [x] Provjera: tsc, vitest 131, build, Playwright 4/4 (novi korak: Nikolin plan, tjedan 12), slika ekrana

## Deseti krug: prvi ekran, citat dana, ime (11. 12. 2026.)
- [x] Prvi ekran kao pozornica: reflektor, žar i zrno, rangovi se penju od Bronze do Champion u prstenu, val na Championu; "Heavy things don't lift themselves." + "We checked." (Anton + Instrument Serif); uvijek taman
- [x] Citat dana pri svakom otvaranju appa (jednom po otvaranju, nikad prvi put ni usred treninga): 35 provjerenih citata s autorom i djelom + "In plain gym" rečenica; svijetla tema kao stranica knjige, tamna kao kost na crnom; isključivo u Postavkama
- [x] Ime: Musculus (lat. mišić, doslovno "mali miš"), na početnom zaslonu, u manifestu, naslovu, kartici, kopiji i CSV-u
- [x] Provjera: tsc, vitest 133, build, Playwright 4/4 (+ citat dana), slike ekrana

## Jedanaesti krug (11. 12. 2026.)
- [x] Prvi ekran manje "AI": bez neonskog prstena, reflektora, iskri i ljubičaste magle; isti papir i tinta kao citat dana (prati temu), rječnička natuknica "mus·cu·lus: 1 a muscle, 2 literally: a little mouse", rangovi kao ravnalo, naljepnica "No account needed"
- [x] Novi logo: debelo M kojem iz zadnje noge izlazi mišji rep (tinta, kost, žar); favicon, ikone 192/512, maskable i iPhone ikona; logo i u zaglavlju prvog ekrana
- [x] Provjera: tsc, vitest 133, build, Playwright 4/4, slike ekrana i ikone na početnom zaslonu

## Dvanaesti krug: jedne boje za sve (11. 12. 2026.)
- [x] Cijeli app u bojama naslovne: papir, tinta i žar (svijetla), topla crna, kost i žar (tamna); glavni gumbi tinta kao "Start", žar za naglaske, nagrade zlatne, Champion grimizni da se ne miješa sa žarom; manifest, splash, kartica za dijeljenje
- [x] Naslovna između prve i zadnje: veliki grb koji se penje kroz ravni prsten (bez neona i čestica), latinska rečenica, "Heavy things don't lift themselves."
- [x] Logo: bijeli miš odlučnog pogleda, uši su utezi (žar s rupom), na tamnoj podlozi; sve ikone
- [x] Provjera: tsc, vitest 133, build, Playwright 4/4, slike ekrana obje teme

## Trinaesti krug: logo (11. 12. 2026.)
- [x] Logo 8-2: M drži šipku koja se savija pod težinom, šipka jasno iznad M-a, svijetlo na crnom s narančastim utezima; M pretvoren u putanju (bez fonta), sve ikone i favicon
- [x] Logo ipak 2-2 na crnom: bijela bučica, narančaste uši i rep (sve ikone i favicon)
- [x] Penjanje rangova na naslovnoj glatko: prsten se puni jednim potezom (maska), grbovi i imena se pretapaju jedni u druge, sinusna krivulja 3 s, crtano po okviru bez ponovnog rendera; Champion se na kraju lagano slegne

## Četrnaesti krug (11. 12. 2026.)
- [x] Serije tijekom treninga: ispod tablice "Sets today − N +" za trenutnu vježbu, samo za ovaj trening (plan ostaje); ne manje od već odrađenih, najviše 12; "Add set" kad je sve gotovo koristi isto; više nema privremenog brojača koji se gubio pri promjeni vježbe
- [x] Citat dana jednom dnevno: na prvom otvaranju u danu, sljedeći tek idući dan (localStorage s datumom, označen tek kad se zatvori)
- [x] Provjera: tsc, vitest 133, build, Playwright 4/4 (+ dodaj/oduzmi seriju, ne ispod odrađenih, plan netaknut)

## Petnaesti krug: 365 citata (11. 12. 2026.)
- [x] 330 novih citata u 5 zbirki po razdobljima (pet agenata, svaki svoji autori), 91 autor ukupno
- [x] Neovisna provjera svih 360 (poseban agent): 13 ispravaka (npr. pravi tekst Thoreauova pisma, pravi Rooseveltov govor, ponovljeni vicevi), 10 izbačenih (duplikati po smislu), pa još 20 najslabijih da bude točno 365
- [x] Svaki datum u godini ima svoj citat, isti svake godine (29. 2. posuđuje 1. 3.); zbirke se izmjenjuju dan za danom
- [x] Citati se učitavaju tek kad se citat pokaže (posebna datoteka, 24 kB), glavni paket ostao iste veličine
- [x] Provjera: tsc, vitest 133 (365, bez duplikata, sve različito kroz godinu), build, Playwright 4/4, slika
- [x] Animacija naslovne realističnija: kolut sporiji (4,2 s), iskra na vrhu koluta u boji ranga, grb se okreće kao prava medalja (3D okret, tamniji kad je bočno, sjena se sužava), ime ranga se kotrlja kao brojač
- [x] Udarac na kraju svakog dijela koluta: bijeli bljesak, krhotine i iskre unatrag kao metak u zid (u svijetloj temi u boji ranga), grb dobije trzaj i bljesak pa se tek tada okrene na sljedeći rang; na Championu veći udarac
- [x] Penjanje sporije (5 s), grb se na udarac jače trese (bačen u stranu pa se prigušeno smiri; na Championu najjače)
- [x] Zvuk penjanja (Web Audio, bez datoteka): punjenje koje raste kroz svaki dio i rang, udarac (tup udar, prasak, zvon medalje), na Championu veći udarac i akord; kratka vibracija na udarac gdje mobitel podržava. Gdje preglednik ne da zvuk bez dodira, zvučnik u kutu ga uključi i ponovi penjanje

## Šesnaesti krug: uvoz vlastitog plana (12. 12. 2026.)
- [x] `src/lib/uvozPlana.ts`: iz zalijepljenog teksta ili datoteke napravi dane i vježbe
  - [x] Tekst iz bilješki: zaglavlja dana ("Day 1", "Push", "Ponedjeljak:"), "Bench press 4x8-10", "3 sets of 12", "12, 10, 8", "Plank 3x30s", odmor, RPE/RIR, postotak, A1/A2 superset; "Bench press" pa u idućem redu "4x8"
  - [x] Hevy i Strong tekst kad podijeliš trening ("Set 1: 60 kg x 10")
  - [x] Tablica iz Excela / Google Sheetsa (zalijepljene ćelije su tabovi) i CSV, sa zaglavljem ili bez, dan koji se ne ponavlja u svakom redu
  - [x] Hevy i Strong CSV: plan iz zadnjih treninga (svaki naziv treninga je dan), uz to i povijest
  - [x] Zagrijavanje i istezanje iz teksta se preskaču (app ima svoje), samo prvi tjedan ako ih ima više, ništa se ne gubi potiho (popis preskočenih redova)
  - [x] Prepoznavanje vježbi: točan naziv, kratice (db, bb, ohp, rdl) i hrvatski nazivi (čučanj, mrtvo dizanje, zgibovi, veslanje, bučice, sajla...), pa sličnost riječi; nesigurne označene
- [x] Ekran `/uvoz`: zalijepi ili odaberi datoteku, upute za svaki izvor (PDF i slika: kopiraj tekst pa zalijepi), pregled po danima s pogođenim vježbama, promjena vježbe biračem, nepoznate postaju tvoje vježbe, "Use this plan"
- [x] Ulazi: na ekranu "Your plan" nakon prvih pitanja i u Postavkama (Plan)
- [x] Testovi za parser i prepoznavanje, e2e: zalijepi plan → pregled → plan spremljen
- [x] Provjera: tsc, vitest, build, Playwright, slike ekrana

### Rezultat
- Parser čita tekst (EN i HR), Hevy/Strong podijeljeni tekst, tablice (tabovi i CSV, sa zaglavljem i bez), Hevy/Strong CSV (plan iz zadnjih 5 tjedana + povijest); 340 vježbi iz knjižnice prepoznaje i po hrvatskim nazivima i kraticama, bugarski samo kad piše
- Ekran za uvoz učitava se tek kad se otvori (12 kB gzip), glavni paket ostao iste veličine
- Provjera: tsc čist, vitest 153 (20 novih), Playwright 5/5 (novi: hrvatske bilješke → ispravak pogotka → plan; Hevy CSV iz Postavki s poviješću), slike ekrana obje teme

## Sedamnaesti krug: uvoz odmah u prvim pitanjima (12. 12. 2026.)
- [x] "How do you want to train?" ima zadnju opciju "I already have my own plan"; idući korak (4 od 8) je uvoz umjesto trajanja treninga
- [x] Uvoz radi bez profila (UvozTijek: vježbe i bolna mjesta kao props, birač vježbi bez konteksta); ostaje skriven kad ideš dalje, pa Back pokaže provjereni plan
- [x] Na kraju "Save my plan": povijest (Hevy/Strong) prva, pa profil i plan u jednoj transakciji; dani tjedno iz plana, trajanje procijenjeno (oko 2,5 min po seriji)
- [x] Svaki korak počinje na vrhu ekrana
- [x] Provjera: tsc, vitest 155, Playwright 5/5, slika ekrana

## Plan (čeka potvrdu): Google prijava i spremanje u oblak (12. 12. 2026.)
Odluka o smjeru: Supabase (EU, Frankfurt) za prijavu i bazu, app ostaje local-first (Dexie), prijava nije obavezna.

### Korak 0: probni gumb na iPhoneu (prije ičeg drugog)
- [ ] Nikola: Supabase projekt, Google Cloud OAuth klijent, ključevi u Vercel (vodim ga klik po klik)
- [ ] Gumb "Continue with Google" na preview adresi; Nikola testira u Safariju i u appu s početnog zaslona (iOS ima odvojenu pohranu)
- [ ] Prvo Googleov gumb (ID token, signInWithIdToken s nonceom), rezerva preusmjeravanje (signInWithOAuth); zadržati onaj koji radi u appu s početnog zaslona

### Korak 1: prijava i automatska kopija u oblaku
- [ ] Tablica kopija (jedan red po korisniku: jsonb, revizija, vrijeme), RLS: svatko vidi samo svoje
- [ ] Spremanje nakon treninga i promjena (debounce), pokušaj ponovo kad se vrati mreža; app nikad ne čeka mrežu
- [ ] Revizija: spremi samo ako se oblak nije promijenio u međuvremenu, inače pitaj (nikad tiho prepisivanje)
- [ ] Prva prijava na uređaju: prazno ovdje → vrati iz oblaka; podaci i ovdje i u oblaku → pokaži oboje (broj treninga, zadnji) i pitaj koje zadržati
- [ ] Odjava (lokalni podaci ostaju ili se brišu, po izboru), brisanje računa i svih podataka u oblaku
- [ ] Stranica o privatnosti (podaci o tijelu i bolnim mjestima su osjetljivi), Postavke → Account
- [ ] Testovi: kopija/vraćanje, sukob revizija, offline, istek sesije; e2e s lažnim Supabaseom

### Korak 2: liga i pozivnice (poslije)
- [ ] Javni profil (ime, avatar), pozivnica koju svatko može proslijediti, tjedna liga od ~20 ljudi, XP s dnevnim maksimumom provjeren na serveru

### Otvorena pitanja za Nikolu
- Prijava neobavezna (preporuka) ili obavezna?
- Prvi krug samo prijava + kopija, liga poslije?
- Vlastita domena sada ili tek prije otvaranja svima?

## Osamnaesti krug: Google prijava i kopija u oblaku (14. 12. 2026.)
- [x] Korak 0 na iPhoneu: Googleov gumb i preusmjeravanje rade u Safariju i u appu s početnog zaslona, prijava ostaje nakon zatvaranja
- [x] `supabase/migrations/0001_kopije.sql`: jedna kopija po korisniku, čita samo vlasnik, piše se samo kroz spremi_kopiju (korisnik iz tokena, do 5 MB, revizija), obrisi_racun; anon ništa
- [x] Testovi pravila na pravom Postgresu (PGlite): tuđe se ne vidi ni ne mijenja, izravno pisanje zabranjeno i vlasniku, sukob revizija, brisanje samo svog računa; provjereno da padnu kad se pravilo olabavi
- [x] `lib/oblak` (učitava se tek za prijavljene ili na zahtjev): kopija 30 s nakon promjene, pri izlasku iz appa i kad se vrati mreža; sukob pita, nikad ne prepisuje; vraćanje se ne šalje natrag
- [x] Početni ekran: "Already have an account? Sign in with Google" vraća sve; Postavke → Account; Danas: obavijest o sukobu ili prekinutoj prijavi; "Start over" prvo odjavljuje
- [x] Google se ne kontaktira dok netko ne zatraži prijavu
- [x] e2e s lažnim Googleom i Supabaseom (ista pravila revizije): prijava iz Postavki, drugi mobitel između, novi mobitel, odjava, brisanje, rezerva preko preusmjeravanja
- [ ] Nikola: pokrenuti SQL u Supabase SQL Editoru, pa probati na mobitelu
- [ ] Kasnije: ograničenje učestalosti spremanja na serveru, vlastita domena + provjera brenda (logo), liga

## Devetnaesti krug: gdje se nudi prijava (14. 12. 2026.)
- [x] Početni ekran: Start, ispod samo "Already have an account? Sign in"; nema koraka prijave u prvim pitanjima
- [x] Liga: bez prijave kartica "Leagues need a Google account" (što drugi vide, što nikad ne vide) i gumb; s prijavom "You're in"
- [x] Sažetak treninga: "Keep your workouts safe and join the league", Sign in with Google / Not now; Not now se pamti, s prijavom se ne prikazuje
- [x] Danas, podsjetnik za kopiju: vodi na prijavu (Account), datoteka kao druga opcija
- [x] Zajednički `PrijavaGumb`: Googleov kod se učitava tek na dodir
- [x] Popravak: odmah nakon prijave status je pisao "Backed up." prije usporedbe s oblakom (zbog toga je e2e povremeno padao); sad piše "Saving…" dok ne završi, greška se prikaže kao greška
- [x] tsc, vitest 166, e2e 7/7 (+ racun.spec 6/6 ponovljeno), slike Lige i sažetka pregledane

## Dvadeseti krug: ljepša prijava (14. 12. 2026.)
- [x] Problem: dodir na "Sign in" mijenjao je link u Googleov crni gumb usred početnog ekrana (ružno, dva dodira bez objašnjenja)
- [x] Zašto ne vlastiti gumb pa ravno na Google: preusmjeravanje bi pokazalo "continue to maqbseythfxpahohhihz.supabase.co" dok brend nije verificiran; Googleov gumb pokazuje našu adresu
- [x] Rješenje: svaki ulaz (početni ekran, Liga, sažetak treninga, Postavke) je naš gumb koji otvara donji list: što prijava radi, što liga vidi, Googleov gumb, poveznica na privatnost; nakon prijave list kaže kako je prošlo (Done)
- [x] List živi iznad ekrana (`PrijavaProzor` u App), jer prijava sakrije gumb koji ga je otvorio i zamijeni početni ekran appom
- [x] e2e: list se otvara, kaže "You're signed in", ostaje otvoren dok se ekran ispod mijenja; tsc, vitest 166, e2e 7/7; slike svijetle i tamne teme pregledane
- [x] Nikola pokrenuo SQL ("Success. No rows returned")
- [x] Prijava s postojećom kopijom: list se sam zatvori i app je odmah na Today (bez citata dana, bez Done); e2e to provjerava
- [x] "Already have an account?" s Google računom bez ičega spremljenog: list kaže "Welcome to Musculus" (ne "Welcome back" ni "You're signed in") i "Let's start" pokreće prva pitanja; naslov lista nakon prijave kaže kako je prošlo

## Plan: liga (14. 12. 2026.) — Nikola potvrdio: svi prijavljeni u globalnoj ligi + male lige s prijateljima preko linka + DOTS ljestvica; ime "Nikola P.", promjenjivo
Baza je provjerena izvana (GitHub Actions, `scripts/provjeri-bazu.mjs`): Google uključen, tablica i funkcije postoje, nepoznati ne mogu ništa.

### Baza (`0002_liga.sql`, Nikola je pokreće)
- `igraci`: javni dio (ime do 24 znaka, vidljiv, liga 0–5, rang, DOTS, spol samo za razvrstavanje, ishod prošlog tjedna)
- `tjedni_xp`: XP po tjednu, **računa server iz spremljene kopije** (ne vjeruje broju s mobitela), tjedan od ponedjeljka 00:00 po zagrebačkom, max 2500
- `grupe` + `clanstva`: do 20 ljudi iste lige; u grupu ulaziš prvim XP-om u tjednu; prošli tjedan se obračuna kad uđeš u novi (bez crona): top 5 gore, zadnjih 5 dolje (male grupe: četvrtina)
- `male_lige` + `clanovi_male`: kod od 8 znakova, do 50 članova, do 10 vlastitih i 20 ukupno; vlasnik briše i izbacuje, član izlazi
- Sve tablice zatvorene; samo funkcije (security definer): azuriraj_ligu, moja_liga, postavi_igraca, dots_ljestvica, stvori/pozivnica/pridruzi/moje_male_lige/mala_liga/napusti/obrisi/izbaci
- Tko što vidi: grupu samo njeni članovi, malu ligu samo članovi, pozivnicu samo prijavljeni s kodom; sakriveni nisu u globalnoj ni DOTS, ali ostaju u malim ligama u koje su sami ušli

### App
- [x] Nakon svake kopije: azuriraj_ligu (XP + rang/DOTS iz `pr`); greška lige nikad ne dira kopiju
- [x] Liga (prijavljen, učitava se tek tada): Weekly (tvoja liga, tablica grupe, zone gore/dolje, prošli tjedan) · Friends (moje lige, napravi, detalji, dijeli link, izađi/obriši/izbaci) · Strength (DOTS: tvoj, top 50 tvog spola, tvoje mjesto)
- [x] "Shown as Nikola P." + promjena; prekidač "Show me in the weekly league"
- [x] Link `/pridruzi/KOD`: pamti se; bez profila prvo prva pitanja, bez prijave prvo prijava; app se otvara na Ligi s "Join <ime>?"
- [x] Testovi pravila na PGliteu (12, uklj. provjeru da padnu kad se pravilo olabavi) + e2e s lažnim Supabaseom koji pamti stanje
- [x] Neovisni pregled SQL-a (zaseban agent, pravi Postgres 16 kao Supabase): ništa kritično; popravljeno:
  - izbačeni se više ne mogu vratiti istim linkom (`liga.izbaceni`)
  - DOTS je jedna ljestvica za sve (DOTS već uzima spol u obzir); spol se u ligi uopće ne sprema, pa ga ljestvica ne može otkriti
  - skrivanje vrijedi od idućeg tjedna, pa se njime ne može izbjeći pad
  - svi pozivi istog korisnika idu jedan za drugim (zaključavanje u `liga.prijavljen`), nema deadlocka
  - rezultat se pokaže i nakon tjedna pauze; XP iz budućnosti se ne broji, dan najviše 600
  - vlasnik dobiva broj članstva, ne ID računa; imena bez nevidljivih znakova i s provjerom veličine; anonimna prijava se ne broji
  - test-sat više nije u produkciji (testovi zamijene `liga.sada()`)
  - Svjesno ostavljeno: XP dolazi iz kopije koju piše mobitel (gornje granice ograničavaju varanje); XP sinkroniziran nakon ponedjeljka ne ulazi u prošli tjedan; kod od 8 znakova (40 bita, treba prijava)
- [x] privacy.html: što liga pokazuje, brisanje računa briše i ligu
- [ ] Nikola: pokrenuti `0002_liga.sql`, probati s prijateljem

## Android app (15. 12. 2026.)
- [x] `android/`: TWA (androidbrowserhelper 2.5.0), paket `hr.platnjak.musculus`, otvara musculus-psi.vercel.app preko cijelog ekrana u Chromeu; linkovi na stranicu (pozivnice) otvaraju app
- [x] Ikone iz `icon-512-maskable.png` (adaptivna za Android 8+), splash na #16120E, trake u bojama stranice (svijetla/tamna)
- [x] `public/.well-known/assetlinks.json` s otiskom ključa (provjereno: posluženo na Vercelu)
- [x] Gradnja: Actions "Android app" (ručno) → nepotpisani APK + apksigner.jar na granu `android-apk`; potpis ovdje ključem izvan repoa (repo je javan). Potpis v1/v2/v3 provjeren, otisak = assetlinks
- [ ] Nikola: pošalje APK frendu; čuva ključ i lozinku (bez njih nova verzija APK-a traži reinstalaciju)
- Nova verzija APK-a treba samo za ime, ikonu ili adresu; podigni versionCode

## Google Play (18. 12. 2026.)
- [x] Android 1.1 (versionCode 2): targetSdk 36 (Play traži od 31. 8. 2026.), AGP 8.11.1, Gradle 8.13; workflow gradi i AAB; AAB potpisan jarsignerom (upload ključ = isti ključ)
- [x] `public/delete-account.html`: brisanje računa bez appa (Play traži web link), link iz privacy
- [x] Grafike: 6 slika 1080x1920 iz stvarnog appa (demo povijest iz Hevy CSV-a), naslovna 1024x500
- [x] APK za frendove na `musculus-psi.vercel.app/Musculus.apk` (preko WhatsAppa stiže kao zip i ne da se instalirati); SW ga ne preuzima
- [ ] Nikola: Play Console račun (25 $), zatvoreni test s 12 testera 14 dana, pa produkcija
- [ ] Nakon prvog uploada: Googleov SHA-256 (App integrity → App signing) dodati u `assetlinks.json` uz postojeći, inače app s Playa pokazuje adresnu traku

## Liftoff i bolje (15. 12. 2026.)
- [x] Izvoz treninga kao tekst (za AI analizu)
- [x] Detaljna karta mišića (react-native-body-highlighter, MIT): svaki mišić, muško/žensko, prednje/bočno rame odvojeno; tap na mišić u "Sets per muscle" pokaže što ga je radilo; stranica vježbe ima "Muscles worked"
- [x] Svaka vježba ima pomoćne mišiće (`sporedni`); novi mišići: traps, rotator cuff, shins, neck; cardio
- [x] Bugarski čučanj je obična vježba za sve (svi tipovi: bučice, šipka, Smith, bez opreme, kettlebell, goblet, jednom bučicom, prednja noga podignuta, landmine, kabel, safety bar, front rack, guma, skok, Zercher); tko ne želi, isključi ga u postavkama
- [x] Biblioteka 340 → 854 vježbi: cijeli Liftoff popis (OCR iz videa) + varijante (single-arm, kabel, sprava, hvatovi), cardio, 100+ istezanja; svaka s mišićima, zglobovima i uputama (`vjezbe-dodatne.ts`, `opisi/dio5-11.ts`); spajanje i provjera: /tmp/spoji/spoji.py
- [x] Pretraga: riječi bilo kojim redom, bez interpunkcije, i druga imena (247 Liftoff imena → naše vježbe, `imena.ts`); filteri Cardio, Stretching i oprema
- [x] Cardio u minutama (do 6 h), istezanja kao držanje 20–40 s, prikaz "30 min" / "25:40"
- [x] Uvoz plana: zajednička vježba iz osnovne biblioteke pobjeđuje rijetku varijantu; "Farmer walk" je farmer's carry; "potisak s klupe" više nije pin press
- [x] Karta mišića: desna strana je zrcalo lijeve (izvor ima drugi redoslijed puteva, pa su leđa bila različita)
- [x] Rang po mišiću: varijante kao osnovna vježba (`rangVarijanti.ts`, ~150), sve ostale preko najsličnije vježbe istog mišića ili općih pragova; test da svaka vježba (osim istezanja i cardija) stavi mišić na kartu
- [x] Liga: novi izgled bez grafa 8 tjedana. Global / Friends / Strength; grb lige (6 grbova, krila i kruna rastu), odbrojavanje do ponedjeljka, "2nd of 18", slavlje kad si promaknut (jednom), kartica "što treba" (+X XP do sljedećeg, do zone za gore, izlaz iz zone za dolje, koliko je to treninga) s "Train now", podij za prva 3, redovi s avatarom i trakom, zone obojane; prijateljske lige s vodećima i "+X XP passes …"; ljestvica 6 liga
- [x] Značke: rangovi kao metal s ornamentima koji rastu (štit → crte, ševron, lovor + zvijezda, krila, smaragd s lovorom, dijamant sa zrakama, šampion s krilima i krunom), I/II/III oznake, odsjaj koji prelazi preko, sjaj i iskre za više rangove, hologram za diamond i champion; medalje: zlato svijetli, dijamant ima dugin rub koji se vrti i iskru; nova razina ima zrake i bljesak
- [ ] Video za vježbe (zadnje)

## 9 rangova i program (17. 12. 2026.)
- [x] Pametnija progresija (RIR/RPE, plato, pauza, pad ispod raspona)
- [x] "Done for today" na Today + ocjena treninga
- [x] 9 rangova: Bronze, Silver, Gold, Platinum, Diamond, Emerald, Master, Legend, Mythic. Legend i Mythic nastavljaju zadnji korak praga (`doMitskog`)
- [x] Ikone rangova: ChatGPT slike (miš do zmaja, `public/rangovi/*.webp`) kao tamni medaljon + živi efekti (sjaj, odsjaj, čestice, iskre, prsten od Platinuma)
- [x] Otkrivanje ranga (`OtkrivanjeRanga.tsx`): mrak, sjena, energija, bljesak, ime. Isto za promociju u ligi
- [x] Sažetak treninga: "Muscles ranked up" (samo novi rang, ne svaki korak)
- [x] Šogi workout u biblioteci programa (4 dana upper/lower)
- [x] Ikone rangova i grbovi liga u vektoru (`Grb.tsx`): svaki ima svoj oblik, oštrice, lovor, krila, krunu, plamen; lige imaju crnu životinju na svijetlom licu
- [x] Samo overall rang (Progress) i grb lige (League) se otvaraju izbliza (`Izlog.tsx`): bodovi ranga, sljedeći korak, 9 rangova, kategorije; liga: mjesto, XP, ponedjeljak, 6 liga
- [x] Dani treninga i odmora: pitanje na Today ili Settings; dan odmora s mobility (12 min, za koljena), šetnjom ili treningom ipak; oporavak daje 15 XP i ne broji se kao trening
- Video za vježbe: ne radimo (Nikola, 17. 12.)
- [x] Edit plan: Your week (svaki trening svoj dan), Save uvijek radi i vodi na Today, "This week is week" obavezan iz biblioteke, objašnjen tjedan odmora
- [x] Pošten XP: efektivne serije (napor po RIR-u, težina, ponavljanja, manje za višak serija po mišiću), +40 za novi 1RM (`rad.ts`)
- [x] 8 liga: Lion i Dragon iznad Gorille (`0003_osam_liga.sql`)
- [x] Grbovi jači od nižeg prema višem: kristali, prava krila (zlatna za Titana, šišmiš za Beast i Dragon), vatrena kruna, prstenovi i zrake koji se vrte, jezgra koja pulsira, udarni val; Titan i Dragon najjači
- [ ] Nikola: pokrenuti `supabase/migrations/0003_osam_liga.sql` u Supabase SQL editoru
