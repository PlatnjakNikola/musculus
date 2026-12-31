import { readFileSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { APK_VERZIJA, apkStranice, NAJNOVIJI_APK, stanjeApka, starijaVerzija } from './apk';

const korijen = (put: string) => new URL(`../../${put}`, import.meta.url);

/** One file out of a zip, found through the directory at its end. */
function izZipa(zip: Buffer, ime: string): Buffer {
  const kraj = zip.lastIndexOf(Buffer.from('PK\x05\x06', 'latin1'));
  let p = zip.readUInt32LE(kraj + 16);
  for (let i = zip.readUInt16LE(kraj + 10); i > 0; i--) {
    const n = zip.readUInt16LE(p + 28);
    if (zip.toString('utf8', p + 46, p + 46 + n) === ime) {
      const l = zip.readUInt32LE(p + 42);
      const od = l + 30 + zip.readUInt16LE(l + 26) + zip.readUInt16LE(l + 28);
      const sadrzaj = zip.subarray(od, od + zip.readUInt32LE(p + 20));
      return zip.readUInt16LE(p + 10) === 8 ? inflateRawSync(sadrzaj) : sadrzaj;
    }
    p += 46 + n + zip.readUInt16LE(p + 30) + zip.readUInt16LE(p + 32);
  }
  throw new Error(`${ime} is not in the zip`);
}

describe('which shell opened the page', () => {
  const APP = 'android-app://hr.platnjak.musculus/';
  it.each([
    ['the website', '', 'https://www.google.com/', null, null],
    ['the website on a phone that has the app', '', '', '5', null],
    ['another app', '', 'android-app://com.whatsapp/', null, null],
    ['an app with a longer name', '', 'android-app://hr.platnjak.musculus2/', null, null],
    ['a shell from before 1.4', '', APP, null, 4],
    ['a new shell', '?apk=5', APP, null, 5],
    ['updated since the last time', '?apk=6', APP, '5', 6],
    ['a new shell opened from a notification', '', APP, '5', 5],
    ['among other things in the address', '?a=1&apk=7&b=2', APP, null, 7],
    ['junk for a number', '?apk=x', APP, null, 4]
  ])('%s', (_, upit, referrer, zapamceno, ocekivano) => expect(apkStranice(upit, referrer, zapamceno)).toBe(ocekivano));
});

describe('which Android app is on the phone', () => {
  it('compares versions by their numbers, not as text', () => {
    expect(starijaVerzija('1.3', '1.4')).toBe(true);
    expect(starijaVerzija('1.10', '1.9')).toBe(false);
    expect(starijaVerzija('1.4', '1.4')).toBe(false);
    expect(starijaVerzija('1.4', '1.4.1')).toBe(true);
  });
  it.each([
    ['the website, nothing installed', null, null, false, false, { uAppu: false, verzija: null, star: false }],
    ['the website on a phone with an old app', null, '1.3', false, false, { uAppu: false, verzija: '1.3', star: true }],
    ['an old app in a browser that hides who opened the page', null, '1.3', true, true, { uAppu: true, verzija: '1.3', star: true }],
    ['an old app in a browser that hides everything', null, null, true, true, { uAppu: true, verzija: null, star: true, mozda: true }],
    ['the site added to the home screen from the browser', null, null, true, false, { uAppu: false, verzija: null, star: false }],
    ['an old app that Android says nothing about', 4, null, true, true, { uAppu: true, verzija: null, star: true }],
    ['1.4, which says its number', 5, null, true, true, { uAppu: true, verzija: '1.4', star: true }],
    ['1.6, which updates itself', 7, null, true, true, { uAppu: true, verzija: '1.6', star: true, sam: true }],
    ['an old app', 4, '1.2', true, true, { uAppu: true, verzija: '1.2', star: true }],
    ['the new app whose number was forgotten', 4, APK_VERZIJA, true, true, { uAppu: true, verzija: APK_VERZIJA, star: false, sam: true }],
    ['the new app', NAJNOVIJI_APK, null, true, true, { uAppu: true, verzija: APK_VERZIJA, star: false, sam: true }],
    ['the new app, before Android has noticed the update', NAJNOVIJI_APK, '1.3', true, true, { uAppu: true, verzija: APK_VERZIJA, star: false, sam: true }]
  ])('%s', (_, shell, inst, samostalno, nepoznat, ocekivano) => expect(stanjeApka(shell, inst, samostalno, nepoznat)).toEqual({ sam: false, mozda: false, ...ocekivano }));
});

describe('the number is the same everywhere', () => {
  it('in the project the APK is built from', () => {
    const gradle = readFileSync(korijen('android/app/build.gradle'), 'utf8');
    expect(gradle).toContain(`def verzija = ${NAJNOVIJI_APK}\n`);
    expect(gradle).toContain(`versionName '${APK_VERZIJA}'`);
  });
  it('and in what the installed app asks for: a number higher than the file would have it update forever', () => {
    expect(JSON.parse(readFileSync(korijen('public/apk.json'), 'utf8'))).toEqual({ broj: NAJNOVIJI_APK, verzija: APK_VERZIJA });
  });
  it('and in the signed APK people download: an older one there would ask for an update forever', () => {
    const manifest = izZipa(readFileSync(korijen('public/Musculus.apk')), 'AndroidManifest.xml');
    const adresa = `https://musculus-psi.vercel.app/?apk=${NAJNOVIJI_APK}`;
    expect(manifest.includes(Buffer.from(adresa, 'utf16le')) || manifest.includes(adresa)).toBe(true);
  });
  it('and the ZIP holds that same APK, under the name the steps on the screen say', () => {
    const uZipu = izZipa(readFileSync(korijen('public/Musculus.zip')), `Musculus-${APK_VERZIJA}.apk`);
    expect(uZipu.equals(readFileSync(korijen('public/Musculus.apk')))).toBe(true);
  });
  it('and the signed APK names the site in JSON that can be read: without it Chrome never says which version is installed', () => {
    const tekst = izZipa(readFileSync(korijen('public/Musculus.apk')), 'resources.arsc').toString('latin1');
    const izjava = /\[\{[^\0]*delegate_permission[^\0]*\}\]/.exec(tekst)?.[0] ?? '';
    expect(JSON.parse(izjava)).toEqual([{ relation: ['delegate_permission/common.handle_all_urls'], target: { namespace: 'web', site: 'https://musculus-psi.vercel.app' } }]);
  });
});

describe('what the Android app may do on the phone', () => {
  /** Updating itself from the site needs the last five; a version for Google Play has to go without the last two. */
  const DOZVOLE = ['ACCESS_NETWORK_STATE', 'INTERNET', 'POST_NOTIFICATIONS', 'RECEIVE_BOOT_COMPLETED', 'REQUEST_INSTALL_PACKAGES', 'UPDATE_PACKAGES_WITHOUT_USER_ACTION'];
  it('is only what is listed here, in the project and in the finished APK, where a library could have added more', () => {
    const izvor = readFileSync(korijen('android/app/src/main/AndroidManifest.xml'), 'utf8');
    expect([...izvor.matchAll(/<uses-permission android:name="android\.permission\.(\w+)"/g)].map((m) => m[1]).sort()).toEqual(DOZVOLE);
    const apk = izZipa(readFileSync(korijen('public/Musculus.apk')), 'AndroidManifest.xml');
    const tekst = apk.toString('utf16le') + apk.subarray(1).toString('utf16le') + apk.toString('latin1');
    // BIND_JOB_SERVICE is not asked for: it says that only Android itself may start the update check.
    expect([...new Set([...tekst.matchAll(/[\w.]+\.permission\.([A-Z_]+)/g)].map((m) => m[1]))].filter((d) => d !== 'BIND_JOB_SERVICE').sort()).toEqual(DOZVOLE);
  });
});
