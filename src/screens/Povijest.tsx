import { useMemo, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { obrisiTrening } from '../akcije';
import { Ikona } from '../components/Ikona';
import { KATEGORIJE_NAZIVI } from '../data/vjezbe';
import { useStanje } from '../kontekst';
import { najboljePoVjezbi } from '../lib/analiza';
import { br, mn, OCJENA_NAZIV, trajanje } from '../lib/format';
import { formatDatum } from '../lib/vrijeme';
import type { Serija, Vjezba } from '../types';

export function opisSerije(s: Serija, v: Vjezba | undefined): string {
  if (!v) return '';
  if (v.tip === 'vrijeme') return `${s.sekunde ?? 0} s`;
  if (v.tip === 'ponavljanja') return `${s.ponavljanja ?? 0} pon.`;
  return `${br(s.kg)} kg × ${s.ponavljanja ?? 0}`;
}

export function najboljeTekst(vrijednost: number, v: Vjezba): string {
  if (v.tip === 'vrijeme') return `${Math.round(vrijednost)} s`;
  if (v.tip === 'ponavljanja') return `${Math.round(vrijednost)} pon.`;
  return `1RM ${br(vrijednost)} kg`;
}

export function Povijest() {
  const { p } = useStanje();
  const [kartica, setKartica] = useState<'treninzi' | 'vjezbe'>('treninzi');
  const treninzi = [...p.treninzi].reverse();
  const najbolje = useMemo(() => najboljePoVjezbi(p.serije, p.vjezbe), [p.serije, p.vjezbe]);
  const poMjesecu = new Map<string, typeof treninzi>();
  for (const t of treninzi) {
    const d = new Date(t.datum);
    const k = d.toLocaleDateString('hr-HR', { month: 'long', year: 'numeric' });
    poMjesecu.set(k, [...(poMjesecu.get(k) ?? []), t]);
  }
  const vjezbe = [...najbolje.entries()].map(([id, n]) => ({ v: p.vjezbe.get(id)!, n })).filter((x) => x.v).sort((a, b) => a.v.naziv.localeCompare(b.v.naziv, 'hr'));

  return (
    <main className="ekran">
      <h1>Povijest</h1>
      <div className="segmenti" role="tablist">
        <button type="button" role="tab" aria-selected={kartica === 'treninzi'} onClick={() => setKartica('treninzi')}>Treninzi</button>
        <button type="button" role="tab" aria-selected={kartica === 'vjezbe'} onClick={() => setKartica('vjezbe')}>Vježbe</button>
      </div>

      {kartica === 'treninzi' && (treninzi.length === 0 ? (
        <p className="prazno">Još nema odrađenih treninga. Prvi kreće s ekrana Danas.</p>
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
                        <span className="sporedno">{formatDatum(new Date(t.datum), true)} · {trajanje(min)} · {mn(n, 'serija', 'serije', 'serija')}</span>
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
        <p className="prazno">Ovdje će biti svaka vježba koju odradiš, s grafom i rekordima.</p>
      ) : (
        <ul className="popis kartica" style={{ padding: '4px 16px' }}>
          {vjezbe.map(({ v, n }) => (
            <li key={v.id}>
              <Link to={`/vjezba/${v.id}`} className="popis-red" style={{ minHeight: 56 }}>
                <span className="stup" style={{ gap: 0 }}><strong>{v.naziv}</strong><span className="sporedno mali">{KATEGORIJE_NAZIVI[v.kategorija]}</span></span>
                <span className="red" style={{ gap: 4 }}><span className="sporedno">{najboljeTekst(n.vrijednost, v)}</span><Ikona ime="strelica" velicina={18} /></span>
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
      <div className="red">
        <button type="button" className="ikona-gumb" aria-label="Natrag" onClick={() => navigate(-1)}><Ikona ime="natrag" velicina={20} /></button>
      </div>
      <div className="stup" style={{ gap: 4 }}>
        <h1>{t.danNaziv}</h1>
        <span className="sporedno">{formatDatum(new Date(t.datum), true)} · {trajanje(min)}{(t.xp ?? 0) > 0 ? ` · +${t.xp} XP` : ''}</span>
        <span className="sporedno mali">{[t.zagrijavanje && 'zagrijavanje', t.zglobovi && 'zglobovi', t.istezanje && 'istezanje'].filter(Boolean).join(' · ') || 'Bez označenog zagrijavanja'}</span>
      </div>
      {redoslijed.map((vid) => {
        const v = p.vjezbe.get(vid);
        return (
          <section key={vid} className="kartica">
            <Link to={`/vjezba/${vid}`} className="red razmak"><h3>{v?.naziv ?? vid}</h3><Ikona ime="strelica" velicina={18} /></Link>
            <ol className="stup" style={{ listStyle: 'none', margin: 0, padding: 0, gap: 4 }}>
              {serije.filter((s) => s.vjezbaId === vid).map((s, i) => (
                <li key={s.id} className="red razmak tablicni">
                  <span className="sporedno">{s.zagrijavanje ? <span className="zag-oznaka">Z</span> : i + 1}</span>
                  <span>{opisSerije(s, v)}{s.ocjena && <span className="sporedno"> · {OCJENA_NAZIV[s.ocjena]}</span>}</span>
                </li>
              ))}
            </ol>
          </section>
        );
      })}
      {potvrda ? (
        <div className="kartica">
          <p>Obrisati ovaj trening, sve serije i bodove?</p>
          <div className="red">
            <button type="button" className="gumb opasan" onClick={async () => { await obrisiTrening(t.id!); navigate('/povijest', { replace: true }); }}>Obriši</button>
            <button type="button" className="gumb" onClick={() => setPotvrda(false)}>Odustani</button>
          </div>
        </div>
      ) : (
        <button type="button" className="gumb opasan" onClick={() => setPotvrda(true)}><Ikona ime="kanta" velicina={18} />Obriši trening</button>
      )}
    </main>
  );
}
