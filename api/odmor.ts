import { waitUntil } from '@vercel/functions';
import { ostaviOdmor } from './_baza.js';
import { kljucevi, posalji, provjeriPretplatu, zapisi, type Pretplata } from './_slanje.js';

/** The longest rest anyone may leave here (the same number is in 0010_odmori.sql and src/lib/obavijesti.ts). */
const NAJDULJE_S = 1800;
const pricekaj = (ms: number) => new Promise((r) => setTimeout(r, ms));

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
  const ip = request.headers.get('x-real-ip') ?? '';
  const odluka = await ostaviOdmor(k.privateKey, pretplata, kraj, za, ip);
  if (odluka === 'ceka') return odbij(202);
  if (odluka === 'greska') return odbij(503);
  if (odluka !== 'sam' && odluka !== 'nema') {
    zapisi('odmor', { odbijen: odluka });
    return odbij(429);
  }
  const posao = odluka === 'sam' ? saljiZa(pretplata, za, kraj, proba) : prijeBaze(pretplata, za, kraj, proba, ip);
  if (!posao) return odbij(za > 285 ? 400 : 429);
  waitUntil(posao);
  // The test in Settings waits to hear how it went; a rest doesn't, the phone is locked by then.
  return proba ? Response.json({ razlog: await posao }) : odbij(202);
}

const saljiZa = (p: Pretplata, za: number, kraj: number, proba: boolean) => pricekaj(za * 1000).then(() => posalji(p, { v: proba ? 'proba' : 'odmor', kraj }, 60));

/**
 * Only until 0010_odmori.sql is run: the whole rest is waited out here, 285 s at most, and at most a hundred at once from
 * one address in this one running copy. To be deleted with everything that calls it once the database does the waiting.
 */
const cekaju = new Map<string, number>();
function prijeBaze(p: Pretplata, za: number, kraj: number, proba: boolean, ip: string): Promise<string | null> | null {
  const vec = cekaju.get(ip) ?? 0;
  if (za > 285 || vec >= 100) return null;
  cekaju.set(ip, vec + 1);
  return saljiZa(p, za, kraj, proba).finally(() => {
    const ostalo = cekaju.get(ip)! - 1;
    if (ostalo) cekaju.set(ip, ostalo);
    else cekaju.delete(ip);
  });
}
