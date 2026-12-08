import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { azurirajProfil, napraviKopiju, obrisiSve, obrisiVlastituVjezbu, oznaciKopiju, uvezi, vratiKopiju, zamijeniUPlanu } from '../akcije';
import { NovaVjezba } from '../components/BiracVjezbe';
import { Ikona } from '../components/Ikona';
import { Natrag } from '../components/Natrag';
import { glavnoIDrugo, misicVjezbe, MJESTA, NAZIV_MISICA, PROBLEMI, razvijeniProblemi } from '../data/vjezbe';
import { useStanje } from '../kontekst';
import { izveziCsv, uveziCsv, type RezultatUvoza } from '../lib/csv';
import { lokalnoVrijeme, mn } from '../lib/format';
import { spremiDatoteku } from '../lib/datoteka';
import { imeKopije, procitajKopiju, type Kopija } from '../lib/kopija';
import { formatDatum } from '../lib/vrijeme';
import type { Cilj, Tema, TipUnosa, Trening } from '../types';

const CILJEVI: [Cilj, string][] = [['snaga', 'Snaga'], ['misici', 'Mišići'], ['mrsavljenje', 'Mršavljenje'], ['zdravlje', 'Zdravlje']];
const TRAJANJA = [30, 45, 60, 75];
const TEME: [Tema, string][] = [['auto', 'Kao mobitel'], ['svijetla', 'Svijetla'], ['tamna', 'Tamna']];
const TIPOVI: [TipUnosa, string][] = [['kg', 'Kilaža i ponavljanja'], ['ponavljanja', 'Samo ponavljanja'], ['vrijeme', 'Vrijeme']];

function Cipovi<T extends string | number>({ opcije, vrijednost, onChange, oznaka }: { opcije: [T, string][]; vrijednost: T | T[]; onChange: (v: T) => void; oznaka: string }) {
  return (
    <div className="cipovi" role="group" aria-label={oznaka}>
      {opcije.map(([v, n]) => (
        <button key={String(v)} type="button" className="cip" aria-pressed={Array.isArray(vrijednost) ? vrijednost.includes(v) : vrijednost === v} onClick={() => onChange(v)}>{n}</button>
      ))}
    </div>
  );
}

export function Postavke() {
  const { p } = useStanje();
  const { hash } = useLocation();
  const prof = p.profil;
  const [ime, setIme] = useState(prof.ime);
  const [godina, setGodina] = useState(String(prof.godinaRodjenja));
  const [visina, setVisina] = useState(String(prof.visina));
  const [nova, setNova] = useState(false);
  const [poruka, setPorukaStanje] = useState<{ gdje: string; tekst: string } | null>(null);
  const setPoruka = (tekst: string | null, gdje = 'vrh') => setPorukaStanje(tekst ? { gdje, tekst } : null);
  const porukaZa = (gdje: string) => (poruka?.gdje === gdje ? <p role="status" className="sporedno" style={{ fontSize: 14, color: 'var(--text)' }}>{poruka.tekst}</p> : null);
  const [jedinica, setJedinica] = useState<'kg' | 'lbs'>('kg');
  const [uvoz, setUvoz] = useState<RezultatUvoza | null>(null);
  const [brisanje, setBrisanje] = useState(0);
  const [uvozim, setUvozim] = useState(false);
  const datoteka = useRef<HTMLInputElement>(null);
  const datotekaKopije = useRef<HTMLInputElement>(null);
  const [kopija, setKopija] = useState<Kopija | null>(null);
  const zamijenjene = Object.entries(prof.zamjene ?? {});
  const mjesta = prof.drugoMjesto ? [prof.oprema, prof.drugoMjesto] : [prof.oprema];
  const problemi = razvijeniProblemi(prof.problemi);
  const skriveni = prof.skriveniSavjeti ?? [];

  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
  }, [hash]);

  // A plan changed by hand is built again from scratch, so ask first.
  const plan = (promjene: Parameters<typeof azurirajProfil>[0]) => {
    if (p.plan?.uredjen && !confirm('Ovo složi plan ispočetka. Tvoje ručne izmjene (redoslijed, dodane i maknute vježbe, serije) nestaju, a zamjene vježbi ostaju. Nastaviti?')) return;
    return azurirajProfil(promjene, true);
  };

  async function spremiOsnovno() {
    const g = Number(godina);
    const v = Number(visina);
    const ok = g > new Date().getFullYear() - 100 && g < new Date().getFullYear() - 10 && v >= 120 && v <= 230;
    if (!ok) { setPoruka('Provjeri godinu rođenja i visinu.', 'osnovno'); return; }
    await azurirajProfil({ ime: ime.trim(), godinaRodjenja: g, visina: v });
    setPoruka('Spremljeno.', 'osnovno');
  }

  async function ucitajDatoteku(f: File) {
    setPoruka(null);
    const r = uveziCsv(await f.text(), jedinica);
    if (!r || r.treninzi.length === 0) { setPoruka('Ovo ne izgleda kao izvoz iz Hevyja ili Stronga.', 'podaci'); setUvoz(null); return; }
    setUvoz(r);
  }

  async function kopiraj() {
    if (await spremiDatoteku(await napraviKopiju(), imeKopije())) {
      await oznaciKopiju();
      setPoruka('Kopija je napravljena. Čuvaj je izvan mobitela, na Driveu ili u e-mailu.', 'kopija');
    }
  }

  async function ucitajKopiju(f: File) {
    try {
      setKopija(procitajKopiju(await f.text()));
      setPoruka(null);
    } catch (e) {
      setKopija(null);
      setPoruka((e as Error).message, 'kopija');
    }
  }

  function izvezi() {
    const redovi = p.treninzi.flatMap((t) => p.serije.filter((s) => s.treningId === t.id).sort((a, b) => a.id! - b.id!).map((s) => ({
      datum: lokalnoVrijeme(t.datum), trening: t.danNaziv, vjezba: p.vjezbe.get(s.vjezbaId)?.naziv ?? s.vjezbaId,
      serija: s.redni, kg: s.kg, ponavljanja: s.ponavljanja, sekunde: s.sekunde, zagrijavanje: s.zagrijavanje, ocjena: s.ocjena
    })));
    spremiDatoteku(new Blob([izveziCsv(redovi)], { type: 'text/csv' }), `gorila-${new Date().toISOString().slice(0, 10)}.csv`);
  }

  return (
    <main className="ekran">
      <div className="red">
        <Natrag />
        <h1 style={{ fontSize: 24 }}>Postavke</h1>
      </div>

      <section className="kartica" id="plan">
        <h2 style={{ fontSize: 18 }}>Plan</h2>
        <Link to="/plan" className="popis-red" style={{ borderTop: 0 }}>
          <span className="stup" style={{ gap: 0 }}>
            <strong style={{ color: 'var(--primary)' }}>Pogledaj i uredi plan</strong>
            <span className="sporedno mali">{p.plan?.splitNaziv}{p.plan?.uredjen ? ' · tvoje izmjene' : ''}</span>
          </span>
          <Ikona ime="strelica" velicina={18} />
        </Link>
        <span className="sporedno mali">Cilj</span>
        <Cipovi oznaka="Cilj" opcije={CILJEVI} vrijednost={prof.cilj} onChange={(cilj) => plan({ cilj })} />
        <span className="sporedno mali">Trajanje treninga</span>
        <Cipovi oznaka="Trajanje" opcije={TRAJANJA.map((m) => [m, m === 75 ? '75+ min' : `${m} min`] as [number, string])} vrijednost={prof.trajanje} onChange={(trajanje) => plan({ trajanje })} />
        <span className="sporedno mali">Promjena cilja, trajanja, mjesta ili zglobova složi plan ispočetka. Povijest i rangovi ostaju.</span>
      </section>

      <section className="kartica" id="oprema">
        <h2 style={{ fontSize: 18 }}>Gdje treniraš i što te muči</h2>
        <span className="sporedno mali">Mjesta (može više). Plan je za najbolje opremljeno, a drugo biraš na početnom ekranu.</span>
        <Cipovi oznaka="Mjesta" opcije={MJESTA} vrijednost={mjesta} onChange={(m) => {
          const nova = mjesta.includes(m) ? mjesta.filter((x) => x !== m) : [...mjesta, m];
          if (nova.length) plan(glavnoIDrugo(nova));
        }} />
        {prof.oprema === 'teretana' && prof.drugoMjesto && (
          <label className="red" style={{ minHeight: 44 }}>
            <input type="checkbox" checked={!!prof.trupDoma} onChange={(e) => plan({ trupDoma: e.target.checked })} style={{ width: 20, height: 20 }} />
            <span>Trbuh i trup radim doma <span className="sporedno">(poseban kratki trening)</span></span>
          </label>
        )}
        <span className="sporedno mali" style={{ marginTop: 6 }}>Što te muči? Plan izbjegava vježbe koje to jako opterećuju, a kod ostalih dobiješ savjet u treningu.</span>
        <Cipovi oznaka="Što te muči" opcije={PROBLEMI} vrijednost={problemi} onChange={(z) => plan({ problemi: problemi.includes(z) ? problemi.filter((x) => x !== z) : [...problemi, z] })} />
        {skriveni.length > 0 && (
          <div className="red razmak">
            <span className="sporedno" style={{ fontSize: 14 }}>Sakriveni savjeti: {skriveni.length}</span>
            <button type="button" className="tekst-gumb" onClick={() => azurirajProfil({ skriveniSavjeti: [] })}>Prikaži opet</button>
          </div>
        )}
      </section>

      <section className="kartica" id="vjezbe">
        <h2 style={{ fontSize: 18 }}>Vježbe</h2>
        <span className="sporedno mali">Isključene ({prof.iskljuceneVjezbe.length})</span>
        {prof.iskljuceneVjezbe.length === 0 ? <span className="sporedno" style={{ fontSize: 14 }}>Nijedna. Vježbu isključiš na njenom detalju u Povijesti.</span> : (
          <ul className="popis">
            {prof.iskljuceneVjezbe.map((id) => (
              <li key={id} className="popis-red">
                <span>{p.vjezbe.get(id)?.naziv ?? id}</span>
                <button type="button" className="tekst-gumb" onClick={() => plan({ iskljuceneVjezbe: prof.iskljuceneVjezbe.filter((x) => x !== id) })}>Vrati</button>
              </li>
            ))}
          </ul>
        )}
        {zamijenjene.length > 0 && (
          <>
            <span className="sporedno mali" style={{ marginTop: 8 }}>Zamijenjene u planu ({zamijenjene.length})</span>
            <ul className="popis">
              {zamijenjene.map(([izvorna, nova]) => (
                <li key={izvorna} className="popis-red">
                  <span>{p.vjezbe.get(izvorna)?.naziv ?? izvorna} → {p.vjezbe.get(nova)?.naziv ?? nova}</span>
                  <button type="button" className="tekst-gumb" onClick={() => zamijeniUPlanu(nova, izvorna)}>Vrati</button>
                </li>
              ))}
            </ul>
          </>
        )}
        <span className="sporedno mali" style={{ marginTop: 8 }}>Vlastite ({p.vlastite.length})</span>
        {p.vlastite.length > 0 && (
          <ul className="popis">
            {p.vlastite.map((v) => (
              <li key={v.id} className="popis-red">
                <span className="stup" style={{ gap: 0 }}><span>{v.naziv}</span><span className="sporedno mali">{NAZIV_MISICA[misicVjezbe(v)]} · {TIPOVI.find((t) => t[0] === v.tip)?.[1]}</span></span>
                <button type="button" className="ikona-gumb" aria-label={`Obriši ${v.naziv}`} onClick={async () => {
                  setPoruka(await obrisiVlastituVjezbu(v.id) ? `${v.naziv} obrisana.` : `${v.naziv} se već koristi u treninzima pa ostaje, da povijest ne izgubi podatke.`, 'vjezbe');
                }}><Ikona ime="kanta" velicina={18} /></button>
              </li>
            ))}
          </ul>
        )}
        {porukaZa('vjezbe')}
        {nova ? (
          <NovaVjezba onOdustani={() => setNova(false)} onSpremljena={() => { setNova(false); setPoruka('Vježba dodana. Možeš je staviti u plan ili dodati u bilo koji trening.', 'vjezbe'); }} />
        ) : (
          <button type="button" className="gumb mekan" onClick={() => setNova(true)}><Ikona ime="plus" velicina={18} />Nova vježba</button>
        )}
      </section>

      <section className="kartica">
        <h2 style={{ fontSize: 18 }}>O tebi</h2>
        <label className="polje"><span>Ime</span><input value={ime} onChange={(e) => setIme(e.target.value.slice(0, 30))} /></label>
        <div className="mreza2">
          <label className="polje"><span>Godina rođenja</span><input inputMode="numeric" value={godina} onChange={(e) => setGodina(e.target.value.replace(/\D/g, '').slice(0, 4))} /></label>
          <label className="polje"><span>Visina (cm)</span><input inputMode="numeric" value={visina} onChange={(e) => setVisina(e.target.value.replace(/\D/g, '').slice(0, 3))} /></label>
        </div>
        {porukaZa('osnovno')}
        <button type="button" className="gumb" onClick={spremiOsnovno}>Spremi</button>
      </section>

      <section className="kartica">
        <h2 style={{ fontSize: 18 }}>Izgled i zvuk</h2>
        <Cipovi oznaka="Tema" opcije={TEME} vrijednost={prof.tema} onChange={(tema) => azurirajProfil({ tema })} />
        <label className="red razmak" style={{ minHeight: 48 }}>
          <span className="stup" style={{ gap: 0 }}><span>Sakrij kilažu</span><span className="sporedno mali">Prikazuje ••• umjesto broja na ekranu Tijelo</span></span>
          <input type="checkbox" checked={prof.sakrijKilazu} onChange={(e) => azurirajProfil({ sakrijKilazu: e.target.checked })} style={{ width: 22, height: 22 }} />
        </label>
        <label className="red razmak" style={{ minHeight: 48 }}>
          <span className="stup" style={{ gap: 0 }}><span>Zvuk kad istekne odmor</span><span className="sporedno mali">Dva kratka zvuka i vibracija (vibracija ne radi na iPhoneu)</span></span>
          <input type="checkbox" checked={prof.zvukOdmora !== false} onChange={(e) => azurirajProfil({ zvukOdmora: e.target.checked })} style={{ width: 22, height: 22 }} />
        </label>
      </section>

      <section className="kartica" id="podaci">
        <h2 style={{ fontSize: 18 }}>Sigurnosna kopija</h2>
        <span className="sporedno" style={{ fontSize: 14 }}>Sve je spremljeno samo na ovom uređaju. Kopija je jedna datoteka: spremi je na Drive ili pošalji sebi, i s njom vratiš sve na novom mobitelu.</span>
        <span className="sporedno mali">{prof.zadnjaKopija ? `Zadnja kopija: ${formatDatum(new Date(prof.zadnjaKopija))}` : 'Kopija još nije napravljena.'}</span>
        <button type="button" className="gumb glavni" onClick={kopiraj}>Napravi kopiju</button>
        <button type="button" className="gumb" onClick={() => datotekaKopije.current?.click()}>Vrati iz kopije</button>
        <input ref={datotekaKopije} type="file" accept=".json,application/json" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) ucitajKopiju(f); e.target.value = ''; }} />
        {kopija && (
          <div className="stup" style={{ gap: 8 }}>
            <span style={{ fontSize: 14 }}>
              Kopija od {formatDatum(new Date(kopija.napravljena))}: {mn((kopija.podaci.treninzi as Trening[]).filter((t) => t.zavrseno).length, 'trening', 'treninga', 'treninga')}.
              Zamijenit će sve što je sada na ovom uređaju.
            </span>
            <div className="red">
              <button type="button" className="gumb opasan" style={{ flex: 1 }} onClick={async () => { await vratiKopiju(kopija); location.assign('/'); }}>Vrati kopiju</button>
              <button type="button" className="gumb" onClick={() => setKopija(null)}>Odustani</button>
            </div>
          </div>
        )}
        {porukaZa('kopija')}
      </section>

      <section className="kartica">
        <h2 style={{ fontSize: 18 }}>Excel, Hevy i Strong</h2>
        <span className="sporedno" style={{ fontSize: 14 }}>Sve serije kao tablica za Excel. Za seljenje na novi mobitel koristi sigurnosnu kopiju.</span>
        <button type="button" className="gumb" disabled={p.treninzi.length === 0} onClick={izvezi}>Izvezi CSV</button>
        <span className="sporedno mali" style={{ marginTop: 8 }}>Uvoz povijesti iz Hevyja ili Stronga (Postavke → Izvoz podataka u toj aplikaciji)</span>
        <Cipovi oznaka="Jedinica u datoteci" opcije={[['kg', 'kg'], ['lbs', 'lbs']]} vrijednost={jedinica} onChange={setJedinica} />
        {porukaZa('podaci')}
        <input ref={datoteka} type="file" accept=".csv,text/csv" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) ucitajDatoteku(f); e.target.value = ''; }} />
        {uvoz ? (
          <div className="stup" style={{ gap: 8 }}>
            <span style={{ fontSize: 14 }}>{uvoz.izvor}: {mn(uvoz.treninzi.length, 'trening', 'treninga', 'treninga')}, {mn(uvoz.treninzi.reduce((a, t) => a + t.serije.length, 0), 'serija', 'serije', 'serija')}.</span>
            <div className="red">
              <button type="button" className="gumb glavni" style={{ flex: 1 }} disabled={uvozim} onClick={async () => {
                setUvozim(true);
                const r = await uvezi(uvoz);
                setUvozim(false);
                setUvoz(null);
                setPoruka(`Uvezeno: ${mn(r.treninga, 'trening', 'treninga', 'treninga')}, ${mn(r.serija, 'serija', 'serije', 'serija')}.${r.preskoceno ? ` Preskočeno jer već postoji: ${r.preskoceno}.` : ''}${r.nepoznate.length ? ` Kao vlastite vježbe dodano: ${r.nepoznate.slice(0, 6).join(', ')}${r.nepoznate.length > 6 ? '…' : ''}.` : ''}`, 'podaci');
              }}>Uvezi</button>
              <button type="button" className="gumb" onClick={() => setUvoz(null)}>Odustani</button>
            </div>
          </div>
        ) : (
          <button type="button" className="gumb" onClick={() => datoteka.current?.click()}><Ikona ime="uvoz" velicina={18} />Odaberi CSV</button>
        )}
      </section>

      <section className="kartica">
        <h2 style={{ fontSize: 18 }}>Kreni ispočetka</h2>
        <span className="sporedno" style={{ fontSize: 14 }}>Briše profil, sve treninge, mjerenja i značke s ovog uređaja. Ne može se vratiti.</span>
        <button type="button" className="gumb opasan" onClick={async () => {
          if (brisanje === 0) { setBrisanje(1); return; }
          await obrisiSve();
          location.assign('/');
        }}>{brisanje === 0 ? 'Obriši sve podatke' : 'Stvarno obriši sve'}</button>
      </section>
      <p className="sporedno mali" style={{ textAlign: 'center' }}>Od miša do gorile · podaci samo lokalno</p>

    </main>
  );
}
