import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

/**
 * From the app people have (the APK on the live site) to the one in public/, the way a person does it: the old app opens,
 * says it's time to update, a finger taps through the download and Android's own windows, and the new one asks nothing.
 * Talks to Chrome directly: Playwright would catch the download itself.
 */
const API = process.argv[2];
const STARI = process.argv[3];
const PAKET = 'hr.platnjak.musculus';
const sh = (x) => execSync(`adb shell ${JSON.stringify(x)}`, { encoding: 'utf8', timeout: 60_000 }).trim();
const cekaj = (ms) => new Promise((r) => setTimeout(r, ms));
let n = 0;
const slika = (ime) => { n++; execSync(`adb exec-out screencap -p > out/${API}-n${String(n).padStart(2, '0')}-${ime}.png`, { timeout: 60_000 }); };
const verzija = () => /versionCode=(\d+)/.exec(sh(`dumpsys package ${PAKET} | grep versionCode || true`))?.[1] ?? null;
const pisi = (x, y) => console.log(`${x}: ${typeof y === 'string' ? y : JSON.stringify(y)}`);

/** Runs something in the page the app shows. */
async function uStranici(izraz) {
  let s, stranice = [];
  // Chrome takes its time to start on an emulator.
  for (let i = 0; i < 25 && !s; i++) {
    if (i) await cekaj(2000);
    try {
      execSync('adb forward tcp:9334 localabstract:chrome_devtools_remote');
      stranice = await (await fetch('http://127.0.0.1:9334/json')).json();
      s = stranice.find((x) => x.type === 'page' && /^https?:/.test(x.url));
    } catch { /* not up yet */ }
  }
  if (!s) return { stranice: stranice.map((x) => x.url) };
  const ws = new WebSocket(s.webSocketDebuggerUrl);
  await new Promise((da, ne) => { ws.onopen = da; ws.onerror = () => ne(new Error('no socket')); });
  const odgovor = await new Promise((da) => {
    ws.onmessage = (m) => { const j = JSON.parse(m.data); if (j.id === 1) da(j.result); };
    ws.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression: izraz, returnByValue: true } }));
  });
  ws.close();
  return odgovor.result?.value;
}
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
/** What Android and Chrome show, as a list of texts with where to tap them. The page itself is left out: it says "Update" and "Open" too. */
function naEkranu() {
  // Gone first: when the dump fails, an old picture of the screen would be read again.
  sh('rm -f /sdcard/e.xml; uiautomator dump /sdcard/e.xml > /dev/null 2>&1 || true');
  const x = sh('cat /sdcard/e.xml 2>/dev/null || true');
  const popis = [], put = [];
  for (const [oznaka] of x.matchAll(/<node [^>]*>|<\/node>/g)) {
    if (oznaka === '</node>') { put.pop(); continue; }
    const a = (k) => new RegExp(` ${k}="([^"]*)"`).exec(oznaka)?.[1] ?? '';
    const stranica = put.at(-1) || a('class').endsWith('WebView');
    if (!oznaka.endsWith('/>')) put.push(stranica);
    const g = /\[(\d+),(\d+)\]\[(\d+),(\d+)\]/.exec(a('bounds'));
    if (!stranica) popis.push({ tekst: a('text') || a('content-desc'), klasa: a('class').split('.').pop(), paket: a('package'), prekidac: a('checkable') === 'true', odabrano: a('checked') === 'true', x: (Number(g?.[1]) + Number(g?.[3])) / 2, y: (Number(g?.[2]) + Number(g?.[4])) / 2 });
  }
  return popis;
}
const naVrhu = () => sh('dumpsys activity activities | grep topResumedActivity 2>/dev/null | head -1 || true').replace(/.*u0 /, '').replace(/ t\d+.*/, '');
const dodirni = async (c) => { sh(`input tap ${Math.round(c.x)} ${Math.round(c.y)}`); await cekaj(2500); };
const otvori = async (adresa) => {
  sh('am force-stop com.android.chrome'); sh(`am force-stop ${PAKET}`);
  sh(`am start -n ${PAKET}/com.google.androidbrowserhelper.trusted.LauncherActivity -a android.intent.action.VIEW -d '${adresa}'`);
  await cekaj(9000);
};

try {
  sh('settings put global hide_error_dialogs 1');
  // A phone with nothing in Chrome yet: the walk before this one left a workout running, and that puts the update off.
  sh('pm clear com.android.chrome');
  sh('pm grant com.android.chrome android.permission.POST_NOTIFICATIONS || true');
  sh(`pm uninstall ${PAKET} || true`);
  execSync(`adb install ${STARI}`, { timeout: 120_000 });
  const stara = verzija();
  pisi('installed first', stara);
  // This build of the site stands in for the live one, so Chrome is told to trust the app with it.
  sh(`echo 'chrome --disable-fre --no-first-run --no-default-browser-check --disable-digital-asset-link-verification-for-url="http://localhost:4199"' > /data/local/tmp/chrome-command-line`);
  sh('am set-debug-app --persistent com.android.chrome');
  sIkone();
  pisi('address bar, old app', await bezTrake());
  await otvori('http://localhost:4199/');
  pisi('old app opened', await uStranici(STANJE));
  await cekaj(3000);
  // The emulator's own launcher hangs at times; its message is not the app's.
  for (let i = 0; i < 3; i++) { const c = naEkranu().find((x) => /^(Close app|Wait)$/.test(x.tekst)); if (!c) break; await dodirni(c); }
  slika('stari-app');

  const gumb = await uStranici(`(() => { const b = document.querySelector('.nova-verzija a.gumb')?.getBoundingClientRect(); return b && { x: b.x + b.width / 2, y: b.y + b.height / 2, h: innerHeight, dpr: devicePixelRatio }; })()`);
  if (!gumb) throw new Error('the old app did not ask for an update');
  const H = Number(/x(\d+)/.exec(sh('wm size'))[1]);
  await dodirni({ x: gumb.x * gumb.dpr, y: H - Math.round(24 * 2.625) - (gumb.h - gumb.y) * gumb.dpr });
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
