import { useEffect, useMemo, useRef, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import {
  azurirajTrening, dodajVjezbuUTrening, obrisiSeriju, ocijeniSeriju, odustaniOdTreninga, spremiSeriju, zamijeniVjezbu, zavrsiTrening
} from '../akcije';
import { Ikona } from '../components/Ikona';
import { BOJA_RANGA, RankIcon } from '../components/RankIcon';
import { Sheet } from '../components/Sheet';
import { dostupna, KATEGORIJE_NAZIVI } from '../data/vjezbe';
import { useStanje } from '../kontekst';
import { br, mn, OCJENA_NAZIV, parseBroj, sekundeUMinute } from '../lib/format';
import { zamjene } from '../lib/plan';
import { prijedlog } from '../lib/progresija';
import type { Ocjena, PlanVjezba, RangKategorija, Serija, Vjezba, Zglob } from '../types';

const ZGLOBOVI: [Zglob, string][] = [['koljeno', 'Koljeno'], ['ledja', 'Leđa'], ['rame', 'Rame'], ['lakat', 'Lakat']];
const RAZGIBAVANJE = ['Vrat: polagani krugovi', 'Ramena: krugovi naprijed i natrag', 'Laktovi i zapešća: krugovi', 'Kukovi: krugovi u stoju', 'Koljena: lagani krugovi i polučučnjevi', 'Gležnjevi: krugovi'];

function useSat(): number {
  const [t, setT] = useState(Date.now());
  useEffect(() => {
    const i = setInterval(() => setT(Date.now()), 1000);
    return () => clearInterval(i);
  }, []);
  return t;
}

function vrijednostTeksta(s: Pick<Serija, 'kg' | 'ponavljanja' | 'sekunde'>, v: Vjezba): string {
  if (v.tip === 'vrijeme') return `${s.sekunde ?? 0} s`;
  if (v.tip === 'ponavljanja') return `${s.ponavljanja ?? 0}`;
  return `${br(s.kg)} × ${s.ponavljanja ?? 0}`;
}

export function Trening() {
  const { p, pr } = useStanje();
  const navigate = useNavigate();
  const t = p.aktivni;
  const sada = useSat();
  const [idx, setIdx] = useState(0);
  const [kgT, setKgT] = useState('');
  const [repT, setRepT] = useState('');
  const [sekT, setSekT] = useState('');
  const [zag, setZag] = useState(false);
  const [uredi, setUredi] = useState<number | null>(null);
  const [zadnjaId, setZadnjaId] = useState<number | null>(null);
  const [odmorDo, setOdmorDo] = useState<number | null>(null);
  const [stoperica, setStoperica] = useState<number | null>(null);
  const [sheet, setSheet] = useState<'bol' | 'dodaj' | 'zavrsi' | 'popis' | null>(null);
  const [bolZglob, setBolZglob] = useState<Zglob | null>(null);
  const [trazi, setTrazi] = useState('');
  const [spremam, setSpremam] = useState(false);
  const pocetnoPostavljeno = useRef<string>('');
  // Right after Kreni the new workout may not have reached the live query yet, so wait a moment before giving up.
  const [strpljenje, setStrpljenje] = useState(true);
  useEffect(() => {
    const i = setTimeout(() => setStrpljenje(false), 1500);
    return () => clearTimeout(i);
  }, []);

  const ove = useMemo(() => (t ? p.serije.filter((s) => s.treningId === t.id).sort((a, b) => a.id! - b.id!) : []), [p.serije, t]);
  const pv: PlanVjezba | undefined = t?.vjezbe[idx];
  const v = pv ? p.vjezbe.get(pv.vjezbaId) : undefined;
  const serijeVjezbe = useMemo(() => (pv ? ove.filter((s) => s.vjezbaId === pv.vjezbaId) : []), [ove, pv]);
  const radneVjezbe = serijeVjezbe.filter((s) => !s.zagrijavanje);

  /** Working sets from the last finished workout that had this exercise. */
  const prosli = useMemo(() => {
    if (!pv) return [] as Serija[];
    for (let i = p.treninzi.length - 1; i >= 0; i--) {
      const s = p.serije.filter((x) => x.treningId === p.treninzi[i].id && x.vjezbaId === pv.vjezbaId && !x.zagrijavanje);
      if (s.length) return s.sort((a, b) => a.redni - b.redni);
    }
    return [];
  }, [p.serije, p.treninzi, pv]);

  const savjet = v && pv ? prijedlog(v, pv, prosli) : null;

  // Prefill the inputs with the suggestion, or with the last set done today.
  useEffect(() => {
    if (!v || !pv || !t) return;
    const kljuc = `${t.id}-${idx}-${pv.vjezbaId}-${radneVjezbe.length}-${uredi ?? ''}`;
    if (pocetnoPostavljeno.current === kljuc) return;
    pocetnoPostavljeno.current = kljuc;
    if (uredi) {
      const s = ove.find((x) => x.id === uredi);
      if (s) { setKgT(br(s.kg)); setRepT(s.ponavljanja ? String(s.ponavljanja) : ''); setSekT(s.sekunde ? String(s.sekunde) : ''); setZag(s.zagrijavanje); }
      return;
    }
    const zadnja = radneVjezbe[radneVjezbe.length - 1];
    setZag(false);
    if (zadnja) {
      setKgT(br(zadnja.kg)); setRepT(zadnja.ponavljanja ? String(zadnja.ponavljanja) : ''); setSekT(zadnja.sekunde ? String(zadnja.sekunde) : '');
    } else if (savjet) {
      setKgT(br(savjet.kg)); setRepT(savjet.ponavljanja ? String(savjet.ponavljanja) : ''); setSekT(savjet.sekunde ? String(savjet.sekunde) : '');
    }
  }, [v, pv, t, idx, radneVjezbe, uredi, ove, savjet]);

  // A short buzz when the rest is over.
  const [odmorUkupno, setOdmorUkupno] = useState(120);
  const odmorPreostalo = odmorDo ? Math.min(odmorUkupno, Math.max(0, Math.ceil((odmorDo - sada) / 1000))) : null;
  useEffect(() => {
    if (odmorPreostalo === 0) navigator.vibrate?.(300);
  }, [odmorPreostalo]);

  if (!t) return strpljenje ? null : <Navigate to="/" replace />;
  const proteklo = Math.max(0, Math.floor((sada - new Date(t.datum).getTime()) / 1000));
  const kontekst = { oprema: p.profil.oprema, problemi: p.profil.problemi, iskljucene: p.profil.iskljuceneVjezbe, vlastite: p.vlastite };
  const kat = v && v.kategorija !== 'ostalo' ? pr.kategorije[v.kategorija as RangKategorija] : undefined;
  const sljedeca = t.vjezbe[idx + 1] ? p.vjezbe.get(t.vjezbe[idx + 1].vjezbaId) : undefined;
  const zadnjaVjezba = idx === t.vjezbe.length - 1;

  const valjano = v && (v.tip === 'kg' ? (parseBroj(kgT) ?? 0) > 0 && (parseBroj(repT) ?? 0) > 0 : v.tip === 'ponavljanja' ? (parseBroj(repT) ?? 0) > 0 : (parseBroj(sekT) ?? 0) > 0);

  async function spremi() {
    if (!v || !pv || !valjano || spremam) return;
    setSpremam(true);
    const s = {
      id: uredi ?? undefined,
      treningId: t!.id!,
      vjezbaId: pv.vjezbaId,
      redni: uredi ? ove.find((x) => x.id === uredi)!.redni : serijeVjezbe.length + 1,
      kg: v.tip === 'kg' ? parseBroj(kgT) : undefined,
      ponavljanja: v.tip !== 'vrijeme' ? Math.round(parseBroj(repT) ?? 0) : undefined,
      sekunde: v.tip === 'vrijeme' ? Math.round(parseBroj(sekT) ?? 0) : undefined,
      zagrijavanje: zag
    };
    const id = await spremiSeriju(s);
    setSpremam(false);
    if (uredi) { setUredi(null); return; }
    if (!zag) {
      setZadnjaId(id);
      const odmor = v.tip === 'kg' && v.standard ? 120 : 75;
      setOdmorUkupno(odmor);
      setOdmorDo(Date.now() + odmor * 1000);
    }
    setStoperica(null);
  }

  async function ocijeni(o: Ocjena) {
    if (!zadnjaId) return;
    const s = ove.find((x) => x.id === zadnjaId);
    await ocijeniSeriju(zadnjaId, s?.ocjena === o ? undefined : o);
  }

  async function zavrsi() {
    await zavrsiTrening(p, t!.id!);
    navigate(`/kraj/${t!.id}`, { replace: true });
  }

  const zadnjaOcjena = zadnjaId ? ove.find((x) => x.id === zadnjaId)?.ocjena : undefined;
  const zadnjaUOvoj = zadnjaId && serijeVjezbe.some((s) => s.id === zadnjaId);
  const brojRedova = Math.max(pv?.serije ?? 0, radneVjezbe.length + (uredi ? 0 : 1));
  const stopericaSek = stoperica ? Math.floor((sada - stoperica) / 1000) : 0;
  const pripremaGotova = t.zagrijavanje && t.zglobovi;

  return (
    <main className="ekran bez-nav" style={{ gap: 14 }}>
      <header className="red razmak">
        <button type="button" className="ikona-gumb" aria-label="Natrag na Danas, trening ostaje otvoren" onClick={() => navigate('/')}><Ikona ime="natrag" velicina={20} /></button>
        <div className="stup" style={{ alignItems: 'center', gap: 0 }}>
          <span style={{ fontWeight: 600, fontSize: 14 }}>{t.danNaziv}</span>
          <span className="sporedno tablicni" aria-label="Trajanje treninga">{sekundeUMinute(proteklo)}</span>
        </div>
        <button type="button" className="gumb mali" onClick={() => setSheet('zavrsi')}>Završi</button>
      </header>

      {t.vjezbe.length > 0 && (
        <button type="button" onClick={() => setSheet('popis')} aria-label={`Vježba ${idx + 1} od ${t.vjezbe.length}, prikaži sve`}
          style={{ display: 'grid', gridTemplateColumns: `repeat(${t.vjezbe.length}, minmax(0, 1fr))`, gap: 4, background: 'none', border: 0, padding: '6px 0' }}>
          {t.vjezbe.map((x, i) => {
            const gotova = ove.some((s) => s.vjezbaId === x.vjezbaId && !s.zagrijavanje);
            return <span key={i} style={{ height: 4, borderRadius: 2, background: i === idx ? 'var(--primary)' : gotova ? 'var(--primary)' : 'var(--track)', opacity: i === idx || !gotova ? 1 : 0.45 }} />;
          })}
        </button>
      )}

      {!pripremaGotova && (
        <section className="kartica uska">
          <span className="oznaka plava">Prije prve serije</span>
          <label className="red" style={{ minHeight: 44 }}>
            <input type="checkbox" checked={t.zagrijavanje} onChange={(e) => azurirajTrening(t.id!, { zagrijavanje: e.target.checked })} style={{ width: 22, height: 22 }} />
            <span><strong>Zagrijavanje 5 min</strong> <span className="sporedno">bicikl, traka ili brzi hod</span></span>
          </label>
          <label className="red" style={{ minHeight: 44, alignItems: 'flex-start' }}>
            <input type="checkbox" checked={t.zglobovi} onChange={(e) => azurirajTrening(t.id!, { zglobovi: e.target.checked })} style={{ width: 22, height: 22, marginTop: 2 }} />
            <span className="stup" style={{ gap: 2 }}>
              <strong>Razgibavanje zglobova</strong>
              <span className="sporedno">{RAZGIBAVANJE.join(' · ')}</span>
            </span>
          </label>
          <span className="sporedno mali">Oboje zajedno donosi +20 XP.</span>
        </section>
      )}

      {!v || !pv ? (
        <section className="kartica prazno">
          <p>Još nema vježbi u ovom treningu.</p>
          <button type="button" className="gumb glavni" onClick={() => setSheet('dodaj')}><Ikona ime="plus" />Dodaj vježbu</button>
        </section>
      ) : (
        <>
          <section className="stup" style={{ gap: 6 }}>
            <div className="red razmak">
              <span className="sporedno">Vježba {idx + 1} od {t.vjezbe.length}</span>
              <button type="button" className="tekst-gumb mali red" style={{ color: 'var(--reward)', gap: 4 }} onClick={() => { setBolZglob(null); setSheet('bol'); }}>
                <Ikona ime="bol" velicina={18} />Nešto boli?
              </button>
            </div>
            <h1 style={{ fontSize: 28 }}>{v.naziv}</h1>
            <div className="red" style={{ flexWrap: 'wrap', fontSize: 14, color: 'var(--text2)' }}>
              <span>{pv.serije} serije · {v.tip === 'vrijeme' ? 'drži što dulje' : `${pv.repMin}–${pv.repMax} ponavljanja`}{v.poRuci ? ' · kg po bučici' : ''}</span>
              {kat && (
                <span className="red" style={{ gap: 4, padding: '2px 8px 2px 4px', borderRadius: 999, background: 'var(--chip)', color: BOJA_RANGA[kat.info.rang], fontSize: 12, fontWeight: 600 }}>
                  <RankIcon rang={kat.info.rang} size={18} />{KATEGORIJE_NAZIVI[kat.kategorija]} · {kat.info.naziv}
                </span>
              )}
            </div>
            {savjet && <p className="sporedno">{savjet.poruka}</p>}
          </section>

          <table className="serije">
            <thead>
              <tr><th style={{ width: 52 }}>Serija</th><th>Prošli put</th><th>Danas</th><th style={{ width: 44 }}><span className="sr">Gotovo</span></th></tr>
            </thead>
            <tbody>
              {serijeVjezbe.filter((s) => s.zagrijavanje).map((s) => (
                <tr key={s.id}>
                  <td><span className="zag-oznaka">Z</span></td>
                  <td className="sporedno">–</td>
                  <td><button type="button" onClick={() => setUredi(s.id!)} style={{ background: 'none', border: 0, padding: 0, color: 'var(--text2)', minHeight: 44 }}>{vrijednostTeksta(s, v)}</button></td>
                  <td style={{ textAlign: 'right' }}><span className="sporedno mali">zagr.</span></td>
                </tr>
              ))}
              {Array.from({ length: brojRedova }, (_, i) => {
                const s = radneVjezbe[i];
                const pr0 = prosli[i];
                const aktivna = !s && i === radneVjezbe.length && !uredi;
                return (
                  <tr key={i} className={aktivna || (s && s.id === uredi) ? 'aktivna' : ''}>
                    <td style={{ fontWeight: aktivna ? 700 : 400, color: aktivna ? 'var(--text)' : 'var(--text2)' }}>{i + 1}</td>
                    <td className="sporedno">{pr0 ? vrijednostTeksta(pr0, v) : '–'}</td>
                    <td style={{ fontWeight: 600, color: aktivna ? 'var(--primary)' : undefined }}>
                      {s ? (
                        <button type="button" onClick={() => setUredi(s.id!)} aria-label={`Uredi seriju ${i + 1}`} style={{ background: 'none', border: 0, padding: 0, fontWeight: 600, minHeight: 44 }}>
                          {vrijednostTeksta(s, v)}{s.ocjena && <span className="sporedno mali" style={{ fontWeight: 400 }}> · {OCJENA_NAZIV[s.ocjena]}</span>}
                        </button>
                      ) : aktivna ? (v.tip === 'kg' ? `${kgT || '–'} × ${repT || '–'}` : v.tip === 'ponavljanja' ? repT || '–' : `${sekT || '–'} s`) : ''}
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      {s ? <span className="kvacica"><Ikona ime="kvacica" velicina={14} debljina={2.6} /></span>
                        : <span style={{ display: 'inline-block', width: 28, height: 28, borderRadius: '50%', border: '2px solid var(--muted)' }} />}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          {zadnjaUOvoj && !uredi && (
            <div className="red" role="group" aria-label="Kako je bilo?" style={{ gap: 6 }}>
              <span className="sporedno" style={{ marginRight: 4 }}>Kako je bilo?</span>
              {(['lako', 'taman', 'tesko'] as Ocjena[]).map((o) => (
                <button key={o} type="button" className="cip" aria-pressed={zadnjaOcjena === o} onClick={() => ocijeni(o)} style={{ minHeight: 36 }}>
                  {o === 'lako' ? 'Lako' : o === 'taman' ? 'Taman' : 'Teško'}
                </button>
              ))}
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: v.tip === 'kg' ? 'repeat(2, minmax(0, 1fr))' : '1fr', gap: 12 }}>
            {v.tip === 'kg' && (
              <label className="unos"><span>Kilaža (kg{v.poRuci ? ', po bučici' : ''})</span>
                <input type="text" inputMode="decimal" enterKeyHint="next" autoComplete="off" value={kgT} placeholder="0" onChange={(e) => setKgT(e.target.value.replace(/[^0-9.,]/g, '').replace('.', ',').slice(0, 6))} />
              </label>
            )}
            {v.tip !== 'vrijeme' && (
              <label className="unos"><span>Ponavljanja</span>
                <input type="text" inputMode="numeric" enterKeyHint="done" autoComplete="off" value={repT} placeholder="0" onChange={(e) => setRepT(e.target.value.replace(/\D/g, '').slice(0, 3))} onKeyDown={(e) => { if (e.key === 'Enter') spremi(); }} />
              </label>
            )}
            {v.tip === 'vrijeme' && (
              <div className="red" style={{ alignItems: 'stretch' }}>
                <label className="unos" style={{ flex: 1 }}><span>Sekunde</span>
                  <input type="text" inputMode="numeric" autoComplete="off" value={stoperica ? String(stopericaSek) : sekT} placeholder="0" onChange={(e) => setSekT(e.target.value.replace(/\D/g, '').slice(0, 4))} />
                </label>
                <button type="button" className="gumb mekan" style={{ minWidth: 110 }} onClick={() => {
                  if (stoperica) { setSekT(String(stopericaSek)); setStoperica(null); } else setStoperica(Date.now());
                }}>{stoperica ? 'Stani' : 'Štoperica'}</button>
              </div>
            )}
          </div>
          <div className="red razmak">
            <label className="red" style={{ minHeight: 44 }}>
              <input type="checkbox" checked={zag} onChange={(e) => setZag(e.target.checked)} style={{ width: 20, height: 20 }} />
              <span>Zagrijavajuća serija <span className="sporedno">(ne ulazi u rang)</span></span>
            </label>
            {uredi && (
              <button type="button" className="tekst-gumb" style={{ color: 'var(--danger)' }} onClick={async () => { await obrisiSeriju(uredi); setUredi(null); }}>Obriši</button>
            )}
          </div>

          {odmorPreostalo !== null && !uredi && (
            <section className="kartica uska red" style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }} aria-live="polite">
              <span style={{ color: 'var(--primary)' }}><Ikona ime="stoperica" /></span>
              <div className="stup" style={{ flex: 1, gap: 6 }}>
                <span>{odmorPreostalo > 0 ? <><strong className="tablicni">{sekundeUMinute(odmorPreostalo)}</strong> <span className="sporedno">odmora</span></> : <strong>Odmor gotov, idemo</strong>}</span>
                <div className="traka"><span style={{ width: `${odmorPreostalo > 0 ? (odmorPreostalo / odmorUkupno) * 100 : 0}%` }} /></div>
              </div>
              <button type="button" className="gumb mali" onClick={() => setOdmorDo(null)}>{odmorPreostalo > 0 ? 'Preskoči' : 'Zatvori'}</button>
            </section>
          )}

          <div className="red razmak">
            <button type="button" className="gumb mali" disabled={idx === 0} onClick={() => { setIdx(idx - 1); setUredi(null); setZadnjaId(null); }}><Ikona ime="natrag" velicina={16} />Prethodna</button>
            {zadnjaVjezba
              ? <button type="button" className="gumb mali" onClick={() => setSheet('dodaj')}><Ikona ime="plus" velicina={16} />Dodaj vježbu</button>
              : <button type="button" className="gumb mali" onClick={() => { setIdx(idx + 1); setUredi(null); setZadnjaId(null); }}>Sljedeća<Ikona ime="strelica" velicina={16} /></button>}
          </div>

          {zadnjaVjezba && (
            <label className="kartica uska red" style={{ flexDirection: 'row', alignItems: 'center', minHeight: 56 }}>
              <input type="checkbox" checked={t.istezanje} onChange={(e) => azurirajTrening(t.id!, { istezanje: e.target.checked })} style={{ width: 22, height: 22 }} />
              <span><strong>Istezanje 5 min</strong> <span className="sporedno">na kraju, polako</span></span>
            </label>
          )}
        </>
      )}

      {v && (
        <div className="dno">
          <button type="button" className="gumb glavni" disabled={!valjano || spremam} onClick={spremi}>
            {uredi ? 'Spremi promjenu' : zag ? 'Spremi zagrijavajuću seriju' : 'Završi seriju'}
          </button>
          <span className="sporedno" style={{ textAlign: 'center' }}>
            {uredi ? <button type="button" className="tekst-gumb" onClick={() => setUredi(null)}>Odustani od uređivanja</button>
              : sljedeca ? `Sljedeće: ${sljedeca.naziv}` : 'Zadnja vježba. Kad završiš, stisni Završi gore.'}
          </span>
        </div>
      )}

      {sheet === 'bol' && v && (
        <Sheet naslov="Nešto boli?" onZatvori={() => setSheet(null)}>
          <p className="sporedno">Gdje boli? Zamijenit ćemo {v.naziv.toLowerCase()} vježbom iz iste skupine koja to mjesto manje opterećuje.</p>
          <div className="cipovi">
            {ZGLOBOVI.map(([z, n]) => <button key={z} type="button" className="cip" aria-pressed={bolZglob === z} onClick={() => setBolZglob(z)}>{n}</button>)}
          </div>
          {bolZglob && (() => {
            const opcije = zamjene(v.id, bolZglob, kontekst, t.vjezbe.map((x) => x.vjezbaId));
            const neOpterecuje = !v.opterecuje.includes(bolZglob);
            return opcije.length ? (<>
              {neOpterecuje && <p className="sporedno">{v.naziv} inače ne opterećuje to mjesto puno. Ako boli i ovdje, smanji kilažu ili preskoči vježbu.</p>}
              <ul className="popis kartica" style={{ padding: '4px 16px' }}>
                {opcije.map((o) => (
                  <li key={o.id}>
                    <button type="button" className="popis-red" onClick={async () => { await zamijeniVjezbu(t, v.id, o.id); setSheet(null); }}>
                      <span className="stup" style={{ gap: 0 }}><strong>{o.naziv}</strong><span className="sporedno mali">{o.standard ? 'Ulazi u rang' : 'Ne ulazi u rang'}</span></span>
                      <Ikona ime="strelica" velicina={18} />
                    </button>
                  </li>
                ))}
              </ul>
            </>) : <p className="sporedno">Za ovu opremu nema dobre zamjene. Preskoči vježbu danas.</p>;
          })()}
          <button type="button" className="gumb" onClick={() => { setSheet(null); if (!zadnjaVjezba) setIdx(idx + 1); }}>Preskoči ovu vježbu danas</button>
          <p className="sporedno mali">Ako bol ne prolazi ili je oštra, prekini trening i javi se liječniku ili fizioterapeutu.</p>
        </Sheet>
      )}

      {sheet === 'popis' && (
        <Sheet naslov="Vježbe u treningu" onZatvori={() => setSheet(null)}>
          <ul className="popis kartica" style={{ padding: '4px 16px' }}>
            {t.vjezbe.map((x, i) => {
              const gotove = ove.filter((s) => s.vjezbaId === x.vjezbaId && !s.zagrijavanje).length;
              return (
                <li key={i}>
                  <button type="button" className="popis-red" onClick={() => { setIdx(i); setUredi(null); setZadnjaId(null); setSheet(null); }} aria-current={i === idx ? 'step' : undefined}>
                    <span style={{ fontWeight: i === idx ? 700 : 500 }}>{p.vjezbe.get(x.vjezbaId)?.naziv ?? x.vjezbaId}</span>
                    <span className="sporedno">{gotove}/{x.serije}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          <button type="button" className="gumb" onClick={() => setSheet('dodaj')}><Ikona ime="plus" />Dodaj vježbu</button>
        </Sheet>
      )}

      {sheet === 'dodaj' && (
        <Sheet naslov="Dodaj vježbu" onZatvori={() => setSheet(null)}>
          <label className="polje"><span>Traži</span><input value={trazi} onChange={(e) => setTrazi(e.target.value)} placeholder="npr. veslanje" /></label>
          <ul className="popis kartica" style={{ padding: '4px 16px' }}>
            {[...p.vjezbe.values()]
              .filter((x) => dostupna(x, p.profil.oprema) && !p.profil.iskljuceneVjezbe.includes(x.id) && !t.vjezbe.some((y) => y.vjezbaId === x.id))
              .filter((x) => x.naziv.toLowerCase().includes(trazi.trim().toLowerCase()))
              .slice(0, 40)
              .map((x) => (
                <li key={x.id}>
                  <button type="button" className="popis-red" onClick={async () => { await dodajVjezbuUTrening(t, x.id); setIdx(t.vjezbe.length); setSheet(null); setTrazi(''); }}>
                    <span>{x.naziv}</span><span className="sporedno mali">{KATEGORIJE_NAZIVI[x.kategorija]}</span>
                  </button>
                </li>
              ))}
          </ul>
        </Sheet>
      )}

      {sheet === 'zavrsi' && (
        <Sheet naslov="Završi trening?" onZatvori={() => setSheet(null)}>
          {ove.length === 0 ? (
            <>
              <p className="sporedno">Još nema nijedne serije. Možeš odustati, ništa se neće spremiti.</p>
              <button type="button" className="gumb opasan" onClick={async () => { await odustaniOdTreninga(t.id!); navigate('/', { replace: true }); }}>Odustani od treninga</button>
            </>
          ) : (
            <>
              <p>{mn(ove.filter((s) => !s.zagrijavanje).length, 'radna serija', 'radne serije', 'radnih serija')} u {sekundeUMinute(proteklo)}.{!t.istezanje && ' Istezanje nije označeno.'}</p>
              <button type="button" className="gumb glavni" onClick={zavrsi}>Završi i pogledaj bodove</button>
              <button type="button" className="gumb opasan" onClick={async () => { if (confirm('Obrisati cijeli trening sa svim serijama?')) { await odustaniOdTreninga(t.id!); navigate('/', { replace: true }); } }}>Obriši trening</button>
            </>
          )}
        </Sheet>
      )}
    </main>
  );
}
