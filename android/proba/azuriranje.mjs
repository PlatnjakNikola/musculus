import { execSync } from 'node:child_process';
import { cekaj, dodirni, dodirniUStranici, naEkranu, naVrhu, PAKET, pisi, sh, slikaj, uAppu, uStranici, verzija, vjerujLocalhostu } from './alati.mjs';

/**
 * The app updates itself (AzuriranjeActivity, NovaVerzija). Three test builds with one key and the numbers 7, 8 and 9,
 * all asking this computer for updates instead of the live site:
 * 7 → 8 from "Update now" in the app, 8 → 9 from the notification. Every tap a person has to make is written down.
 */
const API = process.argv[2];
const slika = slikaj(`${API}-a`);
const server = (sto) => fetch(`http://127.0.0.1:4199/__posluzi?${sto}`);
/** Until `kad` says yes, for as long as a slow emulator may need; its own launcher's "isn't responding" is tapped away. */
async function docekaj(kad, s = 40) {
  for (const do_ = Date.now() + s * 1000; Date.now() < do_; await cekaj(1500)) {
    const smeta = naEkranu().find((c) => /^(Close app|Wait)$/.test(c.tekst));
    if (smeta) await dodirni(smeta);
    if (await Promise.resolve(kad()).catch(() => false)) return true;
  }
  return false;
}
const obavijesti = () => sh(`dumpsys notification --noredact | grep -A60 'pkg=${PAKET}' | grep -E 'android.title=|android.text=' | sort -u || true`).replace(/\s+/g, ' ').slice(0, 300);

/** Taps through whatever Android asks until the new number is in. Returns how many taps it took. */
async function doVerzije(cilj) {
  let dodira = 0, zadnje = '';
  const od = Date.now();
  for (let i = 0; i < 25 && verzija() !== String(cilj); i++) {
    const e = naEkranu();
    const opis = [...new Set(e.filter((c) => c.tekst && c.paket !== 'com.android.systemui').map((c) => c.tekst))].join(' | ').slice(0, 330);
    if (opis && opis !== zadnje) { pisi(`  screen (${naVrhu()})`, opis); slika(`${cilj}-korak-${i}`); zadnje = opis; }
    const nadji = (r) => e.find((c) => r.test(c.tekst) && c.paket !== 'com.android.systemui');
    const izvor = e.some((c) => /^(Allow from this source|Install unknown apps)$/i.test(c.tekst));
    const gumb = nadji(/^(Close app|Wait)$/) ?? (izvor ? e.find((c) => c.prekidac && !c.odabrano) ?? 'natrag' : null)
      ?? nadji(/^(Open settings|Update|Install|Update anyway|Install without scanning|Try again)$/i);
    if (gumb === 'natrag') { pisi('  back', ''); sh('input keyevent 4'); dodira++; await cekaj(2500); }
    else if (gumb) { pisi('  tap', gumb.tekst || gumb.klasa); dodira++; await dodirni(gumb); }
    else await cekaj(1500);
  }
  pisi(`installed now (wanted ${cilj})`, `${verzija()}, ${dodira} taps, ${Math.round((Date.now() - od) / 1000)} s`);
  return verzija() === String(cilj);
}

try {
  sh('pm clear com.android.chrome'); sh(`pm uninstall ${PAKET} || true`);
  if (Number(API) >= 33) sh('pm grant com.android.chrome android.permission.POST_NOTIFICATIONS');
  execSync('adb install /tmp/az/7.apk', { timeout: 120_000 });
  if (Number(API) >= 33) sh(`pm grant ${PAKET} android.permission.POST_NOTIFICATIONS`);
  vjerujLocalhostu();
  await server('izdanje=8');
  uAppu('http://localhost:4199/?apk=7');
  await docekaj(() => uStranici(`!!document.querySelector('.nova-verzija a.gumb')`));
  await cekaj(2000);
  pisi('the app says', await uStranici(`({ prozor: document.querySelector('.nova-verzija')?.innerText.replace(/\\n+/g, ' | ') ?? null, gumb: document.querySelector('.nova-verzija a.gumb')?.getAttribute('href') })`).catch((e) => e.message));
  slika('ekran');
  if (!(await dodirniUStranici('.nova-verzija a.gumb').catch(() => false))) {
    pisi('no button on the page', 'opened by hand');
    sh(`am start -a android.intent.action.VIEW -d musculus://azuriraj`);
  }
  if (!(await docekaj(() => naVrhu().includes('AzuriranjeActivity'), 8))) { pisi('tapped again', ''); await dodirniUStranici('.nova-verzija a.gumb').catch(() => false); await cekaj(3000); }
  pisi('on top after the tap', naVrhu());
  slika('ekran-azuriranja');
  await doVerzije(8);
  // Android tells the new version that it's in with a delay; the message about that must not come over the next one.
  await docekaj(() => obavijesti().includes('is updated'), 60);
  slika('nakon-8');
  pisi('on top after the update', naVrhu());
  pisi('notifications', obavijesti());
  // The page is still open under it, and has to notice.
  uAppu('http://localhost:4199/?apk=8');
  await cekaj(9000);
  pisi('the new app says', await uStranici(`({ prozor: document.querySelector('.nova-verzija h1')?.textContent ?? null, naslov: document.querySelector('h1')?.textContent })`).catch((e) => e.message));

  // From here on nobody opens the app: a new version comes out and the phone says so by itself.
  sh('input keyevent 3'); sh('cmd notification clear_all || service call notification 1 || true');
  pisi('scheduled', sh(`dumpsys jobscheduler | grep -A12 '${PAKET}/.NovaVerzija' | grep -E 'JOB #|PERIODIC|Required constraints' | head -4 || true`).replace(/\s+/g, ' ').slice(0, 260));
  sh(`cmd jobscheduler run -f ${PAKET} 1`); await cekaj(5000);
  pisi('nothing new, so no notification', obavijesti() || 'none');
  await server('izdanje=9');
  sh(`cmd jobscheduler run -f ${PAKET} 1`); await cekaj(6000);
  pisi('a new version is out', obavijesti());
  sh('cmd statusbar expand-notifications'); await cekaj(3000);
  slika('obavijest');
  const poruka = naEkranu().find((c) => /^Musculus .* is out$/.test(c.tekst));
  if (!poruka) throw new Error('the notification is not on the screen');
  await dodirni(poruka);
  pisi('on top after the tap', naVrhu());
  await doVerzije(9);
  await docekaj(() => obavijesti().includes('is updated'), 60);
  sh('cmd statusbar expand-notifications'); await cekaj(3000);
  slika('nakon-9');
  pisi('notifications', obavijesti());
  sh('cmd statusbar collapse');
  // Nothing newer: the screen says so and leads back.
  sh('am start -a android.intent.action.VIEW -d musculus://azuriraj'); await cekaj(5000);
  pisi('nothing to update', [...new Set(naEkranu().map((c) => c.tekst).filter(Boolean))].join(' | ').slice(0, 200));
  slika('najnovija');
  // The site is away: the reason and a way on.
  await server('izdanje=0');
  sh(`am force-stop ${PAKET}`); sh('am start -a android.intent.action.VIEW -d musculus://azuriraj'); await cekaj(5000);
  pisi('the site is away', [...new Set(naEkranu().map((c) => c.tekst).filter(Boolean))].join(' | ').slice(0, 260));
  slika('nema-mreze');
  // The live site over https, asked by a test build that says it's older than any: it hears of the version there, downloads
  // it, and Android turns it down because this one is signed with another key. The reason and a way on, not a spinner.
  sh(`pm uninstall ${PAKET}`);
  execSync('adb install /tmp/az/ziva.apk', { timeout: 120_000 });
  if (Number(API) >= 33) sh(`pm grant ${PAKET} android.permission.POST_NOTIFICATIONS`);
  sh(`appops set ${PAKET} REQUEST_INSTALL_PACKAGES allow`);
  sh('am start -a android.intent.action.VIEW -d musculus://azuriraj');
  await docekaj(() => naEkranu().some((c) => /didn't work/.test(c.tekst)) || !!naEkranu().find((c) => /^(Update|Install)$/i.test(c.tekst)), 60);
  const potvrda = naEkranu().find((c) => /^(Update|Install)$/i.test(c.tekst));
  if (potvrda) { await dodirni(potvrda); await docekaj(() => naEkranu().some((c) => /didn't work/.test(c.tekst)), 40); }
  pisi('the live site', [...new Set(naEkranu().map((c) => c.tekst).filter(Boolean))].join(' | ').slice(0, 330));
  slika('ziva');
} catch (e) {
  console.log('PAO', String(e.message ?? e).slice(0, 400));
  try { slika('pao'); } catch { /* the phone is gone */ }
}
console.log(sh(`logcat -d | grep -E 'E AndroidRuntime|FATAL|${PAKET}.*Exception' | tail -20 || true`).slice(0, 3000));
process.exit(0);
