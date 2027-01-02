import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import { flushSync } from 'react-dom';
import { Navigate, useNavigate } from 'react-router-dom';
import {
  azurirajProfil, azurirajTrening, dodajVjezbuUTrening, obrisiSeriju, obrisiTrening, postaviJedinicuVjezbe, postaviMaks, promijeniDropove, promijeniSerije, promijeniSpravu,
  sakrijSavjet, spremiBiljesku, spremiSeriju, vratiSerije, zamijeniUPlanu, zamijeniVjezbu, zavrsiTrening
} from '../akcije';
import { BiracVjezbe } from '../components/BiracVjezbe';
import { Ikona } from '../components/Ikona';
import { KakoSeRadi } from '../components/KakoSeRadi';
import { MisiciVjezbe } from '../components/MisiciVjezbe';
import { PotvrdaUnosa } from '../components/PotvrdaUnosa';
import { Sheet } from '../components/Sheet';
import { Ucitavanje } from '../components/Ucitavanje';
import { KarticaPokreta, type PokretUKartici } from '../components/trening/KarticaPokreta';
import { KarticaVjezbe, opisVjezbe, udioVjezbe, type Gdje } from '../components/trening/KarticaVjezbe';
import { OdmorTraka } from '../components/trening/OdmorTraka';
import { pitanjeOcjene, PlocaUnosa, type Unos } from '../components/trening/PlocaUnosa';
import { ProzorBiljeske, ProzorBol, ProzorDokad, ProzorKraja, ProzorMaks, ProzorPrvogTreninga, ProzorVjezbe } from '../components/trening/Prozori';
import { NAZIV_KUTIJE, type Mjesto, type Radnje } from '../components/trening/RedSerije';
import { KATEGORIJE_NAZIVI, MJESTA } from '../data/vjezbe';
import { useJosUcitava, useStanje } from '../kontekst';
import { rekordneSerije } from '../lib/analiza';
import { useNatrag } from '../lib/android';
import { formatVrijeme, imeIOprema, mn, opisSerije, pocetneSerije } from '../lib/format';
import { istezanjaZa, minutaIstezanja, zastoIstezanje } from '../lib/istezanje';
import { broj, tezina } from '../lib/jedinice';
import { zapamtiOdmor } from '../lib/obavijesti';
import { kontekstIz, zamjene } from '../lib/plan';
import { usePracenje } from '../lib/pracenje';
import { korak, prosliTreninziVjezbe } from '../lib/progresija';
import { ciljUTreningu, donosi } from '../lib/rangCilj';
import { minutaPripreme, razgibavanjeZa } from '../lib/razgibavanje';
import {
  bezNacrta, dostignuto, kgReda, naporReda, opisReda, poljeKutije, prekrij, preostali, procitajRed, sloziVjezbu, tekstKutije, uKutije, zagrijavanjeZa,
  type Kutija, type Nacrt, type Nacrti, type PlanZag, type Red, type VjezbaTreninga, type VrstaReda
} from '../lib/redovi';
import { nacinOcjene, poljaNapora, type Napor } from '../lib/rpe';
import { napomenaZaVjezbu } from '../lib/savjeti';
import { sumnjivaSerija, type Sumnja, type Vrijednosti } from '../lib/sumnja';
import { krajTreninga, pocetakTreninga, procitajTijek, zapisiTijek } from '../lib/tijek';
import { utipkaj } from '../lib/tipkovnica';
import { brojDropova, grupa, nakonSerije, napravljeno, sljedecaSerija, zadaniOdmor } from '../lib/tok';
import { DODIR, vibriraj } from '../lib/vibracija';
import { minutaTreninga, XP } from '../lib/xp';
import { jeSlozena, PREDLOZENO_ZAGRIJAVANJE, rampaDo } from '../lib/zagrijavanje';
import { pripremiZvuk } from '../lib/zvuk';
import type { RangKategorija, Serija, Trening as TreningU, Vjezba } from '../types';
import { malim, prevedi } from '../lib/jezik';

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

/** The time since the workout began, the only thing on the screen that changes every second. */
function Proteklo({ od }: { od: () => Date }) {
  const [, otkucaj] = useState(0);
  useEffect(() => { const i = setInterval(() => otkucaj((n) => n + 1), 1000); return () => clearInterval(i); }, []);
  return <span aria-label={prevedi('Workout time')} className="tablicni">{formatVrijeme(Math.max(0, Math.floor((Date.now() - od().getTime()) / 1000)))}</span>;
}

/** How long a finished exercise stays open, so its last tick is seen. */
const SKLOPI_ZA = 900;
/** A warm-up set needs only a moment. */
const ODMOR_ZAGRIJAVANJA = 60;
const PRIPREMA = 'priprema', ISTEZANJE = 'istezanje';
/** The hint about pulling a set aside is given once on a phone. */
const KLJUC_UPUTE = 'musculus-povlacenje';

type Prozor = { t: 'vise' | 'bol' | 'zamijeni' | 'biljeska' | 'kako' | 'maks'; j: number } | { t: 'dokad'; j: number; nova: Vjezba } | { t: 'dodaj' | 'zavrsi' };
interface Poruka { tekst: string; vrati?: () => void; greska?: boolean }
/** A set that looks like a typo, asked about before it is saved. */
interface Upitno { sumnja: Sumnja; x: VjezbaTreninga; r: Red; nacrt?: Nacrt }

export function Trening() {
  const { p } = useStanje();
  const josUcitava = useJosUcitava();
  const [zavrsava, setZavrsava] = useState(false);
  const t = p.aktivni;
  // A workout just finished is no longer in progress while its summary opens: going home here would skip the summary.
  if (!t?.id) return josUcitava || zavrsava ? <Ucitavanje /> : <Navigate to="/" replace />;
  return <Otvoren key={t.id} t={t as TreningU & { id: number }} zavrsava={() => setZavrsava(true)} />;
}

function Otvoren({ t, zavrsava }: { t: TreningU & { id: number }; zavrsava: () => void }) {
  const { p, pr } = useStanje();
  const { profil } = p;
  const navigate = useNavigate();
  useEkranUpaljen();

  // ------------------------------------------------------------------ what is remembered
  // Back where this workout was left: Today and back, or the app closed by the phone and opened again.
  const [ostavljeno] = useState(() => procitajTijek(t));
  /** The exercise of the last set, or the one after it. */
  const [idx, setIdx] = useState(ostavljeno?.idx ?? 0);
  const [nacrti, setNacrti] = useState<Record<string, Nacrti>>(ostavljeno?.nacrti ?? {});
  const [zag, setZag] = useState<Record<string, PlanZag[]>>(ostavljeno?.zag ?? {});
  const [preskocene, setPreskocene] = useState<ReadonlySet<string>>(() => new Set(ostavljeno?.preskocene));
  const [ostaju, setOstaju] = useState<ReadonlySet<string>>(() => new Set(ostavljeno?.ostaju));
  const [odmorDo, setOdmorDo] = useState<number | null>(ostavljeno?.odmorDo ?? null);
  const [odmorUkupno, setOdmorUkupno] = useState(ostavljeno?.odmorUkupno ?? 120);
  const [stoperica, setStoperica] = useState(ostavljeno?.stoperica ?? null);
  useEffect(() => { zapisiTijek(t, { idx, odmorDo, odmorUkupno, stoperica, nacrti, zag, preskocene: [...preskocene], ostaju: [...ostaju] }); }, [t, idx, odmorDo, odmorUkupno, stoperica, nacrti, zag, preskocene, ostaju]);
  // It rings and is announced from outside this screen, so it does on every other one too.
  useEffect(() => zapamtiOdmor(odmorDo), [odmorDo]);

  // ------------------------------------------------------------------ what is ahead of the live data
  const [prekriveno, setPrekriveno] = useState<ReadonlyMap<number, Serija | null>>(new Map());
  const [brojSerija, setBrojSerija] = useState<Record<string, { serije: number; dropova: number }>>({});
  const [gotovaPriprema, setGotovaPriprema] = useState<'gotova' | 'preskocena' | null>(null), [gotovoIstezanje, setGotovoIstezanje] = useState(false);
  useEffect(() => setPrekriveno((m) => dostignuto(p.serije, m)), [p.serije]);
  useEffect(() => setBrojSerija((b) => {
    const ostaje = Object.entries(b).filter(([id, n]) => { const x = t.vjezbe.find((q) => q.vjezbaId === id); return x && (x.serije !== n.serije || (x.dropset ? x.dropova ?? 1 : 0) !== n.dropova); });
    return ostaje.length === Object.keys(b).length ? b : Object.fromEntries(ostaje);
  }), [t.vjezbe]);
  const planVjezbi = useMemo(() => t.vjezbe.map((x) => { const n = brojSerija[x.vjezbaId]; return n ? { ...x, serije: n.serije, dropset: n.dropova > 0, dropova: n.dropova || undefined } : x; }), [t.vjezbe, brojSerija]);
  const serije = useMemo(() => prekrij(p.serije, prekriveno), [p.serije, prekriveno]);
  const ove = useMemo(() => serije.filter((s) => s.treningId === t.id).sort((a, b) => (a.datum < b.datum ? -1 : a.datum > b.datum ? 1 : a.id! - b.id!)), [serije, t.id]);
  const rekordi = useMemo(() => rekordneSerije(t.id, serije, p.vjezbe, pr.kilaza), [t.id, serije, p.vjezbe, pr.kilaza]);

  // ------------------------------------------------------------------ the exercises
  const povijest = useMemo(() => new Map(t.vjezbe.map(({ vjezbaId: id, drugaSprava }) => [id, { prosli: prosliTreninziVjezbe(p.treninzi, p.serije, id, t.id, drugaSprava), ranije: p.serije.filter((s) => s.vjezbaId === id) }])), [p.treninzi, p.serije, t.vjezbe, t.id]);
  const vjezbe = useMemo(() => planVjezbi.map((pv, j): VjezbaTreninga | null => {
    const v = p.vjezbe.get(pv.vjezbaId);
    return v ? sloziVjezbu({ j, pv, v, profil, ove: ove.filter((s) => s.vjezbaId === v.id), ...povijest.get(v.id)!, zag: zag[v.id], preskocena: preskocene.has(v.id), ostaje: ostaju.has(v.id) }) : null;
  }), [planVjezbi, p.vjezbe, profil, ove, povijest, zag, preskocene, ostaju]);
  /** The exercises as they stand on the list: a superset's together. */
  const grupe = useMemo(() => {
    const g: VjezbaTreninga[][] = [];
    for (let j = 0; j < planVjezbi.length; j++) {
      const svi = grupa(planVjezbi, j);
      const x = svi.flatMap((k) => vjezbe[k] ?? []);
      if (x.length) g.push(x);
      j = svi.at(-1)!;
    }
    return g;
  }, [planVjezbi, vjezbe]);
  const grupaOd = (j: number) => grupe.find((g) => g.some((x) => x.j === j));
  const kljucGrupe = (g: VjezbaTreninga[]) => g[0].v.id;
  const sveGotovo = grupe.length > 0 && grupe.every((g) => g.every((x) => x.gotova));
  const nacrtReda = (x: VjezbaTreninga, r: Red): Nacrt | undefined => (r.s ? (ispravak?.id === r.s.id ? ispravak?.nacrt : undefined) : nacrti[x.v.id]?.[r.vrsta][r.n]);

  // ------------------------------------------------------------------ warm-up and stretching
  const mjesto = t.mjesto ?? profil.oprema;
  const priprema = gotovaPriprema ?? (t.zagrijavanje || t.zglobovi ? 'gotova' : t.bezPripreme ? 'preskocena' : null);
  const pripremaCeka = !t.vrsta && !priprema && ove.length === 0;
  const listaVjezbi = useMemo(() => t.vjezbe.flatMap((x) => p.vjezbe.get(x.vjezbaId) ?? []), [t.vjezbe, p.vjezbe]);
  const razgibavanje = useMemo((): PokretUKartici[] => (profil.razgibavanje?.length
    // Somebody's own list, one step to a line: "Hips: standing circles, 10 each way".
    ? profil.razgibavanje.map((k, i) => { const [dio, ...ostatak] = k.split(':'); const opis = ostatak.join(':').trim(); return { id: `svoj-${i}`, naziv: dio.trim(), kako: opis ? opis.charAt(0).toUpperCase() + opis.slice(1) : undefined }; })
    : razgibavanjeZa(listaVjezbi, profil.problemi ?? [], mjesto)), [profil.razgibavanje, profil.problemi, listaVjezbi, mjesto]);
  const grijanje = profil.zagrijavanje || (mjesto === 'teretana' ? PREDLOZENO_ZAGRIJAVANJE : prevedi('5 min of stairs, a brisk walk or marching in place'));
  const minutaGrijanja = Math.min(60, Number(/(\d+)\s*min/.exec(grijanje)?.[1]) || 5);
  // Stretching is on the list from the start, for what the plan trains; at the end it's for what was really done.
  const istezanja = useMemo(() => {
    if (t.vrsta === 'oporavak') return [];
    const odradeno = istezanjaZa(ove, p.vjezbe, profil.problemi ?? []);
    return odradeno.length ? odradeno : istezanjaZa(t.vjezbe.flatMap((x) => Array.from({ length: x.serije }, () => ({ vjezbaId: x.vjezbaId, zagrijavanje: false }) as Serija)), p.vjezbe, profil.problemi ?? []);
  }, [t.vrsta, t.vjezbe, ove, p.vjezbe, profil.problemi]);
  const istegnuto = gotovoIstezanje || t.istezanje;
  const istezanjeCeka = istezanja.length > 0 && !istegnuto;

  // ------------------------------------------------------------------ what is open now
  const [gdje, setGdje] = useState<Gdje | null>(null);
  /** The box was only just opened: the first digit starts it over. */
  const [svjeze, setSvjeze] = useState(true);
  /** Done was pressed before the rating: the answer saves the set. */
  const [cekaDone, setCekaDone] = useState(false);
  const [ispravak, setIspravak] = useState<{ id: number; nacrt: Nacrt } | null>(null);
  /** Finished cards opened again by hand. */
  const [otvorene, setOtvorene] = useState<ReadonlySet<string>>(new Set());
  /** The card whose last set was just ticked: it stays open a moment longer. */
  const [upravo, setUpravo] = useState<string | null>(null);
  const [sveZagrijane, setSveZagrijane] = useState<ReadonlySet<string>>(new Set());
  const [novi, setNovi] = useState<string | null>(null);
  /** After a set with no rest behind it, or a rest that is over: what to do now stands at the bottom. */
  const [naredno, setNaredno] = useState<'bez' | 'gotov' | null>(null);
  const [prozor, setProzor] = useState<Prozor | null>(null);
  const [upitno, setUpitno] = useState<Upitno | null>(null);
  const [poruka, setPoruka] = useState<(Poruka & { n: number }) | null>(null);
  const [sprema, setSprema] = useState(false);
  const [uputaProcitana, setUputaProcitana] = useState(false);
  const zauzeto = useRef(false), zatvoreno = useRef(-Infinity);

  const javi = (tekst: string, ostalo: Omit<Poruka, 'tekst'> = {}) => setPoruka((q) => ({ tekst, ...ostalo, n: (q?.n ?? 0) + 1 }));
  useEffect(() => {
    if (!poruka) return;
    const i = setTimeout(() => setPoruka(null), poruka.vrati ? 4600 : 3200);
    return () => clearTimeout(i);
  }, [poruka]);

  const xOd = gdje ? vjezbe[gdje.j] : null;
  const rOd = xOd && gdje ? xOd.redovi.find((r) => r.kljuc === gdje.kljuc) ?? null : null;
  /** The next set: of the exercise the last one was of, else the first exercise with anything left. */
  const naRedu = (() => {
    const redom = [...vjezbe.keys()].map((_, i) => vjezbe[(idx + i) % vjezbe.length]);
    const x = redom.find((q) => q && preostali(q).length > 0);
    if (!x) return null;
    // A superset goes round by round, also when a round was added after its end.
    const runda = (q: VjezbaTreninga) => preostali(q).find((r) => r.vrsta === 'radna')?.i ?? Infinity;
    const y = preostali(x)[0].vrsta === 'radna' ? (grupaOd(x.j) ?? [x]).reduce((a, q) => (runda(q) < runda(a) ? q : a)) : x;
    return { x: y, r: preostali(y)[0] };
  })();
  const sada = gdje && rOd && !rOd.s ? { j: gdje.j, kljuc: gdje.kljuc } : naRedu && { j: naRedu.x.j, kljuc: naRedu.r.kljuc };
  const aktivna = gdje ? kljucGrupe(grupaOd(gdje.j)!) : pripremaCeka ? PRIPREMA : sveGotovo ? (istezanjeCeka ? ISTEZANJE : null) : naRedu ? kljucGrupe(grupaOd(naRedu.x.j)!) : null;
  const gotovaGrupa = (g: VjezbaTreninga[]) => g.every((x) => x.gotova);
  const otvorenaGrupa = (g: VjezbaTreninga[]) => !gotovaGrupa(g) || upravo === kljucGrupe(g) || otvorene.has(kljucGrupe(g));
  const kraj = (sveGotovo || (t.vjezbe.length === 0 && ove.length > 0)) && !istezanjeCeka && !gdje;

  // ------------------------------------------------------------------ what moves
  const glava = useRef<HTMLElement>(null), popis = useRef<HTMLDivElement>(null), okvir = useRef<HTMLDivElement>(null), dno = useRef<HTMLDivElement>(null), visinaPloce = useRef(0);
  const pracenje = usePracenje({ popis, glava, okvir, visinaDna: () => visinaPloce.current || (dno.current?.childElementCount ? dno.current.offsetHeight : 12) });
  const naVisinuPloce = useCallback((px: number) => { visinaPloce.current = px; pracenje.kreni(); }, [pracenje]);
  useEffect(() => { if (gdje) pracenje.naKutiju(); else pracenje.kreni(); }, [gdje, pracenje]);
  // Opened in the middle of a workout: on the set that is next.
  useLayoutEffect(() => { if (ove.length) pracenje.naSljedece(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const karticaOd = (j: number) => popis.current?.querySelector(`[data-vjezba="${j}"]`)?.closest('.vk');
  const sklapanje = useRef(0);
  useEffect(() => () => window.clearTimeout(sklapanje.current), []);
  /** A finished card stays a moment, folds, and what is next comes into sight. */
  const sklopiUskoro = (kljuc: string, kartica?: Element | null) => {
    setUpravo(kljuc);
    window.clearTimeout(sklapanje.current);
    sklapanje.current = window.setTimeout(() => { setUpravo(null); pracenje.naSljedece(kartica); }, SKLOPI_ZA);
  };
  // Numbers, ticks and stamps spring in when they change, not all of them at once as the workout opens.
  useLayoutEffect(() => popis.current?.getAnimations?.({ subtree: true }).forEach((a) => a.finish()), []);

  // ------------------------------------------------------------------ typing
  const promijeniNacrt = (x: VjezbaTreninga, r: Red, promjena: Partial<Nacrt>) => {
    if (r.s) return setIspravak((i) => ({ id: r.s!.id!, nacrt: { ...(i?.id === r.s!.id ? i!.nacrt : {}), ...promjena } }));
    setNacrti((sve) => {
      const n = sve[x.v.id] ?? bezNacrta(), popis = [...n[r.vrsta]];
      for (let i = popis.length; i < r.n; i++) popis[i] = {};
      popis[r.n] = { ...popis[r.n], ...promjena };
      return { ...sve, [x.v.id]: { ...n, [r.vrsta]: popis } };
    });
  };
  const promijeniPopis = (id: string, vrsta: VrstaReda, f: (popis: Nacrt[]) => Nacrt[]) => setNacrti((sve) => { const n = sve[id] ?? bezNacrta(); return { ...sve, [id]: { ...n, [vrsta]: f([...n[vrsta]]) } }; });

  /** A done set as corrected, once the pad moves on from it. */
  function spremiIspravak(nacrt = ispravak?.nacrt) {
    setIspravak(null);
    if (!nacrt || !xOd || !rOd?.s) return;
    void spremi(xOd, rOd, nacrt);
  }
  /** An emptied box goes back to its suggestion; help taken off stays off. */
  function ocisti() {
    if (!gdje || !xOd || !rOd || rOd.s || gdje.sto === 'ocjena' || gdje.sto === 'pomoc') return;
    if (nacrtReda(xOd, rOd)?.[gdje.sto] === '') promijeniNacrt(xOd, rOd, { [gdje.sto]: undefined });
  }
  function zatvori() {
    if (!gdje) return;
    ocisti();
    spremiIspravak();
    setGdje(null);
    setCekaDone(false);
    zatvoreno.current = performance.now();
  }
  useNatrag(gdje !== null, zatvori);
  function otvori(j: number, r: Red, sto: Mjesto, saDone = false) {
    // The tail of a double tap on the last key, which has just slid away from under the finger.
    if (performance.now() - zatvoreno.current < 250 && !saDone) return;
    const x = vjezbe[j];
    if (!x) return;
    if (gdje && (gdje.j !== j || gdje.kljuc !== r.kljuc)) { ocisti(); spremiIspravak(); }
    setGdje({ j, kljuc: r.kljuc, sto });
    setSvjeze(true);
    setCekaDone(saDone);
    setNaredno(null);
    setNovi(null);
  }
  function tipka(znak: string) {
    if (!gdje || !xOd || gdje.sto === 'ocjena') return;
    setSvjeze(false);
    // Typed over a running stopwatch, the number counts.
    if (gdje.sto === 'sek' && stoperica?.vjezbaId === xOd.v.id) setStoperica(null);
    if (rOd) promijeniNacrt(xOd, rOd, { [gdje.sto]: utipkaj(tekstKutije(xOd, rOd, gdje.sto, nacrtReda(xOd, rOd)), znak, poljeKutije(gdje.sto, xOd.minute), svjeze) });
  }
  const treba = (x: VjezbaTreninga, k: Kutija) => ({ kg: prevedi('Type the weight first.'), rep: prevedi('Type the reps first.'), sek: prevedi('Type the {0} first.', x.minute ? prevedi('minutes') : prevedi('seconds')), dalj: prevedi('Type the time or the distance first.'), pomoc: '' })[k];

  /** From one step of a set to the next; the last one saves it. */
  function dalje() {
    if (!gdje || !xOd) return;
    const x = xOd;
    if (!rOd) return setGdje(null);
    const n = nacrtReda(x, rOd), ocjenjuje = x.ocjenjuje && rOd.vrsta !== 'zag';
    if (gdje.sto === 'ocjena') {
      if (!naporReda(rOd, n)) return javi(prevedi('Pick a number first.'), { greska: true });
      return rOd.s ? zatvori() : gotovo(gdje.j, rOd);
    }
    const c = procitajRed(x, rOd, n);
    // The time can stay empty when the distance is what counts.
    const samoDaljina = gdje.sto === 'sek' && x.kutije.includes('dalj') && !tekstKutije(x, rOd, 'sek', n);
    if ('kutija' in c && c.kutija === gdje.sto && !samoDaljina) return javi(c.greska ?? treba(x, c.kutija), { greska: true });
    const sljedeca = x.kutije[x.kutije.indexOf(gdje.sto) + 1];
    if (sljedeca ?? ocjenjuje) { ocisti(); setGdje({ ...gdje, sto: sljedeca ?? 'ocjena' }); setSvjeze(true); } else if (rOd.s) zatvori(); else gotovo(gdje.j, rOd);
  }

  // ------------------------------------------------------------------ a set is done
  /** Done: with the numbers as they stand, typed or suggested. What is still missing opens first. A tick pressed again takes the set back. */
  function gotovo(j: number, r: Red) {
    const x = vjezbe[j];
    if (!x) return;
    if (r.s) return vrati(x, r);
    let n = nacrtReda(x, r);
    if (stoperica?.vjezbaId === x.v.id && stoperica.kljuc === r.kljuc) n = { ...n, sek: izmjereno(x) };
    const c = procitajRed(x, r, n);
    if ('kutija' in c) {
      if (c.greska) javi(c.greska, { greska: true });
      return otvori(j, r, c.kutija, true);
    }
    if (x.ocjenjuje && r.vrsta !== 'zag' && !naporReda(r, n)) return otvori(j, r, 'ocjena', true);
    void spremi(x, r, n);
  }

  /** Saves a set, new or corrected; one that looks mistyped asks first and comes back here with `provjereno`. */
  async function spremi(x: VjezbaTreninga, r: Red, nacrt?: Nacrt, provjereno?: Vrijednosti) {
    if (zauzeto.current) return;
    const c = provjereno ? { serija: provjereno } : procitajRed(x, r, nacrt), { v } = x;
    if (!('serija' in c)) { if (c.greska) javi(c.greska, { greska: true }); return; }
    const mjereno = stoperica?.vjezbaId === v.id && stoperica.kljuc === r.kljuc;
    if (!provjereno && r.vrsta !== 'zag' && !mjereno && (!r.s || nacrt?.kg !== undefined || nacrt?.rep !== undefined || nacrt?.sek !== undefined)) {
      const sumnja = sumnjivaSerija(v, c.serija, serije.filter((s) => s.id !== r.s?.id), profil, pr.kilaza, x.pv.drugaSprava);
      if (sumnja) { setGdje(null); return setUpitno({ sumnja, x, r, nacrt }); }
    }
    const napor = r.vrsta !== 'zag' && x.ocjenjuje ? naporReda(r, nacrt) : null;
    if (r.s) {
      const ispravljena = { ...r.s, ...c.serija, ...(nacrt?.napor && napor ? poljaNapora(napor) : {}) };
      setPrekriveno((m) => new Map(m).set(r.s!.id!, ispravljena));
      await spremiSeriju(ispravljena as Serija & { id: number });
      return;
    }
    zauzeto.current = true;
    const { datum: _datum, id: _id, ...podaci }: Serija = {
      treningId: t.id, vjezbaId: v.id, redni: Math.max(0, ...ove.filter((s) => s.vjezbaId === v.id).map((s) => s.redni)) + 1, ...c.serija,
      ...(napor ? poljaNapora(napor) : {}), zagrijavanje: r.vrsta === 'zag', ...(r.vrsta === 'drop' ? { drop: true } : {}), ...(x.pv.drugaSprava ? { drugaSprava: true } : {}), datum: ''
    };
    // On the screen at once; the database says its real number a moment later.
    const privremena: Serija = { ...podaci, id: -Date.now(), datum: new Date().toISOString() };
    const sve = [...ove, privremena];
    // Sound has to be unlocked inside the tap itself, before anything is awaited, and so does the vibration.
    if (profil.zvukOdmora !== false) pripremiZvuk();
    vibriraj(r.vrsta !== 'zag' && (rekordneSerije(t.id, [...serije, privremena], p.vjezbe, pr.kilaza).has(privremena.id!) || donosiRang(x, c.serija)) ? DODIR.rekord : DODIR.gotovo);
    setPrekriveno((m) => new Map(m).set(privremena.id!, privremena));
    promijeniPopis(v.id, r.vrsta, (n) => { n.splice(r.n, 1); return n; });
    // After a working set the warm-up ones passed over are not coming any more.
    setZag((z) => ({ ...z, [v.id]: r.vrsta === 'zag' ? x.zag.filter((_, i) => i !== r.n) : [] }));
    if (mjereno) setStoperica(null);
    setGdje(null);
    setCekaDone(false);
    setNovi(null);
    zatvoreno.current = performance.now();
    if (!priprema && !t.vrsta) {
      // Started without the warm-up: it folds out of the way, and this card stays where it is.
      pracenje.zadrzi(karticaOd(x.j));
      setGotovaPriprema('preskocena');
      void azurirajTrening(t.id, { bezPripreme: true });
    }
    // A set of a skipped exercise after all: it's back in the workout.
    const bez = new Set(preskocene);
    if (bez.delete(v.id)) setPreskocene(bez);
    if (r.vrsta === 'zag') { setIdx(x.j); odmori(ODMOR_ZAGRIJAVANJA); pracenje.naSljedece(); } else {
      const poslije = nakonSerije(planVjezbi, x.j, (k) => (bez.has(planVjezbi[k].vjezbaId) ? null : sljedecaSerija(planVjezbi[k], p.vjezbe.get(planVjezbi[k].vjezbaId), napravljeno(sve, planVjezbi[k].vjezbaId))));
      setIdx(poslije.idx === 'kraj' ? x.j : poslije.idx);
      if (poslije.odmor) odmori(x.pv.odmor ?? zadaniOdmor(v));
      // Straight on (the next exercise of a superset, or the drop set): an older rest no longer applies.
      else { setOdmorDo(null); setNaredno(poslije.idx === 'kraj' ? null : 'bez'); }
      const g = grupaOd(x.j)!;
      if (g.every((q) => (q === x ? sljedecaSerija(q.pv, q.v, napravljeno(sve, v.id)) === null : q.gotova))) sklopiUskoro(kljucGrupe(g), karticaOd(x.j));
      else pracenje.naSljedece();
    }
    try {
      const id = await spremiSeriju(podaci);
      setPrekriveno((m) => { const n = new Map(m); n.delete(privremena.id!); return n.set(id, { ...privremena, id }); });
    } catch (e) {
      setPrekriveno((m) => { const n = new Map(m); n.delete(privremena.id!); return n; });
      zauzeto.current = false;
      throw e;
    }
    zauzeto.current = false;
  }
  function odmori(sekunde: number) {
    setOdmorUkupno(sekunde);
    setOdmorDo(Date.now() + sekunde * 1000);
    setNaredno(null);
  }
  /** What the next rank step takes on this exercise today. */
  const ciljRanga = (x: VjezbaTreninga) => {
    const kat = x.v.kategorija !== 'ostalo' && !x.pv.drugaSprava ? pr.kategorije[x.v.kategorija as RangKategorija] : undefined;
    const c = kat && ciljUTreningu({ v: x.v, kategorije: pr.kategorije, serije: p.serije, treningId: t.id, vjezbe: p.vjezbe, profil, kilaza: pr.kilaza, kg: x.ciljnaKg, ponavljanja: x.pv.repMin, korak: korak(x.v) }).sljedeci;
    return kat && c ? { ...c, skupina: KATEGORIJE_NAZIVI[kat.kategorija] } : null;
  };
  const donosiRang = (x: VjezbaTreninga, s: Vrijednosti) => { const c = ciljRanga(x); return !!c && !!donosi(x.v, s, c.info, profil, pr.kilaza); };

  /** The tick pressed again: the set is still to be done, with its numbers in the boxes. */
  function vrati(x: VjezbaTreninga, r: Red) {
    const s = r.s!;
    if (zauzeto.current || s.id! < 0) return;
    if (gdje) zatvori();
    const napor = naporReda(r);
    setPrekriveno((m) => new Map(m).set(s.id!, null));
    promijeniPopis(x.v.id, r.vrsta, (n) => [{ ...uKutije(s, x), ...(napor ? { napor } : {}) }, ...n]);
    if (r.vrsta === 'zag') setZag((z) => ({ ...z, [x.v.id]: [{ kg: s.kg, ponavljanja: s.ponavljanja ?? 0 }, ...x.zag] }));
    window.clearTimeout(sklapanje.current);
    setUpravo(null);
    setOdmorDo(null);
    setNaredno(null);
    setIdx(x.j);
    vibriraj(DODIR.prag);
    void obrisiSeriju(s.id!);
  }

  // ------------------------------------------------------------------ more sets, or fewer
  /** The sets that go together: of a superset, the whole round. */
  const krug = (j: number, r: Red) => {
    const g = grupaOd(j) ?? [];
    return r.vrsta !== 'radna' || g.length < 2 ? [{ x: vjezbe[j]!, r }] : g.flatMap((x) => { const q = x.redovi.find((y) => y.vrsta === 'radna' && y.i === r.i); return q ? [{ x, r: q }] : []; });
  };
  const serijaOd = (x: VjezbaTreninga) => Math.max(x.pv.serije, x.radnih), dropovaOd = (x: VjezbaTreninga) => brojDropova(x.pv, x.v);
  const postaviBroj = (x: VjezbaTreninga, serije: number, dropova = dropovaOd(x)) => setBrojSerija((b) => ({ ...b, [x.v.id]: { serije, dropova } }));
  function dodaj(j: number, r?: Red) {
    const x = vjezbe[j]!, uz = r ?? x.redovi.filter((q) => q.vrsta === 'radna').at(-1);
    if (gdje) zatvori();
    setNaredno(null);
    if (uz?.vrsta === 'zag') {
      const w = uz.s ? { kg: uz.s.kg, ponavljanja: uz.s.ponavljanja ?? 0 } : x.zag[uz.n], n = uz.n + 1;
      setZag((z) => ({ ...z, [x.v.id]: [...x.zag.slice(0, n), w, ...x.zag.slice(n)] }));
      promijeniPopis(x.v.id, 'zag', (q) => { q.splice(n, 0, {}); return q; });
      return setNovi(`${j}/zag-${uz.i + 1}`);
    }
    if (uz?.vrsta === 'drop') {
      const n = Math.min(4, dropovaOd(x) + 1);
      postaviBroj(x, x.pv.serije, n);
      void promijeniDropove(t.id, j, n);
      return setNovi(`${j}/drop-${n - 1}`);
    }
    const svi = uz ? krug(j, uz) : [{ x, r: undefined }];
    if (svi.some((q) => serijaOd(q.x) >= 12)) return javi(prevedi('Twelve sets is the most.'));
    for (const { x: y, r: q } of svi) {
      postaviBroj(y, serijaOd(y) + 1);
      void promijeniSerije(t.id, y.j, 1 + Math.max(0, y.radnih - y.pv.serije), 1);
      // Another one just like it, right behind it.
      if (q) promijeniPopis(y.v.id, 'radna', (popis) => { const { napor: _napor, ...isti } = q.s ? {} as Nacrt : popis[q.n] ?? {}; while (popis.length < q.n + 1) popis.push({}); popis.splice(q.n + 1, 0, isti); return popis; });
    }
    if (preskocene.has(x.v.id)) { const bez = new Set(preskocene); bez.delete(x.v.id); setPreskocene(bez); }
    setNovi(`${j}/radna-${(uz?.i ?? -1) + 1}`);
  }
  const smijeOtici = (j: number, r: Red) => {
    if (r.vrsta !== 'radna' || krug(j, r).every((q) => serijaOd(q.x) > 1)) return true;
    javi(prevedi('One set has to stay.'));
    return false;
  };
  function makni(j: number, r?: Red): boolean {
    const x = vjezbe[j]!, red = r ?? x.redovi.filter((q) => q.vrsta === 'radna' && !q.s).at(-1);
    if (!red || (!r && krug(j, red).some((q) => q.r.s))) { javi(prevedi('Done sets stay. Pull one to the left to delete it.')); return false; }
    if (!smijeOtici(j, red)) return false;
    if (gdje) { setIspravak(null); setGdje(null); }
    const svi = krug(j, red), prije = { nacrti, zag, brojevi: svi.map((q) => ({ x: q.x, serije: serijaOd(q.x), dropova: dropovaOd(q.x) })), obrisane: svi.flatMap((q) => (q.r.s && q.r.s.id! > 0 ? [q.r.s] : [])) };
    const cisti = () => {
      for (const { x: y, r: q } of svi) {
        if (q.s) setPrekriveno((m) => new Map(m).set(q.s!.id!, null));
        else promijeniPopis(y.v.id, q.vrsta, (popis) => { popis.splice(q.n, 1); return popis; });
        if (q.vrsta === 'zag') { if (!q.s) setZag((z) => ({ ...z, [y.v.id]: y.zag.filter((_, i) => i !== q.n) })); } else if (q.vrsta === 'drop') postaviBroj(y, y.pv.serije, dropovaOd(y) - 1);
        else postaviBroj(y, serijaOd(y) - 1);
      }
      setNovi(null);
    };
    // Before the row that was pulled away is put back in its place, it has to be gone.
    flushSync(cisti);
    void (async () => {
      for (const { x: y, r: q } of svi) {
        if (q.s && q.s.id! > 0) await obrisiSeriju(q.s.id!);
        if (q.vrsta === 'radna') await promijeniSerije(t.id, y.j, -1, 1);
        else if (q.vrsta === 'drop') await promijeniDropove(t.id, y.j, dropovaOd(y) - 1);
      }
    })();
    javi(svi.length > 1 ? prevedi('Round deleted') : red.vrsta === 'zag' ? prevedi('Warm-up set deleted') : prevedi('Set deleted'), { vrati: () => {
      setNacrti((n) => ({ ...n, ...Object.fromEntries(prije.brojevi.map(({ x: y }) => [y.v.id, prije.nacrti[y.v.id] ?? bezNacrta()])) }));
      setZag((z) => { const n = { ...z }; for (const { x: y } of prije.brojevi) if (prije.zag[y.v.id]) n[y.v.id] = prije.zag[y.v.id]; else if (red.vrsta === 'zag') delete n[y.v.id]; return n; });
      for (const { x: y, serije: s, dropova } of prije.brojevi) {
        postaviBroj(y, s, dropova);
        if (red.vrsta === 'radna') void promijeniSerije(t.id, y.j, 1, 1);
        if (red.vrsta === 'drop') void promijeniDropove(t.id, y.j, dropova);
      }
      void vratiSerije(prije.obrisane).then((id) => setPrekriveno((m) => { const n = new Map(m); id.forEach((broj, i) => n.set(broj, { ...prije.obrisane[i], id: broj })); return n; }));
    } });
    return true;
  }
  /** A tap on a number: a warm-up set over the ones still to come, and the W away again. */
  function brojSerije(j: number, r: Red) {
    const x = vjezbe[j]!;
    if (gdje) zatvori();
    vibriraj(DODIR.prag);
    if (r.vrsta === 'zag') {
      setZag((z) => ({ ...z, [x.v.id]: x.zag.filter((_, i) => i !== r.n) }));
      return promijeniPopis(x.v.id, 'zag', (n) => { n.splice(r.n, 1); return n; });
    }
    const w = zagrijavanjeZa(x, r, nacrtReda(x, r));
    setZag((z) => ({ ...z, [x.v.id]: [...x.zag, w] }));
    setNovi(`${j}/zag-${x.redovi.filter((q) => q.vrsta === 'zag').length}`);
    if (!prozor && !uputaVidljiva) javi(prevedi('Warm-up set added. Tap the W to take it away.'));
  }

  // ------------------------------------------------------------------ the stopwatch
  /** The seconds that ran, or the minutes of a cardio session, as the box writes them. Read from the clock, so a hold is never a second short. */
  const izmjereno = (x: VjezbaTreninga) => { const s = Math.max(1, Math.round((Date.now() - stoperica!.od) / 1000)); return uKutije({ sekunde: s }, x).sek!; };
  function prebaciStopericu(j: number, r: Red) {
    const x = vjezbe[j]!;
    if (stoperica?.vjezbaId === x.v.id && stoperica.kljuc === r.kljuc) {
      promijeniNacrt(x, r, { sek: izmjereno(x) });
      return setStoperica(null);
    }
    if (gdje) zatvori();
    setIdx(j);
    setStoperica({ vjezbaId: x.v.id, kljuc: r.kljuc, od: Date.now() });
  }

  // ------------------------------------------------------------------ the exercise as a whole
  function preskoci(j: number) {
    const id = vjezbe[j]!.v.id;
    setProzor(null);
    setPreskocene(new Set(preskocene).add(id));
    if (gdje) setGdje(null);
    setOtvorene((o) => { const n = new Set(o); n.delete(id); return n; });
    pracenje.naSljedece();
    javi(prevedi('Skipped today'), { vrati: () => setPreskocene((s) => { const n = new Set(s); n.delete(id); return n; }) });
  }
  async function zamijeni(j: number, nova: Vjezba, zauvijek: boolean) {
    const { v } = vjezbe[j]!;
    setProzor(null);
    setBrojSerija((b) => { const { [v.id]: _stara, ...ostale } = b; return ostale; });
    setNacrti((n) => { const { [v.id]: _stara, ...ostali } = n; return ostali; });
    setIdx(await zamijeniVjezbu(t.id, j, v.id, nova.id));
    if (zauvijek) await zamijeniUPlanu(v.id, nova.id);
  }
  /** The plan is asked about only when the exercise is in it; one added for today is only today's anyway. */
  function odabranaZamjena(j: number, nova: Vjezba) {
    const { v } = vjezbe[j]!;
    const uPlanu = t.izPlana && !!p.plan && [...p.plan.dani, ...(p.plan.trup ? [p.plan.trup] : [])].some((d) => d.vjezbe.some((y) => y.vjezbaId === v.id));
    if (uPlanu) setProzor({ t: 'dokad', j, nova });
    else void zamijeni(j, nova, false);
  }
  /** The weight picked on the card goes into every set that isn't done, over what was typed there. */
  function ostani(j: number, da: boolean) {
    const { id } = vjezbe[j]!.v;
    if (gdje) zatvori();
    vibriraj(DODIR.prag);
    promijeniPopis(id, 'radna', (n) => n.map(({ kg: _kg, rep: _rep, ...ostalo }) => ostalo));
    setOstaju((s) => { const n = new Set(s); if (da) n.add(id); else n.delete(id); return n; });
  }
  /** The suggested numbers are then the other machine's own; what was typed stays. */
  function naDruguSpravu(x: VjezbaTreninga) {
    setZag((z) => { const { [x.v.id]: _stari, ...ostali } = z; return ostali; });
    void promijeniSpravu(t.id, x.j, x.v.id, !x.pv.drugaSprava);
  }
  const izborVjezbe = (x: VjezbaTreninga): [string, () => void][] => {
    const { v, j } = x, zatvoriPa = (f: () => void) => () => { setProzor(null); f(); };
    // Up to the weight typed for the first set, else the one it suggests.
    const prva = x.redovi.find((r) => r.vrsta === 'radna'), zaRampu = prva && kgReda(x, prva, nacrtReda(x, prva));
    const rampa = zaRampu ? rampaDo(zaRampu, v) : [];
    const izbor: ([string, () => void] | false)[] = [
      [prevedi('How to do it'), () => setProzor({ t: 'kako', j })],
      [prevedi('Something hurts?'), () => setProzor({ t: 'bol', j })],
      [profil.biljeske?.[v.id] ? prevedi('Edit note') : prevedi('Add a note'), () => setProzor({ t: 'biljeska', j })],
      x.zag.length > 0 && [prevedi('Remove warm-up sets'), zatvoriPa(() => { setZag((z) => ({ ...z, [v.id]: [] })); promijeniPopis(v.id, 'zag', () => []); })],
      !x.zag.length && !x.gotova && rampa.length > 0 && [prevedi('Add warm-up sets'), zatvoriPa(() => { setZag((z) => ({ ...z, [v.id]: rampa })); })],
      x.zag.length > 0 && jeSlozena(v) && !zag[v.id] && [prevedi('Turn off warm-up sets for good'), zatvoriPa(() => { void azurirajProfil({ zagSerije: false }); })],
      v.tip === 'kg' && [dropovaOd(x) ? prevedi('Remove the drop set') : prevedi('Add a drop set'), zatvoriPa(() => { const n = dropovaOd(x) ? 0 : 1; postaviBroj(x, x.pv.serije, n); void promijeniDropove(t.id, j, n); })],
      x.naPostotku && [prevedi('Change your 1RM'), () => setProzor({ t: 'maks', j })],
      (v.tip === 'kg' || !!v.pomoc) && [x.jed === 'kg' ? prevedi('This one is in lbs') : prevedi('This one is in kg'), zatvoriPa(() => { setNacrti((n) => ({ ...n, [v.id]: bezNacrta() })); void postaviJedinicuVjezbe(v.id, x.jed === 'kg' ? 'lbs' : 'kg'); })],
      // The same number weighs differently from one machine to the next.
      v.tip !== 'vrijeme' && (v.oprema === 'sprava' || v.oprema === 'kabel' || !!v.pomoc) && [x.pv.drugaSprava ? prevedi('Back to the usual machine') : prevedi('Another machine today'), zatvoriPa(() => naDruguSpravu(x))],
      !preskocene.has(v.id) && !x.gotova && [prevedi('Skip this exercise today'), () => preskoci(j)]
    ];
    return izbor.filter((q): q is [string, () => void] => !!q);
  };
  const savjeti = (x: VjezbaTreninga) => {
    const c = ciljRanga(x);
    const serija = c && (x.v.tip === 'vrijeme' ? `${c.sekunde} s` : x.v.tip === 'ponavljanja' ? mn(c.ponavljanja!, 'rep') : `${tezina(c.kg!, x.v)} × ${c.ponavljanja}`);
    return [!x.naPostotku && x.radnih === 0 && !x.gotova ? x.savjet.poruka : '', x.naPostotku && x.jedanRM ? prevedi('Weights from your 1RM: {0}{1}.', tezina(x.jedanRM, x.v, 1), profil.maksimumi?.[x.v.id] ? '' : prevedi(', estimated from your sets')) : '',
      c ? prevedi('{0} brings {1} to {2}.', serija, malim(c.skupina), c.info.naziv) : '', prevedi('Rest {0} between sets.', formatVrijeme(x.pv.odmor ?? zadaniOdmor(x.v)))].filter(Boolean);
  };

  /** Once on a phone, and not together with the window of the first workout. */
  function uputiNaPovlacenje() {
    if (!profil.uputaPrvogTreninga) return;
    try {
      if (localStorage.getItem(KLJUC_UPUTE)) return;
      localStorage.setItem(KLJUC_UPUTE, '1');
    } catch { return; /* storage blocked: no hint */ }
    javi(prevedi('Pull a set aside: right adds one, left deletes it.'));
  }

  // ------------------------------------------------------------------ the end
  async function zavrsi() {
    // The rewards that follow play a chime, and sound needs this tap to be allowed.
    pripremiZvuk();
    setSprema(true);
    zavrsava();
    zapamtiOdmor(null);
    await zavrsiTrening(t.id);
    navigate(`/kraj/${t.id}`, { replace: true });
  }
  async function obrisi() {
    zapamtiOdmor(null);
    await obrisiTrening(t.id);
    navigate('/', { replace: true });
  }
  // A running stopwatch says when it began just like a set does.
  const pocetak = () => pocetakTreninga(t.datum, ove.length || !stoperica ? ove : [{ vjezbaId: stoperica.vjezbaId, datum: new Date(stoperica.od).toISOString() }], new Date());

  // An empty free workout opens straight on the exercise picker: the warm-up goes by what is picked.
  const praznoOtvoreno = useRef(false);
  useEffect(() => {
    if (praznoOtvoreno.current || t.vjezbe.length > 0 || t.vrsta) return;
    praznoOtvoreno.current = true;
    setProzor({ t: 'dodaj' });
  }, [t.vjezbe.length, t.vrsta]);

  // A keyboard, on a tablet or a computer, types into the box as the pad does.
  const naTipku = useRef<(e: KeyboardEvent) => void>(() => undefined);
  naTipku.current = (e) => {
    if (!gdje || prozor || upitno || uputaVidljiva || e.ctrlKey || e.metaKey || e.altKey) return;
    const naPloci = e.target instanceof Element && !!e.target.closest('.ploca-unosa');
    if (/^[0-9.,]$/.test(e.key)) tipka(e.key === ',' ? '.' : e.key);
    else if (e.key === 'Backspace') tipka('brisi');
    else if (e.key === 'Escape') zatvori();
    else if (e.key === 'Enter' && !naPloci) dalje();
    else return;
    e.preventDefault();
  };
  useEffect(() => { const f = (e: KeyboardEvent) => naTipku.current(e); window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f); }, []);

  // Before the very first workout, once, when the lifting begins: how it all works. Read (Okay or closed), it never comes back.
  const uputaVidljiva = !profil.uputaPrvogTreninga && !uputaProcitana && t.vrsta !== 'oporavak' && t.vjezbe.length > 0
    && !p.treninzi.some((x) => x.zavrseno && x.vrsta !== 'oporavak') && ove.every((s) => s.zagrijavanje) && (!pripremaCeka || !!gdje);

  // The rows and the cards are given the same functions all along; what they do is always from the latest screen.
  const zadnje = useRef<Radnje>(null!);
  zadnje.current = {
    otvori, gotovo, broj: brojSerije, dodaj, makni, smijeOtici, stoperica: prebaciStopericu,
    zamijeni: (j) => { zatvori(); setProzor({ t: 'zamijeni', j }); }, vise: (j) => { zatvori(); setProzor({ t: 'vise', j }); },
    maks: (j) => { zatvori(); setProzor({ t: 'maks', j }); }, ostani, otvoriZagrijane: (j) => setSveZagrijane((s) => new Set(s).add(vjezbe[j]!.v.id))
  };
  const [radnje] = useState<Radnje>(() => ({
    otvori: (j, r, sto) => zadnje.current.otvori(j, r, sto), gotovo: (j, r) => zadnje.current.gotovo(j, r), broj: (j, r) => zadnje.current.broj(j, r), dodaj: (j, r) => zadnje.current.dodaj(j, r),
    makni: (j, r) => zadnje.current.makni(j, r), smijeOtici: (j, r) => zadnje.current.smijeOtici(j, r), stoperica: (j, r) => zadnje.current.stoperica(j, r),
    zamijeni: (j) => zadnje.current.zamijeni(j), vise: (j) => zadnje.current.vise(j), maks: (j) => zadnje.current.maks(j), ostani: (j, da) => zadnje.current.ostani(j, da), otvoriZagrijane: (j) => zadnje.current.otvoriZagrijane(j)
  }));

  // ------------------------------------------------------------------ the number pad
  const nacin = nacinOcjene(profil);
  const unos: Unos | null = !gdje || !xOd || !rOd ? null : (() => {
    const x = xOd, osnova = { onTipka: tipka, decimale: false };
    const r = rOd!, n = nacrtReda(x, r), makniOvu = r.s ? { onMakni: () => { makni(gdje.j, r); } } : {};
    if (gdje.sto === 'ocjena') {
      if (!nacin) return null;
      return { ...osnova, ...makniOvu, naslov: pitanjeOcjene(nacin), ocjena: { nacin, odabrano: naporReda(r, n), onOdaberi: (napor: Napor) => { promijeniNacrt(x, r, { napor }); if (cekaDone) void spremi(x, r, { ...n, napor }); } }, dalje: cekaDone ? null : { naziv: prevedi('Done'), radi: dalje } };
    }
    const k = gdje.sto, zadnja = x.kutije.at(-1) === k && (!x.ocjenjuje || r.vrsta === 'zag');
    return {
      ...osnova, ...makniOvu, znak: r.vrsta === 'drop' ? <Ikona ime="dolje" velicina={14} debljina={2.8} /> : r.oznaka, naslov: NAZIV_KUTIJE(x, k) + (x.v.poRuci && k === 'kg' ? prevedi(', each hand') : ''),
      decimale: poljeKutije(k, x.minute).decimale, dalje: { naziv: zadnja ? prevedi('Done') : prevedi('Next'), radi: dalje },
      ...(r.prosla && !r.s ? { prosli: { tekst: r.prosla.pomoc ? `−${broj(r.prosla.pomoc, x.jed)} × ${r.prosla.ponavljanja}` : opisSerije(r.prosla, x.v, true), uzmi: () => { promijeniNacrt(x, r, uKutije(r.prosla!, x)); setSvjeze(true); } } } : {})
    };
  })();

  // ------------------------------------------------------------------ the bottom line
  const opisNarednog = (() => {
    if (!naRedu) return '';
    const { x, r } = naRedu, serija = opisReda(x, r, nacrtReda(x, r)), ime = imeIOprema(x.v)[0];
    if (naredno === 'bez') return prevedi('No rest. {0} {1}', r.vrsta === 'drop' ? prevedi('Drop to') : `${ime},`, serija || prevedi('your set'));
    if (naredno === 'gotov') return prevedi('Rest is over. {0}{1}', ime, serija ? `, ${serija}` : '');
    return prevedi('Rest, then {0}', serija && x.redovi.some((q) => q.s) ? serija : ime);
  })();
  const upravoRekord = ove.length > 0 && rekordi.has(ove.at(-1)!.id!);
  const napomene = useMemo(() => new Map(listaVjezbi.flatMap((v) => { const n = profil.skriveniSavjeti?.includes(v.id) ? null : napomenaZaVjezbu(v, profil.problemi); return n ? [[v.id, n]] : []; })), [listaVjezbi, profil.skriveniSavjeti, profil.problemi]);
  const tjedan = t.tjedan ? [prevedi('Week {0}', t.tjedan), t.faza, p.plan?.faze?.find((f) => f.naziv === t.faza)?.napor].filter(Boolean).join(' · ') : undefined;
  const kontekst = () => kontekstIz(profil, p.vlastite, mjesto);
  const preklopi = (kljuc: string) => { if (gdje) zatvori(); setOtvorene((o) => { const n = new Set(o); if (!n.delete(kljuc)) n.add(kljuc); return n; }); };
  const xProzora = prozor && 'j' in prozor ? vjezbe[prozor.j] : null;
  const prvaZaUputu = vjezbe[0] && jeSlozena(vjezbe[0].v) && vjezbe[0].radnih === 0 ? vjezbe[0] : null;
  const uTijeku = () => ({ kraj: krajTreninga(ove, new Date()), pocetak: pocetak() });

  return (
    <main className={`ekran bez-nav trening${gdje ? ' pise' : ''}`}>
      <header className="trening-glava" ref={glava}>
        <div>
          <button type="button" className="ikona-gumb" aria-label={prevedi('Back to Today, the workout stays open')} onClick={() => navigate('/')}><Ikona ime="natrag" velicina={22} debljina={2.2} /></button>
          <h1>{t.danNaziv}{t.mjesto && t.vrsta !== 'trup' ? <small> {malim(MJESTA.find(([m]) => m === t.mjesto)?.[1] ?? '')}</small> : null}</h1>
          <Proteklo od={pocetak} />
          <button type="button" className="kraj-gumb" onClick={() => { zatvori(); setProzor({ t: 'zavrsi' }); }}>{prevedi('Finish')}</button>
        </div>
        {vjezbe.length > 0 && <div className="crtice" role="img" aria-label={prevedi('{0} of {1} done', vjezbe.filter((x) => x?.gotova).length, mn(vjezbe.length, 'exercise'))}>{vjezbe.map((x, j) => <i key={j} style={{ ['--udio' as string]: x ? udioVjezbe(x, preskocene.has(x.v.id)) : 1 }} />)}</div>}
      </header>

      <div className="vj-popis" ref={popis} onPointerDown={() => pracenje.pusti()} onWheel={() => pracenje.pusti()}
        onClick={(e: MouseEvent) => { if (gdje && !(e.target as Element).closest('button, label, a, input')) zatvori(); }}>
        {!t.vrsta && (
          <KarticaPokreta naziv={prevedi('Warm-up')} minuta={minutaPripreme(razgibavanje.length, minutaGrijanja)} aktivna={aktivna === PRIPREMA}
            uvod={prevedi('For {0}. Nothing should hurt.', t.vjezbe.length ? prevedi('today\'s exercises') : prevedi('your workout'))} gotova={priprema === 'gotova'} preskocena={priprema === 'preskocena'}
            otvorena={priprema ? otvorene.has(PRIPREMA) : true} onSklopi={() => preklopi(PRIPREMA)}
            dijelovi={[
              { naslov: prevedi('First, get the pulse up'), pokreti: [{ id: 'grijanje', naziv: grijanje.replace(/^\d+\s*min\s+(?:(?:on|of)\s+)?(?:an?\s+)?/i, '').replace(/^./, (s) => s.toUpperCase()), sekunde: minutaGrijanja * 60 }] },
              { naslov: prevedi('Then joints and mobility'), pokreti: razgibavanje }
            ]}
            onGotovo={() => {
              vibriraj(DODIR.gotovo);
              setGotovaPriprema('gotova');
              setOtvorene((o) => { const n = new Set(o); n.delete(PRIPREMA); return n; });
              void azurirajTrening(t.id, { zagrijavanje: true, zglobovi: true });
              pracenje.naSljedece(popis.current?.firstElementChild);
              uputiNaPovlacenje();
            }} />
        )}
        {grupe.map((g) => {
          const kljuc = kljucGrupe(g), ovdje = !!gdje && g.some((x) => x.j === gdje.j);
          return (
            <KarticaVjezbe key={`${g[0].j}-${kljuc}`} vjezbe={g} nacrti={nacrti} ispravak={ovdje ? ispravak : null} gdje={ovdje ? gdje : null} svjeze={svjeze}
              sada={sada && !pripremaCeka && g.some((x) => x.j === sada.j) ? sada : null} aktivna={aktivna === kljuc} otvorena={otvorenaGrupa(g)} gotova={gotovaGrupa(g)} preskocene={preskocene} rekordi={rekordi} novi={novi}
              sveZagrijane={sveZagrijane} nacin={nacin} mjeri={stoperica} biljeske={profil.biljeske} napomene={napomene} tjedan={g[0].j === 0 ? tjedan : undefined} radnje={radnje} onSklopi={() => preklopi(kljuc)} onSakrijSavjet={(id) => void sakrijSavjet(id)} />
          );
        })}
        <button type="button" className="vk vk-dodaj" onClick={() => { zatvori(); setProzor({ t: 'dodaj' }); }}><span>{prevedi('Add exercise')}</span><Ikona ime="plus" velicina={20} debljina={2.2} /></button>
        {istezanja.length > 0 && (
          <KarticaPokreta naziv={prevedi('Stretching')} minuta={minutaIstezanja(istezanja)} aktivna={aktivna === ISTEZANJE} uvod={prevedi('For what you train today. Never into pain.')} gotova={istegnuto} preskocena={false}
            otvorena={istegnuto ? otvorene.has(ISTEZANJE) : true} onSklopi={() => preklopi(ISTEZANJE)}
            dijelovi={[{ pokreti: istezanja.map((i) => ({ id: i.id, naziv: i.naziv, kako: i.kako, zasto: zastoIstezanje(i, listaVjezbi), misici: i.misici, sekunde: i.sekunde, straneObje: i.straneObje })) }]}
            onGotovo={() => {
              vibriraj(DODIR.gotovo);
              setGotovoIstezanje(true);
              setOtvorene((o) => { const n = new Set(o); n.delete(ISTEZANJE); return n; });
              void azurirajTrening(t.id, { istezanje: true });
            }} />
        )}
        <div className="kuc-okvir" ref={okvir} aria-hidden="true" />
      </div>

      <div className="trening-dno" ref={dno}>
        {!gdje && (kraj ? <button type="button" className="gumb glavni" onClick={() => setProzor({ t: 'zavrsi' })}>{prevedi('Finish workout')}</button>
          : (odmorDo !== null || (naredno && naRedu)) && !sveGotovo && (
            <OdmorTraka kraj={odmorDo} ukupno={odmorUkupno} tekst={opisNarednog} onPreskoci={() => setOdmorDo(null)} onKraj={() => { setOdmorDo(null); setNaredno('gotov'); }} />
          ))}
      </div>
      <PlocaUnosa unos={unos} odmorDo={odmorDo} odmorUkupno={odmorUkupno} onZatvori={zatvori} onVisina={naVisinuPloce} />
      <div className={`trening-poruka${poruka ? ' da' : ''}`} role={poruka?.greska ? 'alert' : 'status'}>
        {poruka && <span key={poruka.n}>{poruka.tekst}{poruka.vrati && <button type="button" onClick={() => { poruka.vrati!(); setPoruka(null); }}>{prevedi('Undo')}</button>}</span>}
      </div>
      <span className="sr" role="status">{upravoRekord ? prevedi('New personal record') : ''}</span>

      {uputaVidljiva && (
        <ProzorPrvogTreninga prva={prvaZaUputu} nacin={nacin} onZatvori={() => { setUputaProcitana(true); void azurirajProfil({ uputaPrvogTreninga: true }); }}
          onBroj={() => { const x = prvaZaUputu!; brojSerije(x.j, x.redovi.find((r) => r.vrsta === 'zag' && !r.s) ?? x.redovi.find((r) => r.vrsta === 'radna')!); }} />
      )}
      {prozor?.t === 'dodaj' && (
        <BiracVjezbe naslov={prevedi('Add exercise')} oprema={mjesto} iskoristene={t.vjezbe.map((x) => x.vjezbaId)} onZatvori={() => setProzor(null)}
          onOdaberi={async (v) => { await dodajVjezbuUTrening(t, v.id, v.raspon, pocetneSerije(v)); setProzor(null); }} />
      )}
      {prozor?.t === 'zavrsi' && (() => {
        const { kraj: do_, pocetak: od } = uTijeku(), radnih = ove.filter((s) => !s.zagrijavanje).length;
        return (
          <ProzorKraja radnih={radnih} ima={ove.length > 0} ostalo={vjezbe.reduce((n, x) => n + (x ? preostali(x).filter((r) => r.vrsta !== 'zag').length : 0), 0)} sekunde={Math.max(0, (do_.getTime() - od.getTime()) / 1000)}
            kratko={!t.vrsta && radnih > 0 && minutaTreninga({ datum: od.toISOString(), zavrseno: do_.toISOString() }) < XP.minMinuta} biljeska={t.biljeska ?? ''} sprema={sprema}
            onBiljeska={(s) => void azurirajTrening(t.id, { biljeska: s || undefined })} onZavrsi={() => void zavrsi()} onObrisi={() => void obrisi()} onZatvori={() => setProzor(null)} />
        );
      })()}
      {xProzora && prozor?.t === 'vise' && <ProzorVjezbe x={xProzora} opis={<>{opisVjezbe(xProzora)}</>} savjet={savjeti(xProzora)} izbor={izborVjezbe(xProzora)} onZatvori={() => setProzor(null)} />}
      {xProzora && prozor?.t === 'bol' && (
        <ProzorBol v={xProzora.v} opcije={(z) => zamjene(xProzora.v.id, kontekst(), t.vjezbe.map((x) => x.vjezbaId), z).slice(0, 4)} onOdaberi={(o) => odabranaZamjena(xProzora.j, o)} onPreskoci={() => preskoci(xProzora.j)} onZatvori={() => setProzor(null)} />
      )}
      {xProzora && prozor?.t === 'zamijeni' && (
        <BiracVjezbe naslov={prevedi('Instead of: {0}', xProzora.v.naziv)} trenutna={xProzora.v} oprema={mjesto} iskoristene={t.vjezbe.map((x) => x.vjezbaId)} onZatvori={() => setProzor(null)} onOdaberi={(o) => odabranaZamjena(xProzora.j, o)} />
      )}
      {xProzora && prozor?.t === 'dokad' && <ProzorDokad stara={xProzora.v} nova={prozor.nova} onOdaberi={(zauvijek) => void zamijeni(prozor.j, prozor.nova, zauvijek)} onZatvori={() => setProzor(null)} />}
      {xProzora && prozor?.t === 'kako' && <Sheet naslov={xProzora.v.naziv} onZatvori={() => setProzor(null)}><MisiciVjezbe v={xProzora.v} /><KakoSeRadi v={xProzora.v} /></Sheet>}
      {xProzora && prozor?.t === 'biljeska' && <ProzorBiljeske v={xProzora.v} tekst={profil.biljeske?.[xProzora.v.id] ?? ''} onSpremi={(s) => { void spremiBiljesku(xProzora.v.id, s); setProzor(null); }} onZatvori={() => setProzor(null)} />}
      {xProzora && prozor?.t === 'maks' && <ProzorMaks x={xProzora} onSpremi={(kg) => { void postaviMaks(xProzora.v.id, kg); setProzor(null); }} onZatvori={() => setProzor(null)} />}
      {upitno && (
        <PotvrdaUnosa sumnja={upitno.sumnja} v={upitno.x.v} onIspravi={() => { const { x, r } = upitno; setUpitno(null); zatvoreno.current = -Infinity; if (!r.s) otvori(x.j, r, x.kutije[0]); }}
          onPrijedlog={(v) => { const u = upitno; setUpitno(null); void spremi(u.x, u.r, u.nacrt, v); }}
          onTocno={() => { const u = upitno, c = procitajRed(u.x, u.r, u.nacrt); setUpitno(null); if ('serija' in c) void spremi(u.x, u.r, u.nacrt, c.serija); }} />
      )}
    </main>
  );
}
