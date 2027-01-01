import { waitUntil } from '@vercel/functions';
import { ostaviOdmor } from './_baza.js';
import { kljucevi, posalji, provjeriPretplatu, zapisi } from './_slanje.js';

/** The longest rest anyone may leave here (the same number is in 0010_odmori.sql and src/lib/obavijesti.ts). */
const NAJDULJE_S = 1800;

/**
 * "The rest is over", for a phone that is locked or in another app: a web page doesn't run then, so the phone leaves
 * the time here. The database keeps it and hands it back just before it ends (api/podsjetnici.ts), so nothing here stays
 * awake for a whole rest. Nobody has to sign in for it: a phone proves itself with its own notification address and keys,
 * which nobody else has, and the message is always the same one.
 */
export async function POST(request: Request): Promise<Response> {
  const odbij = (status: number) => new Response(null, { status });
  // Only the app itself: a browser always says which site a request comes from. A script can lie here; the limits are below.
  const izvor = request.headers.get('origin');
  if (!izvor || !URL.canParse(izvor) || new URL(izvor).host !== (request.headers.get('host') ?? new URL(request.url).host)) return odbij(403);
  const k = kljucevi();
  if (!k) return odbij(503);
  const tekst = await request.text();
  if (tekst.length > 3000) return odbij(413);
  let t: { pretplata?: unknown; za?: unknown; kraj?: unknown; proba?: unknown } | null;
  try {
    t = JSON.parse(tekst);
  } catch {
    return odbij(400);
  }
  const pretplata = provjeriPretplatu(t?.pretplata);
  const proba = t?.proba === true;
  const za = Math.round(Number(t?.za));
  if (!pretplata || !(za >= 1 && za <= (proba ? 10 : NAJDULJE_S))) return odbij(400);
  const kraj = Number.isSafeInteger(t?.kraj) ? (t!.kraj as number) : 0;
  // Vercel writes this header itself, so it can't be made up.
  const odluka = await ostaviOdmor(k.privateKey, pretplata, kraj, za, request.headers.get('x-real-ip') ?? '');
  if (odluka === 'ceka') return odbij(202);
  if (odluka === 'greska') return odbij(503);
  if (odluka !== 'sam') {
    zapisi('odmor', { odbijen: odluka });
    return odbij(429);
  }
  // Too short for the database, which looks every ten seconds: a few seconds are waited out here.
  const posao = new Promise((r) => setTimeout(r, za * 1000)).then(() => posalji(pretplata, { v: proba ? 'proba' : 'odmor', kraj }, 60));
  waitUntil(posao);
  // The test in Settings waits to hear how it went; a rest doesn't, the phone is locked by then.
  return proba ? Response.json({ razlog: await posao }) : odbij(202);
}
