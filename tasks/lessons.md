# Lekcije

## Od Nikole
- Samo web (PWA). Ne predlagati Play Store ni App Store.
- Kad Nikola kaže "kreni u izradu", ne raditi više skice, nego kod.
- Kilaža i ponavljanja se upisuju tipkanjem, ne plus i minus gumbima.
- Nazivi rangova i liga ostaju na engleskom (Bronze … Champion, Mouse … Gorilla), ostatak sučelja na hrvatskom.
- Kad pokazujem dizajn ili ekrane, poslati slike u chat, ne samo opis.
- Nikola nikad ne radi bugarski čučanj. U popisu postoji za druge korisnike (zastavica `rucno`), ali ga plan, programi i prijedlozi zamjena nikad sami ne biraju.
- Uvijek zagrijavanje pa razgibavanje zglobova prije prve serije.
- Želi kod bez grešaka i što jednostavniji: prije "gotovo" neovisni pregled i testovi koji bi pali na starom kodu.

## Iz pregleda koda
- Provjera pa upis (je li trening već završen, postoji li otvoren) ide u istu Dexie transakciju, inače dvostruki dodir upiše dvaput.
- Nakon upisa i odmah navigacije živi upit još nema novi zapis: ekran pričeka trenutak prije preusmjeravanja (`useJosUcitava`).
- Efekt ne smije ovisiti o callbacku koji roditelj stvara u svakom renderu; zadnji callback čuvati u ref-u.
- Svaki tekst u sučelju mora odgovarati kodu (što DOTS treba, koji period trofej gleda).
- Sve što korisnik tipka provjeriti prema realnom rasponu i dati način da se kriv unos obriše.
- Plan nikad ne smije "u nuždi" uzeti vježbu koja opterećuje bolni zglob; prazan slot je bolji.
- Hrvatska množina (1 serija, 2 serije, 5 serija) ide kroz `mn()`, ne ručno.

- Zamjena teksta skriptom: tražim točno jedno pojavljivanje (`count == 1`), jer `name: 'X'` pogađa i `short_name: 'X'`.
- E2e povlačenje i klikovi: prvo pomakni red na sredinu ekrana. Donja fiksna traka prekriva sve pri dnu, pa `elementFromPoint` vrati traku.
- Hrvatski padeži u generiranim rečenicama ("na desnu nogu", "desnom nogom") imaju svoj test; jedna varijabla za oba padeža daje krivu rečenicu.
- CSS 3D okretanje: `opacity` ne smije biti na elementu s `preserve-3d` (spljošti 3D); prozirnost ide na omotač, a lica dobiju `backface-visibility: hidden`.
- Playwright `page.clock` zamrzne i CSS animacije: prije snimke `clock.resume()` pa pričekati.
- Ekran koji kopira podatke iz živog upita u `useState` dobije stare podatke ako se otvori odmah nakon upisa. Dok korisnik nema promjena, efekt prati spremljeno stanje.
- Zastavica "korisnik je mijenjao" ne smije se postaviti kod automatski napravljenog plana, inače upozorenja i oznake lažu.
- Kvačica koju upisuje živi upit (Dexie) ne mijenja se odmah nakon klika: u e2e `click()` pa `toBeChecked()`, ne `check()`.
- Pazi s `git checkout <datoteka>` za vraćanje privremene izmjene: vrati i sve druge necommitane izmjene u toj datoteci. Privremenu izmjenu radi na kopiji ili je makni ciljano.
- Ime appa je Musculus. "Gorila" i "From mouse to gorilla" nisu ime (lige Mouse → Gorilla ostaju kao nazivi liga).
- Novi tab u e2e (context.newPage) ne dobiva page.addInitScript: skripte koje moraju vrijediti svuda idu na context.
- Nikoli "wow" ne znači neon, sjaj i čestice (to izgleda kao AI). Radi tipografija, papir i tinta, jedan naglasak (žar), naljepnica, šala u tekstu.
- Logo i slične stvari ukusa: ne pogađati treći put, nego pokazati nekoliko smjerova na slici, pa po njegovom izboru raditi varijante (dizajn, pa boje).
- Animacije bez "štekanja": ne mijenjati stanje u koracima (setTimeout + key remount), nego jedan glatki napredak (requestAnimationFrame, easing) i pretapanje. Provjeriti snimkom (CDP screencast + ffmpeg), ne samo slikama.
- Ekran koji se učitava na zahtjev (React.lazy): react-router navigira u tranziciji, pa stari ekran ostaje dok novi ne stigne. U e2e prvo čekati naslov novog ekrana, pa tek onda dirati elemente koje imaju oba (file input).
- useEffect uvijek s tijelom u vitičastim zagradama. Novi Chrome vraća Promise iz window.scrollTo, pa ga React u '() => window.scrollTo(0, 0)' shvati kao cleanup i sruši ekran ('destroy is not a function').

- Status u UI-u ne smije tvrditi gotovo stanje ("Backed up") prije nego što je posao stvarno gotov. Ako e2e povremeno padne jer je tekst vidljiv prije zahtjeva, prvo provjeri je li UI lagao, a ne test.

- Dijalog koji prati asinkroni posao (prijavu) ne smije živjeti u komponenti koju taj posao sakrije. Drži ga iznad ekrana, inače nestane baš kad treba javiti rezultat.

- Prije nego korisnik pokrene SQL koji štiti tuđe podatke: zaseban pregled "kao napadač" na pravom Postgresu. Moji testovi provjeravaju ono čega sam se sjetio; pregled je našao izbacivanje bez zabrane, otkrivanje spola preko ljestvice i skrivanje kao bijeg od pada.

## Karta mišića: lijevo i desno (15. 12. 2026.)
- Greška: mišić sam birao po indeksu puta, a izvor ima drugačiji redoslijed puteva lijevo i desno, pa su leđa bila različito obojena.
- Pravilo: simetrično tijelo crtaj iz jedne strane i zrcali je (jedan izvor istine). Kad mapiraš crtež na podatke, pogledaj obje strane na slici, ne samo jednu.
- Kad Nikola pošalje referentnu sliku (npr. ChatGPT dizajn), provjeri za što je: "lige" i "rangovi" su dvije različite stvari u appu. ChatGPT slika sa štitovima bila je za lige, a ja sam je primijenio na rangove.
- Interakciju (npr. tap za uvećanje) stavi samo tamo gdje je tražena. "Stisnut na rang" je značilo overall rang na Progressu i grb lige, ne svaku ikonu.
- Gumb koji je onemogućen bez objašnjenja zbunjuje: ili ga ostavi uvijek aktivnim, ili pored njega napiši što fali i odvedi na to polje. Nakon spremanja makni korisnika s ekrana za uređivanje (na Today), ne ostavljaj ga da pogađa što dalje.
- Plan mora pratiti dane u tjednu: svaki trening ima svoj dan (pon Upper A...), ne samo "sljedeći po redu". To vrijedi za svaki split, program i uvezeni plan.
