import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import {
  azurirajTrening, dodajVjezbuUTrening, obrisiSeriju, obrisiTrening, postaviMaks, promijeniSerije, sakrijSavjet, spremiBiljesku, spremiSeriju, zamijeniVjezbu, zavrsiTrening
} from '../akcije';
import { BiracVjezbe } from '../components/BiracVjezbe';
import { KakoSeRadi } from '../components/KakoSeRadi';
import { Ikona } from '../components/Ikona';
import { BOJA_RANGA, RankIcon } from '../components/RankIcon';
import { Sheet } from '../components/Sheet';
import { Ucitavanje } from '../components/Ucitavanje';
import { KATEGORIJE_NAZIVI, MJESTA, ZGLOBOVI } from '../data/vjezbe';
import { useJosUcitava, useStanje } from '../kontekst';
import { br, ciljVremena, mn, oznakaNapora, opisSerije, parseBroj, pocetneSerije, formatVrijeme, trajanjeSerije, uMinutama } from '../lib/format';
import { kontekstIz, zamjene } from '../lib/plan';
import { korak, prijedlog } from '../lib/progresija';
import { kilazaIzPostotka } from '../lib/faze';
import { jeSmith, ploceZaKilazu, sipkaZa } from '../lib/ploce';
import { procjena1RM } from '../lib/rang';
import { naporSerije, poljaNapora, RIR_OPCIJE, RPE_OPCIJE, type Napor } from '../lib/rpe';
import { grupa, imaDrop, kilazaDropa, nakonSerije, napravljeno, sljedecaSerija, zadaniOdmor } from '../lib/tok';
import { PREDLOZENO_RAZGIBAVANJE, PREDLOZENO_ZAGRIJAVANJE, zagrijavajuce, type ZagrijavajucaSerija } from '../lib/zagrijavanje';
import { napomenaZaVjezbu } from '../lib/savjeti';
import { pripremiZvuk, zvukKrajaOdmora } from '../lib/zvuk';
import type { Ocjena, PlanVjezba, RangKategorija, Serija, Zglob } from '../types';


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

/** Cardio shows minutes in the box, everything else seconds. */
const unosIz = (s?: { kg?: number; ponavljanja?: number; sekunde?: number; pomoc?: number } | null, minute = false): Unos => ({
  kg: br(s?.kg, 2), rep: s?.ponavljanja ? String(s.ponavljanja) : '', sek: s?.sekunde ? (minute ? br(s.sekunde / 60, 2) : String(s.sekunde)) : '', pomoc: br(s?.pomoc, 2)
});
/**
 * A new set starts with empty weight and reps: the suggestion (today's last set, the progression or a
 * percentage) only shows in grey, so every set is typed in on purpose. Assistance is a machine setting, so it carries over.
 */
const prazanUnos = (naslov: Unos): Unos => ({ kg: '', rep: '', sek: '', pomoc: naslov.pomoc });

export function Trening() {
  const { p, pr } = useStanje();
  const navigate = useNavigate();
  const josUcitava = useJosUcitava();
  useEkranUpaljen();
  const t = p.aktivni;
  const sada = useSat();
  const [idx, setIdx] = useState(0);
  const [unos, setUnos] = useState<Unos>(unosIz());
  const [naslov, setNaslov] = useState<Unos>(unosIz());
  const [zag, setZag] = useState(false);
  // Warm-up and mobility just ticked: the card shows it for a moment, then folds away.
  const [pripremaSkuplja, setPripremaSkuplja] = useState(false);
  const [uredi, setUredi] = useState<number | null>(null);
  // How hard the set was, picked with its weight and reps before it is saved.
  const [napor, setNapor] = useState<Napor | null>(null);
  const [odmorDo, setOdmorDo] = useState<number | null>(null);
  const [odmorUkupno, setOdmorUkupno] = useState(120);
  const [stoperica, setStoperica] = useState<number | null>(null);
  const [sheet, setSheet] = useState<'bol' | 'dodaj' | 'zamijeni' | 'zavrsi' | 'popis' | 'biljeska' | 'kako' | 'priprema' | null>(null);
  const [bolZglob, setBolZglob] = useState<Zglob | null>(null);
  const [spremam, setSpremam] = useState(false);
  /** Sets added beyond the plan for the exercise on screen. */
  /** Warm-up sets generated for this exercise, still to be done. */
  const [zagPlan, setZagPlan] = useState<ZagrijavajucaSerija[]>([]);
  const [mijenjamRM, setMijenjamRM] = useState(false);
  const [rmUnos, setRmUnos] = useState('');

  const ove = useMemo(() => (t ? p.serije.filter((s) => s.treningId === t.id).sort((a, b) => a.id! - b.id!) : []), [p.serije, t]);
  const pv: PlanVjezba | undefined = t?.vjezbe[idx];
  const v = pv ? p.vjezbe.get(pv.vjezbaId) : undefined;
  const minute = uMinutama(v);
  const unosZa = (x?: Parameters<typeof unosIz>[0]) => unosIz(x, minute);
  const serijeVjezbe = pv ? ove.filter((s) => s.vjezbaId === pv.vjezbaId) : [];
  const radneVjezbe = serijeVjezbe.filter((s) => !s.zagrijavanje);
  const normalne = radneVjezbe.filter((s) => !s.drop);
  const dropovi = radneVjezbe.filter((s) => s.drop);
  const iduca = pv ? sljedecaSerija(pv, v, { radne: normalne.length, drop: dropovi.length }) : null;

  /** The best estimated 1RM in the history of this exercise, for percentage work when none was entered. */
  const procjenaRM = useMemo(() => {
    if (!pv) return null;
    let najbolji = 0;
    for (const s of p.serije) {
      if (s.vjezbaId !== pv.vjezbaId || s.zagrijavanje || s.drop || !s.kg || !s.ponavljanja) continue;
      najbolji = Math.max(najbolji, procjena1RM(s.kg, s.ponavljanja) ?? 0);
    }
    return najbolji || null;
  }, [p.serije, pv]);
  const unesenRM = v ? p.profil.maksimumi?.[v.id] : undefined;
  const jedanRM = unesenRM ?? procjenaRM;
  const naPostotku = !!pv && v?.tip === 'kg' && (!!pv.setovi?.length || !!pv.posto);
  /** The plan's target for set i (0-based): weight from a percentage of 1RM, reps, and whether it is all-out. */
  const ciljReda = (i: number): { kg?: number; ponavljanja: number; amrap?: boolean } | null => {
    if (!pv || !v || v.tip !== 'kg') return null;
    const set = pv.setovi?.[i];
    const posto = set?.posto ?? pv.posto;
    if (!posto && !(pv.amrap && i === pv.serije - 1)) return null;
    return {
      kg: posto ? kilazaIzPostotka(posto, jedanRM, korak(v)) ?? undefined : undefined,
      ponavljanja: set?.ponavljanja ?? pv.repMin,
      amrap: set ? !!set.amrap : !!pv.amrap && i === pv.serije - 1
    };
  };

  /** Working sets from the last three finished workouts that had this exercise, newest first. */
  const prosliTreninzi = useMemo(() => {
    const r: Serija[][] = [];
    if (!pv) return r;
    for (let i = p.treninzi.length - 1; i >= 0 && r.length < 3; i--) {
      if (p.treninzi[i].id === t?.id) continue;
      const s = p.serije.filter((x) => x.treningId === p.treninzi[i].id && x.vjezbaId === pv.vjezbaId && !x.zagrijavanje);
      if (s.length) r.push(s.sort((a, b) => a.id! - b.id!));
    }
    return r;
  }, [p.serije, p.treninzi, pv, t?.id]);
  const prosli = prosliTreninzi[0] ?? [];

  const prosliNormalne = prosli.filter((s) => !s.drop);
  // What the progression looks at besides last time: the two workouts before it (a plateau) and the gap since (a break).
  const kontekstProgresije = useMemo(() => ({
    ranije: prosliTreninzi.slice(1).map((ss) => ss.filter((s) => !s.drop)),
    danaOdZadnjeg: prosli.length ? Math.floor((Date.now() - new Date(prosli[0].datum).getTime()) / 864e5) : undefined
  }), [prosliTreninzi, prosli]);
  const prosliDrop = prosli.filter((s) => s.drop);

  // First time with this workout: none of its exercises was ever done before.
  const prviPut = !!t && t.vjezbe.length > 0 && !p.serije.some((s) => s.treningId !== t.id && t.vjezbe.some((x) => x.vjezbaId === s.vjezbaId));
  // Drop sets are lighter on purpose, so they never move the progression.
  const savjet = v && pv ? prijedlog(v, pv, prosliNormalne, kontekstProgresije) : null;
  /** The suggestion for a new set: today's last working set, or the progression from last time. */
  const pocetniUnos = () => {
    const c = ciljReda(normalne.length);
    // A percentage gives the weight; an all-out set leaves the reps to be typed.
    if (c?.kg) return unosZa({ kg: c.kg, ponavljanja: c.amrap ? undefined : c.ponavljanja });
    return unosZa(normalne.at(-1) ?? savjet);
  };

  // Warm-up sets are never added on their own (often the muscles are already warm). Ticking "Warm-up set"
  // makes one by hand; "Add warm-up sets" works out a ramp from today's working weight, finished one tap at a time.
  const radnaKg = parseBroj(unos.kg) ?? parseBroj(naslov.kg) ?? ciljReda(0)?.kg ?? savjet?.kg;
  const sipkaVjezbe = v ? sipkaZa(v, p.profil) : null;
  const najlaksaKg = v ? sipkaVjezbe ?? korak(v) : 0;
  const zagRedovi = zagPlan;
  const naZagrijavanju = zagRedovi.length > 0 && !uredi && !zag;

  // Moving to another exercise (or swapping it) starts fresh.
  useEffect(() => {
    const n = pocetniUnos();
    setNaslov(n);
    setUnos(prazanUnos(n));
    setNapor(null);
    setUpravoId(null);
    setZag(false);
    setUredi(null);
    setStoperica(null);
    setZagPlan([]);
    setMijenjamRM(false);
  }, [t?.id, idx, pv?.vjezbaId]);

  // Which way the workout moved, so the next exercise slides in from that side.
  const prosliIdx = useRef(idx);
  const smjer = useRef<'naprijed' | 'natrag' | ''>('');
  if (prosliIdx.current !== idx) {
    smjer.current = idx > prosliIdx.current ? 'naprijed' : 'natrag';
    prosliIdx.current = idx;
  }
  // The set just saved, so its tick can pop once.
  const [upravoId, setUpravoId] = useState<number | null>(null);

  const odmorPreostalo = odmorDo ? Math.min(odmorUkupno, Math.max(0, Math.ceil((odmorDo - sada) / 1000))) : null;
  const zvuk = p.profil.zvukOdmora !== false;
  useEffect(() => {
    if (odmorPreostalo === 0 && zvuk) zvukKrajaOdmora();
  }, [odmorPreostalo, zvuk]);

  if (!t) return josUcitava ? <Ucitavanje /> : <Navigate to="/" replace />;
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
      const upisano = parseBroj(unos.sek);
      const sek = stoperica ? sekundeStoperice() : upisano !== undefined && minute ? upisano * 60 : upisano;
      return sek && sek > 0 && sek <= (minute ? 6 * 3600 : 3600) ? { sekunde: Math.round(sek) } : null;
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
  // Every new working or drop set is rated before it is saved: warm-up sets, timed holds and edits of old sets are not.
  const trebaNapor = !!v && v.tip !== 'vrijeme' && !zag && !uredi;
  const faliSamoNapor = procitaj() !== null && trebaNapor && !napor;
  const valjano = procitaj() !== null && !faliSamoNapor;

  async function spremi() {
    const vrijednosti = procitaj();
    if (!pv || !v || !vrijednosti || spremam) return;
    // Sound has to be unlocked inside the tap itself, before anything is awaited.
    if (zvuk && !zag && !uredi) pripremiZvuk();
    setSpremam(true);
    const uredjena = ove.find((x) => x.id === uredi);
    const jeDrop = !uredjena && !zag && iduca === 'drop';
    const spremljena = await spremiSeriju({
      id: uredjena?.id,
      treningId: t!.id!,
      vjezbaId: uredjena?.vjezbaId ?? pv.vjezbaId,
      redni: uredjena?.redni ?? Math.max(0, ...serijeVjezbe.map((s) => s.redni)) + 1,
      ...vrijednosti,
      ...(napor && !zag ? poljaNapora(napor) : {}),
      zagrijavanje: zag,
      ...(jeDrop ? { drop: true } : {})
    });
    setNapor(null);
    setSpremam(false);
    setStoperica(null);
    setUredi(null);
    // Warm-up is ticked per set: the next set is a working set again and starts from the plan, not the warm-up weight.
    setZag(false);
    // The next set starts blank; what was just done (or the plan's next step) shows in grey.
    const sljedeciNaslov = (n: Unos) => {
      setNaslov(n);
      setUnos(prazanUnos(n));
    };
    if (zag) sljedeciNaslov(pocetniUnos());
    else if (uredjena) sljedeciNaslov(naslov);
    else {
      sljedeciNaslov({ ...unosZa(vrijednosti), pomoc: unos.pomoc });
      setUpravoId(spremljena);
      // The live data lags a moment behind the save, so count this set in by hand.
      const sve = [...ove, { vjezbaId: pv.vjezbaId, zagrijavanje: false, drop: jeDrop } as Serija];
      const sljedeca = (j: number) => {
        const x = t!.vjezbe[j];
        return sljedecaSerija(x, p.vjezbe.get(x.vjezbaId), napravljeno(sve, x.vjezbaId));
      };
      const dalje = nakonSerije(t!.vjezbe, idx, sljedeca);
      if (dalje.odmor) {
        const odmor = pv.odmor ?? zadaniOdmor(v);
        setOdmorUkupno(odmor);
        setOdmorDo(Date.now() + odmor * 1000);
      } else {
        // Straight on (the next exercise of a superset, or the drop set): an older rest no longer applies.
        setOdmorDo(null);
      }
      if (dalje.idx === 'kraj') setSheet('zavrsi');
      else if (dalje.idx !== idx) setIdx(dalje.idx);
      else if (sljedeca(idx) === 'drop' && vrijednosti.kg) sljedeciNaslov({ ...unosZa(), kg: br(kilazaDropa(vrijednosti.kg, korak(v)), 2) });
      else {
        // The next set of a wave has its own weight and reps.
        const c = jeDrop ? null : ciljReda(normalne.length + 1);
        if (c?.kg) sljedeciNaslov(unosZa({ kg: c.kg, ponavljanja: c.amrap ? undefined : c.ponavljanja }));
      }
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
    setUnos(unosZa(s));
    setNapor(naporSerije(s));
    setZag(s.zagrijavanje);
    setStoperica(null);
  }

  function prekiniUredivanje() {
    setUredi(null);
    setUnos(prazanUnos(naslov));
    setNapor(null);
    setZag(false);
  }

  /** Saves one generated warm-up set as done. */
  async function odradiZagrijavanje(z: ZagrijavajucaSerija) {
    if (!pv || spremam) return;
    setSpremam(true);
    await spremiSeriju({ treningId: t!.id!, vjezbaId: pv.vjezbaId, redni: Math.max(0, ...serijeVjezbe.map((s) => s.redni)) + 1, kg: z.kg, ponavljanja: z.ponavljanja, zagrijavanje: true });
    setZagPlan((plan) => plan.filter((x) => x !== z));
    setSpremam(false);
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

  const brojRedova = Math.max(pv?.serije ?? 0, normalne.length);
  // Sets of this exercise today: one more when there's time and energy, one fewer when there isn't.
  const najmanjeSerija = Math.max(1, normalne.length);
  const promijeniBrojSerija = (promjena: number) => promijeniSerije(t!.id!, idx, promjena, najmanjeSerija);
  const dropRedovi: (Serija | undefined)[] = [...dropovi, ...(iduca === 'drop' ? [undefined] : [])];
  // Supersets are lettered A, B, C in the order they come; their exercises are A1, A2.
  const slovoSuperserije = (j: number) => {
    let n = 0;
    for (let k = 0; k <= j; k++) if (!t.vjezbe[k].uz && t.vjezbe[k + 1]?.uz) n++;
    return String.fromCharCode(64 + n);
  };
  const oznakaUSuperseriji = (j: number) => {
    const g = grupa(t.vjezbe, j);
    return g.length > 1 ? `${slovoSuperserije(g[0])}${g.indexOf(j) + 1}` : null;
  };
  const clanoviSuperserije = pv ? grupa(t.vjezbe, idx) : [];
  const sveGotovo = t.vjezbe.every((x) => sljedecaSerija(x, p.vjezbe.get(x.vjezbaId), napravljeno(ove, x.vjezbaId)) === null);
  const unosVidljiv = !!uredi || iduca !== null;
  const odmorVidljiv = odmorPreostalo !== null && !uredi;
  // Where this set leads, for the line under the main button: the same flow the save follows.
  const poslije = pv && iduca !== null && !uredi ? (() => {
    const sve = [...ove, { vjezbaId: pv.vjezbaId, zagrijavanje: false, drop: iduca === 'drop' } as Serija];
    const iducaZa = (j: number) => {
      const x = t.vjezbe[j];
      return sljedecaSerija(x, p.vjezbe.get(x.vjezbaId), napravljeno(sve, x.vjezbaId));
    };
    return { ...nakonSerije(t.vjezbe, idx, iducaZa), drop: iducaZa(idx) === 'drop' };
  })() : null;
  const opisPoslije = !poslije ? null
    : poslije.idx === 'kraj' ? 'Last set of the workout.'
    : poslije.idx === idx ? (poslije.drop ? 'Then the drop set, straight away.' : 'Then rest, and the next set.')
    : `Up next: ${oznakaUSuperseriji(poslije.idx) ? `${oznakaUSuperseriji(poslije.idx)} ` : ''}${p.vjezbe.get(t.vjezbe[poslije.idx].vjezbaId)?.naziv}${poslije.odmor ? ', after rest' : ', no rest'}`;
  const pripremaGotova = t.zagrijavanje && t.zglobovi;
  const zagrijavanjeOpis = p.profil.zagrijavanje || PREDLOZENO_ZAGRIJAVANJE;
  const razgibavanje = p.profil.razgibavanje?.length ? p.profil.razgibavanje : PREDLOZENO_RAZGIBAVANJE;
  // The question after a set follows how the user chose to rate sets.
  const pitanjeNapora = p.profil.ocjenjivanje === 'rir' ? 'How many reps in reserve?' : p.profil.ocjenjivanje === 'rpe' ? 'What RPE was that?' : 'How did it feel?';
  const traziNapor = p.profil.ocjenjivanje === 'rir' ? 'Pick reps in reserve' : p.profil.ocjenjivanje === 'rpe' ? 'Pick the RPE' : 'Pick how it felt';
  const jeNapor = (n: Napor) => !!napor && JSON.stringify(napor) === JSON.stringify(n);
  const birajNapor = (n: Napor) => setNapor(jeNapor(n) ? null : n);
  function oznaciPripremu(promjena: { zagrijavanje?: boolean; zglobovi?: boolean }) {
    const nakon = { zagrijavanje: t!.zagrijavanje, zglobovi: t!.zglobovi, ...promjena };
    if (nakon.zagrijavanje && nakon.zglobovi) {
      setPripremaSkuplja(true);
      setTimeout(() => setPripremaSkuplja(false), 1150);
    }
    azurirajTrening(t!.id!, promjena);
  }

  /** One row of the sets table: done (tap to edit), the one being typed, or a planned one still to come. */
  const redSerije = (s: Serija | undefined, prosla: Serija | undefined, oznaka: string, uredi_: string, cekaUnos: boolean, cilj?: { kg?: number; ponavljanja: number; amrap?: boolean } | null) => {
    const aktivna = !s && cekaUnos && !uredi;
    return (
      <tr key={s?.id ?? `${oznaka}-novi`} className={aktivna || (s && s.id === uredi) ? 'aktivna' : ''}>
        <td style={{ fontWeight: aktivna ? 700 : 400, color: aktivna ? 'var(--text)' : 'var(--text2)' }}>{oznaka}{cilj?.amrap ? '+' : ''}</td>
        <td className="sporedno">
          {/* Tapping last time's set copies it into today's inputs. */}
          {prosla && !s ? (
            <button type="button" onClick={() => { setUnos(unosZa(prosla)); setZag(false); }} aria-label={`Use last time: ${opisSerije(prosla, v!, true)}`}
              style={{ background: 'none', border: 0, padding: 0, color: 'inherit', minHeight: 44, textDecoration: 'underline dotted', textUnderlineOffset: 3 }}>{opisSerije(prosla, v!, true)}</button>
          ) : prosla ? opisSerije(prosla, v!, true) : '–'}
        </td>
        {/* Until something is typed, the row shows the suggestion as faintly as the empty boxes do. */}
        <td style={{ fontWeight: 600, color: !aktivna ? undefined : !s && !unos.kg && !unos.rep && !unos.sek && !stoperica ? 'color-mix(in srgb, var(--primary) 50%, transparent)' : 'var(--primary)' }}>
          {s ? (
            <button type="button" onClick={() => urediSeriju(s)} aria-label={uredi_} style={{ background: 'none', border: 0, padding: 0, fontWeight: 600, minHeight: 44 }}>
              {opisSerije(s, v!, true)}{oznakaNapora(s) && <span className="sporedno mali" style={{ fontWeight: 400 }}> · {oznakaNapora(s)}</span>}
            </button>
          ) : aktivna ? (v!.tip === 'kg' ? `${unos.kg || naslov.kg || '–'} × ${unos.rep || naslov.rep || (cilj?.amrap ? `${cilj.ponavljanja}+` : '–')}` : v!.tip === 'ponavljanja' ? `${unos.rep || naslov.rep || '–'}${v!.pomoc && parseBroj(unos.pomoc) ? ` (assist ${unos.pomoc})` : ''}` : stoperica ? trajanjeSerije(sekundeStoperice()) : `${unos.sek || naslov.sek || '–'} ${minute ? 'min' : 's'}`)
            : cilj ? <span className="sporedno" style={{ fontWeight: 400 }}>{cilj.kg ? `${br(cilj.kg, 2)} × ` : ''}{cilj.ponavljanja}{cilj.amrap ? '+' : ''}</span> : ''}
        </td>
        <td style={{ textAlign: 'right' }}>
          {s ? <span className={`kvacica${s.id === upravoId ? ' puls' : ''}`}><Ikona ime="kvacica" velicina={14} debljina={2.6} /></span>
            : <span style={{ display: 'inline-block', width: 28, height: 28, borderRadius: '50%', border: '2px solid var(--muted)' }} />}
        </td>
      </tr>
    );
  };

  return (
    <main className="ekran bez-nav" style={{ gap: 14, paddingBottom: 140 + (odmorVidljiv ? 110 : 0) + (clanoviSuperserije.length > 1 ? 50 : 0) }}>
      <header className="red razmak">
        <button type="button" className="ikona-gumb" aria-label="Back to Today, the workout stays open" onClick={() => navigate('/')}><Ikona ime="natrag" velicina={20} /></button>
        <div className="stup" style={{ alignItems: 'center', gap: 0 }}>
          <span style={{ fontWeight: 600, fontSize: 14 }}>{t.danNaziv}{t.mjesto && t.vrsta !== 'trup' ? ` · ${MJESTA.find(([m]) => m === t.mjesto)?.[1].toLowerCase()}` : ''}</span>
          <span className="sporedno tablicni" aria-label="Workout time">{formatVrijeme(proteklo)}</span>
        </div>
        <button type="button" className="gumb mali" onClick={() => setSheet('zavrsi')}>Finish</button>
      </header>

      {t.vjezbe.length > 0 && (
        <button type="button" onClick={() => setSheet('popis')} aria-label={`Exercise ${idx + 1} of ${t.vjezbe.length}, show all`}
          style={{ display: 'grid', gridTemplateColumns: `repeat(${t.vjezbe.length}, minmax(0, 1fr))`, gap: 4, background: 'none', border: 0, padding: '20px 0', margin: '-14px 0' }}>
          {t.vjezbe.map((x, i) => {
            const gotova = ove.some((s) => s.vjezbaId === x.vjezbaId && !s.zagrijavanje);
            const sa = t.vjezbe[i + 1]?.uz;
            return <span key={i} style={{ height: 4, borderRadius: 2, marginRight: sa ? -4 : 0, background: i === idx ? 'var(--primary)' : gotova ? 'var(--primary)' : x.uz || sa ? 'var(--ss)' : 'var(--track)', opacity: i === idx || !gotova ? (x.uz || sa) && i !== idx && !gotova ? 0.35 : 1 : 0.45 }} />;
          })}
        </button>
      )}

      {(!pripremaGotova || pripremaSkuplja) && (
        <section className={`kartica uska${pripremaGotova ? ' priprema-gotova' : ''}`}>
          <span className="oznaka plava">{pripremaGotova ? 'Warmed up. Let\'s go' : 'Before your first set'}</span>
          {([
            ['zagrijavanje', 'Warm-up', zagrijavanjeOpis],
            ['zglobovi', 'Joint mobility', `${razgibavanje.length} moves, tap to see them`]
          ] as const).map(([polje, naziv, opis]) => (
            <div key={polje} className="red priprema-red">
              <input type="checkbox" aria-label={`${naziv} done`} checked={t[polje]} onChange={(e) => oznaciPripremu(polje === 'zagrijavanje' ? { zagrijavanje: e.target.checked } : { zglobovi: e.target.checked })} />
              <button type="button" className="priprema-otvori" onClick={() => setSheet('priprema')}>
                <span className="stup" style={{ gap: 1, minWidth: 0 }}>
                  <strong>{naziv}</strong>
                  <span className="sporedno mali" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{opis}</span>
                </span>
                <Ikona ime="strelica" velicina={18} />
              </button>
            </div>
          ))}
          <span className="sporedno mali">Both together earn +20 XP.</span>
        </section>
      )}

      {prviPut && ove.every((s) => s.zagrijavanje) && (
        <section className="kartica uska" style={{ gap: 6 }}>
          <span className="oznaka plava">First time with this workout</span>
          <span style={{ fontSize: 15 }}>
            Type in every weight yourself today: pick one you can lift with clean form for the reps shown. From the next time on, the app fills in the weights for you and raises them when you are ready.
          </span>
        </section>
      )}

      {!v || !pv ? (
        <section className="kartica prazno">
          <p>No exercises in this workout yet.</p>
          <button type="button" className="gumb glavni" onClick={() => setSheet('dodaj')}><Ikona ime="plus" />Add exercise</button>
        </section>
      ) : (
        <>
          {clanoviSuperserije.length > 1 && (
            <div className="superserija" role="group" aria-label={`Superset ${slovoSuperserije(clanoviSuperserije[0])}`}>
              <div className="red razmak">
                <span className="superserija-oznaka">Superset {slovoSuperserije(clanoviSuperserije[0])}</span>
                <span className="sporedno mali">One set of each, rest after the last</span>
              </div>
              <div className="superserija-koraci">
                {clanoviSuperserije.map((j) => (
                  <button key={j} type="button" className={j === idx ? 'aktivan' : ''} aria-current={j === idx ? 'step' : undefined} onClick={() => setIdx(j)}>
                    <span className="superserija-broj">{oznakaUSuperseriji(j)}</span>
                    <span className="superserija-naziv">{p.vjezbe.get(t.vjezbe[j].vjezbaId)?.naziv}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
          <div key={`${idx}-${pv.vjezbaId}`} className={`vjezba-prijelaz ${smjer.current}`}>
          <section className="stup" style={{ gap: 6 }}>
            <div className="red razmak">
              <span className="sporedno">Exercise {idx + 1} of {t.vjezbe.length}</span>
              <span className="red" style={{ gap: 14 }}>
                {/* Machine taken, or just something else today: any exercise, and the sets go under it. */}
                <button type="button" className="tekst-gumb mali" onClick={() => setSheet('zamijeni')}>Swap</button>
                <button type="button" className="tekst-gumb mali red" style={{ color: 'var(--reward)', gap: 4 }} onClick={() => { setBolZglob(null); setSheet('bol'); }}>
                  <Ikona ime="bol" velicina={18} />Something hurts?
                </button>
              </span>
            </div>
            <h1 style={{ fontSize: 28 }}>{v.naziv}</h1>
            <div className="red" style={{ flexWrap: 'wrap', fontSize: 14, color: 'var(--text2)' }}>
              <span>
                {mn(pv.serije, 'set')} · {v.tip === 'vrijeme' ? ciljVremena(v) : pv.repMin === pv.repMax ? `${pv.repMin} reps` : `${pv.repMin}–${pv.repMax} reps`}
                {pv.rpe ? ` @ RPE ${br(pv.rpe)}` : ''}{pv.posto && !pv.setovi ? ` · ${br(pv.posto)}% of 1RM` : ''}{pv.amrap ? ' · last set all-out' : ''}{v.poRuci ? ' · kg per dumbbell' : ''}
              </span>
              {kat && (
                <span className="red" style={{ gap: 4, padding: '2px 8px 2px 4px', borderRadius: 999, background: 'var(--chip)', color: BOJA_RANGA[kat.info.rang], fontSize: 12, fontWeight: 600 }}>
                  <RankIcon rang={kat.info.rang} size={18} />{KATEGORIJE_NAZIVI[kat.kategorija]} · {kat.info.naziv}
                </span>
              )}
            </div>
            {t.tjedan && (
              <span className="sporedno" style={{ fontSize: 14 }}>
                Week {t.tjedan}{t.faza ? ` · ${t.faza}` : ''}{(() => { const n = p.plan?.faze?.find((f) => f.naziv === t.faza)?.napor; return n ? ` · ${n}` : ''; })()}
              </span>
            )}
            {p.profil.biljeske?.[v.id] && <span style={{ fontSize: 14, whiteSpace: 'pre-wrap' }}>📝 {p.profil.biljeske[v.id]}</span>}
            {imaDrop(pv, v) && <span className="sporedno" style={{ fontSize: 14 }}>After the last set comes a drop set: about 20% lighter, to failure.</span>}
            {savjet && !naPostotku && <p className="sporedno">{savjet.poruka}</p>}
            <div className="red" style={{ gap: 16, flexWrap: 'wrap' }}>
              {!v.vlastita && <button type="button" className="tekst-gumb mali" onClick={() => setSheet('kako')}>How to do it</button>}
              <button type="button" className="tekst-gumb mali" onClick={() => setSheet('biljeska')}>{p.profil.biljeske?.[v.id] ? 'Edit note' : 'Add note'}</button>
              {v.tip === 'kg' && normalne.length === 0 && zagPlan.length === 0 && !serijeVjezbe.some((s) => s.zagrijavanje) && (() => {
                const plan = radnaKg ? zagrijavajuce(radnaKg, korak(v), najlaksaKg) : [];
                return plan.length ? <button type="button" className="tekst-gumb mali" onClick={() => setZagPlan(plan)}>Add warm-up sets</button> : null;
              })()}
            </div>
          </section>

          {naPostotku && (
            <section className="kartica uska" style={{ gap: 8 }}>
              {jedanRM && !mijenjamRM ? (
                <div className="red razmak">
                  <span style={{ fontSize: 14 }}>Weights from your 1RM: <strong>{br(jedanRM, 1)} kg</strong> <span className="sporedno">{unesenRM ? '(entered)' : '(estimated from your sets)'}</span></span>
                  <button type="button" className="tekst-gumb mali" onClick={() => { setRmUnos(jedanRM ? br(jedanRM, 1) : ''); setMijenjamRM(true); }}>Change</button>
                </div>
              ) : (
                <>
                  <span style={{ fontSize: 14 }}>{jedanRM ? 'Your 1RM for this exercise' : 'This plan works from your 1RM. Enter the most you can lift once (or a good guess) and every set gets its weight.'}</span>
                  <div className="red" style={{ gap: 8 }}>
                    <label className="polje" style={{ flex: 1 }}><span>1RM (kg)</span><input inputMode="decimal" value={rmUnos} onChange={(e) => setRmUnos(e.target.value.replace(/[^0-9.,]/g, '').replace(',', '.').slice(0, 6))} placeholder="100" /></label>
                    <button type="button" className="gumb mali" style={{ alignSelf: 'flex-end' }} disabled={!parseBroj(rmUnos)} onClick={async () => {
                      await postaviMaks(v.id, parseBroj(rmUnos));
                      setMijenjamRM(false);
                      const c = ciljReda(normalne.length);
                      const kg = (c && (pv.setovi?.[normalne.length]?.posto ?? pv.posto)) ? kilazaIzPostotka(pv.setovi?.[normalne.length]?.posto ?? pv.posto!, parseBroj(rmUnos), korak(v)) : null;
                      if (kg && c) setNaslov(unosZa({ kg, ponavljanja: c.amrap ? undefined : c.ponavljanja }));
                    }}>Save</button>
                  </div>
                </>
              )}
            </section>
          )}

          {napomena && (
            <section className="kartica uska" role="note" style={{ gap: 4, borderColor: 'var(--reward)' }}>
              <strong className="red" style={{ gap: 6, fontSize: 14, color: 'var(--reward)' }}><Ikona ime="bol" velicina={16} />{napomena.naslov}</strong>
              <span style={{ fontSize: 14 }}>{napomena.tekst}</span>
              <button type="button" className="tekst-gumb mali" style={{ alignSelf: 'flex-start', color: 'var(--text2)' }} onClick={() => sakrijSavjet(v.id)}>Don't show again for this exercise</button>
            </section>
          )}

          <table className="serije">
            <thead>
              <tr><th style={{ width: 52 }}>Set</th><th>Last time</th><th>Today</th><th style={{ width: 44 }}><span className="sr">Done</span></th></tr>
            </thead>
            <tbody>
              {serijeVjezbe.filter((s) => s.zagrijavanje).map((s) => (
                <tr key={s.id}>
                  <td><span className="zag-oznaka">W</span></td>
                  <td className="sporedno">–</td>
                  <td><button type="button" onClick={() => urediSeriju(s)} style={{ background: 'none', border: 0, padding: 0, color: 'var(--text2)', minHeight: 44 }}>{opisSerije(s, v, true)}</button></td>
                  <td style={{ textAlign: 'right' }}>
                    <span aria-label="Warm-up done" style={{ display: 'inline-grid', placeItems: 'center', width: 28, height: 28, margin: 8, borderRadius: '50%', background: 'var(--reward)', color: '#fff' }}><Ikona ime="kvacica" velicina={16} /></span>
                  </td>
                </tr>
              ))}
              {zagRedovi.map((z, i) => (
                <tr key={`zag-${i}`} className={naZagrijavanju && i === 0 ? 'aktivna' : ''}>
                  <td><span className="zag-oznaka">W</span></td>
                  <td className="sporedno">–</td>
                  <td className={naZagrijavanju && i === 0 ? '' : 'sporedno'} style={naZagrijavanju && i === 0 ? { fontWeight: 700, color: 'var(--primary)' } : undefined}>{br(z.kg, 2)} × {z.ponavljanja}</td>
                  <td style={{ textAlign: 'right' }}>
                    <button type="button" aria-label={`Done: warm-up ${br(z.kg, 2)} × ${z.ponavljanja}`} onClick={() => odradiZagrijavanje(z)}
                      style={{ width: 44, height: 44, background: 'none', border: 0, padding: 8 }}><span style={{ display: 'block', width: 28, height: 28, borderRadius: '50%', border: '2px dashed var(--reward)' }} /></button>
                  </td>
                </tr>
              ))}
              {Array.from({ length: brojRedova }, (_, i) => redSerije(normalne[i], prosliNormalne[i], String(i + 1), `Edit set ${i + 1}`, iduca === 'radna' && i === normalne.length && !naZagrijavanju, ciljReda(i)))}
              {dropRedovi.map((x, i) => redSerije(x, prosliDrop[i], 'D', 'Edit drop set', !x))}
            </tbody>
          </table>
          <div className="red razmak">
            <span className="stup" style={{ gap: 0 }}>
              <span style={{ fontSize: 14, fontWeight: 600 }}>Sets today</span>
              <span className="sporedno mali">Only this workout, the plan stays the same</span>
            </span>
            <span className="red" style={{ gap: 2 }}>
              <button type="button" className="ikona-gumb" aria-label="Remove a set" disabled={pv.serije <= najmanjeSerija} onClick={() => promijeniBrojSerija(-1)}><Ikona ime="minus" velicina={18} /></button>
              <span className="broj" aria-live="polite" aria-label={`${pv.serije} sets`} style={{ minWidth: 30, textAlign: 'center', fontSize: 20 }}>{pv.serije}</span>
              <button type="button" className="ikona-gumb" aria-label="Add a set" disabled={pv.serije >= 12} onClick={() => promijeniBrojSerija(1)}><Ikona ime="plus" velicina={18} /></button>
            </span>
          </div>

          {!unosVidljiv && (
            <section className="kartica uska red" style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <span className="kvacica"><Ikona ime="kvacica" velicina={14} debljina={2.6} /></span>
              <span style={{ flex: 1 }}>All sets done.</span>
              <button type="button" className="gumb mali" onClick={() => promijeniBrojSerija(1)}><Ikona ime="plus" velicina={16} />Add set</button>
            </section>
          )}

          {unosVidljiv && (<>
          <div style={{ display: 'grid', gridTemplateColumns: v.tip === 'kg' || v.pomoc ? 'repeat(2, minmax(0, 1fr))' : '1fr', gap: 12 }}>
            {v.tip === 'ponavljanja' && v.pomoc && (
              <label className="unos"><span>Assistance (kg)</span>
                <input type="text" inputMode="decimal" enterKeyHint="next" autoComplete="off" value={unos.pomoc} placeholder="none" onChange={(e) => setUnos({ ...unos, pomoc: e.target.value.replace(/[^0-9.,]/g, '').replace(',', '.').slice(0, 5) })} />
              </label>
            )}
            {v.tip === 'kg' && (
              <label className="unos"><span>Weight (kg{v.poRuci ? ', per dumbbell' : sipkaVjezbe !== null || jeSmith(v) ? ', bar included' : ''})</span>
                <input type="text" inputMode="decimal" enterKeyHint="next" autoComplete="off" value={unos.kg} placeholder={naslov.kg || '0'} onChange={(e) => setUnos({ ...unos, kg: e.target.value.replace(/[^0-9.,]/g, '').replace(',', '.').slice(0, 6) })} />
              </label>
            )}
            {v.tip !== 'vrijeme' && (
              <label className="unos"><span>Reps</span>
                <input type="text" inputMode="numeric" enterKeyHint="done" autoComplete="off" value={unos.rep} placeholder={naslov.rep || '0'} onChange={(e) => setUnos({ ...unos, rep: e.target.value.replace(/\D/g, '').slice(0, 3) })} onKeyDown={(e) => { if (e.key === 'Enter') spremi(); }} />
              </label>
            )}
            {v.tip === 'vrijeme' && (
              <div className="red" style={{ alignItems: 'stretch' }}>
                <label className="unos" style={{ flex: 1 }}><span>{minute ? 'Minutes' : 'Seconds'}</span>
                  <input type="text" inputMode={minute ? 'decimal' : 'numeric'} autoComplete="off" value={stoperica ? (minute ? formatVrijeme(sekundeStoperice()) : String(sekundeStoperice())) : unos.sek} readOnly={!!stoperica} placeholder={naslov.sek || '0'}
                    onChange={(e) => setUnos({ ...unos, sek: minute ? e.target.value.replace(/[^0-9.,]/g, '').replace(',', '.').slice(0, 5) : e.target.value.replace(/\D/g, '').slice(0, 4) })} />
                </label>
                <button type="button" className="gumb mekan" style={{ minWidth: 110 }} onClick={() => {
                  if (stoperica) { setUnos({ ...unos, sek: minute ? br(sekundeStoperice() / 60, 2) : String(sekundeStoperice()) }); setStoperica(null); } else setStoperica(Date.now());
                }}>{stoperica ? 'Stop' : 'Stopwatch'}</button>
              </div>
            )}
          </div>
          {v.tip === 'kg' && jeSmith(v) && p.profil.smithSipka === undefined && (
            <span className="sporedno" style={{ fontSize: 14 }}>Write the total: Smith bar plus plates. <Link to="/postavke">Set your Smith bar weight</Link> and the plates per side are worked out.</span>
          )}
          {sipkaVjezbe !== null && (parseBroj(unos.kg) ?? parseBroj(naslov.kg) ?? 0) > 0 && (() => {
            // What goes on each side of the bar (barbell or Smith machine), so nobody does plate maths between sets.
            const sipka = sipkaVjezbe;
            const kg = (parseBroj(unos.kg) ?? parseBroj(naslov.kg))!;
            const u = ploceZaKilazu(kg, sipka);
            return (
              <span className="sporedno" style={{ fontSize: 14 }}>
                {kg < sipka ? `That's less than the ${br(sipka)} kg bar. Write the total, bar included.`
                  : kg === sipka ? `Just the bar: ${br(sipka)} kg.`
                    : `${br(sipka)} kg bar + ${u.poStrani.map((x) => br(x)).join(' + ')} per side`}
                {kg > sipka && Math.abs(u.ukupno - kg) > 1e-9 ? ` (that makes ${br(u.ukupno)} kg, the plates can't make ${br(kg)})` : ''}
              </span>
            );
          })()}
          {v.tip !== 'vrijeme' && !zag && !naZagrijavanju && (
            <div className={`napor-kutija${faliSamoNapor ? ' fali' : ''}`} role="group" aria-label={pitanjeNapora}>
              <span>{pitanjeNapora}</span>
              <div className="red" style={{ gap: 6, flexWrap: 'wrap' }}>
                {p.profil.ocjenjivanje === 'rir' ? RIR_OPCIJE.map((o) => (
                  <button key={o.v} type="button" className="cip" title={o.opis} aria-label={`${o.naziv} RIR: ${o.opis}`} aria-pressed={jeNapor({ rir: o.v })}
                    onClick={() => birajNapor({ rir: o.v })}>{o.naziv}</button>
                )) : p.profil.ocjenjivanje === 'rpe' ? RPE_OPCIJE.map((o) => (
                  <button key={o.v} type="button" className="cip" title={o.opis} aria-label={`RPE ${o.v}: ${o.opis}`} aria-pressed={jeNapor({ rpe: o.v })} style={{ minWidth: 0, padding: '0 10px' }}
                    onClick={() => birajNapor({ rpe: o.v })}>{br(o.v)}</button>
                )) : (['lako', 'taman', 'tesko'] as Ocjena[]).map((o) => (
                  <button key={o} type="button" className="cip" aria-pressed={jeNapor({ ocjena: o })} onClick={() => birajNapor({ ocjena: o })}>
                    {o === 'lako' ? 'Easy' : o === 'taman' ? 'Just right' : 'Hard'}
                  </button>
                ))}
              </div>
            </div>
          )}
          <div className="red razmak">
            {(iduca === 'radna' || uredi) ? (
              <label className="red" style={{ minHeight: 44 }}>
                <input type="checkbox" checked={zag} onChange={(e) => setZag(e.target.checked)} style={{ width: 20, height: 20 }} />
                <span>Warm-up set <span className="sporedno">(doesn't count for rank)</span></span>
              </label>
            ) : <span className="sporedno">Drop set: lighter, to failure.</span>}
            {uredi && (
              <button type="button" className="tekst-gumb" style={{ color: 'var(--danger)' }} onClick={async () => { await obrisiSeriju(uredi); prekiniUredivanje(); }}>Delete</button>
            )}
          </div>
          </>)}

          <div className="red razmak">
            <button type="button" className="gumb mali" disabled={idx === 0} onClick={() => setIdx(idx - 1)}><Ikona ime="natrag" velicina={16} />Previous</button>
            {zadnjaVjezba
              ? <button type="button" className="gumb mali" onClick={() => setSheet('dodaj')}><Ikona ime="plus" velicina={16} />Add exercise</button>
              : <button type="button" className="gumb mali" onClick={() => setIdx(idx + 1)}>Next<Ikona ime="strelica" velicina={16} /></button>}
          </div>
          </div>
        </>
      )}

      {v && (
        <div className="dno">
          {clanoviSuperserije.length > 1 && v && (
            <div key={`ss-${idx}`} className={`ss-sada ${smjer.current}`}>
              <span className="superserija-broj">{oznakaUSuperseriji(idx)}</span>
              <span className="ss-sada-naziv">{v.naziv}</span>
              <span className="ss-sada-oznaka">Superset {slovoSuperserije(clanoviSuperserije[0])}</span>
            </div>
          )}
          {odmorVidljiv && (
            <div className={`odmor${odmorPreostalo === 0 ? ' gotov' : ''}`} aria-live="polite">
              <div className="red razmak">
                <div className="stup" style={{ gap: 0 }}>
                  <span className="odmor-oznaka">{odmorPreostalo! > 0 ? 'Rest' : 'Rest is over'}</span>
                  <span className="odmor-broj" aria-label={odmorPreostalo! > 0 ? `Rest ${formatVrijeme(odmorPreostalo!)}` : 'Rest is over'}>{odmorPreostalo! > 0 ? formatVrijeme(odmorPreostalo!) : 'Go'}</span>
                </div>
                <button type="button" className="gumb" onClick={() => setOdmorDo(null)}>{odmorPreostalo! > 0 ? 'Skip' : 'Close'}</button>
              </div>
              <div className="odmor-traka"><span style={{ transform: `scaleX(${odmorPreostalo! > 0 ? odmorPreostalo! / odmorUkupno : 0})` }} /></div>
            </div>
          )}
          {unosVidljiv && naZagrijavanju ? (
            <button type="button" className="gumb glavni" disabled={spremam} onClick={() => odradiZagrijavanje(zagRedovi[0])}>
              Finish warm-up {br(zagRedovi[0].kg, 2)} × {zagRedovi[0].ponavljanja}
            </button>
          ) : unosVidljiv ? (
            <button type="button" className="gumb glavni" disabled={!valjano || spremam} onClick={spremi}>
              {faliSamoNapor ? traziNapor : uredi ? 'Save change' : zag ? 'Save warm-up set' : iduca === 'drop' ? 'Finish drop set' : 'Finish set'}
            </button>
          ) : (
            <button type="button" className="gumb glavni" onClick={dalje}>{sveGotovo ? 'Finish workout' : 'Next exercise'}</button>
          )}
          <span className="sporedno" style={{ textAlign: 'center' }}>
            {uredi ? <button type="button" className="tekst-gumb" onClick={prekiniUredivanje}>Cancel editing</button>
              : opisPoslije ?? (sljedeca ? `Up next: ${sljedeca.naziv}` : 'Last exercise. Its last set opens the end of the workout.')}
          </span>
        </div>
      )}

      {sheet === 'bol' && v && (
        <Sheet naslov="Something hurts?" onZatvori={() => setSheet(null)}>
          <p className="sporedno">Where does it hurt? We'll swap {v.naziv} for an exercise from the same group that's easier on that spot.</p>
          <div className="cipovi">
            {ZGLOBOVI.map(([z, n]) => <button key={z} type="button" className="cip" aria-pressed={bolZglob === z} onClick={() => setBolZglob(z)}>{n}</button>)}
          </div>
          {bolZglob && (() => {
            const opcije = zamjene(v.id, kontekst, t.vjezbe.map((x) => x.vjezbaId), bolZglob).slice(0, 4);
            const neOpterecuje = !v.opterecuje.includes(bolZglob);
            return opcije.length ? (<>
              {neOpterecuje && <p className="sporedno">{v.naziv} doesn't usually load that spot much. If it hurts here too, lower the weight or skip the exercise.</p>}
              <ul className="popis kartica" style={{ padding: '4px 16px' }}>
                {opcije.map((o) => (
                  <li key={o.id}>
                    <button type="button" className="popis-red" onClick={async () => { await zamijeniVjezbu(t, v.id, o.id); setSheet(null); }}>
                      <span className="stup" style={{ gap: 0 }}><strong>{o.naziv}</strong><span className="sporedno mali">{o.standard ? 'Counts for rank' : 'Doesn\'t count for rank'}</span></span>
                      <Ikona ime="strelica" velicina={18} />
                    </button>
                  </li>
                ))}
              </ul>
            </>) : <p className="sporedno">There's no good swap with this equipment. Skip the exercise today.</p>;
          })()}
          <button type="button" className="gumb" onClick={() => { setSheet(null); if (!zadnjaVjezba) setIdx(idx + 1); }}>Skip this exercise today</button>
          <p className="sporedno mali">If the pain doesn't go away or is sharp, stop the workout and see a doctor or physiotherapist.</p>
        </Sheet>
      )}

      {sheet === 'popis' && (
        <Sheet naslov="Exercises in this workout" onZatvori={() => setSheet(null)}>
          <ul className="popis kartica" style={{ padding: '4px 16px' }}>
            {t.vjezbe.map((x, i) => {
              const gotove = ove.filter((s) => s.vjezbaId === x.vjezbaId && !s.zagrijavanje).length;
              return (
                <li key={i}>
                  <button type="button" className="popis-red" onClick={() => { setIdx(i); setSheet(null); }} aria-current={i === idx ? 'step' : undefined}>
                    <span style={{ fontWeight: i === idx ? 700 : 500 }}>{oznakaUSuperseriji(i) && <span className="ss-znak">{oznakaUSuperseriji(i)}</span>}{p.vjezbe.get(x.vjezbaId)?.naziv ?? x.vjezbaId}</span>
                    <span className="sporedno">{gotove}/{x.serije}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          <button type="button" className="gumb" onClick={() => setSheet('dodaj')}><Ikona ime="plus" />Add exercise</button>
        </Sheet>
      )}

      {sheet === 'dodaj' && (
        <BiracVjezbe naslov="Add exercise" oprema={mjesto} iskoristene={t.vjezbe.map((x) => x.vjezbaId)} onZatvori={() => setSheet(null)}
          onOdaberi={async (x) => { await dodajVjezbuUTrening(t, x.id, x.raspon, pocetneSerije(x)); setIdx(t.vjezbe.length); setSheet(null); }} />
      )}

      {sheet === 'zamijeni' && v && (
        <BiracVjezbe naslov={`Instead of: ${v.naziv}`} trenutna={v} oprema={mjesto} iskoristene={t.vjezbe.map((x) => x.vjezbaId)} onZatvori={() => setSheet(null)}
          onOdaberi={async (x) => { await zamijeniVjezbu(t, v.id, x.id); setSheet(null); }} />
      )}

      {sheet === 'priprema' && (
        <Sheet naslov="Before your first set" onZatvori={() => setSheet(null)}>
          <section className="stup" style={{ gap: 10 }}>
            <div className="red razmak">
              <h3>1. Warm-up</h3>
              <button type="button" className="cip" aria-pressed={t.zagrijavanje} onClick={() => oznaciPripremu({ zagrijavanje: !t.zagrijavanje })}>{t.zagrijavanje ? 'Done ✓' : 'Mark done'}</button>
            </div>
            <p className="priprema-tekst">{zagrijavanjeOpis}</p>
            <span className="sporedno mali">Easy pace: you should be warm and breathing a bit faster, not tired.</span>
          </section>
          <section className="stup" style={{ gap: 10 }}>
            <div className="red razmak">
              <h3>2. Joint mobility</h3>
              <button type="button" className="cip" aria-pressed={t.zglobovi} onClick={() => oznaciPripremu({ zglobovi: !t.zglobovi })}>{t.zglobovi ? 'Done ✓' : 'Mark done'}</button>
            </div>
            <ol className="priprema-popis">
              {razgibavanje.map((k) => {
                const [dio, ...ostalo] = k.split(':');
                return <li key={k}>{ostalo.length ? <><strong>{dio}:</strong>{ostalo.join(':')}</> : k}</li>;
              })}
            </ol>
            <span className="sporedno mali">Slow and controlled, never into pain.</span>
          </section>
          <button type="button" className="gumb glavni" onClick={() => { oznaciPripremu({ zagrijavanje: true, zglobovi: true }); setSheet(null); }}>Done, let&apos;s go</button>
          <Link to="/postavke#zagrijavanje" className="tekst-gumb mali" style={{ alignSelf: 'center' }}>Change your warm-up in Settings</Link>
        </Sheet>
      )}

      {sheet === 'kako' && v && (
        <Sheet naslov={v.naziv} onZatvori={() => setSheet(null)}>
          <KakoSeRadi vjezbaId={v.id} />
        </Sheet>
      )}

      {sheet === 'biljeska' && v && (
        <Sheet naslov={`Note: ${v.naziv}`} onZatvori={() => setSheet(null)}>
          <p className="sporedno">Shows with this exercise in every workout. For example seat height, grip, or which machine.</p>
          <form className="stup" style={{ gap: 10 }} onSubmit={async (e) => {
            e.preventDefault();
            await spremiBiljesku(v.id, String(new FormData(e.currentTarget).get('biljeska') ?? ''));
            setSheet(null);
          }}>
            <textarea name="biljeska" rows={3} defaultValue={p.profil.biljeske?.[v.id] ?? ''} maxLength={200} aria-label="Note" autoFocus />
            <button type="submit" className="gumb glavni">Save note</button>
          </form>
        </Sheet>
      )}

      {sheet === 'zavrsi' && (
        <Sheet naslov="Finish workout?" onZatvori={() => setSheet(null)}>
          {ove.length === 0 ? (
            <>
              <p className="sporedno">No sets yet. You can discard the workout and nothing will be saved.</p>
              <button type="button" className="gumb opasan" onClick={obrisi}>Discard workout</button>
            </>
          ) : (
            <>
              <p>{mn(ove.filter((s) => !s.zagrijavanje).length, 'working set')} in {formatVrijeme(proteklo)}.</p>
              <label className="kartica uska red" style={{ flexDirection: 'row', alignItems: 'center', minHeight: 56 }}>
                <input type="checkbox" checked={t.istezanje} onChange={(e) => azurirajTrening(t.id!, { istezanje: e.target.checked })} style={{ width: 22, height: 22 }} />
                <span><strong>Stretching 5 min</strong> <span className="sporedno">hip flexors, hamstrings, chest</span></span>
              </label>
              <label className="polje"><span>Workout note (optional)</span>
                <textarea rows={2} defaultValue={t.biljeska ?? ''} onBlur={(e) => azurirajTrening(t.id!, { biljeska: e.target.value.trim().slice(0, 300) || undefined })} placeholder="How it went, what to change next time" />
              </label>
              <button type="button" className="gumb glavni" disabled={spremam} onClick={zavrsi}>Finish and see points</button>
              <button type="button" className="gumb opasan" onClick={() => { if (confirm('Delete the whole workout with all its sets?')) obrisi(); }}>Delete workout</button>
            </>
          )}
        </Sheet>
      )}
    </main>
  );
}
