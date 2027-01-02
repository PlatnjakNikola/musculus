import { useCallback, useEffect, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Ikona } from '../components/Ikona';
import { DotsObjasnjenje, LIGE, MojDots } from '../components/LigaDijelovi';
import { Avatar, GrbLige, Mjesto, Podij, RedLige, redni, stanjeUMaloj, type Natjecatelj } from '../components/LigaPrikaz';
import { PrijateljiKartice, PrijateljiPostavke } from '../components/PrijateljiKartice';
import { PrijavaImena } from '../components/PrijavaImena';
import { naLjestvici, Poredak, PutIPravila, RangHero } from '../components/RangLige';
import { Sheet } from '../components/Sheet';
import { useStanje } from '../kontekst';
import {
  dotsLjestvica, malaLiga, mojeMaleLige, objaviRang, podijeliPozivnicu, postaviIgraca, pozivnica as dohvatiPozivnicu, pridruziSe, rangLigeServer, stvoriMaluLigu, ucitajPrijatelje,
  type DotsLjestvica, type MalaLiga, type MalaLigaKratko, type Pozivnica, type Prijatelji as PrijateljiServer, type RangServer
} from '../lib/liga';
import { uskladiZaLigu } from '../lib/oblak';
import { usePozivnica, zaboraviPozivnicu } from '../lib/pozivnica';
import { useRacun } from '../lib/racun';
import { mn } from '../lib/format';
import { prevedi } from '../lib/jezik';
import { prevediRedak } from '../lib/jezikJsx';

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

/** Before anything is shown: the latest workouts go up, your place with them, then the standings. */
async function svjeziRang(): Promise<RangServer> {
  await uskladiZaLigu();
  await objaviRang();
  return rangLigeServer();
}

const Greska = ({ tekst, onPonovo, onOdustani }: { tekst: string; onPonovo: () => void; onOdustani?: () => void }) => (
  <section className="kartica uska" role="alert" style={{ gap: 8 }}>
    <span style={{ fontSize: '1rem' }}>{tekst}</span>
    <span className="red" style={{ gap: 20 }}>
      <button type="button" className="tekst-gumb" onClick={onPonovo}>{prevedi('Try again')}</button>
      {onOdustani && <button type="button" className="tekst-gumb" onClick={onOdustani}>{prevedi('Not now')}</button>}
    </span>
  </section>
);

export default function LigaRacun() {
  const { hash } = useLocation();
  // A message about friends opens here (#prijatelji).
  const [kartica, setKartica] = useState<'tjedna' | 'prijatelji' | 'dots'>(hash === '#prijatelji' ? 'prijatelji' : 'tjedna');
  const liga = useUcitaj(svjeziRang);
  // Settings links here with #ime to open the name sheet straight away.
  const [uredi, setUredi] = useState(hash === '#ime');
  const navigate = useNavigate();
  const racun = useRacun();
  const l = liga.podaci;

  return (
    <main className="ekran">
      <div className="red razmak" style={{ alignItems: 'flex-end' }}>
        <h1>{prevedi('League')}</h1>
        {l && (
          <button type="button" className="cip ime-cip" onClick={() => setUredi(true)} aria-label={prevedi('Shown as {0}, change your name', l.ime)}>
            <span className="ime-cip-tekst">{l.ime}</span>
            <Ikona ime="olovka" velicina={15} />
          </button>
        )}
      </div>
      <p className="sporedno" style={{ marginTop: -8 }}>{prevediRedak('How much you train. How strong you are is your <0>rank</0>', (x) => <Link to="/napredak" className="u-recenici">{x}</Link>)}.</p>
      {racun.sukob && <Link to="/postavke/racun" className="mali" style={{ color: 'var(--reward)', fontWeight: 600 }}>{prevedi('Your account has a question: what to do with the workouts on this phone')}</Link>}
      <PozivnicaKartica />
      <div className="segmenti" role="tablist" aria-label={prevedi('League type')}>
        <button type="button" role="tab" aria-selected={kartica === 'tjedna'} onClick={() => setKartica('tjedna')}>{prevedi('Global')}</button>
        <button type="button" role="tab" aria-selected={kartica === 'prijatelji'} onClick={() => setKartica('prijatelji')}>{prevedi('Friends')}</button>
        <button type="button" role="tab" aria-selected={kartica === 'dots'} onClick={() => setKartica('dots')}>{prevedi('Strength')}</button>
      </div>
      {kartica === 'tjedna' && <Globalno s={l} greska={liga.greska} onPonovo={liga.osvjezi} onPrikazi={() => setUredi(true)} />}
      {kartica === 'prijatelji' && <Prijatelji spremno={!liga.ucitava} />}
      {kartica === 'dots' && <Snaga />}
      {uredi && l && <UrediIme liga={l} onGotovo={(promijenjeno) => {
        setUredi(false);
        if (location.hash) navigate('/liga', { replace: true });
        if (promijenjeno) liga.osvjezi();
      }} />}
    </main>
  );
}

// -- Global: the ladder ------------------------------------------------------------------------------------------

function KosturLige() {
  return (
    <section className="kartica" aria-busy="true" style={{ gap: 12 }}>
      <span className="kostur" style={{ width: 140 }} />
      <span className="kostur" style={{ width: '100%', height: 48 }} />
      <span className="kostur" style={{ width: '100%', height: 48 }} />
      <span className="sr">{prevedi('Loading the standings…')}</span>
    </section>
  );
}

/** Your place on the ladder (worked out on this phone), then the season's standings from the server. */
function Globalno({ s, greska, onPonovo, onPrikazi }: { s: RangServer | null; greska: string | null; onPonovo: () => void; onPrikazi: () => void }) {
  const { pr } = useStanje();
  const r = pr.rangLige;
  return (
    <>
      <RangHero r={r} mjesto={s?.mjesto ? { mjesto: s.mjesto, od: s.od } : null} />
      {s && !s.vidljiv && (
        <section className="kartica uska" style={{ gap: 8 }}>
          <span style={{ fontSize: '1rem' }}>{prevedi('You\'re hidden from the standings and the DOTS ladder. Your friend leagues still show you.')}</span>
          <button type="button" className="tekst-gumb" style={{ alignSelf: 'flex-start' }} onClick={onPrikazi}>{prevedi('Show me again')}</button>
        </section>
      )}
      {s ? <Poredak s={s} /> : greska ? <Greska tekst={greska} onPonovo={onPonovo} /> : <KosturLige />}
      <PutIPravila liga={r.liga} legende={s?.legende} />
      {s && <PrijavaImena ljestvica="Global" ljudi={naLjestvici([s.vrh, s.oko, s.legende]).filter((c) => !c.ja).map((c) => ({ ime: c.ime, mjesto: c.mjesto, rezultat: `${LIGE[c.liga][0]}, ${c.xp} XP` }))} />}
    </>
  );
}

// -- Name and visibility -----------------------------------------------------------------------------------------

function UrediIme({ liga, onGotovo }: { liga: { ime: string; vidljiv: boolean }; onGotovo: (promijenjeno: boolean) => void }) {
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
    <Sheet naslov={prevedi('How others see you')} onZatvori={() => onGotovo(false)}>
      <label className="polje">
        <span>{prevedi('Name')}</span>
        <input value={ime} maxLength={24} onChange={(e) => setIme(e.target.value)} autoComplete="nickname" />
      </label>
      <label className="red razmak" style={{ minHeight: 48 }}>
        <span className="stup" style={{ gap: 0 }}>
          <span>{prevedi('Show me in the standings')}</span>
          <span className="sporedno mali">{prevedi('and on the DOTS ladder. Friend leagues show you either way.')}</span>
        </span>
        <input type="checkbox" checked={vidljiv} onChange={(e) => setVidljiv(e.target.checked)} />
      </label>
      <span className="sporedno mali">{prevedi('Others see your name, rank, league and DOTS score. Never your weights, bodyweight, age or measurements.')}</span>
      {greska && <span role="alert" className="mali" style={{ color: 'var(--danger)' }}>{greska}</span>}
      <button type="button" className="gumb glavni" disabled={radi || !ime.trim()} onClick={() => void spremi()}>{radi ? prevedi('Saving…') : prevedi('Save')}</button>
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
  // A league that is full stays full: there has to be a way past the invitation, too.
  if (greska) return <Greska tekst={greska} onPonovo={() => { setGreska(null); setRadi(false); setPokusaj((n) => n + 1); }} onOdustani={() => { setGreska(null); setRadi(false); setP(null); zaboraviPozivnicu(); }} />;
  if (!p || p.kod !== kod) return <section className="kartica uska"><span className="sporedno">{prevedi('Opening your invite…')}</span></section>;
  if (!p.pozivnica || p.pozivnica.izbacen) {
    return (
      <section className="kartica uska" style={{ gap: 8 }}>
        <span style={{ fontSize: '1rem' }}>{p.pozivnica ? prevedi('You were removed from {0}, so this link doesn\'t work for you.', p.pozivnica.ime) : prevedi('This invite link doesn\'t work anymore. Ask for a new one.')}</span>
        <button type="button" className="tekst-gumb" style={{ alignSelf: 'flex-start' }} onClick={zaboraviPozivnicu}>{prevedi('OK')}</button>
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
    <section className="kartica" style={{ gap: 12, borderColor: 'var(--text)' }}>
      <h2>{prevedi('Join {0}', pz.ime)}?</h2>
      <span className="sporedno" style={{ fontSize: '.875rem' }}>
        {prevedi('{0} · {1}. You\'ll see each other\'s league, XP, strength and how much of the week is done, never weights or bodyweight.', pz.vlasnik ? prevedi('Run by {0}', pz.vlasnik) : prevedi('A friend league'), mn(pz.clanova, 'person', 'people'))}
      </span>
      <div className="red" style={{ gap: 8 }}>
        <button type="button" className="gumb glavni" style={{ flex: 3 }} disabled={radi} onClick={() => void pridruzi()}>{radi ? prevedi('Joining…') : prevedi('Join')}</button>
        <button type="button" className="gumb" style={{ flex: 2, minHeight: 56 }} disabled={radi} onClick={zaboraviPozivnicu}>{prevedi('Not now')}</button>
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

/** `spremno`: this phone's latest workouts have gone up, so the duel shows them. */
function Prijatelji({ spremno }: { spremno: boolean }) {
  const lige = useUcitaj<PrijateljskaLiga[]>(prijateljskeLige);
  // Without it (offline, or the server doesn't have friends yet) the leagues still show.
  const druzenje = useUcitaj<PrijateljiServer | null>(async () => (spremno ? ucitajPrijatelje().catch(() => null) : null), [spremno]);
  const [nova, setNova] = useState(false);
  if (lige.greska && !lige.podaci) return <Greska tekst={lige.greska} onPonovo={lige.osvjezi} />;
  if (!lige.podaci) return <KosturLige />;
  return (
    <>
      {lige.podaci.length === 0 ? (
        <section className="liga-hero" style={{ '--liga': 'var(--silver-fill)' } as CSSProperties}>
          <div className="hrpa" aria-hidden="true">{['Ana K.', prevedi('You'), 'Marko P.'].map((n) => <Avatar key={n} ime={n} velicina={52} ja={n === 'You'} />)}</div>
          <h2>{prevedi('Train with your friends')}</h2>
          <span className="sporedno" style={{ fontSize: '.875rem' }}>{prevedi('Every week you get a duel with one of them.')}</span>
        </section>
      ) : (
        <>
          {druzenje.podaci ? <PrijateljiKartice p={druzenje.podaci} /> : druzenje.ucitava && <KosturLige />}
          <ul className="stup" style={{ listStyle: 'none', margin: 0, padding: 0, gap: 12 }}>
            {lige.podaci.map((m) => <KarticaMaleLige key={m.id} m={m} />)}
          </ul>
        </>
      )}
      <button type="button" className={`gumb ${lige.podaci.length === 0 ? 'glavni' : ''}`} onClick={() => setNova(true)}><Ikona ime="plus" velicina={18} />{prevedi('Create a league')}</button>
      <span className="sporedno mali" style={{ textAlign: 'center' }}>{prevedi('Got a link from a friend? Open it to join.')}</span>
      {lige.podaci.length > 0 && druzenje.podaci && <PrijateljiPostavke p={druzenje.podaci} onPromjena={druzenje.osvjezi} />}
      {nova && <NovaLiga onZatvori={() => setNova(false)} />}
    </>
  );
}

/**
 * A friend league in short: its name, the people at the top with rank and their place on the ladder (you always among them), and
 * the invite link one tap away. Tapping the table opens the whole league.
 */
function KarticaMaleLige({ m }: { m: PrijateljskaLiga }) {
  const [kopirano, setKopirano] = useState(false);
  const clanovi = [...(m.detalji?.clanovi ?? [])].sort((a, b) => b.bodovi - a.bodovi);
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
        <Link to={`/liga/${m.id}`} className="mala-liga-ime"><h2>{m.ime}</h2></Link>
        {m.detalji && (
          <button type="button" className="tekst-gumb mali red" style={{ gap: 8, flex: 'none' }} onClick={() => void pozovi()}>
            <Ikona ime="podijeli" velicina={16} />{kopirano ? prevedi('Link copied') : prevedi('Invite')}
          </button>
        )}
      </div>
      <Link to={`/liga/${m.id}`} className="mala-liga-tablica" aria-label={prevedi('{0}: open the league', m.ime)}>
        {clanovi.length > 0 ? (
          <ol className="mini-tablica">
            {prikaz.map(({ c, mjesto }) => (
              <li key={mjesto} className={c.ja ? 'ja' : ''}>
                <span className="mini-mjesto">{mjesto}</span>
                <Avatar ime={c.ime} velicina={30} ja={c.ja} />
                <span className="stup mini-ime">
                  <strong>{c.ime}{c.ja && <span className="sr">{' '}{prevedi('(you)')}</span>}</strong>
                  {c.rang && <span className="sporedno mali">{c.rang}</span>}
                </span>
                <span className="mini-xp red" style={{ gap: 4 }}><GrbLige liga={c.liga} velicina={18} /><Mjesto liga={c.liga} divizija={c.divizija} velicina={6} /></span>
              </li>
            ))}
          </ol>
        ) : <span className="sporedno">{prevedi('Open to see the table')}</span>}
        <span className="red razmak sporedno mali" style={{ gap: 8 }}>
          <span>{sam ? prevedi('Just you so far. Invite friends to climb with them.') : stanjeUMaloj(clanovi)}</span>
          <span className="red" style={{ gap: 4, flex: 'none' }}>{clanovi.length > prikaz.length ? prevedi('All {0}#people', clanovi.length) : prevedi('Open')}<Ikona ime="strelica" velicina={14} /></span>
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
    <Sheet naslov={prevedi('New league')} onZatvori={onZatvori}>
      <label className="polje">
        <span>{prevedi('Name')}</span>
        <input autoComplete="off" value={ime} maxLength={40} placeholder={prevedi('Gym crew')} onChange={(e) => setIme(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && ime.trim() && !radi) void stvori(); }} />
      </label>
      <span className="sporedno mali">{prevedi('You\'ll get a link to send to your friends. Up to 50 people.')}</span>
      {greska && <span role="alert" className="mali" style={{ color: 'var(--danger)' }}>{greska}</span>}
      <button type="button" className="gumb glavni" disabled={radi || !ime.trim()} onClick={() => void stvori()}>{radi ? prevedi('Creating…') : prevedi('Create')}</button>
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
      <MojDots />
      {ljestvica.greska && !l && <Greska tekst={ljestvica.greska} onPonovo={ljestvica.osvjezi} />}
      {!l && !ljestvica.greska && <span className="sporedno">{prevedi('Loading the ladder…')}</span>}
      {l && (
        <section className="kartica" style={{ gap: 8 }}>
          <div className="red razmak">
            <h2>{prevedi('Strongest lifters')}</h2>
            {l.mjesto && <span className="sporedno mali">{prevedi('You\'re {0} of {1}', redni(l.mjesto), l.od)}</span>}
          </div>
          {l.lista.length === 0 ? (
            <span className="sporedno" style={{ fontSize: '.875rem' }}>{prevedi('Nobody on the ladder yet.')}</span>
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
      {l && <PrijavaImena ljestvica="Strength" ljudi={l.lista.filter((r) => !r.ja).map((r) => ({ ime: r.ime, mjesto: r.mjesto, rezultat: `${Math.round(Number(r.dots))} DOTS` }))} />}
    </>
  );
}
