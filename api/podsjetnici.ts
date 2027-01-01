import { istaLozinka, kljucevi, lozinkaPodsjetnika, posalji, provjeriPretplatu } from './_slanje.js';

/**
 * Workout reminders that are due and messages about friends (0006_podsjetnici.sql and 0007_prijatelji.sql, every five
 * minutes), and rests about to end (0010_odmori.sql, every ten seconds). Only the database asks, with a password; it sends
 * the phones and the texts, so nothing about anyone is kept here.
 */
export async function POST(request: Request): Promise<Response> {
  const k = kljucevi();
  if (!k) return new Response(null, { status: 503 });
  const lozinka = request.headers.get('authorization')?.replace(/^Bearer /, '') ?? '';
  if (!istaLozinka(lozinka, lozinkaPodsjetnika(k.privateKey))) return new Response(null, { status: 401 });
  const { red, odmori } = (await request.json().catch(() => ({}))) as {
    red?: { pretplata: unknown; naslov: unknown; tekst: unknown; vrsta?: unknown }[]; odmori?: { pretplata: unknown; kraj: unknown; kada: unknown }[];
  };
  if (Array.isArray(odmori)) {
    // Each one goes out in its own second: the database looks every ten, so some still have a few to go.
    const ishodi = await Promise.all(odmori.map(async ({ pretplata, kraj, kada }) => {
      const p = provjeriPretplatu(pretplata);
      if (!p) return 'not a phone';
      await new Promise((r) => setTimeout(r, Math.min(15_000, Math.max(0, Number(kada) - Date.now()))));
      return posalji(p, { v: 'odmor', kraj }, 60);
    }));
    return Response.json({ poslano: ishodi.filter((x) => x === null).length, od: odmori.length });
  }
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
