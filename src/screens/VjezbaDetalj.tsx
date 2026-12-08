import { useMemo } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { azurirajProfil } from '../akcije';
import { Graf } from '../components/Graf';
import { Natrag } from '../components/Natrag';
import { BOJA_RANGA, RankIcon } from '../components/RankIcon';
import { KATEGORIJE_NAZIVI, misicVjezbe, NAZIV_MISICA, OPREMA_NAZIVI } from '../data/vjezbe';
import { useStanje } from '../kontekst';
import { kolikoFali, najtezaSerija, vrijednostSerije } from '../lib/analiza';
import { br, najboljeTekst, opisSerije } from '../lib/format';
import { formatDatum } from '../lib/vrijeme';
import { serijeGotovih } from '../stanje';
import type { RangKategorija, Serija } from '../types';

export function VjezbaDetalj() {
  const { id } = useParams();
  const { p, pr } = useStanje();
  const v = id ? p.vjezbe.get(id) : undefined;

  const podaci = useMemo(() => {
    if (!v) return null;
    const radne = serijeGotovih(p).filter((s) => s.vjezbaId === v.id && !s.zagrijavanje);
    // The 1RM estimate needs 1 to 10 reps; with only higher-rep sets the heaviest kilo shows the progress instead.
    const po1RM = v.tip !== 'kg' || radne.some((s) => vrijednostSerije(v, s) !== null);
    // With help in the history, progress is the share of bodyweight lifted: 100 % is one strict rep.
    const sPomoci = radne.some((s) => s.pomoc);
    const vrijednost = (s: Serija) => {
      if (sPomoci) {
        const e = vrijednostSerije(v, s, pr.kilaza);
        return e === null ? 0 : 100 + (e * 100) / 30;
      }
      return po1RM ? vrijednostSerije(v, s) ?? 0 : s.kg ?? 0;
    };
    const poTreningu = new Map<number, Serija[]>();
    for (const s of radne) poTreningu.set(s.treningId, [...(poTreningu.get(s.treningId) ?? []), s]);
    const treninzi = [...poTreningu]
      .map(([tid, ss]) => ({ tid, ss, datum: new Date(p.treninzi.find((t) => t.id === tid)?.datum ?? ss[0].datum), vrijednost: Math.max(...ss.map(vrijednost)) }))
      .sort((x, y) => x.datum.getTime() - y.datum.getTime());
    const najbolja = !radne.length ? null : sPomoci ? radne.reduce((a, s) => (vrijednost(s) > vrijednost(a) ? s : a)) : najtezaSerija(radne);
    return { treninzi, po1RM, sPomoci, najbolja, ukupnoSerija: radne.length };
  }, [v, p, pr.kilaza]);

  if (!v || !podaci) return <Navigate to="/povijest" replace />;
  const { treninzi, po1RM, sPomoci, najbolja, ukupnoSerija } = podaci;
  const tocke = treninzi.filter((t) => t.vrijednost > 0);
  const vrh = tocke.length ? Math.max(...tocke.map((t) => t.vrijednost)) : null;
  const kat = v.kategorija !== 'ostalo' ? pr.kategorije[v.kategorija as RangKategorija] : undefined;
  const ovaJeNajbolja = kat?.vjezbaId === v.id;
  const fali = kat && ovaJeNajbolja ? kolikoFali(kat, v, p.profil, pr.kilaza) : null;
  const iskljucena = p.profil.iskljuceneVjezbe.includes(v.id);
  const naslovGrafa = sPomoci ? 'Snaga: % tjelesne težine (100 % je jedno ponavljanje bez pomoći)' : v.tip === 'vrijeme' ? 'Najdulje držanje po treningu' : v.tip === 'ponavljanja' ? 'Najviše ponavljanja po treningu' : po1RM ? 'Procijenjeni 1RM po treningu' : 'Najveća kilaža po treningu';

  return (
    <main className="ekran">
      <div className="red"><Natrag /></div>
      <div className="stup" style={{ gap: 4 }}>
        <h1>{v.naziv}</h1>
        <span className="sporedno">{NAZIV_MISICA[misicVjezbe(v)]} · {OPREMA_NAZIVI[v.oprema]}{v.standard ? '' : ' · ne ulazi u rang'}</span>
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
        <span className="sporedno mali">{naslovGrafa}</span>
        <span className="broj" style={{ fontSize: 24 }}>{vrh === null ? 'Još nema rezultata' : sPomoci ? `${Math.round(vrh)} %` : po1RM ? najboljeTekst(vrh, v) : `${br(vrh, 2)} kg`}</span>
        {tocke.length > 1 && <Graf tocke={tocke} jedinica={sPomoci ? '%' : v.tip === 'kg' ? 'kg' : v.tip === 'vrijeme' ? 's' : ''} oznaka={v.naziv} />}
      </section>

      {najbolja && (
        <div className="mreza2">
          <section className="kartica uska"><span className="sporedno mali">Najbolja serija</span><span className="broj" style={{ fontSize: 20 }}>{opisSerije(najbolja, v)}</span></section>
          <section className="kartica uska"><span className="sporedno mali">Radnih serija ukupno</span><span className="broj" style={{ fontSize: 20 }}>{ukupnoSerija}</span></section>
        </div>
      )}

      {treninzi.length > 0 && (
        <section className="kartica">
          <span className="oznaka">Zadnji treninzi</span>
          {[...treninzi].reverse().slice(0, 8).map((t) => (
            <Link key={t.tid} to={`/povijest/${t.tid}`} className="stup" style={{ gap: 2, paddingBottom: 6, borderBottom: '1px solid var(--border)' }}>
              <span className="sporedno mali">{formatDatum(t.datum, true)}</span>
              <span className="tablicni">{t.ss.map((s) => opisSerije(s, v)).join(' · ')}</span>
            </Link>
          ))}
        </section>
      )}

      {!v.vlastita && (
        <button type="button" className="gumb" onClick={() => azurirajProfil({ iskljuceneVjezbe: iskljucena ? p.profil.iskljuceneVjezbe.filter((x) => x !== v.id) : [...p.profil.iskljuceneVjezbe, v.id] }, true)}>
          {iskljucena ? 'Vrati u planove' : 'Ne želim ovu vježbu'}
        </button>
      )}
      {!iskljucena && !v.vlastita && <p className="sporedno mali">"Ne želim ovu vježbu" je makne iz plana zauvijek i stavi zamjenu iz iste skupine.</p>}
    </main>
  );
}
