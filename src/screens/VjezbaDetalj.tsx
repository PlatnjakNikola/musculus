import { useMemo } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { azurirajProfil } from '../akcije';
import { Graf } from '../components/Graf';
import { Ikona } from '../components/Ikona';
import { BOJA_RANGA, RankIcon } from '../components/RankIcon';
import { KATEGORIJE_NAZIVI, OPREMA_NAZIVI } from '../data/vjezbe';
import { useStanje } from '../kontekst';
import { kolikoFali, vrijednostSerije } from '../lib/analiza';
import { br } from '../lib/format';
import { formatDatum } from '../lib/vrijeme';
import type { RangKategorija } from '../types';
import { najboljeTekst, opisSerije } from './Povijest';

export function VjezbaDetalj() {
  const { id } = useParams();
  const { p, pr } = useStanje();
  const navigate = useNavigate();
  const v = id ? p.vjezbe.get(id) : undefined;

  const podaci = useMemo(() => {
    if (!v) return null;
    const serije = p.serije.filter((s) => s.vjezbaId === v.id && p.treninzi.some((t) => t.id === s.treningId));
    const poTreningu = new Map<number, typeof serije>();
    for (const s of serije) poTreningu.set(s.treningId, [...(poTreningu.get(s.treningId) ?? []), s]);
    const tocke = [...poTreningu.entries()]
      .map(([tid, ss]) => {
        const t = p.treninzi.find((x) => x.id === tid)!;
        const vr = Math.max(0, ...ss.map((s) => vrijednostSerije(v, s) ?? 0));
        return { datum: new Date(t.datum), vrijednost: vr, tid, ss };
      })
      .filter((x) => x.vrijednost > 0)
      .sort((a, b) => a.datum.getTime() - b.datum.getTime());
    const radne = serije.filter((s) => !s.zagrijavanje);
    const najteza = v.tip === 'kg' ? radne.reduce((a, s) => ((s.kg ?? 0) > (a?.kg ?? 0) ? s : a), radne[0]) : undefined;
    const najvisePon = radne.reduce((a, s) => ((s.ponavljanja ?? 0) > (a?.ponavljanja ?? 0) ? s : a), radne[0]);
    return { tocke, najteza, najvisePon, ukupnoSerija: radne.length };
  }, [v, p.serije, p.treninzi]);

  if (!v || !podaci) return <Navigate to="/povijest" replace />;
  const { tocke, najteza, najvisePon, ukupnoSerija } = podaci;
  const najbolja = tocke.length ? Math.max(...tocke.map((t) => t.vrijednost)) : null;
  const kat = v.kategorija !== 'ostalo' ? pr.kategorije[v.kategorija as RangKategorija] : undefined;
  const ovaJeNajbolja = kat?.vjezbaId === v.id;
  const fali = kat && ovaJeNajbolja ? kolikoFali(kat, v, p.profil, pr.kilaza) : null;
  const iskljucena = p.profil.iskljuceneVjezbe.includes(v.id);

  return (
    <main className="ekran">
      <div className="red">
        <button type="button" className="ikona-gumb" aria-label="Natrag" onClick={() => navigate(-1)}><Ikona ime="natrag" velicina={20} /></button>
      </div>
      <div className="stup" style={{ gap: 4 }}>
        <h1>{v.naziv}</h1>
        <span className="sporedno">{KATEGORIJE_NAZIVI[v.kategorija]} · {OPREMA_NAZIVI[v.oprema]}{v.standard ? '' : ' · ne ulazi u rang'}</span>
      </div>

      {kat && (
        <section className="kartica red" style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <RankIcon rang={kat.info.rang} size={44} />
          <div className="stup" style={{ gap: 2 }}>
            <span className="sporedno mali">{KATEGORIJE_NAZIVI[kat.kategorija]}{ovaJeNajbolja ? '' : `, rang nosi ${p.vjezbe.get(kat.vjezbaId)?.naziv.toLowerCase()}`}</span>
            <span className="broj" style={{ fontSize: 20, color: BOJA_RANGA[kat.info.rang] }}>{kat.info.naziv}</span>
            {fali && <span className="sporedno mali">Do {fali.cilj}. {fali.tekst}</span>}
          </div>
        </section>
      )}

      <section className="kartica">
        <span className="sporedno mali">{v.tip === 'kg' ? 'Procijenjeni 1RM po treningu' : v.tip === 'vrijeme' ? 'Najdulje držanje po treningu' : 'Najviše ponavljanja po treningu'}</span>
        <span className="broj" style={{ fontSize: 24 }}>{najbolja ? najboljeTekst(najbolja, v) : 'Još nema rezultata'}</span>
        {tocke.length > 1 && <Graf tocke={tocke} jedinica={v.tip === 'kg' ? 'kg' : v.tip === 'vrijeme' ? 's' : ''} oznaka={v.naziv} />}
      </section>

      {ukupnoSerija > 0 && (
        <div className="mreza2">
          {najteza && <section className="kartica uska"><span className="sporedno mali">Najveća kilaža</span><span className="broj" style={{ fontSize: 20 }}>{br(najteza.kg)} kg × {najteza.ponavljanja}</span></section>}
          {v.tip !== 'vrijeme' && najvisePon && <section className="kartica uska"><span className="sporedno mali">Najviše ponavljanja</span><span className="broj" style={{ fontSize: 20 }}>{opisSerije(najvisePon, v)}</span></section>}
          <section className="kartica uska"><span className="sporedno mali">Radnih serija ukupno</span><span className="broj" style={{ fontSize: 20 }}>{ukupnoSerija}</span></section>
        </div>
      )}

      {tocke.length > 0 && (
        <section className="kartica">
          <span className="oznaka">Zadnji treninzi</span>
          {[...tocke].reverse().slice(0, 8).map((t) => (
            <Link key={t.tid} to={`/povijest/${t.tid}`} className="stup" style={{ gap: 2, paddingBottom: 6, borderBottom: '1px solid var(--border)' }}>
              <span className="sporedno mali">{formatDatum(t.datum, true)}</span>
              <span className="tablicni">{t.ss.filter((s) => !s.zagrijavanje).map((s) => opisSerije(s, v)).join(' · ')}</span>
            </Link>
          ))}
        </section>
      )}

      {!v.vlastita && (
        <button type="button" className="gumb" onClick={() => azurirajProfil({ iskljuceneVjezbe: iskljucena ? p.profil.iskljuceneVjezbe.filter((x) => x !== v.id) : [...p.profil.iskljuceneVjezbe, v.id] }, true, p.plan?.splitId)}>
          {iskljucena ? 'Vrati u planove' : 'Ne želim ovu vježbu'}
        </button>
      )}
      {!iskljucena && !v.vlastita && <p className="sporedno mali">"Ne želim ovu vježbu" je makne iz plana zauvijek i stavi zamjenu iz iste skupine.</p>}
    </main>
  );
}
