import { waitUntil } from '@vercel/functions';
import { kljucevi, posalji, provjeriPretplatu } from './_slanje.js';

/** A rest can't be longer than this function may run (300 s on Vercel's free plan), with a little left for sending. */
export const NAJDULJE_S = 285;

/**
 * Rests waiting right now, by the address the requests come from. A whole gym on one Wi-Fi stays far below the limit;
 * a script asking for thousands doesn't get them. It only counts in this one running copy of the function, so it stops a
 * simple flood, not someone with many addresses.
 */
const NAJVISE_CEKA = 100;
const cekaju = new Map<string, number>();

/**
 * "The rest is over", for a phone that is locked or in another app: a web page doesn't run then, so the phone leaves
 * the time here and this waits for it. Nothing is stored; the message says only which rest it was (its end time), so
 * the phone can tell an old one.
 */
export async function POST(request: Request): Promise<Response> {
  const odbij = (status: number) => new Response(null, { status });
  // Only the app itself: a browser always says which site a request comes from.
  const izvor = request.headers.get('origin');
  if (!izvor || !URL.canParse(izvor) || new URL(izvor).host !== (request.headers.get('host') ?? new URL(request.url).host)) return odbij(403);
  if (!kljucevi()) return odbij(503);
  const tekst = await request.text();
  if (tekst.length > 3000) return odbij(413);
  let t: { pretplata?: unknown; za?: unknown; kraj?: unknown; proba?: unknown };
  try {
    t = JSON.parse(tekst);
  } catch {
    return odbij(400);
  }
  const pretplata = provjeriPretplatu(t.pretplata);
  const za = Number(t.za);
  if (!pretplata || !Number.isFinite(za) || za < 1 || za > NAJDULJE_S) return odbij(400);
  // Vercel writes this header itself, so it can't be made up.
  const tko = request.headers.get('x-real-ip') ?? '';
  const vec = cekaju.get(tko) ?? 0;
  if (vec >= NAJVISE_CEKA) return odbij(429);
  cekaju.set(tko, vec + 1);
  const kraj = Number.isSafeInteger(t.kraj) ? t.kraj : 0;
  const proba = t.proba === true;
  const slanje = new Promise((r) => setTimeout(r, za * 1000)).then(() => posalji(pretplata, { v: proba ? 'proba' : 'odmor', kraj }, 60)).finally(() => {
    const ostalo = cekaju.get(tko)! - 1;
    if (ostalo) cekaju.set(tko, ostalo);
    else cekaju.delete(tko);
  });
  waitUntil(slanje);
  // The test in Settings waits to hear how it went; a rest doesn't, the phone is locked by then.
  return proba ? Response.json({ razlog: await slanje }) : new Response(null, { status: 202 });
}
