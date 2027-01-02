import { kratkiTrening, odvojiDan, procitajSport, type Aktivnost } from './citacSporta';
import { odrezi } from './tekst';
import { KATEGORIJA_MISICA } from '../data/vjezbe';
import { DODATNE } from '../data/vjezbe-dodatne';
import type { Misic, OpremaVjezbe, Plan, PlanDan, PlanVjezba, TipUnosa, Vjezba } from '../types';
import { idVlastite, parseCsv, prepoznajPoSerijama, prepoznajVjezbu, tipIzSerija, uveziCsv, type RezultatUvoza, type UvezenaSerija } from './csv';
import { UVEZENO } from './plan';
import { prevedi } from './jezik';

/** One exercise as read from someone's own plan, before it is matched to the library. */
export interface StavkaPlana {
  /** The line as it was written, to show next to the match. */
  izvorno: string;
  naziv: string;
  serije: number;
  repMin: number;
  repMax: number;
  /** Seconds per set, for holds like a plank. */
  sekunde?: number;
  odmor?: number;
  rpe?: number;
  posto?: number;
  amrap?: boolean;
  /** Done as a superset with the exercise before it (A1, A2). */
  uz?: boolean;
  /** No sets or reps were written, so it starts at 3 × 8–12. */
  zadano?: boolean;
  /** A sport, already known (lib/citacSporta): which one, how far, and what else the line said. */
  vjezbaId?: string;
  metara?: number;
  najmanje?: boolean;
  napomena?: string;
  /** A number that can be minutes or metres, until the person says which. */
  nejasno?: number;
  pogodjeno?: boolean;
}

export interface DanPlana {
  naziv: string;
  vjezbe: StavkaPlana[];
}

export interface ProcitaniPlan {
  izvor: 'tekst' | 'tablica' | 'Hevy' | 'Strong';
  dani: DanPlana[];
  /** Lines that looked like something but were not read, so nothing goes missing without a word. */
  preskoceno: string[];
  /** The plan had more weeks; only the first was taken. */
  samoPrviTjedan: boolean;
  /** More than seven days, or a very long day, was cut. */
  skraceno: boolean;
  /** From a Hevy or Strong export: the workouts themselves, to bring in as history. */
  povijest?: RezultatUvoza;
}

const MAKS_DANA = 7;
const MAKS_VJEZBI = 15;

// ---------------------------------------------------------------------------------------------------------------
// Exercise names

const bezKvacica = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D');

/**
 * Croatian names and the usual shorthand, turned into the English words the library uses. Applied to both sides,
 * in order, after accents are gone: phrases before the single words they contain.
 */
const SINONIMI: [RegExp, string][] = [
  [/\b(pull|push|chin|sit) ?ups?\b/g, '$1 up'],
  [/\bsmith machine\b/g, 'smith'],
  [/\bhammer strength\b/g, 'hammerstrength'],
  [/\bez ?bar\b|\bez sipk\w*/g, 'ez'],
  [/\btrap ?bar\b|\bhex ?bar\b/g, 'trapbar'],
  // "Veslanje bučicom": with one dumbbell, one arm at a time.
  [/\bveslanj\w* bucicom\b/g, 'one arm row dumbbell'],
  [/\b(db|dbs|bucic\w*)\b/g, 'dumbbell'],
  [/\b(bb|sipk\w*)\b/g, 'barbell'],
  [/\b(kb|girj\w*)\b/g, 'kettlebell'],
  [/\b(sajl\w*|kabel\w*|kablu|cables)\b/g, 'cable'],
  [/\b(sprav\w*|masin\w*|machines)\b/g, 'machine'],
  [/\b(guma|gumom|gumi|elasti\w*|traka|trakom|bands|banded)\b/g, 'band'],
  [/\b(vlastit\w*|tjelesn\w*) tezin\w*|\bbez opreme\b|\bbw\b/g, 'bodyweight'],
  [/\bohp\b|\bmilitary press\b|\bvojnick\w*( potisak)?\b|\bpotisak iznad glave\b/g, 'overhead press'],
  [/\brdl\b/g, 'romanian deadlift'],
  [/\bsldl\b/g, 'stiff leg deadlift'],
  [/\bbp\b/g, 'bench press'],
  [/\bdl\b/g, 'deadlift'],
  [/\bskullcrushers?\b/g, 'skull crusher'],
  [/\bfrancusk\w*( potisak| press)?\b/g, 'skull crusher'],
  [/\bpress ?downs?\b/g, 'pushdown'],
  [/\bpull downs?\b/g, 'pulldown'],
  [/\blat pull(down)?\b/g, 'lat pulldown'],
  [/\bpovlacenj\w*( \w+){0,3} (do|na|prema) prs\w*|\bpovlacenj\w* (na )?lat\w*/g, 'lat pulldown'],
  [/\bpovlacenj\w*/g, 'pulldown'],
  [/\bpec ?dec?k?\b|\bpeck deck\b/g, 'pec deck fly'],
  [/\b(cable )?cross ?overs?\b/g, 'chest fly cable'],
  [/\brear delts?( fly\w*| raise\w*)?\b|\bstraznj\w* ram\w*\b/g, 'reverse fly'],
  [/\b(ham|hamstring) curls?\b/g, 'leg curl'],
  [/\bleg ext\b/g, 'leg extension'],
  [/\bflyes\b|\bflys\b/g, 'fly'],
  [/\bcalves\b/g, 'calf'],
  [/\bcrunches\b/g, 'crunch'],
  [/\b(bicep|bicepsi)\b/g, 'biceps'],
  [/\btricep\b/g, 'triceps'],
  // Croatian
  [/\bzgib\w* (pothvat\w*|podhvat\w*)/g, 'chin up'],
  [/\bzgib\w*/g, 'pull up'],
  [/\bsklek\w*/g, 'push up'],
  [/\bpropadanj\w*|\bdipsevi\b/g, 'dip'],
  [/\bbugarsk\w*/g, 'bulgarian'],
  [/\brumunjsk\w*( mrtvo dizanje| mrtvo| deadlift)?/g, 'romanian deadlift'],
  [/\bmrtvo dizanj\w*|\bmrtvo\b/g, 'deadlift'],
  [/\bcucanj\w*|\bcucnj\w*/g, 'squat'],
  [/\bnozn\w* pres\w*|\bpresa\b/g, 'leg press'],
  [/\b(pregib\w*|pregibanj\w*|fleksij\w*) (za )?nog\w*/g, 'leg curl'],
  [/\b(ekstenzij\w*|opruzanj\w*) (za )?nog\w*/g, 'leg extension'],
  [/\bhiperekstenzij\w*/g, 'back extension'],
  [/\bekstenzij\w*/g, 'extension'],
  [/\bcekic\w*/g, 'hammer curl'],
  [/\bpregib\w*/g, 'curl'],
  [/\bpotisak (kukom|kuka|kukovima)\b/g, 'hip thrust'],
  [/\bglute most\b|\bmost\b/g, 'glute bridge'],
  [/\bpotisak\b/g, 'press'],
  [/\bklup\w*/g, 'bench'],
  [/\bram\w*/g, 'shoulder'],
  [/\bodrucenj\w*|\blateraln\w*( podizanj\w*)?|\bbocn\w* podizanj\w*/g, 'lateral raise'],
  [/\bpredrucenj\w*|\bprednj\w* podizanj\w*/g, 'front raise'],
  [/\bletenj\w*|\brazvlacenj\w*/g, 'fly'],
  [/\bpodizanj\w* na prst\w*|\blistov\w*|\blist\b/g, 'calf raise'],
  [/\bpodizanj\w* nog\w*/g, 'leg raise'],
  [/\btrbusnjac\w*/g, 'crunch'],
  [/\bslijeganj\w*/g, 'shrug'],
  [/\bveslanj\w*/g, 'row'],
  [/\biskora\w*/g, 'lunge'],
  [/\bpretklon\w*/g, 'bent over'],
  [/\b(u )?vis(u|enj\w*)\b/g, 'hanging'],
  [/\buski\w* hvat\w*/g, 'close grip'],
  [/\bsirok\w* hvat\w*/g, 'wide grip'],
  [/\bneutraln\w* hvat\w*/g, 'neutral grip'],
  [/\bjednoruc\w*|\bjednom rukom\b/g, 'single arm'],
  [/\bjednonoz\w*|\bjednom nogom\b/g, 'single leg'],
  [/\bsjedec\w*|\bsjedeci\b/g, 'seated'],
  [/\bstojec\w*/g, 'standing'],
  [/\blezec\w*/g, 'lying'],
  [/\bhodajuc\w*/g, 'walking'],
  [/\bobrnut\w*|\bunatrag\b/g, 'reverse'],
  [/\bkos\w*/g, 'incline'],
  [/\bprednj\w*/g, 'front'],
  [/\bbocn\w*/g, 'side'],
  [/\bizdrzaj\w*/g, 'hold'],
  [/\bfarmer\w*( s)?( walks?| carry)?\b/g, 'farmer carry'],
  [/\bnosenj\w*/g, 'carry'],
  [/\bmrtv\w* bub\w*/g, 'dead bug'],
  [/\bprs\w*/g, 'chest'],
  // A bare name means the usual one: "row" is the barbell row, "curl" the biceps curl, "bench" the press.
  [/^ rows? $/, ' bent over row '],
  [/^ curls? $/, ' biceps curl '],
  [/^ fly $/, ' chest fly '],
  [/(?<!\bpress\b.*)\bbench\b(?!.*\b(press|dip)\b)/g, 'bench press']
];

const STOP = new Set(['s', 'sa', 'na', 'za', 'do', 'i', 'a', 'the', 'of', 'with', 'on', 'in', 'u', 'od', 'po', 'and', 'to', 'iz']);
const OPREMA = new Set(['dumbbell', 'barbell', 'kettlebell', 'ez', 'cable', 'machine', 'smith', 'band', 'bodyweight', 'plate', 'hammerstrength', 'weighted']);
/** Words that say little about which exercise it is: "curl" is the biceps curl, "chest fly" and "fly" the same move. */
const SLABE = new Set(['bicep', 'tricep', 'chest', 'bent', 'over', 'standing', 'seated', 'grip', 'supported', 'exercise']);

const rijeciCache = new Map<string, string[]>();

function rijeci(naziv: string): string[] {
  const iz = rijeciCache.get(naziv);
  if (iz) return iz;
  const r = rijeciBez(naziv);
  if (rijeciCache.size < 2000) rijeciCache.set(naziv, r);
  return r;
}

function rijeciBez(naziv: string): string[] {
  let n = ' ' + bezKvacica(naziv.toLowerCase()).replace(/[-_/–]/g, ' ').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ') + ' ';
  for (const [re, zamjena] of SINONIMI) n = n.replace(re, zamjena);
  return n.split(' ').filter((r) => r && !STOP.has(r) && !/^\d+$/.test(r)).map((r) => (r.length > 3 && r.endsWith('s') && !r.endsWith('ss') ? r.slice(0, -1) : r));
}

/** Two words are the same with one typo in them (two in long words), or one is the start of the other. */
function iste(a: string, b: string): boolean {
  if (a === b) return true;
  if (a.length >= 5 && b.length >= 5 && (a.startsWith(b) || b.startsWith(a))) return true;
  if (Math.min(a.length, b.length) < 5 || Math.abs(a.length - b.length) > 2) return false;
  // Edit distance with swapped letters counted once.
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const c = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + c);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length] <= (Math.min(a.length, b.length) >= 8 ? 2 : 1);
}

const tezina = (r: string) => (SLABE.has(r) ? 0.4 : 1);

function slicnost(a: string[], b: string[]): number {
  const [jezgraA, opremaA] = [a.filter((r) => !OPREMA.has(r)), a.filter((r) => OPREMA.has(r))];
  const [jezgraB, opremaB] = [b.filter((r) => !OPREMA.has(r)), b.filter((r) => OPREMA.has(r))];
  if (jezgraA.length === 0 || jezgraB.length === 0) return 0;
  const slobodne = [...jezgraB];
  let zajedno = 0;
  for (const r of jezgraA) {
    const i = slobodne.findIndex((x) => iste(r, x));
    if (i >= 0) { zajedno += tezina(slobodne[i]); slobodne.splice(i, 1); }
  }
  const zbroj = (x: string[]) => x.reduce((s, r) => s + tezina(r), 0);
  let s = (2 * zajedno) / (zbroj(jezgraA) + zbroj(jezgraB));
  if (opremaA.length) {
    if (opremaB.some((r) => opremaA.includes(r))) s += 0.1;
    else s -= opremaB.length ? 0.3 : 0.05;
  } else if (opremaB.length === 0) s += 0.03;
  else if (opremaB.includes('barbell')) s += 0.02;
  else if (!opremaB.includes('bodyweight')) s -= ['smith', 'band', 'hammerstrength', 'weighted'].some((r) => opremaB.includes(r)) ? 0.2 : 0.03;
  return s;
}

export interface Pogodak {
  vjezba: Vjezba | null;
  /** 1 is sure; from 0.8 it is taken as right, from 0.5 it is a guess to check, below that nothing fits. */
  sigurnost: number;
}

export const SIGURNO = 0.8;
export const MOZDA = 0.5;

/** What a search that found nothing may have meant: Croatian and shorthand read as in a plan, a typo forgiven, and then the nearest names. */
export function slicneVjezbe(tekst: string, vjezbe: Vjezba[]): Vjezba[] {
  const a = rijeci(tekst);
  if (!a.length) return [];
  const pogodene = vjezbe.filter((v) => { const n = rijeci(v.naziv); return a.every((r) => n.some((x) => iste(r, x) || x.startsWith(r))); });
  if (pogodene.length) return pogodene;
  return vjezbe.map((v) => ({ v, s: slicnost(a, rijeci(v.naziv)) })).filter((x) => x.s >= MOZDA).sort((x, y) => y.s - x.s).slice(0, 8).map((x) => x.v);
}

/**
 * The library exercise a written name means. Exact names first, then the words: Croatian and shorthand turned
 * into the library's English, a typo forgiven, the equipment weighed. The Bulgarian split squat only when it is named.
 */
const DODATNI = new Set(DODATNE.map((v) => v.id));

export function pronadiVjezbu(naziv: string, vjezbe: Vjezba[]): Pogodak {
  const a = rijeci(naziv);
  if (a.length === 0) return { vjezba: null, sigurnost: 0 };
  const kljuc = a.join(' ');
  const prepoznata = prepoznajVjezbu(naziv);
  let najbolja: Vjezba | null = null;
  let najvise = 0;
  for (const v of vjezbe) {
    const b = rijeci(v.naziv);
    let s = b.join(' ') === kljuc ? 1.2 : slicnost(a, b);
    if (v.id === prepoznata && s >= 0.4) s += 0.15;
    // When a name could be several versions, the common one from the core library wins over a rarer variant.
    else if (!DODATNI.has(v.id) && s < 1.2) s += 0.06;
    if (s > najvise) { najvise = s; najbolja = v; }
  }
  return najvise >= MOZDA ? { vjezba: najbolja, sigurnost: Math.min(1, najvise) } : { vjezba: null, sigurnost: Math.min(1, najvise) };
}

// ---------------------------------------------------------------------------------------------------------------
// Sets and reps in a line

interface Shema {
  serije?: number;
  repMin?: number;
  repMax?: number;
  sekunde?: number;
  odmor?: number;
  rpe?: number;
  posto?: number;
  amrap?: boolean;
}

interface Red extends Shema {
  naziv: string;
  grupa?: string;
  imaShemu: boolean;
}

const SEKUNDE = /^(s|sec|secs|second|seconds|sek|sekunde|sekundi|")$/;
const MINUTE = /^(min|mins|minute|minutes|minuta|minut|m|')$/;
const broj = (t: string | undefined) => (t === undefined ? undefined : Number(t.replace(',', '.')));

/**
 * Reads sets, reps, time, rest, RPE or RIR and a percentage out of one line; what is left is the exercise's name.
 * Weights, tempo and "each side" are read past: the plan keeps its own weights.
 */
export function procitajRed(linija: string): Red {
  // The original keeps its letters; the working copy is lower case. Both stay the same length, so a match in one
  // can be blanked out of both.
  let o = linija.replace(/[×✕✖]/g, 'x').replace(/[–—−]/g, '-').replace(/\t/g, ' ');
  let w = [...o].map((c) => { const m = c.toLowerCase(); return m.length === c.length ? m : c; }).join('');
  const r: Red = { naziv: '', imaShemu: false };

  const izvadi = (re: RegExp, f: (m: RegExpExecArray) => boolean | void): boolean => {
    const g = new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g');
    let nasao = false;
    for (const m of [...w.matchAll(g)] as RegExpExecArray[]) {
      if (f(m) === false) continue;
      nasao = true;
      const [od, du] = [m.index, m[0].length];
      w = w.slice(0, od) + ' '.repeat(du) + w.slice(od + du);
      o = o.slice(0, od) + ' '.repeat(du) + o.slice(od + du);
      if (!re.flags.includes('g')) break;
    }
    return nasao;
  };

  // A1, B2) and the like: the letter groups a superset.
  izvadi(/^\s*(?:[-*•·>]\s*)?([a-h])\s*(?:[1-9]\s*[.):-]?|[.)])\s+/, (m) => { r.grupa = m[1]; });
  izvadi(/^\s*(?:[-*•·>#]+|\d{1,2}\s*[.)]|\(\d{1,2}\))\s*/, () => {});

  izvadi(/\(?\b(?:each|per) (?:side|arm|leg)\b\)?|\(?\bpo (?:strani|nozi|ruci)\b\)?|\(?\bsvaka strana\b\)?/g, () => {});
  izvadi(/\btempo\s*:?\s*[\dx]{4}\b|\b\d-\d-\d-\d\b/g, () => {});

  const uSekunde = (n: number, jedinica: string | undefined) =>
    jedinica && MINUTE.test(jedinica) ? n * 60 : jedinica && SEKUNDE.test(jedinica) ? n : n <= 5 ? n * 60 : n;
  izvadi(/\(?\b(?:rest|odmor\w*|pauz\w*|pause|break)\s*:?\s*(\d+(?:[.,]\d+)?)\s*(s|secs?|seconds?|sek\w*|min\w*|m|'|")?\)?/g, (m) => {
    r.odmor = uSekunde(broj(m[1])!, m[2]);
  });
  izvadi(/\(?\b(\d+(?:[.,]\d+)?)\s*(s|secs?|seconds?|sek\w*|min\w*|'|")\s*(?:rest|odmor\w*|pauz\w*|pause)\b\)?/g, (m) => {
    r.odmor = uSekunde(broj(m[1])!, m[2]);
  });
  izvadi(/@?\s*\brpe\s*:?\s*(\d+(?:[.,]5)?)(?:\s*-\s*\d+(?:[.,]5)?)?/g, (m) => { r.rpe = broj(m[1]); });
  // "8 RIR 2" is eight reps with two in reserve, not eight in reserve.
  izvadi(/\brir\s*:?\s*(\d)(?:\s*-\s*\d)?|\b(\d)(?:\s*-\s*\d)?\s*rir\b(?!\s*:?\s*\d)/g, (m) => { r.rpe = 10 - Number(m[1] ?? m[2]); });
  izvadi(/@?\s*(\d{2,3})\s*%(?:\s*(?:of\s*)?(?:1rm|max))?/g, (m) => { r.posto = Number(m[1]); });
  izvadi(/@?\s*\d+(?:[.,]\d+)?\s*(?:kg|kgs|kila|kilograma|lbs?|pounds?)\b|@\s*\d+(?:[.,]\d+)?/g, () => {});
  izvadi(/\b(\d{1,2})\s*x\s*(?:max|amrap|failure|do otkaza)\b/, (m) => { r.serije = Number(m[1]); r.amrap = true; r.imaShemu = true; });
  if (izvadi(/\b(?:amrap|max reps|max|do otkaza|to failure|failure)\b|\+(?=\s|$)/g, () => {})) r.amrap = true;

  const doDo = String.raw`(?:\s*(?:-|to|do|\/)\s*(\d{1,3}))?`;
  const jedinica = String.raw`\s*(s|secs?|seconds?|sek\w*|"|min\w*)?(?![\da-z])`;
  const postavi = (serije: string | undefined, od: string | undefined, du: string | undefined, j: string | undefined) => {
    if (serije) r.serije = Number(serije);
    if (od) {
      const [a, b] = [Number(od), Number(du ?? od)];
      if (j) r.sekunde = uSekunde(Math.max(a, b), j);
      else { r.repMin = Math.min(a, b); r.repMax = Math.max(a, b); }
    }
    r.imaShemu = true;
  };

  const nasao =
    izvadi(new RegExp(String.raw`\b(\d{1,2})\s*x\s*(\d{1,3})${doDo}\s*(m|meters?|metres?|metara|km|cal|kcal)(?![\da-z])`), (m) => postavi(m[1], undefined, undefined, undefined)) ||
    izvadi(new RegExp(String.raw`\b(\d{1,2})\s*x\s*(\d{1,3})${doDo}${jedinica}`), (m) => postavi(m[1], m[2], m[3], m[4])) ||
    izvadi(new RegExp(String.raw`\b(\d{1,2})\s*(?:sets?|serij\w*|setova|seta|series|rounds?|krugova)\s*(?:of|x|po|od|a|à|,|:|-)?\s*(\d{1,3})${doDo}\s*(?:reps?|ponavljanj\w*|pon\b\.?|puta|x)?${jedinica}`), (m) => postavi(m[1], m[2], m[3], m[4])) ||
    // Columns from a table or a PDF: "Bench press  4  8-10  90s".
    izvadi(/\s(\d{1,2})\s+(\d{1,3})(?:\s*-\s*(\d{1,3}))?(?=\s|$)(?!\s*(?:s|secs?|seconds?|sek\w*|min\w*|reps?|sets?)\b)/, (m) => postavi(m[1], m[2], m[3], undefined)) ||
    (() => {
      const serije = (() => { let s: string | undefined; izvadi(/\b(\d{1,2})\s*(?:sets?|serij\w*|setova|seta|series|rounds?|krugova)\b/, (m) => { s = m[1]; }); return s; })();
      const ponavljanja = izvadi(new RegExp(String.raw`\b(\d{1,3})${doDo}\s*(?:reps?|ponavljanj\w*|pon\b\.?|puta)(?![a-z])`), (m) => postavi(serije, m[1], m[2], undefined));
      const vrijeme = !ponavljanja && izvadi(/\b(\d{1,3})\s*(s|secs?|seconds?|sek\w*|"|min\w*)(?![\da-z])/, (m) => postavi(serije, m[1], undefined, m[2]));
      if (!ponavljanja && !vrijeme && serije) { r.serije = Number(serije); r.imaShemu = true; }
      return ponavljanja || vrijeme || !!serije;
    })() ||
    // "12, 10, 8" or "12/10/8": one set per number.
    izvadi(/(?:^|\s)(\d{1,2}(?:\s*[,/]\s*\d{1,2})+)(?=\s|$)/, (m) => {
      const n = m[1].split(/[,/]/).map((x) => Number(x.trim()));
      r.serije = n.length; r.repMin = Math.min(...n); r.repMax = Math.max(...n); r.imaShemu = true;
    }) ||
    izvadi(/\s(\d{1,3})\s*-\s*(\d{1,3})\s*$/, (m) => postavi(undefined, m[1], m[2], undefined));
  // A time left after the reps is the rest: "Bench press 4x8 90s".
  if (nasao && r.repMin !== undefined && r.odmor === undefined) {
    izvadi(/\b(\d{1,3})\s*(s|secs?|seconds?|sek\w*|"|min\w*|')(?![\da-z])/, (m) => { r.odmor = uSekunde(Number(m[1]), m[2]); });
  }

  r.naziv = o
    .replace(/\b\d{1,2}\s*x\s*\d{1,3}(?:\s*-\s*\d{1,3})?\b/gi, ' ')
    .replace(/\b(?:sets?|reps?|serij\w*|ponavljanj\w*|x)\b/gi, ' ')
    .replace(/\(\s*\)|\[\s*\]/g, ' ')
    .replace(/(^|\s)\d+(?=\s|$)/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[\s:;,.\-|/()[\]*•+@]+|[\s:;,.\-|/([*•+@]+$/g, '')
    .replace(/\($/, '')
    .trim();
  if (r.naziv.endsWith(')') && !r.naziv.includes('(')) r.naziv = r.naziv.slice(0, -1).trim();
  return r;
}

// ---------------------------------------------------------------------------------------------------------------
// Days

const DAN = new RegExp(
  '^(?:' + [
    String.raw`(?:day|dan|trening|workout|session|sesija|wod|training)\b.*`,
    String.raw`(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|ponedjeljak|utorak|srijeda|cetvrtak|petak|subota|nedjelja)\b.*`,
    String.raw`(?:mon|tue|wed|thu|fri|sat|sun|pon|uto|sri|cet|pet|sub|ned)\b\.?(?:\s.*)?`,
    String.raw`(?:push|pull|legs?|upper|lower|full ?body|noge|gornji|donji|ruke|arms|chest|back|shoulders|prsa|ledja|ramena|cijelo tijelo|core|trbuh|glutes?|guzica)(?:\s*(?:day|dan|body|dio|tijela|a|b|c|d|1|2|3|4|[&+/,]\s*\w+))*`,
    String.raw`[a-e]`
  ].join('|') + ')\\s*:?$',
  'i'
);
const TJEDAN = /^(?:week|tjedan|wk|tj)\s*\.?\s*\d+\b/i;
const PRESKOCI_DIO = /^(?:warm.?up|zagrijavanje|mobility|mobilnost|razgibavanje|cool.?down|hladenje|istezanje|stretch\w*|notes?|napomen\w*|biljesk\w*)\b/i;
const SERIJA = /^(?:set|serija)\s*\d+\b|^(?:set\s*)?(?:w|warm.?up|zagrijavanje)\s*\d*\s*[:.)]|^\d+\s*[:.)]\s*\d+(?:[.,]\d+)?\s*(?:kg|lbs?)/i;
const ZAGRIJAVAJUCA = /warm.?up|zagrijav|^(?:set\s*)?w\s*\d*\s*[:.)]|\(w\)/i;
const MJESECI = String.raw`(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|sijec|velj|ozuj|trav|svib|lipn|srpn|kolov|rujn|listop|studen|prosin)\w*`;
const SMECE = new RegExp(
  [
    String.raw`https?:\/\/|www\.|\.com\b|^@`,
    String.raw`\b(?:19|20)\d{2}\b.*\b\d{1,2}[:.]\d{2}|\b\d{1,2}[:.]\d{2}\s*(?:am|pm|h)\b`,
    String.raw`\b${MJESECI}\b.*\b(?:19|20)\d{2}\b|\b(?:19|20)\d{2}\b.*\b${MJESECI}\b|\b\d{1,2}[./-]\d{1,2}[./-](?:\d{4}|\d{2})\b`,
    String.raw`^(?:duration|volume|trajanje|volumen|total|ukupno|sets|records?)\s*:`
  ].join('|'),
  'i'
);

/** A table's header row copied with the table: "Exercise Sets Reps Rest". */
const ZAGLAVLJE_TABLICE = /^(?:(?:exercises?|vjezb\w*|sets?|serij\w*|reps?|ponavljanj\w*|rest|odmor|pauza|notes?|napomen\w*|weight|kg|tezin\w*|rpe|rir|tempo|load|day|dan|name|naziv)\s*[|/,;:-]?\s*){2,}$/i;

type Vrsta = 'prazno' | 'serija' | 'shema' | 'vjezba' | 'tekst' | 'smece';

function vrsta(linija: string, procitan: Red): Vrsta {
  const t = linija.trim();
  if (!t) return 'prazno';
  if (SMECE.test(bezKvacica(t)) || ZAGLAVLJE_TABLICE.test(bezKvacica(t))) return 'smece';
  if (/\d/.test(t) && SERIJA.test(t)) return 'serija';
  if (!/[a-zA-ZÀ-ž]{2,}/.test(procitan.naziv)) return procitan.imaShemu ? 'shema' : 'smece';
  return procitan.imaShemu ? 'vjezba' : 'tekst';
}

function izSerija(linije: string[]): Shema {
  let serije = 0;
  const pon: number[] = [];
  const sek: number[] = [];
  for (const l of linije) {
    if (ZAGRIJAVAJUCA.test(l)) continue;
    serije++;
    const x = l.replace(/[×✕]/g, 'x').toLowerCase();
    const p = x.match(/x\s*(\d{1,3})\b(?!\s*(?:s|secs?|seconds|min)\b)/) ?? x.match(/(\d{1,3})\s*reps?\b/);
    const mm = x.match(/\b(\d{1,2}):(\d{2})\b/);
    const ss = x.match(/(\d{1,3})\s*(?:s|secs?|seconds)\b/);
    if (p) pon.push(Number(p[1]));
    else if (mm) sek.push(Number(mm[1]) * 60 + Number(mm[2]));
    else if (ss) sek.push(Number(ss[1]));
  }
  return {
    serije: Math.max(1, serije),
    ...(pon.length ? { repMin: Math.min(...pon), repMax: Math.max(...pon) } : {}),
    ...(sek.length && !pon.length ? { sekunde: Math.max(...sek) } : {})
  };
}

function uStavku(izvorno: string, naziv: string, s: Shema, uz?: boolean): StavkaPlana {
  const ogranici = (n: number, min: number, max: number) => Math.min(max, Math.max(min, Math.round(n)));
  const serije = ogranici(s.serije ?? 3, 1, 10);
  let [repMin, repMax] = [s.repMin, s.repMax];
  let sekunde = s.sekunde;
  // "Plank 3x60" means seconds: nobody plans sixty reps.
  if (repMax !== undefined && repMax > 50 && sekunde === undefined) { sekunde = repMax; repMin = repMax = undefined; }
  const zadano = s.repMin === undefined && s.sekunde === undefined && s.serije === undefined;
  return {
    izvorno: odrezi(izvorno.trim(), 120),
    naziv: odrezi(naziv, 60),
    serije,
    repMin: repMin !== undefined ? ogranici(repMin, 1, 50) : 8,
    repMax: repMax !== undefined ? ogranici(repMax, 1, 50) : 12,
    ...(sekunde ? { sekunde: ogranici(sekunde, 5, 600) } : {}),
    ...(s.odmor && s.odmor >= 10 && s.odmor <= 600 ? { odmor: Math.round(s.odmor) } : {}),
    ...(s.rpe && s.rpe >= 5 && s.rpe <= 10 ? { rpe: s.rpe } : {}),
    ...(s.posto && s.posto >= 30 && s.posto <= 100 ? { posto: s.posto } : {}),
    ...(s.amrap ? { amrap: true } : {}),
    ...(uz ? { uz: true } : {}),
    ...(zadano ? { zadano: true } : {})
  };
}

const izSporta = ({ naziv, ...a }: Aktivnost): StavkaPlana => ({ izvorno: odrezi(naziv, 120), naziv: odrezi(naziv, 60), repMin: 1, repMax: 1, ...a });

/** A workout without equipment for someone who only said how long: legs, push, hips and the middle of the body first, three sets each, about four minutes an exercise. */
const BEZ_OPREME: [string, number, number, number?][] = [
  ['cucanj_tt', 12, 15], ['sklekovi', 8, 12], ['most_tt', 12, 15], ['dead_bug', 8, 10], ['reverse_lunge_bodyweight', 8, 10], ['plank', 1, 1, 30], ['bird_dog', 8, 10], ['superman', 10, 12]
];
const bezOpreme = (minuta: number, linija: string, vjezbe: Vjezba[]): StavkaPlana[] => BEZ_OPREME.slice(0, Math.min(BEZ_OPREME.length, Math.max(3, Math.round(minuta / 4)))).flatMap(([id, repMin, repMax, sekunde]) => {
  const v = vjezbe.find((x) => x.id === id);
  return v ? [{ izvorno: odrezi(linija, 120), naziv: v.naziv, vjezbaId: id, serije: 3, repMin, repMax, odmor: 45, ...(sekunde ? { sekunde } : {}) }] : [];
});

/** A day somebody rests on says nothing that could be missed. */
const ODMOR = /\b(?:rest|off|odmor\w*|pauz\w*|slobodn\w*|free)\b/i;

const NAZIV_DANA = 30;
const ocisti = (t: string) => t.trim().replace(/^[-*•·>#_\s]+|[*_\s]+$/g, '').replace(/\s*:$/, '').replace(/\s+/g, ' ');

/** Days cut to the length a name can have, each with a name of its own: the app knows by it which day was done. */
function raznaImena(nazivi: string[]): string[] {
  const zauzeta = new Set<string>();
  return nazivi.map((n) => {
    let ime = n.slice(0, NAZIV_DANA).trim();
    // Cut between words where it has to be, to make room for the number.
    for (let i = 2; zauzeta.has(ime.toLowerCase()); i++) ime = `${n.length > NAZIV_DANA - 2 ? n.slice(0, NAZIV_DANA - 1).replace(/\s+\S*$/, '').slice(0, NAZIV_DANA - 2) : n} ${i}`;
    zauzeta.add(ime.toLowerCase());
    return ime;
  });
}

/** The same day written out again for another week: the same name and nearly the same exercises. */
const istiDan = (a: DanPlana, b: DanPlana): boolean => {
  const imena = new Set(a.vjezbe.map((v) => v.naziv.toLowerCase()));
  return a.naziv.toLowerCase() === b.naziv.toLowerCase() && 4 * b.vjezbe.filter((v) => imena.has(v.naziv.toLowerCase())).length >= 3 * b.vjezbe.length;
};

/** Plain text: notes, a message, text copied out of a PDF or a photo, a table pasted as lines. */
function izTeksta(tekst: string, vjezbe: Vjezba[]): Omit<ProcitaniPlan, 'izvor'> {
  const linije = tekst.replace(/\r\n?/g, '\n').split('\n');
  const procitani = linije.map((l) => procitajRed(l));
  const vrste = linije.map((l, i) => vrsta(l, procitani[i]));
  /** `sam`: named by the app; `prije`: how many lines were left out before it. */
  type Dan = DanPlana & { sam?: boolean; prije: number };
  const dani: Dan[] = [];
  const preskoceno: string[] = [];
  let dan: Dan | null = null;
  let grupa: string | undefined;
  let preskacem = false;
  let preskocenoNaPocetku = 0;
  let samoPrviTjedan = false;
  let skraceno = false;
  const pogodak = new Map<string, number>();
  const sigurnost = (naziv: string) => {
    if (!pogodak.has(naziv)) pogodak.set(naziv, pronadiVjezbu(naziv, vjezbe).sigurnost);
    return pogodak.get(naziv)!;
  };

  /** A line that named a day and held something more, with nothing under it: it wasn't understood, and that has to be said. */
  const javiPrazan = (d: Dan) => { if (!d.vjezbe.length && !d.sam && odvojiDan(d.naziv) && !ODMOR.test(d.naziv)) preskoceno.push(d.naziv); };
  const noviDan = (naziv: string) => {
    const n = ocisti(naziv);
    if (dan && dan.vjezbe.length === 0) { javiPrazan(dan); dan.naziv = n; dan.sam = false; return; }
    dan = { naziv: n, vjezbe: [], prije: preskoceno.length };
    dani.push(dan);
    grupa = undefined;
  };
  const dodaj = (izvorno: string, naziv: string, s: Shema, g?: string) => {
    if (!dan) { dan = { naziv: prevedi('Day {0}', dani.length + 1), vjezbe: [], sam: true, prije: preskoceno.length }; dani.push(dan); }
    if (dan.vjezbe.length >= MAKS_VJEZBI) { skraceno = true; return; }
    dan.vjezbe.push(uStavku(izvorno, naziv, s, !!g && g === grupa && dan.vjezbe.length > 0));
    grupa = g;
  };
  const dodajGotove = (stavke: StavkaPlana[]) => {
    if (!dan) { dan = { naziv: prevedi('Day {0}', dani.length + 1), vjezbe: [], sam: true, prije: preskoceno.length }; dani.push(dan); }
    for (const s of stavke) { if (dan.vjezbe.length >= MAKS_VJEZBI) { skraceno = true; return; } dan.vjezbe.push(s); }
    grupa = undefined;
  };
  const sljedeca = (i: number) => { let j = i + 1; while (j < linije.length && vrste[j] === 'prazno') j++; return j; };

  for (let i = 0; i < linije.length; i++) {
    const t = linije[i].trim();
    const v = vrste[i];
    const r = procitani[i];
    if (v === 'prazno') {
      // A blank line after skipped lines ends the warm-up or the notes.
      if (preskacem && preskoceno.length > preskocenoNaPocetku) preskacem = false;
      continue;
    }
    const naslov = bezKvacica(ocisti(t));

    if (TJEDAN.test(naslov)) {
      if (dani.some((d) => d.vjezbe.length)) { samoPrviTjedan = true; break; }
      continue;
    }
    // The app has its own warm-up, joint work and stretching, so those parts of a plan are read past.
    if (PRESKOCI_DIO.test(naslov)) {
      preskoceno.push(t);
      if (v === 'tekst') { preskacem = true; preskocenoNaPocetku = preskoceno.length; }
      continue;
    }
    if (preskacem) {
      if (!(v === 'tekst' && (DAN.test(naslov) || /:\s*$/.test(t)))) { preskoceno.push(t); continue; }
      preskacem = false;
    }
    // A sport, or a day with what to do on it in the same line: "Day 1 swimming 1k", "Dan 2: Bench press 3x8".
    const podjela = odvojiDan(t), ostatak = podjela?.ostatak ?? t;
    const sport = procitajSport(ostatak), minuta = sport ? null : kratkiTrening(ostatak);
    if (sport || minuta) {
      if (podjela) noviDan(podjela.dan);
      dodajGotove(sport ? sport.map(izSporta) : bezOpreme(minuta!, ostatak, vjezbe));
      continue;
    }
    const uDanu = podjela && v === 'vjezba' ? procitajRed(ostatak) : null;
    if (uDanu?.imaShemu && uDanu.naziv && !DAN.test(bezKvacica(uDanu.naziv)) && sigurnost(uDanu.naziv) >= SIGURNO) {
      noviDan(podjela!.dan);
      dodaj(ostatak, uDanu.naziv, uDanu, uDanu.grupa);
      continue;
    }
    if (v === 'smece') { if (/[a-zA-Z]{3,}/.test(t) && !SMECE.test(naslov) && !ZAGLAVLJE_TABLICE.test(naslov)) preskoceno.push(t); continue; }
    if (v === 'serija' || v === 'shema') { preskoceno.push(t); continue; }
    if (v === 'vjezba') {
      // "Day 1 (60 min)" or "Legs 45 min" names a day even with a number in it.
      if (DAN.test(bezKvacica(r.naziv)) && sigurnost(r.naziv) < 1) { noviDan(t); continue; }
      dodaj(t, r.naziv, r, r.grupa);
      continue;
    }

    // A name on its own: an exercise when sets follow it (Hevy and Strong share text), or its sets and reps are
    // on the next line, or it is plainly an exercise; otherwise it names a day.
    const j = sljedeca(i);
    if (j < linije.length && vrste[j] === 'serija') {
      let k = j;
      while (k < linije.length && vrste[k] === 'serija') k++;
      dodaj(t, r.naziv, izSerija(linije.slice(j, k)), r.grupa);
      i = k - 1;
      continue;
    }
    if (j < linije.length && vrste[j] === 'shema') {
      dodaj(`${t} ${linije[j].trim()}`, r.naziv, procitani[j], r.grupa);
      i = j;
      continue;
    }
    const s = sigurnost(r.naziv);
    const dan_ = DAN.test(naslov) || /:\s*$/.test(t);
    // A sentence is a note from the coach, not a day.
    if (!dan_ && s < SIGURNO && (t.length > 40 || t.split(/\s+/).length > 6 || /[.!?]\s+\S/.test(t))) { preskoceno.push(t); continue; }
    if (dan_ || s < MOZDA) noviDan(t);
    else dodaj(t, r.naziv, r, r.grupa);
  }

  let puni = dani.filter((d) => d.vjezbe.length > 0);
  if (dan) javiPrazan(dan);
  // A day that comes again with the same exercises means the plan repeats (a second week written out): the first week is
  // enough. With other exercises it's another day: Upper, Lower, Upper, Lower.
  const ponovo = puni.findIndex((d, i) => puni.slice(0, i).some((x) => istiDan(x, d)));
  if (ponovo >= 0) {
    samoPrviTjedan = true;
    preskoceno.length = Math.min(preskoceno.length, puni[ponovo].prije);
    puni = puni.slice(0, ponovo);
  }
  if (puni.length > MAKS_DANA) skraceno = true;
  puni = puni.slice(0, MAKS_DANA);
  const nazivi = raznaImena(puni.map((d, i) => (d.sam ? prevedi('Day {0}', i + 1) : d.naziv)));
  return {
    dani: puni.map((d, i) => ({ naziv: nazivi[i], vjezbe: d.vjezbe })),
    preskoceno: preskoceno.slice(0, 50),
    samoPrviTjedan,
    skraceno
  };
}

// ---------------------------------------------------------------------------------------------------------------
// Tables

const STUPCI = {
  vjezba: /^(exercise|exercises|vjezb\w*|naziv|naziv vjezb\w*|name|movement|exercise name|lift)$/,
  serije: /^(sets?|serij\w*|series|broj serija|# ?sets)$/,
  pon: /^(reps?|ponavljanj\w*|pon\.?|rep range|broj ponavljanja|# ?reps)$/,
  dan: /^(day|dan|workout|trening|session|day name|workout name)$/,
  odmor: /^(rest|odmor|pauza|rest \(s\)|rest time|odmor \(s\))$/,
  rpe: /^(rpe|rir|rpe\/rir)$/,
  vrijeme: /^(time|vrijeme|duration|trajanje|seconds|sekunde)$/
};

/** A table becomes lines the text reader understands: a day line when the day changes, then "name 4x8-10 rest 90". */
export function tablicaURedove(tablica: string[][]): string[] {
  const kljuc = (c: string) => bezKvacica(c.trim().toLowerCase());
  const zi = tablica.slice(0, 3).findIndex((red) => red.some((c) => STUPCI.vjezba.test(kljuc(c))) && red.some((c) => STUPCI.serije.test(kljuc(c)) || STUPCI.pon.test(kljuc(c))));
  const van: string[] = [];
  if (zi >= 0) {
    const stupac = (re: RegExp) => tablica[zi].findIndex((c) => re.test(kljuc(c)));
    const s = { vjezba: stupac(STUPCI.vjezba), serije: stupac(STUPCI.serije), pon: stupac(STUPCI.pon), dan: stupac(STUPCI.dan), odmor: stupac(STUPCI.odmor), rpe: stupac(STUPCI.rpe), vrijeme: stupac(STUPCI.vrijeme) };
    let zadnjiDan = '';
    for (const red of tablica.slice(zi + 1)) {
      const c = (i: number) => (i >= 0 ? (red[i] ?? '').trim() : '');
      if (c(s.dan) && c(s.dan) !== zadnjiDan) { zadnjiDan = c(s.dan); van.push(zadnjiDan + ':'); }
      const naziv = c(s.vjezba);
      if (!naziv) {
        const pune = red.map((x) => x.trim()).filter(Boolean);
        if (pune.length === 1 && !/\d/.test(pune[0])) van.push(pune[0] + ':');
        continue;
      }
      const pon = c(s.pon) || (c(s.vrijeme) ? `${c(s.vrijeme)}${/^\d+$/.test(c(s.vrijeme)) ? 's' : ''}` : '');
      const shema = c(s.serije) && pon ? `${c(s.serije)}x${pon.replace(/\s+/g, '')}` : c(s.serije) ? `${c(s.serije)} sets` : pon ? `${pon} reps` : '';
      van.push([naziv, shema, c(s.odmor) ? `rest ${c(s.odmor)}` : '', c(s.rpe) ? `${/rir/.test(kljuc(tablica[zi][s.rpe])) ? 'rir' : 'rpe'} ${c(s.rpe)}` : ''].filter(Boolean).join(' '));
    }
    return van;
  }
  let zadnjiDan = '';
  for (const red of tablica) {
    const pune = red.map((x) => x.trim()).filter(Boolean);
    if (pune.length === 0) { van.push(''); continue; }
    if (pune.length === 1) { van.push(pune[0]); zadnjiDan = ''; continue; }
    const tekstovi = pune.filter((x) => /[a-zA-ZÀ-ž]{2,}/.test(x) && !procitajRed(x).imaShemu);
    // A day in the first column ("Day 1 | Bench press | 4 | 8"), in every row or, as merged cells leave it, once per day.
    if (tekstovi.length >= 2 && DAN.test(bezKvacica(tekstovi[0]))) {
      if (tekstovi[0] !== zadnjiDan) van.push(tekstovi[0] + ':');
      zadnjiDan = tekstovi[0];
      pune.splice(pune.indexOf(tekstovi[0]), 1);
      tekstovi.shift();
    }
    const naziv = tekstovi[0] ?? '';
    const ostalo = pune.filter((x) => x !== naziv);
    const brojevi = ostalo.filter((x) => /^\d{1,3}(\s*-\s*\d{1,3})?$/.test(x));
    const shema = brojevi.length >= 2 ? `${brojevi[0]}x${brojevi[1].replace(/\s+/g, '')}` : brojevi.length === 1 ? (brojevi[0].includes('-') ? `${brojevi[0]} reps` : `${brojevi[0]} sets`) : '';
    van.push([naziv, shema, ...ostalo.filter((x) => !brojevi.slice(0, 2).includes(x))].filter(Boolean).join(' '));
  }
  return van;
}

// ---------------------------------------------------------------------------------------------------------------
// Hevy and Strong

/**
 * The routine behind an export: each workout name of the last five weeks is a day, taken from its latest session,
 * in the order they were last done. Names are matched the way the history import matches them, so the plan
 * and the history point at the same exercises.
 */
function izPovijesti(r: RezultatUvoza): Omit<ProcitaniPlan, 'izvor'> {
  const treninzi = r.treninzi;
  const zadnji = treninzi[treninzi.length - 1].datum.getTime();
  const nedavni = treninzi.filter((t) => t.datum.getTime() >= zadnji - 35 * 86400000);
  const posljednji = new Map<string, (typeof treninzi)[number]>();
  for (const t of nedavni) posljednji.set(t.naziv.trim().toLowerCase(), t);
  const redom = [...posljednji.values()].sort((a, b) => a.datum.getTime() - b.datum.getTime());
  const dani = redom.slice(-MAKS_DANA).map((t): DanPlana => {
    const poVjezbi = new Map<string, typeof t.serije>();
    for (const s of t.serije) poVjezbi.set(s.vjezba, [...(poVjezbi.get(s.vjezba) ?? []), s]);
    const vjezbe = [...poVjezbi].slice(0, MAKS_VJEZBI).map(([naziv, serije]) => {
      const radne = serije.filter((s) => !s.zagrijavanje);
      const pon = radne.map((s) => s.ponavljanja).filter((x): x is number => !!x && x > 0);
      const sek = radne.map((s) => s.sekunde).filter((x): x is number => !!x && x > 0);
      const stavka = uStavku(naziv, naziv, {
        serije: Math.max(1, radne.length),
        ...(pon.length ? { repMin: Math.min(...pon), repMax: Math.max(...pon) } : sek.length ? { sekunde: Math.max(...sek) } : {})
      });
      // The whole name, as the history has it, so both make the same exercise.
      return { ...stavka, naziv };
    });
    return { naziv: ocisti(t.naziv) || prevedi('Workout'), vjezbe };
  });
  const nazivi = raznaImena(dani.map((d) => d.naziv));
  dani.forEach((d, i) => { d.naziv = nazivi[i]; });
  return { dani, preskoceno: [], samoPrviTjedan: false, skraceno: redom.length > MAKS_DANA, povijest: r };
}

/** Hevy and Strong exports name exercises their own way; this is how the history import reads them. */
export function vjezbaIzAplikacije(naziv: string, vjezbe: Vjezba[], odradene: UvezenaSerija[] = []): Pogodak {
  const id = prepoznajPoSerijama(naziv, odradene);
  const v = id ? vjezbe.find((x) => x.id === id) ?? null : null;
  return { vjezba: v, sigurnost: v ? 1 : 0 };
}

// ---------------------------------------------------------------------------------------------------------------

/**
 * Reads a workout plan from whatever someone has: notes, a message, text copied from a PDF or a photo,
 * cells pasted from Excel or Google Sheets, a CSV, or a Hevy or Strong export.
 */
export function procitajPlan(tekst: string, vjezbe: Vjezba[], o: { datoteka?: string; jedinica?: 'kg' | 'lbs' } = {}): ProcitaniPlan {
  const cist = tekst.replace(/^﻿/, '');
  const aplikacija = uveziCsv(cist, o.jedinica ?? 'kg');
  if (aplikacija?.treninzi.length) return { izvor: aplikacija.izvor, ...izPovijesti(aplikacija) };
  if (aplikacija?.bezDatuma) return { izvor: aplikacija.izvor, dani: [], preskoceno: [], samoPrviTjedan: false, skraceno: false, povijest: aplikacija };

  const linije = cist.replace(/\r\n?/g, '\n').split('\n');
  const sTabovima = linije.filter((l) => l.includes('\t')).length;
  if (sTabovima >= 2) {
    return { izvor: 'tablica', ...izTeksta(tablicaURedove(linije.map((l) => l.split('\t'))).join('\n'), vjezbe) };
  }
  const prvi = (linije.find((l) => l.trim()) ?? '').split(/[;,]/).map((c) => bezKvacica(c.trim().replace(/^"|"$/g, '').toLowerCase()));
  const csv = /\.csv$/i.test(o.datoteka ?? '') || (prvi.length >= 2 && prvi.some((c) => STUPCI.vjezba.test(c)));
  if (csv) return { izvor: 'tablica', ...izTeksta(tablicaURedove(parseCsv(cist)).join('\n'), vjezbe) };
  return { izvor: 'tekst', ...izTeksta(cist, vjezbe) };
}

// ---------------------------------------------------------------------------------------------------------------
// Into the app

const MISICI: [RegExp, Misic][] = [
  [/\b(calf|tibialis)\b/, 'listovi'],
  [/\b(glute|hip|thrust|bridge|kickback|abduction)\b/, 'gluteus'],
  [/\b(adduction|adductor)\b/, 'aduktori'],
  [/\b(leg curl|hamstring|nordic|deadlift|good morning)\b/, 'loza'],
  [/\b(squat|lunge|leg press|leg extension|step|sled|quad)/, 'kvadriceps'],
  [/\b(crunch|plank|ab|abs|core|sit up|leg raise|hollow|dead bug|rollout)\b/, 'trbuh'],
  [/\b(twist|oblique|woodchop|side bend|pallof)\b/, 'kosi'],
  [/\b(tricep|pushdown|skull|dip)\b/, 'triceps'],
  [/\b(curl)\b/, 'biceps'],
  [/\b(wrist|grip|forearm|carry|hang)\b/, 'podlaktice'],
  [/\b(lateral|side raise|upright)\b/, 'bocno_rame'],
  [/\b(reverse fly|face pull|rear)\b/, 'straznje_rame'],
  [/\b(shoulder|overhead|front raise|military|arnold)\b/, 'prednje_rame'],
  [/\b(pulldown|pull up|chin up|pullover|lat)\b/, 'lats'],
  [/\b(row|shrug|pull apart)\b/, 'gornja_ledja'],
  [/\b(back extension|superman|hyperextension)\b/, 'donja_ledja'],
  [/\b(bench|chest|press|fly|push up|pec)\b/, 'prsa']
];

/**
 * An exercise the library doesn't know becomes the user's own, with a guess at its muscle and equipment. How it is counted
 * is a guess too, unless there are sets of it (`odradene`, a history brought along): then they say. One that is among
 * `postojece` already keeps its id.
 */
export function novaVjezba(stavka: StavkaPlana, odradene: UvezenaSerija[] = [], postojece: Iterable<Vjezba> = []): Vjezba {
  const r = rijeci(stavka.naziv);
  const tekst = ' ' + r.join(' ') + ' ';
  const misic = MISICI.find(([re]) => re.test(tekst))?.[1];
  const oprema: OpremaVjezbe = r.includes('dumbbell') ? 'bucice' : r.includes('barbell') || r.includes('ez') ? 'sipka' : r.includes('cable') ? 'kabel'
    : r.includes('machine') || r.includes('smith') ? 'sprava' : r.includes('kettlebell') ? 'kettlebell' : 'bez';
  const tip: TipUnosa = odradene.length ? tipIzSerija(odradene) : stavka.sekunde ? 'vrijeme' : oprema === 'bez' && /jack|burpee|crawl|climber|jump|skip|sprint|hop|bodyweight/.test(tekst) ? 'ponavljanja' : 'kg';
  const naziv = stavka.naziv.trim().replace(/^./, (c) => c.toUpperCase());
  return {
    id: idVlastite(naziv, postojece), naziv, kategorija: misic ? KATEGORIJA_MISICA[misic] : 'ostalo', ...(misic ? { misic } : {}),
    tip, oprema, opterecuje: [], standard: null, faktor: 1, vlastita: true
  };
}

/**
 * The checked days as a plan. An exercise written twice on one day (a heavy set, then lighter ones) is one
 * exercise with the sets added up; a superset needs an exercise before it.
 */
export function uPlan(naziv: string, dani: { naziv: string; vjezbe: { stavka: StavkaPlana; vjezbaId: string }[] }[]): Plan {
  const planDani: PlanDan[] = [];
  for (const d of dani) {
    const vjezbe: PlanVjezba[] = [];
    for (const { stavka: s, vjezbaId } of d.vjezbe) {
      const isti = s.vjezbaId ? vjezbe.find((x) => x.vjezbaId === vjezbaId) : undefined;
      if (isti) {
        // The same sport twice in a day is one, as far and as long as both together.
        if (s.metara) isti.metara = (isti.metara ?? 0) + s.metara;
        if (s.sekunde && s.sekunde >= 60) isti.repMin = isti.repMax = (isti.repMin >= 60 ? isti.repMin : 0) + s.sekunde;
        if (s.napomena && !isti.napomena?.includes(s.napomena)) isti.napomena = odrezi([isti.napomena, s.napomena].filter(Boolean).join(', '), 120);
        continue;
      }
      if (s.vjezbaId) {
        // A sport, or an exercise the app picked: the time it's meant to take stands in the place of reps.
        vjezbe.push({
          vjezbaId, serije: s.serije, ...(s.sekunde && s.sekunde >= 60 ? { repMin: s.sekunde, repMax: s.sekunde } : { repMin: s.repMin, repMax: s.repMax }),
          ...(s.metara ? { metara: s.metara } : {}), ...(s.najmanje ? { najmanje: true } : {}), ...(s.napomena ? { napomena: s.napomena } : {}), ...(s.odmor ? { odmor: s.odmor } : {})
        });
        continue;
      }
      const ista = vjezbe.find((x) => x.vjezbaId === vjezbaId);
      if (ista) {
        ista.serije = Math.min(10, ista.serije + s.serije);
        ista.repMin = Math.min(ista.repMin, s.repMin);
        ista.repMax = Math.max(ista.repMax, s.repMax);
        continue;
      }
      vjezbe.push({
        vjezbaId, serije: s.serije, repMin: s.repMin, repMax: s.repMax,
        ...(s.uz && vjezbe.length > 0 ? { uz: true } : {}),
        ...(s.amrap ? { amrap: true } : {}),
        ...(s.posto ? { posto: s.posto } : {}),
        ...(s.rpe ? { rpe: s.rpe } : {}),
        ...(s.odmor ? { odmor: s.odmor } : {})
      });
    }
    if (vjezbe.length) planDani.push({ naziv: d.naziv.trim() || prevedi('Day {0}', planDani.length + 1), vjezbe });
  }
  const nazivi = raznaImena(planDani.map((d) => d.naziv));
  planDani.forEach((d, i) => { d.naziv = nazivi[i]; });
  return { id: 'aktivni', splitId: UVEZENO, splitNaziv: odrezi(naziv.trim(), 40) || prevedi('My plan'), dani: planDani };
}
