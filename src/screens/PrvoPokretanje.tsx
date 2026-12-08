import { useRef, useState } from 'react';
import { dodajMjerenje, spremiProfilIPlan, vratiKopiju } from '../akcije';
import { Ikona } from '../components/Ikona';
import { RankIcon } from '../components/RankIcon';
import { ZGLOBOVI } from '../data/vjezbe';
import { procitajKopiju } from '../lib/kopija';
import { RANGOVI } from '../lib/rang';
import type { Cilj, Oprema, Profil, Spol, Zglob } from '../types';

interface Odgovori {
  ime: string;
  spol: Spol | null;
  godinaRodjenja: string;
  visina: string;
  kilaza: string;
  cilj: Cilj | null;
  daniTjedno: number | null;
  trajanje: number | null;
  oprema: Oprema | null;
  stazPrijeMjeseci: number | null;
  problemi: Zglob[];
}

const KORACI = 7;

function Izbor<T extends string | number>({ opcije, vrijednost, onChange }: { opcije: { v: T; naziv: string; opis?: string }[]; vrijednost: T | null; onChange: (v: T) => void }) {
  return (
    <div className="stup" role="radiogroup">
      {opcije.map((o) => (
        <button key={String(o.v)} type="button" role="radio" aria-checked={vrijednost === o.v} onClick={() => onChange(o.v)}
          className="kartica uska" style={{ textAlign: 'left', borderColor: vrijednost === o.v ? 'var(--primary)' : undefined, boxShadow: vrijednost === o.v ? '0 0 0 3px var(--primary-soft)' : undefined, gap: 2 }}>
          <span style={{ fontWeight: 600, fontSize: 16 }}>{o.naziv}</span>
          {o.opis && <span className="sporedno">{o.opis}</span>}
        </button>
      ))}
    </div>
  );
}

export function PrvoPokretanje() {
  const [korak, setKorak] = useState(-1);
  const [o, setO] = useState<Odgovori>({ ime: '', spol: null, godinaRodjenja: '', visina: '', kilaza: '', cilj: null, daniTjedno: null, trajanje: null, oprema: null, stazPrijeMjeseci: null, problemi: [] });
  const [sprema, setSprema] = useState(false);
  const postavi = (p: Partial<Odgovori>) => setO((s) => ({ ...s, ...p }));
  const godina = new Date().getFullYear();

  const valjan: boolean[] = [
    !!o.spol && Number(o.godinaRodjenja) > godina - 100 && Number(o.godinaRodjenja) < godina - 10 && Number(o.visina) >= 120 && Number(o.visina) <= 230 && Number(o.kilaza.replace(',', '.')) >= 30 && Number(o.kilaza.replace(',', '.')) <= 250,
    !!o.cilj, !!o.daniTjedno, !!o.trajanje, !!o.oprema, o.stazPrijeMjeseci !== null, true
  ];

  async function zavrsi() {
    setSprema(true);
    const profil: Profil = {
      id: 'ja', ime: o.ime.trim(), spol: o.spol!, godinaRodjenja: Number(o.godinaRodjenja), visina: Number(o.visina),
      cilj: o.cilj!, daniTjedno: o.daniTjedno!, trajanje: o.trajanje!, oprema: o.oprema!,
      problemi: o.problemi, iskljuceneVjezbe: [], stazPrijeMjeseci: o.stazPrijeMjeseci!, tema: 'auto', sakrijKilazu: false,
      kreirano: new Date().toISOString()
    };
    await dodajMjerenje({ datum: new Date().toISOString(), kg: Number(o.kilaza.replace(',', '.')) });
    await spremiProfilIPlan(profil);
  }

  const datotekaKopije = useRef<HTMLInputElement>(null);
  const [greskaKopije, setGreskaKopije] = useState<string | null>(null);

  if (korak === -1) {
    return (
      <main className="ekran" style={{ minHeight: '100dvh', justifyContent: 'center', gap: 24 }}>
        <div className="red" style={{ gap: 4 }}>
          {RANGOVI.map((r, i) => (
            <span key={r} className="pop" style={{ animationDelay: `${0.1 + i * 0.08}s` }}><RankIcon rang={r} size={42} /></span>
          ))}
        </div>
        <h1 style={{ fontSize: 40 }}>Rangiraj</h1>
        <p style={{ fontSize: 17, color: 'var(--text2)' }}>Treniraj, skupljaj bodove i penji se od Bronze do Championa. Rang se računa prema tvojoj kilaži, spolu i dobi, pa je pošten za svakoga.</p>
        <p className="sporedno">Sedam kratkih pitanja i dobiješ svoj plan. Svi podaci ostaju na ovom uređaju.</p>
        <button type="button" className="gumb glavni" onClick={() => setKorak(0)}>Kreni</button>
        {/* On a new phone the backup brings everything back, so there is nothing to answer. */}
        <button type="button" className="tekst-gumb" onClick={() => datotekaKopije.current?.click()}>Imaš sigurnosnu kopiju? Vrati je</button>
        <input ref={datotekaKopije} type="file" accept=".json,application/json" hidden onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (!f) return;
          try {
            await vratiKopiju(procitajKopiju(await f.text()));
          } catch (greska) {
            setGreskaKopije((greska as Error).message);
          }
        }} />
        {greskaKopije && <p role="alert" style={{ color: 'var(--danger)', fontSize: 14 }}>{greskaKopije}</p>}
      </main>
    );
  }

  const zadnji = korak === KORACI - 1;
  return (
    <main className="ekran bez-nav">
      <div className="red razmak">
        <button type="button" className="ikona-gumb" aria-label="Natrag" onClick={() => setKorak(korak - 1)}><Ikona ime="natrag" velicina={20} /></button>
        <span className="sporedno">{korak + 1} od {KORACI}</span>
      </div>
      <div className="traka" aria-hidden="true"><span style={{ width: `${((korak + 1) / KORACI) * 100}%` }} /></div>

      {korak === 0 && (
        <>
          <h1>Malo o tebi</h1>
          <p className="sporedno">Kilaža, spol i dob određuju koliko trebaš dići za koji rang.</p>
          <label className="polje"><span>Ime (nije obavezno)</span><input value={o.ime} onChange={(e) => postavi({ ime: e.target.value.slice(0, 30) })} autoComplete="given-name" /></label>
          <div className="polje">
            <span>Spol</span>
            <div className="cipovi">
              <button type="button" className="cip" aria-pressed={o.spol === 'm'} onClick={() => postavi({ spol: 'm' })}>Muško</button>
              <button type="button" className="cip" aria-pressed={o.spol === 'z'} onClick={() => postavi({ spol: 'z' })}>Žensko</button>
            </div>
          </div>
          <div className="mreza2">
            <label className="polje"><span>Godina rođenja</span><input inputMode="numeric" value={o.godinaRodjenja} onChange={(e) => postavi({ godinaRodjenja: e.target.value.replace(/\D/g, '').slice(0, 4) })} placeholder="1995" /></label>
            <label className="polje"><span>Visina (cm)</span><input inputMode="numeric" value={o.visina} onChange={(e) => postavi({ visina: e.target.value.replace(/\D/g, '').slice(0, 3) })} placeholder="180" /></label>
          </div>
          <label className="polje"><span>Kilaža (kg)</span><input inputMode="decimal" value={o.kilaza} onChange={(e) => postavi({ kilaza: e.target.value.replace(/[^0-9.,]/g, '').slice(0, 5) })} placeholder="80" /></label>
        </>
      )}

      {korak === 1 && (
        <>
          <h1>Što ti je cilj?</h1>
          <Izbor vrijednost={o.cilj} onChange={(cilj) => postavi({ cilj })} opcije={[
            { v: 'snaga', naziv: 'Snaga', opis: 'Manje ponavljanja, veće kilaže' },
            { v: 'misici', naziv: 'Mišići', opis: 'Srednji raspon, 6 do 12 ponavljanja' },
            { v: 'mrsavljenje', naziv: 'Mršavljenje', opis: 'Više ponavljanja, više kretanja' },
            { v: 'zdravlje', naziv: 'Zdravlje i forma', opis: 'Uravnoteženo, bez žurbe' }
          ]} />
        </>
      )}

      {korak === 2 && (
        <>
          <h1>Koliko dana tjedno?</h1>
          <p className="sporedno">Realno, ne idealno. Bolje 3 dana svaki tjedan nego 5 pa ništa.</p>
          <Izbor vrijednost={o.daniTjedno} onChange={(daniTjedno) => postavi({ daniTjedno })} opcije={[
            { v: 2, naziv: '2 dana', opis: 'Cijelo tijelo, A i B' },
            { v: 3, naziv: '3 dana', opis: 'Cijelo tijelo, A, B i C' },
            { v: 4, naziv: '4 dana', opis: 'Gornji i donji dio' },
            { v: 5, naziv: '5 dana', opis: 'Push, Pull, Noge + Gornji i Donji' },
            { v: 6, naziv: '6 dana', opis: 'Push, Pull, Noge dvaput' }
          ]} />
        </>
      )}

      {korak === 3 && (
        <>
          <h1>Koliko traje trening?</h1>
          <Izbor vrijednost={o.trajanje} onChange={(trajanje) => postavi({ trajanje })} opcije={[
            { v: 30, naziv: '30 minuta', opis: 'Do 3 vježbe i trup' },
            { v: 45, naziv: '45 minuta', opis: 'Do 4 vježbe i trup' },
            { v: 60, naziv: '60 minuta', opis: 'Do 5 vježbi i trup' },
            { v: 75, naziv: '75 minuta i više', opis: 'Do 6 vježbi i trup' }
          ]} />
        </>
      )}

      {korak === 4 && (
        <>
          <h1>Gdje treniraš?</h1>
          <Izbor vrijednost={o.oprema} onChange={(oprema) => postavi({ oprema })} opcije={[
            { v: 'teretana', naziv: 'U teretani', opis: 'Šipke, sprave, kabeli' },
            { v: 'doma', naziv: 'Doma s bučicama', opis: 'Bučice, kettlebell, roller' },
            { v: 'bez', naziv: 'Bez opreme', opis: 'Samo vlastita težina' }
          ]} />
        </>
      )}

      {korak === 5 && (
        <>
          <h1>Koliko već treniraš?</h1>
          <p className="sporedno">Godišnji trofej uspoređuje te s ljudima istog staža.</p>
          <Izbor vrijednost={o.stazPrijeMjeseci} onChange={(m) => postavi({ stazPrijeMjeseci: m })} opcije={[
            { v: 0, naziv: 'Tek počinjem' },
            { v: 6, naziv: 'Oko pola godine' },
            { v: 12, naziv: 'Oko godinu dana' },
            { v: 24, naziv: 'Dvije godine' },
            { v: 36, naziv: 'Tri godine i više' }
          ]} />
        </>
      )}

      {korak === 6 && (
        <>
          <h1>Nešto te muči?</h1>
          <p className="sporedno">Plan će izbjegavati vježbe koje to mjesto jako opterećuju, a u treningu uvijek imaš gumb "Nešto boli?".</p>
          <div className="cipovi">
            {ZGLOBOVI.map(([z, n]) => (
              <button key={z} type="button" className="cip" aria-pressed={o.problemi.includes(z)}
                onClick={() => postavi({ problemi: o.problemi.includes(z) ? o.problemi.filter((x) => x !== z) : [...o.problemi, z] })}>{n}</button>
            ))}
          </div>
          <p className="sporedno">Ako ništa ne odabereš, plan ide bez ograničenja. Kod jače boli javi se liječniku ili fizioterapeutu.</p>
        </>
      )}

      <div className="dno">
        <button type="button" className="gumb glavni" disabled={!valjan[korak] || sprema}
          onClick={() => (zadnji ? zavrsi() : setKorak(korak + 1))}>
          {zadnji ? 'Složi moj plan' : 'Dalje'}
        </button>
      </div>
    </main>
  );
}
