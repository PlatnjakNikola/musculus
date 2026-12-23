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
