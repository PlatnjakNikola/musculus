import { obrazacAdrese } from './adrese';
import { ANDROID } from './android';

/** The commit this version was built from (vite.config.ts). */
declare const __VERZIJA__: string;

/** What went wrong, for someone to send on. No workouts, names or weights: only the error and where it happened. */
export interface ZapisGreske { poruka: string; gdje: string; kad: string; uredaj: string; trag?: string }

const KLJUC = 'musculus-greske';
/** Ids in the address say nothing useful, so they stay out. */
const ekran = () => window.location.pathname.replace(/\d+/g, ':id').replace(/[0-9a-f-]{36}/g, ':id');
const kratko = (t: string | undefined, n: number) => (t && t.length > n ? `${t.slice(0, n)}…` : t);

export function opisGreske(e: unknown, komponente?: string): ZapisGreske {
  const x = e instanceof Error ? e : new Error(String(e));
  return { poruka: kratko(`${x.name}: ${x.message}`, 300)!, gdje: ekran(), kad: new Date().toISOString(), uredaj: navigator.userAgent, trag: kratko([x.stack, komponente].filter(Boolean).join('\n'), 2500) };
}

/** Keeps the last five on this phone. */
export function zapamtiGresku(g: ZapisGreske): void {
  try {
    const stare = JSON.parse(localStorage.getItem(KLJUC) ?? '[]') as ZapisGreske[];
    localStorage.setItem(KLJUC, JSON.stringify([g, ...(Array.isArray(stare) ? stare : [])].slice(0, 5)));
  } catch {
    // Storage full or blocked: the screen still offers to send it.
  }
}

// ---------------------------------------------------------------------------------------------------------------
// Counting them, without saying whose (supabase/migrations/0011_greske.sql)

/** 'app': a screen or a tap; 'sync': the cloud copy; 'baza': the phone's own database. */
export type VrstaGreske = 'app' | 'sync' | 'baza';
export interface Prijava { p_vrsta: VrstaGreske; p_poruka: string; p_mjesto: string; p_verzija: string; p_platforma: string }

const NE_SALJI = 'musculus-greske-slanje', POSLANO = 'musculus-greske-poslano';
/** More than this from one phone in a day says nothing new. */
const NAJVISE_NA_DAN = 10;

/**
 * The error's own words without anything a person could have typed: what stands in quotes goes, except a name from the code
 * that couldn't be read, and so do addresses, emails and long numbers.
 */
export function bezPodataka(poruka: string): string {
  const kod: string[] = [];
  return poruka
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f]+/g, ' ')
    .replace(/\b(reading|setting|evaluating) '([\w$.[\]()?]{1,60})'/g, (_, sto: string, ime: string) => { kod.push(`${sto} ${ime}`); return `\u0001${kod.length - 1}\u0001`; })
    .replace(/"[^"]*"?|'[^']*'|“[^”]*”?|`[^`]*`/g, '…')
    .replace(/\bhttps?:\/\/\S+/g, '(address)').replace(/\S+@\S+/g, '(email)').replace(/\d{4,}/g, '#')
    // eslint-disable-next-line no-control-regex
    .replace(/\u0001(\d+)\u0001/g, (_, i: string) => kod[Number(i)]).replace(/\s+/g, ' ').trim();
}

/** The first place in our own code the error passed through: "Trening-BxY1.js:1:2345". */
const mjestoUKodu = (stog: string | undefined) => /\/assets\/([\w-]+\.js:\d+:\d+)/.exec(stog ?? '')?.[1];

export function prijavaGreske(vrsta: VrstaGreske, e: unknown, put: string, platforma: string, verzija: string): Prijava {
  const x = e instanceof Error ? e : { name: 'Error', message: String((e as { message?: string } | null)?.message ?? e), stack: undefined };
  const kod = mjestoUKodu(x.stack), sto = bezPodataka(`${x.name}: ${x.message}`).slice(0, 140);
  return { p_vrsta: vrsta, p_poruka: kod ? `${sto} (${kod})` : sto, p_mjesto: obrazacAdrese(put) ?? '', p_verzija: verzija, p_platforma: platforma };
}

/** What nobody can fix: no connection, a page being left, or something from outside the app. */
const nijeNasa = (t: string) => !/quota/i.test(t) && /failed to fetch|load failed|networkerror|network request|aborted|aborterror|timed? ?out|dynamically imported module|importing a module|resizeobserver loop/i.test(t);
/** The phone's own database: opening it, a new version of it, a write it refused. */
const odBaze = (t: string) => /dexie|indexeddb|idb|object ?store|quotaexceeded|(Database|Version|Upgrade|OpenFailed|InvalidState|Constraint|Data|Transaction|MissingAPI|ReadOnly|BulkError|Modify)\w*Error/i.test(t);

const platforma = (): string => {
  const ua = navigator.userAgent;
  if (/iPhone|iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'iPhone';
  return !ANDROID ? 'computer' : window.matchMedia('(display-mode: standalone)').matches ? 'Android app' : 'Android';
};
/** A copy of the app on someone's own computer, or one a test is clicking through, has nothing to report. */
const proba = () => /^(localhost|127\.|\[::1)/.test(window.location.hostname) || navigator.webdriver;

export function saljeGreske(): boolean {
  try { return localStorage.getItem(NE_SALJI) !== 'ne'; } catch { return false; }
}
export function postaviSlanjeGresaka(da: boolean): void {
  try { if (da) localStorage.removeItem(NE_SALJI); else localStorage.setItem(NE_SALJI, 'ne'); } catch { /* stays as it was */ }
}

const posaljiNaServer = async (p: Prijava): Promise<void> => {
  // Without the app's own client: it would say who is signed in.
  const r = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/rest/v1/rpc/javi_gresku`, {
    method: 'POST', credentials: 'omit', headers: { apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string, 'Content-Type': 'application/json' }, body: JSON.stringify(p)
  });
  if (!r.ok) throw new Error(String(r.status));
};

interface Dan { dan: string; poslane: string[] }
const danas = () => new Date().toISOString().slice(0, 10);

/**
 * Counts an error on the server: once a day per phone for the same one, and never one that only means there is no
 * connection. Says whether it went. A failure here is nobody's problem.
 */
export async function javiGresku(vrsta: VrstaGreske, e: unknown, salji: ((p: Prijava) => Promise<void>) | null = proba() ? null : posaljiNaServer): Promise<boolean> {
  try {
    const t = `${(e as Error)?.name ?? ''} ${(e as Error)?.message ?? e}`;
    if (!salji || !saljeGreske() || !navigator.onLine || nijeNasa(t)) return false;
    const p = prijavaGreske(vrsta === 'app' && odBaze(t) ? 'baza' : vrsta, e, window.location.pathname, platforma(), __VERZIJA__), kljuc = `${p.p_vrsta} ${p.p_poruka}`;
    const zapis = JSON.parse(localStorage.getItem(POSLANO) ?? 'null') as Dan | null;
    const poslane = zapis?.dan === danas() && Array.isArray(zapis.poslane) ? zapis.poslane : [];
    if (poslane.includes(kljuc) || poslane.length >= NAJVISE_NA_DAN) return false;
    // Written down first: an error that keeps coming back isn't sent again while the first one is on its way.
    localStorage.setItem(POSLANO, JSON.stringify({ dan: danas(), poslane: [...poslane, kljuc] }));
    await salji(p);
    return true;
  } catch {
    return false;
  }
}
