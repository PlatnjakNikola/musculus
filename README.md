# Rangiraj

Web aplikacija (PWA) za praćenje treninga s rangovima od Bronze do Champion, XP bodovima, značkama i godišnjim trofejem. Rang se računa iz omjera s tjelesnom kilažom i prilagođava dobi, pa je pošten za lakše i teže ljude.

Sve se sprema lokalno na uređaju (IndexedDB). Nema računa ni servera. Liga s drugim ljudima dolazi u drugoj fazi.

## Što zna

- Plan po danima: cijelo tijelo 2 ili 3 dana, gornji/donji 4 dana, PPL + gornji/donji 5 dana, PPL 6 dana. Plan izbjegava vježbe koje opterećuju zglob koji te muči.
- Svaki trening kreće zagrijavanjem i razgibavanjem zglobova, trup ide na kraj.
- Upis serija tipkanjem, prijedlog kilaže iz prošlog puta (dvostruka progresija), brza ocjena serije (lako, taman, teško), timer odmora.
- "Nešto boli?" mijenja vježbu onom iz iste skupine koja to mjesto manje opterećuje.
- Rangovi po skupinama (noge, kuk, potisak, iznad glave, vuča, trup) i ukupni rang, "koliko ti fali" do sljedećeg.
- Kondicija: milja, 5 km, sklekovi.
- Tijelo: kilaža (prosjek 7 dana), struk, omjer struk/visina, procjena masti (Navy).
- Značke, tjedni niz s jednim jokerom mjesečno, godišnji trofej za 1., 2. i 3. godinu.
- Uvoz iz Hevyja i Stronga (CSV), izvoz u CSV, kartica za dijeljenje rekorda i ranga.
- Svijetla i tamna tema, radi offline i može se instalirati na početni ekran.

## Pokretanje

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # logika: rangovi, XP, niz, progresija, plan, CSV
npm run build      # provjera tipova i build u dist/
```

## Objava na Vercelu

1. Na vercel.com: Add New → Project → odaberi ovaj GitHub repo.
2. Framework preset: Vite. Build command `npm run build`, output `dist`. Ostalo ostaje kako je.
3. Deploy. Svaki push na `main` objavi novu verziju.

`vercel.json` šalje sve rute na `index.html`, pa osvježavanje na `/napredak` radi.

Na mobitelu: otvori adresu u Safariju ili Chromeu → Dijeli → Dodaj na početni zaslon.

## Struktura

- `src/lib/` čista logika bez Reacta (rang, kondicija, XP, progresija, plan, značke, trofej, CSV), pokrivena testovima u `logika.test.ts`
- `src/data/vjezbe.ts` ugrađene vježbe s faktorima i zglobovima koje opterećuju
- `src/db.ts` Dexie baza, `src/stanje.ts` čitanje i izračun pregleda, `src/akcije.ts` sva pisanja
- `src/screens/` ekrani, `src/components/` ikone ranga, sheet, graf
