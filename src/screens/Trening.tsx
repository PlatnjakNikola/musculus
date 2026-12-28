import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import {
  azurirajProfil,
  azurirajTrening, dodajVjezbuUTrening, obrisiSeriju, obrisiTrening, postaviJedinicuVjezbe, postaviMaks, promijeniSerije, sakrijSavjet, spremiBiljesku, spremiSeriju, zamijeniUPlanu, zamijeniVjezbu, zavrsiTrening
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
import { KoraciSerije, type Korak } from '../components/KoraciSerije';
import { OcjenaSerije } from '../components/OcjenaSerije';
import { OdmorTraka } from '../components/OdmorTraka';
import { PripremaPopis } from '../components/PripremaPopis';
import { RedVjezbe } from '../components/RedVjezbe';
import { Tipkovnica } from '../components/Tipkovnica';
import { DrziGumb } from '../components/DrziGumb';
import { IstezanjeEkran } from '../components/IstezanjeEkran';
import { useNatrag } from '../lib/android';
import { opisPlana, stavkeDana, teretDana } from '../lib/danas';
import { istezanjaZa, minutaIstezanja } from '../lib/istezanje';
import { utipkaj, type Polje } from '../lib/tipkovnica';
import { Ucitavanje } from '../components/Ucitavanje';
import { KATEGORIJE_NAZIVI, MJESTA, NAZIV_MISICA, ZGLOBOVI } from '../data/vjezbe';
import { useJosUcitava, useStanje } from '../kontekst';
import { br, ciljVremena, imeIOprema, mn, opisSerije, parseBroj, pocetneSerije, serijeUkratko, formatVrijeme, trajanjeSerije, uMinutama } from '../lib/format';
import { kontekstIz, zamjene } from '../lib/plan';
import { korak, prijedlogIzProslih, prosliTreninziVjezbe } from '../lib/progresija';
import { ciljUTreningu, donosi } from '../lib/rangCilj';
import { kilazaIzPostotka } from '../lib/faze';
import { PLOCE, ploceZaKilazu, POLJE_SIPKE, sipkaZa, vrstaSipke } from '../lib/ploce';
import { broj, izKg, jedinicaZa, procitajTezinu, tezina } from '../lib/jedinice';
import { procjena1RM } from '../lib/rang';
import { naporSerije, ocjenaUStupcu, poljaNapora, type Napor, type NacinOcjene } from '../lib/rpe';
import { grupa, imaDrop, kilazaDropa, nakonSerije, napravljeno, sljedecaSerija, zadaniOdmor } from '../lib/tok';
import { jeSlozena, preostalaRampa, PREDLOZENO_RAZGIBAVANJE, PREDLOZENO_ZAGRIJAVANJE, zagrijavajuce, type ZagrijavajucaSerija } from '../lib/zagrijavanje';
import { napomenaZaVjezbu } from '../lib/savjeti';
import { zapamtiOdmor } from '../lib/obavijesti';
import { pripremiZvuk } from '../lib/zvuk';
import { naVrh, pomakniEkran } from '../lib/naVrh';
import { rekordneSerije } from '../lib/analiza';
import { NAJVISE_KG, NAJVISE_POMOCI, sumnjivaSerija, type Sumnja, type Vrijednosti } from '../lib/sumnja';
import { vibriraj } from '../lib/vibracija';
import { minutaTreninga, XP } from '../lib/xp';
import { krajTreninga, pocetakTreninga, procitajTijek, zapisiTijek } from '../lib/tijek';
import { odrezi } from '../lib/tekst';
import type { Jedinica, PlanVjezba, RangKategorija, Serija, Vjezba, Zglob } from '../types';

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
/** The boxes of the set being typed; the bar's is over the table, for all of them. */
type Kutija = keyof Unos | 'sipka';
const POLJA: Record<Kutija, Polje> = {
  kg: { najvise: 6, decimale: true }, sipka: { najvise: 5, decimale: true }, pomoc: { najvise: 5, decimale: true },
  rep: { najvise: 3, decimale: false }, sek: { najvise: 4, decimale: false }
};
/** The rating's column in the table, and its name in the steps over the number pad. */
const STUPAC_OCJENE: Record<NacinOcjene, [string, string]> = { osjecaj: ['Feel', 'Feel'], rir: ['Left', 'Reps left'], rpe: ['RPE', 'RPE'] };

/** Cardio shows minutes in the box, everything else seconds. */
const unosIz = (s?: { kg?: number; ponavljanja?: number; sekunde?: number; pomoc?: number } | null, minute = false, j: Jedinica = 'kg'): Unos => ({
  kg: broj(s?.kg, j), rep: s?.ponavljanja ? String(s.ponavljanja) : '', sek: s?.sekunde ? (minute ? br(s.sekunde / 60, 2) : String(s.sekunde)) : '', pomoc: broj(s?.pomoc, j)
});
/**
 * A new set starts with empty weight and reps: the suggestion (today's last set, the progression or a
 * percentage) only shows in grey, and is what's saved when the set is rated without typing anything else. Assistance is a
 * machine setting, so it carries over.
 */
const prazanUnos = (naslov: Unos): Unos => ({ kg: '', rep: '', sek: '', pomoc: naslov.pomoc });

/** Empty, or a number: "52.5." is neither. */
const citljivo = (tekst: string) => !tekst || parseBroj(tekst) !== undefined;

/** 45.1 + 90.2 without the binary crumbs. */
const br2 = (n: number) => Math.round(n * 100) / 100;

const NAZIV_SIPKE = { obicna: 'Bar', smith: 'Smith bar', ez: 'EZ bar' };

/** The most reps one set can have; more is a typo. */
const NAJVISE_PON = 100;
/** No bar weighs more, kg. */
const NAJTEZA_SIPKA = 40;

/** What goes on each side of the bar, so nobody does plate maths between sets; where only the plates are typed, also the total they make. */
function opisPloca(ukupnoKg: number, sipkaKg: number, j: Jedinica, ukupnoPise: boolean): string {
  // The plates are counted in the unit they are marked in.
  const [ukupno, sipka] = [izKg(ukupnoKg, j), izKg(sipkaKg, j)];
  if (ukupno < sipka) return `That's less than the ${sipka} ${j} bar. Write the total, bar included.`;
  if (ukupno === sipka) return `Just the bar: ${sipka} ${j}.`;
  const u = ploceZaKilazu(ukupno, sipka, PLOCE[j]);
  return `${ukupnoPise ? `${br(ukupno, 2)} ${j} with the bar: ` : ''}${u.poStrani.join(' + ') || 'nothing'} per side`
    + (Math.abs(u.ukupno - ukupno) > 1e-6 ? ` (that makes ${br(u.ukupno, 2)} ${j}, the plates can't make ${ukupno})` : '');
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
  /** The bar's own box, as typed; it stands open while the bar is asked about or changed. */
  const [sipkaTekst, setSipkaTekst] = useState('');
  const [sipkaOtvorena, setSipkaOtvorena] = useState(false);
  const [naslov, setNaslov] = useState<Unos>(unosIz());
  const [zag, setZag] = useState(false);
  const [uredi, setUredi] = useState<number | null>(null);
  // How hard an edited set was; a new one is saved by its rating.
  const [napor, setNapor] = useState<Napor | null>(null);
  const [odmorDo, setOdmorDo] = useState<number | null>(ostavljeno?.odmorDo ?? null);
  const [odmorUkupno, setOdmorUkupno] = useState(ostavljeno?.odmorUkupno ?? 120);
  const [stoperica, setStoperica] = useState<number | null>(ostavljeno?.stoperica ?? null);
  const [nova, setNova] = useState<Vjezba | null>(null);
  const [sheet, setSheet] = useState<'bol' | 'dodaj' | 'zamijeni' | 'dokad' | 'zavrsi' | 'biljeska' | 'kako' | 'vise' | null>(null);
  const [bolZglob, setBolZglob] = useState<Zglob | null>(null);
  const [spremam, setSpremam] = useState(false);
  const [zavrsava, setZavrsava] = useState(false);
  /** The typed set looks like a typo: asked about before it is saved. */
  const [sumnja, setSumnja] = useState<(Sumnja & { vrijednosti: Vrijednosti; ocjena: Napor | null }) | null>(null);
  /** Warm-up sets generated for this exercise, still to be done. */
  const [zagPlan, setZagPlan] = useState<ZagrijavajucaSerija[]>([]);
  const [mijenjamRM, setMijenjamRM] = useState(false);
  const [rmUnos, setRmUnos] = useState('');

  const ove = useMemo(() => (t ? p.serije.filter((s) => s.treningId === t.id).sort((a, b) => a.id! - b.id!) : []), [p.serije, t]);
  // Stretches for the muscles that worked today, for the cool-down after the last set.
  const istezanja = useMemo(() => istezanjaZa(ove, p.vjezbe, p.profil.problemi ?? []), [ove, p.vjezbe, p.profil.problemi]);
  // Opened by the end of the workout, or in the middle of it from its row on the list.
  const [istezanjeOtvoreno, setIstezanjeOtvoreno] = useState<'kraj' | 'usput' | null>(null);
  /** The warm-up opened or closed by hand; until then it's open before the first set. */
  const [pripremaRucno, setPripremaRucno] = useState<boolean | null>(null);
  /** The box being typed in, or the rating gone to from it; and whether the box was only just opened: then the first digit starts it over. */
  const [polje, setPolje] = useState<Kutija | 'ocjena' | null>(null);
  const [svjeze, setSvjeze] = useState(false);
  const kutije = useRef(new Map<Kutija, HTMLInputElement>());
  /** The rating just given, as it stood: it stays for a blink, lit, before the rest or the next set takes its place. */
  const [upravoOcijenjeno, setUpravoOcijenjeno] = useState<{ koraci: Korak[]; napor: Napor } | null>(null);
  useEffect(() => {
    if (!upravoOcijenjeno) return;
    const i = setTimeout(() => setUpravoOcijenjeno(null), 280);
    return () => clearTimeout(i);
  }, [upravoOcijenjeno]);
  /** The last two taps at the bottom of the screen: the rating comes up right under a finger that tapped Next or Skip. */
  const dodiriDna = useRef<{ x: number; y: number; kad: number }[]>([]);
  const [uputaProcitana, setUputaProcitana] = useState(false);
  // Finished warm-up sets stand in one row, until tapped.
  const [sveZag, setSveZag] = useState(false);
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
  const prosliDrop = prosli.filter((s) => s.drop);

  const savjet = v && pv ? prijedlogIzProslih(v, pv, prosliTreninzi) : null;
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

  // The bar is said once, over the table. On a Smith machine only the plates are typed; everything else still works with
  // the total. A barbell and an EZ bar are typed as the total, as it's written everywhere.
  const vrsta = v ? vrstaSipke(v) : null;
  const uPlocama = vrsta === 'smith';
  const sipkaTreninga = (v && sipkaZa(v, p.profil, t)) ?? undefined;
  // What the box holds, or, left empty, what stands in it in grey.
  const sipkaBroj = vrsta ? parseBroj(sipkaTekst) ?? izKg(sipkaTreninga ?? 0, jed) : 0;
  const sipkaUnosa = procitajTezinu(sipkaBroj, jed, sipkaTreninga)!;
  /** A Smith machine's bar can be anything, so it's asked about before the first set. Left empty, the grey 10 kg counts. */
  const cekaSipku = uPlocama && !uredi && t?.smithSipka === undefined && p.profil.smithSipka === undefined;
  const uredjivana = uredi ? p.serije.find((s) => s.id === uredi) : undefined;
  const kgOd = (tekst: string) => {
    const n = parseBroj(tekst);
    return n === undefined ? undefined : procitajTezinu(br2(n + (uPlocama ? sipkaBroj : 0)), jed, uredjivana?.kg, ranije.map((s) => s.kg));
  };
  const kgUnosa = kgOd(unos.kg);
  const radnaKg = kgUnosa ?? uKile(naslov.kg) ?? ciljReda(0)?.kg ?? savjet?.kg;
  const sipkaVjezbe = vrsta && sipkaUnosa > 0 ? sipkaUnosa : null;
  // The warm-up sets go by a bar already put in, not by one still being typed: they'd move the box from under the finger.
  const sipkaRampe = sipkaTreninga || null;
  const najlaksaKg = v ? sipkaRampe ?? korak(v) : 0;
  // Every compound lift starts with its warm-up sets, worked out from today's weight (the progression from last time,
  // or the plan's percentage): 40%, 60% and 80% for 10, 5 and 3 reps, ticked off one at a time. First time with a
  // barbell lift there's no weight to work from yet, so it's the empty bar for 10. Done ones drop off; Skip removes the rest.
  // Any other set can be made a warm-up by tapping its number, and "Add warm-up sets" ramps up to a typed weight.
  const ciljnaKg = ciljReda(0)?.kg ?? savjet?.kg;
  const slozena = !!v && jeSlozena(v);
  const autoRampa: ZagrijavajucaSerija[] = !v || !slozena || normalne.length > 0 || bezRampe.has(v.id) || p.profil.zagSerije === false ? []
    : preostalaRampa(ciljnaKg ? zagrijavajuce(ciljnaKg, korak(v), najlaksaKg) : sipkaRampe ? [{ kg: sipkaRampe, ponavljanja: 10 }] : [],
      serijeVjezbe.filter((s) => s.zagrijavanje));
  const zagRedovi = zagPlan.length ? zagPlan : autoRampa;
  // How warm-up sets are ticked off is said once, under the first one, until one is done or skipped.
  const procitajUputuZag = () => { if (!p.profil.uputaZagrijavanja) void azurirajProfil({ uputaZagrijavanja: true }); };
  const preskociZagrijavanje = () => { procitajUputuZag(); setZagPlan([]); if (v) setBezRampe((s) => new Set(s).add(v.id)); };
  const naZagrijavanju = zagRedovi.length > 0 && !uredi && !zag;
  // First time without a weight to work from: the warm-up is one light set, made by tapping the set's number.
  const prvaLagana = slozena && !ciljnaKg && !sipkaRampe && normalne.length === 0 && !serijeVjezbe.some((s) => s.zagrijavanje) && !uredi;
  // While warming up the boxes hold the warm-up set shown, in grey: type to change it, or just finish it as it is.
  const sivo = naZagrijavanju ? { ...naslov, kg: broj(zagRedovi[0].kg, jed), rep: String(zagRedovi[0].ponavljanja) }
    : prvaLagana && zag ? { ...naslov, rep: '10' } : naslov;
  // The grey plates where only they are typed: the suggested total less the bar.
  const plocaOd = (ukupno: string) => {
    const k = parseBroj(ukupno);
    return k === undefined ? '' : br(Math.max(0, k - sipkaBroj), 2);
  };
  /** What stands in grey in the weight box. */
  const sivaKg = uPlocama ? plocaOd(sivo.kg) : sivo.kg;
  /** With the reps typed the grey weight counts too: most sets repeat it, and the button says what will be saved. */
  const puno: Unos = v?.tip === 'kg' && unos.rep && !unos.kg && !uredi ? { ...unos, kg: sivaKg } : unos;
  const kgPuno = kgOd(puno.kg);
  /** The weight as this screen writes it: the plates where only they are typed. */
  const upisanaKg = uPlocama || !puno.kg || kgPuno === undefined ? puno.kg : broj(kgPuno, jed);
  /** An earlier set's numbers for the boxes: where plates are typed, its total less the bar that's used now. */
  const unosKao = (s: Serija): Unos => { const u = unosZa(s); return uPlocama ? { ...u, kg: plocaOd(u.kg) } : u; };

  // Back to this workout's bar when an edit ends, the bar is changed or another exercise has another one.
  useEffect(() => {
    if (!uredi) setSipkaTekst('');
  }, [sipkaTreninga, vrsta, uredi, jed]);
  /** A bar typed here counts for this workout only, in every exercise with it; the first Smith bar ever is also remembered for the next ones. */
  function spremiSipku(tekst = sipkaTekst) {
    const n = procitajTezinu(parseBroj(tekst), jed, sipkaTreninga);
    if (!t?.id || !vrsta || uredi || n === undefined || n < 0 || n > NAJTEZA_SIPKA) return;
    const polje = POLJE_SIPKE[vrsta];
    if (n !== sipkaTreninga) void azurirajTrening(t.id, { [polje]: n });
    if (uPlocama && p.profil[polje] === undefined) void azurirajProfil({ [polje]: n });
  }
  /** The bar as typed, or as offered, and on to the sets. */
  function potvrdiSipku() {
    spremiSipku(sipkaTekst || sipkaPonuda);
    zatvoriTipke();
    setSipkaOtvorena(false);
  }
  /** A set done with the question left empty: the grey weight is this workout's bar. The next workout asks again. */
  function uzmiPonudenuSipku() {
    if (cekaSipku && !sipkaTekst) void azurirajTrening(t!.id!, { smithSipka: sipkaUnosa });
  }
  /** What Settings hold, to say when this workout differs. */
  const sipkaPostavki = (v && sipkaZa(v, p.profil)) ?? sipkaUnosa;
  const sipkaPonuda = vrsta ? broj(sipkaTreninga, jed) : '';

  // Numbers typed and not saved yet wait for a look at another exercise and back.
  const nedovrseno = useRef(new Map<string, { unos: Unos }>());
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
    setNapor(null);
    setUpravoId(null);
    setSveZag(false);
    setPolje(null);
    setZag(false);
    setUredi(null);
    setZagPlan([]);
    setMijenjamRM(false);
    setSipkaTekst('');
    setSipkaOtvorena(false);
  }, [t?.id, idx, pv?.vjezbaId, jed]);

  // An empty free workout opens straight on the exercise picker, once the warm-up is out of the way.
  const praznoOtvoreno = useRef(false);
  useEffect(() => {
    if (!t || praznoOtvoreno.current || t.vjezbe.length > 0 || t.vrsta) return;
    if (!t.zagrijavanje && !t.zglobovi && !t.bezPripreme) return;
    praznoOtvoreno.current = true;
    setSheet('dodaj');
  }, [t]);
  // The bar at the bottom grows with the rest timer; the page leaves exactly that much room under the content.
  const [visinaDna, setVisinaDna] = useState(130);
  const promatrac = useRef<ResizeObserver | null>(null);
  const dnoRef = useCallback((el: HTMLDivElement | null) => {
    promatrac.current?.disconnect();
    if (!el) return;
    promatrac.current = new ResizeObserver(() => setVisinaDna(Math.ceil(el.getBoundingClientRect().height)));
    promatrac.current.observe(el);
  }, []);
  // A set just saved, until the live data has it: a quick second tap would otherwise save the same one again.
  const [cekaSeriju, setCekaSeriju] = useState<number | null>(null);
  const zadnjiDodir = useRef({ gdje: '', kad: 0 });
  useEffect(() => { if (cekaSeriju !== null && ove.some((s) => s.id === cekaSeriju)) setCekaSeriju(null); }, [ove, cekaSeriju]);
  const zauzeto = spremam || cekaSeriju !== null;
  /** A double tap is one tap: right after a set is ticked the next one stands in its place, under the same finger. */
  const dvaput = (gdje: string) => {
    const da = zadnjiDodir.current.gdje === gdje && Date.now() - zadnjiDodir.current.kad < 350;
    if (!da) zadnjiDodir.current = { gdje, kad: Date.now() };
    return da;
  };
  // The set just saved, so its tick can pop once.
  const [upravoId, setUpravoId] = useState<number | null>(null);

  const odmorPreostalo = odmorDo ? Math.min(odmorUkupno, Math.max(0, Math.ceil((odmorDo - sada) / 1000))) : null;
  const zvuk = p.profil.zvukOdmora !== false;
  // It rings and is announced from outside this screen, so it does on every other one too.
  useEffect(() => zapamtiOdmor(odmorDo), [odmorDo]);

  // The warm-up comes first on the list, open until it's done or skipped, or an exercise is opened; never by itself once a set is logged.
  const pripremaCeka = !!t && !t.zagrijavanje && !t.zglobovi && !t.bezPripreme && ove.length === 0;
  const pripremaOtvorena = pripremaRucno ?? pripremaCeka;
  // What is open stays in sight. An exercise tapped lower on the list keeps its place under the finger while the one above it folds.
  const glavaRef = useRef<HTMLElement>(null);
  const otvorenaRef = useRef<HTMLElement | null>(null);
  const odakle = useRef<number | null>(null);
  const prviPrikaz = useRef(true);
  useLayoutEffect(() => {
    const el = otvorenaRef.current, glava = glavaRef.current;
    if (!el || !glava) return;
    if (prviPrikaz.current) naVrh();
    if (odakle.current !== null) pomakniEkran(el.getBoundingClientRect().top - odakle.current);
    odakle.current = null;
    const gore = glava.getBoundingClientRect().bottom, dolje = window.innerHeight - visinaDna, r = el.getBoundingClientRect();
    const vidi = r.top >= gore - 1 && (r.bottom <= dolje || r.top < gore + (dolje - gore) * 0.3);
    if (!vidi) {
      const mirno = prviPrikaz.current || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (mirno) pomakniEkran(r.top - gore);
      else el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    prviPrikaz.current = false;
  }, [t?.id, idx, pv?.vjezbaId, pripremaOtvorena]);
  // A saved set tapped for a correction opens on the number that was tapped.
  const zeliKutiju = useRef<Kutija | 'ocjena' | null>(null);
  useEffect(() => {
    const k = zeliKutiju.current;
    zeliKutiju.current = null;
    if (k === 'ocjena') setPolje(k);
    else if (k) kutije.current.get(k)?.focus();
  }, [uredi, sipkaOtvorena]);
  // The first bar ever typed brings the warm-up sets: the row being typed is then another one, and the cursor goes along.
  const uFokusu = useRef<HTMLElement | null>(null);
  useEffect(() => { if (polje && polje !== 'ocjena' && uFokusu.current?.isConnected === false) kutije.current.get(polje)?.focus({ preventScroll: true }); });
  // The set being logged stays above the number pad and the rating; so does the line with the plates under the table, when both fit.
  const ocjenaRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const red = polje && polje !== 'ocjena' ? kutije.current.get(polje)?.closest('tr, .sipka-red') : ocjenaRef.current && otvorenaRef.current?.querySelector('tr.aktivna');
    if (!red) return;
    const r = red.getBoundingClientRect(), dolje = window.innerHeight - visinaDna - 8, gore = glavaRef.current?.getBoundingClientRect().bottom ?? 0;
    // The rating that comes up by itself moves nothing for somebody looking at another part of the list.
    if (!polje && (r.top > window.innerHeight || r.bottom < gore)) return;
    const ispod = otvorenaRef.current?.querySelector('.ispod-unosa')?.getBoundingClientRect().bottom ?? 0;
    const kraj = ispod > r.bottom && ispod - r.top < dolje - gore ? ispod : r.bottom;
    if (kraj > dolje) pomakniEkran(kraj - dolje);
    else if (r.top < gore) pomakniEkran(r.top - gore);
  }, [polje, visinaDna]);
  // The next set comes into sight when the one before it is done, or the warm-up sets above it are skipped.
  const zagIspred = naZagrijavanju, vidjenRed = useRef('');
  useEffect(() => {
    const isti = vidjenRed.current === `${t?.id}-${idx}`;
    vidjenRed.current = `${t?.id}-${idx}`;
    const red = isti && (otvorenaRef.current?.querySelector('.sipka-red.pita') ?? otvorenaRef.current?.querySelector('tr.aktivna'));
    if (!red) return;
    const r = red.getBoundingClientRect(), gore = (glavaRef.current?.getBoundingClientRect().bottom ?? 0) + 32;
    if (r.top < gore) pomakniEkran(r.top - gore);
  }, [t?.id, idx, serijeVjezbe.length, zagIspred]);
  // Gone to from the number pad, the rating takes the focus over from the box, for whoever isn't looking at the screen.
  useEffect(() => { if (polje === 'ocjena') ocjenaRef.current?.focus({ preventScroll: true }); }, [polje]);
  // Closing the pad moves the page. The tap that took the cursor out of the box is let finish first, or it would miss what it was meant for.
  const prstDolje = useRef(false);
  useEffect(() => {
    let od: { x: number; y: number; cilj: EventTarget | null } = { x: 0, y: 0, cilj: null };
    const dolje = (e: PointerEvent) => { prstDolje.current = true; od = { x: e.clientX, y: e.clientY, cilj: e.target }; };
    const gore = (e: PointerEvent) => {
      prstDolje.current = false;
      // A tap beside the boxes puts the number pad away. An iPhone leaves the cursor where it is when nothing there can be tapped.
      // Where the tap began counts: the page can move under the finger as the pad opens.
      const a = document.activeElement;
      if (e.type === 'pointerup' && a instanceof HTMLInputElement && a.closest('.vj-otvorena') && Math.hypot(e.clientX - od.x, e.clientY - od.y) < 10
        && od.cilj instanceof Element && !od.cilj.closest('.dno, input')) a.blur();
    };
    window.addEventListener('pointerdown', dolje, true);
    for (const d of ['pointerup', 'pointercancel'] as const) window.addEventListener(d, gore, true);
    return () => { window.removeEventListener('pointerdown', dolje, true); for (const d of ['pointerup', 'pointercancel'] as const) window.removeEventListener(d, gore, true); };
  }, []);
  function zatvoriPoslijeDodira(k: Kutija) {
    const provjeri = () => setTimeout(() => {
      if (prstDolje.current) window.addEventListener('pointerup', provjeri, { once: true });
      else if (document.activeElement !== kutije.current.get(k)) { setPolje((p) => (p === k ? null : p)); if (k === 'sipka' && !greskaUnosa) setSipkaOtvorena(false); }
    }, 0);
    provjeri();
  }
  const zatvoriTipke = () => { (document.activeElement as HTMLElement | null)?.blur(); setPolje(null); };
  useNatrag(polje !== null, zatvoriTipke);
  // What the plan and the last workouts ask of every exercise, for the closed rows.
  const stavke = useMemo(() => new Map(stavkeDana(t?.vjezbe ?? [], { vjezbe: p.vjezbe, treninzi: p.treninzi, serije: p.serije, profil: p.profil }).map((x) => [x.pv, x])), [t?.vjezbe, p.vjezbe, p.treninzi, p.serije, p.profil]);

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
  // Read from the real clock, not the last one-second tick, so a saved hold is never a second short.
  const sekundeStoperice = () => (stoperica ? Math.max(0, Math.round((Date.now() - stoperica) / 1000)) : 0);

  /** The typed set, or null while something is missing or impossible (a typo like 6250 kg never gets saved). */
  function procitaj(u = puno): Pick<Serija, 'kg' | 'ponavljanja' | 'sekunde' | 'pomoc'> | null {
    if (!v) return null;
    if (v.tip === 'vrijeme') {
      const upisano = parseBroj(u.sek);
      const sek = stoperica ? sekundeStoperice() : upisano !== undefined && minute ? upisano * 60 : upisano;
      return sek && sek > 0 && sek <= (minute ? 6 * 3600 : 3600) ? { sekunde: Math.round(sek) } : null;
    }
    const rep = parseBroj(u.rep);
    if (!rep || rep < 1 || rep > NAJVISE_PON) return null;
    // Never saved without them: a set without the bar, or with nobody's help.
    if ((vrsta && (!citljivo(sipkaTekst) || sipkaUnosa > NAJTEZA_SIPKA)) || (v.pomoc && !citljivo(u.pomoc))) return null;
    if (v.tip === 'ponavljanja') {
      // Help is optional: empty or 0 is a strict set. Saving undefined also clears help from an edited set.
      const pomoc = procitajTezinu(parseBroj(u.pomoc), jed, uredjivana?.pomoc, ranije.map((s) => s.pomoc)) ?? 0;
      if (!v.pomoc || pomoc === 0) return { ponavljanja: rep, pomoc: undefined };
      return pomoc > 0 && pomoc <= NAJVISE_POMOCI ? { ponavljanja: rep, pomoc } : null;
    }
    const kg = kgOd(u.kg);
    return kg && kg > 0 && kg <= NAJVISE_KG ? { kg, ponavljanja: rep } : null;
  }
  /** Why the typed numbers can't be saved, so the button is never grey without a word. Empty boxes need no word. */
  const greskaUnosa = (() => {
    if (!v) return null;
    const polja = v.tip === 'vrijeme' ? [stoperica ? '' : unos.sek] : v.tip === 'kg' ? [unos.kg, vrsta ? sipkaTekst : ''] : [v.pomoc ? unos.pomoc : ''];
    const nijeBroj = polja.find((x) => !citljivo(x));
    if (nijeBroj) return `"${nijeBroj}" isn't a number: check it.`;
    if (v.tip === 'vrijeme') {
      const sek = stoperica ? sekundeStoperice() : (parseBroj(unos.sek) ?? 0) * (minute ? 60 : 1);
      if (sek <= (minute ? 6 * 3600 : 3600)) return null;
      return `Up to ${minute ? '6 hours' : '3600 seconds'} at a time.${stoperica ? ` Stop the stopwatch and type in the ${minute ? 'minutes' : 'seconds'}.` : ''}`;
    }
    if (vrsta && sipkaUnosa > NAJTEZA_SIPKA) return `No bar weighs ${br(sipkaBroj, 2)} ${jed}: check the number.`;
    const rep = parseBroj(unos.rep);
    if (rep !== undefined && rep < 1) return 'At least 1 rep.';
    if (rep !== undefined && rep > NAJVISE_PON) return `Up to ${NAJVISE_PON} reps in one set.`;
    if (v.tip === 'kg' && (kgPuno ?? 0) > NAJVISE_KG) return `Over ${Math.round(izKg(NAJVISE_KG, jed))} ${jed} can't be right: check the number.`;
    if (v.tip === 'kg' && kgPuno !== undefined && kgPuno <= 0) return 'The weight can\'t be 0.';
    if (v.tip === 'ponavljanja' && v.pomoc && (uKile(unos.pomoc) ?? 0) > NAJVISE_POMOCI) return `Up to ${Math.round(izKg(NAJVISE_POMOCI, jed))} ${jed} of assistance.`;
    return null;
  })();
  const valjano = procitaj() !== null;
  const nacin = p.profil.ocjenjivanje ?? 'osjecaj';
  /** Every working or drop set is rated, and the rating is what saves it. Warm-up sets and timed holds aren't. */
  const trebaOcjenu = !!v && v.tip !== 'vrijeme' && !zag && !naZagrijavanju;
  /** What the next rank step takes on this exercise today; lights up while a set that brings it is being typed. */
  const cilj = v && kat ? ciljUTreningu({
    v, kategorije: pr.kategorije, serije: p.serije, treningId: t.id!, vjezbe: p.vjezbe, profil: p.profil, kilaza: pr.kilaza,
    kg: ciljnaKg, ponavljanja: pv?.repMin, korak: korak(v)
  }) : null;
  const c = cilj?.sljedeci;
  const opisCilja = !c || !v ? null : v.tip === 'vrijeme' ? `${c.sekunde} s` : v.tip === 'ponavljanja' ? mn(c.ponavljanja!, 'rep') : `${broj(c.kg!, jed)} × ${c.ponavljanja}`;
  const upisanaSerija = !zag && !naZagrijavanju ? procitaj() : null;
  const donosiCilj = v && c && upisanaSerija ? donosi(v, upisanaSerija, c.info, p.profil, pr.kilaza) : null;

  /** The boxes of a set, in the order they are typed in. */
  const redKutija: Kutija[] = !v ? [] : v.tip === 'kg' ? ['kg', 'rep'] : v.tip === 'vrijeme' ? ['sek'] : v.pomoc ? ['pomoc', 'rep'] : ['rep'];
  const tekstKutije = (k: Kutija) => (k === 'sipka' ? sipkaTekst : k === 'sek' && stoperica ? (minute ? formatVrijeme(sekundeStoperice()) : String(sekundeStoperice())) : unos[k]);
  const sivaKutija = (k: Kutija) => (k === 'kg' ? sivaKg : k === 'rep' ? sivo.rep : k === 'sek' ? naslov.sek : k === 'sipka' ? sipkaPonuda : '');
  const poljeKutije = (k: Kutija): Polje => (k === 'sek' && minute ? { decimale: true, najvise: 5 } : POLJA[k]);
  /** The set as it stands: what's typed, and the grey suggestion where nothing is. An edited set has only its own numbers. */
  const cijela: Unos = uredi ? unos : { ...puno, kg: puno.kg || sivaKg, rep: unos.rep || sivo.rep, sek: unos.sek || naslov.sek };
  /** The box that still needs a number, typed or suggested: a first weight, the reps of an all-out set. */
  const nedostaje = redKutija.find((k) => k !== 'pomoc' && !cijela[k as keyof Unos]);
  const spremnaZaOcjenu = trebaOcjenu && !greskaUnosa && procitaj(cijela) !== null;
  /** Keeps only what the box can hold, whichever keyboard it came from. */
  function upisi(k: Kutija, tekst: string) {
    const { decimale, najvise } = poljeKutije(k);
    const cisti = (decimale ? tekst.replace(/[^0-9.,]/g, '').replace(',', '.') : tekst.replace(/\D/g, '')).slice(0, najvise);
    setSvjeze(false);
    if (k === 'sipka') setSipkaTekst(cisti);
    else setUnos({ ...unos, [k]: cisti });
  }
  const usredotoci = (k: Kutija) => kutije.current.get(k)?.focus();
  /** The box after this one; the bar's stands alone. */
  const sljedecaKutija = (k: Kutija) => (k === 'sipka' ? undefined : redKutija[redKutija.indexOf(k) + 1]);

  /** From the numbers on to the rating, or to a number that is still missing. */
  function naOcjenu() {
    if (greskaUnosa) return;
    if (nedostaje) return usredotoci(nedostaje);
    (document.activeElement as HTMLElement | null)?.blur();
    setPolje('ocjena');
  }

  /** The answer saves the set, with the numbers as they stand. */
  function ocijeni(n: Napor) {
    const x = procitaj(cijela), [prije, sad] = dodiriDna.current;
    // The second tap of a double tap on Next or Skip lands on an answer that wasn't there a moment ago.
    if (!x || greskaUnosa || (prije && sad && sad.kad - prije.kad < 400 && Math.hypot(sad.x - prije.x, sad.y - prije.y) < 40)) return;
    void spremi(x, false, n);
  }

  /** Saves the set with its rating; one that looks mistyped asks first and comes back here with `provjereno`. */
  async function spremi(vrijednosti = procitaj(), provjereno = false, ocjena = napor) {
    if (!pv || !v || !vrijednosti || zauzeto) return;
    if (!provjereno && !zag && !stoperica) {
      const s = sumnjivaSerija(v, vrijednosti, p.serije.filter((x) => x.id !== uredi), p.profil, pr.kilaza);
      if (s) { setSumnja({ ...s, vrijednosti, ocjena }); return; }
    }
    setSumnja(null);
    if (trebaOcjenu && ocjena) {
      if (polje === 'ocjena' || !polje) setUpravoOcijenjeno({ koraci, napor: ocjena });
      if (!p.profil.uputaOcjene) void azurirajProfil({ uputaOcjene: true });
    }
    zatvoriTipke();
    uzmiPonudenuSipku();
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
      ...(uPlocama ? { sipka: sipkaUnosa } : {}),
      // A set that became a warm-up is saved without its rating.
      ...(ocjena && trebaOcjenu ? poljaNapora(ocjena) : uredjena ? { ocjena: undefined, rir: undefined, rpe: undefined } : {}),
      zagrijavanje: zag,
      ...(jeDrop ? { drop: true } : {})
    });
    // Every saved set is felt; the one that brings the next rank step more, and the big reveal still waits for the end.
    vibriraj(!zag && c && donosi(v, vrijednosti, c.info, p.profil, pr.kilaza) ? [30, 60, 30, 60, 160] : 35);
    if (!uredjena) setCekaSeriju(spremljena);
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

  /** A set that isn't rated (a hold, a warm-up made by hand) exactly as suggested, by its circle; a number the suggestion doesn't know is asked for. */
  function potvrdiRed() {
    if (zauzeto || greskaUnosa || dvaput('serija')) return;
    const x = procitaj(cijela);
    if (x) void spremi(x);
    else usredotoci(nedostaje ?? redKutija[0]);
  }

  /** Opens an exercise from the list, in any order. Numbers typed and not saved yet wait for the way back. */
  function otvori(j: number, red?: HTMLElement) {
    if (!uredi && pv && (unos.kg || unos.rep || unos.sek)) nedovrseno.current.set(`${t!.id}-${idx}-${pv.vjezbaId}`, { unos });
    odakle.current = red?.getBoundingClientRect().top ?? null;
    setPripremaRucno(false);
    setIdx(j);
  }

  /** The next exercise with sets left, or the finish when everything is done. */
  function dalje(bez = preskocene) {
    const ostaje = (j: number) => preostaje(j, ove, bez) !== null;
    const j = [...t!.vjezbe.keys()].slice(idx + 1).find(ostaje) ?? [...t!.vjezbe.keys()].find(ostaje);
    if (j === undefined) otvoriKraj();
    else otvori(j);
  }

  /** "Skip this exercise today": on to the next one, and the workout ends without it. */
  /** The plan is asked about only when the exercise is in it; one added for today is only today's anyway. */
  function odabranaZamjena(x: Vjezba) {
    const uPlanu = t!.izPlana && !!p.plan && [...p.plan.dani, ...(p.plan.trup ? [p.plan.trup] : [])].some((d) => d.vjezbe.some((y) => y.vjezbaId === v?.id));
    if (!uPlanu) return void zamijeni(x, false);
    setNova(x);
    setSheet('dokad');
  }

  async function zamijeni(x: Vjezba, zauvijek: boolean) {
    if (!v) return;
    setSheet(null);
    setIdx(await zamijeniVjezbu(t!.id!, idx, v.id, x.id));
    if (zauvijek) await zamijeniUPlanu(v.id, x.id);
  }

  function preskoci() {
    if (!v) return;
    const bez = new Set(preskocene).add(v.id);
    setPreskocene(bez);
    dalje(bez);
  }

  /** The end of the workout: stretching first, on its own screen, unless done or skipped; then the finish. */
  function otvoriKraj(serije = ove) {
    zatvoriTipke();
    // Not after a rest-day activity (a walk or mobility needs no cool-down of its own), nor when no muscle needs one.
    if (t!.vrsta !== 'oporavak' && !t!.istezanje && !t!.bezIstezanja && istezanjaZa(serije, p.vjezbe, p.profil.problemi ?? []).length > 0) setIstezanjeOtvoreno('kraj');
    else setSheet('zavrsi');
  }
  function urediSeriju(s: Serija, kutija: Kutija | 'ocjena') {
    zeliKutiju.current = kutija;
    setUredi(s.id!);
    setSipkaOtvorena(false);
    if (uPlocama) {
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
    zatvoriTipke();
    setUredi(null);
    setNaslov(sivo);
    setUnos(prazanUnos(sivo));
    setNapor(null);
    setZag(false);
  }

  /** Saves a warm-up set as done: what was typed in the boxes, or the suggested weight and reps. */
  async function odradiZagrijavanje(z: ZagrijavajucaSerija, upisano = false) {
    if (!pv || zauzeto || (upisano && greskaUnosa) || dvaput(upisano ? 'zag' : 'krug')) return;
    procitajUputuZag();
    zatvoriTipke();
    uzmiPonudenuSipku();
    vibriraj(35);
    setSpremam(true);
    const kg = (upisano ? kgUnosa : null) ?? z.kg;
    const ponavljanja = (upisano ? parseBroj(unos.rep) : null) ?? z.ponavljanja;
    setCekaSeriju(await spremiSeriju({
      treningId: t!.id!, vjezbaId: pv.vjezbaId, redni: Math.max(0, ...serijeVjezbe.map((s) => s.redni)) + 1, kg, ponavljanja, zagrijavanje: true,
      ...(uPlocama ? { sipka: sipkaUnosa } : {})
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
  const sveGotovo = t.vjezbe.length > 0 && t.vjezbe.every((_, j) => preostaje(j, ove) === null);
  const unosVidljiv = !!uredi || iduca !== null;
  /** Working sets done of an exercise and how many it takes today, the drop set counted in. */
  const napredak = (x: PlanVjezba) => {
    const n = napravljeno(ove, x.vjezbaId), gotovih = n.radne + n.drop;
    return { gotovih, ukupno: preskocene.has(x.vjezbaId) ? gotovih : Math.max(x.serije + (imaDrop(x, p.vjezbe.get(x.vjezbaId)) ? 1 : 0), gotovih) };
  };
  const ukupnoSerija = t.vjezbe.reduce((a, x) => { const n = napredak(x); return { gotovih: a.gotovih + n.gotovih, ukupno: a.ukupno + n.ukupno }; }, { gotovih: 0, ukupno: 0 });
  // Before the very first workout, once: how logging works. Read (Okay or closed), it never comes back.
  const uputaVidljiva = !p.profil.uputaPrvogTreninga && !uputaProcitana && t.vrsta !== 'oporavak' && t.vjezbe.length > 0
    && !p.treninzi.some((x) => x.zavrseno && x.vrsta !== 'oporavak') && ove.every((s) => s.zagrijavanje)
    && !pripremaOtvorena && !istezanjeOtvoreno;
  function procitajUputu() {
    setUputaProcitana(true);
    void azurirajProfil({ uputaPrvogTreninga: true });
  }
  const zagrijavanjeOpis = p.profil.zagrijavanje || PREDLOZENO_ZAGRIJAVANJE;
  const razgibavanje = p.profil.razgibavanje?.length ? p.profil.razgibavanje : PREDLOZENO_RAZGIBAVANJE;
  // Stretching is on the list from the start, for what the plan trains; at the end it's for what was really done.
  const planiranaIstezanja = t.vrsta === 'oporavak' ? []
    : istezanja.length ? istezanja : istezanjaZa(t.vjezbe.flatMap((x) => Array.from({ length: x.serije }, () => ({ vjezbaId: x.vjezbaId, zagrijavanje: false }) as Serija)), p.vjezbe, p.profil.problemi ?? []);
  const traziUnos = v?.tip === 'vrijeme' ? 'Type the time' : nedostaje === 'rep' ? 'Type the reps' : 'Type your set';
  const upravoRekord = upravoId !== null && rekordi.has(upravoId);

  /** The set as the main button names it: "42.5 × 8", "12 reps", "45 s". */
  const kolikoKg = () => { const kg = upisanaKg || sivaKg; return uPlocama && kg === '0' ? 'the bar' : kg; };
  const stoSprema = () => v!.tip === 'kg' ? `${kolikoKg()} × ${unos.rep || naslov.rep}`
    : v!.tip === 'ponavljanja' ? mn(Number(unos.rep || naslov.rep), 'rep')
    : stoperica ? trajanjeSerije(sekundeStoperice()) : `${unos.sek || naslov.sek} ${minute ? 'min' : 's'}`;
  /** The bar is the main button's until it's answered or passed over for the numbers of the set. */
  const naSipki = (cekaSipku || sipkaOtvorena) && (polje === 'sipka' || (cekaSipku && unosVidljiv && !polje && !unos.kg && !unos.rep));
  /** The one thing the main button does now; the number pad's Save does the same. A set to be rated has none: its rating is the button. */
  const glavni: { naziv: string; moze: boolean; radi: () => void; trazi?: boolean } | null = pripremaOtvorena
    ? { naziv: 'Warm-up done', moze: true, radi: () => { setPripremaRucno(false); void azurirajTrening(t.id!, { zagrijavanje: true, zglobovi: true }); } }
    : !v || !pv ? null
      : uredi ? (trebaOcjenu && !napor && valjano ? { naziv: 'Rate this set', moze: true, trazi: true, radi: naOcjenu } : { naziv: 'Save change', moze: valjano && !spremam, radi: () => void spremi() })
          : naSipki ? { naziv: `Save bar, ${sipkaTekst || sipkaPonuda} ${jed}`, moze: !greskaUnosa, radi: potvrdiSipku }
          : !unosVidljiv ? { naziv: sveGotovo ? 'Finish workout' : 'Next exercise', moze: true, radi: () => dalje() }
            : naZagrijavanju ? { naziv: `Save ${kolikoKg()} × ${unos.rep || zagRedovi[0].ponavljanja}`, moze: !zauzeto && !greskaUnosa, radi: () => void odradiZagrijavanje(zagRedovi[0], true) }
              : (trebaOcjenu ? !spremnaZaOcjenu : !valjano && !greskaUnosa) ? { naziv: traziUnos, moze: true, trazi: true, radi: () => usredotoci(nedostaje ?? (citljivo(unos.kg) && (kgPuno ?? 0) <= NAJVISE_KG ? redKutija.at(-1)! : redKutija[0])) }
                : trebaOcjenu ? null : { naziv: `Save ${stoSprema()}`, moze: valjano && !zauzeto, radi: () => void spremi() };
  // The rest says what comes after it, in the exercise that is open.
  const poslijeOdmora = !v || iduca === null || uredi || !sivo.rep ? null : v.tip === 'kg' ? (sivaKg ? `${sivaKg} × ${sivo.rep}` : null) : v.tip === 'ponavljanja' ? mn(Number(sivo.rep), 'rep') : null;
  const odmorVidljiv = odmorPreostalo !== null && !uredi;
  /** The rating stands ready once the rest is over: a set done as written takes one tap. While the rest runs it waits for a tap on its box. */
  const naRedu = spremnaZaOcjenu && !pripremaOtvorena && (!!uredi || unosVidljiv) && !naSipki;
  const ocjenaVidljiva = naRedu && (polje === 'ocjena' || (!polje && !uredi && !odmorPreostalo));
  /** The steps of the set being logged, over the number pad and the rating. */
  const koraci: Korak[] = redKutija.map((k) => ({
    kljuc: k, broj: tekstKutije(k) || sivaKutija(k), radi: () => usredotoci(k),
    naziv: k === 'kg' ? (uPlocama ? 'plates' : v?.poRuci ? `${jed} each` : jed) : k === 'pomoc' ? `${jed} assist` : k === 'rep' ? 'reps' : minute ? 'min' : 's'
  }));
  if (trebaOcjenu) koraci.push({ kljuc: 'ocjena', broj: '', naziv: STUPAC_OCJENE[nacin][1], radi: naOcjenu });
  /** The key in the corner of the number pad. */
  const zadnjaTipka = !polje || polje === 'ocjena' ? null
    : polje === 'sipka' || (uredi && glavni?.moze && !glavni.trazi) || (!sljedecaKutija(polje) && !trebaOcjenu) ? { naziv: 'Save', opis: glavni?.naziv, moze: !!glavni?.moze && !glavni.trazi, radi: () => glavni?.radi() }
      : { naziv: 'Next', moze: !greskaUnosa && !!(cijela[polje] || polje === 'pomoc'), radi: () => (sljedecaKutija(polje) ? usredotoci(sljedecaKutija(polje)!) : naOcjenu()) };
  // Plates for the bar and what the set can bring, under the table.
  const ispodUnosa = !greskaUnosa && unosVidljiv && v && !naSipki && (kat || sipkaVjezbe !== null) && (
    <div className="ispod-unosa">
      {sipkaVjezbe !== null && (kgPuno ?? uKile(sivo.kg) ?? 0) > 0 && <span className="sporedno">{opisPloca((kgPuno ?? uKile(sivo.kg))!, sipkaVjezbe, jed, uPlocama)}</span>}
      {kat && !naZagrijavanju && <CiljCip key={`${v.id}-${cilj?.dosegnuto?.naziv ?? ''}`} skupina={KATEGORIJE_NAZIVI[kat.kategorija]} sada={kat.info} cilj={cilj} opis={opisCilja} upisano={donosiCilj} />}
    </div>
  );

  const oznakaKutije = (k: Kutija) => k === 'kg' ? (uPlocama ? `Plates (${jed})` : `Weight (${jed}${v!.poRuci ? ' each' : sipkaVjezbe !== null ? ', with bar' : ''})`)
    : k === 'sipka' ? `Bar (${jed})` : k === 'pomoc' ? `Assistance (${jed})` : k === 'rep' ? 'Reps' : minute ? 'Minutes' : 'Seconds';
  const glavaStupca: Record<Kutija, string> = { kg: uPlocama ? 'Plates' : v?.poRuci ? `${jed} each` : jed, sipka: 'Bar', pomoc: 'Assist', rep: 'Reps', sek: minute ? 'Min' : 'Sec' };
  /** What a saved set, or a planned one in grey, shows in the column of a box. */
  const izSerije = (k: Kutija, s: Pick<Serija, 'kg' | 'ponavljanja' | 'sekunde' | 'pomoc' | 'sipka'>): string => k === 'rep' ? (s.ponavljanja ? String(s.ponavljanja) : '')
    : k === 'pomoc' ? broj(s.pomoc, jed) : k === 'sipka' ? broj(s.sipka ?? sipkaUnosa, jed)
      : k === 'kg' ? (uPlocama && s.kg !== undefined ? br(Math.max(0, izKg(s.kg, jed) - izKg(s.sipka ?? sipkaUnosa, jed)), 2) : broj(s.kg, jed))
        : s.sekunde ? (minute ? br(s.sekunde / 60, 1) : String(s.sekunde)) : '';
  const kutija = (k: Kutija) => (
    <input ref={(el) => { if (el) kutije.current.set(k, el); else kutije.current.delete(k); }} type="text" inputMode="none" autoComplete="off" enterKeyHint={sljedecaKutija(k) ? 'next' : 'done'}
      className={polje === k && svjeze && tekstKutije(k) ? 'svjeze' : undefined} aria-label={oznakaKutije(k)} value={tekstKutije(k)} placeholder={sivaKutija(k) || '–'}
      readOnly={k === 'sek' && !!stoperica} onChange={(e) => upisi(k, e.target.value)} onFocus={(e) => { if (uFokusu.current?.isConnected !== false || polje !== k) setSvjeze(true); uFokusu.current = e.currentTarget; setPolje(k); }}
      onBlur={(e) => { zatvoriPoslijeDodira(k); if (k === 'sipka' && !uredi) spremiSipku(e.target.value); }}
      onKeyDown={(e) => {
        if (e.key !== 'Enter' || e.nativeEvent.isComposing) return;
        e.preventDefault();
        if (zadnjaTipka?.moze) zadnjaTipka.radi();
        else e.currentTarget.blur();
      }} />
  );
  /** The number that switches the set being logged between a working set and a warm-up (W). */
  const zagPrekidac = (oznaka: string) => (
    <button type="button" className={`set-prekidac${zag ? ' zag' : prvaLagana ? ' nudi' : ''}`} aria-pressed={zag} aria-label={`Set ${oznaka}: warm-up set`} onClick={() => setZag(!zag)}>
      {zag ? 'W' : oznaka}
    </button>
  );
  const W = <span className="zag-oznaka">W</span>;
  /** Last time's set as this table writes it: where plates are typed, the plates that make the same total on today's bar; help as weight taken off. */
  const ranijaSerija = (s: Serija) => (uPlocama ? `${unosKao(s).kg} × ${s.ponavljanja}` : s.pomoc ? `−${broj(s.pomoc, jed)} × ${s.ponavljanja}` : opisSerije(s, v!, true));

  /**
   * One row of the sets table: a saved set (a tap opens it for a correction), the one being typed, with its boxes, or one
   * still to come, in grey. Every row that can be done has its own circle.
   */
  const redTablice = (r: {
    kljuc: string; oznaka: string; s?: Serija; aktivan?: boolean; zagr?: boolean; prosla?: Serija;
    sivo?: Pick<Serija, 'kg' | 'ponavljanja' | 'sekunde' | 'pomoc'>; amrap?: boolean; onKrug?: () => void; opisKruga?: string; uredi?: string;
  }) => {
    const { s } = r;
    const uUredivanju = !!s && s.id === uredi;
    const kutijeSu = uUredivanju || (!!r.aktivan && !uredi);
    const rekord = !!s && !uUredivanju && rekordi.has(s.id!);
    const prekidac = kutijeSu && !r.zagr && r.oznaka !== 'D' && v!.tip !== 'vrijeme';
    // The last column is the rating; a set that isn't rated is ticked off by its circle there.
    const seOcjenjuje = v!.tip !== 'vrijeme' && !r.zagr && !(kutijeSu && zag) && !s?.zagrijavanje;
    const ocjena = uUredivanju ? napor : s ? naporSerije(s) : null;
    return (
      <tr key={r.kljuc} className={kutijeSu ? 'aktivna' : rekord ? `rekord${s.id === upravoId ? ' upravo' : ''}` : s ? 'gotova' : undefined}>
        <td>{prekidac ? zagPrekidac(r.oznaka) : r.zagr ? W : <>{r.oznaka}{r.amrap ? '+' : ''}</>}</td>
        <td className="sporedno">
          {/* Tapping last time's set copies it into today's boxes. The stamp keeps its place where the two don't fit side by side. */}
          {rekord ? <span className="uz-pecat"><span>{r.prosla ? ranijaSerija(r.prosla) : '–'}</span><span className="pr-pecat" aria-hidden="true">PR</span></span> : r.prosla && r.aktivan && !uredi ? (
            <button type="button" className="prosla" onClick={() => { setUnos(unosKao(r.prosla!)); setZag(false); }} aria-label={`Use last time: ${ranijaSerija(r.prosla)}`}>{ranijaSerija(r.prosla)}</button>
          ) : r.zagr ? 'Warm-up' : r.prosla ? ranijaSerija(r.prosla) : '–'}
        </td>
        {redKutija.map((k, i) => (
          <td key={k} className="st-kutija">
            {kutijeSu ? kutija(k) : s ? (
              <button type="button" className="upisano" aria-label={i === 0 ? r.uredi : undefined} aria-hidden={i === 0 ? undefined : true} tabIndex={i === 0 ? undefined : -1} onClick={() => urediSeriju(s, k)}>
                {izSerije(k, s) || '–'}
              </button>
            ) : <span className="siva" onClick={() => usredotoci(k)}>{(r.sivo && izSerije(k, r.sivo)) || '–'}</span>}
          </td>
        ))}
        {v!.tip === 'vrijeme' && (
          <td className="st-stoperica">
            {r.aktivan && !uredi && (
              <button type="button" className={stoperica ? 'tece' : undefined} aria-label={stoperica ? 'Stop' : 'Stopwatch'} onClick={() => {
                if (stoperica) { setUnos({ ...unos, sek: minute ? br(sekundeStoperice() / 60, 2) : String(sekundeStoperice()) }); setStoperica(null); } else { zatvoriTipke(); setStoperica(Date.now()); }
              }}><Ikona ime={stoperica ? 'stani' : 'stoperica'} velicina={20} /></button>
            )}
          </td>
        )}
        {seOcjenjuje ? (
          <td className="st-kutija">
            {kutijeSu ? <button type="button" className={`kutija-ocjene${!ocjena ? ' ceka' : 'ocjena' in ocjena ? ' rijec' : ''}`} aria-label={ocjena ? `Rating: ${ocjenaUStupcu(ocjena, nacin)}` : 'Rate this set'} aria-expanded={ocjenaVidljiva} onClick={naOcjenu}>{ocjena ? ocjenaUStupcu(ocjena, nacin) : '?'}</button>
              : s && <button type="button" className={`upisano${'ocjena' in (ocjena ?? {}) ? ' rijec' : ''}${s.id === upravoId ? ' upravo' : ''}`} aria-label={`Rating of set ${r.oznaka}: ${ocjena ? ocjenaUStupcu(ocjena, nacin) : 'none yet'}`} onClick={() => urediSeriju(s, 'ocjena')}>{ocjena ? ocjenaUStupcu(ocjena, nacin) : '?'}</button>}
          </td>
        ) : <td className={v!.tip === 'vrijeme' ? 'za-krug' : 'za-krug pod-ocjenom'}>
          {r.onKrug && !uredi ? <button type="button" aria-label={r.opisKruga} disabled={zauzeto} onClick={r.onKrug}><Krug zag={r.zagr} /></button> : <Krug gotov={!!s} zag={r.zagr && !s} puls={!!s && s.id === upravoId} />}
        </td>}
      </tr>
    );
  };

  const odradeneZag = serijeVjezbe.filter((s) => s.zagrijavanje);
  const stupaca = 3 + redKutija.length + (v?.tip === 'vrijeme' ? 1 : 0);

  /** The open exercise: its sets, and everything that can be done with it. */
  const otvorena = v && pv && !pripremaOtvorena && (
    <section ref={(el) => { otvorenaRef.current = el; }} key={`${idx}-${pv.vjezbaId}`} className="vj-otvorena" aria-label={v.naziv}>
      <div className="vj-glava">
        {/* The figure is one tap from how it's done, where the question comes up. */}
        {v.vlastita ? <span className="vj-ikona"><Ikona ime="sipka" velicina={24} /></span> : <button type="button" className="vj-slika" aria-label="How to do it" onClick={() => setSheet('kako')}><SlicicaVjezbe v={v} /></button>}
        <div className="vj-ime">
          <h1 aria-label={[oznakaUSuperseriji(idx), v.naziv].filter(Boolean).join(' ')}>{imeIOprema(v)[0]}{oznakaUSuperseriji(idx) && <>{'\u00A0'}<span className="ss-znak">{oznakaUSuperseriji(idx)}</span></>}</h1>
          <span className="sporedno">
            {imeIOprema(v)[1] && `${imeIOprema(v)[1]} · `}{v.tip === 'vrijeme' ? `${mn(pv.serije, 'set')} · ${ciljVremena(v)}` : opisPlana(pv, v)}
            {pv.rpe ? ` @ RPE ${br(pv.rpe)}` : ''}{pv.posto && !pv.setovi ? ` · ${br(pv.posto)}% of 1RM` : ''}{pv.amrap ? ' · last set all-out' : ''}
            {!minute && ` · rest\u00A0${formatVrijeme(pv.odmor ?? zadaniOdmor(v))}`}
          </span>
        </div>
        <button type="button" className="vise-gumb" aria-label="More for this exercise" onClick={() => setSheet('vise')}><Ikona ime="vise" velicina={20} debljina={3} /></button>
      </div>
      {t.tjedan && (
        <span className="sporedno mali">
          Week {t.tjedan}{t.faza ? ` · ${t.faza}` : ''}{(() => { const n = p.plan?.faze?.find((f) => f.naziv === t.faza)?.napor; return n ? ` · ${n}` : ''; })()}
        </span>
      )}
      {p.profil.biljeske?.[v.id] && <span className="vj-biljeska"><Ikona ime="olovka" velicina={15} /><span>{p.profil.biljeske[v.id]}</span></span>}
      {/* What to lift is for before the first set; after it the last set in the table says it. */}
      {savjet && !naPostotku && normalne.length === 0 && <p className="sporedno savjet-red">{savjet.poruka}</p>}
      {prvaLagana && (
        <span className="zag-preporuka">
          {W} {zag ? 'About half the weight, 10 easy reps.' : 'One light set first: tap the 1 for a warm-up.'}
        </span>
      )}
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
                <label className="polje" style={{ flex: 1 }}><span>1RM ({jed})</span><input autoComplete="off" inputMode="decimal" value={rmUnos} onChange={(e) => setRmUnos(e.target.value.replace(/[^0-9.,]/g, '').replace(',', '.').slice(0, 6))} placeholder={jedanRM ? br(izKg(jedanRM, jed), 1) : 'e.g. 100'} /></label>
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

      {vrsta && (unosVidljiv || uPlocama) && ((cekaSipku && unosVidljiv) || sipkaOtvorena ? (
        <div className="sipka-red pita">
          <span><strong>How heavy is the {cekaSipku ? 'empty bar' : vrsta === 'ez' ? 'EZ bar' : 'bar'}?</strong>
            <span className="sporedno">{uredi ? 'For this set only.' : uPlocama && p.profil.smithSipka === undefined ? `Asked once, then remembered. Left empty, it's ${tezina(sipkaTreninga!, v)}.`
              : `For this workout only. Settings keep ${tezina(sipkaPostavki, v)}.`}</span></span>
          <span className="st-kutija">{kutija('sipka')}</span><span className="sporedno">{jed}</span>
        </div>
      ) : (
        <div className="sipka-red">
          {NAZIV_SIPKE[vrsta]} {uPlocama || !uredi
            ? <button type="button" className="tekst-gumb" aria-label={`${tezina(sipkaUnosa, v)}, change the bar`} onClick={() => { zeliKutiju.current = 'sipka'; setSipkaOtvorena(true); }}>{tezina(sipkaUnosa, v)}</button>
            : <strong>{tezina(sipkaUnosa, v)}</strong>}{!uredi && sipkaUnosa !== sipkaPostavki && ', today only'}
        </div>
      ))}
      <table className="serije">
        {/* Fixed widths: nothing moves sideways while numbers are typed or a set turns done. */}
        <colgroup><col className="st-set" /><col />{redKutija.map((k) => <col key={k} className={`st-${k}`} />)}{v.tip === 'vrijeme' && <col className="st-krug" />}<col className={v.tip === 'vrijeme' ? 'st-krug' : 'st-ocjena'} /></colgroup>
        <thead><tr><th>Set</th><th>Last time</th>{redKutija.map((k) => <th key={k} className="st-kutija">{glavaStupca[k]}</th>)}{v.tip === 'vrijeme' && <th><span className="sr">Stopwatch</span></th>}{v.tip === 'vrijeme' ? <th><span className="sr">Done</span></th> : <th className="st-kutija">{STUPAC_OCJENE[nacin][0]}</th>}</tr></thead>
        <tbody>
          {/* Warm-up sets: ticked ones fold into one row once the last is done. */}
          {odradeneZag.length > 1 && !naZagrijavanju && !sveZag && !odradeneZag.some((s) => s.id === uredi) ? (
            <tr className="gotova">
              <td>{W}</td>
              <td colSpan={stupaca - 2} className="sporedno"><button type="button" className="prosla" onClick={() => setSveZag(true)}>{mn(odradeneZag.length, 'warm-up set')} done</button></td>
              <td className={v.tip === 'vrijeme' ? 'za-krug' : 'za-krug pod-ocjenom'}><Krug gotov /></td>
            </tr>
          ) : odradeneZag.map((s, i) => redTablice({ kljuc: String(s.id), oznaka: 'W', s, zagr: s.id !== uredi, uredi: `Edit warm-up set ${i + 1}` }))}
          {zagRedovi.map((z, i) => redTablice({
            kljuc: `zag-${i}`, oznaka: 'W', zagr: true, aktivan: naZagrijavanju && i === 0, sivo: z,
            onKrug: () => void odradiZagrijavanje(z, naZagrijavanju && i === 0), opisKruga: `Done: warm-up ${izSerije('kg', z) || broj(z.kg, jed)} × ${z.ponavljanja}`
          }))}
          {zagRedovi.length > 0 && !p.profil.uputaZagrijavanja && <tr className="red-uputa"><td colSpan={stupaca}>Tap the circle when a set is done.</td></tr>}
          {Array.from({ length: brojRedova }, (_, i) => {
            const s = normalne[i], c = ciljReda(i), aktivan = !s && iduca === 'radna' && i === normalne.length && !naZagrijavanju;
            return redTablice({
              kljuc: s ? String(s.id) : `r${i}`, oznaka: String(i + 1), s, prosla: prosliNormalne[i], aktivan, amrap: c?.amrap && !s, uredi: `Edit set ${i + 1}`,
              sivo: c ? { kg: c.kg ?? uKile(naslov.kg), ponavljanja: c.ponavljanja } : { kg: uKile(naslov.kg), ponavljanja: parseBroj(naslov.rep), pomoc: uKile(naslov.pomoc), sekunde: (parseBroj(naslov.sek) ?? 0) * (minute ? 60 : 1) },
              ...(aktivan ? { onKrug: potvrdiRed, opisKruga: `Done: set ${i + 1}` } : {})
            });
          })}
          {dropRedovi.length > 0 && <tr className="drop-razdjel"><td colSpan={stupaca}><span><strong>Drop set</strong> · about 20% lighter, to failure</span></td></tr>}
          {dropRedovi.map((s, i) => redTablice({
            kljuc: s ? String(s.id) : 'drop', oznaka: 'D', s, prosla: prosliDrop[i], aktivan: !s && iduca === 'drop', uredi: 'Edit drop set',
            ...(!s && iduca === 'drop' ? { onKrug: potvrdiRed, opisKruga: 'Done: drop set' } : {})
          }))}
        </tbody>
      </table>
      {ispodUnosa}
      <div className="vj-alati">
        {naZagrijavanju ? <button type="button" onClick={preskociZagrijavanje}>Skip warm-up sets</button>
          : pv.serije < 12 && <button type="button" onClick={() => void promijeniBrojSerija(1)}><Ikona ime="plus" velicina={16} />Add set</button>}
        <button type="button" onClick={() => setSheet('zamijeni')}><Ikona ime="zamjena" velicina={16} />Swap</button>
        <button type="button" aria-label="Something hurts?" onClick={() => { setBolZglob(null); setSheet('bol'); }}>Hurts?</button>
      </div>
    </section>
  );

  const redPopisa = (j: number) => {
    if (j === idx && otvorena) return otvorena;
    const x = t.vjezbe[j], vx = p.vjezbe.get(x.vjezbaId), radne = ove.filter((s) => s.vjezbaId === x.vjezbaId && !s.zagrijavanje), st = stavke.get(x);
    return (
      <RedVjezbe key={`${j}-${x.vjezbaId}`} v={vx} naziv={vx?.naziv ?? x.vjezbaId} oznaka={oznakaUSuperseriji(j)} {...napredak(x)}
        opis={!vx ? '' : radne.length ? serijeUkratko(radne, vx) : [opisPlana(x, vx) || ciljVremena(vx), st && teretDana(st)].filter(Boolean).join(' · ')}
        rekord={radne.some((s) => rekordi.has(s.id!))} preskocena={preskocene.has(x.vjezbaId)} onOtvori={(red) => otvori(j, red)} />
    );
  };
  // The list: every exercise in its place, a superset's together in its outline.
  const popis: ReactNode[] = [];
  for (let j = 0; j < t.vjezbe.length; j++) {
    const g = grupa(t.vjezbe, j);
    if (g.length === 1) { popis.push(redPopisa(j)); continue; }
    popis.push(
      <fieldset key={`ss-${j}`} className="superserija" aria-label={`Superset ${slovoSuperserije(j)}: one set of each, rest after the last`}>
        <legend className="superserija-legenda" aria-hidden="true">Superset {slovoSuperserije(j)}</legend>
        {g.map(redPopisa)}
      </fieldset>
    );
    j = g.at(-1)!;
  }

  return (
    <main className={`ekran bez-nav trening${polje ? ' tipka' : ''}`} style={{ paddingBottom: visinaDna + 12 }}>
      {istezanjeOtvoreno && (
        <IstezanjeEkran istezanja={planiranaIstezanja} gumb={istezanjeOtvoreno === 'usput' ? 'Stretching done' : undefined}
          onGotovo={async () => { await azurirajTrening(t.id!, { istezanje: true }); setIstezanjeOtvoreno(null); if (istezanjeOtvoreno === 'kraj') setSheet('zavrsi'); }}
          onPreskoci={async () => { await azurirajTrening(t.id!, { bezIstezanja: true }); setIstezanjeOtvoreno(null); if (istezanjeOtvoreno === 'kraj') setSheet('zavrsi'); }}
          onNatrag={() => setIstezanjeOtvoreno(null)} />
      )}
      <header className="trening-glava" ref={glavaRef}>
        <button type="button" className="ikona-gumb" aria-label="Back to Today, the workout stays open" onClick={() => navigate('/')}><Ikona ime="natrag" velicina={20} /></button>
        <div className="trening-glava-sredina">
          <span className="trening-glava-naziv">{t.danNaziv}{t.mjesto && t.vrsta !== 'trup' ? ` · ${MJESTA.find(([m]) => m === t.mjesto)?.[1].toLowerCase()}` : ''}</span>
          <span className="sporedno tablicni">
            <span aria-label="Workout time">{formatVrijeme(proteklo)}</span>{ukupnoSerija.ukupno > 0 && ` · ${ukupnoSerija.gotovih} of ${mn(ukupnoSerija.ukupno, 'set')}`}
          </span>
        </div>
        <button type="button" className="gumb mali" onClick={() => otvoriKraj()}>Finish</button>
      </header>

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
            <li>After each set {nacin === 'rir' ? <>tap how many <strong>reps you had left</strong></> : nacin === 'rpe' ? <>tap its <strong>RPE</strong>: 10 is all-out, 8 is two reps left</> : <>tap how it felt: <strong>Easy</strong>, <strong>Just right</strong> or <strong>Hard</strong></>}. That saves it, and the rest starts by itself.</li>
            <li>Machine taken? Tap any other exercise on the list and come back later.</li>
            <li>From the next workout on, the app fills in the weights and raises them when you're ready.</li>
          </ol>
          <button type="button" className="gumb glavni" onClick={procitajUputu}>Okay</button>
        </Sheet>
      )}

      <div className="vj-popis">
        {!t.vrsta && (
          <div ref={(el) => { if (pripremaOtvorena) otvorenaRef.current = el; }} className={pripremaOtvorena ? undefined : 'vj-mjesto'}>
            <PripremaPopis zagrijavanje={zagrijavanjeOpis} razgibavanje={razgibavanje} otvoreno={pripremaOtvorena}
              stanje={t.zagrijavanje || t.zglobovi ? 'gotovo' : t.bezPripreme ? 'preskoceno' : null}
              onOtvori={() => { zatvoriTipke(); setPripremaRucno(true); }}
              onPreskoci={() => { setPripremaRucno(false); if (!t.zagrijavanje) void azurirajTrening(t.id!, { bezPripreme: true }); }} />
          </div>
        )}
        {popis}
        {t.vjezbe.length === 0 && !pripremaOtvorena && <p className="prazno">No exercises in this workout yet.</p>}
        {planiranaIstezanja.length > 0 && (
          <button type="button" className={`vj-red${t.istezanje || t.bezIstezanja ? ' gotova' : ''}`} onClick={() => { zatvoriTipke(); setIstezanjeOtvoreno('usput'); }}>
            <span className="vj-ikona"><Ikona ime="mobilnost" velicina={26} /></span>
            <span className="vj-ime"><strong>Stretching</strong><span className="sporedno">{t.istezanje ? 'Done' : t.bezIstezanja ? 'Skipped' : `About ${minutaIstezanja(planiranaIstezanja)} min · ${[...new Set(planiranaIstezanja.map((i) => NAZIV_MISICA[i.misici[0]].toLowerCase()))].slice(0, 3).join(', ')}`}</span></span>
            <Krug gotov={t.istezanje} />
          </button>
        )}
      </div>
      <button type="button" className={`gumb${t.vjezbe.length ? '' : ' glavni'}`} hidden={pripremaOtvorena} onClick={() => setSheet('dodaj')}><Ikona ime="plus" velicina={18} />Add exercise</button>

      {(glavni || ocjenaVidljiva || upravoOcijenjeno || odmorVidljiv || polje) && (
        <div className={`dno${zadnjaTipka || ocjenaVidljiva || upravoOcijenjeno ? ' s-unosom' : ''}`} ref={dnoRef}
          onClickCapture={(e) => { dodiriDna.current = [...dodiriDna.current.slice(-1), { x: e.clientX, y: e.clientY, kad: Date.now() }]; }}>
          {greskaUnosa && !pripremaOtvorena && <p role="alert">{greskaUnosa}</p>}
          {upravoOcijenjeno && !polje ? (<>
            <KoraciSerije koraci={upravoOcijenjeno.koraci} sada="ocjena" miruje />
            <OcjenaSerije nacin={nacin} odabrano={upravoOcijenjeno.napor} miruje kreni={false} onOcijeni={() => undefined} />
          </>) : (<>
            {/* Over the rating the end of the rest is said beside its question. */}
            {odmorVidljiv && (odmorPreostalo > 0 || !(ocjenaVidljiva || zadnjaTipka)) && <OdmorTraka preostalo={odmorPreostalo} ukupno={odmorUkupno} poslije={poslijeOdmora} onKraj={() => setOdmorDo(null)} />}
            {(ocjenaVidljiva || zadnjaTipka) && polje !== 'sipka' && koraci.length > 1 && <KoraciSerije koraci={koraci} sada={polje ?? 'ocjena'} />}
            {ocjenaVidljiva ? (
              <OcjenaSerije ref={ocjenaRef} nacin={nacin} odabrano={uredi ? napor : null} miruje={zauzeto} kreni={odmorVidljiv && odmorPreostalo === 0} onOcijeni={ocijeni}
                uputa={!p.profil.uputaOcjene && 'Your answer saves the set. Did it with other numbers? Tap them first.'} />
            ) : zadnjaTipka && polje && polje !== 'ocjena' ? (
              <Tipkovnica polje={poljeKutije(polje)} zadnja={zadnjaTipka} onTipka={(tipka) => upisi(polje, utipkaj(tekstKutije(polje), tipka, poljeKutije(polje), svjeze))} />
            ) : glavni && (
              <button type="button" className="gumb glavni" disabled={!glavni.moze} onClick={glavni.radi}>{glavni.naziv}</button>
            )}
          </>)}
          <span className="sr" role="status">{upravoRekord ? 'New personal record' : ''}</span>
          {uredi && (
            <div className="red razmak uredi-red">
              <button type="button" className="tekst-gumb mali" style={{ color: 'var(--danger)' }} onClick={async () => { await obrisiSeriju(uredi); prekiniUredivanje(pocetniUnos(serijeVjezbe.filter((s) => s.id !== uredi))); }}>Delete</button>
              <button type="button" className="tekst-gumb mali" onClick={() => prekiniUredivanje()}>Cancel editing</button>
            </div>
          )}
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
                    <button type="button" className="popis-red" onClick={() => void odabranaZamjena(o)}>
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

      {sheet === 'dodaj' && (
        <BiracVjezbe naslov="Add exercise" oprema={mjesto} iskoristene={t.vjezbe.map((x) => x.vjezbaId)} onZatvori={() => setSheet(null)}
          onOdaberi={async (x) => { await dodajVjezbuUTrening(t, x.id, x.raspon, pocetneSerije(x)); setIdx(t.vjezbe.length); setSheet(null); }} />
      )}

      {sheet === 'zamijeni' && v && (
        <BiracVjezbe naslov={`Instead of: ${v.naziv}`} trenutna={v} oprema={mjesto} iskoristene={t.vjezbe.map((x) => x.vjezbaId)} onZatvori={() => setSheet(null)}
          onOdaberi={odabranaZamjena} />
      )}

      {sheet === 'dokad' && v && nova && (
        <Sheet naslov="For how long?" onZatvori={() => setSheet(null)}>
          <p className="sporedno" style={{ fontSize: 16 }}>{nova.naziv} instead of {v.naziv}.</p>
          <div className="stup prozor-pitanje">
            <button type="button" className="gumb glavni" onClick={() => void zamijeni(nova, false)}>Only this workout</button>
            <button type="button" className="gumb" onClick={() => void zamijeni(nova, true)}>Every time from now on</button>
          </div>
        </Sheet>
      )}

      {sheet === 'vise' && v && pv && (
        <Sheet naslov={v.naziv} onZatvori={() => setSheet(null)}>
          <ul className="popis kartica">
            {([
              ['How to do it', () => setSheet('kako')],
              pv.serije > najmanjeSerija && ['One set fewer today', () => { void promijeniBrojSerija(-1); setSheet(null); }],
              [p.profil.biljeske?.[v.id] ? 'Edit note' : 'Add note', () => setSheet('biljeska')],
              v.tip === 'kg' && normalne.length === 0 && zagRedovi.length === 0 && !serijeVjezbe.some((s) => s.zagrijavanje) && radnaKg
                && zagrijavajuce(radnaKg, korak(v), najlaksaKg).length > 0
                && ['Add warm-up sets', () => { setZagPlan(zagrijavajuce(radnaKg, korak(v), najlaksaKg)); setSheet(null); }],
              autoRampa.length > 0 && ['Turn off warm-up sets', () => { void azurirajProfil({ zagSerije: false }); setSheet(null); }],
              (v.tip === 'kg' || v.pomoc) && [jed === 'kg' ? 'This one is in lbs' : 'This one is in kg', () => { void postaviJedinicuVjezbe(v.id, jed === 'kg' ? 'lbs' : 'kg'); setSheet(null); }],
              !preskocene.has(v.id) && ['Skip this exercise today', () => { setSheet(null); preskoci(); }]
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
          onPrijedlog={(x) => void spremi(x, true, sumnja.ocjena)} onTocno={() => void spremi(sumnja.vrijednosti, true, sumnja.ocjena)} />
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
