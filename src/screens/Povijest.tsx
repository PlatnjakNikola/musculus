import { useMemo, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { obrisiTrening } from '../akcije';
import { Ikona } from '../components/Ikona';
import { Natrag } from '../components/Natrag';
import { OcjenaKrug } from '../components/OcjenaKrug';
import { ocijeniTrening } from '../lib/ocjenaTreninga';
import { misicVjezbe, NAZIV_MISICA } from '../data/vjezbe';
import { useStanje } from '../kontekst';
import { najboljePoVjezbi, najtezaSerija } from '../lib/analiza';
import { mn, najboljeTekst, oznakaNapora, opisSerije, trajanje } from '../lib/format';
import { spremiDatoteku } from '../lib/datoteka';
import { imeIzvoza, treningUTekst } from '../lib/izvozTreninga';
import { formatDatum } from '../lib/vrijeme';
import { serijeGotovih } from '../stanje';
import type { Serija, Trening } from '../types';

export function Povijest() {
  const { p, pr } = useStanje();
  const [kartica, setKartica] = useState<'treninzi' | 'vjezbe'>('treninzi');
  const treninzi = [...p.treninzi].reverse();
  /** Every exercise with finished working sets and its best result in words. */
  const vjezbe = useMemo(() => {
    const radne = serijeGotovih(p).filter((s) => !s.zagrijavanje);
    const najbolje = najboljePoVjezbi(radne, p.vjezbe, undefined, undefined, pr.kilaza);
    const poVjezbi = new Map<string, Serija[]>();
    for (const s of radne) poVjezbi.set(s.vjezbaId, [...(poVjezbi.get(s.vjezbaId) ?? []), s]);
    return [...poVjezbi].flatMap(([id, serije]) => {
      const v = p.vjezbe.get(id);
      const n = najbolje.get(id);
      // Sets above 10 reps have no 1RM estimate, so those show their heaviest set instead.
      if (!v) return [];
      // Assisted work shows its best set (with the help), since equivalent strict reps mean little in a list.
      return [{ v, tekst: n ? (n.serija.pomoc ? opisSerije(n.serija, v) : najboljeTekst(n.vrijednost, v)) : opisSerije(najtezaSerija(serije), v) }];
    }).sort((a, b) => a.v.naziv.localeCompare(b.v.naziv, 'en'));
  }, [p, pr.kilaza]);
  const poMjesecu = new Map<string, typeof treninzi>();
  for (const t of treninzi) {
    const d = new Date(t.datum);
    const k = d.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
    poMjesecu.set(k, [...(poMjesecu.get(k) ?? []), t]);
  }

  return (
    <main className="ekran">
      <div className="red razmak">
        <h1>History</h1>
        <Link to="/povijest/novi" className="gumb mekan mali"><Ikona ime="plus" velicina={16} />Past workout</Link>
      </div>
      <div className="segmenti" role="tablist">
        <button type="button" role="tab" aria-selected={kartica === 'treninzi'} onClick={() => setKartica('treninzi')}>Workouts</button>
        <button type="button" role="tab" aria-selected={kartica === 'vjezbe'} onClick={() => setKartica('vjezbe')}>Exercises</button>
      </div>

      {kartica === 'treninzi' && (treninzi.length === 0 ? (
        <p className="prazno">No workouts yet. Start your first one from Today.</p>
      ) : (
        [...poMjesecu.entries()].map(([mjesec, lista]) => (
          <section key={mjesec} className="stup">
            <span className="oznaka">{mjesec}</span>
            <ul className="popis kartica" style={{ padding: '4px 16px' }}>
              {lista.map((t) => {
                const n = p.serije.filter((s) => s.treningId === t.id && !s.zagrijavanje).length;
                const min = t.zavrseno ? (new Date(t.zavrseno).getTime() - new Date(t.datum).getTime()) / 60000 : 0;
                return (
                  <li key={t.id}>
                    <Link to={`/povijest/${t.id}`} className="popis-red" style={{ minHeight: 60 }}>
                      <span className="stup" style={{ gap: 0 }}>
                        <strong>{t.danNaziv}</strong>
                        <span className="sporedno">{formatDatum(new Date(t.datum), true)} · {trajanje(min)} · {mn(n, 'set')}</span>
                      </span>
                      <span className="red" style={{ gap: 4 }}>
                        {(t.xp ?? 0) > 0 && <span style={{ color: 'var(--reward)', fontWeight: 600, fontSize: 13 }}>+{t.xp}</span>}
                        <Ikona ime="strelica" velicina={18} />
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        ))
      ))}

      {kartica === 'vjezbe' && (vjezbe.length === 0 ? (
        <p className="prazno">Every exercise you do will show up here, with a chart and your PRs.</p>
      ) : (
        <ul className="popis kartica" style={{ padding: '4px 16px' }}>
          {vjezbe.map(({ v, tekst }) => (
            <li key={v.id}>
              <Link to={`/vjezba/${v.id}`} className="popis-red" style={{ minHeight: 56 }}>
                <span className="stup" style={{ gap: 0 }}><strong>{v.naziv}</strong><span className="sporedno mali">{NAZIV_MISICA[misicVjezbe(v)]}</span></span>
                <span className="red" style={{ gap: 4 }}><span className="sporedno vrijednost">{tekst}</span><Ikona ime="strelica" velicina={18} /></span>
              </Link>
            </li>
          ))}
        </ul>
      ))}
    </main>
  );
}

export function TreningDetalj() {
  const { id } = useParams();
  const { p } = useStanje();
  const navigate = useNavigate();
  const [potvrda, setPotvrda] = useState(false);
  const t = p.treninzi.find((x) => x.id === Number(id));
  if (!t) return <Navigate to="/povijest" replace />;
  const serije = p.serije.filter((s) => s.treningId === t.id).sort((a, b) => a.id! - b.id!);
  const redoslijed = [...new Set(serije.map((s) => s.vjezbaId))];
  const min = t.zavrseno ? (new Date(t.zavrseno).getTime() - new Date(t.datum).getTime()) / 60000 : 0;

  return (
    <main className="ekran">
      <div className="red"><Natrag /></div>
      <div className="stup" style={{ gap: 4 }}>
        <h1>{t.danNaziv}</h1>
        <span className="sporedno">{formatDatum(new Date(t.datum), true)} · {trajanje(min)}{(t.xp ?? 0) > 0 ? ` · +${t.xp} XP` : ''}</span>
        <span className="sporedno mali">{[t.zagrijavanje && 'warm-up', t.zglobovi && 'joint mobility', t.istezanje && 'stretching'].filter(Boolean).join(' · ') || 'No warm-up ticked'}{t.naknadno ? ' · added later' : ''}</span>
      </div>
      {t.zavrseno && !t.vrsta && <OcjenaTreningaKartica t={t} />}
      {redoslijed.map((vid) => {
        const v = p.vjezbe.get(vid);
        const ove = serije.filter((s) => s.vjezbaId === vid);
        const radne = ove.filter((s) => !s.zagrijavanje);
        return (
          <section key={vid} className="kartica">
            <Link to={`/vjezba/${vid}`} className="red razmak"><h3>{v?.naziv ?? vid}</h3><Ikona ime="strelica" velicina={18} /></Link>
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

/** The workout as a text file (or copied text) to give to an AI for analysis, or to keep. */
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
      <span className="sporedno mali">Every set, your plan's target and last time's numbers, plus the basics about you. Ready to give to an AI to analyse.</span>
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
      <span className="stup" style={{ gap: 2 }}>
        <strong>{o.naziv} workout</strong>
        <span className="sporedno" style={{ fontSize: 14 }}>
          {o.plan ? `${o.serije} of ${o.plan} sets` : `${o.serije} sets`}{o.vjezbi ? ` · ${o.bolje} of ${o.vjezbi} beat last time` : ''}{o.rekordi ? ` · ${o.rekordi === 1 ? '1 PR' : `${o.rekordi} PRs`}` : ''}
        </span>
      </span>
    </section>
  );
}
