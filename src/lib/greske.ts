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
