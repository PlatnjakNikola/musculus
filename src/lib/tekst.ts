/** At most this many characters, whole ones: an emoji takes two places, and a cut between them leaves half of it. */
export const odrezi = (tekst: string, najvise: number): string => [...tekst].slice(0, najvise).join('');

/** Half an emoji and the zero character: the database refuses a whole backup because of one of them. */
const NEISPRAVNO = /[\p{Cs}\0]/gu;

/** The same data without such characters in any of its texts; the very same object when there are none. */
export function ocistiTekst<T>(x: T): T {
  if (typeof x === 'string') return x.replace(NEISPRAVNO, '') as T;
  if (!x || typeof x !== 'object') return x;
  if (Array.isArray(x)) {
    const novi = x.map(ocistiTekst);
    return novi.some((v, i) => v !== x[i]) ? novi as T : x;
  }
  const promjene = Object.entries(x).map(([k, v]) => [k, ocistiTekst(v), v]).filter(([, novo, staro]) => novo !== staro);
  return promjene.length ? { ...x, ...Object.fromEntries(promjene) } : x;
}
