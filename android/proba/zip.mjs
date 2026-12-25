import { execSync } from 'node:child_process';
import { cekaj, dodirni, dodirniUStranici, naEkranu, naVrhu, PAKET, pisi, sh, slikaj, uAppu, uStranici, verzija, vjerujLocalhostu } from './alati.mjs';

/**
 * The other way to update, for a phone that won't open the downloaded APK: the same file in a ZIP. The old app offers it, it
 * has to arrive as a ZIP with the APK inside, and that APK has to go over the old app without losing it.
 */
const slika = slikaj(`${process.argv[2]}-z`);
const DOWNLOADS = '/sdcard/Download';
const opisi = (e) => [...new Set(e.filter((c) => c.tekst && c.paket !== 'com.android.systemui').map((c) => c.tekst))].join(' | ').slice(0, 330);

try {
  sh('pm clear com.android.chrome');
  sh(`pm uninstall ${PAKET} || true; rm -f ${DOWNLOADS}/Musculus*`);
  execSync(`adb install ${process.argv[3]}`, { timeout: 120_000 });
  const stara = verzija();
  pisi('installed first', stara);
  vjerujLocalhostu();
  // An app that doesn't update itself, whatever its real number is: only the browser can bring it the new one.
  uAppu('http://localhost:4199/?apk=5');
  await cekaj(12_000);
  for (let i = 0; i < 3; i++) { const c = naEkranu().find((x) => /^(Close app|Wait)$/.test(x.tekst)); if (!c) break; await dodirni(c); }
  const ZIP = '.nova-verzija a[href="/Musculus.zip"]';
  if (!(await dodirniUStranici(ZIP))) throw new Error('no ZIP on the update screen');
  await cekaj(6000);
  slika('preuzeto');
  pisi('the screen says', await uStranici(`document.querySelector('.nova-verzija')?.innerText.replace(/\\n+/g, ' | ')`));
  pisi('files', sh(`ls -l ${DOWNLOADS} | tail -4`));

  // By hand, in Android's own Files. It opens a ZIP like a folder and won't install from inside it: the APK has to be
  // held and taken out first. Google's Files (Pixel, Nothing, Motorola…) offers Extract as soon as the ZIP is tapped.
  const DATOTEKA = /^Musculus.*\.apk$/;
  const ekran = async (ime) => {
    let e = naEkranu();
    // An empty answer is a phone still busy drawing; the emulator's own launcher hangs at times and covers everything.
    for (let i = 0; i < 4; i++) {
      const smeta = e.find((c) => /^(Close app|Wait)$/.test(c.tekst));
      if (smeta) await dodirni(smeta); else if (e.length) break; else await cekaj(3000);
      e = naEkranu();
    }
    pisi(`${ime} (${naVrhu()})`, opisi(e)); slika(ime);
    return (r) => e.find((c) => r.test(c.tekst) && c.paket !== 'com.android.systemui');
  };
  const otvoriPreuzeto = async () => { sh('am start -a android.intent.action.VIEW_DOWNLOADS'); await cekaj(5000); };
  await otvoriPreuzeto();
  const zip = (await ekran('downloads'))(/^Musculus.*\.zip$/);
  if (zip) await dodirni(zip);
  await cekaj(3000);
  const uZipu = (await ekran('u-zipu'))(DATOTEKA);
  if (uZipu) sh(`input swipe ${Math.round(uZipu.x)} ${Math.round(uZipu.y)} ${Math.round(uZipu.x)} ${Math.round(uZipu.y)} 1500`);
  await cekaj(2500);
  let nadji = await ekran('drzi');
  if (!nadji(/^Extract/i) && nadji(/^More options$/)) { await dodirni(nadji(/^More options$/)); nadji = await ekran('izbornik'); }
  if (nadji(/^Extract/i)) { await dodirni(nadji(/^Extract/i)); await cekaj(3000); nadji = await ekran('kamo'); }
  if (nadji(/^Extract$/i)) { await dodirni(nadji(/^Extract$/i)); await cekaj(5000); await ekran('raspakirano'); }
  pisi('files', sh(`ls -l ${DOWNLOADS} | tail -4`));
  sh('am force-stop com.google.android.documentsui || true');
  await otvoriPreuzeto();
  for (let i = 0, zadnje = ''; i < 10 && verzija() === stara; i++) {
    const e = naEkranu();
    if (opisi(e) !== zadnje) { zadnje = opisi(e); pisi(`screen ${i} (${naVrhu()})`, zadnje); slika(`korak-${i}`); }
    const gdje = (r) => e.find((c) => r.test(c.tekst) && c.paket !== 'com.android.systemui');
    const izvor = e.some((c) => /^(Allow from this source|Install unknown apps)$/i.test(c.tekst));
    const cilj = gdje(/^(Close app|Wait)$/) ?? (izvor ? e.find((c) => c.prekidac && !c.odabrano) ?? 'natrag' : null) ?? gdje(/^(Update|Install|Settings|Update anyway|Install without scanning)$/i) ?? gdje(DATOTEKA);
    if (cilj === 'natrag') { sh('input keyevent 4'); await cekaj(2500); }
    else if (cilj) { pisi('tap', cilj.tekst || cilj.klasa); await dodirni(cilj); await cekaj(3000); }
    else await cekaj(3000);
  }
  pisi('installed from Files', verzija());

  // The same without any app in between: what Chrome saved holds an APK that goes over the old one.
  if (verzija() === stara) {
    sh(`rm -rf /data/local/tmp/z; mkdir /data/local/tmp/z; cp ${DOWNLOADS}/Musculus-*.zip /data/local/tmp/z/z.zip; cd /data/local/tmp/z && unzip -q z.zip && rm z.zip`);
    pisi('over the old one', sh('cd /data/local/tmp/z && ls && pm install -r /data/local/tmp/z/*.apk'));
  }
  pisi('installed now', verzija());
} catch (e) {
  console.log('PAO', String(e.message ?? e).slice(0, 400));
  try { slika('pao'); } catch { /* the phone is gone */ }
}
process.exit(0);
