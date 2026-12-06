import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { azurirajProfil, obrisiSve, obrisiVlastituVjezbu, spremiVlastituVjezbu, uvezi } from '../akcije';
import { Ikona } from '../components/Ikona';
import { KATEGORIJE_NAZIVI, OPREMA_NAZIVI } from '../data/vjezbe';
import { useStanje } from '../kontekst';
import { idVlastite, izveziCsv, uveziCsv, type RezultatUvoza } from '../lib/csv';
import { lokalnoVrijeme, mn } from '../lib/format';
import { SPLITOVI } from '../lib/plan';
import type { Cilj, Kategorija, Oprema, OpremaVjezbe, Tema, TipUnosa, Zglob } from '../types';

const CILJEVI: [Cilj, string][] = [['snaga', 'Snaga'], ['misici', 'Mišići'], ['mrsavljenje', 'Mršavljenje'], ['zdravlje', 'Zdravlje']];
const TRAJANJA = [30, 45, 60, 75];
const OPREME: [Oprema, string][] = [['teretana', 'Teretana'], ['doma', 'Doma s bučicama'], ['bez', 'Bez opreme']];
const ZGLOBOVI: [Zglob, string][] = [['koljeno', 'Koljena'], ['ledja', 'Leđa'], ['rame', 'Ramena'], ['lakat', 'Laktovi']];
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

function preuzmi(ime: string, sadrzaj: string, tip: string) {
  const url = URL.createObjectURL(new Blob([sadrzaj], { type: tip }));
  const a = document.createElement('a');
  a.href = url;
  a.download = ime;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function Postavke() {
  const { p } = useStanje();
  const navigate = useNavigate();
  const { hash } = useLocation();
  const prof = p.profil;
  const [ime, setIme] = useState(prof.ime);
  const [godina, setGodina] = useState(String(prof.godinaRodjenja));
  const [visina, setVisina] = useState(String(prof.visina));
  const [nova, setNova] = useState<{ naziv: string; kategorija: Kategorija; tip: TipUnosa; oprema: OpremaVjezbe } | null>(null);
  const [poruka, setPorukaStanje] = useState<{ gdje: string; tekst: string } | null>(null);
  const setPoruka = (tekst: string | null, gdje = 'vrh') => setPorukaStanje(tekst ? { gdje, tekst } : null);
  const Poruka = ({ gdje }: { gdje: string }) => (poruka?.gdje === gdje ? <p role="status" className="sporedno" style={{ fontSize: 14, color: 'var(--text)' }}>{poruka.tekst}</p> : null);
  const [jedinica, setJedinica] = useState<'kg' | 'lbs'>('kg');
  const [uvoz, setUvoz] = useState<RezultatUvoza | null>(null);
  const [brisanje, setBrisanje] = useState(0);
  const datoteka = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
  }, [hash]);

  const plan = (promjene: Parameters<typeof azurirajProfil>[0], splitId?: string) => azurirajProfil(promjene, true, splitId ?? (promjene.daniTjedno ? undefined : p.plan?.splitId));

  async function spremiOsnovno() {
    const g = Number(godina);
    const v = Number(visina);
    const ok = ime.trim() && g > 1920 && g <= new Date().getFullYear() - 10 && v >= 120 && v <= 230;
    if (!ok) { setPoruka('Provjeri ime, godinu rođenja i visinu.', 'osnovno'); return; }
    await azurirajProfil({ ime: ime.trim(), godinaRodjenja: g, visina: v });
    setPoruka('Spremljeno.', 'osnovno');
  }

  async function ucitajDatoteku(f: File) {
    setPoruka(null);
    const r = uveziCsv(await f.text(), jedinica);
    if (!r || r.treninzi.length === 0) { setPoruka('Ovo ne izgleda kao izvoz iz Hevyja ili Stronga.', 'podaci'); setUvoz(null); return; }
    setUvoz(r);
  }

  function izvezi() {
    const redovi = p.treninzi.flatMap((t) => p.serije.filter((s) => s.treningId === t.id).sort((a, b) => a.id! - b.id!).map((s) => ({
      datum: lokalnoVrijeme(t.datum), trening: t.danNaziv, vjezba: p.vjezbe.get(s.vjezbaId)?.naziv ?? s.vjezbaId,
      serija: s.redni, kg: s.kg, ponavljanja: s.ponavljanja, sekunde: s.sekunde, zagrijavanje: s.zagrijavanje, ocjena: s.ocjena
    })));
    preuzmi(`rangiraj-${new Date().toISOString().slice(0, 10)}.csv`, izveziCsv(redovi), 'text/csv;charset=utf-8');
  }

  return (
    <main className="ekran">
      <div className="red">
        <button type="button" className="ikona-gumb" aria-label="Natrag" onClick={() => navigate(-1)}><Ikona ime="natrag" velicina={20} /></button>
        <h1 style={{ fontSize: 24 }}>Postavke</h1>
      </div>

      <section className="kartica" id="plan">
        <h2 style={{ fontSize: 18 }}>Plan</h2>
        <span className="sporedno mali">Promjena odmah složi novi plan. Povijest i rangovi ostaju.</span>
        <ul className="stup" style={{ listStyle: 'none', margin: 0, padding: 0, gap: 8 }}>
          {SPLITOVI.map((s) => {
            const aktivan = p.plan?.splitId === s.id;
            return (
              <li key={s.id}>
                <button type="button" onClick={() => plan({ daniTjedno: s.dani.length }, s.id)} aria-pressed={aktivan}
                  style={{ width: '100%', textAlign: 'left', padding: '10px 14px', borderRadius: 12, border: `1.5px solid ${aktivan ? 'var(--primary)' : 'var(--border)'}`, background: aktivan ? 'var(--primary-soft)' : 'var(--surface)' }}>
                  <strong style={{ display: 'block', fontSize: 15 }}>{s.naziv}</strong>
                  <span className="sporedno mali">{s.opis}</span>
                </button>
              </li>
            );
          })}
        </ul>
        <span className="sporedno mali">Cilj</span>
        <Cipovi oznaka="Cilj" opcije={CILJEVI} vrijednost={prof.cilj} onChange={(cilj) => plan({ cilj })} />
        <span className="sporedno mali">Trajanje treninga</span>
        <Cipovi oznaka="Trajanje" opcije={TRAJANJA.map((m) => [m, m === 75 ? '75+ min' : `${m} min`] as [number, string])} vrijednost={prof.trajanje} onChange={(trajanje) => plan({ trajanje })} />
        {p.plan && (
          <details>
            <summary style={{ minHeight: 44, display: 'flex', alignItems: 'center', fontWeight: 600, color: 'var(--primary)' }}>Pogledaj vježbe u planu</summary>
            {p.plan.dani.map((d) => (
              <div key={d.naziv} className="stup" style={{ gap: 2, marginBottom: 10 }}>
                <strong style={{ fontSize: 14 }}>{d.naziv}</strong>
                <span className="sporedno mali">{d.vjezbe.map((v) => `${p.vjezbe.get(v.vjezbaId)?.naziv ?? v.vjezbaId} ${v.serije}×${v.repMin}–${v.repMax}`).join(' · ')}</span>
              </div>
            ))}
          </details>
        )}
      </section>

      <section className="kartica" id="oprema">
        <h2 style={{ fontSize: 18 }}>Oprema i zglobovi</h2>
        <Cipovi oznaka="Oprema" opcije={OPREME} vrijednost={prof.oprema} onChange={(oprema) => plan({ oprema })} />
        <span className="sporedno mali">Što te muči? Plan izbjegava vježbe koje to jako opterećuju.</span>
        <Cipovi oznaka="Problematični zglobovi" opcije={ZGLOBOVI} vrijednost={prof.problemi} onChange={(z) => plan({ problemi: prof.problemi.includes(z) ? prof.problemi.filter((x) => x !== z) : [...prof.problemi, z] })} />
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
        <span className="sporedno mali" style={{ marginTop: 8 }}>Vlastite ({p.vlastite.length})</span>
        {p.vlastite.length > 0 && (
          <ul className="popis">
            {p.vlastite.map((v) => (
              <li key={v.id} className="popis-red">
                <span className="stup" style={{ gap: 0 }}><span>{v.naziv}</span><span className="sporedno mali">{KATEGORIJE_NAZIVI[v.kategorija]} · {TIPOVI.find((t) => t[0] === v.tip)?.[1]}</span></span>
                <button type="button" className="ikona-gumb" aria-label={`Obriši ${v.naziv}`} onClick={async () => {
                  setPoruka(await obrisiVlastituVjezbu(v.id) ? `${v.naziv} obrisana.` : `${v.naziv} ima spremljene serije pa ostaje, da povijest ne izgubi podatke.`, 'vjezbe');
                }}><Ikona ime="kanta" velicina={18} /></button>
              </li>
            ))}
          </ul>
        )}
        <Poruka gdje="vjezbe" />
        {nova ? (
          <div className="stup" style={{ gap: 10 }}>
            <label className="polje"><span>Naziv</span><input value={nova.naziv} onChange={(e) => setNova({ ...nova, naziv: e.target.value.slice(0, 40) })} placeholder="npr. Sklekovi na prstenovima" /></label>
            <label className="polje"><span>Skupina</span>
              <select value={nova.kategorija} onChange={(e) => setNova({ ...nova, kategorija: e.target.value as Kategorija })}>
                {Object.entries(KATEGORIJE_NAZIVI).map(([k, n]) => <option key={k} value={k}>{n}</option>)}
              </select>
            </label>
            <label className="polje"><span>Što upisuješ</span>
              <select value={nova.tip} onChange={(e) => setNova({ ...nova, tip: e.target.value as TipUnosa })}>
                {TIPOVI.map(([k, n]) => <option key={k} value={k}>{n}</option>)}
              </select>
            </label>
            <label className="polje"><span>Oprema</span>
              <select value={nova.oprema} onChange={(e) => setNova({ ...nova, oprema: e.target.value as OpremaVjezbe })}>
                {Object.entries(OPREMA_NAZIVI).map(([k, n]) => <option key={k} value={k}>{n}</option>)}
              </select>
            </label>
            <span className="sporedno mali">Vlastite vježbe se prate i imaju graf, ali ne ulaze u rang, jer za njih nema poštene usporedbe.</span>
            <div className="red">
              <button type="button" className="gumb glavni" style={{ flex: 1 }} disabled={nova.naziv.trim().length < 2} onClick={async () => {
                const id = idVlastite(nova.naziv.trim());
                if (p.vjezbe.has(id)) { setPoruka('Vježba s tim nazivom već postoji.', 'vjezbe'); return; }
                await spremiVlastituVjezbu({ id, naziv: nova.naziv.trim(), kategorija: nova.kategorija, tip: nova.tip, oprema: nova.oprema, opterecuje: [], standard: null, faktor: 1, vlastita: true });
                setNova(null);
                setPoruka('Vježba dodana. Možeš je dodati u bilo koji trening.', 'vjezbe');
              }}>Spremi vježbu</button>
              <button type="button" className="gumb" onClick={() => setNova(null)}>Odustani</button>
            </div>
          </div>
        ) : (
          <button type="button" className="gumb mekan" onClick={() => setNova({ naziv: '', kategorija: 'ostalo', tip: 'kg', oprema: 'bucice' })}><Ikona ime="plus" velicina={18} />Nova vježba</button>
        )}
      </section>

      <section className="kartica">
        <h2 style={{ fontSize: 18 }}>O tebi</h2>
        <label className="polje"><span>Ime</span><input value={ime} onChange={(e) => setIme(e.target.value.slice(0, 30))} /></label>
        <div className="mreza2">
          <label className="polje"><span>Godina rođenja</span><input inputMode="numeric" value={godina} onChange={(e) => setGodina(e.target.value.replace(/\D/g, '').slice(0, 4))} /></label>
          <label className="polje"><span>Visina (cm)</span><input inputMode="numeric" value={visina} onChange={(e) => setVisina(e.target.value.replace(/\D/g, '').slice(0, 3))} /></label>
        </div>
        <Poruka gdje="osnovno" />
        <button type="button" className="gumb" onClick={spremiOsnovno}>Spremi</button>
      </section>

      <section className="kartica">
        <h2 style={{ fontSize: 18 }}>Izgled</h2>
        <Cipovi oznaka="Tema" opcije={TEME} vrijednost={prof.tema} onChange={(tema) => azurirajProfil({ tema })} />
        <label className="red razmak" style={{ minHeight: 48 }}>
          <span className="stup" style={{ gap: 0 }}><span>Sakrij kilažu</span><span className="sporedno mali">Prikazuje ••• umjesto broja na ekranu Tijelo</span></span>
          <input type="checkbox" checked={prof.sakrijKilazu} onChange={(e) => azurirajProfil({ sakrijKilazu: e.target.checked })} style={{ width: 22, height: 22 }} />
        </label>
      </section>

      <section className="kartica">
        <h2 style={{ fontSize: 18 }}>Podaci</h2>
        <span className="sporedno" style={{ fontSize: 14 }}>Sve je spremljeno samo na ovom uređaju. Izvezi CSV s vremena na vrijeme kao kopiju.</span>
        <button type="button" className="gumb" disabled={p.treninzi.length === 0} onClick={izvezi}>Izvezi CSV</button>
        <span className="sporedno mali" style={{ marginTop: 8 }}>Uvoz povijesti iz Hevyja ili Stronga (Postavke → Izvoz podataka u toj aplikaciji)</span>
        <Cipovi oznaka="Jedinica u datoteci" opcije={[['kg', 'kg'], ['lbs', 'lbs']]} vrijednost={jedinica} onChange={setJedinica} />
        <Poruka gdje="podaci" />
        <input ref={datoteka} type="file" accept=".csv,text/csv" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) ucitajDatoteku(f); e.target.value = ''; }} />
        {uvoz ? (
          <div className="stup" style={{ gap: 8 }}>
            <span style={{ fontSize: 14 }}>{uvoz.izvor}: {mn(uvoz.treninzi.length, 'trening', 'treninga', 'treninga')}, {mn(uvoz.treninzi.reduce((a, t) => a + t.serije.length, 0), 'serija', 'serije', 'serija')}.</span>
            <div className="red">
              <button type="button" className="gumb glavni" style={{ flex: 1 }} onClick={async () => {
                const r = await uvezi(uvoz);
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
      <p className="sporedno mali" style={{ textAlign: 'center' }}>Rangiraj · podaci samo lokalno</p>
    </main>
  );
}
