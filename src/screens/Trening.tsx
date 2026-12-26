import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import {
  azurirajProfil,
  azurirajTrening, dodajVjezbuUTrening, obrisiSeriju, obrisiTrening, postaviJedinicuVjezbe, postaviMaks, promijeniSerije, sakrijSavjet, spremiBiljesku, spremiSeriju, zamijeniVjezbu, zavrsiTrening
} from '../akcije';
import { BiracVjezbe } from '../components/BiracVjezbe';
import { CiljCip } from '../components/CiljCip';
import { KakoSeRadi } from '../components/KakoSeRadi';
import { SlicicaVjezbe } from '../components/SlicicaVjezbe';
import { MisiciVjezbe } from '../components/MisiciVjezbe';
import { Ikona } from '../components/Ikona';
import { Krug } from '../components/Krug';
import { PotvrdaUnosa } from '../components/PotvrdaUnosa';
import { PoljeKojePamti } from '../components/PoljeKojePamti';
import { Sheet } from '../components/Sheet';
import { PripremaEkran } from '../components/PripremaEkran';
import { DrziGumb } from '../components/DrziGumb';
import { IstezanjeEkran } from '../components/IstezanjeEkran';
import { istezanjaZa } from '../lib/istezanje';
import { usePovlacenje } from '../lib/povlacenje';
import { Ucitavanje } from '../components/Ucitavanje';
import { KATEGORIJE_NAZIVI, MJESTA, ZGLOBOVI } from '../data/vjezbe';
import { useJosUcitava, useStanje } from '../kontekst';
import { br, ciljVremena, mn, oznakaNapora, opisSerije, parseBroj, pocetneSerije, serijeUkratko, formatVrijeme, trajanjeSerije, uMinutama } from '../lib/format';
import { kontekstIz, zamjene } from '../lib/plan';
import { korak, prijedlog } from '../lib/progresija';
import { ciljUTreningu, donosi } from '../lib/rangCilj';
import { kilazaIzPostotka } from '../lib/faze';
import { jeSmith, PLOCE, ploceZaKilazu, sipkaZa } from '../lib/ploce';
import { broj, izKg, jedinicaZa, procitajTezinu, tezina } from '../lib/jedinice';
import { procjena1RM } from '../lib/rang';
import { naporSerije, poljaNapora, RIR_OPCIJE, RPE_OPCIJE, type Napor } from '../lib/rpe';
import { grupa, imaDrop, kilazaDropa, nakonSerije, napravljeno, sljedecaSerija, zadaniOdmor } from '../lib/tok';
import { jeSlozena, preostalaRampa, PREDLOZENO_RAZGIBAVANJE, PREDLOZENO_ZAGRIJAVANJE, zagrijavajuce, type ZagrijavajucaSerija } from '../lib/zagrijavanje';
import { napomenaZaVjezbu } from '../lib/savjeti';
import { zapamtiOdmor } from '../lib/obavijesti';
import { pripremiZvuk } from '../lib/zvuk';
import { naVrh } from '../lib/naVrh';
import { rekordneSerije } from '../lib/analiza';
import { NAJVISE_KG, NAJVISE_POMOCI, sumnjivaSerija, type Sumnja, type Vrijednosti } from '../lib/sumnja';
import { vibriraj } from '../lib/vibracija';
import { minutaTreninga, XP } from '../lib/xp';
import { krajTreninga, pocetakTreninga, procitajTijek, zapisiTijek } from '../lib/tijek';
import { odrezi } from '../lib/tekst';
import type { Jedinica, Ocjena, PlanVjezba, RangKategorija, Serija, Trening as TreningZapis, Zglob } from '../types';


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

const NIZAK = '(max-height: 780px)';
/** A phone where the whole table and the boxes to type in don't fit one screen: the table shrinks to what matters now. */
function useNizak(): boolean {
  const [nizak, setNizak] = useState(() => window.matchMedia(NIZAK).matches);
  useEffect(() => {
    const m = window.matchMedia(NIZAK);
    const promjena = () => setNizak(m.matches);
    m.addEventListener('change', promjena);
    return () => m.removeEventListener('change', promjena);
  }, []);
  return nizak;
}

/** What the inputs show, as typed. */
interface Unos { kg: string; rep: string; sek: string; pomoc: string }

/** Cardio shows minutes in the box, everything else seconds. */
const unosIz = (s?: { kg?: number; ponavljanja?: number; sekunde?: number; pomoc?: number } | null, minute = false, j: Jedinica = 'kg'): Unos => ({
  kg: broj(s?.kg, j), rep: s?.ponavljanja ? String(s.ponavljanja) : '', sek: s?.sekunde ? (minute ? br(s.sekunde / 60, 2) : String(s.sekunde)) : '', pomoc: broj(s?.pomoc, j)
});
/**
 * A new set starts with empty weight and reps: the suggestion (today's last set, the progression or a
 * percentage) only shows in grey, so every set is typed in on purpose. Assistance is a machine setting, so it carries over.
 */
const prazanUnos = (naslov: Unos): Unos => ({ kg: '', rep: '', sek: '', pomoc: naslov.pomoc });

/** Empty, or a number: "52.5." is neither. */
const citljivo = (tekst: string) => !tekst || parseBroj(tekst) !== undefined;

/** 45.1 + 90.2 without the binary crumbs. */
const br2 = (n: number) => Math.round(n * 100) / 100;

/** The most reps one set can have; more is a typo. */
const NAJVISE_PON = 100;

/** What goes on each side of the bar (barbell or Smith machine), so nobody does plate maths between sets. */
function opisPloca(ukupnoKg: number, sipkaKg: number, j: Jedinica): string {
  // The plates are counted in the unit they are marked in.
  const [ukupno, sipka] = [izKg(ukupnoKg, j), izKg(sipkaKg, j)];
  if (ukupno < sipka) return `That's less than the ${sipka} ${j} bar. Write the total, bar included.`;
  if (ukupno === sipka) return `Just the bar: ${sipka} ${j}.`;
  const u = ploceZaKilazu(ukupno, sipka, PLOCE[j]);
  return `${sipka} ${j} bar + ${u.poStrani.join(' + ') || 'nothing'} per side`
    + (Math.abs(u.ukupno - ukupno) > 1e-6 ? ` (that makes ${br(u.ukupno, 2)} ${j}, the plates can't make ${ukupno})` : '');
}

/** Working sets from the last three finished workouts (other than this one) that had an exercise, newest first. */
function prosliTreninziVjezbe(treninzi: TreningZapis[], serije: Serija[], vjezbaId: string, ovajId: number | undefined): Serija[][] {
  const r: Serija[][] = [];
  for (let i = treninzi.length - 1; i >= 0 && r.length < 3; i--) {
    if (treninzi[i].id === ovajId) continue;
    const s = serije.filter((x) => x.treningId === treninzi[i].id && x.vjezbaId === vjezbaId && !x.zagrijavanje);
    if (s.length) r.push(s.sort((a, b) => a.id! - b.id!));
  }
  return r;
}

export function Trening() {
  const { p, pr } = useStanje();
  const navigate = useNavigate();
  const josUcitava = useJosUcitava();
  useEkranUpaljen();
  const t = p.aktivni;
  const rekordi = useMemo(() => (t?.id ? rekordneSerije(t.id, p.serije, p.vjezbe, pr.kilaza) : new Set<number>()), [t?.id, p.serije, p.vjezbe, pr.kilaza]);
  const sada = useSat();
  // Back where this workout was left: Today and back, or the app closed by the phone and opened again.
  const [ostavljeno] = useState(() => procitajTijek(t));
  const [idx, setIdx] = useState(ostavljeno?.idx ?? 0);
  const [unos, setUnos] = useState<Unos>(unosIz());
  // The Smith bar box: this workout's bar (set here at another gym), else the one from Settings.
  const sipkaTreninga = t?.smithSipka ?? p.profil.smithSipka;
  const [sipkaTekst, setSipkaTekst] = useState(broj(sipkaTreninga, jedinicaZa()));
  const [naslov, setNaslov] = useState<Unos>(unosIz());
  const [zag, setZag] = useState(false);
  const [uredi, setUredi] = useState<number | null>(null);
  // How hard the set was, picked with its weight and reps before it is saved.
  const [napor, setNapor] = useState<Napor | null>(null);
  const [odmorDo, setOdmorDo] = useState<number | null>(ostavljeno?.odmorDo ?? null);
  const [odmorUkupno, setOdmorUkupno] = useState(ostavljeno?.odmorUkupno ?? 120);
  const [stoperica, setStoperica] = useState<number | null>(ostavljeno?.stoperica ?? null);
  const [sheet, setSheet] = useState<'bol' | 'dodaj' | 'zamijeni' | 'zavrsi' | 'popis' | 'biljeska' | 'kako' | 'vise' | null>(null);
  const [bolZglob, setBolZglob] = useState<Zglob | null>(null);
  const [spremam, setSpremam] = useState(false);
  const [zavrsava, setZavrsava] = useState(false);
  /** The typed set looks like a typo: asked about before it is saved. */
  const [sumnja, setSumnja] = useState<(Sumnja & { vrijednosti: Vrijednosti }) | null>(null);
  /** Sets added beyond the plan for the exercise on screen. */
  /** Warm-up sets generated for this exercise, still to be done. */
  const [zagPlan, setZagPlan] = useState<ZagrijavajucaSerija[]>([]);
  const [mijenjamRM, setMijenjamRM] = useState(false);
  const [rmUnos, setRmUnos] = useState('');

  const ove = useMemo(() => (t ? p.serije.filter((s) => s.treningId === t.id).sort((a, b) => a.id! - b.id!) : []), [p.serije, t]);
  // Stretches for the muscles that worked today, for the cool-down after the last set.
  const istezanja = useMemo(() => istezanjaZa(ove, p.vjezbe, p.profil.problemi ?? []), [ove, p.vjezbe, p.profil.problemi]);
  const [istezanjeOtvoreno, setIstezanjeOtvoreno] = useState(false);
  const [uputaProcitana, setUputaProcitana] = useState(false);
  // On a small phone the finished sets stand in one row, until tapped.
  const nizak = useNizak();
  const [sveSerije, setSveSerije] = useState(false);
  /** Exercises of this workout whose automatic warm-up sets were skipped. */
  const [bezRampe, setBezRampe] = useState<ReadonlySet<string>>(() => new Set(ostavljeno?.bezRampe));
  /** Exercises left out today ("Skip this exercise today"): the workout doesn't come back to them. */
  const [preskocene, setPreskocene] = useState<ReadonlySet<string>>(() => new Set(ostavljeno?.preskocene));
  useEffect(() => {
    if (t?.id) zapisiTijek(t, { idx, odmorDo, odmorUkupno, stoperica, bezRampe: [...bezRampe], preskocene: [...preskocene] });
  }, [t?.id, t?.datum, idx, odmorDo, odmorUkupno, stoperica, bezRampe, preskocene]);
  /** What exercise j still needs after these sets; nothing once it was skipped. */
  const preostaje = (j: number, serije: Serija[], bez = preskocene) => {
    const x = t!.vjezbe[j];
    return bez.has(x.vjezbaId) ? null : sljedecaSerija(x, p.vjezbe.get(x.vjezbaId), napravljeno(serije, x.vjezbaId));
  };
  const pv: PlanVjezba | undefined = t?.vjezbe[idx];
  const v = pv ? p.vjezbe.get(pv.vjezbaId) : undefined;
  const minute = uMinutama(v);
  // What this exercise is typed and shown in. The boxes hold that unit; everything worked out or saved is in kilos.
  const jed = jedinicaZa(v);
  const uKile = (tekst: string) => procitajTezinu(parseBroj(tekst), jed);
  const unosZa = (x?: Parameters<typeof unosIz>[0]) => unosIz(x, minute, jed);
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
  const prosliTreninzi = useMemo(() => (pv ? prosliTreninziVjezbe(p.treninzi, p.serije, pv.vjezbaId, t?.id) : []), [p.serije, p.treninzi, pv, t?.id]);

  const prosli = prosliTreninzi[0] ?? [];
  /** Every set of this exercise so far, for weights that read the same in another unit. */
  const ranije = useMemo(() => (pv ? p.serije.filter((s) => s.vjezbaId === pv.vjezbaId) : []), [p.serije, pv]);

  const prosliNormalne = prosli.filter((s) => !s.drop);
  // What the progression looks at besides last time: the two workouts before it (a plateau) and the gap since (a break).
  const kontekstProgresije = useMemo(() => ({
    ranije: prosliTreninzi.slice(1).map((ss) => ss.filter((s) => !s.drop)),
    danaOdZadnjeg: prosli.length ? Math.floor((Date.now() - new Date(prosli[0].datum).getTime()) / 864e5) : undefined
  }), [prosliTreninzi, prosli]);
  const prosliDrop = prosli.filter((s) => s.drop);

  // First time with this workout: none of its exercises was ever done before.
  // Drop sets are lighter on purpose, so they never move the progression.
  // By the sets the plan asks for: one more or fewer today changes neither the advice nor the weight.
  const savjet = v && pv ? prijedlog(v, { ...pv, serije: pv.planirano ?? pv.serije }, prosliNormalne, kontekstProgresije) : null;
  /** The suggestion for the set after these: the drop, the plan's percentage, the last working set, or the progression from last time. */
  const pocetniUnos = (serije = serijeVjezbe) => {
    const radne = serije.filter((s) => !s.zagrijavanje && !s.drop);
    const zadnja = radne.at(-1);
    if (pv && v && zadnja?.kg && sljedecaSerija(pv, v, napravljeno(serije, v.id)) === 'drop') return unosZa({ kg: kilazaDropa(zadnja.kg, korak(v)) });
    const c = ciljReda(radne.length);
    // A percentage gives the weight; an all-out set leaves the reps to be typed.
    if (c?.kg) return unosZa({ kg: c.kg, ponavljanja: c.amrap ? undefined : c.ponavljanja });
    return unosZa(zadnja ?? savjet);
  };

  // On a Smith machine the weight is typed as plates and bar in two boxes; everything else still works with the total.
  const smith = !!v && v.tip === 'kg' && jeSmith(v);
  const sipkaBroj = smith ? parseBroj(sipkaTekst) ?? 0 : 0;
  const sipkaUnosa = procitajTezinu(sipkaBroj, jed, sipkaTreninga)!;
  const ploceUnosa = parseBroj(unos.kg);
  const uredjivana = uredi ? p.serije.find((s) => s.id === uredi) : undefined;
  const kgUnosa = ploceUnosa === undefined ? undefined : procitajTezinu(br2(ploceUnosa + sipkaBroj), jed, uredjivana?.kg, ranije.map((s) => s.kg));
  const kgTekst = unos.kg && kgUnosa !== undefined ? broj(kgUnosa, jed) : unos.kg;
  const radnaKg = kgUnosa ?? uKile(naslov.kg) ?? ciljReda(0)?.kg ?? savjet?.kg;
  const sipkaVjezbe = v ? (smith ? (sipkaUnosa > 0 ? sipkaUnosa : null) : sipkaZa(v, p.profil)) : null;
  const najlaksaKg = v ? sipkaVjezbe ?? korak(v) : 0;
  // Every compound lift starts with its warm-up sets, worked out from today's weight (the progression from last time,
  // or the plan's percentage): 40%, 60% and 80% for 10, 5 and 3 reps, ticked off one at a time. First time with a
  // barbell lift there's no weight to work from yet, so it's the empty bar for 10. Done ones drop off; Skip removes the rest.
  // Any other set can be made a warm-up by tapping its number, and "Add warm-up sets" ramps up to a typed weight.
  const ciljnaKg = ciljReda(0)?.kg ?? savjet?.kg;
  const slozena = !!v && jeSlozena(v);
  const autoRampa: ZagrijavajucaSerija[] = !v || !slozena || normalne.length > 0 || bezRampe.has(v.id) || p.profil.zagSerije === false ? []
    : preostalaRampa(ciljnaKg ? zagrijavajuce(ciljnaKg, korak(v), najlaksaKg) : sipkaVjezbe ? [{ kg: sipkaVjezbe, ponavljanja: 10 }] : [],
      serijeVjezbe.filter((s) => s.zagrijavanje));
  const zagRedovi = zagPlan.length ? zagPlan : autoRampa;
  // How warm-up sets are ticked off is said once, under the first one, until one is done or skipped.
  const procitajUputuZag = () => { if (!p.profil.uputaZagrijavanja) void azurirajProfil({ uputaZagrijavanja: true }); };
  const preskociZagrijavanje = () => { procitajUputuZag(); setZagPlan([]); if (v) setBezRampe((s) => new Set(s).add(v.id)); };
  const naZagrijavanju = zagRedovi.length > 0 && !uredi && !zag;
  // First time without a weight to work from: the warm-up is one light set, made by tapping the set's number.
  const prvaLagana = slozena && !ciljnaKg && !sipkaVjezbe && normalne.length === 0 && !serijeVjezbe.some((s) => s.zagrijavanje) && !uredi;
  // While warming up the boxes hold the warm-up set shown, in grey: type to change it, or just finish it as it is.
  const sivo = naZagrijavanju ? { ...naslov, kg: broj(zagRedovi[0].kg, jed), rep: String(zagRedovi[0].ponavljanja) }
    : prvaLagana && zag ? { ...naslov, rep: '10' } : naslov;
  // The grey plates on a Smith machine: the suggested total less the bar.
  const plocaOd = (ukupno: string) => {
    const k = parseBroj(ukupno);
    return k === undefined ? '' : br(Math.max(0, k - sipkaBroj), 2);
  };
  const sivePloce = plocaOd(sivo.kg);
  /** An earlier set's numbers for the boxes: on a Smith machine its total is split with the bar that's in the box now. */
  const unosKao = (s: Serija): Unos => { const u = unosZa(s); return smith ? { ...u, kg: plocaOd(u.kg) } : u; };

  // Back to this workout's bar when an edit ends or the bar is changed for the workout.
  useEffect(() => {
    if (!uredi) setSipkaTekst(broj(sipkaTreninga, jed));
  }, [sipkaTreninga, uredi, jed]);
  /** A bar typed here counts for this workout only; the first one ever also goes to Settings. */
  function spremiSipku(tekst = sipkaTekst) {
    const n = procitajTezinu(parseBroj(tekst), jed, sipkaTreninga);
    if (!t?.id || uredi || n === undefined || n < 0 || n > 40) return;
    if (n !== sipkaTreninga) void azurirajTrening(t.id, { smithSipka: n });
    if (p.profil.smithSipka === undefined && n > 0) void azurirajProfil({ smithSipka: n });
  }

  // Numbers typed and not saved yet wait for a look at another exercise and back.
  const nedovrseno = useRef(new Map<string, { unos: Unos; napor: typeof napor }>());
  // Moving to another exercise (or swapping it) starts fresh; coming back to the same one keeps its stopwatch running.
  const naVjezbi = useRef(`${t?.id}-${idx}-${pv?.vjezbaId}`);
  useEffect(() => {
    const sad = `${t?.id}-${idx}-${pv?.vjezbaId}`;
    if (naVjezbi.current !== sad) setStoperica(null);
    naVjezbi.current = sad;
    const n = pocetniUnos();
    setNaslov(n);
    const cuvano = nedovrseno.current.get(sad);
    nedovrseno.current.delete(sad);
    setUnos(cuvano?.unos ?? prazanUnos(n));
    setNapor(cuvano?.napor ?? null);
    setUpravoId(null);
    setSveSerije(false);
    setZag(false);
    setUredi(null);
    setZagPlan([]);
    setMijenjamRM(false);
  }, [t?.id, idx, pv?.vjezbaId, jed]);

  // Which way the workout moved, so the next exercise slides in from that side.
  const prosliIdx = useRef(idx);
  const smjer = useRef<'naprijed' | 'natrag' | ''>('');
  if (prosliIdx.current !== idx) {
    smjer.current = idx > prosliIdx.current ? 'naprijed' : 'natrag';
    prosliIdx.current = idx;
  }
  // An empty free workout opens straight on the exercise picker, once the warm-up screen is out of the way.
  const praznoOtvoreno = useRef(false);
  useEffect(() => {
    if (!t || praznoOtvoreno.current || t.vjezbe.length > 0 || t.vrsta) return;
    if (!t.zagrijavanje && !t.zglobovi && !t.bezPripreme) return;
    praznoOtvoreno.current = true;
    setSheet('dodaj');
  }, [t]);
  // A swipe turns to the next exercise or back, like the two arrows at the bottom.
  const listRef = useRef<HTMLDivElement>(null);
  usePovlacenje(listRef, `${idx}-${pv?.vjezbaId}`, t && idx < t.vjezbe.length - 1 ? () => listaj(1) : null, idx > 0 ? () => listaj(-1) : null);
  // A new exercise starts at the top of the screen, whatever was scrolled before.
  useEffect(() => { naVrh(); }, [idx]);
  // The bar at the bottom grows with the rest timer; the page leaves exactly that much room under the content.
  const [visinaDna, setVisinaDna] = useState(130);
  const promatrac = useRef<ResizeObserver | null>(null);
  const dnoRef = useCallback((el: HTMLDivElement | null) => {
    promatrac.current?.disconnect();
    if (!el) return;
    promatrac.current = new ResizeObserver(() => setVisinaDna(Math.ceil(el.getBoundingClientRect().height)));
    promatrac.current.observe(el);
  }, []);
  // A warm-up set just saved, until the live data has it: a quick second tap would otherwise save the same one again.
  const [cekaZag, setCekaZag] = useState<number | null>(null);
  const zadnjeZag = useRef({ gdje: false, kad: 0 });
  useEffect(() => { if (cekaZag !== null && ove.some((s) => s.id === cekaZag)) setCekaZag(null); }, [ove, cekaZag]);
  const zauzeto = spremam || cekaZag !== null;
  // The set just saved, so its tick can pop once.
  const [upravoId, setUpravoId] = useState<number | null>(null);

  const odmorPreostalo = odmorDo ? Math.min(odmorUkupno, Math.max(0, Math.ceil((odmorDo - sada) / 1000))) : null;
  const zvuk = p.profil.zvukOdmora !== false;
  // It rings and is announced from outside this screen, so it does on every other one too.
  useEffect(() => zapamtiOdmor(odmorDo), [odmorDo]);

  // A workout just finished is no longer in progress while its summary opens: going home here would skip the summary.
  if (!t) return josUcitava || zavrsava ? <Ucitavanje /> : <Navigate to="/" replace />;
  // A running stopwatch says when it began just like a set does.
  const pocetak = pocetakTreninga(t.datum, ove.length || !stoperica ? ove : [{ datum: new Date(stoperica).toISOString() }], new Date(sada));
  const proteklo = Math.max(0, Math.floor((sada - pocetak.getTime()) / 1000));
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
    if (!rep || rep < 1 || rep > NAJVISE_PON) return null;
    // Never saved without them: a set without the bar, or with nobody's help.
    if ((smith && !citljivo(sipkaTekst)) || (v.pomoc && !citljivo(unos.pomoc))) return null;
    if (v.tip === 'ponavljanja') {
      // Help is optional: empty or 0 is a strict set. Saving undefined also clears help from an edited set.
      const pomoc = procitajTezinu(parseBroj(unos.pomoc), jed, uredjivana?.pomoc, ranije.map((s) => s.pomoc)) ?? 0;
      if (!v.pomoc || pomoc === 0) return { ponavljanja: rep, pomoc: undefined };
      return pomoc > 0 && pomoc <= NAJVISE_POMOCI ? { ponavljanja: rep, pomoc } : null;
    }
    const kg = kgUnosa;
    return kg && kg > 0 && kg <= NAJVISE_KG ? { kg, ponavljanja: rep } : null;
  }
  /** Why the typed numbers can't be saved, so the button is never grey without a word. Empty boxes need no word. */
  const greskaUnosa = (() => {
    if (!v) return null;
    const polja = v.tip === 'vrijeme' ? [stoperica ? '' : unos.sek] : v.tip === 'kg' ? [unos.kg, smith ? sipkaTekst : ''] : [v.pomoc ? unos.pomoc : ''];
    const nijeBroj = polja.find((x) => !citljivo(x));
    if (nijeBroj) return `"${nijeBroj}" isn't a number: check it.`;
    if (v.tip === 'vrijeme') {
      const sek = stoperica ? sekundeStoperice() : (parseBroj(unos.sek) ?? 0) * (minute ? 60 : 1);
      if (sek <= (minute ? 6 * 3600 : 3600)) return null;
      return `Up to ${minute ? '6 hours' : '3600 seconds'} at a time.${stoperica ? ` Stop the stopwatch and type in the ${minute ? 'minutes' : 'seconds'}.` : ''}`;
    }
    const rep = parseBroj(unos.rep);
    if (rep !== undefined && rep < 1) return 'At least 1 rep.';
    if (rep !== undefined && rep > NAJVISE_PON) return `Up to ${NAJVISE_PON} reps in one set.`;
    if (v.tip === 'kg' && (kgUnosa ?? 0) > NAJVISE_KG) return `Over ${Math.round(izKg(NAJVISE_KG, jed))} ${jed} can't be right: check the number.`;
    if (v.tip === 'kg' && kgUnosa !== undefined && kgUnosa <= 0) return 'The weight can\'t be 0.';
    if (v.tip === 'ponavljanja' && v.pomoc && (uKile(unos.pomoc) ?? 0) > NAJVISE_POMOCI) return `Up to ${Math.round(izKg(NAJVISE_POMOCI, jed))} ${jed} of assistance.`;
    return null;
  })();
  // Every new working or drop set is rated before it is saved: warm-up sets, timed holds and edits of old sets are not.
  const trebaNapor = !!v && v.tip !== 'vrijeme' && !zag && !uredi;
  const faliSamoNapor = procitaj() !== null && trebaNapor && !napor;
  const valjano = procitaj() !== null && !faliSamoNapor;
  /** What a set still needs before it can be saved: the main button says it, grey until then. */
  const ceka = uredi || greskaUnosa || valjano || !v ? null : faliSamoNapor ? 'napor' : 'unos';
  /** What the next rank step takes on this exercise today; lights up while a set that brings it is being typed. */
  const cilj = v && kat ? ciljUTreningu({
    v, kategorije: pr.kategorije, serije: p.serije, treningId: t.id!, vjezbe: p.vjezbe, profil: p.profil, kilaza: pr.kilaza,
    kg: ciljnaKg, ponavljanja: pv?.repMin, korak: korak(v)
  }) : null;
  const c = cilj?.sljedeci;
  const opisCilja = !c || !v ? null : v.tip === 'vrijeme' ? `${c.sekunde} s` : v.tip === 'ponavljanja' ? mn(c.ponavljanja!, 'rep') : `${broj(c.kg!, jed)} × ${c.ponavljanja}`;
  const upisanaSerija = !zag && !naZagrijavanju ? procitaj() : null;
  const donosiCilj = v && c && upisanaSerija ? donosi(v, upisanaSerija, c.info, p.profil, pr.kilaza) : null;

  /** Enter goes on to the next box (weight, then reps), also from a keyboard whose "next" key only sends Enter. */
  function naSljedecePolje(e: React.KeyboardEvent<HTMLDivElement>) {
    if (e.key !== 'Enter' || e.nativeEvent.isComposing) return;
    const polja = [...e.currentTarget.querySelectorAll('input')];
    const sljedece = polja[polja.indexOf(e.target as HTMLInputElement) + 1];
    if (sljedece) { e.preventDefault(); sljedece.focus(); }
  }

  /** Saves the typed set; one that looks mistyped asks first and comes back here with `provjereno`. */
  async function spremi(vrijednosti = procitaj(), provjereno = false) {
    if (!pv || !v || !vrijednosti || spremam) return;
    if (!provjereno && !zag && !stoperica) {
      const s = sumnjivaSerija(v, vrijednosti, p.serije.filter((x) => x.id !== uredi), p.profil, pr.kilaza);
      if (s) { setSumnja({ ...s, vrijednosti }); return; }
    }
    setSumnja(null);
    // Sound has to be unlocked inside the tap itself, before anything is awaited.
    if (zvuk && !zag && !uredi) pripremiZvuk();
    setSpremam(true);
    const uredjena = ove.find((x) => x.id === uredi);
    const jeDrop = !uredjena && !zag && iduca === 'drop';
    if (smith) spremiSipku();
    const spremljena = await spremiSeriju({
      id: uredjena?.id,
      treningId: t!.id!,
      vjezbaId: uredjena?.vjezbaId ?? pv.vjezbaId,
      redni: uredjena?.redni ?? Math.max(0, ...serijeVjezbe.map((s) => s.redni)) + 1,
      ...vrijednosti,
      ...(smith ? { sipka: sipkaUnosa } : {}),
      // An edited set that lost its rating, or became a warm-up, is saved without one.
      ...(napor && !zag ? poljaNapora(napor) : uredjena ? { ocjena: undefined, rir: undefined, rpe: undefined } : {}),
      zagrijavanje: zag,
      ...(jeDrop ? { drop: true } : {})
    });
    // Every saved set is felt; the one that brings the next rank step more, and the big reveal still waits for the end.
    vibriraj(!zag && c && donosi(v, vrijednosti, c.info, p.profil, pr.kilaza) ? [30, 60, 30, 60, 160] : 35);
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
    if (uredjena) sljedeciNaslov(pocetniUnos(serijeVjezbe.map((s) => (s.id === uredjena.id ? { ...s, ...vrijednosti, zagrijavanje: zag } : s))));
    else if (zag) sljedeciNaslov(pocetniUnos());
    else {
      sljedeciNaslov({ ...unosZa(vrijednosti), pomoc: unos.pomoc });
      setUpravoId(spremljena);
      // The live data lags a moment behind the save, so count this set in by hand.
      const sve = [...ove, { vjezbaId: pv.vjezbaId, zagrijavanje: false, drop: jeDrop } as Serija];
      // A set of a skipped exercise after all: it's back in the workout.
      const bez = new Set(preskocene);
      if (bez.delete(pv.vjezbaId)) setPreskocene(bez);
      const sljedeca = (j: number) => preostaje(j, sve, bez);
      const dalje = nakonSerije(t!.vjezbe, idx, sljedeca);
      if (dalje.odmor) {
        const odmor = pv.odmor ?? zadaniOdmor(v);
        setOdmorUkupno(odmor);
        setOdmorDo(Date.now() + odmor * 1000);
      } else {
        // Straight on (the next exercise of a superset, or the drop set): an older rest no longer applies.
        setOdmorDo(null);
      }
      if (dalje.idx === 'kraj') otvoriKraj(sve);
      else if (dalje.idx !== idx) setIdx(dalje.idx);
      else if (sljedeca(idx) === 'drop' && vrijednosti.kg) sljedeciNaslov(unosZa({ kg: kilazaDropa(vrijednosti.kg, korak(v)) }));
      else {
        // The next set of a wave has its own weight and reps.
        const c = jeDrop ? null : ciljReda(normalne.length + 1);
        if (c?.kg) sljedeciNaslov(unosZa({ kg: c.kg, ponavljanja: c.amrap ? undefined : c.ponavljanja }));
      }
    }
  }

  /** The next exercise with sets left, or the finish when everything is done. */
  function dalje(bez = preskocene) {
    const ostaje = (j: number) => preostaje(j, ove, bez) !== null;
    const j = [...t!.vjezbe.keys()].slice(idx + 1).find(ostaje) ?? [...t!.vjezbe.keys()].find(ostaje);
    if (j === undefined) otvoriKraj();
    else setIdx(j);
  }

  /** One exercise forward or back, by the arrows or a swipe. */
  function listaj(pomak: 1 | -1) {
    if (!uredi && (unos.kg || unos.rep || unos.sek)) nedovrseno.current.set(`${t!.id}-${idx}-${pv!.vjezbaId}`, { unos, napor });
    setIdx(idx + pomak);
  }

  /** "Skip this exercise today": on to the next one, and the workout ends without it. */
  function preskoci() {
    if (!v) return;
    const bez = new Set(preskocene).add(v.id);
    setPreskocene(bez);
    dalje(bez);
  }

  /** The end of the workout: stretching first, on its own screen, unless done or skipped; then the finish. */
  function otvoriKraj(serije = ove) {
    // Not after a rest-day activity (a walk or mobility needs no cool-down of its own), nor when no muscle needs one.
    if (t!.vrsta !== 'oporavak' && !t!.istezanje && !t!.bezIstezanja && istezanjaZa(serije, p.vjezbe, p.profil.problemi ?? []).length > 0) setIstezanjeOtvoreno(true);
    else setSheet('zavrsi');
  }

  function urediSeriju(s: Serija) {
    setUredi(s.id!);
    if (smith) {
      // Split the saved total back into plates and the bar it was done with.
      const sipka = s.sipka ?? sipkaUnosa;
      setSipkaTekst(broj(sipka, jed));
      setUnos({ ...unosZa(s), kg: s.kg === undefined ? '' : br(Math.max(0, izKg(s.kg, jed) - izKg(sipka, jed)), 2) });
    } else setUnos(unosZa(s));
    setNapor(naporSerije(s));
    setZag(s.zagrijavanje);
    setStoperica(null);
  }

  /** Back from an edit. After a deleted set the suggestion is for the set that comes now. */
  function prekiniUredivanje(sivo = naslov) {
    setUredi(null);
    setNaslov(sivo);
    setUnos(prazanUnos(sivo));
    setNapor(null);
    setZag(false);
  }

  /** Saves a warm-up set as done: what was typed in the boxes, or the suggested weight and reps. */
  async function odradiZagrijavanje(z: ZagrijavajucaSerija, upisano = false) {
    // A double tap is one tap: right after a set is ticked the next one stands in its place, under the same finger.
    const dvaput = zadnjeZag.current.gdje === upisano && Date.now() - zadnjeZag.current.kad < 350;
    if (!pv || zauzeto || dvaput || (upisano && greskaUnosa)) return;
    zadnjeZag.current = { gdje: upisano, kad: Date.now() };
    procitajUputuZag();
    vibriraj(35);
    setSpremam(true);
    const kg = (upisano ? kgUnosa : null) ?? z.kg;
    const ponavljanja = (upisano ? parseBroj(unos.rep) : null) ?? z.ponavljanja;
    if (smith) spremiSipku();
    setCekaZag(await spremiSeriju({
      treningId: t!.id!, vjezbaId: pv.vjezbaId, redni: Math.max(0, ...serijeVjezbe.map((s) => s.redni)) + 1, kg, ponavljanja, zagrijavanje: true,
      ...(smith ? { sipka: sipkaUnosa } : {})
    }));
    setZagPlan((plan) => plan.filter((x) => x !== z));
    if (upisano) setUnos(prazanUnos(naslov));
    setSpremam(false);
  }

  async function zavrsi() {
    // The rewards that follow play a chime, and sound needs this tap to be allowed.
    pripremiZvuk();
    setSpremam(true);
    setZavrsava(true);
    zapamtiOdmor(null);
    await zavrsiTrening(t!.id!);
    navigate(`/kraj/${t!.id}`, { replace: true });
  }

  async function obrisi() {
    zapamtiOdmor(null);
    await obrisiTrening(t!.id!);
    navigate('/', { replace: true });
  }

  const brojRedova = Math.max(pv?.serije ?? 0, normalne.length);
  // Sets of this exercise today: one more when there's time and energy, one fewer when there isn't.
  const najmanjeSerija = Math.max(1, normalne.length);
  const promijeniBrojSerija = (promjena: number) => promijeniSerije(t!.id!, idx, promjena, najmanjeSerija);
  // The drop set is on the table from the start, under its own labelled line, so it's no surprise after the last set.
  const dropRedovi: (Serija | undefined)[] = [...dropovi, ...(!!pv && imaDrop(pv, v) && dropovi.length === 0 ? [undefined] : [])];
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
  const sveGotovo = t.vjezbe.every((_, j) => preostaje(j, ove) === null);
  const unosVidljiv = !!uredi || iduca !== null;
  const odmorVidljiv = odmorPreostalo !== null && !uredi;
  // Where this set leads, for the line under the main button: the same flow the save follows.
  const poslije = pv && iduca !== null && !uredi ? (() => {
    const sve = [...ove, { vjezbaId: pv.vjezbaId, zagrijavanje: false, drop: iduca === 'drop' } as Serija];
    const bez = new Set([...preskocene].filter((x) => x !== pv.vjezbaId));
    const iducaZa = (j: number) => preostaje(j, sve, bez);
    return { ...nakonSerije(t.vjezbe, idx, iducaZa), drop: iducaZa(idx) === 'drop' };
  })() : null;
  const opisPoslije = !poslije ? null
    : poslije.idx === 'kraj' ? 'Last set of the workout.'
    : poslije.idx === idx ? (poslije.drop ? 'Then the drop set, straight away.' : null)
    : `Up next: ${oznakaUSuperseriji(poslije.idx) ? `${oznakaUSuperseriji(poslije.idx)} ` : ''}${p.vjezbe.get(t.vjezbe[poslije.idx].vjezbaId)?.naziv}${poslije.odmor ? ', after rest' : ', no rest'}`;
  // What comes after this set, shown small inside the main button so it needs no line of its own.
  const daljeOpis = uredi ? null
    : naZagrijavanju ? (zagRedovi[1] ? `Next warm-up: ${broj(zagRedovi[1].kg, jed)} × ${zagRedovi[1].ponavljanja}` : 'Then your first working set')
      : poslije ? opisPoslije : (sljedeca ? `Up next: ${sljedeca.naziv}` : 'Last exercise of the workout');
  const podnaslov = daljeOpis ? <span className="gumb-pod" aria-hidden="true">{daljeOpis}</span> : null;
  // Before the very first workout, once: how logging works. Read (Okay or closed), it never comes back.
  const uputaVidljiva = !p.profil.uputaPrvogTreninga && !uputaProcitana && t.vrsta !== 'oporavak' && t.vjezbe.length > 0
    && !p.treninzi.some((x) => x.zavrseno && x.vrsta !== 'oporavak') && ove.every((s) => s.zagrijavanje)
    && (t.zagrijavanje || t.zglobovi || !!t.bezPripreme) && !istezanjeOtvoreno;
  function procitajUputu() {
    setUputaProcitana(true);
    void azurirajProfil({ uputaPrvogTreninga: true });
  }
  // Warm-up and mobility come first, on their own screen, until done or skipped; never once a set is logged.
  const pripremaEkran = !t.zagrijavanje && !t.zglobovi && !t.bezPripreme && ove.length === 0;
  const zagrijavanjeOpis = p.profil.zagrijavanje || PREDLOZENO_ZAGRIJAVANJE;
  const razgibavanje = p.profil.razgibavanje?.length ? p.profil.razgibavanje : PREDLOZENO_RAZGIBAVANJE;
  // The question after a set follows how the user chose to rate sets.
  const pitanjeNapora = p.profil.ocjenjivanje === 'rir' ? 'How many reps in reserve?' : p.profil.ocjenjivanje === 'rpe' ? 'What RPE was that?' : 'How did it feel?';
  const traziNapor = p.profil.ocjenjivanje === 'rir' ? 'Pick reps in reserve' : p.profil.ocjenjivanje === 'rpe' ? 'Pick the RPE' : 'Pick how it felt';
  const traziUnos = v?.tip === 'vrijeme' ? 'Type the time' : 'Type your set';
  const jeNapor = (n: Napor) => !!napor && JSON.stringify(napor) === JSON.stringify(n);
  const birajNapor = (n: Napor) => setNapor(jeNapor(n) ? null : n);

  /** The running rest, longer or shorter. */
  function pomakniOdmor(s: number) {
    if (!odmorDo) return;
    setOdmorDo(Math.max(Date.now(), odmorDo + s * 1000));
    setOdmorUkupno(Math.max(1, odmorUkupno + s));
  }
  const gotoveSerije = serijeVjezbe.filter((s) => !s.zagrijavanje);
  const upravoRekord = upravoId !== null && rekordi.has(upravoId) && gotoveSerije.some((s) => s.id === upravoId);
  const sazeto = nizak && !sveSerije && !uredi;

  // In short: what is done, or what was done last time until something is. While warming up it stands under the warm-up.
  // A single done set is a row anyway, so it stays itself, a tap away from being corrected.
  const jednaGotova = gotoveSerije.length === 1 && normalne.length === 1;
  const ukratko = jednaGotova ? null : gotoveSerije.length > 0 ? serijeUkratko(gotoveSerije, v!)
    : prosliNormalne.length > 0 ? `Last time ${serijeUkratko(prosliNormalne, v!)}`
      : naZagrijavanju && zagRedovi.length > 1 ? `Then ${mn(zagRedovi.length - 1, 'more warm-up set')}` : null;
  const redUkratko = sazeto && ukratko && (
    <tr className={`sazeto${gotoveSerije.length ? '' : ' prije'}`}>
      <td colSpan={4}>
        <button type="button" onClick={() => setSveSerije(true)} aria-label={gotoveSerije.length ? `${mn(gotoveSerije.length, 'set')} done, show all` : `${ukratko}, show all`}>
          {gotoveSerije.length > 0 && <Krug gotov puls={gotoveSerije.some((s) => s.id === upravoId)} />}
          <span className="sazeto-opis">{ukratko}</span>{gotoveSerije.some((s) => rekordi.has(s.id!)) && <span className={upravoRekord ? 'upravo' : undefined}><span className="pr-pecat" aria-hidden="true">PR</span></span>}<Ikona ime="dolje2" velicina={18} />
        </button>
      </td>
    </tr>
  );

  /** The set as the main button names it: "42.5 × 8", "12 reps", "45 s". */
  const stoSprema = () => v!.tip === 'kg' ? `${kgTekst || naslov.kg} × ${unos.rep || naslov.rep}`
    : v!.tip === 'ponavljanja' ? mn(Number(unos.rep || naslov.rep), 'rep')
    : stoperica ? trajanjeSerije(sekundeStoperice()) : `${unos.sek || naslov.sek} ${minute ? 'min' : 's'}`;

  /** One row of the sets table: done (tap to edit), the one being typed, or a planned one still to come. */
  const redSerije = (s: Serija | undefined, prosla: Serija | undefined, oznaka: string, uredi_: string, cekaUnos: boolean, cilj?: { kg?: number; ponavljanja: number; amrap?: boolean } | null) => {
    const aktivna = !s && cekaUnos && !uredi;
    // The set being logged (or edited) turns into a warm-up by tapping its number, as in Hevy: no extra room needed.
    const prekidac = oznaka !== 'D' && v!.tip !== 'vrijeme' && (aktivna || (!!s && s.id === uredi));
    const rekord = !!s && s.id !== uredi && rekordi.has(s.id!);
    return (
      <tr key={s?.id ?? `${oznaka}-novi`} className={aktivna || (s && s.id === uredi) ? 'aktivna' : rekord ? `rekord${s.id === upravoId ? ' upravo' : ''}` : ''}>
        <td style={{ fontWeight: aktivna ? 700 : 400, color: aktivna ? 'var(--text)' : 'var(--text2)' }}>
          {prekidac ? zagPrekidac(oznaka) : <>{oznaka}{cilj?.amrap ? '+' : ''}</>}
        </td>
        <td className="sporedno">
          {/* Tapping last time's set copies it into today's inputs, once the boxes are for a working set and not a warm-up. */}
          {prosla && !s && !naZagrijavanju ? (
            <button type="button" onClick={() => { setUnos(unosKao(prosla)); setZag(false); }} aria-label={`Use last time: ${opisSerije(prosla, v!, true)}`}
              style={{ background: 'none', border: 0, padding: 0, color: 'inherit', minHeight: 44, textDecoration: 'underline dotted', textUnderlineOffset: 3 }}>{opisSerije(prosla, v!, true)}</button>
          ) : prosla ? opisSerije(prosla, v!, true) : '–'}
        </td>
        {/* Until something is typed, the row shows the suggestion as faintly as the empty boxes do. */}
        <td style={{ fontWeight: 600, color: !aktivna ? undefined : !s && !unos.kg && !unos.rep && !unos.sek && !stoperica ? 'var(--text2)' : 'var(--primary-tekst)' }}>
          {s ? (
            <button type="button" onClick={() => urediSeriju(s)} aria-label={uredi_} style={{ background: 'none', border: 0, padding: 0, fontWeight: 600, minHeight: 44 }}>
              {opisSerije(s, v!, true)}{oznakaNapora(s) && <span className={`sporedno mali napor-oznaka${oznakaNapora(s)!.length > 5 ? ' duga' : ''}`} style={{ fontWeight: 400 }}> · {oznakaNapora(s)}</span>}
              {rekord && <span className="pr-pecat" aria-hidden="true">PR</span>}
            </button>
          ) : aktivna ? (v!.tip === 'kg' ? `${kgTekst || naslov.kg || '–'} × ${unos.rep || (zag ? sivo.rep : naslov.rep) || (cilj?.amrap ? `${cilj.ponavljanja}+` : '–')}` : v!.tip === 'ponavljanja' ? `${unos.rep || naslov.rep || '–'}${v!.pomoc && parseBroj(unos.pomoc) ? ` (assist ${unos.pomoc})` : ''}` : stoperica ? trajanjeSerije(sekundeStoperice()) : `${unos.sek || naslov.sek || '–'} ${minute ? 'min' : 's'}`)
            : cilj ? <span className="sporedno" style={{ fontWeight: 400 }}>{cilj.kg ? `${broj(cilj.kg, jed)} × ` : ''}{cilj.ponavljanja}{cilj.amrap ? '+' : ''}</span> : ''}
        </td>
        <td className="za-krug"><Krug gotov={!!s} puls={!!s && s.id === upravoId} /></td>
      </tr>
    );
  };

  /** The set number that switches the set being logged between a working set and a warm-up (W). */
  const zagPrekidac = (oznaka: string) => (
    <button type="button" className={`set-prekidac${zag ? ' zag' : ''}`} aria-pressed={zag} aria-label={`Set ${oznaka}: warm-up set`} onClick={() => setZag(!zag)}>
      {zag ? 'W' : oznaka}
    </button>
  );

  return (
    <main className={`ekran bez-nav trening${naZagrijavanju ? ' na-zagrijavanju' : ''}`} style={{ paddingBottom: visinaDna + 12 }}>
      {istezanjeOtvoreno && (
        <IstezanjeEkran istezanja={istezanja}
          onGotovo={async () => { await azurirajTrening(t.id!, { istezanje: true }); setIstezanjeOtvoreno(false); setSheet('zavrsi'); }}
          onPreskoci={async () => { await azurirajTrening(t.id!, { bezIstezanja: true }); setIstezanjeOtvoreno(false); setSheet('zavrsi'); }}
          onNatrag={() => setIstezanjeOtvoreno(false)} />
      )}
      {pripremaEkran && (
        <PripremaEkran zagrijavanje={zagrijavanjeOpis} razgibavanje={razgibavanje}
          onGotovo={() => azurirajTrening(t.id!, { zagrijavanje: true, zglobovi: true })}
          onPreskoci={() => azurirajTrening(t.id!, { bezPripreme: true })} />
      )}
      <header className="trening-glava">
        <button type="button" className="ikona-gumb" aria-label="Back to Today, the workout stays open" onClick={() => navigate('/')}><Ikona ime="dolje2" velicina={20} /></button>
        <div className="stup trening-glava-sredina">
          <span className="trening-glava-naziv">{t.danNaziv}{t.mjesto && t.vrsta !== 'trup' ? ` · ${MJESTA.find(([m]) => m === t.mjesto)?.[1].toLowerCase()}` : ''}</span>
          <span className="sporedno tablicni">
            <span aria-label="Workout time">{formatVrijeme(proteklo)}</span>{t.vjezbe.length > 0 && ` · ${idx + 1} of ${t.vjezbe.length}`}
          </span>
        </div>
        <button type="button" className="gumb mali" onClick={() => otvoriKraj()}>Finish</button>
      </header>

      {t.vjezbe.length > 0 && (
        <button type="button" onClick={() => setSheet('popis')} aria-label={`Exercise ${idx + 1} of ${t.vjezbe.length}, show all`}
          style={{ display: 'grid', gridTemplateColumns: `repeat(${t.vjezbe.length}, minmax(0, 1fr))`, gap: 4, background: 'none', border: 0, padding: '20px 0', margin: '-16px 0' }}>
          {t.vjezbe.map((x, i) => {
            const gotova = ove.some((s) => s.vjezbaId === x.vjezbaId && !s.zagrijavanje);
            const sa = t.vjezbe[i + 1]?.uz;
            return <span key={i} style={{ height: 4, borderRadius: 2, marginRight: sa ? -4 : 0, background: i === idx ? 'var(--primary)' : gotova ? 'var(--text)' : x.uz || sa ? 'var(--ss)' : 'var(--track)', opacity: (x.uz || sa) && i !== idx && !gotova ? 0.35 : 1 }} />;
          })}
        </button>
      )}


      {uputaVidljiva && (
        <Sheet naslov="Your first workout" onZatvori={procitajUputu}>
          {/* The number is the real one: what is tapped here is already set on the screen behind. */}
          {naZagrijavanju ? (<>
            <div className="uputa-red zag">
              <span className="set-prekidac zag" aria-hidden="true">W</span>
              <span>{tezina(zagRedovi[0].kg, v!)} × {zagRedovi[0].ponavljanja}</span>
              <Krug zag />
            </div>
            <p className="sporedno mali">Start with the light {zagRedovi.length > 1 ? 'sets marked W. Tap the circle when one is done. They aren\'t rated and don\'t' : 'set marked W. Tap the circle when it\'s done. It isn\'t rated and doesn\'t'} count for your rank.</p>
          </>) : prvaLagana && (<>
            <button type="button" className={`uputa-red${zag ? ' zag' : ''}`} aria-pressed={zag} onClick={() => setZag(!zag)}>
              <span className={`set-prekidac${zag ? ' zag' : ''}`} aria-hidden="true">{zag ? 'W' : '1'}</span>
              <span>{zag ? 'Now it\'s a warm-up' : 'Tap the 1 to warm up'}</span>
              <Krug zag={zag} />
            </button>
            <p className="sporedno mali">Do one light set first: about half the weight, 10 easy reps. It isn't rated and doesn't count for your rank.</p>
          </>)}
          <ol className="uputa-popis">
            <li>Pick a weight you can lift with clean form for the reps shown, and type it in.</li>
            <li>After each set, tap how it felt, then <strong>Save</strong>. The rest timer starts by itself.</li>
            <li>From the next workout on, the app fills in the weights and raises them when you're ready.</li>
          </ol>
          <button type="button" className="gumb glavni" onClick={procitajUputu}>Okay</button>
        </Sheet>
      )}

      {!v || !pv ? (
        <section className="kartica prazno">
          <p>No exercises in this workout yet.</p>
          <button type="button" className="gumb glavni" onClick={() => setSheet('dodaj')}><Ikona ime="plus" />Add exercise</button>
        </section>
      ) : (
        <>
          {clanoviSuperserije.length > 1 && (
            <fieldset className="superserija" aria-label={`Superset ${slovoSuperserije(clanoviSuperserije[0])}: one set of each, rest after the last`}>
              <legend className="superserija-legenda" aria-hidden="true">Superset {slovoSuperserije(clanoviSuperserije[0])}</legend>
              <div className="superserija-koraci">
                {clanoviSuperserije.map((j) => (
                  <button key={j} type="button" className={j === idx ? 'aktivan' : ''} aria-current={j === idx ? 'step' : undefined} onClick={() => setIdx(j)}>
                    <span className="superserija-broj">{oznakaUSuperseriji(j)}</span>
                    <span className="superserija-naziv">{p.vjezbe.get(t.vjezbe[j].vjezbaId)?.naziv}</span>
                  </button>
                ))}
              </div>
            </fieldset>
          )}
          <div ref={listRef} key={`${idx}-${pv.vjezbaId}`} className={`vjezba-prijelaz ${smjer.current}`}>
          <section className="stup vjezba-glava">
            <div className="vjezba-naslov">
              <h1>{v.naziv}</h1>
              {/* The figure is one tap from how it's done, where the question comes up. */}
              {!v.vlastita && <button type="button" className="kako-gumb" aria-label="How to do it" onClick={() => setSheet('kako')}><SlicicaVjezbe v={v} /></button>}
            </div>
            <div className="vjezba-meta">
              <span>
                {pv.serije} {pv.serije === 1 ? 'set' : 'sets'} · {v.tip === 'vrijeme' ? ciljVremena(v) : pv.repMin === pv.repMax ? `${pv.repMin} reps` : `${pv.repMin}–${pv.repMax} reps`}
                {pv.rpe ? ` @ RPE ${br(pv.rpe)}` : ''}{pv.posto && !pv.setovi ? ` · ${br(pv.posto)}% of 1RM` : ''}{pv.amrap ? ' · last set all-out' : ''}{v.poRuci ? ` · ${jed} per dumbbell` : ''}
              </span>
              <button type="button" className="bol-cip" aria-label="Something hurts?" onClick={() => { setBolZglob(null); setSheet('bol'); }}>Hurts?</button>
              <button type="button" className="vise-gumb" aria-label="More for this exercise" onClick={() => setSheet('vise')}><Ikona ime="vise" velicina={20} debljina={3} /></button>
            </div>
            {t.tjedan && (
              <span className="sporedno" style={{ fontSize: 14 }}>
                Week {t.tjedan}{t.faza ? ` · ${t.faza}` : ''}{(() => { const n = p.plan?.faze?.find((f) => f.naziv === t.faza)?.napor; return n ? ` · ${n}` : ''; })()}
              </span>
            )}
            {p.profil.biljeske?.[v.id] && <span className="red" style={{ fontSize: 14, gap: 8, alignItems: 'flex-start' }}><span style={{ color: 'var(--text2)', flex: 'none', paddingTop: 4 }}><Ikona ime="olovka" velicina={15} /></span><span style={{ whiteSpace: 'pre-wrap', minWidth: 0 }}>{p.profil.biljeske[v.id]}</span></span>}
            {/* What to lift is for before the first set; after it the last set in the table says it. */}
            {savjet && !naPostotku && normalne.length === 0 && <p className="sporedno savjet-red">{savjet.poruka}</p>}
            {prvaLagana && (
              <span className="zag-preporuka">
                <span className="zag-oznaka">W</span> {zag ? 'About half the weight, 10 easy reps.' : 'One light set first: tap the 1 for a warm-up.'}
              </span>
            )}
          </section>

          {naPostotku && (
            <section className="kartica uska" style={{ gap: 8 }}>
              {jedanRM && !mijenjamRM ? (
                <div className="red razmak">
                  <span style={{ fontSize: 14 }}>Weights from your 1RM: <strong>{tezina(jedanRM, v, 1)}</strong> <span className="sporedno">{unesenRM ? '(entered)' : '(estimated from your sets)'}</span></span>
                  <button type="button" className="tekst-gumb mali" onClick={() => { setRmUnos(jedanRM ? br(izKg(jedanRM, jed), 1) : ''); setMijenjamRM(true); }}>Change</button>
                </div>
              ) : (
                <>
                  <span style={{ fontSize: 14 }}>{jedanRM ? 'Your 1RM for this exercise' : 'This plan works from your 1RM. Enter the most you can lift once, or a good guess.'}</span>
                  <div className="red" style={{ gap: 8 }}>
                    <label className="polje" style={{ flex: 1 }}><span>1RM ({jed})</span><input autoComplete="off" inputMode="decimal" value={rmUnos} onChange={(e) => setRmUnos(e.target.value.replace(/[^0-9.,]/g, '').replace(',', '.').slice(0, 6))} placeholder="100" /></label>
                    <button type="button" className="gumb mali" style={{ alignSelf: 'flex-end' }} disabled={!parseBroj(rmUnos)} onClick={async () => {
                      await postaviMaks(v.id, uKile(rmUnos));
                      setMijenjamRM(false);
                      const c = ciljReda(normalne.length);
                      const kg = (c && (pv.setovi?.[normalne.length]?.posto ?? pv.posto)) ? kilazaIzPostotka(pv.setovi?.[normalne.length]?.posto ?? pv.posto!, uKile(rmUnos), korak(v)) : null;
                      if (kg && c) setNaslov(unosZa({ kg, ponavljanja: c.amrap ? undefined : c.ponavljanja }));
                    }}>Save</button>
                  </div>
                </>
              )}
            </section>
          )}

          {napomena && (
            <section className="kartica uska" role="note" style={{ gap: 4, borderColor: 'var(--reward)' }}>
              <strong className="red" style={{ gap: 8, fontSize: 14, color: 'var(--reward)' }}><Ikona ime="bol" velicina={16} />{napomena.naslov}</strong>
              <span style={{ fontSize: 14 }}>{napomena.tekst}</span>
              <button type="button" className="tekst-gumb mali" style={{ alignSelf: 'flex-start', color: 'var(--text2)' }} onClick={() => sakrijSavjet(v.id)}>Don't show again for this exercise</button>
            </section>
          )}

          <table className="serije">
            {/* Fixed widths: nothing moves sideways while numbers are typed or a set turns done. */}
            <colgroup><col className="st-set" /><col className="st-prosli" /><col /><col className="st-krug" /></colgroup>
            <thead>
              <tr>
                <th>Set</th><th>Last time</th><th>Today</th>
                <th style={{ position: 'relative' }}>
                  {naZagrijavanju ? <button type="button" className="preskoci-zag" aria-label="Skip warm-up sets" onClick={preskociZagrijavanje}>Skip<span> warm-up sets</span></button> : <span className="sr">Done</span>}
                </th>
              </tr>
            </thead>
            <tbody>
              {!naZagrijavanju && redUkratko}
              {!sazeto && serijeVjezbe.filter((s) => s.zagrijavanje).map((s) => (
                <tr key={s.id}>
                  <td>{s.id === uredi ? zagPrekidac('W') : <span className="zag-oznaka">W</span>}</td>
                  <td className="sporedno">–</td>
                  <td><button type="button" onClick={() => urediSeriju(s)} style={{ background: 'none', border: 0, padding: 0, color: 'var(--text2)', minHeight: 44 }}>{opisSerije(s, v, true)}</button></td>
                  <td className="za-krug"><span className="sr">Warm-up done</span><Krug gotov /></td>
                </tr>
              ))}
              {zagRedovi.slice(0, sazeto ? 1 : undefined).map((z, i) => (<Fragment key={`zag-${i}`}>
                <tr className={naZagrijavanju && i === 0 ? 'aktivna' : ''}>
                  <td><span className="zag-oznaka">W</span></td>
                  <td className="sporedno">–</td>
                  <td className={naZagrijavanju && i === 0 ? '' : 'sporedno'} style={naZagrijavanju && i === 0 ? { fontWeight: 700, color: 'var(--primary-tekst)' } : undefined}>
                    {naZagrijavanju && i === 0 ? `${kgTekst || broj(z.kg, jed)} × ${unos.rep || z.ponavljanja}` : `${broj(z.kg, jed)} × ${z.ponavljanja}`}
                  </td>
                  <td className="za-krug">
                    <button type="button" aria-label={`Done: warm-up ${broj(z.kg, jed)} × ${z.ponavljanja}`} disabled={zauzeto} onClick={() => odradiZagrijavanje(z)}><Krug zag /></button>
                  </td>
                </tr>
                {i === 0 && !p.profil.uputaZagrijavanja && <tr className="red-uputa"><td colSpan={4}>Tap the circle when a set is done.</td></tr>}
              </Fragment>))}
              {naZagrijavanju && redUkratko}
              {Array.from({ length: brojRedova }, (_, i) => sazeto && !(jednaGotova && i === 0) && (naZagrijavanju || i !== normalne.length) ? null : redSerije(normalne[i], prosliNormalne[i], String(i + 1), `Edit set ${i + 1}`, iduca === 'radna' && i === normalne.length && !naZagrijavanju, ciljReda(i)))}
              {dropRedovi.length > 0 && !(sazeto && iduca !== 'drop') && (
                <tr className="drop-razdjel"><td colSpan={4}><span><strong>Drop set</strong> · about 20% lighter, to failure</span></td></tr>
              )}
              {dropRedovi.map((x, i) => sazeto && (x || iduca !== 'drop') ? null : redSerije(x, prosliDrop[i], 'D', 'Edit drop set', !x && iduca === 'drop'))}
            </tbody>
          </table>
          {!unosVidljiv && (
            <section className="kartica uska red" style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Krug gotov />
              <span style={{ flex: 1 }}>All sets done.</span>
              <button type="button" className="gumb mali" onClick={() => promijeniBrojSerija(1)}><Ikona ime="plus" velicina={16} />Add set</button>
            </section>
          )}

          {unosVidljiv && (<>
          <div className={smith ? 'unosi unos-tri' : 'unosi'} onKeyDown={naSljedecePolje} style={{ display: 'grid', gridTemplateColumns: smith ? 'repeat(3, minmax(0, 1fr))' : v.tip === 'kg' || v.pomoc ? 'repeat(2, minmax(0, 1fr))' : '1fr', gap: smith ? 10 : 12 }}>
            {v.tip === 'ponavljanja' && v.pomoc && (
              <label className="unos"><span>Assistance ({jed})</span>
                <input type="text" inputMode="decimal" enterKeyHint="next" autoComplete="off" value={unos.pomoc} placeholder="none" onChange={(e) => setUnos({ ...unos, pomoc: e.target.value.replace(/[^0-9.,]/g, '').replace(',', '.').slice(0, 5) })} />
              </label>
            )}
            {smith && (<>
              <label className="unos"><span>Plates ({jed})</span>
                <input type="text" inputMode="decimal" enterKeyHint="next" autoComplete="off" value={unos.kg} placeholder={sivePloce || '0'} onChange={(e) => setUnos({ ...unos, kg: e.target.value.replace(/[^0-9.,]/g, '').replace(',', '.').slice(0, 6) })} />
              </label>
              <label className="unos"><span>Bar ({jed})</span>
                <input type="text" inputMode="decimal" enterKeyHint="next" autoComplete="off" value={sipkaTekst} placeholder="0" onBlur={(e) => spremiSipku(e.target.value)}
                  onChange={(e) => setSipkaTekst(e.target.value.replace(/[^0-9.,]/g, '').replace(',', '.').slice(0, 5))} />
              </label>
            </>)}
            {v.tip === 'kg' && !smith && (
              <label className="unos"><span>Weight ({jed}{v.poRuci ? ' each' : sipkaVjezbe !== null ? ', with bar' : ''})</span>
                <input type="text" inputMode="decimal" enterKeyHint="next" autoComplete="off" value={unos.kg} placeholder={sivo.kg || '0'} onChange={(e) => setUnos({ ...unos, kg: e.target.value.replace(/[^0-9.,]/g, '').replace(',', '.').slice(0, 6) })} />
              </label>
            )}
            {v.tip !== 'vrijeme' && (
              <label className="unos"><span>Reps</span>
                <input type="text" inputMode="numeric" enterKeyHint="done" autoComplete="off" value={unos.rep} placeholder={sivo.rep || '0'} onChange={(e) => setUnos({ ...unos, rep: e.target.value.replace(/\D/g, '').slice(0, 3) })} onKeyDown={(e) => {
                  if (e.key !== 'Enter') return;
                  if (naZagrijavanju) void odradiZagrijavanje(zagRedovi[0], true);
                  // Android's keyboard has a tick, iPhone's doesn't: without the rating it only makes room for the question.
                  else if (faliSamoNapor) e.currentTarget.blur();
                  else void spremi();
                }} />
              </label>
            )}
            {v.tip === 'vrijeme' && (
              <div className="red" style={{ alignItems: 'stretch' }}>
                <label className="unos" style={{ flex: 1 }}><span>{minute ? 'Minutes' : 'Seconds'}</span>
                  <input type="text" inputMode={minute ? 'decimal' : 'numeric'} autoComplete="off" value={stoperica ? (minute ? formatVrijeme(sekundeStoperice()) : String(sekundeStoperice())) : unos.sek} readOnly={!!stoperica} placeholder={naslov.sek || '0'}
                    onChange={(e) => setUnos({ ...unos, sek: minute ? e.target.value.replace(/[^0-9.,]/g, '').replace(',', '.').slice(0, 5) : e.target.value.replace(/\D/g, '').slice(0, 4) })} />
                </label>
                <button type="button" className="gumb" style={{ minWidth: 110 }} onClick={() => {
                  if (stoperica) { setUnos({ ...unos, sek: minute ? br(sekundeStoperice() / 60, 2) : String(sekundeStoperice()) }); setStoperica(null); } else setStoperica(Date.now());
                }}>{stoperica ? 'Stop' : 'Stopwatch'}</button>
              </div>
            )}
          </div>
          {uredi && (
            <div className="red razmak zag-red">
              <span className="sporedno mali">Editing a set</span>
              <button type="button" className="tekst-gumb" style={{ color: 'var(--danger)' }} onClick={async () => { await obrisiSeriju(uredi); prekiniUredivanje(pocetniUnos(serijeVjezbe.filter((s) => s.id !== uredi))); }}>Delete</button>
            </div>
          )}
          {smith && !sipkaTekst && (
            <span className="sporedno" style={{ fontSize: 14 }}>Type your Smith bar's weight once.</span>
          )}
          {smith && !uredi && sipkaTekst && p.profil.smithSipka !== undefined && sipkaUnosa !== p.profil.smithSipka && (
            <span className="sporedno" style={{ fontSize: 14 }}>A {tezina(sipkaUnosa, v)} bar for this workout only. Settings keep {tezina(p.profil.smithSipka, v)}.</span>
          )}
          {greskaUnosa && <p role="alert" style={{ color: 'var(--danger)', fontSize: 14 }}>{greskaUnosa}</p>}
          {!greskaUnosa && (kat || sipkaVjezbe !== null) && (
            <div className="ispod-unosa">
              {sipkaVjezbe !== null && (kgUnosa ?? uKile(sivo.kg) ?? 0) > 0 && <span className="sporedno">{opisPloca((kgUnosa ?? uKile(sivo.kg))!, sipkaVjezbe, jed)}</span>}
              {kat && !naZagrijavanju && <CiljCip key={`${v.id}-${cilj?.dosegnuto?.naziv ?? ''}`} skupina={KATEGORIJE_NAZIVI[kat.kategorija]} sada={kat.info} cilj={cilj} opis={opisCilja} upisano={donosiCilj} />}
            </div>
          )}
          {v.tip !== 'vrijeme' && !zag && !naZagrijavanju && (
            <div className={`napor-kutija${faliSamoNapor ? ' fali' : ''}`} role="group" aria-label={pitanjeNapora}>
              <span>{pitanjeNapora}</span>
              <div className="red" style={{ gap: 8, flexWrap: 'wrap' }}>
                {p.profil.ocjenjivanje === 'rir' ? RIR_OPCIJE.map((o) => (
                  <button key={o.v} type="button" className="cip krug-cip" title={o.opis} aria-label={`${o.naziv} RIR: ${o.opis}`} aria-pressed={jeNapor({ rir: o.v })}
                    onClick={() => birajNapor({ rir: o.v })}>{o.naziv}</button>
                )) : p.profil.ocjenjivanje === 'rpe' ? RPE_OPCIJE.map((o) => (
                  <button key={o.v} type="button" className="cip" title={o.opis} aria-label={`RPE ${o.v}: ${o.opis}`} aria-pressed={jeNapor({ rpe: o.v })} style={{ minWidth: 0, padding: '0 12px' }}
                    onClick={() => birajNapor({ rpe: o.v })}>{br(o.v)}</button>
                )) : (['lako', 'taman', 'tesko'] as Ocjena[]).map((o) => (
                  <button key={o} type="button" className="cip" aria-pressed={jeNapor({ ocjena: o })} onClick={() => birajNapor({ ocjena: o })}>
                    {o === 'lako' ? 'Easy' : o === 'taman' ? 'Just right' : 'Hard'}
                  </button>
                ))}
              </div>
            </div>
          )}
          </>)}

          </div>
        </>
      )}

      {v && (
        <div className="dno" ref={dnoRef}>
          {odmorVidljiv && (
            <div className={`odmor${odmorPreostalo === 0 ? ' gotov' : ''}`}>
              <span className="odmor-broj" aria-label={odmorPreostalo! > 0 ? `Rest ${formatVrijeme(odmorPreostalo!)}` : 'Rest is over'}>{odmorPreostalo! > 0 ? formatVrijeme(odmorPreostalo!) : 'Go'}</span>
              <span className="odmor-oznaka" role="status">{odmorPreostalo! > 0 ? 'Rest' : 'Rest is over'}</span>
              {odmorPreostalo! > 0 && (<>
                <button type="button" className="odmor-gumb" aria-label="15 seconds less" onClick={() => pomakniOdmor(-15)}>−15</button>
                <button type="button" className="odmor-gumb" aria-label="15 seconds more" onClick={() => pomakniOdmor(15)}>+15</button>
              </>)}
              <div className="odmor-traka"><span style={{ transform: `scaleX(${odmorPreostalo! > 0 ? odmorPreostalo! / odmorUkupno : 0})` }} /></div>
              <button type="button" className="gumb mali" onClick={() => setOdmorDo(null)}>{odmorPreostalo! > 0 ? 'Skip' : 'Close'}</button>
            </div>
          )}
          <div className="dno-red">
            <button type="button" className="dno-strelica" aria-label="Previous" disabled={idx === 0} onClick={() => listaj(-1)}><Ikona ime="natrag" velicina={20} /></button>
            {unosVidljiv && naZagrijavanju ? (
              <button type="button" className="gumb glavni dvoredni" aria-describedby="dalje-opis" disabled={zauzeto || !!greskaUnosa} onClick={() => odradiZagrijavanje(zagRedovi[0], true)}>
                <span>Save {kgTekst || broj(zagRedovi[0].kg, jed)} × {unos.rep || zagRedovi[0].ponavljanja}</span>{podnaslov}
              </button>
            ) : unosVidljiv && ceka ? (
              <button type="button" className="gumb glavni dvoredni ceka" aria-describedby="dalje-opis" disabled>
                <span>{ceka === 'napor' ? traziNapor : traziUnos}</span>{podnaslov}
              </button>
            ) : unosVidljiv ? (
              <button type="button" className="gumb glavni dvoredni" aria-describedby="dalje-opis" disabled={!valjano || spremam} onClick={() => void spremi()}>
                <span>{uredi ? 'Save change' : iduca === 'drop' && !zag ? 'Save drop set' : `Save ${stoSprema()}`}</span>{podnaslov}
              </button>
            ) : (
              <button type="button" className="gumb glavni dvoredni" aria-describedby="dalje-opis" onClick={() => dalje()}><span>{sveGotovo ? 'Finish workout' : 'Next exercise'}</span>{podnaslov}</button>
            )}
            <button type="button" className="dno-strelica" aria-label="Next" disabled={zadnjaVjezba} onClick={() => listaj(1)}><Ikona ime="strelica" velicina={20} /></button>
          </div>
          {/* Where the set leads is written small inside the main button; out of it only for screen readers. */}
          {daljeOpis && <span id="dalje-opis" className="sr">{daljeOpis}</span>}
          <span className="sr" role="status">{upravoRekord ? 'New personal record' : ''}</span>
          {uredi && <button type="button" className="tekst-gumb mali" style={{ alignSelf: 'center', minHeight: 32 }} onClick={() => prekiniUredivanje()}>Cancel editing</button>}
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
              <ul className="popis kartica">
                {opcije.map((o) => (
                  <li key={o.id}>
                    <button type="button" className="popis-red" onClick={async () => { setIdx(await zamijeniVjezbu(t.id!, idx, v.id, o.id)); setSheet(null); }}>
                      <span className="stup" style={{ gap: 0 }}><strong>{o.naziv}</strong><span className="sporedno mali">{o.standard ? 'Counts for rank' : 'Doesn\'t count for rank'}</span></span>
                      <Ikona ime="strelica" velicina={18} />
                    </button>
                  </li>
                ))}
              </ul>
            </>) : <p className="sporedno">There's no good swap with this equipment. Skip the exercise today.</p>;
          })()}
          <button type="button" className="gumb" onClick={() => { setSheet(null); preskoci(); }}>Skip this exercise today</button>
          <p className="sporedno mali">If the pain doesn't go away or is sharp, stop the workout and see a doctor or physiotherapist.</p>
        </Sheet>
      )}

      {sheet === 'popis' && (
        <Sheet naslov="Exercises in this workout" onZatvori={() => setSheet(null)}>
          <ul className="popis kartica">
            {t.vjezbe.map((x, i) => {
              const gotove = ove.filter((s) => s.vjezbaId === x.vjezbaId && !s.zagrijavanje).length;
              return (
                <li key={i}>
                  <button type="button" className="popis-red" onClick={() => { setIdx(i); setSheet(null); }} aria-current={i === idx ? 'step' : undefined}>
                    <span style={{ fontWeight: i === idx ? 700 : 500 }}>{oznakaUSuperseriji(i) && <span className="ss-znak">{oznakaUSuperseriji(i)}</span>}{p.vjezbe.get(x.vjezbaId)?.naziv ?? x.vjezbaId}</span>
                    <span className="sporedno">{preskocene.has(x.vjezbaId) ? 'Skipped' : `${gotove}/${x.serije}`}</span>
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
          onOdaberi={async (x) => { setIdx(await zamijeniVjezbu(t.id!, idx, v.id, x.id)); setSheet(null); }} />
      )}


      {sheet === 'vise' && v && pv && (
        <Sheet naslov={v.naziv} onZatvori={() => setSheet(null)}>
          <ul className="popis kartica">
            {([
              ['How to do it', () => setSheet('kako')],
              pv.serije < 12 && ['One more set today', () => { void promijeniBrojSerija(1); setSheet(null); }],
              pv.serije > najmanjeSerija && ['One set fewer today', () => { void promijeniBrojSerija(-1); setSheet(null); }],
              ['Swap exercise', () => setSheet('zamijeni')],
              [p.profil.biljeske?.[v.id] ? 'Edit note' : 'Add note', () => setSheet('biljeska')],
              v.tip === 'kg' && normalne.length === 0 && zagRedovi.length === 0 && !serijeVjezbe.some((s) => s.zagrijavanje) && radnaKg
                && zagrijavajuce(radnaKg, korak(v), najlaksaKg).length > 0
                && ['Add warm-up sets', () => { setZagPlan(zagrijavajuce(radnaKg, korak(v), najlaksaKg)); setSheet(null); }],
              autoRampa.length > 0 && ['Turn off warm-up sets', () => { void azurirajProfil({ zagSerije: false }); setSheet(null); }],
              (v.tip === 'kg' || v.pomoc) && [jed === 'kg' ? 'This one is in lbs' : 'This one is in kg', () => { void postaviJedinicuVjezbe(v.id, jed === 'kg' ? 'lbs' : 'kg'); setSheet(null); }],
              ['Add exercise', () => setSheet('dodaj')]
            ].filter(Boolean) as [string, () => void][]).map(([naziv, radnja]) => (
              <li key={naziv}><button type="button" className="popis-red" onClick={radnja}><span style={{ fontWeight: 600 }}>{naziv}</span><Ikona ime="strelica" velicina={18} /></button></li>
            ))}
          </ul>
        </Sheet>
      )}

      {sheet === 'kako' && v && (
        <Sheet naslov={v.naziv} onZatvori={() => setSheet(null)}>
          <MisiciVjezbe v={v} />
          <KakoSeRadi v={v} />
        </Sheet>
      )}

      {sheet === 'biljeska' && v && (
        <Sheet naslov={`Note: ${v.naziv}`} onZatvori={() => setSheet(null)}>
          <p className="sporedno">For example seat height, grip or machine.</p>
          <form className="stup" style={{ gap: 12 }} onSubmit={async (e) => {
            e.preventDefault();
            await spremiBiljesku(v.id, String(new FormData(e.currentTarget).get('biljeska') ?? ''));
            setSheet(null);
          }}>
            <textarea name="biljeska" rows={3} defaultValue={p.profil.biljeske?.[v.id] ?? ''} maxLength={200} aria-label="Note" autoFocus />
            <button type="submit" className="gumb glavni">Save note</button>
          </form>
        </Sheet>
      )}

      {sumnja && v && (
        <PotvrdaUnosa sumnja={sumnja} v={v} onIspravi={() => setSumnja(null)}
          onPrijedlog={(x) => void spremi(x, true)} onTocno={() => void spremi(sumnja.vrijednosti, true)} />
      )}
      {sheet === 'zavrsi' && (
        <Sheet naslov="Finish workout?" onZatvori={() => setSheet(null)}>
          {ove.length === 0 ? (
            <>
              <p className="sporedno">No sets yet. You can discard the workout and nothing will be saved.</p>
              <DrziGumb onPotvrdi={obrisi}>Hold to discard workout</DrziGumb>
            </>
          ) : (
            <>
              <p>{mn(ove.filter((s) => !s.zagrijavanje).length, 'working set')} in {formatVrijeme(Math.max(0, (krajTreninga(ove, new Date(sada)).getTime() - pocetak.getTime()) / 1000))}.</p>
              <label className="polje"><span>Workout note (optional)</span>
                <PoljeKojePamti kao="textarea" rows={2} maxLength={300} pocetno={t.biljeska ?? ''} onSpremi={(s) => azurirajTrening(t.id!, { biljeska: odrezi(s.trim(), 300) || undefined })} placeholder="How it went, what to change next time" />
              </label>
              {!t.vrsta && ove.some((s) => !s.zagrijavanje) && minutaTreninga({ datum: pocetak.toISOString(), zavrseno: krajTreninga(ove, new Date(sada)).toISOString() }) < XP.minMinuta && (
                <p className="sporedno" style={{ fontSize: 14 }}>Under {XP.minMinuta} minutes: no XP. Only ranks and PRs count it.</p>
              )}
              <button type="button" className="gumb glavni" disabled={spremam} onClick={zavrsi}>Finish and see points</button>
              <DrziGumb onPotvrdi={obrisi}>Hold to delete workout</DrziGumb>
            </>
          )}
        </Sheet>
      )}
    </main>
  );
}
