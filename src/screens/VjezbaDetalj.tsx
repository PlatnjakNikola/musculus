import { KakoSeRadi } from '../components/KakoSeRadi';
import { useMemo } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { azurirajProfil } from '../akcije';
import { Graf } from '../components/Graf';
import { Natrag } from '../components/Natrag';
import { BOJA_RANGA, RankIcon } from '../components/RankIcon';
import { KATEGORIJE_NAZIVI, misicVjezbe, NAZIV_MISICA, OPREMA_NAZIVI } from '../data/vjezbe';
import { TijeloKarta } from '../components/TijeloKarta';
import { sporedniMisici } from '../lib/volumen';
import { useStanje } from '../kontekst';
import { kolikoFali, najtezaSerija, vrijednostSerije } from '../lib/analiza';
import { br, najboljeTekst, opisSerije, serijeUkratko, uMinutama } from '../lib/format';
import { izKg, jedinicaZa, tezina } from '../lib/jedinice';
import { rekordiPoPonavljanjima } from '../lib/rekordi';
import { formatDatum } from '../lib/vrijeme';
import { serijeGotovih } from '../stanje';
import type { Misic, RangKategorija, Serija } from '../types';

const POMOCNI = 'color-mix(in srgb, var(--primary) 40%, var(--track))';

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
  const tocke = treninzi.filter((t) => t.vrijednost > 0).map((t) => (uMinutama(v) ? { ...t, vrijednost: Math.round(t.vrijednost / 6) / 10 } : t));
  const vrh = tocke.length ? Math.max(...tocke.map((t) => t.vrijednost)) : null;
  const kat = v.kategorija !== 'ostalo' ? pr.kategorije[v.kategorija as RangKategorija] : undefined;
  const ovaJeNajbolja = kat?.vjezbaId === v.id;
  const fali = kat && ovaJeNajbolja ? kolikoFali(kat, v, p.profil, pr.kilaza) : null;
  const iskljucena = p.profil.iskljuceneVjezbe.includes(v.id);
  const naslovGrafa = sPomoci ? 'Strength: % of bodyweight (100% is one rep without assistance)' : uMinutama(v) ? 'Longest session per workout (minutes)' : v.tip === 'vrijeme' ? 'Longest hold per workout' : v.tip === 'ponavljanja' ? 'Most reps per workout' : po1RM ? 'Estimated 1RM per workout' : 'Heaviest weight per workout';

  // On the body: the main muscle strong, the helping ones lighter. Cardio isn't a muscle, but what it works still shows.
  const glavniMisic = misicVjezbe(v) === 'kardio' ? null : misicVjezbe(v);
  const pomocni: Misic[] = sporedniMisici(v).filter((m) => m !== 'kardio');

  // How it's done comes first only until there are results of your own to look at.
  const kako = (
    <>
      {(glavniMisic || pomocni.length > 0) && (
        <section className="kartica" style={{ gap: 10 }}>
          <span className="oznaka">{v.istezanje ? 'What it stretches' : 'Muscles worked'}</span>
          <TijeloKarta
            boja={(m) => (m === glavniMisic ? 'var(--primary)' : pomocni.includes(m) ? POMOCNI : 'var(--track)')}
            opis={(m) => `${NAZIV_MISICA[m]}${m === glavniMisic ? ': main' : pomocni.includes(m) ? ': helping' : ''}`}
            legenda={[
              ...(glavniMisic ? [['var(--primary)', NAZIV_MISICA[glavniMisic]] as [string, string]] : []),
              ...(pomocni.length ? [[POMOCNI, pomocni.map((m) => NAZIV_MISICA[m]).join(', ')] as [string, string]] : [])
            ]}
          />
        </section>
      )}

      {!v.vlastita && (
        <section className="kartica" style={{ gap: 10 }}>
          <span className="oznaka">How to do it</span>
          <KakoSeRadi vjezbaId={v.id} />
        </section>
      )}
    </>
  );

  return (
    <main className="ekran">
      <div className="red"><Natrag /></div>
      <div className="stup" style={{ gap: 4 }}>
        <h1>{v.naziv}</h1>
        <span className="sporedno">{NAZIV_MISICA[misicVjezbe(v)]} · {OPREMA_NAZIVI[v.oprema]}{v.standard ? '' : ' · doesn\'t count for rank'}</span>
      </div>

      {treninzi.length === 0 && kako}

      {kat && (
        <section className="kartica red" style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <RankIcon rang={kat.info.rang} size={48} stupanj={kat.info.stupanj} />
          <div className="stup" style={{ gap: 2 }}>
            <span className="sporedno mali">{KATEGORIJE_NAZIVI[kat.kategorija]}{ovaJeNajbolja ? '' : `, rank comes from ${p.vjezbe.get(kat.vjezbaId)?.naziv}`}</span>
            <span className="broj" style={{ fontSize: 20, color: BOJA_RANGA[kat.info.rang] }}>{kat.info.naziv}</span>
            {fali && <span className="sporedno mali">Next: {fali.cilj}. {fali.tekst}</span>}
          </div>
        </section>
      )}

      <section className="kartica">
        <span className="sporedno mali">{naslovGrafa}</span>
        <span className="broj" style={{ fontSize: 24 }}>{vrh === null ? 'No results yet' : uMinutama(v) ? `${br(vrh)} min` : sPomoci ? `${Math.round(vrh)}%` : po1RM ? najboljeTekst(vrh, v) : tezina(vrh, v)}</span>
        {tocke.length > 1 && <Graf tocke={v.tip === 'kg' ? tocke.map((t) => ({ ...t, vrijednost: izKg(t.vrijednost, jedinicaZa(v)) })) : tocke} jedinica={sPomoci ? '%' : v.tip === 'kg' ? jedinicaZa(v) : uMinutama(v) ? 'min' : v.tip === 'vrijeme' ? 's' : ''} oznaka={v.naziv} />}
      </section>

      {najbolja && (
        <div className="mreza2">
          <section className="kartica uska"><span className="sporedno mali">Best set</span><span className="broj" style={{ fontSize: 20 }}>{opisSerije(najbolja, v)}</span></section>
          <section className="kartica uska"><span className="sporedno mali">Total working sets</span><span className="broj" style={{ fontSize: 20 }}>{ukupnoSerija}</span></section>
        </div>
      )}

      {v.tip === 'kg' && (() => {
        const rekordi = rekordiPoPonavljanjima(serijeGotovih(p).filter((s) => s.vjezbaId === v.id));
        if (!rekordi.length) return null;
        return (
          <section className="kartica" style={{ gap: 8 }}>
            <span className="oznaka">Best weight by reps</span>
            <table className="serije" style={{ fontSize: 14 }}>
              <thead><tr><th style={{ paddingRight: 12 }}>Reps</th><th>Best</th><th>Date</th></tr></thead>
              <tbody>
                {rekordi.map((r) => (
                  <tr key={r.ponavljanja}>
                    <td>{r.ponavljanja}</td>
                    <td style={{ fontWeight: 600 }}>{tezina(r.kg, v)}{!r.tocno && <span className="sporedno mali" style={{ fontWeight: 400 }}> · from a longer set</span>}</td>
                    <td className="sporedno">{formatDatum(new Date(r.datum))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        );
      })()}

      {treninzi.length > 0 && (
        <section className="kartica">
          <span className="oznaka">Recent workouts</span>
          {[...treninzi].reverse().slice(0, 8).map((t) => (
            <Link key={t.tid} to={`/povijest/${t.tid}`} className="stup" style={{ gap: 2, paddingBottom: 6, borderBottom: '1px solid var(--border)' }}>
              <span className="sporedno mali">{formatDatum(t.datum, true)}</span>
              <span className="tablicni">{serijeUkratko(t.ss, v)}</span>
            </Link>
          ))}
        </section>
      )}

      {treninzi.length > 0 && kako}

      {!v.vlastita && (
        <button type="button" className="gumb" onClick={() => azurirajProfil({ iskljuceneVjezbe: iskljucena ? p.profil.iskljuceneVjezbe.filter((x) => x !== v.id) : [...p.profil.iskljuceneVjezbe, v.id] }, true)}>
          {iskljucena ? 'Bring back to my plans' : 'I don\'t want this exercise'}
        </button>
      )}
      {!iskljucena && !v.vlastita && <p className="sporedno mali">"I don't want this exercise" removes it from your plan for good and puts in a swap from the same group.</p>}
    </main>
  );
}
