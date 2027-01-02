import { useMemo, useState } from 'react';
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { obrisiTrening } from '../akcije';
import { ImeVjezbe } from '../components/ImeVjezbe';
import { Ikona } from '../components/Ikona';
import { Natrag } from '../components/Natrag';
import { DodajSliku, SlikaTreninga } from '../components/SlikaTreninga';
import { OcjenaKrug } from '../components/OcjenaKrug';
import { Trazilica } from '../components/Trazilica';
import { Ucitavanje } from '../components/Ucitavanje';
import { ocijeniTrening } from '../lib/ocjenaTreninga';
import { useJosUcitava, useStanje } from '../kontekst';
import { najtezaSerija, rekordneSerije } from '../lib/analiza';
import { DRUGA_SPRAVA, imeIOprema, iznimkaNapora, mn, opisSerije, trajanje } from '../lib/format';
import { spremiDatoteku } from '../lib/datoteka';
import { imeIzvoza, treningUTekst } from '../lib/izvozTreninga';
import { imaRaspored, jeDanTreninga } from '../lib/raspored';
import { daniMjeseca, odgovara, pomakniMjesec, trazenaVjezba, zapisi, type Zapis } from '../lib/povijest';
import { useSlika } from '../lib/slike';
import { DANI_KRATKO, danasKljuc, formatDatum } from '../lib/vrijeme';
import type { Trening } from '../types';
import { lokala, rijec } from '../lib/jezik';
import { prevedi } from '../lib/jezik';
import { prevediRedak } from '../lib/jezikJsx';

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
          {v && najbolja && <span className="sporedno"><ImeVjezbe v={v} />: {opisSerije(najtezaSerija(najbolja), v)}</span>}
          {!najbolja && glavna && <span className="pov-serija"><span><ImeVjezbe v={glavna} /></span> <b className={rekord && 'zlatna'}>{opisSerije(rekord?.serija ?? najtezaSerija(z.vjezbe.get(glavna.id)!), glavna)}</b></span>}
        </span>
        <span className="sporedno tablicni pov-desno">{trajanje(z.minuta)}</span>
        <Ikona ime="strelica" velicina={18} />
      </Link>
    </li>
  );
}

const nazivMjeseca = (k: string) => new Date(`${k}-15T12:00:00`).toLocaleDateString(lokala, { month: 'long', year: 'numeric' });

/** A month at a glance: every trained day filled in, a dot for a PR, a ring for a training day still ahead. A day with one workout opens it. */
function Kalendar({ mjesec, prvi, svi, odabran, onMjesec, onDan }: {
  mjesec: string; prvi: string; svi: Map<string, Zapis[]>; odabran: string | null; onMjesec: (m: string) => void; onDan: (dan: string) => void;
}) {
  const danas = danasKljuc();
  const { p } = useStanje();
  return (
    <section className="kartica kalendar" aria-label={prevedi('Calendar')}>
      <div className="red razmak">
        <h2 aria-live="polite">{nazivMjeseca(mjesec)}</h2>
        <span className="red" style={{ gap: 4 }}>
          <button type="button" className="ikona-gumb tihi" aria-label={prevedi('Previous month')} disabled={mjesec <= prvi} onClick={() => onMjesec(pomakniMjesec(mjesec, -1))}><Ikona ime="natrag" velicina={20} /></button>
          <button type="button" className="ikona-gumb tihi" aria-label={prevedi('Next month')} disabled={mjesec >= danas.slice(0, 7)} onClick={() => onMjesec(pomakniMjesec(mjesec, 1))}><Ikona ime="strelica" velicina={20} /></button>
        </span>
      </div>
      <div className="kal-mreza">
        {DANI_KRATKO.map((d) => <span key={d} className="kal-ime" aria-hidden="true">{d.slice(0, 2)}</span>)}
        {daniMjeseca(mjesec).map((d, i) => {
          if (!d) return <span key={i} />;
          const k = danasKljuc(d);
          const z = svi.get(k) ?? [];
          const trening = z.some((x) => x.t.vrsta !== 'oporavak');
          const planiran = k > danas && !!p.plan && imaRaspored(p.profil) && jeDanTreninga(p.profil, d);
          const opis = planiran ? prevedi('training day') : z.length ? z.map((x) => x.t.danNaziv).join(` ${prevedi('and')} `) : prevedi('no workout');
          return (
            <button key={k} type="button" disabled={k > danas} aria-label={`${formatDatum(d, true)}: ${opis}`} aria-pressed={odabran === k}
              className={`kal-dan${trening ? ' odraden' : z.length ? ' oporavak' : ''}${k === danas ? ' danas' : ''}${planiran ? ' planiran' : ''}`} onClick={() => onDan(k)}>
              {d.getDate()}{z.some((x) => x.rekord) && <i aria-hidden="true" />}
            </button>
          );
        })}
      </div>
    </section>
  );
}

/** The way to the plan, under the days it fills. */
function RedPlana() {
  const { p } = useStanje();
  if (!p.plan?.dani.length) return null;
  return (
    <Link to="/plan" className="popis-red red-plana">
      <span className="stup" style={{ gap: 0, flex: 1, minWidth: 0 }}>
        <strong>{prevedi('Your plan')}</strong>
        <span className="sporedno mali">{p.plan.dani.map((d) => d.naziv).join(', ')}</span>
      </span>
      <Ikona ime="strelica" velicina={18} />
    </Link>
  );
}

const PO_STRANICI = 40;

export function Povijest() {
  const { p, pr } = useStanje();
  const navigate = useNavigate();
  // Kept in the address, so coming back from a workout lands on the same month and search.
  const [par, setPar] = useSearchParams();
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

  const nadjeni = upit.trim() ? sve.filter((z) => odgovara(z.tekst, upit)) : null;
  const uMjesecu = sve.filter((z) => z.dan.startsWith(mjesec));
  // On the first days of a month its list is still empty: the last workouts stand there, under their own month.
  const prosli = mjesec === ovaj && !dan && !uMjesecu.length ? sve[0]?.dan.slice(0, 7) : undefined;
  const prikazani = dan ? poDanu.get(dan) ?? [] : prosli ? sve.filter((z) => z.dan.startsWith(prosli)).slice(0, 5) : uMjesecu;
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
        <div className="red zaglavlje"><Natrag /><h1>{prevedi('History')}</h1></div>
        <span className="red" style={{ gap: 8 }}>
          {sve.length > 0 && (
            <button type="button" className="ikona-gumb" aria-label={trazilica ? prevedi('Close search') : prevedi('Search')} aria-expanded={trazilica} onClick={() => { setTrazi(trazilica ? 'ne' : 'sad'); if (upit) postavi({ q: null }); }}><Ikona ime={trazilica ? 'zatvori' : 'trazi'} velicina={20} /></button>
          )}
          <Link to="/povijest/novi" className="ikona-gumb" aria-label={prevedi('Past workout')}><Ikona ime="plus" velicina={20} /></Link>
        </span>
      </div>
      {sve.length > 0 && trazilica && (
        <Trazilica fokus={trazi === 'sad'} vrijednost={upit} onChange={(v) => { setKoliko(PO_STRANICI); postavi({ q: v }); }} ime={prevedi('Search history')} primjer={prevedi('Exercise, note or month')} />
      )}

      {sve.length === 0 ? (
        <>
          <Kalendar mjesec={ovaj} prvi={ovaj} svi={poDanu} odabran={null} onMjesec={() => {}} onDan={(k) => navigate(`/povijest/novi?dan=${k}`)} />
          <RedPlana />
          <section className="kartica">
            <h2>{prevedi('No workouts yet')}</h2>
            <span className="sporedno">{prevedi('Every workout fills its day. Did one before you got here? Tap the day and write it in.')}</span>
            <Link to="/" className="gumb glavni">{prevedi('Go to today\'s workout')}</Link>
          </section>
        </>
      ) : nadjeni ? (
        <>
          <span className="sporedno" role="status">{nadjeni.length ? prevedi('{0} found', mn(nadjeni.length, 'workout')) : prevedi('Nothing for "{0}". Try an exercise, like bench, or a month.', upit.trim())}</span>
          {[...poMjesecu].map(([m, lista]) => (
            <section key={m} className="stup">
              <h2>{nazivMjeseca(m)}</h2>
              <ul className="popis kartica">{lista.map((z) => <RedTreninga key={z.t.id} z={z} upit={upit} />)}</ul>
            </section>
          ))}
          {nadjeni.length > koliko && <button type="button" className="gumb" onClick={() => setKoliko(koliko + PO_STRANICI)}>{prevedi('Show more')}</button>}
        </>
      ) : (
        <>
          <div className="pov-heroj">
            <span className="heroj-broj">{treninga.length}</span>
            <span className="stup" style={{ gap: 4 }}>
              <strong>{prevedi('{0} in {1}#month', rijec(treninga.length, 'workout'), nazivMjeseca(mjesec).split(' ')[0])}</strong>
              {treninga.length > 0 && <span className="sporedno">{trajanje(treninga.reduce((a, z) => a + z.minuta, 0))}{prMjeseca > 0 && ` · ${mn(prMjeseca, 'PR')}`}</span>}
              {mjesec === ovaj && pr.niz > 0 && <span className="sporedno">{prevediRedak('Streak {0}', <strong style={{ color: 'var(--reward)', fontSize: 'inherit' }}>{mn(pr.niz, 'week')}</strong>)}</span>}
            </span>
          </div>
          <Kalendar mjesec={mjesec} prvi={prvi} svi={poDanu} odabran={dan} onMjesec={(m) => postavi({ m: m === ovaj ? null : m, d: null })} onDan={otvoriDan} />
          <RedPlana />
          <section className="stup">
            <div className="red razmak">
              <h2>{dan ? formatDatum(new Date(`${dan}T12:00:00`), true) : prosli ? nazivMjeseca(prosli) : prevedi('Workouts')}</h2>
              {dan && <button type="button" className="tekst-gumb" style={{ minHeight: 32 }} onClick={() => postavi({ d: null })}>{prevedi('Whole month')}</button>}
            </div>
            {prikazani.length > 0 ? (
              <ul className="popis kartica">{prikazani.map((z) => <RedTreninga key={z.t.id} z={z} upit="" />)}</ul>
            ) : (
              <div className="kartica" style={{ alignItems: 'flex-start' }}>
                <span>{dan ? prevedi('Nothing logged that day.') : prevedi('Nothing logged this month.')}</span>
                {dan && <Link to={`/povijest/novi?dan=${dan}`} className="gumb mali"><Ikona ime="plus" velicina={16} />{prevedi('Add a workout for it')}</Link>}
              </div>
            )}
          </section>
        </>
      )}
    </main>
  );
}

export function TreningDetalj() {
  const { id } = useParams();
  const { p, pr } = useStanje();
  const navigate = useNavigate();
  const [potvrda, setPotvrda] = useState(false);
  const josUcitava = useJosUcitava();
  const t = p.treninzi.find((x) => x.id === Number(id));
  const slika = useSlika(t);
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
        <span className="sporedno mali">{[t.zagrijavanje && prevedi('warm-up'), t.zglobovi && prevedi('joint mobility'), t.istezanje && prevedi('stretching')].filter(Boolean).join(' · ') || prevedi('No warm-up ticked')}{t.naknadno ? prevedi(' · added later') : ''}</span>
      </div>
      {slika && <SlikaTreninga t={t} slika={slika} />}
      {t.zavrseno && !t.vrsta && <OcjenaTreningaKartica t={t} />}
      {redoslijed.map((vid) => {
        const v = p.vjezbe.get(vid);
        const ove = serije.filter((s) => s.vjezbaId === vid);
        const radne = ove.filter((s) => !s.zagrijavanje);
        const rekordne = rekordneSerije(t.id!, p.serije.filter((s) => s.vjezbaId === vid && !s.zagrijavanje), p.vjezbe, pr.kilaza);
        return (
          <section key={vid} className="kartica vjezba-dan">
            <Link to={`/vjezba/${vid}?dio=povijest`} className="red razmak">
              <h2>{v ? <ImeVjezbe v={v} /> : vid}</h2>
              <span className="red sporedno">{v && <span>{imeIOprema(v)[1]}</span>}<Ikona ime="strelica" velicina={18} /></span>
            </Link>
            <ol>
              {ove.map((s) => (
                <li key={s.id} className="tablicni">
                  <span className="sporedno">{s.zagrijavanje ? <span className="zag-oznaka">W</span> : radne.indexOf(s) + 1}</span>
                  <span className={rekordne.has(s.id!) ? 'zlatna' : undefined}>{v && opisSerije(s, v)}</span>
                  {rekordne.has(s.id!) && <span className="pr-pecat">PR</span>}
                  {iznimkaNapora(s) && <span className="sporedno mali">{iznimkaNapora(s)}</span>}
                </li>
              ))}
            </ol>
            {ove.some((s) => s.drugaSprava) && <span className="sporedno mali">{DRUGA_SPRAVA}</span>}
          </section>
        );
      })}
      {slika === null && t.zavrseno && <DodajSliku t={t} />}
      <Link to={`/povijest/${t.id}/uredi`} className="gumb"><Ikona ime="olovka" velicina={18} />{prevedi('Edit sets')}</Link>
      <Izvoz t={t} />
      {potvrda ? (
        <div className="kartica">
          <p>{prevedi('Delete this workout with all its sets{0}', slika ? prevedi(', points and the photo') : prevedi(' and points'))}?</p>
          <div className="red">
            <button type="button" className="gumb opasan" onClick={async () => { await obrisiTrening(t.id!); navigate('/povijest', { replace: true }); }}>{prevedi('Delete')}</button>
            <button type="button" className="gumb" onClick={() => setPotvrda(false)}>{prevedi('Cancel')}</button>
          </div>
        </div>
      ) : (
        <button type="button" className="gumb opasan" onClick={() => setPotvrda(true)}><Ikona ime="kanta" velicina={18} />{prevedi('Delete workout')}</button>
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
          <Ikona ime="podijeli" velicina={18} />{prevedi('Export')}
        </button>
        <button type="button" className="gumb" style={{ flex: 1 }}
          onClick={() => void navigator.clipboard.writeText(tekst()).then(() => setKopirano(true), () => setKopirano(false))}>
          {kopirano ? prevedi('Copied') : prevedi('Copy as text')}
        </button>
      </div>
      <span className="sporedno mali">{prevedi('All sets as a text file, plus the basics about you.')}</span>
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
        <strong>{prevedi('{0} workout', o.naziv)}</strong>
        <span className="sporedno" style={{ fontSize: '.875rem' }}>
          {o.plan ? prevedi('{0} of {1}', o.serije, mn(o.plan, 'set')) : mn(o.serije, 'set')}{o.vjezbi ? prevedi(' · {0} of {1} beat last time', o.bolje, o.vjezbi) : ''}{o.rekordi ? ` · ${o.rekordi === 1 ? '1\u00A0PR' : `${o.rekordi}\u00A0PRs`}` : ''}
        </span>
      </span>
    </section>
  );
}
