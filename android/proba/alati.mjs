import { execSync } from 'node:child_process';

/** What the walks through the installed app share (nadogradnja, stari, azuriranje). */
export const PAKET = 'hr.platnjak.musculus';
export const sh = (x) => execSync(`adb shell ${JSON.stringify(x)}`, { encoding: 'utf8', timeout: 60_000 }).trim();
export const cekaj = (ms) => new Promise((r) => setTimeout(r, ms));
export const pisi = (x, y) => console.log(`${x}: ${typeof y === 'string' ? y : JSON.stringify(y)}`);
export const verzija = () => /versionCode=(\d+)/.exec(sh(`dumpsys package ${PAKET} | grep versionCode || true`))?.[1] ?? null;
/** Pictures of the screen, numbered in the order they were taken. */
export const slikaj = (ispred) => { let n = 0; return (ime) => { n++; execSync(`adb exec-out screencap -p > out/${ispred}${String(n).padStart(2, '0')}-${ime}.png`, { timeout: 60_000 }); }; };

/** Runs something in the page the app shows. Talks to Chrome directly: Playwright would catch a download itself. */
export async function uStranici(izraz) {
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
    ws.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression: izraz, returnByValue: true, awaitPromise: true } }));
  });
  ws.close();
  return odgovor.result?.value;
}

/** What Android and Chrome show, as a list of texts with where to tap them. The page itself is left out: it says "Update" and "Open" too. */
export function naEkranu() {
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
export const naVrhu = () => sh('dumpsys activity activities | grep -E "topResumedActivity|mResumedActivity" 2>/dev/null | head -1 || true').replace(/.*u0 /, '').replace(/ t\d+.*/, '');
export const dodirni = async (c) => { sh(`input tap ${Math.round(c.x)} ${Math.round(c.y)}`); await cekaj(2500); };

/** Taps a button of the page with a finger, not with a script: a link out of the page needs a real tap. */
export async function dodirniUStranici(izbor) {
  const g = await uStranici(`(() => { const b = document.querySelector(${JSON.stringify(izbor)})?.getBoundingClientRect(); return b && { x: b.x + b.width / 2, y: b.y + b.height / 2, h: innerHeight, dpr: devicePixelRatio }; })()`);
  if (!g?.x) return false;
  const H = Number(/x(\d+)/.exec(sh('wm size'))[1]);
  await dodirni({ x: g.x * g.dpr, y: H - Math.round(24 * 2.625) - (g.h - g.y) * g.dpr });
  return true;
}
/** Opens an address in the app, as a link or a notification does. */
export const uAppu = (adresa) => sh(`am start -n ${PAKET}/com.google.androidbrowserhelper.trusted.LauncherActivity -a android.intent.action.VIEW -d '${adresa}'`);
/** This build of the site stands in for the live one, so Chrome is told to trust the app with it. */
export function vjerujLocalhostu() {
  sh('settings put global hide_error_dialogs 1');
  sh(`echo 'chrome --disable-fre --no-first-run --no-default-browser-check --disable-digital-asset-link-verification-for-url="http://localhost:4199"' > /data/local/tmp/chrome-command-line`);
  sh('am set-debug-app --persistent com.android.chrome');
}
