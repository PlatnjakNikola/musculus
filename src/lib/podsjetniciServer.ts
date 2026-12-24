import { procitajObavijesti } from './obavijesti';
import type { Podsjetnik } from './podsjetnici';
import { supabase } from './supabase';

const KLJUC = 'musculus-podsjetnici';

/** Leaves this phone's reminders with the database (0006_podsjetnici.sql), only when they changed. An empty list ends them. */
export async function objaviPodsjetnike(red: Podsjetnik[], pretplata = procitajObavijesti().pretplata): Promise<'da' | 'nije-postavljeno' | 'greska'> {
  if (!pretplata) return 'da';
  const potpis = JSON.stringify([pretplata.endpoint, red]);
  try { if (localStorage.getItem(KLJUC) === potpis) return 'da'; } catch { /* send it again, harmless */ }
  const { error } = await supabase.rpc('postavi_podsjetnike', { p_pretplata: pretplata, p_red: red });
  if (error) return error.code === 'PGRST202' ? 'nije-postavljeno' : 'greska';
  try { localStorage.setItem(KLJUC, potpis); } catch { /* sent again next time */ }
  return 'da';
}

const KLJUC_PRIJATELJA = 'musculus-javi-prijatelje';

/**
 * This phone wants to hear about friends, or no longer (0007_prijatelji.sql). Sent when that or the address changes, and
 * once a month: the server forgets phones it hasn't heard from in two.
 */
export async function javiPrijatelje(da: boolean, pretplata = procitajObavijesti().pretplata): Promise<'da' | 'nije-postavljeno' | 'greska'> {
  if (!pretplata) return 'da';
  const potpis = JSON.stringify([pretplata.endpoint, da, da && new Date().toISOString().slice(0, 7)]);
  try { if (localStorage.getItem(KLJUC_PRIJATELJA) === potpis) return 'da'; } catch { /* send it again, harmless */ }
  const { error } = await supabase.rpc('javi_prijatelje', { p_pretplata: pretplata, p_da: da });
  if (error) return error.code === 'PGRST202' ? 'nije-postavljeno' : 'greska';
  try { localStorage.setItem(KLJUC_PRIJATELJA, potpis); } catch { /* sent again next time */ }
  return 'da';
}

/** What the server still believes about this phone: also a switch turned off here that it hasn't heard of yet. */
export function serverZna(): { trening: boolean; prijatelji: boolean } {
  const drugo = (kljuc: string): unknown => { try { return JSON.parse(localStorage.getItem(kljuc) ?? '[]')[1]; } catch { return undefined; } };
  const podsjetnici = drugo(KLJUC);
  return { trening: Array.isArray(podsjetnici) && podsjetnici.length > 0, prijatelji: drugo(KLJUC_PRIJATELJA) === true };
}

/** Another account, or none, on this phone from now on: what the server was told before no longer counts as told. */
export function zaboraviJavljeno(): void {
  try { localStorage.removeItem(KLJUC); localStorage.removeItem(KLJUC_PRIJATELJA); } catch { /* nothing was kept either */ }
}
