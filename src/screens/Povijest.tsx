import { useMemo, useState } from 'react';
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { obrisiTrening } from '../akcije';
import { Ikona } from '../components/Ikona';
import { Natrag } from '../components/Natrag';
import { OcjenaKrug } from '../components/OcjenaKrug';
import { Trazilica } from '../components/Trazilica';
import { Ucitavanje } from '../components/Ucitavanje';
import { ocijeniTrening } from '../lib/ocjenaTreninga';
import { misicVjezbe, NAZIV_MISICA } from '../data/vjezbe';
import { useJosUcitava, useStanje } from '../kontekst';
import { najtezaSerija } from '../lib/analiza';
import { mn, oznakaNapora, opisSerije, trajanje } from '../lib/format';
import { spremiDatoteku } from '../lib/datoteka';
import { imeIzvoza, treningUTekst } from '../lib/izvozTreninga';
import { mojiRezultati } from '../lib/mojiRezultati';
import { daniMjeseca, odgovara, pomakniMjesec, trazenaVjezba, zapisi, type Zapis } from '../lib/povijest';
import { DANI_KRATKO, danasKljuc, formatDatum } from '../lib/vrijeme';
import type { Trening } from '../types';

/** One workout in the list: the day in a tile, its name, and how long and how much, or the set a search is about. */
function RedTreninga({ z, upit }: { z: Zapis; upit: string }) {
  const { p } = useStanje();
  const d = new Date(z.t.datum);
  const trazena = upit ? trazenaVjezba(z, upit, p.vjezbe) : undefined;
  const v = trazena ? p.vjezbe.get(trazena) : undefined;
  const najbolja = v && z.vjezbe.get(trazena!)!;
  // One real number of that day: its best record, else the heaviest set of its first lift with a weight, or of its first exercise.
  const rekord = !najbolja && z.rekord && p.vjezbe.get(z.rekord.vjezbaId) ? z.rekord : undefined;
  const glavna = rekord ? p.vjezbe.get(rekord.vjezbaId) : [...z.vjezbe.keys()].map((id) => p.vjezbe.get(id)).filter((x) => !!x).sort((a, b) => Number(b.tip === 'kg') - Number(a.tip === 'kg'))[0];
  return (
    <li>
      <Link to={`/povijest/${z.t.id}`} className="popis-red pov-red">
        <span className={`pov-dan${z.t.vrsta === 'oporavak' ? ' oporavak' : ''}`} aria-hidden="true"><strong>{d.getDate()}</strong>{DANI_KRATKO[(d.getDay() + 6) % 7]}</span>
        <span className="stup" style={{ gap: 0, flex: 1, minWidth: 0 }}>
          <strong className="pov-naziv"><span>{z.t.danNaziv}</span>{z.rekord && <span className="pr-pecat">PR</span>}</strong>
          <span className="sr">{formatDatum(d, true)}. </span>
          {v && najbolja && <span className="sporedno">{v.naziv}: {opisSerije(najtezaSerija(najbolja), v)}</span>}
          {!najbolja && glavna && <span className="pov-serija"><span>{glavna.naziv.replace(/\s*\([^)]*\)$/, '')}</span> <b className={rekord && 'zlatna'}>{opisSerije(rekord?.serija ?? najtezaSerija(z.vjezbe.get(glavna.id)!), glavna)}</b></span>}
        </span>
        <span className="sporedno tablicni pov-desno">{trajanje(z.minuta)}</span>
        <Ikona ime="strelica" velicina={18} />
      </Link>
    </li>
  );
}

const nazivMjeseca = (k: string) => new Date(`${k}-15T12:00:00`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });

/** A month at a glance: every trained day filled in, a dot for a PR. A day with one workout opens it. */
function Kalendar({ mjesec, prvi, svi, odabran, onMjesec, onDan }: {
  mjesec: string; prvi: string; svi: Map<string, Zapis[]>; odabran: string | null; onMjesec: (m: string) => void; onDan: (dan: string) => void;
}) {
  const danas = danasKljuc();
  return (
    <section className="kartica kalendar" aria-label="Calendar">
      <div className="red razmak">
        <h2 aria-live="polite">{nazivMjeseca(mjesec)}</h2>
        <span className="red" style={{ gap: 4 }}>
          <button type="button" className="ikona-gumb tihi" aria-label="Previous month" disabled={mjesec <= prvi} onClick={() => onMjesec(pomakniMjesec(mjesec, -1))}><Ikona ime="natrag" velicina={20} /></button>
          <button type="button" className="ikona-gumb tihi" aria-label="Next month" disabled={mjesec >= danas.slice(0, 7)} onClick={() => onMjesec(pomakniMjesec(mjesec, 1))}><Ikona ime="strelica" velicina={20} /></button>
        </span>
      </div>
      <div className="kal-mreza">
        {DANI_KRATKO.map((d) => <span key={d} className="kal-ime" aria-hidden="true">{d.slice(0, 2)}</span>)}
        {daniMjeseca(mjesec).map((d, i) => {
          if (!d) return <span key={i} />;
          const k = danasKljuc(d);
          const z = svi.get(k) ?? [];
          const trening = z.some((x) => x.t.vrsta !== 'oporavak');
          const opis = z.length ? z.map((x) => x.t.danNaziv).join(' and ') : 'no workout';
          return (
            <button key={k} type="button" disabled={k > danas} aria-label={`${formatDatum(d, true)}: ${opis}`} aria-pressed={odabran === k}
              className={`kal-dan${trening ? ' odraden' : z.length ? ' oporavak' : ''}${k === danas ? ' danas' : ''}`} onClick={() => onDan(k)}>
              {d.getDate()}{z.some((x) => x.rekord) && <i aria-hidden="true" />}
            </button>
          );
        })}
      </div>
    </section>
  );
}

const PO_STRANICI = 40;

export function Povijest() {
  const { p, pr } = useStanje();
  const navigate = useNavigate();
  // Kept in the address, so coming back from a workout lands on the same month and search.
  const [par, setPar] = useSearchParams();
  const kartica = par.get('t') === 'vjezbe' ? 'vjezbe' : 'treninzi';
  const upit = par.get('q') ?? '';
  const postavi = (x: Record<string, string | null>) => {
    // From the address itself: the router's own copy is as old as the last drawing, so a quick second tap would undo the first.
    const n = new URLSearchParams(window.location.search);
    for (const [k, v] of Object.entries(x)) if (v) n.set(k, v); else n.delete(k);
    setPar(n, { replace: true });
  };
  const [koliko, setKoliko] = useState(PO_STRANICI);
  // The search takes a row only once it's asked for; what was searched for before keeps it open.
  const [trazi, setTrazi] = useState<'ne' | 'da' | 'sad'>(upit ? 'da' : 'ne');
  const trazilica = trazi !== 'ne' || !!upit;

  const sve = useMemo(() => zapisi(p.treninzi, p.serije, p.vjezbe, pr.kilaza), [p, pr.kilaza]);
  const poDanu = useMemo(() => {
    const m = new Map<string, Zapis[]>();
    for (const z of sve) m.set(z.dan, [z, ...(m.get(z.dan) ?? [])]);
    return m;
  }, [sve]);
  const ovaj = danasKljuc().slice(0, 7);
  const prvi = sve.at(-1)?.dan.slice(0, 7) ?? ovaj;
  const trazeni = par.get('m') ?? '';
  const mjesec = /^\d{4}-\d{2}$/.test(trazeni) && trazeni >= prvi && trazeni <= ovaj ? trazeni : ovaj;
  const dan = par.get('d')?.startsWith(mjesec) ? par.get('d') : null;

  const vjezbe = useMemo(() => mojiRezultati(p, pr.kilaza).sort((a, b) => a.v.naziv.localeCompare(b.v.naziv, 'en')), [p, pr.kilaza]);
  const nadjeneVjezbe = vjezbe.filter(({ v }) => odgovara(`${v.naziv} ${NAZIV_MISICA[misicVjezbe(v)]}`, upit));

  const nadjeni = kartica === 'treninzi' && upit.trim() ? sve.filter((z) => odgovara(z.tekst, upit)) : null;
  const uMjesecu = sve.filter((z) => z.dan.startsWith(mjesec));
  const prikazani = dan ? poDanu.get(dan) ?? [] : uMjesecu;
  const treninga = uMjesecu.filter((z) => z.t.vrsta !== 'oporavak');
  const prMjeseca = uMjesecu.reduce((a, z) => a + (z.rekord?.koliko ?? 0), 0);
  const poMjesecu = new Map<string, Zapis[]>();
  for (const z of nadjeni?.slice(0, koliko) ?? []) poMjesecu.set(z.dan.slice(0, 7), [...(poMjesecu.get(z.dan.slice(0, 7)) ?? []), z]);

  function otvoriDan(k: string) {
    const z = poDanu.get(k) ?? [];
    if (z.length === 1) navigate(`/povijest/${z[0].t.id}`);
    else postavi({ d: dan === k ? null : k, m: mjesec === ovaj ? null : mjesec });
  }

  return (
    <main className="ekran">
      <div className="red razmak">
        <h1>History</h1>
        <span className="red" style={{ gap: 8 }}>
          {sve.length > 0 && (
            <button type="button" className="ikona-gumb" aria-label={trazilica ? 'Close search' : 'Search'} aria-expanded={trazilica} onClick={() => { setTrazi(trazilica ? 'ne' : 'sad'); if (upit) postavi({ q: null }); }}><Ikona ime={trazilica ? 'zatvori' : 'trazi'} velicina={20} /></button>
          )}
          <Link to="/povijest/novi" className="ikona-gumb" aria-label="Past workout"><Ikona ime="plus" velicina={20} /></Link>
        </span>
      </div>
      <div className="segmenti" role="tablist">
        <button type="button" role="tab" aria-selected={kartica === 'treninzi'} onClick={() => postavi({ t: null })}>Workouts</button>
        <button type="button" role="tab" aria-selected={kartica === 'vjezbe'} onClick={() => postavi({ t: 'vjezbe' })}>Exercises</button>
      </div>
      {sve.length > 0 && trazilica && (
        <Trazilica fokus={trazi === 'sad'} vrijednost={upit} onChange={(v) => { setKoliko(PO_STRANICI); postavi({ q: v }); }} ime="Search history" primjer={kartica === 'vjezbe' ? 'Exercise or muscle' : 'Exercise, note or month'} />
      )}

      {kartica === 'treninzi' && (sve.length === 0 ? (
        <>
          <Kalendar mjesec={ovaj} prvi={ovaj} svi={poDanu} odabran={null} onMjesec={() => {}} onDan={(k) => navigate(`/povijest/novi?dan=${k}`)} />
          <section className="kartica">
            <h2>No workouts yet</h2>
            <span className="sporedno">Every workout fills its day. Did one before you got here? Tap the day and write it in.</span>
            <Link to="/" className="gumb glavni">Go to today's workout</Link>
          </section>
        </>
      ) : nadjeni ? (
        <>
          <span className="sporedno" role="status">{nadjeni.length ? `${mn(nadjeni.length, 'workout')} found` : `Nothing for "${upit.trim()}". Try an exercise, like bench, or a month.`}</span>
          {[...poMjesecu].map(([m, lista]) => (
            <section key={m} className="stup">
              <h2>{nazivMjeseca(m)}</h2>
              <ul className="popis kartica">{lista.map((z) => <RedTreninga key={z.t.id} z={z} upit={upit} />)}</ul>
            </section>
          ))}
          {nadjeni.length > koliko && <button type="button" className="gumb" onClick={() => setKoliko(koliko + PO_STRANICI)}>Show more</button>}
        </>
      ) : (
        <>
          <div className="pov-heroj">
            <span className="heroj-broj">{treninga.length}</span>
            <span className="stup" style={{ gap: 4 }}>
              <strong>{treninga.length === 1 ? 'workout' : 'workouts'} in {nazivMjeseca(mjesec).split(' ')[0]}</strong>
              {treninga.length > 0 && <span className="sporedno">{trajanje(treninga.reduce((a, z) => a + z.minuta, 0))}{prMjeseca > 0 && ` · ${prMjeseca === 1 ? '1 PR' : `${prMjeseca} PRs`}`}</span>}
              {mjesec === ovaj && pr.niz > 0 && <span className="sporedno">Streak <strong style={{ color: 'var(--reward)', fontSize: 'inherit' }}>{mn(pr.niz, 'week')}</strong></span>}
            </span>
          </div>
          <Kalendar mjesec={mjesec} prvi={prvi} svi={poDanu} odabran={dan} onMjesec={(m) => postavi({ m: m === ovaj ? null : m, d: null })} onDan={otvoriDan} />
          <div className="red razmak">
            <h2>{dan ? formatDatum(new Date(`${dan}T12:00:00`), true) : 'Workouts'}</h2>
            {dan && <button type="button" className="tekst-gumb" style={{ minHeight: 32 }} onClick={() => postavi({ d: null })}>Whole month</button>}
          </div>
          {prikazani.length > 0 ? (
            <ul className="popis kartica">{prikazani.map((z) => <RedTreninga key={z.t.id} z={z} upit="" />)}</ul>
          ) : (
            <section className="kartica" style={{ alignItems: 'flex-start' }}>
              <span>{dan ? 'Nothing logged that day.' : 'Nothing logged this month.'}</span>
              {dan && <Link to={`/povijest/novi?dan=${dan}`} className="gumb mali"><Ikona ime="plus" velicina={16} />Add a workout for it</Link>}
            </section>
          )}
        </>
      ))}

      {kartica === 'vjezbe' && (vjezbe.length === 0 ? (
        <p className="prazno">Every exercise you do will show up here, with a chart and your PRs.</p>
      ) : nadjeneVjezbe.length === 0 ? (
        <p className="sporedno" role="status">You haven't done anything called "{upit.trim()}" yet.</p>
      ) : (
        <ul className="popis kartica">
          {nadjeneVjezbe.map(({ v, tekst }) => (
            <li key={v.id}>
              <Link to={`/vjezba/${v.id}?dio=rezultati`} className="popis-red">
                <span className="stup" style={{ gap: 0, minWidth: 0 }}><strong>{v.naziv}</strong><span className="sporedno mali">{NAZIV_MISICA[misicVjezbe(v)]}</span></span>
                <span className="red" style={{ gap: 4 }}><span className="sporedno vrijednost">{tekst}</span><Ikona ime="strelica" velicina={18} /></span>
              </Link>
            </li>
          ))}
        </ul>
      ))}
      {kartica === 'vjezbe' && <Link to={`/vjezbe${upit.trim() && !nadjeneVjezbe.length ? `?q=${encodeURIComponent(upit.trim())}` : ''}`} className="gumb">Browse all exercises</Link>}
    </main>
  );
}

export function TreningDetalj() {
  const { id } = useParams();
  const { p } = useStanje();
  const navigate = useNavigate();
  const [potvrda, setPotvrda] = useState(false);
  const josUcitava = useJosUcitava();
  const t = p.treninzi.find((x) => x.id === Number(id));
  // A workout written down a moment ago may not be in the live data yet.
  if (!t) return josUcitava ? <Ucitavanje /> : <Navigate to="/povijest" replace />;
  const serije = p.serije.filter((s) => s.treningId === t.id).sort((a, b) => a.id! - b.id!);
  const redoslijed = [...new Set(serije.map((s) => s.vjezbaId))];
  const min = t.zavrseno ? (new Date(t.zavrseno).getTime() - new Date(t.datum).getTime()) / 60000 : 0;

  return (
    <main className="ekran">
      <div className="stup" style={{ gap: 4 }}>
        <div className="red zaglavlje"><Natrag /><h1>{t.danNaziv}</h1></div>
        <span className="sporedno">{formatDatum(new Date(t.datum), true)}{new Date(t.datum).getFullYear() !== new Date().getFullYear() ? ` ${new Date(t.datum).getFullYear()}` : ''} · {trajanje(min)}{(t.xp ?? 0) > 0 ? ` · +${t.xp} XP` : ''}</span>
        <span className="sporedno mali">{[t.zagrijavanje && 'warm-up', t.zglobovi && 'joint mobility', t.istezanje && 'stretching'].filter(Boolean).join(' · ') || 'No warm-up ticked'}{t.naknadno ? ' · added later' : ''}</span>
      </div>
      {t.zavrseno && !t.vrsta && <OcjenaTreningaKartica t={t} />}
      {redoslijed.map((vid) => {
        const v = p.vjezbe.get(vid);
        const ove = serije.filter((s) => s.vjezbaId === vid);
        const radne = ove.filter((s) => !s.zagrijavanje);
        return (
          <section key={vid} className="kartica">
            <Link to={`/vjezba/${vid}?dio=rezultati`} className="red razmak"><h2>{v?.naziv ?? vid}</h2><Ikona ime="strelica" velicina={18} /></Link>
            <ol className="stup" style={{ listStyle: 'none', margin: 0, padding: 0, gap: 4 }}>
              {ove.map((s) => (
                <li key={s.id} className="red razmak tablicni">
                  <span className="sporedno">{s.zagrijavanje ? <span className="zag-oznaka">W</span> : radne.indexOf(s) + 1}</span>
                  <span>{v && opisSerije(s, v)}{oznakaNapora(s) && <span className="sporedno"> · {oznakaNapora(s)}</span>}</span>
                </li>
              ))}
            </ol>
          </section>
        );
      })}
      <Link to={`/povijest/${t.id}/uredi`} className="gumb"><Ikona ime="olovka" velicina={18} />Edit sets</Link>
      <Izvoz t={t} />
      {potvrda ? (
        <div className="kartica">
          <p>Delete this workout with all its sets and points?</p>
          <div className="red">
            <button type="button" className="gumb opasan" onClick={async () => { await obrisiTrening(t.id!); navigate('/povijest', { replace: true }); }}>Delete</button>
            <button type="button" className="gumb" onClick={() => setPotvrda(false)}>Cancel</button>
          </div>
        </div>
      ) : (
        <button type="button" className="gumb opasan" onClick={() => setPotvrda(true)}><Ikona ime="kanta" velicina={18} />Delete workout</button>
      )}
    </main>
  );
}

/** The workout as a text file, or copied as text. */
function Izvoz({ t }: { t: Trening }) {
  const { p } = useStanje();
  const [kopirano, setKopirano] = useState(false);
  const tekst = () => treningUTekst(t, p);
  return (
    <section className="stup" style={{ gap: 8 }}>
      <div className="red" style={{ gap: 8 }}>
        <button type="button" className="gumb" style={{ flex: 1 }}
          onClick={() => void spremiDatoteku(new Blob([tekst()], { type: 'text/plain' }), imeIzvoza(t))}>
          <Ikona ime="podijeli" velicina={18} />Export
        </button>
        <button type="button" className="gumb" style={{ flex: 1 }}
          onClick={() => void navigator.clipboard.writeText(tekst()).then(() => setKopirano(true), () => setKopirano(false))}>
          {kopirano ? 'Copied' : 'Copy as text'}
        </button>
      </div>
      <span className="sporedno mali">All sets as a text file, plus the basics about you.</span>
    </section>
  );
}

/** The workout's score, with what it's made of. */
function OcjenaTreningaKartica({ t }: { t: Trening }) {
  const { p, pr } = useStanje();
  const o = ocijeniTrening(t, p.serije, p.vjezbe, pr.kilaza);
  return (
    <section className="kartica red" style={{ gap: 16, flexDirection: 'row', alignItems: 'center' }}>
      <OcjenaKrug bodovi={o.bodovi} velicina={64} />
      <span className="stup" style={{ gap: 4 }}>
        <strong>{o.naziv} workout</strong>
        <span className="sporedno" style={{ fontSize: 14 }}>
          {o.plan ? `${o.serije} of ${o.plan} sets` : `${o.serije} sets`}{o.vjezbi ? ` · ${o.bolje} of ${o.vjezbi} beat last time` : ''}{o.rekordi ? ` · ${o.rekordi === 1 ? '1 PR' : `${o.rekordi} PRs`}` : ''}
        </span>
      </span>
    </section>
  );
}
