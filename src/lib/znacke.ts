import { jedinicaZa, LB } from './jedinice';
import type { Standard } from '../types';
import { mn } from './format';
import { OPIS_ZVJEZDICA } from './trofej';
import { prevedi } from './jezik';

export type IkonaZnacke = 'zastava' | 'plamen' | 'broj' | 'sipka' | 'metar' | 'termometar' | 'stoperica' | 'trcanje' | 'zgib' | 'hibrid';

export interface ZnackaKontekst {
  /** Any workout done, also one too short to count. */
  odradjenTrening: boolean;
  /** Workouts that count. */
  brojTreninga: number;
  treninziSaZagrijavanjem: number;
  nizTjedana: number;
  tjedniCiljIspunjen: boolean;
  imaMjerenjeStruka: boolean;
  /** Waist lost since the first measurement, in cm. */
  strukPad: number | null;
  omjerStrukVisina: number | null;
  najbolje: Partial<Record<Standard, number>>;
  kilaza: number | null;
  najboljiTest: { milja?: number; '5km'?: number; sklekovi?: number };
  bodoviSnage: number | null;
  bodoviKondicije: number | null;
}

export interface Napredak {
  trenutno: number;
  cilj: number;
  jedinica: string;
}

export interface Znacka {
  id: string;
  naziv: string;
  opis: string;
  ikona: IkonaZnacke;
  tekstIkone?: string;
  osvojena: (k: ZnackaKontekst) => boolean;
  napredak?: (k: ZnackaKontekst) => Napredak | null;
}

const ukupno = (k: ZnackaKontekst) => (k.najbolje.bench ?? 0) + (k.najbolje.squat ?? 0) + (k.najbolje.deadlift ?? 0);
/** Progress in the app's unit; the clubs themselves stay in kilos, like the plates they're named after. */
const uJed = (n: number) => (jedinicaZa() === 'lbs' ? Math.round(n / LB) : Math.round(n * 2) / 2);
const uz = (cilj: number) => `${cilj} kg${jedinicaZa() === 'lbs' ? ` (${uJed(cilj)} lbs)` : ''}`;

function niz(t: number): Znacka {
  return { id: `niz_${t}`, naziv: prevedi('{0}-week streak', t), opis: prevedi('At least one workout every week for {0} in a row', mn(t, 'week')), ikona: 'plamen', osvojena: (k) => k.nizTjedana >= t, napredak: (k) => ({ trenutno: k.nizTjedana, cilj: t, jedinica: prevedi('wk') }) };
}
function treninga(t: number): Znacka {
  return { id: `treninga_${t}`, naziv: prevedi('{0} workouts', t), opis: prevedi('{0} workouts done', t), ikona: 'broj', tekstIkone: String(t), osvojena: (k) => k.brojTreninga >= t, napredak: (k) => ({ trenutno: k.brojTreninga, cilj: t, jedinica: '' }) };
}
function klub(id: string, naziv: string, st: Standard, cilj: number): Znacka {
  return { id, naziv, get opis() { return prevedi('Estimated 1RM of {0}', uz(cilj)); }, ikona: 'sipka', osvojena: (k) => (k.najbolje[st] ?? 0) >= cilj, napredak: (k) => ({ trenutno: uJed(k.najbolje[st] ?? 0), cilj: uJed(cilj), jedinica: jedinicaZa() }) };
}
function zbroj(cilj: number): Znacka {
  return { id: `zbroj_${cilj}`, naziv: prevedi('{0} Club', cilj), get opis() { return prevedi('Bench, squat and deadlift total {0}', uz(cilj)); }, ikona: 'broj', tekstIkone: String(cilj), osvojena: (k) => ukupno(k) >= cilj, napredak: (k) => ({ trenutno: uJed(ukupno(k)), cilj: uJed(cilj), jedinica: jedinicaZa() }) };
}

export const ZNACKE: Znacka[] = [
  { id: 'prvi_trening', naziv: prevedi('First workout'), opis: prevedi('Your first workout done'), ikona: 'zastava', osvojena: (k) => k.odradjenTrening },
  { id: 'prvi_tjedan', naziv: prevedi('First full week'), opis: prevedi('Weekly goal reached'), ikona: 'zastava', osvojena: (k) => k.tjedniCiljIspunjen },
  { id: 'prvo_mjerenje', naziv: prevedi('First waist measurement'), opis: prevedi('Waist logged'), ikona: 'metar', osvojena: (k) => k.imaMjerenjeStruka },
  niz(4), niz(12), niz(26), niz(52),
  treninga(10), treninga(50), treninga(100), treninga(250),
  { id: 'uvijek_zagrijan', naziv: prevedi('Always warmed up'), opis: prevedi('20 workouts with warm-up and joint mobility'), ikona: 'termometar', osvojena: (k) => k.treninziSaZagrijavanjem >= 20, napredak: (k) => ({ trenutno: k.treninziSaZagrijavanjem, cilj: 20, jedinica: '' }) },
  { id: 'kilaza_na_klupi', naziv: prevedi('Bodyweight bench'), opis: prevedi('Bench your own bodyweight'), ikona: 'sipka', osvojena: (k) => !!k.kilaza && (k.najbolje.bench ?? 0) >= k.kilaza, napredak: (k) => (k.kilaza ? { trenutno: uJed(k.najbolje.bench ?? 0), cilj: uJed(k.kilaza), jedinica: jedinicaZa() } : null) },
  { id: 'dvostruko_mrtvo', naziv: prevedi('Double bodyweight deadlift'), opis: prevedi('Deadlift twice your bodyweight'), ikona: 'sipka', osvojena: (k) => !!k.kilaza && (k.najbolje.deadlift ?? 0) >= 2 * k.kilaza, napredak: (k) => (k.kilaza ? { trenutno: uJed(k.najbolje.deadlift ?? 0), cilj: uJed(2 * k.kilaza), jedinica: jedinicaZa() } : null) },
  { id: 'prvi_zgib', naziv: prevedi('First pull-up'), opis: prevedi('One strict pull-up'), ikona: 'zgib', osvojena: (k) => (k.najbolje.pullups ?? 0) >= 1 },
  { id: 'zgibovi_10', naziv: prevedi('10 pull-ups'), opis: prevedi('Ten pull-ups in one set'), ikona: 'zgib', osvojena: (k) => (k.najbolje.pullups ?? 0) >= 10, napredak: (k) => ({ trenutno: Math.floor(k.najbolje.pullups ?? 0), cilj: 10, jedinica: '' }) },
  { id: 'plank_60', naziv: prevedi('Plank 1 min'), opis: prevedi('Hold a plank for 60 seconds'), ikona: 'stoperica', osvojena: (k) => (k.najbolje.plank ?? 0) >= 60, napredak: (k) => ({ trenutno: Math.round(k.najbolje.plank ?? 0), cilj: 60, jedinica: 's' }) },
  { id: 'plank_120', naziv: prevedi('Plank 2 min'), opis: prevedi('Hold a plank for 120 seconds'), ikona: 'stoperica', osvojena: (k) => (k.najbolje.plank ?? 0) >= 120, napredak: (k) => ({ trenutno: Math.round(k.najbolje.plank ?? 0), cilj: 120, jedinica: 's' }) },
  { id: 'struk_3', naziv: prevedi('Waist −3 cm'), opis: prevedi('3 cm less than your first measurement'), ikona: 'metar', osvojena: (k) => (k.strukPad ?? 0) >= 3, napredak: (k) => (k.strukPad === null ? null : { trenutno: Math.max(0, k.strukPad), cilj: 3, jedinica: 'cm' }) },
  { id: 'struk_5', naziv: prevedi('Waist −5 cm'), opis: prevedi('5 cm less than your first measurement'), ikona: 'metar', osvojena: (k) => (k.strukPad ?? 0) >= 5, napredak: (k) => (k.strukPad === null ? null : { trenutno: Math.max(0, k.strukPad), cilj: 5, jedinica: 'cm' }) },
  { id: 'struk_pola', naziv: prevedi('Waist under half your height'), opis: prevedi('Waist-to-height ratio under 0.50'), ikona: 'metar', osvojena: (k) => k.omjerStrukVisina !== null && k.omjerStrukVisina < 0.5 },
  klub('bench_100', prevedi('Bench 100 kg'), 'bench', 100),
  klub('cucanj_140', prevedi('Squat 140 kg'), 'squat', 140),
  klub('mrtvo_180', prevedi('Deadlift 180 kg'), 'deadlift', 180),
  zbroj(300), zbroj(400), zbroj(500),
  { id: '5km_25', naziv: prevedi('5 km under 25 min'), opis: prevedi('5 km test faster than 25:00'), ikona: 'trcanje', osvojena: (k) => (k.najboljiTest['5km'] ?? Infinity) < 1500 },
  { id: '5km_20', naziv: prevedi('5 km under 20 min'), opis: prevedi('5 km test faster than 20:00'), ikona: 'trcanje', osvojena: (k) => (k.najboljiTest['5km'] ?? Infinity) < 1200 },
  { id: 'milja_6', naziv: prevedi('Mile under 6 min'), opis: prevedi('Mile test faster than 6:00'), ikona: 'trcanje', osvojena: (k) => (k.najboljiTest.milja ?? Infinity) < 360 },
  { id: 'sklekovi_50', naziv: prevedi('50 push-ups'), opis: prevedi('Fifty push-ups without a break'), ikona: 'broj', tekstIkone: '50', osvojena: (k) => (k.najboljiTest.sklekovi ?? 0) >= 50, napredak: (k) => ({ trenutno: k.najboljiTest.sklekovi ?? 0, cilj: 50, jedinica: '' }) },
  { id: 'hibrid', naziv: prevedi('Hybrid'), opis: prevedi('Elite in both strength and conditioning'), ikona: 'hibrid', osvojena: (k) => (k.bodoviSnage ?? 0) >= 9 && (k.bodoviKondicije ?? 0) >= 9 }
];

/**
 * Badges that stand on the best lifts and holds alone. A typo in one workout can hand them out in a later one (the total
 * of three lifts), so they are checked again whenever a set is corrected or deleted. Those by bodyweight aren't here: it
 * changes, and a badge earned at another weight stays.
 */
export const ZNACKE_DIZANJA = ['bench_100', 'cucanj_140', 'mrtvo_180', 'zbroj_300', 'zbroj_400', 'zbroj_500', 'plank_60', 'plank_120'];

const REDNI = ['', prevedi('First#year'), prevedi('Second#year'), prevedi('Third#year'), prevedi('Fourth#year'), prevedi('Fifth#year'), prevedi('Sixth#year'), prevedi('Seventh#year'), prevedi('Eighth#year'), prevedi('Ninth#year'), prevedi('Tenth#year')];

/** A badge by its id: one from the list, or a finished year of training (trofej.ts), which is made from its id. */
export function nadjiZnacku(id: string): Znacka | undefined {
  const g = /^godina_(\d+)_([0-3])$/.exec(id);
  if (!g) return ZNACKE.find((z) => z.id === id);
  const [n, zv] = [Number(g[1]), Number(g[2])];
  return {
    id, naziv: prevedi('Year {0}', n), opis: prevedi('{0} of training done, {1} of 3 stars. {2}.', REDNI[n] ? prevedi('{0} year', REDNI[n]) : prevedi('Year {0}', n), zv, OPIS_ZVJEZDICA[zv]),
    ikona: 'broj', tekstIkone: `Y${n}`, osvojena: () => false
  };
}

/** How rare a badge is; it sets the medal's metal. */
export type Razina = 'bronca' | 'srebro' | 'zlato' | 'dijamant';

const RAZINE: Record<string, Razina> = {
  prvi_tjedan: 'srebro', niz_12: 'srebro', treninga_50: 'srebro', uvijek_zagrijan: 'srebro', kilaza_na_klupi: 'srebro', zgibovi_10: 'srebro',
  plank_120: 'srebro', struk_5: 'srebro', zbroj_400: 'srebro', milja_6: 'srebro', sklekovi_50: 'srebro',
  niz_26: 'zlato', treninga_100: 'zlato', dvostruko_mrtvo: 'zlato', struk_pola: 'zlato', bench_100: 'zlato', cucanj_140: 'zlato',
  mrtvo_180: 'zlato', zbroj_500: 'zlato', '5km_20': 'zlato',
  niz_52: 'dijamant', treninga_250: 'dijamant', hibrid: 'dijamant'
};

const RAZINA_GODINE: Razina[] = ['bronca', 'srebro', 'zlato', 'dijamant'];
/** A badge for a number of workouts says it all in its name, so there's nothing to add under it. */
export const zaBrojTreninga = (id: string) => id === 'prvi_trening' || id.startsWith('treninga_');
export const razinaZnacke = (id: string): Razina => (id.startsWith('godina_') ? RAZINA_GODINE[Number(id.at(-1))] : RAZINE[id]) ?? 'bronca';
export const NAZIV_RAZINE: Record<Razina, string> = { bronca: prevedi('Bronze'), srebro: prevedi('Silver'), zlato: prevedi('Gold'), dijamant: prevedi('Diamond') };
