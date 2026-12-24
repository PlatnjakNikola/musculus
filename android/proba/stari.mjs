import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { cekaj, PAKET, pisi, sh, slikaj, uAppu, uStranici, vjerujLocalhostu } from './alati.mjs';

/**
 * Every Android app ever published (their APKs are in git), each on a phone that has used the site from before: does it
 * learn that it's old? First the site as it was then, with its service worker, then this build in its place, the way a
 * deploy reaches a phone. Then the live site from the icon.
 */
const API = process.argv[2];
const posluzi = (sto) => fetch(`http://127.0.0.1:4199/__posluzi?${sto}`);

const STANJE = `(async () => ({ url: location.href, od: document.referrer, samostalno: matchMedia('(display-mode: standalone)').matches, prozor: document.querySelector('.nova-verzija h1')?.textContent ?? null,
  skripta: [...document.scripts].map((x) => x.src.split('/').pop()).filter(Boolean).join(' '), pamti: localStorage.getItem('musculus-apk'), dozvola: globalThis.Notification?.permission, instalirano: await navigator.getInstalledRelatedApps?.().catch(String) }))()`;
const slika = slikaj(`${API}-s`);
const zatvori = () => { sh('input keyevent 3'); sh('sleep 3; am force-stop com.android.chrome; am force-stop ' + PAKET); };
const otvori = async (adresa) => { uAppu(adresa); await cekaj(11_000); };

vjerujLocalhostu();
for (const { verzija, commit } of JSON.parse(readFileSync('/tmp/stari/popis.json', 'utf8'))) {
  try {
    sh('pm clear com.android.chrome'); sh(`pm uninstall ${PAKET} || true`);
    execSync(`adb install /tmp/stari/${commit}.apk`, { timeout: 120_000 });
    await posluzi('staro');
    await otvori('http://localhost:4199/');
    pisi(`${verzija}, the site from before`, await uStranici(STANJE));
    await cekaj(8000);
    zatvori();
    await posluzi('novo');
    await otvori('http://localhost:4199/');
    pisi(`${verzija}, first opening after a deploy`, await uStranici(STANJE));
    slika(`${verzija}-prvo`);
    zatvori();
    await otvori('http://localhost:4199/');
    pisi(`${verzija}, second opening`, await uStranici(STANJE));
    zatvori();
    sh(`monkey -p ${PAKET} -c android.intent.category.LAUNCHER 1 > /dev/null 2>&1`); await cekaj(15_000);
    pisi(`${verzija}, the live site from the icon`, await uStranici(STANJE));
    slika(`${verzija}-ikona`);
    zatvori();
  } catch (e) { console.log('PAO', verzija, String(e.message ?? e).slice(0, 300)); }
}
process.exit(0);
