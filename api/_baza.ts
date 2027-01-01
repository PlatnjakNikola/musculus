import { createHmac } from 'node:crypto';
import { lozinkaPodsjetnika, type Pretplata } from './_slanje.js';

/** The app's database, the same public address and key the app itself has (.env, which a server function doesn't see). */
export const BAZA = 'https://maqbseythfxpahohhihz.supabase.co';
export const JAVNI_KLJUC = 'sb_publishable_HiFhfZF16cIx1UtrYLyEbA_BApT-A_E';

/** One network: an address, or for IPv6 the half of it that one home or phone gets whole. */
export function mreza(ip: string): string {
  if (!ip.includes(':')) return ip;
  const [lijevo, desno] = ip.split('::').map((x) => x.split(':').filter(Boolean));
  return (desno ? [...lijevo, ...Array<string>(Math.max(0, 8 - lijevo.length - desno.length)).fill('0'), ...desno] : lijevo).slice(0, 4).join(':');
}

/**
 * Leaves a rest with the database (0010_odmori.sql), which counts requests over all running copies of this server:
 * 'ceka': it will hand the rest over when it ends; 'sam': too short for that; 'telefon', 'mreza', 'puno': too many;
 * 'nema': the migration hasn't been run yet; 'greska': no answer. The network goes there only as a code.
 */
export type Odluka = 'ceka' | 'sam' | 'telefon' | 'mreza' | 'puno' | 'nema' | 'greska';
export async function ostaviOdmor(tajni: string, pretplata: Pretplata, kraj: number, za: number, ip: string): Promise<Odluka> {
  const tijelo = { p_lozinka: lozinkaPodsjetnika(tajni), p_pretplata: pretplata, p_kraj: kraj, p_za: za, p_mreza: createHmac('sha256', tajni).update(`mreza ${mreza(ip)}`).digest('hex') };
  try {
    const r = await fetch(`${BAZA}/rest/v1/rpc/cekaj_odmor`, {
      method: 'POST', headers: { apikey: JAVNI_KLJUC, 'Content-Type': 'application/json' }, body: JSON.stringify(tijelo), signal: AbortSignal.timeout(5000)
    });
    if (r.status === 404) return 'nema';
    return r.ok ? ((await r.json()) as Odluka) : 'greska';
  } catch {
    return 'greska';
  }
}
