// Checks the live Supabase project from outside, as a stranger with only the public key would see it:
// Google sign-in is on, the backup table and functions exist, and none of them let an anonymous caller in.
// Run by hand: GitHub → Actions → "Provjera baze" → Run workflow (or `node scripts/provjeri-bazu.mjs` locally).
import { readFileSync } from 'node:fs';

const env = Object.fromEntries(readFileSync(new URL('../.env', import.meta.url), 'utf8')
  .split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#')).map((l) => l.split(/=(.*)/s).slice(0, 2)));
const URL_ = env.VITE_SUPABASE_URL;
const KLJUC = env.VITE_SUPABASE_PUBLISHABLE_KEY;
const zaglavlja = { apikey: KLJUC, 'content-type': 'application/json' };

let pao = false;
async function provjeri(opis, zahtjev, ocekivano) {
  const odg = await fetch(`${URL_}${zahtjev.put}`, { method: zahtjev.metoda ?? 'GET', headers: zaglavlja, body: zahtjev.tijelo && JSON.stringify(zahtjev.tijelo) });
  const tekst = await odg.text();
  let json = null;
  try { json = JSON.parse(tekst); } catch { /* not JSON */ }
  const u_redu = ocekivano(odg.status, json);
  if (!u_redu) pao = true;
  console.log(`${u_redu ? 'OK  ' : 'PAO '} ${opis}\n     ${odg.status} ${tekst.slice(0, 160)}`);
}
const zabranjeno = (s, j) => (s === 401 || s === 403) && j?.code === '42501';

await provjeri('Google prijava je uključena', { put: '/auth/v1/settings' }, (s, j) => s === 200 && j?.external?.google === true);
await provjeri('Tablica kopije postoji, a nepoznati je ne može čitati', { put: '/rest/v1/kopije?select=user_id&limit=1' }, zabranjeno);
await provjeri('spremi_kopiju postoji, a nepoznati je ne može pozvati', { put: '/rest/v1/rpc/spremi_kopiju', metoda: 'POST', tijelo: { p_podaci: {}, p_sazetak: {}, p_osnova: 0, p_uredaj: 'test' } }, zabranjeno);
await provjeri('obrisi_racun postoji, a nepoznati je ne može pozvati', { put: '/rest/v1/rpc/obrisi_racun', metoda: 'POST', tijelo: {} }, zabranjeno);
for (const ime of ['prijatelji', 'postavi_dijeljenje']) {
  await provjeri(`${ime} postoji (0007), a nepoznati je ne može pozvati`, { put: `/rest/v1/rpc/${ime}`, metoda: 'POST', tijelo: ime === 'prijatelji' ? {} : { p_da: false } }, zabranjeno);
}
await provjeri('cekaj_odmor postoji (0010), a bez lozinke ne radi ništa', { put: '/rest/v1/rpc/cekaj_odmor', metoda: 'POST', tijelo: { p_lozinka: 'kriva', p_pretplata: {}, p_kraj: 1, p_za: 60, p_mreza: 'x' } }, zabranjeno);
await provjeri('javi_gresku postoji (0011) i ne prima bilo što', { put: '/rest/v1/rpc/javi_gresku', metoda: 'POST', tijelo: { p_vrsta: 'x', p_poruka: 'x', p_mjesto: '', p_verzija: 'x', p_platforma: 'x' } }, (s, j) => s === 400 && j?.code === '22023');
await provjeri('zdravlje daje samo brojeve (0011)', { put: '/rest/v1/rpc/zdravlje', metoda: 'POST', tijelo: {} }, (s, j) => s === 200 && Object.keys(j).sort().join() === 'nove,puta,sat');
await provjeri('moje_sezone postoji (0012), a nepoznati je ne može pozvati', { put: '/rest/v1/rpc/moje_sezone', metoda: 'POST', tijelo: {} }, zabranjeno);
await provjeri('Kontrola: funkcija koje nema javlja "ne postoji", ne "zabranjeno"', { put: '/rest/v1/rpc/nema_me', metoda: 'POST', tijelo: {} }, (s, j) => s === 404 && j?.code === 'PGRST202');

if (pao) process.exit(1);
