import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { azurirajProfil, napraviKopiju, obrisiSve, oznaciKopiju, uvezi, vratiKopiju } from '../../akcije';
import { Cipovi, Poruka, Prekidac } from '../../components/Cipovi';
import { DrziGumb } from '../../components/DrziGumb';
import { Ikona } from '../../components/Ikona';
import { useStanje } from '../../kontekst';
import { vrsteDatoteka } from '../../lib/android';
import { izveziCsv, uveziCsv, type RezultatUvoza } from '../../lib/csv';
import { procitajTekst, spremiDatoteku } from '../../lib/datoteka';
import { lokalnoVrijeme, mn, OCJENA_NAZIV } from '../../lib/format';
import { imeKopije, procitajKopiju, type Kopija } from '../../lib/kopija';
import { najdulje } from '../../lib/najdulje';
import { zapisiObavijesti } from '../../lib/obavijesti';
import { ucitajOblak, useRacun } from '../../lib/racun';
import { dokument, KONTAKT, NAJMANJE_GODINA } from '../../lib/pristanak';
import { postaviSlanjeGresaka, saljeGreske } from '../../lib/greske';
import { odgovori, useOdgovor } from '../../lib/statistika';
import { danasKljuc, formatDatum } from '../../lib/vrijeme';
import { odrezi } from '../../lib/tekst';
import type { Jedinica, Tema, Trening } from '../../types';
import { jezik, JEZICI, prevedi } from '../../lib/jezik';
import { odaberiJezik } from '../../lib/ucitajJezik';
import { prevediRedak } from '../../lib/jezikJsx';

export const TEME: [Tema, string][] = [['auto', prevedi('Same as phone')], ['svijetla', prevedi('Light#theme')], ['tamna', prevedi('Dark')]];

export function PostavkeOsobe() {
  const { p } = useStanje();
  const [ime, setIme] = useState(p.profil.ime);
  const [godina, setGodina] = useState(String(p.profil.godinaRodjenja));
  const [visina, setVisina] = useState(String(p.profil.visina));
  const [poruka, setPoruka] = useState<string | null>(null);
  async function spremi() {
    const g = Number(godina);
    const v = Number(visina);
    const ok = g > new Date().getFullYear() - 100 && new Date().getFullYear() - g >= NAJMANJE_GODINA && v >= 120 && v <= 230;
    if (!ok) { setPoruka(prevedi('Check your year of birth and height. Musculus is for people aged {0} and over.', NAJMANJE_GODINA)); return; }
    await azurirajProfil({ ime: ime.trim(), godinaRodjenja: g, visina: v });
    setPoruka(prevedi('Saved.'));
  }
  return (
    <section className="kartica">
      <label className="polje"><span>{prevedi('Name')}</span><input autoComplete="off" value={ime} onChange={(e) => setIme(odrezi(e.target.value, 30))} /></label>
      <div className="mreza2">
        <label className="polje"><span>{prevedi('Year of birth')}</span><input autoComplete="off" inputMode="numeric" value={godina} onChange={(e) => setGodina(e.target.value.replace(/\D/g, '').slice(0, 4))} /></label>
        <label className="polje"><span>{prevedi('Height (cm)')}</span><input autoComplete="off" inputMode="numeric" value={visina} onChange={(e) => setVisina(e.target.value.replace(/\D/g, '').slice(0, 3))} /></label>
      </div>
      <Poruka tekst={poruka} />
      <button type="button" className="gumb glavni" onClick={spremi}>{prevedi('Save')}</button>
      <span className="sporedno mali">{prevedi('Log your weight on Progress, under Body.')}</span>
    </section>
  );
}

/** Picking one loads the app again in it. */
export function PostavkeJezika() {
  return <Cipovi oznaka={prevedi('Language')} opcije={JEZICI} vrijednost={jezik} onChange={(j) => { if (j !== jezik) void odaberiJezik(j); }} />;
}

export function PostavkeIzgleda() {
  const { p } = useStanje();
  const prof = p.profil;
  return (
    <>
      <section className="kartica">
        <h3 aria-level={2}>{prevedi('Theme')}</h3>
        <Cipovi oznaka={prevedi('Theme')} opcije={TEME} vrijednost={prof.tema} onChange={(tema) => azurirajProfil({ tema })} />
      </section>
      <section className="kartica">
        <Prekidac naziv={prevedi('Sound when rest ends')} opis={prevedi('Two beeps')} vrijednost={prof.zvukOdmora !== false} onChange={(da) => azurirajProfil({ zvukOdmora: da })} />
        <Prekidac naziv={prevedi('Vibration')} opis={prevedi('Under the keys, for a finished set, the end of a rest and a new rank')} vrijednost={prof.vibracija !== false} onChange={(da) => azurirajProfil({ vibracija: da })} />
        <Prekidac naziv={prevedi('Quote of the day')} opis={prevedi('The first time you open the app each day')} vrijednost={prof.citatDana !== false} onChange={(da) => azurirajProfil({ citatDana: da })} />
        <Prekidac naziv={prevedi('Hide bodyweight')} opis={prevedi('••• on the Body tab')} vrijednost={prof.sakrijKilazu} onChange={(da) => azurirajProfil({ sakrijKilazu: da })} />
      </section>
    </>
  );
}

export function PostavkeKopije() {
  const { p } = useStanje();
  const racun = useRacun();
  const datoteka = useRef<HTMLInputElement>(null);
  const [kopija, setKopija] = useState<Kopija | null>(null);
  const [poruka, setPoruka] = useState<string | null>(null);

  async function kopiraj() {
    if (await spremiDatoteku(await napraviKopiju(), imeKopije())) {
      await oznaciKopiju();
      setPoruka(prevedi('Backup created. Keep a copy off your phone, in Drive or in an email.'));
    }
  }
  async function ucitaj(f: File) {
    try {
      setKopija(procitajKopiju(await f.text()));
      setPoruka(null);
    } catch (e) {
      setKopija(null);
      setPoruka((e as Error).message);
    }
  }
  return (
    <section className="kartica">
      <span className="sporedno">{prevedi('{0} Photos aren\'t in it.', racun.email
        ? prevedi('Your account already keeps a copy in the cloud. This one is for you to keep.')
        : prevedi('Your data is only on this phone. Keep this file and it brings everything back on a new one.'))}</span>
      <span className="sporedno mali">{p.profil.zadnjaKopija ? prevedi('Last backup: {0}', formatDatum(new Date(p.profil.zadnjaKopija))) : prevedi('No backup yet.')}</span>
      <button type="button" className="gumb glavni" onClick={kopiraj}>{prevedi('Create backup')}</button>
      <button type="button" className="gumb" onClick={() => datoteka.current?.click()}>{prevedi('Restore from backup')}</button>
      <input ref={datoteka} type="file" accept={vrsteDatoteka('.json,application/json')} hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) ucitaj(f); e.target.value = ''; }} />
      {kopija && (
        <div className="stup" style={{ gap: 8 }}>
          <span style={{ fontSize: '.875rem' }}>
            {prevedi('Backup from {0}: {1}. It replaces everything that\'s on this device now.{2}', formatDatum(new Date(kopija.napravljena)), mn((kopija.podaci.treninzi as Trening[]).filter((t) => t.zavrseno).length, 'workout'), racun.email ? prevedi(' Workouts from another phone on your account stay.') : '')}
          </span>
          <div className="red">
            <button type="button" className="gumb opasan" style={{ flex: 1 }} onClick={async () => { await vratiKopiju(kopija); location.assign('/'); }}>{prevedi('Restore backup')}</button>
            <button type="button" className="gumb" onClick={() => setKopija(null)}>{prevedi('Cancel')}</button>
          </div>
        </div>
      )}
      <Poruka tekst={poruka} />
    </section>
  );
}

const bezDatuma = (r: RezultatUvoza) => (r.bezDatuma ? prevedi(' Left out: {0} with a date that can\'t be read.', mn(r.bezDatuma, 'set')) : '');

export function PostavkeUvoza() {
  const { p } = useStanje();
  const [jedinica, setJedinica] = useState<Jedinica>(p.profil.jedinica ?? 'kg');
  // The file's own text: the unit can be picked after the file, and then it's read again.
  const [tekst, setTekst] = useState<string | null>(null);
  const uvoz = useMemo(() => (tekst === null ? null : uveziCsv(tekst, jedinica)), [tekst, jedinica]);
  const [uvozim, setUvozim] = useState(false);
  const [poruka, setPoruka] = useState<string | null>(null);
  const datoteka = useRef<HTMLInputElement>(null);

  async function ucitaj(f: File) {
    setPoruka(null);
    const t = await procitajTekst(f);
    const r = uveziCsv(t, jedinica);
    const dobar = !!r?.treninzi.length;
    setTekst(dobar ? t : null);
    if (!dobar) setPoruka(r?.bezDatuma ? prevedi('The dates in this {0} file can\'t be read. Set {1} to English and export again.', r.izvor, r.izvor) : prevedi('This doesn\'t look like a Hevy or Strong export.'));
  }
  function izvezi() {
    const redovi = p.treninzi.flatMap((t) => p.serije.filter((s) => s.treningId === t.id).sort((a, b) => a.id! - b.id!).map((s) => ({
      datum: lokalnoVrijeme(t.datum), trening: t.danNaziv, vjezba: p.vjezbe.get(s.vjezbaId)?.naziv ?? s.vjezbaId,
      serija: s.redni, kg: s.kg, ponavljanja: s.ponavljanja, sekunde: s.sekunde, zagrijavanje: s.zagrijavanje, ocjena: s.ocjena && OCJENA_NAZIV[s.ocjena], metara: s.metara
    })));
    spremiDatoteku(new Blob([izveziCsv(redovi)], { type: 'text/csv' }), `musculus-${danasKljuc()}.csv`);
  }
  return (
    <>
      <section className="kartica">
        <h3 aria-level={2}>{prevedi('Bring in Hevy or Strong')}</h3>
        <span className="sporedno">{prevedi('Your whole history from a CSV file: in that app, Settings → Export data.')}</span>
        <Cipovi oznaka={prevedi('Unit in the file')} opcije={[['kg', prevedi('File in kg')], ['lbs', prevedi('File in lbs')]]} vrijednost={jedinica} onChange={setJedinica} />
        <Poruka tekst={poruka} />
        <input ref={datoteka} data-datoteka="csv" type="file" accept={vrsteDatoteka('.csv,text/csv')} hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) ucitaj(f); e.target.value = ''; }} />
        {uvoz ? (
          <div className="stup" style={{ gap: 8 }}>
            <span style={{ fontSize: '.875rem' }}>{uvoz.izvor}: {mn(uvoz.treninzi.length, 'workout')}, {mn(uvoz.treninzi.reduce((a, t) => a + t.serije.length, 0), 'set')}{uvoz.jedinica && prevedi(', weights in {0}', uvoz.jedinica)}.{bezDatuma(uvoz)}</span>
            <div className="red">
              <button type="button" className="gumb glavni" style={{ flex: 1 }} disabled={uvozim} onClick={async () => {
                setUvozim(true);
                const r = await uvezi(uvoz);
                setUvozim(false);
                setTekst(null);
                setPoruka(prevedi('Imported: {0}, {1}.{2}{3}{4}', mn(r.treninga, 'workout'), mn(r.serija, 'set'), r.preskoceno ? prevedi(' Skipped because they already exist: {0}.', r.preskoceno) : '', bezDatuma(uvoz), r.nepoznate.length ? prevedi(' Added as custom exercises: {0}{1}.', r.nepoznate.slice(0, 6).join(', '), r.nepoznate.length > 6 ? '…' : '') : ''));
              }}>{prevedi('Import')}</button>
              <button type="button" className="gumb" onClick={() => setTekst(null)}>{prevedi('Cancel')}</button>
            </div>
          </div>
        ) : (
          <button type="button" className="gumb" onClick={() => datoteka.current?.click()}><Ikona ime="uvoz" velicina={18} />{prevedi('Choose CSV')}</button>
        )}
      </section>
      <section className="kartica">
        <h3 aria-level={2}>{prevedi('Table for Excel')}</h3>
        <span className="sporedno">{prevedi('All your sets, one per row, in kg.')}</span>
        <button type="button" className="gumb" disabled={p.treninzi.length === 0} onClick={izvezi}>{prevedi('Export CSV')}</button>
      </section>
    </>
  );
}

export function PostavkePrivatnosti() {
  const statistika = useOdgovor();
  const [greske, setGreske] = useState(saljeGreske);
  const stranice = [['/about', prevedi('About Musculus')], [dokument('terms'), prevedi('Terms of use')], [dokument('privacy'), prevedi('Privacy policy')], [dokument('cookies'), prevedi('Cookies and storage')], ['/licences.html', prevedi('Licences')], ['/delete-account.html', prevedi('Deleting your account')]];
  return (
    <>
      <section className="kartica">
        <h3 aria-level={2}>{prevedi('Your data')}</h3>
        <span className="sporedno">{prevedi('What you enter stays on this phone. If you sign in, a copy is also kept in the cloud, and in the app only your account can open it. No ads and nothing that follows you. A backup file can be read by whoever has it.')}</span>
        <Prekidac naziv={prevedi('Count opened screens')} opis={prevedi('Which kinds of screens get opened, without your name or anything from your workouts.')} vrijednost={statistika === 'da'} onChange={odgovori} />
        <Prekidac naziv={prevedi('Count errors')} opis={prevedi('When something breaks: what the error says and on which screen. Not who you are or what you entered.')} vrijednost={greske} onChange={(da) => { postaviSlanjeGresaka(da); setGreske(da); }} />
      </section>
      <section className="kartica">
        <h3 aria-level={2}>{prevedi('Your health')}</h3>
        <span className="sporedno">{prevedi('Plans, weights and ranks are general advice worked out from what you enter, not medical advice. Stop if something hurts, and see a doctor about pain, an injury or an illness.')}</span>
      </section>
      <ul className="popis kartica postavke-popis">
        {stranice.map(([put, naziv]) => (
          <li key={put}><a href={put} className="popis-red postavka"><span className="postavka-naziv">{naziv}</span><Ikona ime="strelica" velicina={16} /></a></li>
        ))}
      </ul>
      <p className="sporedno mali">{prevediRedak('Questions, or something wrong in the league? {0}', <a href={`mailto:${KONTAKT}`}>{KONTAKT}</a>)}</p>
    </>
  );
}

export function PostavkeBrisanja() {
  const racun = useRacun();
  const [nespremljeno, setNespremljeno] = useState(false);
  const [radi, setRadi] = useState(false);
  const [greska, setGreska] = useState(false);
  const [pokusaj, setPokusaj] = useState(0);
  /** One that was held to the end can't be held again, so every try gets a new button. */
  const ponovno = () => { setPokusaj((n) => n + 1); setRadi(false); };
  async function obrisi() {
    setRadi(true);
    setGreska(false);
    try {
      if (racun.email) {
        const oblak = await najdulje(8000, ucitajOblak()).catch(() => null);
        // Without a connection the last workouts are only here.
        const uRacunu = nespremljeno || (oblak ? await najdulje(10_000, oblak.sveSpremljeno()).catch(() => false) : !racun.promjena && !racun.sukob);
        if (!uRacunu) { setNespremljeno(true); ponovno(); return; }
        // Signed out first, so starting over here never replaces the cloud copy; signing in again brings it back. The
        // server may not hear of it, and then this phone changes the address its messages come to on the next start.
        if (!oblak || !(await najdulje(8000, oblak.odjavi()).then(() => true, () => false))) zapisiObavijesti({ novaAdresa: true });
      }
      await obrisiSve();
      location.assign('/');
    } catch {
      setGreska(true);
      ponovno();
    }
  }
  return (
    <div className="stup" style={{ gap: 12 }}>
      <span>{prevedi('Deletes your profile and all workouts, measurements and badges from this device. This can\'t be undone.{0}', racun.email ? prevedi(' You are signed out here first; the cloud copy stays.') : '')}</span>
      {racun.email && <span className="sporedno mali">{prevediRedak('To delete the account and the cloud copy too, do that first under <0>Account</0>', (x) => <Link to="/postavke/racun" className="poveznica">{x}</Link>)}.</span>}
      {nespremljeno && <span role="alert" style={{ color: 'var(--danger)' }}>{prevedi('Your latest changes aren\'t in your account yet. Try again when you\'re online, or delete them for good.')}</span>}
      {greska && <span role="alert" style={{ color: 'var(--danger)' }}>{prevedi('Nothing was deleted. Close the app, open it again and try once more.')}</span>}
      {radi ? <button type="button" className="gumb opasan" disabled>{prevedi('Deleting…')}</button>
        : <DrziGumb key={pokusaj} onPotvrdi={() => void obrisi()}>{nespremljeno ? prevedi('Hold to delete them too') : prevedi('Hold to delete all data')}</DrziGumb>}
    </div>
  );
}
