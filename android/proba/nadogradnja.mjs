import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { cekaj, dodirni, dodirniUStranici, naEkranu, naVrhu, PAKET, pisi, sh, slikaj, uAppu, uStranici, verzija, vjerujLocalhostu } from './alati.mjs';

/**
 * From the app people have (the APK on the live site) to the one in public/, the way a person does it: the old app opens,
 * says it's time to update, a finger taps through the download and Android's own windows, and the new one asks nothing.
 */
const API = process.argv[2];
const STARI = process.argv[3];
const slika = slikaj(`${API}-${process.argv[4] ?? 'n'}`);
const STANJE = `({ url: location.href, app: document.referrer, samostalno: matchMedia('(display-mode: standalone)').matches,
  prozor: document.querySelector('.nova-verzija h1')?.textContent ?? null, naslov: document.querySelector('h1')?.textContent ?? null })`;

/** Chrome's address bar must go away once it has checked that the app and the site belong together; how long that takes. */
async function bezTrake() {
  const od = Date.now();
  for (;;) {
    const m = await uStranici('({ put: location.href, h: innerHeight, sve: screen.height })').catch(() => null);
    const s = Math.round((Date.now() - od) / 1000);
    if (m?.put?.includes('vercel') && m.sve - m.h < 90) return `gone after ${s} s`;
    if (s > 60) return `STILL THERE after ${s} s: ${JSON.stringify(m)}`;
    await cekaj(700);
  }
}
const sIkone = () => sh(`monkey -p ${PAKET} -c android.intent.category.LAUNCHER 1 > /dev/null 2>&1`);
const otvori = async (adresa) => {
  sh('am force-stop com.android.chrome'); sh(`am force-stop ${PAKET}`);
  uAppu(adresa);
  await cekaj(9000);
};

try {
  // A phone with nothing in Chrome yet: the walk before this one left a workout running, and that puts the update off.
  sh('pm clear com.android.chrome');
  // Right after booting Android passes the news about that on with a delay, and then takes from Chrome the files it has:
  // a download from a moment ago would be gone from its list, which happens to nobody outside this walk.
  try { execSync('adb shell am wait-for-broadcast-idle', { timeout: 240_000, stdio: 'ignore' }); } catch { pisi('broadcasts', 'still going after 4 minutes'); }
  sh('pm grant com.android.chrome android.permission.POST_NOTIFICATIONS || true');
  sh(`pm uninstall ${PAKET} || true`);
  execSync(`adb install ${STARI}`, { timeout: 120_000 });
  const stara = verzija();
  pisi('installed first', stara);
  vjerujLocalhostu();
  sIkone();
  pisi('address bar, old app', await bezTrake());
  await otvori('http://localhost:4199/');
  pisi('old app opened', await uStranici(STANJE));
  await cekaj(3000);
  // The emulator's own launcher hangs at times; its message is not the app's.
  for (let i = 0; i < 3; i++) { const c = naEkranu().find((x) => /^(Close app|Wait)$/.test(x.tekst)); if (!c) break; await dodirni(c); }
  slika('stari-app');

  if (!(await dodirniUStranici('.nova-verzija a.gumb'))) throw new Error('the old app did not ask for an update');
  await cekaj(500);
  slika('preuzima');
  sh('logcat -c || true');

  // Whatever Android asks on the way, as long as it isn't installed.
  let zadnje = '', prazno = 0;
  for (let i = 0; i < 20 && verzija() === stara; i++) {
    const e = naEkranu();
    const opis = [...new Set(e.filter((c) => c.tekst && c.paket !== 'com.android.systemui').map((c) => c.tekst))].join(' | ').slice(0, 400);
    if (opis !== zadnje) { pisi(`screen ${i} (${naVrhu()})`, opis); slika(`korak-${i}`); zadnje = opis; }
    const izvan = e.filter((c) => c.paket !== 'com.android.systemui' || /^Musculus/.test(c.tekst));
    const nadji = (r) => izvan.find((c) => r.test(c.tekst));
    const izvor = izvan.some((c) => /^(Allow from this source|Install unknown apps)$/i.test(c.tekst));
    const cilj = nadji(/^(Close app|Wait)$/) ?? (izvor ? izvan.find((c) => c.prekidac && !c.odabrano) ?? 'natrag' : null) ?? nadji(/^(Update|Install)$/i)
      ?? nadji(/^(Download anyway|Update anyway|Install anyway|Install without scanning|Got it)$/i) ?? (naVrhu().includes('chrome') ? null : nadji(/^Settings$/i)) ?? nadji(/^(Open|Continue|Allow)$/i) ?? nadji(/^Musculus.*\.apk$/);
    if (!cilj && ++prazno % 3 === 0) { pisi('nothing to tap', 'the notifications'); sh('cmd statusbar expand-notifications'); await cekaj(2500); continue; }
    if (cilj === 'natrag') { pisi('tap', 'back'); sh('input keyevent 4'); await cekaj(2500); }
    else if (cilj) { pisi('tap', cilj.tekst || cilj.klasa); await dodirni(cilj); await cekaj(5000); }
    else await cekaj(4000);
  }
  await cekaj(2500);
  slika('instalirano');
  if (verzija() === stara) pisi('files', sh('ls -l /sdcard/Download; content query --uri content://media/external/downloads --projection _display_name:owner_package_name:is_trashed 2>&1 | tail -4 || true'));
  if (verzija() === stara) console.log(sh(`logcat -d | grep -E 'START u0|cr_Down|ActivityNotFound' | tail -15 || true`).split('\n').map((x) => x.slice(0, 260)).join('\n'));
  pisi('installed now', verzija());
  const kraj = naEkranu();
  pisi('after installing', [...new Set(kraj.map((c) => c.tekst).filter(Boolean))].join(' | ').slice(0, 300));

  // "Open" on Android's last window, or the icon: the new app, on the live site.
  const otvoriGumb = kraj.find((c) => /^open$/i.test(c.tekst) && c.paket.includes('installer'));
  if (otvoriGumb) await dodirni(otvoriGumb); else sIkone();
  pisi('address bar, new app', await bezTrake());
  await cekaj(4000);
  slika('nakon-open');
  pisi('new app opened', await uStranici(STANJE).catch((e) => e.message));
  // From the icon while it's already open: must not go back to the old page.
  sh('input keyevent 3'); await cekaj(1500);
  sIkone(); await cekaj(7000);
  pisi('address bar, from the icon', await bezTrake()); await cekaj(1500);
  slika('s-ikone');
  pisi('from the icon', await uStranici(STANJE).catch((e) => e.message));
  await otvori(`http://localhost:4199/?apk=${/NAJNOVIJI_APK = (\d+)/.exec(readFileSync('src/lib/apk.ts', 'utf8'))[1]}`);
  slika('novi-app');
  pisi('new app, this build', await uStranici(STANJE));
  // Put in the background, as a person would: then Chrome has written down what the app said.
  sh('input keyevent 3'); await cekaj(8000);
  await otvori('http://localhost:4199/liga');
  pisi('new app from a notification', await uStranici(STANJE));
} catch (e) {
  console.log('PAO', String(e.message ?? e).slice(0, 400));
  try { slika('pao'); } catch { /* the phone is gone */ }
}
process.exit(0);
