import { useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { azurirajProfil, odbijManjiSplit, zapocniGotovTrening, zapocniOporavak, zapocniTrening } from '../akcije';
import { planIzPrograma, PROGRAMI } from '../lib/programi';
import { pitaj } from '../components/Potvrda';
import { BiracVjezbe } from '../components/BiracVjezbe';
import { Ikona } from '../components/Ikona';
import { BOJA_RANGA, ISPUNA_RANGA, RankIcon } from '../components/RankIcon';
import { useStanje } from '../kontekst';
import { KATEGORIJE_NAZIVI, MJESTA, misicVjezbe } from '../data/vjezbe';
import { Sheet } from '../components/Sheet';
import { PregledTreninga } from '../components/PregledTreninga';
import { SveSpremno } from '../components/SveSpremno';
import { NAZIV_MISICA } from '../data/vjezbe';
import { mjestoUPlanu, vjezbaUTjednu } from '../lib/faze';
import { TJEDANA_DO_ODMORA } from '../lib/odmor';
import { tjedanIzvjestaja as tjedanZa, tjedniIzvjestaj } from '../lib/izvjestaj';
import { danZaMjesto, splitZaDane } from '../lib/plan';
import { KARDIO_UMJESTO_TRENINGA } from '../lib/rad';
import { dodajDane, pocetakTjedna } from '../lib/vrijeme';
import { prosjekKilaze } from '../lib/tijelo';
import type { Oprema, PlanVjezba, Trening } from '../types';
import { OcjenaKrug } from '../components/OcjenaKrug';
import { PitanjeDana } from '../components/DaniTreninga';
import { brojKave, IkonaKave, KavaDana, kljucDana } from '../components/KavaDana';
import { RangKratko } from '../components/RangLige';
import { danPlanaZa, imaRaspored, jeDanTreninga, kadaJe, manjeDana, oporavakZa, sljedeciDanTreninga, type Oporavak } from '../lib/raspored';
import { ocijeniTrening } from '../lib/ocjenaTreninga';
import { PonudaObavijesti } from '../components/ObavijestiPostavke';
import { mn, opisSerije, trajanje } from '../lib/format';
import { tonaza } from '../lib/jedinice';
import { minutaTreninga, XP } from '../lib/xp';
import { praviTreninzi } from '../stanje';
import { usePozivnica } from '../lib/pozivnica';
import { useApk } from '../lib/apk';
import { useRacun } from '../lib/racun';
import { odbijPad, padZaDanas } from '../lib/padRanga';
import { PristanakProzor } from '../components/Pristanak';
import { DANI_KRATKO, formatDatum } from '../lib/vrijeme';

/** "Hack Squat (Machine)" as "Hack Squat": in a one-glance list the equipment only takes room. */
const kratkoIme = (n: string) => n.replace(/\s*\([^)]*\)$/, '');

/** The first two, and how many more: the whole list is one tap away, behind Start. */
const ukratko = (imena: string[]) => (imena.length <= 3 ? imena.join(', ') : `${imena.slice(0, 2).join(', ')} +${imena.length - 2}`);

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
  // Start first shows the whole workout; its own button starts it.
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

  const glavne = planDan?.vjezbe.filter((v) => p.vjezbe.get(v.vjezbaId)?.kategorija !== 'trup') ?? [];
  const trup = planDan?.vjezbe.filter((v) => p.vjezbe.get(v.vjezbaId)?.kategorija === 'trup') ?? [];
  const ime = (id: string) => p.vjezbe.get(id)?.naziv ?? id;
  // This week's version of each exercise (a drop set in this week's wave), as the workout will start it.
  const uTjednu = (v: (typeof glavne)[number]) => vjezbaUTjednu(v, gdje?.tjedanCiklusa ?? 1, gdje?.faza ?? null);
  const procjena = glavne.length * 8 + trup.length * 3 + 14;

  // Without a name to greet, the title says what today is; a workout's name then isn't said again on its card.
  const naslovnaVjezba = !p.profil.ime && !p.aktivni && !danasnji && !odmor && !danOdmora;
  const bezImena = p.aktivni?.danNaziv ?? (danasnji ? danasnji.danNaziv : odmor ? 'Rest week' : danOdmora ? (odabranOporavak && !odmorPoRasporedu ? 'Recovery day' : 'Rest day') : planDan?.naziv ?? 'Today');

  // Everything lives only on this phone, so after a few workouts remind about a backup once a month.
  const danaOdKopije = p.profil.zadnjaKopija ? Math.floor((Date.now() - new Date(p.profil.zadnjaKopija).getTime()) / 864e5) : null;
  const racun = useRacun();
  const apk = useApk();
  const uOblaku = !!racun.email && !racun.prekinuto;
  const pozivnica = usePozivnica();
  const podsjetnikKopije = !uOblaku && p.treninzi.length >= 5 && (danaOdKopije === null || danaOdKopije > 30);

  return (
    <main className="ekran">
      {planSpremljen && <span role="status" className="oznaka red" style={{ gap: 8, color: 'var(--emerald)' }}><Ikona ime="kvacica" velicina={14} />Plan saved</span>}
      {!dobrodoslica && !p.aktivni && <PristanakProzor />}
      {dobrodoslica && <SveSpremno onZatvori={() => navigate('/', { replace: true, state: null })} />}
      <header className="red razmak" style={{ alignItems: 'flex-end' }}>
        <div className="stup" style={{ gap: 4, minWidth: 0 }}>
          <span className="sporedno">{formatDatum(new Date(), true)}</span>
          <h1 style={{ overflowWrap: 'anywhere' }}>{p.profil.ime ? `Hi, ${p.profil.ime}` : bezImena}</h1>
        </div>
        <Link to="/napredak" className="red" aria-label={pr.ukupno ? `Strength rank: ${pr.ukupno.naziv}` : 'Strength rank'}
          style={{ flex: 'none', minHeight: 44, padding: '8px 16px 8px 8px', borderRadius: 999, background: 'var(--surface)', border: '1px solid var(--border)', color: pr.ukupno ? BOJA_RANGA[pr.ukupno.rang] : 'var(--text2)', gap: 8 }}>
          {pr.ukupno ? <RankIcon rang={pr.ukupno.rang} size={28} /> : <Ikona ime="rang" />}
          <span style={{ fontWeight: 600, fontSize: 14, whiteSpace: 'nowrap' }}>{pr.ukupno?.naziv ?? 'No rank'}</span>
        </Link>
      </header>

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
            <span className="sporedno mali">Under {XP.minMinuta} minutes, so it doesn't count for your week, streak or league. The sets count for ranks.</span>
          </span>
          <Ikona ime="strelica" velicina={18} />
        </Link>
      )}

      {p.aktivni ? (
        <section className="kartica ploca">
          <span className="oznaka danas">Workout in progress</span>
          <h2>{p.profil.ime ? p.aktivni.danNaziv : 'Pick up where you left off'}</h2>
          <Link to="/trening" className="gumb glavni"><Ikona ime="igraj" velicina={18} />Continue</Link>
        </section>
      ) : danasnji ? (
        <DanasGotovo t={danasnji} sljedeci={sljedeci} kada={kadaSljedeci} onJos={() => setJos(true)} />
      ) : odmor ? (
        <section className="kartica" style={{ gap: 12 }}>
          <span className="oznaka">Rest week</span>
          <h2 className="naslov">Your body recovers this week</h2>
          <span className="sporedno">{TJEDANA_DO_ODMORA} weeks of training are done. Muscles, joints and tendons catch up now, so you come back stronger. Walk, stretch and sleep well.</span>
          <span className="sporedno">Training starts again on {formatDatum(dodajDane(pocetakTjedna(danas), 7), true)}. Your streak stays.</span>
          <button type="button" className="tekst-gumb mali" style={{ alignSelf: 'flex-start' }} onClick={() => setIpak(true)}>Train anyway</button>
        </section>
      ) : danOdmora ? (
        <DanOdmora odabran={odabranOporavak && !odmorPoRasporedu} kada={kadaSljedeci} naziv={sljedeci} gotov={oporavakDanas} krece={krece} onKreni={kreni} onSvoje={kreniSvoje}
          onIpak={() => {
            if (odabranOporavak) void azurirajProfil({ danOporavka: undefined });
            if (odmorPoRasporedu) { setDan(idxSljedeceg); setIpakDanas(true); }
          }}
          kava={brojKave(kavaDanas)} onKava={popijKavu} />
      ) : planDan ? (
        <section className="kartica ploca" style={{ gap: 16 }}>
          <div className="stup" style={{ gap: 4 }}>
            <div className="red razmak">
              <span className="oznaka danas">Today's workout</span>
              <button type="button" className="tekst-gumb mali" onClick={() => setBiraDan(!biraDan)} aria-expanded={biraDan}>Other day</button>
            </div>
            {!naslovnaVjezba && <h2 className="naslov">{planDan.naziv}</h2>}
            {naslovnaVjezba
              ? <h2>About {procjena} min · {mn(glavne.length + trup.length, 'exercise')}</h2>
              : <span className="sporedno">about {procjena} min · {mn(glavne.length + trup.length, 'exercise')}</span>}
            {pr.odmor.tjedanBloka === TJEDANA_DO_ODMORA && <span className="sporedno" style={{ fontSize: 14 }}>Week {TJEDANA_DO_ODMORA} of {TJEDANA_DO_ODMORA} · next week is your rest week</span>}
            {gdje && <span className="sporedno" style={{ fontSize: 14 }}>Week {gdje.tjedan}{gdje.faza ? ` · ${gdje.faza.naziv}${gdje.faza.napor ? ` · ${gdje.faza.napor}` : ''}` : ''}</span>}
          </div>
          {prof.drugoMjesto && (
            <div className="cipovi" role="group" aria-label="Where are you today">
              {[prof.oprema, prof.drugoMjesto].map((m) => (
                <button key={m} type="button" className="cip" aria-pressed={mjesto === m} onClick={() => setMjesto(m)}>{nazivMjesta(m)}</button>
              ))}
            </div>
          )}
          {biraDan && (
            <div className="cipovi">
              {p.plan!.dani.map((d, i) => (
                <button key={d.naziv} type="button" className="cip" aria-pressed={i === dan} onClick={() => { setDan(i); setBiraDan(false); }}>{d.naziv}</button>
              ))}
              <button type="button" className="cip" disabled={krece} onClick={() => { setBiraDan(false); setSlobodni(true); }}>Free workout</button>
              <button type="button" className="cip" disabled={krece} onClick={() => { setBiraDan(false); setIpakDanas(false); void azurirajProfil({ danOporavka: kljucDana(new Date()) }); }}>Recovery day</button>
            </div>
          )}
          <ol className="popis" style={{ fontSize: 16 }}>
            {[
              ['Warm-up', '5 min', true],
              ['Joint mobility', '4 min', true],
              [ukratko(glavne.map((v) => kratkoIme(ime(v.vjezbaId)))), `${glavne.length * 8} min`, false],
              ...(trup.length ? [[`Core: ${ukratko(trup.map((v) => kratkoIme(ime(v.vjezbaId))))}`, `${trup.length * 3} min`, false]] : []),
              ['Stretching', '5 min', false]
            ].map(([n, t, prvi]) => (
              <li key={String(n)} className="red razmak" style={{ padding: '8px 0', borderTop: 0, alignItems: 'baseline', gap: 12 }}>
                <span className="red" style={{ gap: 12, minWidth: 0, alignItems: 'baseline' }}>
                  <span style={{ width: 8, height: 8, borderRadius: '50%', flex: 'none', background: prvi ? 'var(--text)' : 'transparent', border: prvi ? 0 : '1.5px solid var(--muted)' }} />
                  <span className="dva-reda">{n}</span>
                </span>
                <span className="sporedno" style={{ whiteSpace: 'nowrap', flex: 'none' }}>{t}</span>
              </li>
            ))}
          </ol>
          <button type="button" className="gumb glavni" disabled={krece} onClick={() => setPregled(true)}><Ikona ime="igraj" velicina={18} />Start</button>
          {ipakDanas && <button type="button" className="tekst-gumb mali" style={{ alignSelf: 'center' }} onClick={() => setIpakDanas(false)}>Back to rest day</button>}
        </section>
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

      {slobodni && (
        <SlobodniTrening mjesto={mjesto} krece={krece} onPrazan={() => { setSlobodni(false); void kreni(null); }}
          onGotov={async (naziv, vjezbe) => { setKrece(true); await zapocniGotovTrening(naziv, vjezbe, drugdje ? mjesto : undefined); navigate('/trening'); }}
          onZatvori={() => setSlobodni(false)} />
      )}

      {pregled && planDan && (
        <PregledTreninga naziv={planDan.naziv} vjezbe={planDan.vjezbe.map(uTjednu)} minuta={procjena} katalog={p.vjezbe} krece={krece}
          biljeska={p.treninzi.filter((x) => x.zavrseno && !x.vrsta && x.danNaziv === planDan.naziv).at(-1)?.biljeska}
          onKreni={() => kreni(dan)} onZatvori={() => setPregled(false)} />
      )}

      {manji && manjiSplit && (
        <section className="kartica uska" style={{ gap: 12 }}>
          <strong>Fewer days might fit better</strong>
          <span className="sporedno" style={{ fontSize: 14 }}>
            The last three weeks you trained {manji.tjedni.slice(0, -1).join(', ')} and {manji.tjedni.at(-1)} times, and your plan has {manji.cilj} days.
            With {manjiSplit.naziv.replace(/,? \d days?$/, '').toLowerCase()} on {manji.dana} days, every muscle still gets trained often and nothing waits too long.
          </span>
          <div className="red" style={{ gap: 8 }}>
            <button type="button" className="gumb glavni" style={{ flex: 1 }} disabled={mijenjaSplit} onClick={prihvatiManjiSplit}>Go to {manji.dana} days</button>
            <button type="button" className="gumb" style={{ flex: 1 }} disabled={mijenjaSplit} onClick={() => odbijManjiSplit()}>Keep {manji.cilj} days</button>
          </div>
        </section>
      )}

      <section className="kartica">
        <div className="red razmak">
          <h3 style={{ whiteSpace: 'nowrap' }}>This week</h3>
          <span className="sporedno" style={{ textAlign: 'right' }}>{pr.odmor.uOdmoru ? 'Rest week' : `${pr.ovajTjedan} of ${p.profil.daniTjedno}`} · streak <strong style={{ color: 'var(--reward)' }}>{mn(pr.niz, 'week')}</strong></span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', textAlign: 'center', fontSize: 12, color: 'var(--text2)' }}>
          {DANI_KRATKO.map((d, i) => {
            const gotov = pr.daniOvajTjedan.includes(i);
            const oporavak = !gotov && pr.oporavakOvajTjedan.includes(i);
            // With fixed days: training days are ringed, rest days stay plain.
            const trening = imaRaspored(prof) && prof.daniTreninga!.includes(i);
            const odmorDan = imaRaspored(prof) && !trening;
            const kava = !gotov && !oporavak && (kave.get(kljucDana(dodajDane(pocetakTjedna(danas), i))) ?? 0) > 0;
            return (
              <div key={d} className="stup" style={{ alignItems: 'center', gap: 8, color: i === danasIdx ? 'var(--text)' : undefined, fontWeight: i === danasIdx ? 600 : 400 }}
                aria-label={`${d}: ${gotov ? 'workout done' : oporavak ? 'recovery done' : kava ? 'coffee day' : trening ? 'training day' : odmorDan ? 'rest day' : ''}`}>
                <span className={`dan-kruzic${gotov ? ' gotov' : oporavak ? ' oporavak' : ''}${kava ? ' kava' : ''}${kava && kavaNova && i === danasIdx ? ' kava-nova' : ''}${!gotov && !kava && trening ? ' dk-plan' : ''}${!gotov && !kava && odmorDan ? ' dk-odmor' : ''}${i === danasIdx ? ' danas' : ''}`}>
                  {gotov && <Ikona ime="kvacica" velicina={16} debljina={2.4} />}
                  {oporavak && <Ikona ime="kvacica" velicina={14} debljina={2.2} />}
                  {kava && <IkonaKave velicina={16} />}
                </span>
                {d}
              </div>
            );
          })}
        </div>
        <Link to="/plan" className="kartica-dno">
          <strong>Your plan</strong>
          <span className="sporedno">{p.plan?.splitNaziv ?? 'None yet'}</span>
          <Ikona ime="strelica" velicina={16} />
        </Link>
      </section>

      {pad && (
        <section className="kartica" style={{ gap: 8 }}>
          <span className="oznaka" style={{ color: 'var(--danger)' }}>Your {KATEGORIJE_NAZIVI[pad.kategorija].toLowerCase()} rank is about to drop</span>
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

      <div className="mreza2">
        <Link to="/napredak" className="kartica uska" style={{ gap: 8 }}>
          <span className="sporedno mali">How strong you are</span>
          {pr.ukupno ? (
            <>
              <span className="red broj" style={{ fontSize: 'clamp(16px, 4.6vw, 20px)', whiteSpace: 'nowrap', color: BOJA_RANGA[pr.ukupno.rang], gap: 8 }}><RankIcon rang={pr.ukupno.rang} size={26} />{pr.ukupno.naziv}</span>
              <div className="traka"><span style={{ width: `${pr.ukupno.napredak * 100}%`, background: ISPUNA_RANGA[pr.ukupno.rang] }} /></div>
              <span className="sporedno mali">{pr.najslabija ? `Weakest: ${KATEGORIJE_NAZIVI[pr.najslabija.kategorija].toLowerCase()}` : 'Train more categories'}</span>
            </>
          ) : (
            <span className="sporedno">{pr.kilaza ? 'Shows up once you have results in at least three groups.' : 'Enter your bodyweight in Progress.'}</span>
          )}
        </Link>
        <Link to="/liga" className="kartica uska" style={{ gap: 8 }}>
          <RangKratko r={pr.rangLige} />
        </Link>
      </div>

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
            <strong>Keep your workouts safe</strong>
            <span className="sporedno mali">{danaOdKopije === null ? 'They\'re only on this phone.' : `Your last backup file is ${mn(danaOdKopije, 'day')} old.`} Sign in with Google and they're backed up on their own, or save a backup file.</span>
          </span>
          <Ikona ime="strelica" velicina={18} />
        </Link>
      )}
    </main>
  );
}

/** Today's workout is done: its score, what it was, the summary, and what comes next time. */
/** A rest day: what's next, and three ways to spend it. */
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
      <PregledTreninga naziv={odabran.naziv} vjezbe={odabran.vjezbe} minuta={odabran.vjezbe.length * 8 + 14} katalog={p.vjezbe} krece={krece}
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
              <span className="sporedno mali">Add exercises as you go, with whatever is free.</span>
            </span>
            <Ikona ime="strelica" velicina={16} />
          </button>
          <button type="button" className="opcija-odmora" onClick={() => setBaza(true)}>
            <span className="opcija-ikona"><Ikona ime="popis" velicina={18} /></span>
            <span className="stup" style={{ gap: 0, flex: 1, minWidth: 0, textAlign: 'left' }}>
              <strong>Pick a ready workout</strong>
              <span className="sporedno mali">A day from one of the programs. Your plan stays as it is.</span>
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

function DanOdmora({ odabran, kada, naziv, gotov, krece, onKreni, onSvoje, onIpak, kava, onKava }: {
  /** A training day the person turned into a recovery day, not a planned rest day. */
  odabran: boolean;
  kada: string; naziv?: string; gotov?: Trening; krece: boolean; onKreni: (o: Oporavak) => void; onSvoje: (vjezbaId: string) => void; onIpak: () => void;
  kava: number; onKava: () => void;
}) {
  const { p } = useStanje();
  const [bira, setBira] = useState(false);
  // What a tap opens: the activity's summary first, and only its own button starts it.
  const [pregled, setPregled] = useState<{ oporavak: Oporavak } | { vjezbaId: string } | null>(null);
  const opcije: [Oporavak, string, string, 'mobilnost' | 'trcanje'][] = [
    ['mobilnost', 'Mobility', 'About 12 min on the floor: back, hips, ankles. Easy on the knees.', 'mobilnost'],
    ['setnja', 'Easy walk', '20 to 40 min at a pace you can talk at.', 'trcanje']
  ];
  return (
    <section className="kartica" style={{ gap: 12 }}>
      <span className="oznaka" style={{ color: 'var(--emerald)' }}>{odabran ? 'Recovery day' : 'Rest day'}</span>
      <h2 className="naslov">Recover today</h2>
      <span className="sporedno" style={{ fontSize: 14 }}>
        Muscles grow between workouts, not during them.{naziv ? <> Next: <strong style={{ color: 'var(--text)' }}>{naziv}</strong>{kada ? ` ${kada}` : ''}.</> : null}
        {odabran && !gotov && <> {KARDIO_UMJESTO_TRENINGA} minutes of cardio today and the league takes no XP for the workout you skip.</>}
      </span>
      {gotov && (
        <Link to={`/povijest/${gotov.id}`} className="red" style={{ gap: 8, color: 'var(--emerald)', fontWeight: 600, fontSize: 14 }}>
          <Ikona ime="kvacica" velicina={16} />{gotov.danNaziv} done{(gotov.xp ?? 0) > 0 ? ` · +${gotov.xp} XP` : ''}
        </Link>
      )}
      <KavaDana broj={kava} onPopij={onKava} />
      <div className="stup" style={{ gap: 8 }}>
        <span className="sporedno mali">Feel like moving anyway?</span>
        {opcije.map(([o, ime, opis, ikona]) => (
          <button key={o} type="button" className="opcija-odmora" disabled={krece} onClick={() => setPregled({ oporavak: o })}>
            <span className="opcija-ikona"><Ikona ime={ikona} velicina={18} /></span>
            <span className="stup" style={{ gap: 0, flex: 1, minWidth: 0, textAlign: 'left' }}>
              <strong>{ime}</strong>
              <span className="sporedno mali">{opis}</span>
            </span>
            <Ikona ime="strelica" velicina={16} />
          </button>
        ))}
        <button type="button" className="opcija-odmora" disabled={krece} onClick={() => setBira(true)}>
          <span className="opcija-ikona"><Ikona ime="plus" velicina={18} /></span>
          <span className="stup" style={{ gap: 0, flex: 1, minWidth: 0, textAlign: 'left' }}>
            <strong>Something else</strong>
            <span className="sporedno mali">Treadmill walk, a run, a bike ride, a swim, or any exercise.</span>
          </span>
          <Ikona ime="strelica" velicina={16} />
        </button>
      </div>
      {bira && <SvojaAktivnost onOdaberi={(id) => { setBira(false); setPregled({ vjezbaId: id }); }} onZatvori={() => setBira(false)} />}
      {pregled && (() => {
        if ('oporavak' in pregled) {
          const dan = oporavakZa(pregled.oporavak, p.profil.problemi ?? []);
          const [, ime, opis] = opcije.find(([o]) => o === pregled.oporavak)!;
          return (
            <PregledTreninga naziv={ime} vjezbe={dan.vjezbe} opis={opis} spremno="Ready? No warm-up needed, just start." katalog={p.vjezbe} krece={krece}
              onKreni={() => onKreni(pregled.oporavak)} onZatvori={() => setPregled(null)} />
          );
        }
        const v = p.vjezbe.get(pregled.vjezbaId);
        return (
          <PregledTreninga naziv={v?.naziv ?? 'Your activity'} vjezbe={[{ vjezbaId: pregled.vjezbaId, serije: 1, repMin: 1, repMax: 1 }]}
            opis={v?.tip === 'vrijeme' ? 'Go at your own pace and log how long you went.' : 'Log your sets as you go.'} spremno="Ready? No warm-up needed, just start."
            katalog={p.vjezbe} krece={krece} onKreni={() => onSvoje(pregled.vjezbaId)} onZatvori={() => setPregled(null)} />
        );
      })()}
      <button type="button" className="tekst-gumb mali" style={{ alignSelf: 'flex-start' }} onClick={onIpak}>{odabran ? "Back to today's workout" : naziv ? `Train anyway: ${naziv}` : 'Train anyway'}</button>
    </section>
  );
}

function DanasGotovo({ t, sljedeci, kada, onJos }: { t: Trening; sljedeci?: string; kada?: string; onJos: () => void }) {
  const { p, pr } = useStanje();
  const o = useMemo(() => ocijeniTrening(t, p.serije, p.vjezbe, pr.kilaza), [t, p.serije, p.vjezbe, pr.kilaza]);
  const min = t.zavrseno ? (new Date(t.zavrseno).getTime() - new Date(t.datum).getTime()) / 60000 : 0;
  return (
    <section className="kartica ploca" style={{ gap: 16 }}>
      <div className="red razmak" style={{ flexWrap: 'wrap', gap: '4px 12px' }}>
        <span className="oznaka red vrijednost" style={{ gap: 8, color: 'var(--emerald)' }}><Ikona ime="kvacica" velicina={14} />Done for today</span>
        <span className="sporedno mali vrijednost">{trajanje(min)}{(t.xp ?? 0) > 0 ? ` · +${t.xp} XP` : ''}</span>
      </div>
      <div className="red" style={{ gap: 16 }}>
        <OcjenaKrug bodovi={o.bodovi} />
        <div className="stup" style={{ gap: 4, minWidth: 0 }}>
          <h2>{t.danNaziv}</h2>
          <strong style={{ color: o.bodovi >= 90 ? 'var(--reward)' : o.bodovi >= 62 ? 'var(--text)' : 'var(--text2)' }}>{o.naziv} workout</strong>
          <span className="sporedno" style={{ fontSize: 14 }}>
            {o.plan ? `${o.serije} of ${o.plan} sets` : mn(o.serije, 'set')}
            {o.vjezbi ? ` · ${o.bolje} of ${o.vjezbi} beat last time` : ''}
            {o.rekordi ? ` · ${o.rekordi === 1 ? '1 PR' : `${o.rekordi} PRs`}` : ''}
          </span>
        </div>
      </div>
      <Link to={`/povijest/${t.id}`} className="gumb"><Ikona ime="povijest" velicina={18} />View summary</Link>
      {sljedeci && (
        <span className="sporedno" style={{ fontSize: 14 }}>
          Next: <strong style={{ color: 'var(--text)' }}>{sljedeci}</strong>{kada ? ` ${kada}` : ''}. Muscles grow while you rest, so enjoy the rest of your day.
        </span>
      )}
      <button type="button" className="tekst-gumb mali" style={{ alignSelf: 'flex-start' }} onClick={onJos}>Train again today</button>
    </section>
  );
}
