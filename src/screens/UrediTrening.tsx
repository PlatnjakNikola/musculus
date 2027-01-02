import { useMemo, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { ispraviTrening, upisiProsliTrening, type SerijaUnos } from '../akcije';
import { ImeVjezbe } from '../components/ImeVjezbe';
import { pitaj } from '../components/Potvrda';
import { BiracVjezbe } from '../components/BiracVjezbe';
import { Cipovi } from '../components/Cipovi';
import { Ikona } from '../components/Ikona';
import { Natrag, natrag } from '../components/Natrag';
import { Sheet } from '../components/Sheet';
import { useStanje } from '../kontekst';
import { misicVjezbe } from '../data/vjezbe';
import { useNatrag } from '../lib/android';
import { imaDaljinu, izMetara, jedinicaDaljine, krivaDaljina, sekundeKardija, uMetre } from '../lib/daljina';
import { br, imeIOprema, mn, opisSerije, parseBroj, trajanje, uMinutama } from '../lib/format';
import { nacinOcjene, poljaNapora } from '../lib/rpe';
import { NAJVISE_KG, NAJVISE_POMOCI, sumnjivaSerija, type Sumnja, type Vrijednosti } from '../lib/sumnja';
import { danasKljuc, dodajDane, formatDatum } from '../lib/vrijeme';
import { broj, jedinicaZa, procitajTezinu } from '../lib/jedinice';
import { DANA_ZA_NAKNADNO } from '../lib/xp';
import type { Ocjena, PlanVjezba, Serija, Vjezba } from '../types';
import { lokala } from '../lib/jezik';
import { prevedi } from '../lib/jezik';

/** One set as typed. An empty row is one not filled in yet; saving leaves it out. */
interface Red {
  kljuc: number; id?: number; kg: string; rep: string; sek: string; dalj: string; pomoc: string; napor: string; zagrijavanje: boolean; drop?: boolean; drugaSprava?: boolean;
  /** The saved numbers behind the text, so an untouched one stays exactly as it was. */
  bilo?: Vrijednosti;
}
interface Nacrt { vjezbaId: string; redovi: Red[] }

let brojac = 0;
const prazan = (): Red => ({ kljuc: ++brojac, kg: '', rep: '', sek: '', dalj: '', pomoc: '', napor: '', zagrijavanje: false });
/** The saved numbers as they read in the boxes. */
const uPolja = (s: Vrijednosti, v: Vjezba | undefined): Pick<Red, 'kg' | 'rep' | 'sek' | 'dalj' | 'pomoc'> => ({
  kg: broj(s.kg, jedinicaZa(v)), rep: s.ponavljanja ? String(s.ponavljanja) : '',
  sek: s.sekunde ? (uMinutama(v) ? br(s.sekunde / 60, 2) : String(s.sekunde)) : '', dalj: v ? izMetara(s.metara, v) : '', pomoc: broj(s.pomoc, jedinicaZa(v))
});
const naporTekst = (s: Serija) => (s.rir !== undefined ? `rir${s.rir}` : s.rpe !== undefined ? `rpe${s.rpe}` : s.ocjena ?? '');
const redIz = (s: Serija, v: Vjezba | undefined, novi = false): Red => ({
  kljuc: ++brojac, id: novi ? undefined : s.id, ...uPolja(s, v), bilo: { kg: s.kg, ponavljanja: s.ponavljanja, sekunde: s.sekunde, metara: s.metara, pomoc: s.pomoc }, napor: novi ? '' : naporTekst(s), zagrijavanje: s.zagrijavanje, drop: s.drop, drugaSprava: novi ? undefined : s.drugaSprava
});

/**
 * What a row says as a set, null while something is missing or impossible, 'prazan' when nothing is typed. A saved number
 * nobody touched is never in the way: history from another app has lunges without a weight and sets of 150 reps.
 * `ranije` are the exercise's sets so far, for weights that read the same in another unit.
 */
function procitaj(r: Red, v: Vjezba, ranije: Serija[] = []): Vrijednosti | null | 'prazan' {
  const staro = r.id !== undefined && r.bilo ? uPolja(r.bilo, v) : null;
  const isto = (polje: 'kg' | 'rep' | 'sek' | 'dalj' | 'pomoc') => staro?.[polje] === r[polje];
  if (isto('kg') && isto('rep') && isto('sek') && isto('dalj') && isto('pomoc')) return r.bilo!;
  if (v.tip === 'vrijeme') {
    const d = imaDaljinu(v) && r.dalj.trim() ? parseBroj(r.dalj) : undefined;
    if (imaDaljinu(v) && r.dalj.trim() && !d) return null;
    const metara = d ? uMetre(d, v, r.bilo?.metara) : undefined;
    if (!r.sek.trim()) return metara ? { sekunde: undefined, metara } : 'prazan';
    const n = parseBroj(r.sek);
    const sek = n === undefined ? 0 : isto('sek') ? r.bilo!.sekunde! : Math.round(uMinutama(v) ? n * 60 : n);
    return sek > 0 && sek <= (uMinutama(v) ? 6 * 3600 : 3600) && !krivaDaljina({ sekunde: sek, metara }, v) ? { sekunde: sek, metara } : null;
  }
  if (!r.rep.trim() && (v.tip !== 'kg' || !r.kg.trim())) return 'prazan';
  const rep = isto('rep') ? r.bilo!.ponavljanja : parseBroj(r.rep);
  if (!isto('rep') && (!rep || !Number.isInteger(rep) || rep < 1 || rep > 100)) return null;
  if (v.tip === 'ponavljanja') {
    if (!v.pomoc || !r.pomoc.trim()) return { ponavljanja: rep, pomoc: undefined };
    // Help that can't be read is never no help: that would be a strict rep, and a rank.
    const pomoc = procitajTezinu(parseBroj(r.pomoc), jedinicaZa(v), r.bilo?.pomoc, ranije.map((s) => s.pomoc));
    return pomoc !== undefined && pomoc >= 0 && pomoc <= NAJVISE_POMOCI ? { ponavljanja: rep, pomoc: pomoc || undefined } : null;
  }
  if (isto('kg')) return { kg: r.bilo!.kg, ponavljanja: rep };
  const kg = procitajTezinu(parseBroj(r.kg), jedinicaZa(v), r.bilo?.kg, ranije.map((s) => s.kg));
  return kg && kg > 0 && kg <= NAJVISE_KG ? { kg, ponavljanja: rep } : null;
}

const naporPolja = (t: string): Pick<Serija, 'ocjena' | 'rir' | 'rpe'> =>
  (!t ? { ocjena: undefined, rir: undefined, rpe: undefined } : t.startsWith('rir') ? poljaNapora({ rir: Number(t.slice(3)) }) : t.startsWith('rpe') ? poljaNapora({ rpe: Number(t.slice(3)) }) : poljaNapora({ ocjena: t as Ocjena }));

const NAPOR = {
  osjecaj: [['lako', prevedi('Easy')], ['taman', prevedi('Just right')], ['tesko', prevedi('Hard')]],
  rir: [0, 1, 2, 3, 4].map((n) => [`rir${n}`, `${n === 4 ? '4+' : n} RIR`]),
  rpe: [6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10].map((n) => [`rpe${n}`, `RPE ${n}`])
} as const;

const TRAJANJA = [30, 45, 60, 75, 90];

/**
 * The sets of a workout that is already over, as a form: to correct a finished one (/povijest/:id/uredi), or to write
 * down one nobody logged at the time (/povijest/novi). Nothing changes until Save.
 */
export function UrediTrening() {
  const { id } = useParams();
  const { p, pr } = useStanje();
  const navigate = useNavigate();
  const novi = id === undefined;
  const t = novi ? undefined : p.treninzi.find((x) => x.id === Number(id));
  const [nacrt, setNacrt] = useState<Nacrt[]>(() => {
    const serije = t ? p.serije.filter((s) => s.treningId === t.id).sort((a, b) => a.id! - b.id!) : [];
    return [...new Set(serije.map((s) => s.vjezbaId))].map((vid) => ({ vjezbaId: vid, redovi: serije.filter((s) => s.vjezbaId === vid).map((s) => redIz(s, p.vjezbe.get(vid))) }));
  });
  const [dirano, setDirano] = useState(false);
  const [bira, setBira] = useState(false);
  const [sprema, setSprema] = useState(false);
  const [provjera, setProvjera] = useState<{ v: Vjezba; s: Sumnja }[] | null>(null);
  // A forgotten workout also needs its day, length and name.
  const danas = danasKljuc();
  const [dan, setDan] = useState(() => {
    // From the calendar in History, for the day tapped there.
    const d = new URLSearchParams(location.search).get('dan') ?? '';
    return /^\d{4}-\d{2}-\d{2}$/.test(d) && d <= danasKljuc() ? d : danasKljuc(dodajDane(new Date(), -1));
  });
  /** How long it was, once it's said; until then the usual, or as long as the cardio when there is nothing else. */
  const [recenoMinuta, setMinuta] = useState<number | null>(null);
  const [planDan, setPlanDan] = useState<number | null>(null);
  const [zagrijan, setZagrijan] = useState(false);

  const odlazi = async () => { if (await pitaj({ naslov: prevedi('Leave without saving?'), tekst: novi ? prevedi('This workout is lost.') : prevedi('The workout stays as it was.'), da: prevedi('Leave'), ne: prevedi('Keep editing'), opasno: true })) natrag(navigate); };
  useNatrag(dirano && !bira && !provjera, () => void odlazi());

  /** The last time an exercise was done before this workout, for grey hints and "Same as last time". */
  const zadnjiPut = useMemo(() => {
    const doKad = t ? t.datum : `${dan}T23:59:59`;
    const m = new Map<string, Serija[]>();
    for (const x of p.treninzi) {
      if (x.id === t?.id || new Date(x.datum) >= new Date(doKad)) continue;
      const po = new Map<string, Serija[]>();
      for (const s of p.serije) if (s.treningId === x.id && !s.zagrijavanje && !s.drugaSprava) po.set(s.vjezbaId, [...(po.get(s.vjezbaId) ?? []), s]);
      for (const [k, v] of po) m.set(k, v.sort((a, b) => a.id! - b.id!));
    }
    return m;
  }, [p.treninzi, p.serije, t, dan]);

  if (!novi && !t) return <Navigate to="/povijest" replace />;

  const promijeni = (n: Nacrt[]) => { setNacrt(n); setDirano(true); };
  const mijenjajRed = (vid: string, kljuc: number, x: Partial<Red>) =>
    promijeni(nacrt.map((n) => (n.vjezbaId === vid ? { ...n, redovi: n.redovi.map((r) => (r.kljuc === kljuc ? { ...r, ...x } : r)) } : n)));
  const brisiRed = (vid: string, kljuc: number) =>
    promijeni(nacrt.map((n) => (n.vjezbaId === vid ? { ...n, redovi: n.redovi.filter((r) => r.kljuc !== kljuc) } : n)).filter((n) => n.redovi.length > 0));
  const dodajRed = (vid: string) =>
    promijeni(nacrt.map((n) => {
      if (n.vjezbaId !== vid) return n;
      const zadnji = [...n.redovi].reverse().find((r) => !r.zagrijavanje && !r.drop);
      return { ...n, redovi: [...n.redovi, zadnji ? { ...zadnji, id: undefined, kljuc: ++brojac, napor: '' } : prazan()] };
    }));
  const istoKaoZadnji = (vid: string) => {
    const v = p.vjezbe.get(vid);
    promijeni(nacrt.map((n) => (n.vjezbaId === vid ? { ...n, redovi: (zadnjiPut.get(vid) ?? []).map((s) => redIz(s, v, true)) } : n)));
  };

  /** Picking a plan day fills in its exercises with empty rows; the numbers are typed or taken from last time. */
  async function odaberiDan(i: number | null) {
    const upisano = nacrt.some((n) => n.redovi.some((r) => r.kg || r.rep || r.sek || r.dalj));
    if (upisano && !(await pitaj({ naslov: prevedi('Switch the day?'), tekst: prevedi('The sets you typed are lost.'), da: prevedi('Switch'), opasno: true }))) return;
    setPlanDan(i);
    const d = i === null ? undefined : p.plan?.dani[i];
    promijeni(d ? d.vjezbe.map((x) => ({ vjezbaId: x.vjezbaId, redovi: Array.from({ length: x.serije }, prazan) })) : []);
  }

  const redovi = nacrt.flatMap((n) => {
    const v = p.vjezbe.get(n.vjezbaId);
    const ranije = p.serije.filter((s) => s.vjezbaId === n.vjezbaId);
    return v ? n.redovi.map((r) => ({ v, r, s: procitaj(r, v, ranije) })) : [];
  });
  const krivi = redovi.filter((x) => x.s === null);
  // Rows left empty in a new workout are sets not done; an emptied old set has to be deleted on purpose.
  const prazniStari = redovi.filter((x) => x.s === 'prazan' && x.r.id);
  const puni = redovi.filter((x): x is typeof x & { s: Exclude<typeof x.s, null | 'prazan'> } => x.s !== null && x.s !== 'prazan');
  const radnih = puni.filter((x) => !x.r.zagrijavanje).length;
  const kardio = puni.filter((x) => misicVjezbe(x.v) === 'kardio');
  const kardioMin = Math.ceil(kardio.reduce((n, x) => n + sekundeKardija(x.s, x.v), 0) / 60);
  const uobicajeno = p.profil.trajanje >= 30 && p.profil.trajanje <= 90 ? p.profil.trajanje : 60;
  const minuta = Math.max(recenoMinuta ?? (kardio.length && kardio.length === puni.length ? 0 : uobicajeno), kardioMin);
  // Just after midnight an hour-long workout can't have been today: it would land on yesterday, maybe in last week.
  const prerano = dan === danas && Date.now() - new Date(`${dan}T00:00:00`).getTime() < minuta * 60_000;
  const krivDan = !novi ? null : !dan ? prevedi('Pick the day it was on.') : dan > danas ? prevedi('That day hasn\'t come yet.')
    : prerano ? prevedi('Today is less than {0} minutes old: pick yesterday.', minuta) : null;
  const spremno = radnih > 0 && krivi.length === 0 && prazniStari.length === 0 && !krivDan;

  async function spremi(provjereno = false) {
    if (!spremno || sprema) return;
    if (!provjereno) {
      // Only what was typed here: sets that were already saved like this aren't questioned again.
      const druge = p.serije.filter((s) => s.treningId !== t?.id);
      const stare = new Map(p.serije.filter((s) => s.treningId === t?.id).map((s) => [s.id, s]));
      const cudne = puni.flatMap(({ v, r, s }) => {
        const prije = r.id ? stare.get(r.id) : undefined;
        if (r.zagrijavanje || (prije && prije.kg === s.kg && prije.ponavljanja === s.ponavljanja && prije.sekunde === s.sekunde && prije.metara === s.metara)) return [];
        const x = sumnjivaSerija(v, s, druge, p.profil, pr.kilaza, r.drugaSprava);
        return x ? [{ v, s: x }] : [];
      });
      if (cudne.length) { setProvjera(cudne); return; }
    }
    setProvjera(null);
    setSprema(true);
    const serije: SerijaUnos[] = puni.map(({ v, r, s }) => ({
      ...(r.id ? { id: r.id } : {}), vjezbaId: v.id, kg: s.kg, ponavljanja: s.ponavljanja, sekunde: s.sekunde, metara: s.metara, pomoc: s.pomoc,
      ...naporPolja(r.napor), zagrijavanje: r.zagrijavanje, ...(r.drop ? { drop: true } : {}), ...(r.drugaSprava ? { drugaSprava: true } : {})
    }));
    if (t) {
      await ispraviTrening(t.id!, serije);
      natrag(navigate);
      return;
    }
    // Evening by default; today's can't end later than now.
    let pocetak = new Date(`${dan}T18:00:00`);
    if (pocetak.getTime() + minuta * 60_000 > Date.now()) pocetak = new Date(Date.now() - minuta * 60_000);
    const d = planDan === null ? undefined : p.plan?.dani[planDan];
    const vjezbe: PlanVjezba[] = d?.vjezbe ?? [];
    const noviId = await upisiProsliTrening({ pocetak, minuta, danNaziv: d?.naziv ?? prevedi('Free workout'), vjezbe, izPlana: !!d, zagrijan, serije });
    navigate(noviId ? `/povijest/${noviId}` : '/povijest', { replace: true });
  }

  // Not rated any more: only sets that already are keep the choice.
  const nacin = nacinOcjene(p.profil);
  const starije = novi && !!dan && (Date.now() - new Date(`${dan}T19:00:00`).getTime()) / 864e5 > DANA_ZA_NAKNADNO;

  return (
    <main className="ekran bez-nav" data-bez-osvjezavanja="">
      <div className="red" style={{ gap: 8 }}>
        <Natrag onKlik={dirano ? odlazi : undefined} />
        <h1>{novi ? prevedi('Add a past workout') : prevedi('Edit workout')}</h1>
      </div>
      {t ? <p className="sporedno">{prevedi('{0}, {1}. Points, ranks and PRs are worked out again.', t.danNaziv, formatDatum(new Date(t.datum), true))}</p> : (
        <section className="kartica" style={{ gap: 16 }}>
          <label className="polje"><span>{prevedi('When')}</span>
            <span className="datum-polje">
              <span aria-hidden="true">{dan ? new Date(`${dan}T12:00:00`).toLocaleDateString(lokala, { weekday: 'long', day: 'numeric', month: 'long', ...(dan.slice(0, 4) === danas.slice(0, 4) ? {} : { year: 'numeric' }) }) : prevedi('Pick a day')}</span>
              <Ikona ime="kalendar" velicina={20} />
              <input type="date" value={dan} max={danas} onChange={(e) => { setDan(e.target.value); setDirano(true); }} aria-invalid={!!krivDan} />
            </span>
          </label>
          <div className="stup" style={{ gap: 8 }}>
            <span className="sporedno mali">{TRAJANJA.includes(minuta) ? prevedi('How long (min)') : prevedi('How long: {0}, from the cardio below', trajanje(minuta))}</span>
            <Cipovi oznaka={prevedi('How long')} jedinica="min" opcije={TRAJANJA.map((m) => [m, String(m)] as [number, string])} vrijednost={minuta} onChange={setMinuta} />
          </div>
          <div className="stup" style={{ gap: 8 }}>
            <span className="sporedno mali">{prevedi('Which workout')}</span>
            <div className="cipovi">
              {p.plan?.dani.map((d, i) => <button key={i} type="button" className="cip" aria-pressed={planDan === i} onClick={() => odaberiDan(i)}>{d.naziv}</button>)}
              <button type="button" className="cip" aria-pressed={planDan === null} onClick={() => odaberiDan(null)}>{prevedi('Free workout')}</button>
            </div>
          </div>
          <label className="red" style={{ gap: 12, minHeight: 44 }}><input type="checkbox" checked={zagrijan} onChange={(e) => setZagrijan(e.target.checked)} />{prevedi('I warmed up, joints too')}</label>
          {!krivDan && <span className="sporedno mali">{starije
            ? prevedi('Older than {0} days: it goes into your history, ranks and PRs, but earns no XP.', DANA_ZA_NAKNADNO)
            : prevedi('Counts for that day like any other.')}</span>}
        </section>
      )}

      {nacrt.map((n) => {
        const v = p.vjezbe.get(n.vjezbaId);
        if (!v) return null;
        const prosli = zadnjiPut.get(v.id);
        const praznina = n.redovi.every((r) => procitaj(r, v) === 'prazan');
        let radna = 0;
        return (
          <section key={v.id} className="kartica" style={{ gap: 12 }} aria-label={v.naziv}>
            <div className="stup" style={{ gap: 0 }}>
              <h3 aria-level={2}><ImeVjezbe v={v} /></h3>
              {(prosli || imeIOprema(v)[1]) && <span className="sporedno mali">{[imeIOprema(v)[1], prosli && prevedi('Last time: {0}', prosli.map((s) => opisSerije(s, v, true)).join(' · '))].filter(Boolean).join(' · ')}</span>}
            </div>
            <div className="uredi-zaglavlje" aria-hidden="true">
              <span />{v.tip === 'kg' && <span>{jedinicaZa(v)}</span>}<span>{v.tip === 'vrijeme' ? (uMinutama(v) ? prevedi('Minutes') : prevedi('Seconds')) : prevedi('Reps')}</span>{imaDaljinu(v) && <span>{{ m: prevedi('Metres'), km: prevedi('Kilometres'), mi: prevedi('Miles') }[jedinicaDaljine(v)]}</span>}
              {v.tip === 'ponavljanja' && v.pomoc && <span>{prevedi('Help, {0}', jedinicaZa(v))}</span>}{v.tip !== 'vrijeme' && (nacin || n.redovi.some((r) => r.napor)) && <span>{prevedi('Effort')}</span>}<i />
            </div>
            <ol className="uredi-serije">
              {n.redovi.map((r) => {
                const s = procitaj(r, v);
                const lose = s === null || (s === 'prazan' && !!r.id);
                const oznaka = r.zagrijavanje ? 'W' : r.drop ? 'D' : String(++radna);
                const opis = prevedi('{0}, set {1}', v.naziv, oznaka);
                const siva = prosli?.[Math.min(prosli.length - 1, Math.max(0, radna - 1))];
                return (
                  <li key={r.kljuc} className={lose ? 'lose' : undefined}>
                    <span className="uredi-broj">{oznaka}</span>
                    {v.tip === 'kg' && <label><input type="text" inputMode="decimal" autoComplete="off" value={r.kg} placeholder={broj(siva?.kg, jedinicaZa(v)) || '0'} aria-label={prevedi('{0}: weight in {1}', opis, jedinicaZa(v))} onChange={(e) => mijenjajRed(v.id, r.kljuc, { kg: e.target.value })} /></label>}
                    {v.tip === 'vrijeme'
                      ? <label><input type="text" inputMode="decimal" autoComplete="off" value={r.sek} placeholder="0" aria-label={`${opis}: ${uMinutama(v) ? prevedi('minutes') : prevedi('seconds')}`} onChange={(e) => mijenjajRed(v.id, r.kljuc, { sek: e.target.value })} /></label>
                      : <label><input type="text" inputMode="numeric" autoComplete="off" value={r.rep} placeholder={siva?.ponavljanja ? String(siva.ponavljanja) : '0'} aria-label={prevedi('{0}: reps', opis)} onChange={(e) => mijenjajRed(v.id, r.kljuc, { rep: e.target.value })} /></label>}
                    {imaDaljinu(v) && <label><input type="text" inputMode="decimal" autoComplete="off" value={r.dalj} placeholder="–" aria-label={prevedi('{0}: distance in {1}', opis, jedinicaDaljine(v))} onChange={(e) => mijenjajRed(v.id, r.kljuc, { dalj: e.target.value })} /></label>}
                    {v.tip === 'ponavljanja' && v.pomoc && <label><input type="text" inputMode="decimal" autoComplete="off" value={r.pomoc} placeholder="0" aria-label={prevedi('{0}: {1} of help', opis, jedinicaZa(v))} onChange={(e) => mijenjajRed(v.id, r.kljuc, { pomoc: e.target.value })} /></label>}
                    {v.tip !== 'vrijeme' && (nacin || n.redovi.some((q) => q.napor)) && (r.zagrijavanje ? <span className="uredi-prazno" /> : (
                      <select value={r.napor} aria-label={prevedi('{0}: how hard', opis)} onChange={(e) => mijenjajRed(v.id, r.kljuc, { napor: e.target.value })}>
                        <option value="">–</option>
                        {NAPOR[nacin ?? 'osjecaj'].map(([k, ime]) => <option key={k} value={k}>{ime}</option>)}
                        {r.napor && !NAPOR[nacin ?? 'osjecaj'].some(([k]) => k === r.napor) && <option value={r.napor}>{r.napor.startsWith('rir') ? `${r.napor.slice(3)} RIR` : r.napor.startsWith('rpe') ? `RPE ${r.napor.slice(3)}` : r.napor}</option>}
                      </select>
                    ))}
                    <button type="button" className="uredi-brisi" aria-label={prevedi('Delete {0}', opis)} onClick={() => brisiRed(v.id, r.kljuc)}><Ikona ime="kanta" velicina={18} /></button>
                  </li>
                );
              })}
            </ol>
            <div className="red" style={{ gap: 8, flexWrap: 'wrap' }}>
              <button type="button" className="tekst-gumb mali red" style={{ gap: 4 }} onClick={() => dodajRed(v.id)}><Ikona ime="plus" velicina={16} />{prevedi('Add set')}</button>
              {prosli && praznina && <button type="button" className="tekst-gumb mali" onClick={() => istoKaoZadnji(v.id)}>{prevedi('Same as last time')}</button>}
            </div>
          </section>
        );
      })}

      <button type="button" className="gumb" onClick={() => setBira(true)}><Ikona ime="plus" velicina={18} />{prevedi('Add exercise')}</button>

      <div className="dno">
        {krivDan && <p role="alert" className="mali" style={{ color: 'var(--danger)' }}>{krivDan}</p>}
        {(krivi.length > 0 || prazniStari.length > 0) && <p role="alert" className="mali" style={{ color: 'var(--danger)' }}>{prevedi('{0} with something missing or impossible: fix or delete.', mn(krivi.length + prazniStari.length, 'set'))}</p>}
        {!novi && radnih === 0 && krivi.length === 0 && <p className="sporedno mali">{prevedi('No working sets left. To remove the whole workout, use Delete on its page.')}</p>}
        <button type="button" className="gumb glavni" disabled={!spremno || sprema || (!novi && !dirano)} onClick={() => void spremi()}>{!novi ? prevedi('Save changes') : !nacrt.length ? prevedi('Add an exercise first') : !radnih && !krivi.length ? prevedi('Type a set first') : prevedi('Save workout{0}', radnih ? ` · ${mn(radnih, 'set')}` : '')}</button>
      </div>

      {bira && (
        <BiracVjezbe naslov={prevedi('Add exercise')} oprema={p.profil.oprema} iskoristene={nacrt.map((n) => n.vjezbaId)} onZatvori={() => setBira(false)}
          onOdaberi={(v) => { setBira(false); promijeni([...nacrt, { vjezbaId: v.id, redovi: [prazan()] }]); }} />
      )}
      {provjera && (
        <Sheet naslov={provjera.length === 1 ? `${provjera[0].s.broj}?` : prevedi('Are these right?')} onZatvori={() => setProvjera(null)}>
          <ul className="stup" style={{ listStyle: 'none', margin: 0, padding: 0, gap: 12 }}>
            {provjera.map((x, i) => <li key={i}><strong>{x.v.naziv}: {x.s.broj}</strong><br /><span className="sporedno">{x.s.razlog}</span></li>)}
          </ul>
          <button type="button" className="gumb glavni" onClick={() => setProvjera(null)}>{prevedi('Fix it')}</button>
          <button type="button" className="tekst-gumb" style={{ alignSelf: 'center' }} onClick={() => void spremi(true)}>{prevedi('It\'s right, save it')}</button>
        </Sheet>
      )}
    </main>
  );
}
