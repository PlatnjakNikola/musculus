import { _android, chromium } from 'playwright-core';
import { execSync } from 'node:child_process';

/** Walks through the app on a real Android and says what it measured; the pictures show the whole screen of the phone. */
const API = process.argv[2];
const ADRESA = 'http://localhost:4199';
const sh = (x) => execSync(`adb shell ${JSON.stringify(x)}`, { encoding: 'utf8', timeout: 60_000 }).trim();
const cekaj = (ms) => new Promise((r) => setTimeout(r, ms));
let n = 0;
const slika = async (ime) => {
  n++;
  const f = `out/${API}-${String(n).padStart(2, '0')}-${ime}.png`;
  execSync(`adb exec-out screencap -p > ${f}`, { timeout: 60_000 });
};
const korak = async (ime, f) => {
  try { const r = await f(); console.log(`OK    ${ime}${r === undefined ? '' : `: ${JSON.stringify(r)}`}`); return r; }
  catch (e) { console.log(`PAO   ${ime}: ${String(e.message ?? e).split('\n').slice(0, 3).join(' | ')}`); await slika(`pao-${ime.replace(/\W+/g, '-').slice(0, 30)}`).catch(() => {}); return undefined; }
};

console.log('Android', sh('getprop ro.build.version.release'), 'Chrome', sh('dumpsys package com.android.chrome | grep versionName | head -1'), 'size', sh('wm size'), sh('wm density'));
// The two newest have a heavy system picture for a machine without a graphics card: calmer screens there.
if (Number(API) >= 35) sh('settings put global animator_duration_scale 0');
sh('svc power stayon true');
// The emulator's own launcher sometimes hangs, and its message would cover the app.
sh('settings put global hide_error_dialogs 1');
sh('pm grant com.android.chrome android.permission.POST_NOTIFICATIONS || true');
const [uredaj] = await _android.devices();
uredaj.setDefaultTimeout(60_000);
await uredaj.shell('am force-stop com.android.chrome');
const greske = [];
let kontekst, p;
/** Chrome with the app's page. Changing the system's font or theme starts it anew, so it's opened again after that. */
const otvoriChrome = async () => {
  kontekst = await uredaj.launchBrowser({ viewport: null, colorScheme: null, args: ['--disable-fre', '--no-first-run', '--no-default-browser-check', '--disable-notifications-prompt'] });
  p = kontekst.pages()[0] ?? await kontekst.newPage();
  p.setDefaultTimeout(45_000);
  p.on('pageerror', (e) => greske.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error') greske.push(m.text().slice(0, 200)); });
  await kontekst.addInitScript(() => { try { const d = new Date(); localStorage.setItem('citat-dana', `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`); } catch {} });
};
const iznova = async (...naredbe) => { await kontekst.close().catch(() => {}); for (const n of naredbe) sh(n); await cekaj(2500); await otvoriChrome(); };
await otvoriChrome();

const gumb = (ime) => p.getByRole('button', { name: ime, ...(typeof ime === 'string' ? { exact: true } : {}) }).first();
/** Where the page puts something, in the phone's pixels, for a real finger. The page ends above the gesture bar (24 dp). */
const tocka = async (loc) => {
  await loc.scrollIntoViewIfNeeded().catch(() => {});
  const b = await loc.boundingBox();
  const m = await p.evaluate(() => ({ dpr: devicePixelRatio, h: innerHeight, vt: visualViewport.offsetTop }));
  const [, H] = /(\d+)x(\d+)/.exec(sh('wm size').split('\n').at(-1)).slice(1).map(Number);
  const vrh = H - Math.round(24 * 2.625) - m.h * m.dpr;
  return { x: Math.round((b.x + b.width / 2) * m.dpr), y: Math.round(vrh + (b.y - m.vt + b.height / 2) * m.dpr) };
};
const prstom = async (loc) => { const t = await tocka(loc); sh(`input tap ${t.x} ${t.y}`); await cekaj(700); };
const natrag = async () => { sh('input keyevent 4'); await cekaj(900); };
const tipkovnica = () => /mInputShown=true/.test(sh('dumpsys input_method | grep mInputShown || true'));
/** Anything wider than the screen, and whether the page or anything in it moved sideways. */
const uStranu = () => p.evaluate(() => {
  const w = document.documentElement.clientWidth;
  const pomaknuto = [...document.querySelectorAll('*')].filter((e) => e.scrollLeft > 0 && !e.closest('.klizni')).map((e) => e.className || e.tagName);
  return { prozor: scrollX, vv: Math.round(visualViewport.offsetLeft), sirina: w, sadrzaj: document.documentElement.scrollWidth, pomaknuto };
});
const povuciLijevo = async () => { const [W, H] = /(\d+)x(\d+)/.exec(sh('wm size').split('\n').at(-1)).slice(1).map(Number); sh(`input swipe ${Math.round(W * 0.8)} ${Math.round(H * 0.5)} ${Math.round(W * 0.2)} ${Math.round(H * 0.5)} 250`); await cekaj(500); };

await korak('otvori', async () => { await p.goto(ADRESA, { timeout: 90_000 }); await cekaj(3500); await slika('pocetna'); return p.evaluate(() => ({ ua: navigator.userAgent.slice(-60), w: innerWidth, h: innerHeight, dpr: devicePixelRatio, staro: !document.getElementById('staro')?.hidden && !!document.getElementById('staro') })); });
const radi = await korak('app se pokrenuo', async () => { await gumb('Start').waitFor(); return true; });
if (radi) {
  await korak('prva pitanja', async () => {
    await gumb('Start').click(); await cekaj(1500); await slika('nakon-starta'); await gumb('Male').click();
    await prstom(p.getByLabel('Year of birth'));
    await cekaj(1200);
    const vidi = tipkovnica();
    await slika('tipkovnica-godina');
    sh('input text 1990');
    await cekaj(400);
    if ((await p.getByLabel('Year of birth').inputValue()) !== '1990') await p.getByLabel('Year of birth').fill('1990');
    await p.getByLabel('Height (cm)').fill('180'); await p.getByLabel(/Bodyweight/).fill('85');
    await p.evaluate(() => document.activeElement?.blur()); await cekaj(900);
    await gumb('Next').click();
    for (const r of ['Muscle', 'Full body, 3 days', '45 minutes']) { await p.getByRole(r === 'Muscle' ? 'checkbox' : 'radio', { name: r }).click(); await gumb('Next').click(); }
    await p.getByRole('checkbox', { name: /At the gym/ }).click(); await gumb('Next').click();
    await p.getByRole('radio', { name: 'Two years' }).click(); await gumb('Next').click();
    await slika('pitanje');
    await p.getByRole('radio', { name: /^By feel/ }).click();
    // Back in the questions goes one question back, never out of the app. Chrome before 126 can't be asked for that.
    let jos = 'old Chrome';
    if (await p.evaluate(() => 'CloseWatcher' in window)) {
      await natrag();
      jos = await p.getByRole('radio', { name: 'Two years' }).isVisible();
      if (jos) await gumb('Next').click();
    }
    await p.getByRole('radio', { name: /^By feel/ }).click(); await gumb('Next').click();
    await gumb('Build my plan').click(); await gumb('Any day (no fixed days)').click(); await gumb('Save and start').click(); await gumb("Let's go").click();
    return { tipkovnicaDosla: vidi, natragVracaPitanje: jos };
  });
  for (const [ime, put] of [['danas', '/'], ['napredak', '/napredak'], ['povijest', '/povijest'], ['liga', '/liga'], ['profil', '/profil'], ['postavke', '/postavke'], ['plan', '/plan'], ['programi', '/programi'], ['vjezba', '/vjezba/bench'], ['vjezbe', '/vjezbe'], ['figura-kabel', '/vjezba/lat_pull'], ['figura-sprijeda', '/vjezba/letenje_kabel']]) {
    await korak(`ekran ${ime}`, async () => {
      await p.goto(ADRESA + put); await cekaj(1500);
      await slika(ime);
      await povuciLijevo();
      const s = await uStranu();
      if (s.prozor || s.vv || s.pomaknuto.length) await slika(`${ime}-POMAKNUTO`);
      return s;
    });
  }
  /** Until the page has stopped scrolling: a slow machine rolls on for a while after the finger. */
  const mirno = async () => { let y = -1, isto = 0; for (let i = 0; i < 40 && isto < 4; i++) { await cekaj(250); const n = await visina(); isto = n === y ? isto + 1 : 0; y = n; } };
  /** How long until something is so, in ms. */
  const dokNije = async (uvjet, najvise = 20_000) => { const t = Date.now(); while (Date.now() - t < najvise) { if (await uvjet()) return Date.now() - t; await cekaj(150); } return `nije ni za ${najvise} ms`; };
  const imaCrteza = (loc) => loc.evaluate((e) => !!e.width && e.getContext('2d').getImageData(0, 0, e.width, e.height).data.some((x, i) => i % 4 === 3 && x));
  const povuciGore = async (puta = 1) => { const [W, H] = /(\d+)x(\d+)/.exec(sh('wm size').split('\n').at(-1)).slice(1).map(Number); for (let i = 0; i < puta; i++) sh(`input swipe ${W >> 1} ${Math.round(H * 0.75)} ${W >> 1} ${Math.round(H * 0.25)} 180`); await mirno(); };
  const visina = () => p.evaluate(() => Math.round(Math.max(scrollY, document.getElementById('root').scrollTop)));
  await korak('popis vjezbi: prstom do vjezbe i natrag na isto mjesto', async () => {
    await p.goto(ADRESA + '/profil'); await cekaj(1200);
    await prstom(p.getByRole('link', { name: /^All exercises/ })); await cekaj(1500); await slika('popis');
    const prveSlicice = await dokNije(() => p.evaluate(() => { const c = [...document.querySelectorAll('.slicica canvas')].slice(0, 4); return c.length === 4 && c.every((e) => e.getContext('2d').getImageData(0, 0, e.width, e.height).data.some((x) => x)); }));
    await povuciGore(6); const prije = await visina(); await slika('popis-nize');
    const nacrtano = await dokNije(() => p.evaluate(() => [...document.querySelectorAll('.slicica canvas')].filter((e) => { const r = e.getBoundingClientRect(); return r.top > 60 && r.bottom < innerHeight - 90; }).every((e) => e.getContext('2d').getImageData(0, 0, e.width, e.height).data.some((x) => x))));
    const red = p.locator('.vjezba-red'), k = await red.evaluateAll((l) => l.findIndex((e) => e.getBoundingClientRect().top > innerHeight * 0.35)), naziv = await red.nth(k).locator('strong').innerText();
    await prstom(red.nth(k)); await cekaj(1500); await slika('popis-vjezba');
    const otvoreno = await p.getByRole('heading', { level: 1 }).innerText();
    await natrag(); await mirno(); await slika('popis-natrag');
    return { naziv, otvoreno, prije, poslije: await visina(), prveSlicice, nacrtanoZa: nacrtano };
  });
  await korak('trazilica pravom tipkovnicom', async () => {
    await p.goto(ADRESA + '/vjezbe'); await cekaj(1200);
    await prstom(p.getByLabel('Search exercises')); await cekaj(900); sh('input text cable%srow'); await cekaj(1200); await slika('popis-trazi');
    const r = { nadjeno: await p.locator('main [role=status]').innerText(), upisano: await p.getByLabel('Search exercises').inputValue() };
    if (tipkovnica()) await natrag();
    return { ...r, ostao: await p.evaluate(() => location.pathname + location.search) };
  });
  await korak('slike vjezbe: pocetak i kraj, sa svih strana, iste i nakon povratka iz pozadine', async () => {
    await p.goto(ADRESA + '/vjezba/cucanj'); const c = p.locator('.polozaji canvas'), prviCrtez = await dokNije(async () => (await c.count()) === 2 && (await imaCrteza(c.nth(0))) && (await imaCrteza(c.nth(1)))); await cekaj(500); await slika('slike-bok');
    const otisak = () => c.evaluateAll((l) => l.map((e) => { const d = e.getContext('2d').getImageData(0, 0, e.width, e.height).data; let h = 0; for (let i = 0; i < d.length; i += 97) h = (h * 31 + d[i]) | 0; return h; }).join());
    const a = await otisak(); sh('input keyevent 3'); await cekaj(2500); sh('monkey -p com.android.chrome -c android.intent.category.LAUNCHER 1'); await cekaj(3000); const b = await otisak(); await slika('slike-povratak');
    await prstom(p.getByRole('button', { name: 'Front view' })); await cekaj(500); await slika('slike-sprijeda');
    return { prviCrtez, isteNakonPozadine: a === b, druge: a !== (await otisak()) };
  });
  await korak('dugi pritisak na karticu dolje', async () => {
    await p.goto(ADRESA); await cekaj(1200);
    const t = await tocka(p.getByRole('link', { name: 'Progress' }));
    sh(`input swipe ${t.x} ${t.y} ${t.x} ${t.y} 1200`); await cekaj(700);
    await slika('dugi-pritisak');
    return p.evaluate(() => ({ put: location.pathname, oznaceno: String(getSelection()) }));
  });
  await korak('dodir i drzanje na tekstu', async () => {
    await p.goto(ADRESA); await cekaj(1000);
    const t = await tocka(p.getByRole('heading', { level: 1 }).first());
    sh(`input swipe ${t.x} ${t.y} ${t.x} ${t.y} 1200`); await cekaj(900);
    await slika('drzanje-tekst');
    return p.evaluate(() => String(getSelection()));
  });
  await korak('trening', async () => {
    await p.goto(ADRESA); await cekaj(800);
    await gumb('Start workout').click(); await gumb("Let's go").click(); await p.waitForURL('**/trening'); await cekaj(700);
    await slika('zagrijavanje');
    await gumb('Skip warm-up').click(); await cekaj(800);
    const ok = gumb('Okay'); await ok.waitFor({ timeout: 8000 }).catch(() => {});
    if (await ok.isVisible()) await ok.click();
    const zag = p.getByRole('dialog', { name: /warm-up sets$/i });
    await zag.waitFor({ timeout: 8000 }).catch(() => {});
    if (await zag.isVisible()) { await zag.getByRole('checkbox').check(); await zag.getByRole('button', { name: 'Start the workout' }).click(); }
    const sk = gumb('Skip warm-up sets'); await cekaj(500); if (await sk.isVisible()) await sk.click();
    await cekaj(700); await slika('trening');
    return p.evaluate(() => ({ root: document.getElementById('root').scrollHeight - document.getElementById('root').clientHeight }));
  });
  const nasaTipka = (t) => prstom(p.getByRole('group', { name: 'Number pad' }).getByRole('button', { name: t, exact: true }));
  await korak('upis serije nasom tipkovnicom', async () => {
    const kg = p.getByLabel(/^Weight/), rep = p.getByLabel('Reps', { exact: true }), tipke = p.getByRole('group', { name: 'Number pad' });
    await prstom(kg); await cekaj(1200);
    const sustavova = tipkovnica();
    await slika('tipke-kg');
    for (const t of ['4', '2', '.', '5']) await nasaTipka(t);
    const upisano = await kg.inputValue();
    await nasaTipka('Next'); await nasaTipka('8'); await slika('tipke-reps');
    const vidljivo = await p.evaluate(() => { const r = document.activeElement.getBoundingClientRect(), d = document.querySelector('.dno').getBoundingClientRect(); return { redDno: Math.round(r.bottom), tipkeVrh: Math.round(d.top), prozor: innerHeight, dno: Math.round(d.bottom) }; });
    // Back puts the pad away and stays in the workout. Chrome before 126 can't be asked for that.
    let natragZatvara = 'old Chrome';
    if (await p.evaluate(() => 'CloseWatcher' in window)) { await natrag(); natragZatvara = !(await tipke.isVisible()); }
    // Tapped with the pad open, a button under the table does its own thing although the page moves as the pad goes.
    await prstom(rep); await prstom(gumb('Swap')); const zamjena = await p.getByRole('dialog').isVisible(); await slika('tipke-pa-swap');
    await p.keyboard.press('Escape'); await cekaj(600);
    return { sustavova, upisano, ponavljanja: await rep.inputValue(), vidljivo, natragZatvara, zamjena, put: await p.evaluate(() => location.pathname) };
  });
  await korak('prozor i natrag', async () => {
    await p.getByRole('button', { name: 'More for this exercise' }).click(); await cekaj(700); await slika('prozor-vise');
    const moze = await p.evaluate(() => 'CloseWatcher' in window);
    if (moze) await natrag(); else await p.keyboard.press('Escape');
    await cekaj(500);
    const zatvoren = !(await p.getByRole('dialog').isVisible());
    return { sistemskiNatrag: moze, zatvoren, put: await p.evaluate(() => location.pathname), tipkovnicaDigla: tipkovnica() };
  });
  await korak('spremi seriju i odmor', async () => {
    if (!(await p.getByLabel(/^Weight/).inputValue())) await p.getByLabel(/^Weight/).fill('42,5');
    if (!(await p.getByLabel('Reps', { exact: true }).inputValue())) await p.getByLabel('Reps', { exact: true }).fill('8');
    // From the number pad on to the rating, which takes its place and saves the set.
    await prstom(p.getByLabel('Reps', { exact: true })); await cekaj(500);
    await nasaTipka('Next'); await cekaj(700); await slika('ocjena');
    const tipkeOtisle = !(await p.getByRole('group', { name: 'Number pad' }).isVisible());
    await prstom(gumb('Just right')); await cekaj(900); await slika('odmor');
    const spremljeno = await p.locator('tr.gotova, tr.rekord').count(), ocjena = await p.getByRole('button', { name: 'Rating of set 1: just right' }).count();
    if (spremljeno !== 1 || ocjena !== 1) throw new Error(`saved ${spremljeno}, rated ${ocjena}`);
    await prstom(gumb('Skip')); await cekaj(700); await slika('ocjena-spremna');
    return { tipkeOtisle, spremljeno, ocjenaCeka: await p.locator('.ocjena').isVisible() };
  });
  await korak('druga vjezba s popisa, prstom', async () => {
    const red = p.locator('button.vj-red:not(.gotova)', { has: p.locator('.tocke') }).nth(1), ime = await red.locator('strong').innerText();
    await prstom(red); await cekaj(1200); await slika('druga-vjezba');
    const r = await p.evaluate(() => { const o = document.querySelector('.vj-otvorena').getBoundingClientRect(); return { vrh: Math.round(o.top), glava: Math.round(document.querySelector('.trening-glava').getBoundingClientRect().bottom), prozor: innerHeight }; });
    return { trazeno: ime, otvoreno: await p.locator('.vj-otvorena h1').innerText(), ...r };
  });
  await korak('prozor poslije tipkanja nema okvir', async () => {
    await p.getByRole('button', { name: 'More for this exercise' }).click(); await cekaj(700);
    const o = await p.evaluate(() => getComputedStyle(document.querySelector('.sheet')).outlineStyle); await p.keyboard.press('Escape'); await cekaj(500); return o;
  });
  await korak('kako se radi, usred treninga', async () => {
    await p.getByRole('button', { name: 'More for this exercise' }).click(); await cekaj(600);
    await p.getByRole('dialog').getByRole('button', { name: /How to do it/ }).click(); await cekaj(1800); await slika('trening-kako');
    const r = { figura: await p.locator('[role=dialog] .polozaji canvas').count(), stranica: await uStranu() };
    await p.keyboard.press('Escape'); await cekaj(600); return r;
  });
  await korak('app ubijen usred treninga pa otvoren', async () => {
    await natrag(); const put = await p.evaluate(() => location.pathname);
    await p.goto(ADRESA); await cekaj(1200); await slika('danas-usred-treninga');
    return { natragVodiNa: put };
  });
  await korak('veliki sistemski tekst', async () => {
    await iznova('settings put system font_scale 1.3');
    const r = [];
    for (const [ime, put] of [['danas', '/'], ['trening', '/trening'], ['napredak', '/napredak'], ['liga', '/liga'], ['plan', '/plan']]) {
      await p.goto(ADRESA + put); await cekaj(1300); await slika(`veliki-tekst-${ime}`);
      r.push({ ime, ...(await p.evaluate(() => ({ w: innerWidth, dpr: +devicePixelRatio.toFixed(2), sw: document.documentElement.scrollWidth, font: getComputedStyle(document.querySelector('h1') ?? document.body).fontSize }))) });
    }
    await iznova('settings put system font_scale 1.0');
    return r;
  });
  await korak('tamni nacin sustava', async () => { await iznova('cmd uimode night yes'); await p.goto(ADRESA); await cekaj(1500); await slika('tamno'); const t = await p.evaluate(() => document.documentElement.dataset.theme); await iznova('cmd uimode night no'); await p.goto(ADRESA + '/trening'); await cekaj(1500); return t; });
  await korak('polozeno', async () => { sh('settings put system accelerometer_rotation 0; settings put system user_rotation 1'); await cekaj(2500); await slika('polozeno'); const r = await uStranu(); sh('settings put system user_rotation 0'); await cekaj(1500); return r; });
  await korak('kraj treninga otvara sazetak', async () => {
    await p.goto(ADRESA + '/trening'); await cekaj(1500);
    const preskoci = gumb('Skip'); if (await preskoci.isVisible()) await preskoci.click();
    await gumb('Finish').click(); await cekaj(700); await slika('zavrsi');
    const istezanje = gumb('Skip stretching'); if (await istezanje.isVisible()) await istezanje.click();
    await prstom(gumb('Finish and see points')); await cekaj(3500); await slika('kraj');
    const put = await p.evaluate(() => location.pathname);
    for (let i = 0; i < 3 && await gumb('Continue').isVisible(); i++) { await gumb('Continue').click(); await cekaj(1500); }
    await slika('sazetak');
    return { put, sazetak: await p.getByRole('heading', { name: 'Workout done' }).isVisible() };
  });
  console.log('GRESKE U KONZOLI', JSON.stringify([...new Set(greske)].slice(0, 12)));
}
await korak('zatvori Chrome', async () => { await kontekst.close(); });

// The installed app, on the live site.
if (Number(API) >= 33) {
  await korak('APK', async () => {
    execSync('adb install -r public/Musculus.apk', { timeout: 120_000 });
    sh('pm grant hr.platnjak.musculus android.permission.POST_NOTIFICATIONS || true');
    // Chrome's own welcome, which a phone in use is long past.
    sh('echo "chrome --disable-fre --no-first-run --no-default-browser-check" > /data/local/tmp/chrome-command-line; am set-debug-app --persistent com.android.chrome; am force-stop com.android.chrome');
    sh('monkey -p hr.platnjak.musculus -c android.intent.category.LAUNCHER 1');
    await cekaj(2500); await slika('apk-pokretanje');
    await cekaj(12_000); await slika('apk');
    execSync('adb forward tcp:9333 localabstract:chrome_devtools_remote');
    const b = await chromium.connectOverCDP('http://127.0.0.1:9333', { timeout: 30_000 });
    const s = b.contexts().flatMap((c) => c.pages()).find((x) => x.url().includes('musculus'));
    const r = s ? await s.evaluate(async () => ({ instalirano: await navigator.getInstalledRelatedApps?.().catch((e) => String(e)), referrer: document.referrer, url: location.href, w: innerWidth, h: innerHeight, sve: screen.height, standalone: matchMedia('(display-mode: standalone)').matches, app: document.documentElement.className })) : 'nema stranice';
    if (s) {
      // From what the live site keeps on this phone: nothing yet, so only the row for the version is looked at after the first questions.
      r.grafickaCrta = await s.evaluate(() => { const c = document.createElement('canvas'); c.width = c.height = 300; const g = c.getContext('2d'); g.arc(150, 150, 120, 0, 7); g.fill(); return g.getImageData(150, 150, 1, 1).data[3]; });
    }
    await b.close();
    return r;
  });
  await korak('APK natrag', async () => { sh('input keyevent 4'); await cekaj(1500); await slika('apk-natrag'); return sh('dumpsys activity activities | grep -m1 topResumedActivity || true').slice(0, 160); });
}
await uredaj.close().catch(() => {});
process.exit(0);
