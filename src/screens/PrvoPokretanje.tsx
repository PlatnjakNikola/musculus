import { useRef, useState } from 'react';
import { dodajMjerenje, spremiProfilIPlan, vratiKopiju } from '../akcije';
import { Ikona } from '../components/Ikona';
import { RankIcon } from '../components/RankIcon';
import { glavnoIDrugo, PROBLEMI } from '../data/vjezbe';
import { procitajKopiju } from '../lib/kopija';
import { SPLITOVI } from '../lib/plan';
import { RANGOVI } from '../lib/rang';
import type { Cilj, Oprema, Problem, Profil, Spol } from '../types';

interface Odgovori {
  ime: string;
  spol: Spol | null;
  godinaRodjenja: string;
  visina: string;
  kilaza: string;
  cilj: Cilj | null;
  splitId: string | null;
  trajanje: number | null;
  mjesta: Oprema[];
  trupDoma: boolean;
  stazPrijeMjeseci: number | null;
  problemi: Problem[];
}

const KORACI = 7;

/** Big tappable cards: one answer, or several when `vise` is set. */
function Izbor<T extends string | number>({ opcije, vrijednost, onChange, vise }: { opcije: { v: T; naziv: string; opis?: string }[]; vrijednost: T | T[] | null; onChange: (v: T) => void; vise?: boolean }) {
  const odabrana = (v: T) => (Array.isArray(vrijednost) ? vrijednost.includes(v) : vrijednost === v);
  return (
    <div className="stup" role={vise ? 'group' : 'radiogroup'}>
      {opcije.map((o) => (
        <button key={String(o.v)} type="button" role={vise ? 'checkbox' : 'radio'} aria-checked={odabrana(o.v)} onClick={() => onChange(o.v)}
          className="kartica uska" style={{ textAlign: 'left', borderColor: odabrana(o.v) ? 'var(--primary)' : undefined, boxShadow: odabrana(o.v) ? '0 0 0 3px var(--primary-soft)' : undefined, gap: 2 }}>
          <span style={{ fontWeight: 600, fontSize: 16 }}>{o.naziv}</span>
          {o.opis && <span className="sporedno">{o.opis}</span>}
        </button>
      ))}
    </div>
  );
}

const NAZIV_MJESTA: Record<Oprema, string> = { teretana: 'teretani', doma: 'doma', bez: 'bez opreme' };

export function PrvoPokretanje() {
  const [korak, setKorak] = useState(-1);
  const [o, setO] = useState<Odgovori>({ ime: '', spol: null, godinaRodjenja: '', visina: '', kilaza: '', cilj: null, splitId: null, trajanje: null, mjesta: [], trupDoma: false, stazPrijeMjeseci: null, problemi: [] });
  const [sprema, setSprema] = useState(false);
  const postavi = (p: Partial<Odgovori>) => setO((s) => ({ ...s, ...p }));
  const godina = new Date().getFullYear();

  const valjan: boolean[] = [
    !!o.spol && Number(o.godinaRodjenja) > godina - 100 && Number(o.godinaRodjenja) < godina - 10 && Number(o.visina) >= 120 && Number(o.visina) <= 230 && Number(o.kilaza.replace(',', '.')) >= 30 && Number(o.kilaza.replace(',', '.')) <= 250,
    !!o.cilj, !!o.splitId, !!o.trajanje, o.mjesta.length > 0, o.stazPrijeMjeseci !== null, true
  ];

  const mjesta = glavnoIDrugo(o.mjesta);
  // Core can only move home when the main place is the gym and there is a home to move it to.
  const mozeTrupDoma = mjesta.oprema === 'teretana' && !!mjesta.drugoMjesto;

  async function zavrsi() {
    setSprema(true);
    const profil: Profil = {
      id: 'ja', ime: o.ime.trim(), spol: o.spol!, godinaRodjenja: Number(o.godinaRodjenja), visina: Number(o.visina),
      cilj: o.cilj!, daniTjedno: SPLITOVI.find((s) => s.id === o.splitId)!.dani.length, trajanje: o.trajanje!, ...mjesta, ...(mozeTrupDoma && o.trupDoma ? { trupDoma: true } : {}),
      problemi: o.problemi, iskljuceneVjezbe: [], stazPrijeMjeseci: o.stazPrijeMjeseci!, tema: 'auto', sakrijKilazu: false,
      kreirano: new Date().toISOString()
    };
    await dodajMjerenje({ datum: new Date().toISOString(), kg: Number(o.kilaza.replace(',', '.')) });
    // The app opens on the proposed plan, to accept or change it before the first workout.
    history.replaceState(null, '', '/plan?prvi=1');
    await spremiProfilIPlan(profil, o.splitId!);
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
        <h1 style={{ fontSize: 36, lineHeight: 1.1 }}>Tvoj put od miša do gorile.</h1>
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
            { v: 'snaga', naziv: 'Snaga', opis: 'Dizati što više, rangovi rastu najbrže' },
            { v: 'misici', naziv: 'Mišići', opis: 'Veći i čvršći mišići, bolji oblik tijela' },
            { v: 'mrsavljenje', naziv: 'Mršavljenje', opis: 'Manje kila i više kondicije' },
            { v: 'zdravlje', naziv: 'Zdravlje i forma', opis: 'Jače tijelo bez boli i bolje držanje' }
          ]} />
        </>
      )}

      {korak === 2 && (
        <>
          <h1>Kako želiš trenirati?</h1>
          <p className="sporedno">Realno, ne idealno. Bolje 3 dana svaki tjedan nego 5 pa ništa. Na sljedećem ekranu vidiš svaki dan i možeš ga promijeniti.</p>
          <Izbor vrijednost={o.splitId} onChange={(splitId) => postavi({ splitId })} opcije={SPLITOVI.map((s) => ({ v: s.id, naziv: s.naziv, opis: s.opis }))} />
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
          <p className="sporedno">Označi sva mjesta. Može i teretana i doma.</p>
          <Izbor vise vrijednost={o.mjesta} onChange={(m) => postavi({ mjesta: o.mjesta.includes(m) ? o.mjesta.filter((x) => x !== m) : [...o.mjesta, m] })} opcije={[
            { v: 'teretana', naziv: 'U teretani', opis: 'Šipke, sprave, kabeli' },
            { v: 'doma', naziv: 'Doma s bučicama', opis: 'Bučice, kettlebell, roller' },
            { v: 'bez', naziv: 'Bez opreme', opis: 'Samo vlastita težina, doma ili vani' }
          ]} />
          {mjesta.drugoMjesto && (
            <p className="sporedno">Plan se slaže za {NAZIV_MJESTA[mjesta.oprema]}. Kad neki dan treniraš {NAZIV_MJESTA[mjesta.drugoMjesto]}, to odabereš na početnom ekranu i vježbe se prilagode.</p>
          )}
          {mozeTrupDoma && (
            <label className="kartica uska red" style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <input type="checkbox" checked={o.trupDoma} onChange={(e) => postavi({ trupDoma: e.target.checked })} style={{ width: 22, height: 22, flex: 'none' }} />
              <span className="stup" style={{ gap: 2 }}>
                <strong>Trbuh i trup radim doma</strong>
                <span className="sporedno">U teretani ide sve ostalo, a trup je poseban kratki trening doma, oko 10 minuta.</span>
              </span>
            </label>
          )}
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
          <p className="sporedno">Plan izbjegava vježbe koje to mjesto jako opterećuju. Kod onih koje ga malo opterećuju dobiješ kratak savjet kako ih raditi, a u treningu uvijek imaš gumb "Nešto boli?".</p>
          <div className="cipovi">
            {PROBLEMI.map(([z, n]) => (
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
