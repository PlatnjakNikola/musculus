import { useEffect, useMemo, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import {
  azurirajTrening, dodajVjezbuUTrening, obrisiSeriju, obrisiTrening, ocijeniSeriju, sakrijSavjet, spremiSeriju, zamijeniVjezbu, zavrsiTrening
} from '../akcije';
import { BiracVjezbe } from '../components/BiracVjezbe';
import { Ikona } from '../components/Ikona';
import { BOJA_RANGA, RankIcon } from '../components/RankIcon';
import { Sheet } from '../components/Sheet';
import { KATEGORIJE_NAZIVI, MJESTA, ZGLOBOVI } from '../data/vjezbe';
import { useJosUcitava, useStanje } from '../kontekst';
import { br, mn, OCJENA_NAZIV, opisSerije, parseBroj, formatVrijeme } from '../lib/format';
import { kontekstIz, zamjene } from '../lib/plan';
import { korak, prijedlog } from '../lib/progresija';
import { grupa, imaDrop, kilazaDropa, nakonSerije, napravljeno, sljedecaSerija } from '../lib/tok';
import { napomenaZaVjezbu } from '../lib/savjeti';
import { pripremiZvuk, zvukKrajaOdmora } from '../lib/zvuk';
import type { Ocjena, PlanVjezba, RangKategorija, Serija, Zglob } from '../types';

const RAZGIBAVANJE = ['Vrat: polagani krugovi', 'Ramena: krugovi naprijed i natrag', 'Laktovi i zapešća: krugovi', 'Kukovi: krugovi u stoju', 'Koljena: lagani krugovi i polučučnjevi', 'Gležnjevi: krugovi'];

function useSat(): number {
  const [t, setT] = useState(Date.now());
  useEffect(() => {
    const i = setInterval(() => setT(Date.now()), 1000);
    return () => clearInterval(i);
  }, []);
  return t;
}

/** Keeps the screen on during the workout. The browser drops the lock when the app goes to the background, so take it again on return. */
function useEkranUpaljen(): void {
  useEffect(() => {
    let lock: WakeLockSentinel | null = null;
    let gotovo = false;
    const uzmi = async () => {
      if (document.visibilityState !== 'visible' || !('wakeLock' in navigator)) return;
      try {
        lock = await navigator.wakeLock.request('screen');
        if (gotovo) void lock.release();
      } catch {
        // Battery saver or no support: the screen just follows the phone's own setting.
      }
    };
    void uzmi();
    document.addEventListener('visibilitychange', uzmi);
    return () => {
      gotovo = true;
      document.removeEventListener('visibilitychange', uzmi);
      void lock?.release().catch(() => undefined);
    };
  }, []);
}

/** What the inputs show, as typed. */
interface Unos { kg: string; rep: string; sek: string; pomoc: string }

const unosIz = (s?: { kg?: number; ponavljanja?: number; sekunde?: number; pomoc?: number } | null): Unos => ({
  kg: br(s?.kg, 2), rep: s?.ponavljanja ? String(s.ponavljanja) : '', sek: s?.sekunde ? String(s.sekunde) : '', pomoc: br(s?.pomoc, 2)
});

export function Trening() {
  const { p, pr } = useStanje();
  const navigate = useNavigate();
  const josUcitava = useJosUcitava();
  useEkranUpaljen();
  const t = p.aktivni;
  const sada = useSat();
  const [idx, setIdx] = useState(0);
  const [unos, setUnos] = useState<Unos>(unosIz());
  const [zag, setZag] = useState(false);
  const [uredi, setUredi] = useState<number | null>(null);
  const [zadnjaId, setZadnjaId] = useState<number | null>(null);
  const [odmorDo, setOdmorDo] = useState<number | null>(null);
  const [odmorUkupno, setOdmorUkupno] = useState(120);
  const [stoperica, setStoperica] = useState<number | null>(null);
  const [sheet, setSheet] = useState<'bol' | 'dodaj' | 'zamijeni' | 'zavrsi' | 'popis' | null>(null);
  const [bolZglob, setBolZglob] = useState<Zglob | null>(null);
  const [spremam, setSpremam] = useState(false);
  /** Sets added beyond the plan for the exercise on screen. */
  const [dodatne, setDodatne] = useState(0);

  const ove = useMemo(() => (t ? p.serije.filter((s) => s.treningId === t.id).sort((a, b) => a.id! - b.id!) : []), [p.serije, t]);
  const pv: PlanVjezba | undefined = t?.vjezbe[idx];
  const v = pv ? p.vjezbe.get(pv.vjezbaId) : undefined;
  const serijeVjezbe = pv ? ove.filter((s) => s.vjezbaId === pv.vjezbaId) : [];
  const radneVjezbe = serijeVjezbe.filter((s) => !s.zagrijavanje);
  const normalne = radneVjezbe.filter((s) => !s.drop);
  const dropovi = radneVjezbe.filter((s) => s.drop);
  const iduca = pv ? sljedecaSerija(pv, v, { radne: normalne.length, drop: dropovi.length }, dodatne) : null;

  /** Working sets from the last finished workout that had this exercise. */
  const prosli = useMemo(() => {
    if (!pv) return [] as Serija[];
    for (let i = p.treninzi.length - 1; i >= 0; i--) {
      const s = p.serije.filter((x) => x.treningId === p.treninzi[i].id && x.vjezbaId === pv.vjezbaId && !x.zagrijavanje);
      if (s.length) return s.sort((a, b) => a.id! - b.id!);
    }
    return [];
  }, [p.serije, p.treninzi, pv]);

  const prosliNormalne = prosli.filter((s) => !s.drop);
  const prosliDrop = prosli.filter((s) => s.drop);
  // Drop sets are lighter on purpose, so they never move the progression.
  const savjet = v && pv ? prijedlog(v, pv, prosliNormalne) : null;
  /** A new set starts from today's last working set, or from the suggestion based on last time. */
  const pocetniUnos = () => unosIz(normalne.at(-1) ?? savjet);

  // Moving to another exercise (or swapping it) starts fresh. The last set's rating stays offered.
  useEffect(() => {
    setUnos(pocetniUnos());
    setZag(false);
    setUredi(null);
    setStoperica(null);
    setDodatne(0);
  }, [t?.id, idx, pv?.vjezbaId]);

  const odmorPreostalo = odmorDo ? Math.min(odmorUkupno, Math.max(0, Math.ceil((odmorDo - sada) / 1000))) : null;
  const zvuk = p.profil.zvukOdmora !== false;
  useEffect(() => {
    if (odmorPreostalo === 0 && zvuk) zvukKrajaOdmora();
  }, [odmorPreostalo, zvuk]);

  if (!t) return josUcitava ? null : <Navigate to="/" replace />;
  const proteklo = Math.max(0, Math.floor((sada - new Date(t.datum).getTime()) / 1000));
  // A day moved to the second place swaps and adds with that place's equipment.
  const mjesto = t.mjesto ?? p.profil.oprema;
  const kontekst = kontekstIz(p.profil, p.vlastite, mjesto);
  const napomena = v && !p.profil.skriveniSavjeti?.includes(v.id) ? napomenaZaVjezbu(v, p.profil.problemi) : null;
  const kat = v && v.kategorija !== 'ostalo' ? pr.kategorije[v.kategorija as RangKategorija] : undefined;
  const sljedeca = t.vjezbe[idx + 1] ? p.vjezbe.get(t.vjezbe[idx + 1].vjezbaId) : undefined;
  const zadnjaVjezba = idx === t.vjezbe.length - 1;
  // Read from the real clock, not the last one-second tick, so a saved hold is never a second short.
  const sekundeStoperice = () => (stoperica ? Math.max(0, Math.round((Date.now() - stoperica) / 1000)) : 0);

  /** The typed set, or null while something is missing or impossible (a typo like 6250 kg never gets saved). */
  function procitaj(): Pick<Serija, 'kg' | 'ponavljanja' | 'sekunde' | 'pomoc'> | null {
    if (!v) return null;
    if (v.tip === 'vrijeme') {
      const sek = stoperica ? sekundeStoperice() : parseBroj(unos.sek);
      return sek && sek > 0 && sek <= 3600 ? { sekunde: Math.round(sek) } : null;
    }
    const rep = parseBroj(unos.rep);
    if (!rep || rep < 1 || rep > 100) return null;
    if (v.tip === 'ponavljanja') {
      // Help is optional: empty or 0 is a strict set. Saving undefined also clears help from an edited set.
      const pomoc = parseBroj(unos.pomoc) ?? 0;
      if (!v.pomoc || pomoc === 0) return { ponavljanja: rep, pomoc: undefined };
      return pomoc > 0 && pomoc <= 200 ? { ponavljanja: rep, pomoc } : null;
    }
    const kg = parseBroj(unos.kg);
    return kg && kg > 0 && kg <= 500 ? { kg, ponavljanja: rep } : null;
  }
  const valjano = procitaj() !== null;

  async function spremi() {
    const vrijednosti = procitaj();
    if (!pv || !v || !vrijednosti || spremam) return;
    // Sound has to be unlocked inside the tap itself, before anything is awaited.
    if (zvuk && !zag && !uredi) pripremiZvuk();
    setSpremam(true);
    const uredjena = ove.find((x) => x.id === uredi);
    const jeDrop = !uredjena && !zag && iduca === 'drop';
    const id = await spremiSeriju({
      id: uredjena?.id,
      treningId: t!.id!,
      vjezbaId: uredjena?.vjezbaId ?? pv.vjezbaId,
      redni: uredjena?.redni ?? Math.max(0, ...serijeVjezbe.map((s) => s.redni)) + 1,
      ...vrijednosti,
      zagrijavanje: zag,
      ...(jeDrop ? { drop: true } : {})
    });
    setSpremam(false);
    setStoperica(null);
    setUredi(null);
    // Warm-up is ticked per set: the next set is a working set again and starts from the plan, not the warm-up weight.
    setZag(false);
    if (zag) setUnos(pocetniUnos());
    else if (!uredjena) {
      setZadnjaId(id);
      // The live data lags a moment behind the save, so count this set in by hand.
      const sve = [...ove, { vjezbaId: pv.vjezbaId, zagrijavanje: false, drop: jeDrop } as Serija];
      const sljedeca = (j: number) => {
        const x = t!.vjezbe[j];
        return sljedecaSerija(x, p.vjezbe.get(x.vjezbaId), napravljeno(sve, x.vjezbaId), j === idx ? dodatne : 0);
      };
      const dalje = nakonSerije(t!.vjezbe, idx, sljedeca);
      if (dalje.odmor) {
        const odmor = (v.tip === 'kg' || v.pomoc) && v.standard ? 120 : 75;
        setOdmorUkupno(odmor);
        setOdmorDo(Date.now() + odmor * 1000);
      }
      if (dalje.idx === 'kraj') setSheet('zavrsi');
      else if (dalje.idx !== idx) setIdx(dalje.idx);
      else if (sljedeca(idx) === 'drop' && vrijednosti.kg) setUnos({ ...unos, kg: br(kilazaDropa(vrijednosti.kg, korak(v)), 2), rep: '' });
    }
  }

  /** The next exercise with sets left, or the finish when everything is done. */
  function dalje() {
    const ostaje = (j: number) => {
      const x = t!.vjezbe[j];
      return sljedecaSerija(x, p.vjezbe.get(x.vjezbaId), napravljeno(ove, x.vjezbaId)) !== null;
    };
    const j = [...t!.vjezbe.keys()].slice(idx + 1).find(ostaje) ?? [...t!.vjezbe.keys()].find(ostaje);
    if (j === undefined) setSheet('zavrsi');
    else setIdx(j);
  }

  function urediSeriju(s: Serija) {
    setUredi(s.id!);
    setUnos(unosIz(s));
    setZag(s.zagrijavanje);
    setStoperica(null);
  }

  function prekiniUredivanje() {
    setUredi(null);
    setUnos(pocetniUnos());
    setZag(false);
  }

  async function ocijeni(o: Ocjena) {
    if (!zadnjaId) return;
    const s = ove.find((x) => x.id === zadnjaId);
    await ocijeniSeriju(zadnjaId, s?.ocjena === o ? undefined : o);
  }

  async function zavrsi() {
    // The rewards that follow play a chime, and sound needs this tap to be allowed.
    pripremiZvuk();
    setSpremam(true);
    await zavrsiTrening(t!.id!);
    navigate(`/kraj/${t!.id}`, { replace: true });
  }

  async function obrisi() {
    await obrisiTrening(t!.id!);
    navigate('/', { replace: true });
  }

  const zadnja = zadnjaId ? ove.find((x) => x.id === zadnjaId) : undefined;
  const zadnjaOcjena = zadnja?.ocjena;
  const zadnjaDrugdje = zadnja && zadnja.vjezbaId !== pv?.vjezbaId ? p.vjezbe.get(zadnja.vjezbaId)?.naziv : undefined;
  const brojRedova = Math.max((pv?.serije ?? 0) + dodatne, normalne.length);
  const dropRedovi: (Serija | undefined)[] = [...dropovi, ...(iduca === 'drop' ? [undefined] : [])];
  const superserija = pv ? grupa(t.vjezbe, idx).filter((j) => j !== idx).map((j) => p.vjezbe.get(t.vjezbe[j].vjezbaId)?.naziv) : [];
  const sveGotovo = t.vjezbe.every((x) => sljedecaSerija(x, p.vjezbe.get(x.vjezbaId), napravljeno(ove, x.vjezbaId)) === null);
  const unosVidljiv = !!uredi || iduca !== null;
  const pripremaGotova = t.zagrijavanje && t.zglobovi;

  /** One row of the sets table: done (tap to edit), the one being typed, or a planned one still to come. */
  const redSerije = (s: Serija | undefined, prosla: Serija | undefined, oznaka: string, uredi_: string, cekaUnos: boolean) => {
    const aktivna = !s && cekaUnos && !uredi;
    return (
      <tr key={s?.id ?? `${oznaka}-novi`} className={aktivna || (s && s.id === uredi) ? 'aktivna' : ''}>
        <td style={{ fontWeight: aktivna ? 700 : 400, color: aktivna ? 'var(--text)' : 'var(--text2)' }}>{oznaka}</td>
        <td className="sporedno">{prosla ? opisSerije(prosla, v!, true) : '–'}</td>
        <td style={{ fontWeight: 600, color: aktivna ? 'var(--primary)' : undefined }}>
          {s ? (
            <button type="button" onClick={() => urediSeriju(s)} aria-label={uredi_} style={{ background: 'none', border: 0, padding: 0, fontWeight: 600, minHeight: 44 }}>
              {opisSerije(s, v!, true)}{s.ocjena && <span className="sporedno mali" style={{ fontWeight: 400 }}> · {OCJENA_NAZIV[s.ocjena]}</span>}
            </button>
          ) : aktivna ? (v!.tip === 'kg' ? `${unos.kg || '–'} × ${unos.rep || '–'}` : v!.tip === 'ponavljanja' ? `${unos.rep || '–'}${v!.pomoc && parseBroj(unos.pomoc) ? ` (pomoć ${unos.pomoc})` : ''}` : `${stoperica ? sekundeStoperice() : unos.sek || '–'} s`) : ''}
        </td>
        <td style={{ textAlign: 'right' }}>
          {s ? <span className="kvacica"><Ikona ime="kvacica" velicina={14} debljina={2.6} /></span>
            : <span style={{ display: 'inline-block', width: 28, height: 28, borderRadius: '50%', border: '2px solid var(--muted)' }} />}
        </td>
      </tr>
    );
  };

  return (
    <main className="ekran bez-nav" style={{ gap: 14 }}>
      <header className="red razmak">
        <button type="button" className="ikona-gumb" aria-label="Natrag na Danas, trening ostaje otvoren" onClick={() => navigate('/')}><Ikona ime="natrag" velicina={20} /></button>
        <div className="stup" style={{ alignItems: 'center', gap: 0 }}>
          <span style={{ fontWeight: 600, fontSize: 14 }}>{t.danNaziv}{t.mjesto && t.vrsta !== 'trup' ? ` · ${MJESTA.find(([m]) => m === t.mjesto)?.[1].toLowerCase()}` : ''}</span>
          <span className="sporedno tablicni" aria-label="Trajanje treninga">{formatVrijeme(proteklo)}</span>
        </div>
        <button type="button" className="gumb mali" onClick={() => setSheet('zavrsi')}>Završi</button>
      </header>

      {t.vjezbe.length > 0 && (
        <button type="button" onClick={() => setSheet('popis')} aria-label={`Vježba ${idx + 1} od ${t.vjezbe.length}, prikaži sve`}
          style={{ display: 'grid', gridTemplateColumns: `repeat(${t.vjezbe.length}, minmax(0, 1fr))`, gap: 4, background: 'none', border: 0, padding: '20px 0', margin: '-14px 0' }}>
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
              <span className="red" style={{ gap: 14 }}>
                {/* Machine taken, or just something else today: any exercise, and the sets go under it. */}
                <button type="button" className="tekst-gumb mali" onClick={() => setSheet('zamijeni')}>Zamijeni</button>
                <button type="button" className="tekst-gumb mali red" style={{ color: 'var(--reward)', gap: 4 }} onClick={() => { setBolZglob(null); setSheet('bol'); }}>
                  <Ikona ime="bol" velicina={18} />Nešto boli?
                </button>
              </span>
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
            {superserija.length > 0 && <span className="oznaka plava">Superserija s: {superserija.join(', ')}</span>}
            {imaDrop(pv, v) && <span className="sporedno" style={{ fontSize: 14 }}>Nakon zadnje serije ide drop serija: oko 20 % manje, do otkaza.</span>}
            {savjet && <p className="sporedno">{savjet.poruka}</p>}
          </section>

          {napomena && (
            <section className="kartica uska" role="note" style={{ gap: 4, borderColor: 'var(--reward)' }}>
              <strong className="red" style={{ gap: 6, fontSize: 14, color: 'var(--reward)' }}><Ikona ime="bol" velicina={16} />{napomena.naslov}</strong>
              <span style={{ fontSize: 14 }}>{napomena.tekst}</span>
              <button type="button" className="tekst-gumb mali" style={{ alignSelf: 'flex-start', color: 'var(--text2)' }} onClick={() => sakrijSavjet(v.id)}>Više ne prikazuj za ovu vježbu</button>
            </section>
          )}

          <table className="serije">
            <thead>
              <tr><th style={{ width: 52 }}>Serija</th><th>Prošli put</th><th>Danas</th><th style={{ width: 44 }}><span className="sr">Gotovo</span></th></tr>
            </thead>
            <tbody>
              {serijeVjezbe.filter((s) => s.zagrijavanje).map((s) => (
                <tr key={s.id}>
                  <td><span className="zag-oznaka">Z</span></td>
                  <td className="sporedno">–</td>
                  <td><button type="button" onClick={() => urediSeriju(s)} style={{ background: 'none', border: 0, padding: 0, color: 'var(--text2)', minHeight: 44 }}>{opisSerije(s, v, true)}</button></td>
                  <td style={{ textAlign: 'right' }}><span className="sporedno mali">zagr.</span></td>
                </tr>
              ))}
              {Array.from({ length: brojRedova }, (_, i) => redSerije(normalne[i], prosliNormalne[i], String(i + 1), `Uredi seriju ${i + 1}`, iduca === 'radna' && i === normalne.length))}
              {dropRedovi.map((x, i) => redSerije(x, prosliDrop[i], 'D', 'Uredi drop seriju', !x))}
            </tbody>
          </table>

          {zadnja && !uredi && (
            <div className="red" role="group" aria-label="Kako je bilo?" style={{ gap: 6, flexWrap: 'wrap' }}>
              <span className="sporedno" style={{ marginRight: 4 }}>Kako je bilo{zadnjaDrugdje ? ` (${zadnjaDrugdje})` : ''}?</span>
              {(['lako', 'taman', 'tesko'] as Ocjena[]).map((o) => (
                <button key={o} type="button" className="cip" aria-pressed={zadnjaOcjena === o} onClick={() => ocijeni(o)}>
                  {o === 'lako' ? 'Lako' : o === 'taman' ? 'Taman' : 'Teško'}
                </button>
              ))}
            </div>
          )}

          {!unosVidljiv && (
            <section className="kartica uska red" style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <span className="kvacica"><Ikona ime="kvacica" velicina={14} debljina={2.6} /></span>
              <span style={{ flex: 1 }}>Sve serije su gotove.</span>
              <button type="button" className="gumb mali" onClick={() => setDodatne(dodatne + 1)}><Ikona ime="plus" velicina={16} />Dodaj seriju</button>
            </section>
          )}

          {unosVidljiv && (<>
          <div style={{ display: 'grid', gridTemplateColumns: v.tip === 'kg' || v.pomoc ? 'repeat(2, minmax(0, 1fr))' : '1fr', gap: 12 }}>
            {v.tip === 'ponavljanja' && v.pomoc && (
              <label className="unos"><span>Pomoć (kg)</span>
                <input type="text" inputMode="decimal" enterKeyHint="next" autoComplete="off" value={unos.pomoc} placeholder="bez" onChange={(e) => setUnos({ ...unos, pomoc: e.target.value.replace(/[^0-9.,]/g, '').replace('.', ',').slice(0, 5) })} />
              </label>
            )}
            {v.tip === 'kg' && (
              <label className="unos"><span>Kilaža (kg{v.poRuci ? ', po bučici' : ''})</span>
                <input type="text" inputMode="decimal" enterKeyHint="next" autoComplete="off" value={unos.kg} placeholder="0" onChange={(e) => setUnos({ ...unos, kg: e.target.value.replace(/[^0-9.,]/g, '').replace('.', ',').slice(0, 6) })} />
              </label>
            )}
            {v.tip !== 'vrijeme' && (
              <label className="unos"><span>Ponavljanja</span>
                <input type="text" inputMode="numeric" enterKeyHint="done" autoComplete="off" value={unos.rep} placeholder="0" onChange={(e) => setUnos({ ...unos, rep: e.target.value.replace(/\D/g, '').slice(0, 3) })} onKeyDown={(e) => { if (e.key === 'Enter') spremi(); }} />
              </label>
            )}
            {v.tip === 'vrijeme' && (
              <div className="red" style={{ alignItems: 'stretch' }}>
                <label className="unos" style={{ flex: 1 }}><span>Sekunde</span>
                  <input type="text" inputMode="numeric" autoComplete="off" value={stoperica ? String(sekundeStoperice()) : unos.sek} readOnly={!!stoperica} placeholder="0" onChange={(e) => setUnos({ ...unos, sek: e.target.value.replace(/\D/g, '').slice(0, 4) })} />
                </label>
                <button type="button" className="gumb mekan" style={{ minWidth: 110 }} onClick={() => {
                  if (stoperica) { setUnos({ ...unos, sek: String(sekundeStoperice()) }); setStoperica(null); } else setStoperica(Date.now());
                }}>{stoperica ? 'Stani' : 'Štoperica'}</button>
              </div>
            )}
          </div>
          <div className="red razmak">
            {(iduca === 'radna' || uredi) ? (
              <label className="red" style={{ minHeight: 44 }}>
                <input type="checkbox" checked={zag} onChange={(e) => setZag(e.target.checked)} style={{ width: 20, height: 20 }} />
                <span>Zagrijavajuća serija <span className="sporedno">(ne ulazi u rang)</span></span>
              </label>
            ) : <span className="sporedno">Drop serija: lakše i do otkaza.</span>}
            {uredi && (
              <button type="button" className="tekst-gumb" style={{ color: 'var(--danger)' }} onClick={async () => { await obrisiSeriju(uredi); prekiniUredivanje(); }}>Obriši</button>
            )}
          </div>
          </>)}

          {odmorPreostalo !== null && !uredi && (
            <section className="kartica uska red" style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }} aria-live="polite">
              <span style={{ color: 'var(--primary)' }}><Ikona ime="stoperica" /></span>
              <div className="stup" style={{ flex: 1, gap: 6 }}>
                <span>{odmorPreostalo > 0 ? <><strong className="tablicni">{formatVrijeme(odmorPreostalo)}</strong> <span className="sporedno">odmora</span></> : <strong>Odmor gotov, idemo</strong>}</span>
                <div className="traka"><span style={{ width: `${odmorPreostalo > 0 ? (odmorPreostalo / odmorUkupno) * 100 : 0}%` }} /></div>
              </div>
              <button type="button" className="gumb mali" onClick={() => setOdmorDo(null)}>{odmorPreostalo > 0 ? 'Preskoči' : 'Zatvori'}</button>
            </section>
          )}

          <div className="red razmak">
            <button type="button" className="gumb mali" disabled={idx === 0} onClick={() => setIdx(idx - 1)}><Ikona ime="natrag" velicina={16} />Prethodna</button>
            {zadnjaVjezba
              ? <button type="button" className="gumb mali" onClick={() => setSheet('dodaj')}><Ikona ime="plus" velicina={16} />Dodaj vježbu</button>
              : <button type="button" className="gumb mali" onClick={() => setIdx(idx + 1)}>Sljedeća<Ikona ime="strelica" velicina={16} /></button>}
          </div>

        </>
      )}

      {v && (
        <div className="dno">
          {unosVidljiv ? (
            <button type="button" className="gumb glavni" disabled={!valjano || spremam} onClick={spremi}>
              {uredi ? 'Spremi promjenu' : zag ? 'Spremi zagrijavajuću seriju' : iduca === 'drop' ? 'Završi drop seriju' : 'Završi seriju'}
            </button>
          ) : (
            <button type="button" className="gumb glavni" onClick={dalje}>{sveGotovo ? 'Završi trening' : 'Sljedeća vježba'}</button>
          )}
          <span className="sporedno" style={{ textAlign: 'center' }}>
            {uredi ? <button type="button" className="tekst-gumb" onClick={prekiniUredivanje}>Odustani od uređivanja</button>
              : sljedeca ? `Sljedeće: ${sljedeca.naziv}` : 'Zadnja vježba. Nakon zadnje serije otvara se kraj treninga.'}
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
            const opcije = zamjene(v.id, kontekst, t.vjezbe.map((x) => x.vjezbaId), bolZglob).slice(0, 4);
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
                  <button type="button" className="popis-red" onClick={() => { setIdx(i); setSheet(null); }} aria-current={i === idx ? 'step' : undefined}>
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
        <BiracVjezbe naslov="Dodaj vježbu" oprema={mjesto} iskoristene={t.vjezbe.map((x) => x.vjezbaId)} onZatvori={() => setSheet(null)}
          onOdaberi={async (x) => { await dodajVjezbuUTrening(t, x.id, x.raspon); setIdx(t.vjezbe.length); setSheet(null); }} />
      )}

      {sheet === 'zamijeni' && v && (
        <BiracVjezbe naslov={`Umjesto: ${v.naziv}`} trenutna={v} oprema={mjesto} iskoristene={t.vjezbe.map((x) => x.vjezbaId)} onZatvori={() => setSheet(null)}
          onOdaberi={async (x) => { await zamijeniVjezbu(t, v.id, x.id); setSheet(null); }} />
      )}

      {sheet === 'zavrsi' && (
        <Sheet naslov="Završi trening?" onZatvori={() => setSheet(null)}>
          {ove.length === 0 ? (
            <>
              <p className="sporedno">Još nema nijedne serije. Možeš odustati, ništa se neće spremiti.</p>
              <button type="button" className="gumb opasan" onClick={obrisi}>Odustani od treninga</button>
            </>
          ) : (
            <>
              <p>{mn(ove.filter((s) => !s.zagrijavanje).length, 'radna serija', 'radne serije', 'radnih serija')} u {formatVrijeme(proteklo)}.</p>
              <label className="kartica uska red" style={{ flexDirection: 'row', alignItems: 'center', minHeight: 56 }}>
                <input type="checkbox" checked={t.istezanje} onChange={(e) => azurirajTrening(t.id!, { istezanje: e.target.checked })} style={{ width: 22, height: 22 }} />
                <span><strong>Istezanje 5 min</strong> <span className="sporedno">prednji dio kuka, stražnja loža, prsa</span></span>
              </label>
              <button type="button" className="gumb glavni" disabled={spremam} onClick={zavrsi}>Završi i pogledaj bodove</button>
              <button type="button" className="gumb opasan" onClick={() => { if (confirm('Obrisati cijeli trening sa svim serijama?')) obrisi(); }}>Obriši trening</button>
            </>
          )}
        </Sheet>
      )}
    </main>
  );
}
