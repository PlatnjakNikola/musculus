import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

/**
 * Every Android app ever published (their APKs are in git), each on a phone that has used the site from before: does it
 * learn that it's old? First the site as it was then, with its service worker, then this build in its place, the way a
 * deploy reaches a phone. Then the live site from the icon.
 */
const API = process.argv[2];
const PAKET = 'hr.platnjak.musculus';
const sh = (x) => execSync(`adb shell ${JSON.stringify(x)}`, { encoding: 'utf8', timeout: 60_000 }).trim();
const cekaj = (ms) => new Promise((r) => setTimeout(r, ms));
const pisi = (x, y) => console.log(`${x}: ${typeof y === 'string' ? y : JSON.stringify(y)}`);
const posluzi = (sto) => fetch(`http://127.0.0.1:4199/__posluzi?${sto}`);

async function uStranici(izraz) {
  let s;
  for (let i = 0; i < 25 && !s; i++) {
    if (i) await cekaj(2000);
    try {
      execSync('adb forward tcp:9334 localabstract:chrome_devtools_remote');
      s = (await (await fetch('http://127.0.0.1:9334/json')).json()).find((x) => x.type === 'page' && /^https?:/.test(x.url));
    } catch { /* not up yet */ }
  }
  if (!s) return 'no page';
  const ws = new WebSocket(s.webSocketDebuggerUrl);
  await new Promise((da, ne) => { ws.onopen = da; ws.onerror = () => ne(new Error('no socket')); });
  const odgovor = await new Promise((da) => {
    ws.onmessage = (m) => { const j = JSON.parse(m.data); if (j.id === 1) da(j.result); };
    ws.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression: izraz, returnByValue: true, awaitPromise: true } }));
  });
  ws.close();
  return odgovor.result?.value;
}
const STANJE = `(async () => ({ url: location.href, od: document.referrer, samostalno: matchMedia('(display-mode: standalone)').matches, prozor: document.querySelector('.nova-verzija h1')?.textContent ?? null,
  skripta: [...document.scripts].map((x) => x.src.split('/').pop()).filter(Boolean).join(' '), pamti: localStorage.getItem('musculus-apk'), dozvola: globalThis.Notification?.permission, instalirano: await navigator.getInstalledRelatedApps?.().catch(String) }))()`;
let n = 0;
const slika = (ime) => { n++; execSync(`adb exec-out screencap -p > out/${API}-s${String(n).padStart(2, '0')}-${ime}.png`, { timeout: 60_000 }); };
const zatvori = () => { sh('input keyevent 3'); sh('sleep 3; am force-stop com.android.chrome; am force-stop ' + PAKET); };
const otvori = async (adresa) => { sh(`am start -n ${PAKET}/com.google.androidbrowserhelper.trusted.LauncherActivity -a android.intent.action.VIEW -d '${adresa}'`); await cekaj(11_000); };

sh('settings put global hide_error_dialogs 1');
sh(`echo 'chrome --disable-fre --no-first-run --no-default-browser-check --disable-digital-asset-link-verification-for-url="http://localhost:4199"' > /data/local/tmp/chrome-command-line`);
sh('am set-debug-app --persistent com.android.chrome');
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
