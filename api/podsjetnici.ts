import { istaLozinka, kljucevi, lozinkaPodsjetnika, posalji, provjeriPretplatu } from './_slanje.js';

/**
 * Workout reminders that are due and messages about friends. Only the database asks (0006_podsjetnici.sql and
 * 0007_prijatelji.sql, every five minutes), with a password; it sends the phones and the texts, so nothing about anyone
 * is kept here.
 */
export async function POST(request: Request): Promise<Response> {
  const k = kljucevi();
  if (!k) return new Response(null, { status: 503 });
  const lozinka = request.headers.get('authorization')?.replace(/^Bearer /, '') ?? '';
  if (!istaLozinka(lozinka, lozinkaPodsjetnika(k.privateKey))) return new Response(null, { status: 401 });
  const { red } = (await request.json().catch(() => ({}))) as { red?: { pretplata: unknown; naslov: unknown; tekst: unknown; vrsta?: unknown }[] };
  if (!Array.isArray(red)) return new Response(null, { status: 400 });
  let poslano = 0;
  // A few at a time, so one slow push service doesn't hold up everyone.
  for (let i = 0; i < Math.min(red.length, 1000); i += 25) {
    const ishodi = await Promise.all(red.slice(i, i + 25).map(({ pretplata, naslov, tekst, vrsta }) => {
      const p = provjeriPretplatu(pretplata);
      return p ? posalji(p, { v: vrsta === 'prijatelji' ? 'prijatelji' : 'trening', naslov: String(naslov ?? '').slice(0, 80), tekst: String(tekst ?? '').slice(0, 200) }, 3 * 3600) : 'not a phone';
    }));
    poslano += ishodi.filter((x) => x === null).length;
  }
  return Response.json({ poslano, od: red.length });
}
