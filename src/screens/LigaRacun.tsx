import { Fragment, useCallback, useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate } from 'react-router-dom';
import { Ikona } from '../components/Ikona';
import { DotsObjasnjenje, LIGE, MojDots, OpisLige, preostaloDana, tekstDana, TjedniXp } from '../components/LigaDijelovi';
import { Sheet } from '../components/Sheet';
import {
  azurirajLigu, dotsLjestvica, mojaLiga, mojeMaleLige, postaviIgraca, pozivnica as dohvatiPozivnicu, pridruziSe, stvoriMaluLigu,
  type DotsLjestvica, type MalaLigaKratko, type MojaLiga, type Pozivnica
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
        <button type="button" role="tab" aria-selected={kartica === 'tjedna'} onClick={() => setKartica('tjedna')}>Weekly</button>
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

function Tjedna({ liga, onPrikazi }: { liga: MojaLiga | null; onPrikazi: () => void }) {
  if (!liga) return <span className="sporedno">Loading your league…</span>;
  const [naziv, boja] = LIGE[liga.liga];
  return (
    <>
      <section className="kartica" style={{ gap: 6 }}>
        <div className="red razmak">
          <span className="oznaka" style={{ color: boja }}>{naziv} league</span>
          <span className="sporedno mali">{tekstDana(preostaloDana())}</span>
        </div>
        <span className="broj" style={{ fontSize: 36, color: 'var(--reward)' }}>{liga.xp} XP</span>
        {liga.ishod && <IshodTjedna ishod={liga.ishod} tjedan={liga.tjedan} />}
      </section>
      {!liga.vidljiv && (
        <section className="kartica uska" style={{ gap: 6 }}>
          <span style={{ fontSize: 15 }}>
            {liga.grupa
              ? 'You\'re off the DOTS ladder, and from next Monday off the weekly league. This week\'s group keeps you to the end.'
              : 'You\'re hidden from the weekly league and the DOTS ladder. Your friend leagues still show you.'}
          </span>
          <button type="button" className="tekst-gumb" style={{ alignSelf: 'flex-start' }} onClick={onPrikazi}>Show me again</button>
        </section>
      )}
      {liga.grupa ? (
        <Grupa liga={liga} />
      ) : liga.vidljiv && (
        <section className="kartica uska">
          <span style={{ fontSize: 15 }}>Finish a workout this week and you're put in a group with up to 20 people from the {naziv} league.</span>
        </section>
      )}
      <TjedniXp naslov="Your last 8 weeks" bezBroja />
      <OpisLige moja={liga.liga} />
    </>
  );
}

function IshodTjedna({ ishod, tjedan }: { ishod: NonNullable<MojaLiga['ishod']>; tjedan: string }) {
  const mjesto = `${redni(ishod.mjesto)} of ${ishod.od}`;
  // Usually last week; after a week off, the last week you were in a group.
  const prosli = dodajDane(new Date(`${tjedan}T12:00:00`), -7).toISOString().slice(0, 10) === ishod.tjedan;
  const kada = prosli ? 'Last week' : `Your last league week (from ${kratkiDatum(new Date(`${ishod.tjedan}T12:00:00`))})`;
  const tekst = ishod.promjena > 0 ? `You moved up to ${LIGE[ishod.liga][0]}!` : ishod.promjena < 0 ? `You dropped to ${LIGE[ishod.liga][0]}.` : `You stayed in ${LIGE[ishod.liga][0]}.`;
  return (
    <div className="red" style={{ gap: 10, padding: '10px 12px', borderRadius: 12, background: ishod.promjena > 0 ? 'var(--reward-soft)' : 'var(--chip)', marginTop: 4 }}>
      <Ikona ime={ishod.promjena > 0 ? 'gore' : 'zastava'} velicina={18} />
      <span style={{ fontSize: 14 }}>{kada}: {mjesto} with {ishod.xp} XP. <strong>{tekst}</strong></span>
    </div>
  );
}

const redni = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th')}`;

function Grupa({ liga }: { liga: MojaLiga }) {
  const clanovi = liga.grupa!;
  const n = clanovi.length;
  const gore = liga.liga < LIGE.length - 1 ? liga.gore ?? 0 : 0;
  const dolje = liga.liga > 0 ? liga.dolje ?? 0 : 0;
  return (
    <section className="kartica" style={{ gap: 4 }}>
      <div className="red razmak">
        <h2 style={{ fontSize: 18 }}>Your group</h2>
        <span className="sporedno mali">{n === 1 ? 'Just you so far' : `${n} people`}</span>
      </div>
      <ol className="tablica-lige">
        {clanovi.map((c, i) => (
          <Fragment key={c.mjesto}>
            {i === 0 && gore > 0 && <Zona boja="var(--emerald)" tekst={`Top ${gore} move up to ${LIGE[liga.liga + 1][0]}`} />}
            {i === n - dolje && dolje > 0 && <Zona boja="var(--danger)" tekst={`Bottom ${dolje} move down to ${LIGE[liga.liga - 1][0]}`} />}
            <RedTablice mjesto={c.mjesto} ime={c.ime} rang={c.rang} vrijednost={`${c.xp} XP`} ja={c.ja}
              boja={i < gore ? 'var(--emerald)' : i >= n - dolje ? 'var(--danger)' : undefined} />
          </Fragment>
        ))}
      </ol>
    </section>
  );
}

function Zona({ boja, tekst }: { boja: string; tekst: string }) {
  return <li aria-hidden="true" className="oznaka" style={{ color: boja, padding: '10px 10px 2px', fontSize: 11 }}>{tekst}</li>;
}

export function RedTablice({ mjesto, ime, rang, vrijednost, ja, boja, dodatak }: { mjesto: number; ime: string; rang: string | null; vrijednost: string; ja: boolean; boja?: string; dodatak?: ReactNode }) {
  return (
    <li className="red" aria-current={ja ? 'true' : undefined}
      style={{ gap: 12, minHeight: 52, padding: '4px 10px', borderRadius: 12, background: ja ? 'var(--primary-soft)' : undefined }}>
      <span className="broj" style={{ width: 26, textAlign: 'right', color: boja ?? 'var(--text2)' }}>{mjesto}</span>
      <span className="stup" style={{ flex: 1, gap: 0, minWidth: 0 }}>
        <span style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{ime}{ja && <span className="sporedno" style={{ fontWeight: 500 }}> · you</span>}</span>
        {rang && <span className="sporedno mali">{rang}</span>}
      </span>
      <span className="broj" style={{ fontSize: 15 }}>{vrijednost}</span>
      {dodatak}
    </li>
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

function Prijatelji() {
  const lige = useUcitaj<MalaLigaKratko[]>(mojeMaleLige);
  const [nova, setNova] = useState(false);
  if (lige.greska && !lige.podaci) return <Greska tekst={lige.greska} onPonovo={lige.osvjezi} />;
  if (!lige.podaci) return <span className="sporedno">Loading your leagues…</span>;
  return (
    <>
      {lige.podaci.length === 0 ? (
        <section className="kartica" style={{ gap: 8 }}>
          <h2 style={{ fontSize: 18 }}>Train with your friends</h2>
          <span className="sporedno" style={{ fontSize: 14 }}>Make a league, share the link, and see each other's weekly XP and strength. It starts over every Monday.</span>
        </section>
      ) : (
        <ul className="stup" style={{ listStyle: 'none', margin: 0, padding: 0, gap: 10 }}>
          {lige.podaci.map((m) => (
            <li key={m.id}>
              <Link to={`/liga/${m.id}`} className="kartica uska red" style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <span className="stup" style={{ flex: 1, gap: 2, minWidth: 0 }}>
                  <strong style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{m.ime}</strong>
                  <span className="sporedno mali">{m.clanova === 1 ? 'Just you so far' : `${m.clanova} people · you're ${redni(m.mjesto)} this week`}</span>
                </span>
                <Ikona ime="strelica" velicina={18} />
              </Link>
            </li>
          ))}
        </ul>
      )}
      <button type="button" className="gumb" onClick={() => setNova(true)}><Ikona ime="plus" velicina={18} />Create a league</button>
      {nova && <NovaLiga onZatvori={() => setNova(false)} />}
    </>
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
  return (
    <>
      <MojDots objasnjenje={false} />
      {ljestvica.greska && !l && <Greska tekst={ljestvica.greska} onPonovo={ljestvica.osvjezi} />}
      {!l && !ljestvica.greska && <span className="sporedno">Loading the ladder…</span>}
      {l && (
        <section className="kartica" style={{ gap: 4 }}>
          <div className="red razmak">
            <h2 style={{ fontSize: 18 }}>Strongest lifters</h2>
            {l.mjesto && <span className="sporedno mali">You're {redni(l.mjesto)} of {l.od}</span>}
          </div>
          {l.lista.length === 0 ? (
            <span className="sporedno" style={{ fontSize: 14 }}>Nobody on the ladder yet. It fills in as people log the bench, squat and deadlift.</span>
          ) : (
            <ol className="tablica-lige">
              {l.lista.map((r) => <RedTablice key={`${r.mjesto}-${r.ime}`} mjesto={r.mjesto} ime={r.ime} rang={r.rang} vrijednost={String(Math.round(Number(r.dots)))} ja={r.ja} />)}
            </ol>
          )}
        </section>
      )}
      <DotsObjasnjenje />
    </>
  );
}
