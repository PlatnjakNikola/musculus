import { STUPNJEVI } from './rang';
import { dodajDane, kljucTjedna, pocetakTjedna } from './vrijeme';

/**
 * The league ladder. Everyone climbs on their own XP (the same XP a workout already gives): 8 leagues of 3 divisions,
 * each division a bar of XP. A full bar in division I calls up the next league's boss: new PRs on a few different
 * exercises within a few workouts. Missed planned training costs XP, with a shield before dropping a league. Seasons reset
 * on 1 January and 1 July to half your league. Worked out on the phone from its own history, so it works without an
 * account; the server only keeps what's shown to others.
 */

/** XP in one division of each league, lowest league first. */
export const VELICINA_DIVIZIJE = [300, 450, 650, 900, 1200, 1500, 1900, 2400] as const;
/** New PRs needed to beat the boss of each league (index = the league you go up to). */
export const PR_ZA_BOSSA = [0, 1, 1, 2, 2, 3, 3, 3] as const;
/**
 * Workouts the boss waits for, longer the more PRs it takes: on a four-day plan 4 workouts meet most exercises once, 8 meet
 * them twice, and whoever stands before the bigger bosses has trained long enough for PRs to come slowly.
 */
export const TRENINGA_ZA_BOSSA = [0, 4, 4, 6, 6, 8, 8, 8] as const;
/** XP off the bar for each missed planned workout. */
export const KAZNA = 50;
/** Days of shield at 0 in division III before a missed workout drops you a league. */
export const DANA_STITA = 7;
/** Where a lost boss leaves the bar: 75% of division I. */
export const NAKON_PORAZA = 0.75;
export const ZADNJA_LIGA = VELICINA_DIVIZIJE.length - 1;
/** Divisions in a league, written lowest first. */
export const DIVIZIJE = STUPNJEVI;
/** How many of the top Dragons make Legends. */
export const BROJ_LEGENDI = 10;

/**
 * The ladder's first season counts XP from the Monday of the week it came out (local time) and runs to 1 July 2027.
 * Missed workouts only count from the day after it came out: nobody loses XP for a rule they didn't know.
 */
export const POCETAK_RANGA = new Date(2026, 11, 14);
export const POCETAK_KAZNI = new Date(2026, 11, 21);

export interface Sezona { broj: number; od: Date; do: Date }

/** The season a moment falls in: the first from the start of the ladder to 1 July 2027, then half-years. */
export function sezonaZa(d: Date): Sezona {
  const prvaDo = new Date(2027, 6, 1);
  if (d < prvaDo) return { broj: 1, od: POCETAK_RANGA, do: prvaDo };
  const polugodista = (d.getFullYear() - 2027) * 2 + (d.getMonth() >= 6 ? 1 : 0); // H2 2027 = 1
  const od = new Date(2027 + Math.floor(polugodista / 2), (polugodista % 2) * 6, 1);
  return { broj: polugodista + 1, od, do: new Date(od.getFullYear(), od.getMonth() + 6, 1) };
}

/** The league after a season's reset: half, rounded up (Dragon → Eagle, Snake → Mouse). */
export const ligaNakonReseta = (liga: number) => Math.ceil((liga + 1) / 2) - 1;

export interface Boss {
  /** The league it guards (the one you go up to). */
  liga: number;
  potrebno: number;
  /** Exercises with a new PR since the boss turned up. */
  pr: string[];
  treninga: number;
  /** Workouts it waits for in all. */
  rok: number;
  od: string;
}

export interface StanjeRanga {
  sezona: Sezona;
  liga: number;
  /** 0 = III, 1 = II, 2 = I. */
  divizija: number;
  xp: number;
  velicina: number;
  boss: Boss | null;
  /** At 0 in division III: until when a missed workout doesn't drop you a league. */
  stit: string | null;
  najbolje: { liga: number; divizija: number };
  /** XP earned this season, before any penalty: what the server checks against. */
  xpSezone: number;
  /** One number for the whole ladder, for ranking: every division passed plus the bar. */
  bodovi: number;
  /** Where the season started (after the reset). */
  pocetnaLiga: number;
  /** Missed planned workouts this season that cost XP: the day and how much. */
  kazne: { dan: string; xp: number }[];
}

export interface UlazRanga {
  xp: { datum: string; xp: number; treningId?: number }[];
  treninzi: { id?: number; datum: string; zavrseno?: string | boolean; vrsta?: string }[];
  /** Exercises with a new PR in a workout; asked only for workouts while a boss waits. */
  rekordi: (treningId: number) => string[];
  /** Fixed training days (Monday = 0), or none for "any day". */
  daniTreninga?: number[] | null;
  daniTjedno: number;
  /** Earlier schedules, each from its day on: a past day is judged by the days that were set then. */
  rasporedi?: { od: string; dani: number[] | null; tjedno: number }[];
  /** When this person started: nothing can be missed before it. */
  pocetak?: string;
  /** Days with cardio instead of a workout (day keys): the workout missed that day costs nothing. */
  kardioDani?: string[];
  /** Rest weeks (Monday keys): nothing is missed in them. */
  tjedniOdmora: string[];
  sada: Date;
}

/** Ladder points of a place: every division below it in full, plus the bar. */
export function bodoviZa(liga: number, divizija: number, xp: number): number {
  let b = 0;
  for (let l = 0; l < liga; l++) b += VELICINA_DIVIZIJE[l] * 3;
  return b + VELICINA_DIVIZIJE[liga] * divizija + xp;
}

export const nazivMjesta = (liga: number, divizija: number, lige: readonly (readonly [string, string])[]) => `${lige[liga][0]} ${DIVIZIJE[divizija]}`;

const kljucDana = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const pocetakDana = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

interface Dogadaj {
  vrijeme: number;
  xp: number;
  /** A finished workout that earned XP: it counts for a boss. */
  treningId?: number;
}

/** Where you stand now. */
export const rangLige = (u: UlazRanga): StanjeRanga => sveSezone(u).at(-1)!;

/** The whole ladder up to now: every season from the start, each beginning where the last one's reset leaves it. The last one is still going. */
export function sveSezone(u: UlazRanga): StanjeRanga[] {
  // XP events, a workout's together as one (they are written together when it's finished).
  const poTreningu = new Map<number, Dogadaj>();
  const dogadaji: Dogadaj[] = [];
  const pravi = new Set(u.treninzi.filter((t) => t.zavrseno && !t.vrsta && t.id !== undefined).map((t) => t.id!));
  for (const e of u.xp) {
    const v = new Date(e.datum).getTime();
    if (!Number.isFinite(v) || e.xp <= 0) continue;
    if (e.treningId !== undefined) {
      const d = poTreningu.get(e.treningId);
      if (d) { d.xp += e.xp; d.vrijeme = Math.min(d.vrijeme, v); continue; }
      const novi: Dogadaj = { vrijeme: v, xp: e.xp, treningId: pravi.has(e.treningId) ? e.treningId : undefined };
      poTreningu.set(e.treningId, novi);
      dogadaji.push(novi);
    } else {
      dogadaji.push({ vrijeme: v, xp: e.xp });
    }
  }
  dogadaji.sort((a, b) => a.vrijeme - b.vrijeme);
  const daniPravih = new Map<string, number>();
  for (const t of u.treninzi) if (t.zavrseno && !t.vrsta) daniPravih.set(kljucDana(new Date(t.datum)), (daniPravih.get(kljucDana(new Date(t.datum))) ?? 0) + 1);

  const odmori = new Set(u.tjedniOdmora);
  let sezona = sezonaZa(POCETAK_RANGA);
  let pocetna = 0;
  const sve: StanjeRanga[] = [];
  for (;;) {
    const kraj = u.sada < sezona.do ? u.sada : sezona.do;
    const s = jednaSezona(sezona, pocetna, dogadaji, kraj, u, daniPravih, odmori);
    sve.push(s);
    if (u.sada < sezona.do) return sve;
    pocetna = ligaNakonReseta(s.liga);
    sezona = sezonaZa(sezona.do);
  }
}

function jednaSezona(sezona: Sezona, pocetnaLiga: number, dogadaji: Dogadaj[], kraj: Date, u: UlazRanga,
  daniPravih: Map<string, number>, odmori: Set<string>): StanjeRanga {
  let liga = pocetnaLiga;
  let divizija = 0;
  let xp = 0;
  // Changed inside the helpers below too, so typed wide on purpose.
  let boss = null as Boss | null;
  let stit = null as Date | null;
  let xpSezone = 0;
  const kazne: { dan: string; xp: number }[] = [];
  let najbolje = { liga, divizija };
  const velicina = () => VELICINA_DIVIZIJE[liga];
  const zapamti = () => { if (bodoviZa(liga, divizija, 0) > bodoviZa(najbolje.liga, najbolje.divizija, 0)) najbolje = { liga, divizija }; };

  const dodaj = (kolicina: number, vrijeme: number) => {
    xp += kolicina;
    if (xp > 0) stit = null;
    while (xp >= velicina()) {
      if (divizija < 2) { xp -= velicina(); divizija++; zapamti(); continue; }
      if (liga === ZADNJA_LIGA) break; // Dragon I has no top: the XP just keeps adding up.
      xp = velicina();
      boss = { liga: liga + 1, potrebno: PR_ZA_BOSSA[liga + 1], pr: [], treninga: 0, rok: TRENINGA_ZA_BOSSA[liga + 1], od: new Date(vrijeme).toISOString() };
      break;
    }
  };

  const kazni = (koliko: number, dan: Date) => {
    if (boss || koliko <= 0) return;
    // What it really cost: a bar already at 0 has nothing left to lose.
    kazne.push({ dan: kljucDana(dan), xp: Math.min(koliko, xp + divizija * velicina()) });
    xp -= koliko;
    while (xp < 0 && divizija > 0) { divizija--; xp += velicina(); }
    if (xp >= 0) return;
    xp = 0;
    if (!stit) { stit = dodajDane(dan, DANA_STITA + 1); return; }
    if (dan < stit || liga === 0) return;
    // The shield is over and another workout was missed: down a league, to 75% of its division I.
    liga--;
    divizija = 2;
    xp = Math.round(velicina() * NAKON_PORAZA);
    stit = null;
  };

  // Missed planned training, day by day from the season's start (not before the first day it counts) to yesterday.
  const odDana = pocetakDana(sezona.od < POCETAK_RANGA ? POCETAK_RANGA : sezona.od);
  const dosao = u.pocetak ? new Date(u.pocetak) : null;
  const odKazni = pocetakDana(new Date(Math.max(POCETAK_KAZNI.getTime(), odDana.getTime(), dosao && Number.isFinite(dosao.getTime()) ? dosao.getTime() : 0)));
  const doDana = pocetakDana(kraj);
  const rasporedNa = (dan: Date): { dani: number[] | null; tjedno: number } => {
    if (!u.rasporedi?.length) return { dani: u.daniTreninga?.length ? u.daniTreninga : null, tjedno: u.daniTjedno };
    const k = kljucDana(dan);
    return u.rasporedi.reduce((r, x) => (x.od <= k ? x : r), u.rasporedi[0]);
  };
  const kardio = new Set(u.kardioDani);
  const kazneDana = (dan: Date): number => {
    if (odmori.has(kljucTjedna(dan))) return 0;
    const r = rasporedNa(dan);
    if (r.dani) return r.dani.includes((dan.getDay() + 6) % 7) && !daniPravih.has(kljucDana(dan)) && !kardio.has(kljucDana(dan)) ? KAZNA : 0;
    // Any day: on Sunday, the week's workouts under the goal (only weeks the season holds in full).
    if (dan.getDay() !== 0) return 0;
    const pon = pocetakTjedna(dan);
    if (pon < odKazni) return 0;
    // A schedule changed during the week: the easier goal counts, and fixed days were already judged one by one.
    const uPon = rasporedNa(pon);
    if (uPon.dani) return 0;
    let n = 0;
    for (let k = 0; k < 7; k++) {
      const kljuc = kljucDana(dodajDane(pon, k));
      n += daniPravih.get(kljuc) ?? (kardio.has(kljuc) ? 1 : 0);
    }
    return Math.max(0, Math.min(r.tjedno, uPon.tjedno) - n) * KAZNA;
  };

  let i = dogadaji.findIndex((d) => d.vrijeme >= sezona.od.getTime() && d.vrijeme >= POCETAK_RANGA.getTime());
  if (i < 0) i = dogadaji.length;
  const krajMs = kraj.getTime();
  for (let dan = odDana; dan.getTime() <= doDana.getTime(); dan = dodajDane(dan, 1)) {
    const sutra = dodajDane(dan, 1).getTime();
    for (; i < dogadaji.length && dogadaji[i].vrijeme < sutra && dogadaji[i].vrijeme < krajMs; i++) {
      const d = dogadaji[i];
      xpSezone += d.xp;
      const b = boss;
      if (b) {
        // While the boss waits the bar stays full: only its workouts count, and their PRs.
        if (d.treningId === undefined) continue;
        b.treninga++;
        for (const id of u.rekordi(d.treningId)) if (!b.pr.includes(id)) b.pr.push(id);
        if (b.pr.length >= b.potrebno) {
          liga = b.liga; divizija = 0; xp = 0; boss = null; zapamti();
        } else if (b.treninga >= b.rok) {
          xp = Math.round(velicina() * NAKON_PORAZA); boss = null;
        }
        continue;
      }
      dodaj(d.xp, d.vrijeme);
    }
    // The day is judged once it's over.
    if (sutra <= krajMs && dan >= odKazni) kazni(kazneDana(dan), dan);
  }

  const bodovi = bodoviZa(liga, divizija, xp);
  const stitDo = stit;
  return {
    sezona, liga, divizija, xp, velicina: velicina(), boss, stit: stitDo ? kljucDana(stitDo) : null, najbolje, xpSezone, bodovi, pocetnaLiga, kazne
  };
}
