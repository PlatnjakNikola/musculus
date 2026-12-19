import { Fragment, useCallback, useEffect, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate } from 'react-router-dom';
import { Ikona } from '../components/Ikona';
import { DotsObjasnjenje, LIGE, MojDots } from '../components/LigaDijelovi';
import { Izlog } from '../components/Izlog';
import { Avatar, bojaLige, GrbLige, sjajLige, Motivacija, Odbrojavanje, Podij, PravilaLige, RedLige, ZonaOznaka, redni, stanjeUMaloj, tekstDolje, tekstGore, type Natjecatelj, type Zona } from '../components/LigaPrikaz';
import { Sheet } from '../components/Sheet';
import {
  azurirajLigu, dotsLjestvica, malaLiga, mojaLiga, mojeMaleLige, podijeliPozivnicu, postaviIgraca, pozivnica as dohvatiPozivnicu, pridruziSe, stvoriMaluLigu,
  type DotsLjestvica, type MalaLiga, type MalaLigaKratko, type MojaLiga, type Pozivnica
} from '../lib/liga';
import { spremiSad } from '../lib/oblak';
import { dodajDane, kratkiDatum } from '../lib/vrijeme';
import { usePozivnica, zaboraviPozivnicu } from '../lib/pozivnica';
import { procitajRacun, useRacun } from '../lib/racun';

/** Loads something from the league, with a way to load it again. */
function useUcitaj<T>(f: () => Promise<T>, kljuc: unknown[] = []) {
  const [stanje, setStanje] = useState<{ podaci: T | null; greska: string | null; ucitava: boolean }>({ podaci: null, greska: null, ucitava: true });
  const [verzija, setVerzija] = useState(0);
  useEffect(() => {
    let ziv = true;
    setStanje((s) => ({ ...s, ucitava: true }));
    f().then(
      (podaci) => { if (ziv) setStanje({ podaci, greska: null, ucitava: false }); },
      (e: Error) => { if (ziv) setStanje((s) => ({ ...s, greska: e.message, ucitava: false })); }
    );
    return () => { ziv = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [verzija, ...kljuc]);
  return { ...stanje, osvjezi: useCallback(() => setVerzija((v) => v + 1), []) };
}

/** Before anything is shown: the latest workouts go up, then the league counts them. */
async function svjezaLiga(): Promise<MojaLiga> {
  if (procitajRacun().promjena) await spremiSad().catch(() => undefined);
  await azurirajLigu();
  return mojaLiga();
}

const Greska = ({ tekst, onPonovo }: { tekst: string; onPonovo: () => void }) => (
  <section className="kartica uska" role="alert" style={{ gap: 6 }}>
    <span style={{ fontSize: 15 }}>{tekst}</span>
    <button type="button" className="tekst-gumb" style={{ alignSelf: 'flex-start' }} onClick={onPonovo}>Try again</button>
  </section>
);

export default function LigaRacun() {
  const [kartica, setKartica] = useState<'tjedna' | 'prijatelji' | 'dots'>('tjedna');
  const liga = useUcitaj(svjezaLiga);
  const [uredi, setUredi] = useState(false);
  const racun = useRacun();
  const l = liga.podaci;

  return (
    <main className="ekran">
      <div className="red razmak" style={{ alignItems: 'flex-end' }}>
        <h1>League</h1>
        {l && (
          <button type="button" className="tekst-gumb mali" onClick={() => setUredi(true)} style={{ color: 'var(--text2)', fontWeight: 500 }}>
            Shown as <strong style={{ color: 'var(--text)' }}>{l.ime}</strong>
          </button>
        )}
      </div>
      {racun.sukob && <Link to="/postavke#racun" className="mali" style={{ color: 'var(--reward)', fontWeight: 600 }}>Your cloud backup needs you: pick a copy</Link>}
      <PozivnicaKartica />
      <div className="segmenti" role="tablist" aria-label="League type">
        <button type="button" role="tab" aria-selected={kartica === 'tjedna'} onClick={() => setKartica('tjedna')}>Global</button>
        <button type="button" role="tab" aria-selected={kartica === 'prijatelji'} onClick={() => setKartica('prijatelji')}>Friends</button>
        <button type="button" role="tab" aria-selected={kartica === 'dots'} onClick={() => setKartica('dots')}>Strength</button>
      </div>
      {kartica === 'tjedna' && (liga.greska && !l ? <Greska tekst={liga.greska} onPonovo={liga.osvjezi} /> : <Tjedna liga={l} onPrikazi={() => setUredi(true)} />)}
      {kartica === 'prijatelji' && <Prijatelji />}
      {kartica === 'dots' && <Snaga />}
      {uredi && l && <UrediIme liga={l} onGotovo={(promijenjeno) => { setUredi(false); if (promijenjeno) liga.osvjezi(); }} />}
    </main>
  );
}

// -- Weekly ------------------------------------------------------------------------------------------------------

function KosturLige() {
  return (
    <section className="liga-hero" style={{ '--liga': 'var(--border)' } as CSSProperties} aria-busy="true">
      <span className="kostur" style={{ width: 112, height: 112, borderRadius: 28 }} />
      <span className="kostur" style={{ width: 140 }} />
      <span className="kostur" style={{ width: 90, height: 40 }} />
      <span className="sr">Loading your league…</span>
    </section>
  );
}

function Tjedna({ liga, onPrikazi }: { liga: MojaLiga | null; onPrikazi: () => void }) {
  return liga ? <TjednaLiga liga={liga} onPrikazi={onPrikazi} /> : <KosturLige />;
}

/** Promoted last week: the celebration plays once, the first time the league opens; then the result is a small note. */
function useSlavlje(ishod: MojaLiga['ishod']): boolean {
  const [slavi] = useState(() => {
    if (!ishod || ishod.promjena <= 0) return false;
    const kljuc = `musculus-ishod-${ishod.tjedan}`;
    try {
      if (localStorage.getItem(kljuc)) return false;
      localStorage.setItem(kljuc, '1');
    } catch { /* private mode: celebrate every time */ }
    return true;
  });
  return slavi;
}

function TjednaLiga({ liga, onPrikazi }: { liga: MojaLiga; onPrikazi: () => void }) {
  const slavi = useSlavlje(liga.ishod);
  const [naziv] = LIGE[liga.liga];
  const grupa = liga.grupa;
  const n = grupa?.length ?? 0;
  const gore = liga.liga < LIGE.length - 1 ? liga.gore ?? 0 : 0;
  const dolje = liga.liga > 0 ? liga.dolje ?? 0 : 0;
  const lista: Natjecatelj[] = (grupa ?? []).map((c) => ({ ime: c.ime, vrijednost: c.xp, tekst: `${c.xp} XP`, ja: c.ja, podnaslov: c.rang }));
  const ja = grupa?.find((c) => c.ja);
  const zonaOd = (mjesto: number): Zona => (mjesto <= gore && n > 1 ? 'gore' : mjesto > n - dolje && n > 1 ? 'dolje' : null);
  const moja = ja ? zonaOd(ja.mjesto) : null;
  const gdjeGore = gore > 0 ? LIGE[liga.liga + 1][0] : undefined;
  const gdjeDolje = dolje > 0 ? LIGE[liga.liga - 1][0] : undefined;
  const odPodija = n >= 3 ? 3 : 0;
  const [izlog, setIzlog] = useState(false);
  return (
    <>
      {izlog && (
        <Izlog sjaj={sjajLige(liga.liga)} oznaka={`${naziv} League`} onZatvori={() => setIzlog(false)}
          grb={<GrbLige liga={liga.liga} velicina={210} sjaj vrti />}>
          <span className="stup" style={{ alignItems: 'center', gap: 4 }}>
            <h2 className="izlog-ime">{naziv} League</h2>
            <span className="izlog-opis">League {liga.liga + 1} of {LIGE.length}{liga.liga === LIGE.length - 1 ? ' · the top' : ''}</span>
          </span>
          <div className="izlog-kartica">
            <div className="red razmak" style={{ alignItems: 'flex-end' }}>
              <span className="stup" style={{ gap: 2 }}>
                <span className="sporedno mali">This week</span>
                <span className="izlog-broj">{ja ? redni(ja.mjesto) : '–'}{ja && <small style={{ fontSize: 16, color: '#A89E91' }}> of {n}</small>}</span>
              </span>
              <span className="stup" style={{ gap: 2, alignItems: 'flex-end' }}>
                <span className="sporedno mali">XP</span>
                <strong style={{ fontSize: 22 }}>{liga.xp}</strong>
              </span>
            </div>
            <span className="sporedno mali">
              {moja === 'gore' && gdjeGore ? `You're in the top ${gore}: Monday you go up to ${gdjeGore}.`
                : moja === 'dolje' && gdjeDolje ? `You're in the bottom ${dolje}: hold on or Monday you drop to ${gdjeDolje}.`
                  : gdjeGore ? `The top ${gore} go up to ${gdjeGore} on Monday.` : 'Stay in the group and keep the crown.'}
            </span>
            <Odbrojavanje />
          </div>
          <div className="izlog-kartica">
            <div className="ljestvica-rangova" style={{ alignItems: 'flex-end' }}>
              {LIGE.map(([ime], i) => (
                <span key={ime} className="stup" style={{ alignItems: 'center', gap: 4, fontSize: 11, color: i === liga.liga ? sjajLige(i) : '#6E655A', fontWeight: i === liga.liga ? 700 : 500 }}>
                  <GrbLige liga={i} velicina={i === liga.liga ? 40 : 30} zakljucan={i > liga.liga} />
                  {ime}
                </span>
              ))}
            </div>
            <span className="sporedno mali">Eight leagues, Mouse to Dragon. Each week the best of every group move up and the last ones drop.</span>
          </div>
        </Izlog>
      )}
      <section className={`liga-hero${slavi ? ' slavi' : ''}`} style={{ '--liga': bojaLige(liga.liga) } as CSSProperties} role={slavi ? 'status' : undefined}>
        {slavi && <span className="or-zatamni" aria-hidden="true" />}
        {slavi && Array.from({ length: 12 }, (_, i) => {
          const kut = (i / 12) * Math.PI * 2;
          const d = 110 + (i % 3) * 18;
          return <span key={`e${i}`} className="or-energija" aria-hidden="true" style={{ '--dx': `${(Math.cos(kut) * d).toFixed(1)}px`, '--dy': `${(Math.sin(kut) * d).toFixed(1)}px`, animationDelay: `${(0.25 + (i % 4) * 0.12).toFixed(2)}s` } as CSSProperties} />;
        })}
        {slavi && ISKRE.concat(ISKRE, ISKRE).map((c, i) => {
          const kut = (i / 18) * Math.PI * 2;
          return <span key={i} className="iskra-lige" aria-hidden="true" style={{ '--dx': `${Math.cos(kut) * (100 + (i % 3) * 34)}px`, '--dy': `${Math.sin(kut) * (80 + (i % 4) * 20)}px`, '--c': c, '--d': `${1.05 + (i % 5) * 0.06}s` } as CSSProperties} />;
        })}
        <button type="button" className="grb-gumb" aria-label={`${naziv} League: show it up close`} onClick={() => setIzlog(true)}>
          <GrbLige liga={liga.liga} velicina={140} sjaj />
        </button>
        {slavi && <span className="or-bljesak" aria-hidden="true" />}
        {slavi && <span className="oznaka-promaknut"><Ikona ime="gore" velicina={14} />Promoted</span>}
        {slavi ? <h2 className="liga-hero-dobrodoslica">Welcome to {naziv} League</h2> : <span className="liga-hero-naziv">{naziv} League</span>}
        {ja ? <span className="liga-hero-mjesto">{redni(ja.mjesto)} <small>of {n}</small></span> : <span className="liga-hero-mjesto">{liga.xp} <small>XP</small></span>}
        <div className="liga-hero-stat">
          {ja && <span><strong>{liga.xp}</strong> XP</span>}
          <Odbrojavanje />
          {moja === 'gore' && gdjeGore && <span className="gore"><Ikona ime="gore" velicina={14} />Going up</span>}
          {moja === 'dolje' && gdjeDolje && <span className="dolje"><Ikona ime="dolje" velicina={14} />Dropping</span>}
        </div>
      </section>
      {liga.ishod && <IshodTjedna ishod={liga.ishod} tjedan={liga.tjedan} slavi={slavi} />}
      {!liga.vidljiv && (
        <section className="kartica uska" style={{ gap: 6 }}>
          <span style={{ fontSize: 15 }}>
            {grupa
              ? 'You\'re off the DOTS ladder, and from next Monday off the weekly league. This week\'s group keeps you to the end.'
              : 'You\'re hidden from the weekly league and the DOTS ladder. Your friend leagues still show you.'}
          </span>
          <button type="button" className="tekst-gumb" style={{ alignSelf: 'flex-start' }} onClick={onPrikazi}>Show me again</button>
        </section>
      )}
      {grupa ? (
        <>
          <Motivacija lista={lista} gore={gore} dolje={dolje} gdjeGore={gdjeGore} gdjeDolje={gdjeDolje} />
          <section className="kartica" style={{ gap: 6 }}>
            <div className="stup" style={{ gap: 0 }}>
              <h2 style={{ fontSize: 18 }}>This week's group</h2>
              <span className="sporedno mali">{naziv} League · {n === 1 ? 'just you so far' : `${n} people`}</span>
            </div>
            {gore > 0 && gore <= odPodija && n > 1 && <span className="zona-oznaka gore" style={{ padding: '2px 0 0' }}><Ikona ime="gore" velicina={14} />{tekstGore(gore, gdjeGore!)} on Monday</span>}
            {odPodija > 0 && <Podij prva={lista.slice(0, 3)} />}
            <ol className="lista-lige" start={odPodija + 1}>
              {gore > odPodija && n > 1 && <ZonaOznaka zona="gore" tekst={tekstGore(gore, gdjeGore!)} />}
              {grupa.map((c, i) => i < odPodija ? null : (
                <Fragment key={c.mjesto}>
                  {i === n - dolje && dolje > 0 && n > 1 && <ZonaOznaka zona="dolje" tekst={tekstDolje(dolje, gdjeDolje!)} />}
                  <RedLige mjesto={c.mjesto} c={lista[i]} najvise={lista[0].vrijednost} zona={zonaOd(c.mjesto)} />
                </Fragment>
              ))}
            </ol>
          </section>
        </>
      ) : liga.vidljiv && (
        <section className="kartica motivacija">
          <span className="red" style={{ gap: 12, alignItems: 'flex-start' }}>
            <span className="motivacija-ikona jak"><Ikona ime="plamen" velicina={18} /></span>
            <span className="stup" style={{ gap: 2 }}>
              <strong style={{ fontSize: 17 }}>Your group is waiting</strong>
              <span className="sporedno" style={{ fontSize: 14 }}>Finish a workout this week and you're put in a group with up to 20 people from the {naziv} League.</span>
            </span>
          </span>
          <Link to="/" className="gumb glavni"><Ikona ime="plamen" velicina={18} />Train now</Link>
        </section>
      )}
      <PravilaLige liga={liga.liga} />
    </>
  );
}

const ISKRE = ['var(--gold)', 'var(--primary)', 'var(--emerald)', 'var(--diamond)', 'var(--platinum)', 'var(--mythic)'];

function IshodTjedna({ ishod, tjedan, slavi }: { ishod: NonNullable<MojaLiga['ishod']>; tjedan: string; slavi: boolean }) {
  const mjesto = `${redni(ishod.mjesto)} of ${ishod.od}`;
  // Usually last week; after a week off, the last week you were in a group.
  const prosli = dodajDane(new Date(`${tjedan}T12:00:00`), -7).toISOString().slice(0, 10) === ishod.tjedan;
  const kada = prosli ? 'Last week' : `Your last league week (from ${kratkiDatum(new Date(`${ishod.tjedan}T12:00:00`))})`;
  const tekst = ishod.promjena > 0 ? `You moved up to ${LIGE[ishod.liga][0]}!` : ishod.promjena < 0 ? `You dropped to ${LIGE[ishod.liga][0]}.` : `You stayed in ${LIGE[ishod.liga][0]}.`;
  return (
    <div className="red" style={{ gap: 10, padding: '10px 12px', borderRadius: 12, background: ishod.promjena > 0 ? 'var(--reward-soft)' : 'var(--chip)' }}>
      <Ikona ime={ishod.promjena > 0 ? 'gore' : ishod.promjena < 0 ? 'dolje' : 'zastava'} velicina={18} />
      <span style={{ fontSize: 14 }}>{kada}: {mjesto} with {ishod.xp} XP. {!slavi && <strong>{tekst}</strong>}{ishod.promjena < 0 ? ' A good week gets it back.' : ''}</span>
    </div>
  );
}

// -- Name and visibility -----------------------------------------------------------------------------------------

function UrediIme({ liga, onGotovo }: { liga: MojaLiga; onGotovo: (promijenjeno: boolean) => void }) {
  const [ime, setIme] = useState(liga.ime);
  const [vidljiv, setVidljiv] = useState(liga.vidljiv);
  const [radi, setRadi] = useState(false);
  const [greska, setGreska] = useState<string | null>(null);
  const spremi = async () => {
    setRadi(true);
    setGreska(null);
    try {
      await postaviIgraca(ime, vidljiv);
      onGotovo(true);
    } catch (e) {
      setGreska((e as Error).message);
      setRadi(false);
    }
  };
  return createPortal(
    <Sheet naslov="How others see you" onZatvori={() => onGotovo(false)}>
      <label className="polje">
        <span>Name</span>
        <input value={ime} maxLength={24} onChange={(e) => setIme(e.target.value)} autoComplete="nickname" />
      </label>
      <label className="red razmak" style={{ minHeight: 48 }}>
        <span className="stup" style={{ gap: 0 }}>
          <span>Show me in the weekly league</span>
          <span className="sporedno mali">and on the DOTS ladder. Friend leagues show you either way.</span>
        </span>
        <input type="checkbox" checked={vidljiv} onChange={(e) => setVidljiv(e.target.checked)} style={{ width: 22, height: 22 }} />
      </label>
      <span className="sporedno mali">Others see your name, rank, weekly XP and DOTS score. Never your weights, bodyweight, age or measurements.</span>
      {greska && <span role="alert" className="mali" style={{ color: 'var(--danger)' }}>{greska}</span>}
      <button type="button" className="gumb glavni" disabled={radi || !ime.trim()} onClick={() => void spremi()}>{radi ? 'Saving…' : 'Save'}</button>
    </Sheet>,
    document.body
  );
}

// -- Invite --------------------------------------------------------------------------------------------------

function PozivnicaKartica() {
  const kod = usePozivnica();
  const navigate = useNavigate();
  const [p, setP] = useState<{ kod: string; pozivnica: Pozivnica | null } | null>(null);
  const [greska, setGreska] = useState<string | null>(null);
  const [radi, setRadi] = useState(false);
  const [pokusaj, setPokusaj] = useState(0);

  useEffect(() => {
    if (!kod) return;
    let ziv = true;
    dohvatiPozivnicu(kod).then(
      (pozivnica) => {
        if (!ziv) return;
        // Already in it: straight there.
        if (pozivnica?.clan) {
          zaboraviPozivnicu();
          navigate(`/liga/${pozivnica.id}`);
        } else setP({ kod, pozivnica });
      },
      (e: Error) => { if (ziv) setGreska(e.message); }
    );
    return () => { ziv = false; };
  }, [kod, navigate, pokusaj]);

  if (!kod) return null;
  if (greska) return <Greska tekst={greska} onPonovo={() => { setGreska(null); setRadi(false); setPokusaj((n) => n + 1); }} />;
  if (!p || p.kod !== kod) return <section className="kartica uska"><span className="sporedno">Opening your invite…</span></section>;
  if (!p.pozivnica || p.pozivnica.izbacen) {
    return (
      <section className="kartica uska" style={{ gap: 6 }}>
        <span style={{ fontSize: 15 }}>{p.pozivnica ? `You were removed from ${p.pozivnica.ime}, so this link doesn't work for you.` : 'This invite link doesn\'t work anymore. Ask for a new one.'}</span>
        <button type="button" className="tekst-gumb" style={{ alignSelf: 'flex-start' }} onClick={zaboraviPozivnicu}>OK</button>
      </section>
    );
  }
  const pz = p.pozivnica;
  const pridruzi = async () => {
    setRadi(true);
    try {
      const id = await pridruziSe(kod);
      zaboraviPozivnicu();
      navigate(`/liga/${id}`);
    } catch (e) {
      setGreska((e as Error).message);
      setRadi(false);
    }
  };
  return (
    <section className="kartica" style={{ gap: 10, borderColor: 'var(--primary)' }}>
      <span className="oznaka plava">You're invited</span>
      <h2 style={{ fontSize: 20 }}>Join {pz.ime}?</h2>
      <span className="sporedno" style={{ fontSize: 14 }}>
        {pz.vlasnik ? `Run by ${pz.vlasnik}` : 'A friend league'} · {pz.clanova === 1 ? '1 person' : `${pz.clanova} people`}. You'll see each other's weekly XP and strength, never weights or bodyweight.
      </span>
      <div className="red" style={{ gap: 8 }}>
        <button type="button" className="gumb glavni" style={{ flex: 3 }} disabled={radi} onClick={() => void pridruzi()}>{radi ? 'Joining…' : 'Join'}</button>
        <button type="button" className="gumb" style={{ flex: 2, minHeight: 56 }} disabled={radi} onClick={zaboraviPozivnicu}>Not now</button>
      </div>
    </section>
  );
}

// -- Friends -----------------------------------------------------------------------------------------------------

interface PrijateljskaLiga extends MalaLigaKratko { detalji: MalaLiga | null }

/** Your friend leagues with who leads each one, loaded together so the list shows the race, not just names. */
async function prijateljskeLige(): Promise<PrijateljskaLiga[]> {
  const lige = await mojeMaleLige();
  const detalji = await Promise.all(lige.map((l) => malaLiga(l.id).catch(() => null)));
  return lige.map((l, i) => ({ ...l, detalji: detalji[i] }));
}

function Prijatelji() {
  const lige = useUcitaj<PrijateljskaLiga[]>(prijateljskeLige);
  const [nova, setNova] = useState(false);
  if (lige.greska && !lige.podaci) return <Greska tekst={lige.greska} onPonovo={lige.osvjezi} />;
  if (!lige.podaci) return <KosturLige />;
  return (
    <>
      {lige.podaci.length === 0 ? (
        <section className="liga-hero" style={{ '--liga': 'var(--primary)' } as CSSProperties}>
          <div className="hrpa" aria-hidden="true">{['Ana K.', 'You', 'Marko P.'].map((n) => <Avatar key={n} ime={n} velicina={52} ja={n === 'You'} />)}</div>
          <h2 style={{ fontSize: 22 }}>Train with your friends</h2>
          <span className="sporedno" style={{ fontSize: 14 }}>Make a league, send the link, and race each other for the most XP every week. It starts over every Monday, so anyone can win next week.</span>
        </section>
      ) : (
        <>
          <div className="red" style={{ justifyContent: 'flex-end' }}><Odbrojavanje prefiks="Resets in" /></div>
          <ul className="stup" style={{ listStyle: 'none', margin: 0, padding: 0, gap: 12 }}>
            {lige.podaci.map((m) => <KarticaMaleLige key={m.id} m={m} />)}
          </ul>
        </>
      )}
      <button type="button" className={`gumb ${lige.podaci.length === 0 ? 'glavni' : ''}`} onClick={() => setNova(true)}><Ikona ime="plus" velicina={18} />Create a league</button>
      <span className="sporedno mali" style={{ textAlign: 'center' }}>Got a link from a friend? Open it and you can join from here.</span>
      {nova && <NovaLiga onZatvori={() => setNova(false)} />}
    </>
  );
}

/**
 * A friend league in short: its name, the people at the top with rank and this week's XP (you always among them), and
 * the invite link one tap away. Tapping the table opens the whole league.
 */
function KarticaMaleLige({ m }: { m: PrijateljskaLiga }) {
  const [kopirano, setKopirano] = useState(false);
  const clanovi = [...(m.detalji?.clanovi ?? [])].sort((a, b) => b.xp - a.xp);
  const ja = clanovi.findIndex((c) => c.ja);
  // The top three, and you under them when you're further down.
  const prikaz = clanovi.map((c, i) => ({ c, mjesto: i + 1 })).filter(({ mjesto }) => mjesto <= 3 || mjesto === ja + 1);
  const sam = clanovi.length <= 1;
  const pozovi = async () => {
    if (!m.detalji) return;
    setKopirano((await podijeliPozivnicu(m.ime, m.detalji.kod)) === 'kopirano');
  };
  return (
    <li className="kartica mala-liga">
      <div className="red razmak" style={{ gap: 8 }}>
        <Link to={`/liga/${m.id}`} className="mala-liga-ime"><h2 style={{ fontSize: 18 }}>{m.ime}</h2></Link>
        {m.detalji && (
          <button type="button" className="tekst-gumb mali red" style={{ gap: 6, flex: 'none' }} onClick={() => void pozovi()}>
            <Ikona ime="podijeli" velicina={16} />{kopirano ? 'Link copied' : 'Invite'}
          </button>
        )}
      </div>
      <Link to={`/liga/${m.id}`} className="mala-liga-tablica" aria-label={`${m.ime}: open the league`}>
        {clanovi.length > 0 ? (
          <ol className="mini-tablica">
            {prikaz.map(({ c, mjesto }) => (
              <li key={mjesto} className={c.ja ? 'ja' : ''}>
                <span className="mini-mjesto">{mjesto}</span>
                <Avatar ime={c.ime} velicina={30} ja={c.ja} />
                <span className="stup mini-ime">
                  <strong>{c.ime}{c.ja ? <span className="sporedno"> · you</span> : null}</strong>
                  {c.rang && <span className="sporedno mali">{c.rang}</span>}
                </span>
                <span className="mini-xp">{c.xp} XP</span>
              </li>
            ))}
          </ol>
        ) : <span className="sporedno">Open to see the table</span>}
        <span className="red razmak sporedno mali" style={{ gap: 8 }}>
          <span>{sam ? 'Just you so far. Invite friends to race them.' : stanjeUMaloj(clanovi)}</span>
          <span className="red" style={{ gap: 2, flex: 'none' }}>{clanovi.length > prikaz.length ? `All ${clanovi.length}` : 'Open'}<Ikona ime="strelica" velicina={14} /></span>
        </span>
      </Link>
    </li>
  );
}

function NovaLiga({ onZatvori }: { onZatvori: () => void }) {
  const [ime, setIme] = useState('');
  const [radi, setRadi] = useState(false);
  const [greska, setGreska] = useState<string | null>(null);
  const navigate = useNavigate();
  const stvori = async () => {
    setRadi(true);
    setGreska(null);
    try {
      const { id } = await stvoriMaluLigu(ime);
      onZatvori();
      navigate(`/liga/${id}`, { state: { nova: true } });
    } catch (e) {
      setGreska((e as Error).message);
      setRadi(false);
    }
  };
  return createPortal(
    <Sheet naslov="New league" onZatvori={onZatvori}>
      <label className="polje">
        <span>Name</span>
        <input value={ime} maxLength={40} placeholder="Gym crew" onChange={(e) => setIme(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && ime.trim()) void stvori(); }} />
      </label>
      <span className="sporedno mali">You'll get a link to send to your friends. Up to 50 people.</span>
      {greska && <span role="alert" className="mali" style={{ color: 'var(--danger)' }}>{greska}</span>}
      <button type="button" className="gumb glavni" disabled={radi || !ime.trim()} onClick={() => void stvori()}>{radi ? 'Creating…' : 'Create'}</button>
    </Sheet>,
    document.body
  );
}

// -- Strength ----------------------------------------------------------------------------------------------------

function Snaga() {
  const ljestvica = useUcitaj<DotsLjestvica>(dotsLjestvica);
  const l = ljestvica.podaci;
  const lista: Natjecatelj[] = (l?.lista ?? []).map((r) => ({ ime: r.ime, vrijednost: Number(r.dots), tekst: String(Math.round(Number(r.dots))), ja: r.ja, podnaslov: r.rang }));
  const odPodija = lista.length >= 3 ? 3 : 0;
  return (
    <>
      <MojDots objasnjenje={false} />
      {ljestvica.greska && !l && <Greska tekst={ljestvica.greska} onPonovo={ljestvica.osvjezi} />}
      {!l && !ljestvica.greska && <span className="sporedno">Loading the ladder…</span>}
      {l && (
        <section className="kartica" style={{ gap: 6 }}>
          <div className="red razmak">
            <h2 style={{ fontSize: 18 }}>Strongest lifters</h2>
            {l.mjesto && <span className="sporedno mali">You're {redni(l.mjesto)} of {l.od}</span>}
          </div>
          {l.lista.length === 0 ? (
            <span className="sporedno" style={{ fontSize: 14 }}>Nobody on the ladder yet. It fills in as people log the bench, squat and deadlift.</span>
          ) : (
            <>
              {odPodija > 0 && <Podij prva={lista.slice(0, 3)} />}
              <ol className="lista-lige">
                {l.lista.map((r, i) => i < odPodija ? null : <RedLige key={`${r.mjesto}-${r.ime}`} mjesto={r.mjesto} c={lista[i]} najvise={lista[0].vrijednost} />)}
              </ol>
            </>
          )}
        </section>
      )}
      <DotsObjasnjenje />
    </>
  );
}
