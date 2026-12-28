import { useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { azurirajProfil, odbijManjiSplit, zapocniGotovTrening, zapocniOporavak, zapocniTrening } from '../akcije';
import { planIzPrograma, PROGRAMI } from '../lib/programi';
import { pitaj } from '../components/Potvrda';
import { BiracVjezbe } from '../components/BiracVjezbe';
import { Ikona } from '../components/Ikona';
import { BOJA_RANGA, RankIcon } from '../components/RankIcon';
import { useStanje } from '../kontekst';
import { KATEGORIJE_NAZIVI, MJESTA, misicVjezbe } from '../data/vjezbe';
import { CiljRed, kratkoIme } from '../components/CiljDana';
import { CrticeVjezbi, KarticaDana } from '../components/KarticaDana';
import { NagradeDana } from '../components/NagradeDana';
import { ciljeviDana, misiciDana, rijecimaDana, stavkeDana } from '../lib/danas';
import { nagradeDana } from '../lib/nagrade';
import { porukaDana, tjedanRijecima } from '../lib/porukaDana';
import { rekordiUTreningu } from '../lib/analiza';
import { Sheet } from '../components/Sheet';
import { PregledTreninga } from '../components/PregledTreninga';
import { SveSpremno } from '../components/SveSpremno';
import { NAZIV_MISICA } from '../data/vjezbe';
import { mjestoUPlanu, vjezbaUTjednu } from '../lib/faze';
import { TJEDANA_DO_ODMORA } from '../lib/odmor';
import { tjedanIzvjestaja as tjedanZa, tjedniIzvjestaj } from '../lib/izvjestaj';
import { danZaMjesto, splitZaDane } from '../lib/plan';
import { KARDIO_UMJESTO_TRENINGA } from '../lib/rad';
import { dodajDane, nizTjedana, pocetakTjedna } from '../lib/vrijeme';
import { prosjekKilaze } from '../lib/tijelo';
import type { Oprema, PlanVjezba, Trening } from '../types';
import { PitanjeDana } from '../components/DaniTreninga';
import { brojKave, IkonaKave, KavaDana, kljucDana } from '../components/KavaDana';
import { danPlanaZa, imaRaspored, jeDanTreninga, kadaJe, manjeDana, oporavakZa, sljedeciDanTreninga, type Oporavak } from '../lib/raspored';
import { PonudaObavijesti } from '../components/ObavijestiPostavke';
import { mn, opisSerije, trajanje } from '../lib/format';
import { tonaza } from '../lib/jedinice';
import { minutaTreninga, XP } from '../lib/xp';
import { praviTreninzi, serijeGotovih } from '../stanje';
import { usePozivnica } from '../lib/pozivnica';
import { useApk } from '../lib/apk';
import { useRacun } from '../lib/racun';
import { odbijPad, padZaDanas } from '../lib/padRanga';
import { PristanakProzor } from '../components/Pristanak';
import { formatDatum } from '../lib/vrijeme';
import { sljedeciNaziv } from '../lib/rang';

const DANI_DUGO = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export function Danas() {
  const lokacija = useLocation();
  // Right after the first plan is accepted: the setup ends on a small celebration, once.
  const dobrodoslica = (lokacija.state as { dobrodoslica?: boolean } | null)?.dobrodoslica === true;
  const planSpremljen = (lokacija.state as { planSpremljen?: boolean } | null)?.planSpremljen === true;
  const { p, pr } = useStanje();
  const navigate = useNavigate();
  // With fixed training days each weekday has its workout; otherwise the next one in order.
  const brojDana = p.plan?.dani.length ?? 0;
  const danasPlan = danPlanaZa(p.profil, brojDana, new Date());
  // Until another day is picked, Today follows the plan: a workout from the other phone can arrive after the screen opened.
  const [odabranDan, setDan] = useState<number | null>(null);
  const dan = odabranDan !== null && odabranDan < brojDana ? odabranDan : danasPlan ?? pr.sljedeciDan;
  const [biraDan, setBiraDan] = useState(false);
  const [, osvjeziPad] = useState(0);
  const pad = padZaDanas(p, pr);
  const [krece, setKrece] = useState(false);
  // The whole workout in a window: Start opens it, and only its own button starts the clock.
  const [pregled, setPregled] = useState(false);
  // Free workout: start empty and add as you go, or a ready day from the program library.
  const [slobodni, setSlobodni] = useState(false);
  const [izvjestaj, setIzvjestaj] = useState(false);
  const [greskaDijeljenja, setGreskaDijeljenja] = useState(false);
  // The weekly report: this week from Sunday, last week on Monday.
  const danas = new Date();
  const tjedanIzvjestaja = tjedanZa(danas);
  const rep = useMemo(() => (tjedanIzvjestaja ? tjedniIzvjestaj(tjedanIzvjestaja, p.treninzi, p.serije, p.vjezbe, p.xp, prosjekKilaze(p.mjerenja), pr.pauze) : null),
    [tjedanIzvjestaja?.getTime(), p, pr.pauze]);
  const gdje = p.plan && (p.plan.faze?.length || p.plan.dani.some((d) => d.vjezbe.some((v) => v.tjedni))) ? mjestoUPlanu(p.plan, danas, pr.pauze) : null;
  // The week off after eight weeks of training: the workout stays one tap away for anyone who trains anyway.
  const [ipak, setIpak] = useState(false);
  const odmor = pr.odmor.uOdmoru && !p.aktivni && !ipak;
  // After today's workout the screen shows how it went and what's next, not another workout. One tap trains again.
  const [jos, setJos] = useState(false);
  const pravi = useMemo(() => praviTreninzi(p), [p]);
  const jeDanas = (t: Trening) => new Date(t.datum).toDateString() === danas.toDateString();
  // A set and Finish a minute later: it doesn't count, so the day's workout stays offered, with a word on why.
  const prekratak = p.aktivni ? undefined : p.treninzi.find((t) => !t.vrsta && jeDanas(t) && !pravi.includes(t) && p.serije.some((s) => s.treningId === t.id && !s.zagrijavanje));
  const danasnji = !p.aktivni && !jos
    ? pravi.filter(jeDanas)
      .reduce<Trening | undefined>((z, t) => (!z || t.datum > z.datum ? t : z), undefined)
    : undefined;
  const prof = p.profil;
  // Fixed training days: on the others Today is a rest day, with mobility, a walk, or the workout anyway.
  const [ipakDanas, setIpakDanas] = useState(false);
  const odmorPoRasporedu = imaRaspored(prof) && !jeDanTreninga(prof, danas);
  // Or a training day turned into a recovery day: the plan's next workout simply waits.
  const odabranOporavak = prof.danOporavka === kljucDana(danas);
  const danOdmora = (odmorPoRasporedu || odabranOporavak) && !p.aktivni && !ipakDanas;
  const sljedeciDatum = sljedeciDanTreninga(prof, danas);
  const idxSljedeceg = (sljedeciDatum ? danPlanaZa(prof, brojDana, sljedeciDatum) : null) ?? pr.sljedeciDan;
  const sljedeci = p.plan?.dani[idxSljedeceg]?.naziv;
  const kadaSljedeci = sljedeciDatum ? kadaJe(sljedeciDatum, danas) : '';
  const oporavakDanas = p.treninzi.filter((t) => t.vrsta === 'oporavak' && new Date(t.datum).toDateString() === danas.toDateString()).at(-1);
  const [mjesto, setMjesto] = useState<Oprema>(prof.oprema);
  const drugdje = !!prof.drugoMjesto && mjesto === prof.drugoMjesto;
  // The same day with the second place's equipment, so the list below shows what will really be done.
  const planDan = useMemo(() => (drugdje && p.plan ? danZaMjesto(p.plan, dan, prof, p.vlastite, mjesto) : p.plan?.dani[dan]), [drugdje, p.plan, dan, prof, p.vlastite, mjesto]);
  const danasIdx = (new Date().getDay() + 6) % 7;
  // Coffee days: every tap on a rest day's cup is a coffee. The week shows a cup on those days, with how many.
  const kave = new Map<string, number>();
  for (const k of p.profil.kavaDani ?? []) kave.set(k, (kave.get(k) ?? 0) + 1);
  const kavaDanas = kave.get(kljucDana(danas)) ?? 0;
  const [kavaNova, setKavaNova] = useState(false);
  const popijKavu = () => {
    if (kavaDanas === 0) { setKavaNova(true); window.setTimeout(() => setKavaNova(false), 1200); }
    void azurirajProfil({ kavaDani: [...(p.profil.kavaDani ?? []).slice(-199), kljucDana(new Date())] });
  };
  const nazivMjesta = (m: Oprema) => MJESTA.find(([x]) => x === m)?.[1] ?? m;
  const trupDan = p.plan?.trup;
  const trupDanas = p.treninzi.some((t) => t.vrsta === 'trup' && new Date(t.datum).toDateString() === new Date().toDateString());

  // Fewer workouts than the plan's days three weeks in a row: offer the split for the days that really happen.
  const manji = !p.aktivni ? pr.manjiSplit : null;
  const manjiSplit = manji ? splitZaDane(manji.dana) : null;
  const [mijenjaSplit, setMijenjaSplit] = useState(false);
  async function prihvatiManjiSplit() {
    if (!manji || !manjiSplit) return;
    if (p.plan?.uredjen && !(await pitaj({ naslov: `Switch to ${manjiSplit.naziv}?`, tekst: 'Your own changes to the plan are replaced. History and ranks stay.', da: 'Switch' }))) return;
    setMijenjaSplit(true);
    // Fixed days go down with it: the ones left over would be missed workouts in the league.
    const triTjedna = pravi.map((t) => new Date(t.datum)).filter((d) => d >= dodajDane(pocetakTjedna(danas), -21));
    await azurirajProfil({ daniTjedno: manji.dana, ...(imaRaspored(prof) ? { daniTreninga: manjeDana(prof.daniTreninga!, manji.dana, triTjedna) } : {}) }, true, manjiSplit.id);
    setDan(null);
    setMijenjaSplit(false);
  }

  async function kreniSvoje(vjezbaId: string) {
    setKrece(true);
    await zapocniOporavak(vjezbaId);
    navigate('/trening');
  }

  async function kreni(idx: number | 'trup' | Oporavak | null) {
    setKrece(true);
    await zapocniTrening(idx, drugdje && (typeof idx === 'number' || idx === null) ? mjesto : undefined);
    navigate('/trening');
  }

  // This week's version of each exercise (a drop set in this week's wave), as the workout will start it.
  const uTjednu = useMemo(() => planDan?.vjezbe.map((v) => vjezbaUTjednu(v, gdje?.tjedanCiklusa ?? 1, gdje?.faza ?? null)) ?? [], [planDan, gdje?.tjedanCiklusa, gdje?.faza]);
  const ime = (id: string) => (p.vjezbe.has(id) ? kratkoIme(p.vjezbe.get(id)!) : id);
  const procjena = uTjednu.reduce((z, v) => z + (p.vjezbe.get(v.vjezbaId)?.kategorija === 'trup' ? 3 : 8), 14);
  // The muscles, the weights and what today can bring, all from this workout's own exercises.
  const misici = useMemo(() => misiciDana(uTjednu, p.vjezbe), [uTjednu, p.vjezbe]);
  const stavke = useMemo(() => stavkeDana(uTjednu, p), [uTjednu, p]);
  const boss = pr.rangLige.boss;
  const ciljevi = useMemo(() => ciljeviDana({ stavke, kategorije: pr.kategorije, serije: serijeGotovih(p), vjezbe: p.vjezbe, profil: p.profil, kilaza: pr.kilaza, boss }), [stavke, p, pr.kategorije, pr.kilaza, boss]);
  const nagrade = useMemo(() => nagradeDana({
    stavke, velika: { boss: !!boss, cilj: ciljevi.dolje }, koraci: ciljevi.uPopisu, serije: serijeGotovih(p), vjezbe: p.vjezbe, kilaza: pr.kilaza,
    imaZnacke: new Set(p.znacke.map((x) => x.id)), ovajTjedan: pr.ovajTjedan, tjedno: p.profil.daniTjedno, liga: pr.rangLige,
    // As it will stand once this workout is done.
    poslije: { brojTreninga: pravi.length + 1, nizTjedana: nizTjedana([...pravi.map((t) => new Date(t.datum)), new Date()], new Date(), pr.pauze).tjedana }
  }), [stavke, ciljevi, boss, p, pr, pravi]);
  const biljeska = planDan && p.treninzi.filter((x) => x.zavrseno && !x.vrsta && x.danNaziv === planDan.naziv).at(-1)?.biljeska;

  // Everything lives only on this phone, so after a few workouts remind about a backup once a month.
  const danaOdKopije = p.profil.zadnjaKopija ? Math.floor((Date.now() - new Date(p.profil.zadnjaKopija).getTime()) / 864e5) : null;
  const racun = useRacun();
  const apk = useApk();
  const uOblaku = !!racun.email && !racun.prekinuto;
  const pozivnica = usePozivnica();
  const podsjetnikKopije = !uOblaku && p.treninzi.length >= 5 && (danaOdKopije === null || danaOdKopije > 30);

  // The training days of this week that went by without a workout. Only the last one is spoken of, and only while nothing was done since.
  const planirani = (imaRaspored(prof) && prof.daniTreninga) || [];
  const prosao = (i: number) => i < danasIdx && planirani.includes(i) && !pr.daniOvajTjedan.includes(i) && !pr.oporavakOvajTjedan.includes(i)
    && dodajDane(pocetakTjedna(danas), i + 1) > new Date(p.profil.kreirano);
  const zadnjiPlanirani = planirani.filter((i) => i < danasIdx).at(-1);
  const zadnji = pravi.reduce<number | undefined>((z, t) => Math.max(z ?? 0, new Date(t.datum).getTime()), undefined);
  const preostalo = planirani.length ? planirani.filter((i) => i >= danasIdx).length : 7 - danasIdx;
  const poruka = porukaDana({
    stanje: p.aktivni ? 'uTijeku' : danasnji ? 'gotovo' : danOdmora ? (odabranOporavak && !odmorPoRasporedu ? 'oporavak' : 'odmor') : 'trening',
    danas, ukupno: pravi.length, ovajTjedan: pr.ovajTjedan, tjedno: p.profil.daniTjedno,
    danaOdZadnjeg: zadnji === undefined ? undefined : Math.round((new Date(danas).setHours(12, 0, 0, 0) - new Date(zadnji).setHours(12, 0, 0, 0)) / 864e5),
    propusten: zadnjiPlanirani !== undefined && prosao(zadnjiPlanirani) ? DANI_DUGO[zadnjiPlanirani] : undefined,
    rekord: danasnji ? rekordiUTreningu(danasnji.id!, p.serije, p.vjezbe, pr.kilaza).length > 0 : false
  });
  const [koliko, odTjedna] = pr.odmor.uOdmoru ? ['Rest week', ''] : tjedanRijecima(pr.ovajTjedan, p.profil.daniTjedno, preostalo >= p.profil.daniTjedno);

  return (
    <main className="ekran danas-ekran">
      {planSpremljen && <span role="status" className="oznaka red" style={{ gap: 8, color: 'var(--emerald)' }}><Ikona ime="kvacica" velicina={14} />Plan saved</span>}
      {!dobrodoslica && !p.aktivni && <PristanakProzor />}
      {dobrodoslica && <SveSpremno onZatvori={() => navigate('/', { replace: true, state: null })} />}
      {slobodni && (
        <SlobodniTrening mjesto={mjesto} krece={krece} onPrazan={() => { setSlobodni(false); void kreni(null); }}
          onGotov={async (naziv, vjezbe) => { setKrece(true); await zapocniGotovTrening(naziv, vjezbe, drugdje ? mjesto : undefined); navigate('/trening'); }}
          onZatvori={() => setSlobodni(false)} />
      )}

      {pregled && planDan && (
        <PregledTreninga naziv={planDan.naziv} vjezbe={uTjednu} minuta={procjena} katalog={p.vjezbe} krece={krece} misici={misici} biljeska={biljeska}
          onKreni={() => kreni(dan)} onZatvori={() => setPregled(false)} />
      )}

      {biraDan && p.plan && (
        <Sheet naslov="Other day" onZatvori={() => setBiraDan(false)}>
          <ul className="popis" aria-label="Your days">
            {p.plan.dani.map((d, i) => (
              <li key={i}>
                <button type="button" className="popis-red" aria-pressed={i === dan} onClick={() => { setDan(i); setBiraDan(false); }}>
                  <strong style={{ fontWeight: 600 }}>{d.naziv}</strong>{i === dan && <Ikona ime="kvacica" velicina={18} />}
                </button>
              </li>
            ))}
          </ul>
          <ul className="popis" aria-label="Something else">
            <li><button type="button" className="popis-red" disabled={krece} onClick={() => { setBiraDan(false); setSlobodni(true); }}><span>Free workout</span><Ikona ime="strelica" velicina={16} /></button></li>
            <li><button type="button" className="popis-red" disabled={krece} onClick={() => { setBiraDan(false); setIpakDanas(false); void azurirajProfil({ danOporavka: kljucDana(new Date()) }); }}><span>Recovery day</span><Ikona ime="strelica" velicina={16} /></button></li>
          </ul>
        </Sheet>
      )}

      <header className="red razmak" style={{ alignItems: 'flex-end' }}>
        <div className="stup" style={{ gap: 4, minWidth: 0 }}>
          <span className="sporedno">{formatDatum(new Date(), true)}</span>
          <h1 style={{ overflowWrap: 'anywhere' }}>{p.profil.ime ? `Hi, ${p.profil.ime}` : 'Today'}</h1>
        </div>
        <Link to="/napredak" className="red" aria-label={pr.ukupno ? `Strength rank: ${pr.ukupno.naziv}${sljedeciNaziv(pr.ukupno) ? `, ${Math.floor(pr.ukupno.napredak * 100)}% to ${sljedeciNaziv(pr.ukupno)}` : ''}` : 'Strength rank'}
          style={{ flex: 'none', minHeight: 44, padding: '6px 16px 6px 10px', borderRadius: 999, background: 'var(--surface)', border: '1px solid var(--border)', color: pr.ukupno ? BOJA_RANGA[pr.ukupno.rang] : 'var(--text2)', gap: 8 }}>
          {pr.ukupno ? <RankIcon rang={pr.ukupno.rang} size={28} /> : <Ikona ime="rang" />}
          <span className="stup dan-rang">
            <strong>{pr.ukupno?.naziv ?? 'No rank'}</strong>
            {pr.ukupno && <span>{sljedeciNaziv(pr.ukupno) ? `${Math.floor(pr.ukupno.napredak * 100)}% to ${sljedeciNaziv(pr.ukupno)}` : 'The top'}</span>}
          </span>
        </Link>
      </header>

      {/* The week in circles; a tap opens the whole month, with the plan and every workout behind it. */}
      <Link to="/povijest" className="tjedan-dana" aria-label={`History and plan. This week ${pr.odmor.uOdmoru ? 'is your rest week' : `${pr.ovajTjedan} of ${p.profil.daniTjedno} workouts done`}`}>
        <h2 className="sr">This week</h2>
        <div className="tjedan-krugovi">
          {DANI_DUGO.map((d, i) => {
            const gotov = pr.daniOvajTjedan.includes(i);
            const oporavak = !gotov && pr.oporavakOvajTjedan.includes(i);
            const kava = !gotov && !oporavak && (kave.get(kljucDana(dodajDane(pocetakTjedna(danas), i))) ?? 0) > 0;
            const trening = planirani.includes(i), propusten = prosao(i) && !kava;
            const vrsta = gotov ? 'gotov' : oporavak ? 'oporavak' : kava ? 'kava' : propusten ? 'prosao' : trening && i >= danasIdx ? 'plan' : '';
            return (
              <span key={d} className={`tjedan-dan ${vrsta}${i === danasIdx ? ' danas' : ''}${kava && kavaNova && i === danasIdx ? ' kava-nova' : ''}`} role="img"
                aria-label={`${d}: ${gotov ? 'workout done' : oporavak ? 'recovery done' : kava ? 'coffee day' : propusten ? 'no workout done' : trening ? 'training day' : planirani.length ? 'rest day' : ''}`}>
                {gotov || oporavak ? <Ikona ime="kvacica" velicina={18} debljina={3} /> : kava ? <IkonaKave velicina={18} /> : d[0]}
              </span>
            );
          })}
        </div>
        <span className="tjedan-koliko"><strong>{koliko}</strong>{odTjedna}</span>
      </Link>

      {!odmor && <h2 className="dan-poruka">{poruka}</h2>}

      {pozivnica && (
        <Link to="/liga" className="kartica uska red" style={{ flexDirection: 'row', alignItems: 'center', gap: 12, borderColor: 'var(--text)' }}>
          <span className="stup" style={{ gap: 4, flex: 1 }}>
            <strong>You're invited to a league</strong>
            <span className="sporedno mali">{racun.email ? 'Open League to join it.' : 'Sign in on the League tab to join it.'}</span>
          </span>
          <Ikona ime="strelica" velicina={18} />
        </Link>
      )}

      {(racun.sukob || racun.prekinuto) && (
        <Link to="/postavke/racun" className="kartica uska red" style={{ flexDirection: 'row', alignItems: 'center', gap: 12, borderColor: 'var(--reward)' }}>
          <span className="stup" style={{ gap: 4, flex: 1 }}>
            <strong>{racun.sukob ? 'Your account has a question' : 'Backups have stopped'}</strong>
            <span className="sporedno mali">{racun.sukob ? 'There are workouts on this phone from before you signed in. Say what to do with them.' : 'You were signed out. Sign in again to keep backing up.'}</span>
          </span>
          <Ikona ime="strelica" velicina={18} />
        </Link>
      )}

      {prekratak && !danasnji && (
        <Link to={`/povijest/${prekratak.id}`} className="kartica uska red" style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <span className="stup" style={{ gap: 4, flex: 1 }}>
            <strong>Short one saved: {trajanje(Math.max(1, minutaTreninga(prekratak)))}</strong>
            <span className="sporedno mali">Under {XP.minMinuta} minutes, so it earns no XP and your plan stays where it was.</span>
          </span>
          <Ikona ime="strelica" velicina={18} />
        </Link>
      )}

      {p.aktivni ? (
        <UTijeku t={p.aktivni} />
      ) : danasnji ? (
        <DanasGotovo t={danasnji} sljedeci={sljedeci} kada={kadaSljedeci} onJos={() => setJos(true)} />
      ) : odmor ? (
        <section className="danas-mir">
          <h2>Rest week</h2>
          <span className="sporedno">{TJEDANA_DO_ODMORA} weeks of training are done. This week your joints and tendons catch up.</span>
          <span className="sporedno">Training starts again on {formatDatum(dodajDane(pocetakTjedna(danas), 7), true)}. Your streak stays.</span>
          <button type="button" className="tekst-gumb dan-veza" onClick={() => setIpak(true)}>Train anyway</button>
        </section>
      ) : danOdmora ? (
        <DanOdmora odabran={odabranOporavak && !odmorPoRasporedu} kada={kadaSljedeci} naziv={sljedeci} gotov={oporavakDanas} krece={krece} onKreni={kreni} onSvoje={kreniSvoje}
          onIpak={() => {
            if (odabranOporavak) void azurirajProfil({ danOporavka: undefined });
            if (odmorPoRasporedu) { setDan(idxSljedeceg); setIpakDanas(true); }
          }}
          kava={brojKave(kavaDanas)} onKava={popijKavu} />
      ) : planDan ? (
        <>
          <KarticaDana naziv={planDan.naziv} tekst={rijecimaDana(uTjednu, p.vjezbe)} ispod={<>
            <span>{mn(uTjednu.length, 'exercise')}, about {procjena} min</span>
            {pr.odmor.tjedanBloka === TJEDANA_DO_ODMORA && <span>Week {TJEDANA_DO_ODMORA} of {TJEDANA_DO_ODMORA}, next week is your rest week</span>}
            {gdje && <span>Week {gdje.tjedan}{gdje.faza ? `, ${gdje.faza.naziv}${gdje.faza.napor ? `, ${gdje.faza.napor}` : ''}` : ''}</span>}
          </>}>
            {prof.drugoMjesto && (
              <div className="cipovi" role="group" aria-label="Where are you today">
                {[prof.oprema, prof.drugoMjesto].map((m) => (
                  <button key={m} type="button" className="cip" aria-pressed={mjesto === m} onClick={() => setMjesto(m)}>{nazivMjesta(m)}</button>
                ))}
              </div>
            )}
            <button type="button" className="gumb glavni" disabled={krece} onClick={() => setPregled(true)} aria-haspopup="dialog"><Ikona ime="igraj" velicina={20} />Start workout</button>
          </KarticaDana>
          <NagradeDana nagrade={nagrade} boss={boss} cilj={ciljevi.dolje} liga={pr.rangLige} />
          <button type="button" className="tekst-gumb dan-veza" onClick={() => setBiraDan(true)} aria-haspopup="dialog">Not {planDan.naziv.length <= 16 ? planDan.naziv : 'this one'} today?</button>
          {ipakDanas && <button type="button" className="tekst-gumb dan-veza" onClick={() => setIpakDanas(false)}>Back to rest day</button>}
        </>
      ) : null}

      {!p.aktivni && prof.daniTreninga === undefined && p.treninzi.some((t) => !t.vrsta) && <PitanjeDana />}

      {!p.aktivni && !odmor && trupDan && trupDan.vjezbe.length > 0 && (
        <section className="kartica uska" style={{ gap: 12 }}>
          <div className="red razmak">
            <span className="stup" style={{ gap: 4, minWidth: 0 }}>
              <strong>{trupDan.naziv}</strong>
              <span className="sporedno mali">about 12 min · {trupDan.vjezbe.map((v) => ime(v.vjezbaId)).join(', ')}</span>
            </span>
            {trupDanas
              ? <span className="oznaka" style={{ flex: 'none' }}>Done today</span>
              : <button type="button" className="gumb mali" style={{ flex: 'none' }} disabled={krece} onClick={() => kreni('trup')} aria-label={`Start: ${trupDan.naziv}`}>Start</button>}
          </div>
        </section>
      )}

      {manji && manjiSplit && (
        <section className="kartica uska" style={{ gap: 12 }}>
          <strong>Fewer days might fit better</strong>
          <span className="sporedno" style={{ fontSize: 14 }}>
            The last three weeks you trained {manji.tjedni.slice(0, -1).join(', ')} and {manji.tjedni.at(-1)} times, and your plan has {manji.cilj} days.
            {manjiSplit.naziv.replace(/,? \d days?$/, '')} on {manji.dana} days still trains every muscle often enough.
          </span>
          <div className="red" style={{ gap: 8 }}>
            <button type="button" className="gumb glavni" style={{ flex: 1 }} disabled={mijenjaSplit} onClick={prihvatiManjiSplit}>Go to {manji.dana} days</button>
            <button type="button" className="gumb" style={{ flex: 1 }} disabled={mijenjaSplit} onClick={() => odbijManjiSplit()}>Keep {manji.cilj} days</button>
          </div>
        </section>
      )}

      {pad && (
        <section className="kartica" style={{ gap: 8 }}>
          <h2 style={{ color: 'var(--danger)' }}>Your {KATEGORIJE_NAZIVI[pad.kategorija].toLowerCase()} rank is about to drop</h2>
          <div className="red" style={{ gap: 12 }}>
            <RankIcon rang={pad.sada.rang} size={44} stupanj={pad.sada.stupanj} />
            <p style={{ fontSize: 16 }}>
              {pad.sada.naziv} becomes {pad.poslije?.naziv ?? 'no rank'} on <strong>{formatDatum(pad.dan, true)}</strong>. Do <strong>{pad.vjezba.naziv}: {opisSerije(pad.serija, pad.vjezba)}</strong> again before then and it stays.
            </p>
          </div>
          <div className="red" style={{ gap: 8 }}>
            <Link to={`/vjezba/${pad.vjezba.id}`} className="gumb mali" style={{ flex: 1 }}>See exercise</Link>
            <button type="button" className="gumb mali" style={{ flex: 1 }} onClick={() => { odbijPad(pad); osvjeziPad((n) => n + 1); }}>Let it drop</button>
          </div>
        </section>
      )}

      {rep && rep.treninga > 0 && (
        <button type="button" className="kartica uska red" style={{ flexDirection: 'row', alignItems: 'center', gap: 12, textAlign: 'left' }} onClick={() => setIzvjestaj(true)}>
          <span className="stup" style={{ gap: 4, flex: 1 }}>
            <strong>Your week in review</strong>
            <span className="sporedno mali">{mn(rep.treninga, 'workout')} · {tonaza(rep.tonaza)} lifted · {mn(rep.rekorda, 'PR')}</span>
          </span>
          <Ikona ime="strelica" velicina={18} />
        </button>
      )}

      {izvjestaj && rep && (
        <Sheet naslov="Your week" onZatvori={() => setIzvjestaj(false)}>
          <span className="sporedno">{formatDatum(rep.od)} to {formatDatum(new Date(rep.od.getTime() + 6 * 864e5))}</span>
          <div className="mreza2">
            {([['Workouts', String(rep.treninga)], ['Time', `${Math.floor(rep.minuta / 60)}h ${rep.minuta % 60}m`], ['Lifted', tonaza(rep.tonaza)], ['New PRs', String(rep.rekorda)], ['Streak', mn(rep.niz, 'week')], ['Points', `${rep.xp} XP`]] as const).map(([n, v]) => (
              <section key={n} className="kartica uska" style={{ gap: 4 }}><span className="sporedno mali">{n}</span><span className="broj" style={{ fontSize: 20 }}>{v}</span></section>
            ))}
          </div>
          {rep.misici.length > 0 && (
            <section className="stup" style={{ gap: 8 }}>
              <span className="sporedno mali">Muscles trained</span>
              <span style={{ fontSize: 14 }}>{rep.misici.slice(0, 8).map(([m, n]) => `${NAZIV_MISICA[m]} ${Math.round(n * 2) / 2}`).join(' · ')}</span>
            </section>
          )}
          <button type="button" className="gumb glavni" onClick={async () => {
            setGreskaDijeljenja(false);
            try {
              await (await import('../lib/kartica')).podijeli({ naslov: `${mn(rep.treninga, 'workout')} this week`, podnaslov: `${tonaza(rep.tonaza)} lifted · ${mn(rep.rekorda, 'PR')}`, detalj: `${mn(rep.niz, 'week')} streak · ${rep.xp} XP` });
            } catch {
              setGreskaDijeljenja(true);
            }
          }}><Ikona ime="podijeli" velicina={18} />Share</button>
          {greskaDijeljenja && <span role="alert" className="sporedno">Sharing didn't work. Try again.</span>}
        </Sheet>
      )}

      {!p.aktivni && (pravi.length > 0 || (apk.uAppu && apk.sam)) && <PonudaObavijesti />}

      {podsjetnikKopije && (
        <Link to="/postavke/racun" className="kartica uska red" style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <span className="stup" style={{ gap: 4, flex: 1 }}>
            <strong>Back up your workouts</strong>
            <span className="sporedno mali">{danaOdKopije === null ? 'They\'re only on this phone.' : `Last backup ${mn(danaOdKopije, 'day')} ago.`}</span>
          </span>
          <Ikona ime="strelica" velicina={18} />
        </Link>
      )}
    </main>
  );
}

/** Activities for a rest day, the common ones first; the rest of the library's cardio follows by name. */
const AKTIVNOSTI = ['walking', 'incline_walk_treadmill', 'running', 'treadmill_running', 'cycling', 'stationary_bike', 'swimming', 'elliptical_trainer', 'rowing_machine', 'hiking', 'stair_climber'];

/** Your own rest-day activity: search the cardio list, or any exercise in the library. */
function SvojaAktivnost({ onOdaberi, onZatvori }: { onOdaberi: (vjezbaId: string) => void; onZatvori: () => void }) {
  const { p } = useStanje();
  const [trazi, setTrazi] = useState('');
  const [sve, setSve] = useState(false);
  const kardio = [...p.vjezbe.values()].filter((v) => misicVjezbe(v) === 'kardio' && v.tip === 'vrijeme')
    .sort((a, b) => {
      const [x, y] = [AKTIVNOSTI.indexOf(a.id), AKTIVNOSTI.indexOf(b.id)];
      return (x < 0 ? 99 : x) - (y < 0 ? 99 : y) || a.naziv.localeCompare(b.naziv);
    });
  const upit = trazi.trim().toLowerCase();
  const popis = upit ? kardio.filter((v) => v.naziv.toLowerCase().includes(upit)) : kardio;
  if (sve) {
    return <BiracVjezbe naslov="Your own activity" oprema={p.profil.oprema} iskoristene={[]} onOdaberi={(v) => onOdaberi(v.id)} onZatvori={() => setSve(false)} />;
  }
  return (
    <Sheet naslov="Your own activity" onZatvori={onZatvori}>
      <label className="polje"><span>Search</span>
        <input autoComplete="off" type="text" enterKeyHint="search" value={trazi} placeholder="Treadmill, run, bike, swim…" onChange={(e) => setTrazi(e.target.value)} />
      </label>
      <ul className="popis" aria-label="Activities">
        {popis.map((v) => (
          <li key={v.id}>
            <button type="button" className="popis-red" onClick={() => onOdaberi(v.id)}>
              <span>{v.naziv}</span>
              <Ikona ime="strelica" velicina={16} />
            </button>
          </li>
        ))}
        {popis.length === 0 && <li className="sporedno mali" style={{ padding: '12px 0' }}>Nothing by that name in cardio.</li>}
      </ul>
      <button type="button" className="tekst-gumb" style={{ alignSelf: 'flex-start' }} onClick={() => setSve(true)}>Any other exercise, or your own</button>
    </Sheet>
  );
}

/** How much each place has: a program fits where its equipment is there. */
const RAZINA_OPREME: Record<Oprema, number> = { bez: 0, doma: 1, teretana: 2 };

/**
 * A free workout: start empty and add exercises as you go (whatever is free in the gym), or pick a ready day from the
 * program library, see it, and go. The plan stays as it is either way.
 */
function SlobodniTrening({ mjesto, krece, onPrazan, onGotov, onZatvori }: {
  mjesto: Oprema; krece: boolean; onPrazan: () => void; onGotov: (naziv: string, vjezbe: PlanVjezba[]) => void; onZatvori: () => void;
}) {
  const { p } = useStanje();
  const [baza, setBaza] = useState(false);
  const [odabran, setOdabran] = useState<{ naziv: string; vjezbe: PlanVjezba[] } | null>(null);
  if (odabran) {
    return (
      <PregledTreninga naziv={odabran.naziv} vjezbe={odabran.vjezbe} minuta={odabran.vjezbe.length * 8 + 14} spremno="The warm-up comes first." katalog={p.vjezbe} krece={krece}
        onKreni={() => onGotov(odabran.naziv, odabran.vjezbe)} onZatvori={() => setOdabran(null)} />
    );
  }
  const programi = PROGRAMI.filter((pr) => RAZINA_OPREME[pr.oprema] <= RAZINA_OPREME[mjesto]);
  return (
    <Sheet naslov={baza ? 'Pick a ready workout' : 'Free workout'} onZatvori={onZatvori}>
      {!baza ? (
        <div className="stup" style={{ gap: 8 }}>
          <button type="button" className="opcija-odmora" disabled={krece} onClick={onPrazan}>
            <span className="opcija-ikona"><Ikona ime="plus" velicina={18} /></span>
            <span className="stup" style={{ gap: 0, flex: 1, minWidth: 0, textAlign: 'left' }}>
              <strong>Start empty</strong>
              <span className="sporedno mali">Add exercises as you go.</span>
            </span>
            <Ikona ime="strelica" velicina={16} />
          </button>
          <button type="button" className="opcija-odmora" onClick={() => setBaza(true)}>
            <span className="opcija-ikona"><Ikona ime="popis" velicina={18} /></span>
            <span className="stup" style={{ gap: 0, flex: 1, minWidth: 0, textAlign: 'left' }}>
              <strong>Pick a ready workout</strong>
              <span className="sporedno mali">A day from one of the programs.</span>
            </span>
            <Ikona ime="strelica" velicina={16} />
          </button>
        </div>
      ) : (
        <ul className="stup" style={{ listStyle: 'none', margin: 0, padding: 0, gap: 16 }} aria-label="Programs">
          {programi.map((pr) => (
            <li key={pr.id} className="stup" style={{ gap: 8 }}>
              <span className="stup" style={{ gap: 0 }}>
                <strong>{pr.naziv}</strong>
                <span className="sporedno mali">{pr.razina} · {pr.cilj}</span>
              </span>
              <div className="cipovi">
                {pr.dani.map((d, i) => (
                  <button key={`${d.naziv}-${i}`} type="button" className="cip" onClick={() => {
                    const dan = planIzPrograma(pr, { ...p.profil, oprema: mjesto }, p.vlastite).dani[i];
                    if (dan) setOdabran({ naziv: `${pr.naziv}: ${d.naziv}`, vjezbe: dan.vjezbe.map((v) => vjezbaUTjednu(v, 1, null)) });
                  }}>{d.naziv}</button>
                ))}
              </div>
            </li>
          ))}
        </ul>
      )}
    </Sheet>
  );
}

/** A rest day: a coffee, what's next, and behind one link the ways to move anyway. */
function DanOdmora({ odabran, kada, naziv, gotov, krece, onKreni, onSvoje, onIpak, kava, onKava }: {
  /** A training day the person turned into a recovery day, not a planned rest day. */
  odabran: boolean;
  kada: string; naziv?: string; gotov?: Trening; krece: boolean; onKreni: (o: Oporavak) => void; onSvoje: (vjezbaId: string) => void; onIpak: () => void;
  kava: number; onKava: () => void;
}) {
  const { p, pr } = useStanje();
  const [nudi, setNudi] = useState(false);
  const [bira, setBira] = useState(false);
  // What a tap opens: the activity's summary first, and only its own button starts it.
  const [pregled, setPregled] = useState<{ oporavak: Oporavak } | { vjezbaId: string } | null>(null);
  const opcije: [Oporavak, string, string, 'mobilnost' | 'trcanje'][] = [
    ['mobilnost', 'Mobility', 'About 12 min, easy on the knees.', 'mobilnost'],
    ['setnja', 'Easy walk', '20 to 40 min at a pace you can talk at.', 'trcanje']
  ];
  return (
    <section className="danas-mir">
      <KavaDana broj={kava} onPopij={onKava} />
      {gotov && (
        <Link to={`/povijest/${gotov.id}`} className="red" style={{ gap: 8, justifyContent: 'center', color: 'var(--emerald)', fontWeight: 600, fontSize: 14 }}>
          <Ikona ime="kvacica" velicina={16} />{gotov.danNaziv} done{(gotov.xp ?? 0) > 0 ? ` · +${gotov.xp} XP` : ''}
        </Link>
      )}
      {naziv && <Sljedeci naziv={naziv} kada={kada} />}
      <button type="button" className="tekst-gumb dan-veza" onClick={() => setNudi(true)} aria-haspopup="dialog">Feel like moving anyway?</button>
      {odabran && <button type="button" className="tekst-gumb dan-veza" onClick={onIpak}>Back to today's workout</button>}
      {nudi && (
        <Sheet naslov="Feel like moving?" onZatvori={() => setNudi(false)}>
          {odabran && !gotov && <span className="sporedno">{KARDIO_UMJESTO_TRENINGA} minutes of cardio today and the league takes no XP for the workout you skip.</span>}
          <div className="stup" style={{ gap: 0 }}>
            {opcije.map(([o, ime, opis, ikona]) => (
              <button key={o} type="button" className="opcija-odmora" disabled={krece} onClick={() => { setNudi(false); setPregled({ oporavak: o }); }}>
                <span className="opcija-ikona"><Ikona ime={ikona} velicina={18} /></span>
                <span className="stup" style={{ gap: 0, flex: 1, minWidth: 0, textAlign: 'left' }}>
                  <strong>{ime}</strong>
                  <span className="sporedno mali">{opis}</span>
                </span>
                <Ikona ime="strelica" velicina={16} />
              </button>
            ))}
            <button type="button" className="opcija-odmora" disabled={krece} onClick={() => { setNudi(false); setBira(true); }}>
              <span className="opcija-ikona"><Ikona ime="plus" velicina={18} /></span>
              <span className="stup" style={{ gap: 0, flex: 1, minWidth: 0, textAlign: 'left' }}>
                <strong>Something else</strong>
                <span className="sporedno mali">A run, a swim or any exercise.</span>
              </span>
              <Ikona ime="strelica" velicina={16} />
            </button>
            {!odabran && (
              <button type="button" className="opcija-odmora" disabled={krece} onClick={() => { setNudi(false); onIpak(); }}>
                <span className="opcija-ikona"><Ikona ime="igraj" velicina={18} /></span>
                <strong style={{ flex: 1 }}>{naziv ? `Train anyway: ${naziv}` : 'Train anyway'}</strong>
                <Ikona ime="strelica" velicina={16} />
              </button>
            )}
          </div>
        </Sheet>
      )}
      {bira && <SvojaAktivnost onOdaberi={(id) => { setBira(false); setPregled({ vjezbaId: id }); }} onZatvori={() => setBira(false)} />}
      {pregled && (() => {
        if ('oporavak' in pregled) {
          const dan = oporavakZa(pregled.oporavak, p.profil.problemi ?? []);
          const [, ime, opis] = opcije.find(([o]) => o === pregled.oporavak)!;
          return (
            <PregledTreninga naziv={ime} vjezbe={dan.vjezbe} opis={opis} spremno="No warm-up needed." katalog={p.vjezbe} krece={krece}
              onKreni={() => onKreni(pregled.oporavak)} onZatvori={() => setPregled(null)} />
          );
        }
        const v = p.vjezbe.get(pregled.vjezbaId);
        return (
          <PregledTreninga naziv={v?.naziv ?? 'Your activity'} vjezbe={[{ vjezbaId: pregled.vjezbaId, serije: 1, repMin: 1, repMax: 1 }]}
            opis={v?.tip === 'vrijeme' ? 'Log how long you went.' : 'Log your sets as you go.'} spremno="No warm-up needed."
            katalog={p.vjezbe} krece={krece} onKreni={() => onSvoje(pregled.vjezbaId)} onZatvori={() => setPregled(null)} />
        );
      })()}
      {pr.rangLige.boss && <div className="nagrade"><CiljRed boss={pr.rangLige.boss} cilj={null} /></div>}
    </section>
  );
}

/** What comes next time, and when. */
function Sljedeci({ naziv, kada }: { naziv: string; kada?: string }) {
  return <span className="dan-sljedeci">Next: <strong>{naziv}</strong>{kada ? `, ${kada}` : ''}</span>;
}

/** A workout left open: how far it is, and the way back into it. */
function UTijeku({ t }: { t: Trening }) {
  const { p } = useStanje();
  const radnih = (id: string) => p.serije.filter((s) => s.treningId === t.id && s.vjezbaId === id && !s.zagrijavanje && !s.drop).length;
  const gotovo = t.vjezbe.filter((v) => radnih(v.vjezbaId) >= v.serije).length;
  const min = Math.max(1, (Date.now() - new Date(t.datum).getTime()) / 60000);
  return (
    <KarticaDana naziv={t.danNaziv} tekst={`In progress, ${trajanje(min)}`} ispod={t.vjezbe.length > 0 && <>
      <span>{gotovo} of {mn(t.vjezbe.length, 'exercise')} done</span>
      <CrticeVjezbi od={t.vjezbe.length} gotovo={gotovo} />
    </>}>
      <Link to="/trening" className="gumb glavni"><Ikona ime="igraj" velicina={20} />Continue</Link>
    </KarticaDana>
  );
}

/** Today's workout is done: how long it took, its summary a tap away, and what comes next time. */
function DanasGotovo({ t, sljedeci, kada, onJos }: { t: Trening; sljedeci?: string; kada?: string; onJos: () => void }) {
  const { p, pr } = useStanje();
  const serija = p.serije.filter((s) => s.treningId === t.id && !s.zagrijavanje && !s.drop && p.vjezbe.has(s.vjezbaId)).length;
  const rekordi = useMemo(() => rekordiUTreningu(t.id!, p.serije, p.vjezbe, pr.kilaza), [t, p.serije, p.vjezbe, pr.kilaza]);
  const min = t.zavrseno ? (new Date(t.zavrseno).getTime() - new Date(t.datum).getTime()) / 60000 : 0;
  return (
    <>
      <KarticaDana naziv={t.danNaziv} tekst={`Done in ${trajanje(min)}`} ispod={<span>{mn(serija, 'set')}{rekordi.length > 0 && <span className="pr-pecat">{rekordi.length > 1 ? `${rekordi.length} PRs` : 'PR'}</span>}</span>}>
        <Link to={`/povijest/${t.id}`} className="gumb">See how it went</Link>
      </KarticaDana>
      {sljedeci && <Sljedeci naziv={sljedeci} kada={kada} />}
      <button type="button" className="tekst-gumb dan-veza" onClick={onJos}>Train again today</button>
      {pr.rangLige.boss && <div className="nagrade"><CiljRed boss={pr.rangLige.boss} cilj={null} /></div>}
    </>
  );
}
