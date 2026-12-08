# Od miša do gorile

Web aplikacija (PWA) za praćenje treninga s rangovima od Bronze do Champion, XP bodovima, značkama i godišnjim trofejem. Rang se računa iz omjera s tjelesnom kilažom i prilagođava dobi, pa je pošten za lakše i teže ljude.

Sve se sprema lokalno na uređaju (IndexedDB). Nema računa ni servera. Liga s drugim ljudima dolazi u drugoj fazi.

## Što zna

- Plan po danima: cijelo tijelo 2 ili 3 dana, gornji/donji 4 dana, PPL + gornji/donji 5 dana, PPL 6 dana. Plan izbjegava vježbe koje opterećuju zglob koji te muči.
- Svaki trening kreće zagrijavanjem i razgibavanjem zglobova, trup ide na kraj.
- Upis serija tipkanjem, prijedlog kilaže iz prošlog puta (dvostruka progresija), brza ocjena serije (lako, taman, teško), timer odmora.
- "Nešto boli?" mijenja vježbu za danas onom iz iste skupine koja to mjesto manje opterećuje. U Postavkama se vježba u planu može zamijeniti trajno, i zamjena ostaje kad se plan ponovno složi.
- Ekran ostaje upaljen dok traje trening, a na kraju odmora se čuju dva kratka zvuka (i vibracija gdje je mobitel podržava).
- Rangovi po skupinama (noge, kuk, potisak, iznad glave, vuča, trup) i ukupni rang, "koliko ti fali" do sljedećeg.
- Kondicija: milja, 5 km, sklekovi.
- Tijelo: kilaža (prosjek 7 dana), struk, omjer struk/visina, procjena masti (Navy).
- Značke, tjedni niz s jednim jokerom mjesečno, godišnji trofej za 1., 2. i 3. godinu.
- Sigurnosna kopija svih podataka u jednoj datoteci; vraća se u Postavkama ili odmah na prvom pokretanju novog mobitela. Podsjetnik na Danas ako kopija nije rađena mjesec dana.
- Uvoz iz Hevyja i Stronga (CSV), izvoz u CSV za Excel, kartica za dijeljenje rekorda i ranga.
- Svijetla i tamna tema, radi offline i može se instalirati na početni ekran.

## Pokretanje

```bash
npm install
npm run dev         # http://localhost:5173
npm test            # logika i baza: rangovi, XP, niz, progresija, plan, CSV, kopija
npm run typecheck   # tipovi aplikacije i e2e testa
npm run build       # provjera tipova i build u dist/
npm run e2e         # prolaz kroz aplikaciju u Chromeu (prije toga npm run build)
```

Za `npm run e2e` prvi put pokreni `npx playwright install chromium`, ili postavi `CHROME` na put do instaliranog Chromea.

## Provjera na GitHubu

`.github/workflows/provjera.yml` na svaki push i pull request pokrene tipove, testove, build i prolaz kroz aplikaciju (`e2e/rangiraj.spec.ts`). Ako nešto padne, kvačica je crvena, a izvještaj se može preuzeti iz koraka "Izvještaj kad nešto padne".

## Objava na Vercelu

1. Na vercel.com: Add New → Project → odaberi ovaj GitHub repo.
2. Framework preset: Vite. Build command `npm run build`, output `dist`. Ostalo ostaje kako je.
3. Deploy. Svaki push na `main` objavi novu verziju.

`vercel.json` šalje sve rute na `index.html`, pa osvježavanje na `/napredak` radi.

Na mobitelu: otvori adresu u Safariju ili Chromeu → Dijeli → Dodaj na početni zaslon.

## Struktura

- `src/lib/` čista logika bez Reacta (rang, kondicija, XP, progresija, plan, značke, trofej, CSV, kopija), pokrivena testovima u `logika.test.ts`
- `src/akcije.test.ts` testovi nad pravom bazom (fake-indexeddb): dvostruki dodiri, bodovi, brisanje, uvoz, zamjene, kopija
- `e2e/` prolaz kroz aplikaciju kao korisnik, na ekranu veličine mobitela
- `src/data/vjezbe.ts` ugrađene vježbe s faktorima i zglobovima koje opterećuju
- `src/db.ts` Dexie baza, `src/stanje.ts` čitanje i izračun pregleda, `src/akcije.ts` sva pisanja
- `src/screens/` ekrani, `src/components/` ikone ranga, sheet, graf
