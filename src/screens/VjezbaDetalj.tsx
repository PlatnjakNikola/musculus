import { ImeVjezbe } from '../components/ImeVjezbe';
import { KakoSeRadi } from '../components/KakoSeRadi';
import { useMemo, useState } from 'react';
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom';
import { iskljuciVjezbu, vratiVjezbu } from '../akcije';
import { Graf } from '../components/Graf';
import { MisiciVjezbe } from '../components/MisiciVjezbe';
import { Ikona } from '../components/Ikona';
import { Natrag } from '../components/Natrag';
import { BOJA_RANGA, RankIcon } from '../components/RankIcon';
import { KATEGORIJE_NAZIVI, misicVjezbe, NAZIV_MISICA, OPREMA_NAZIVI } from '../data/vjezbe';
import { useStanje } from '../kontekst';
import { kolikoFali, najtezaSerija, rekordneSerije, vrijednostSerije } from '../lib/analiza';
import { opisDaljine, tempo } from '../lib/daljina';
import { br, DRUGA_SPRAVA, imeIOprema, iznimkaNapora, najboljeTekst, opisSerije, uMinutama } from '../lib/format';
import { izKg, jedinicaZa, tezina } from '../lib/jedinice';
import { poSerijama, rekordiPoPonavljanjima } from '../lib/rekordi';
import { formatDatum } from '../lib/vrijeme';
import { serijeGotovih } from '../stanje';
import type { RangKategorija, Serija } from '../types';
import { prevedi } from '../lib/jezik';

const PO_STRANICI = 20;
type Dio = 'kako' | 'povijest' | 'rekordi';
const DIJELOVI: [Dio, string][] = [['kako', prevedi('Guide')], ['povijest', prevedi('History')], ['rekordi', prevedi('Records')]];

export function VjezbaDetalj() {
  const { id } = useParams();
  const { p, pr } = useStanje();
  // From Progress you come for your records, from a workout for what you did before, from everywhere else to see how it's done.
  const [upit, setUpit] = useSearchParams();
  const v = id ? p.vjezbe.get(id) : undefined;

  const [koliko, setKoliko] = useState(PO_STRANICI);

  const podaci = useMemo(() => {
    if (!v) return null;
    const radne = serijeGotovih(p).filter((s) => s.vjezbaId === v.id && !s.zagrijavanje);
    // The 1RM estimate needs 1 to 10 reps; with only higher-rep sets the heaviest kilo shows the progress instead.
    const po1RM = v.tip !== 'kg' || radne.some((s) => vrijednostSerije(v, s) !== null);
    // With help in the history, progress is the share of bodyweight lifted: 100 % is one strict rep.
    const sPomoci = radne.some((s) => s.pomoc);
    const vrijednost = (s: Serija) => {
      if (s.drugaSprava) return 0;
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
    const usporedive = radne.filter((s) => !s.drugaSprava);
    const najbolja = !usporedive.length ? null : sPomoci ? usporedive.reduce((a, s) => (vrijednost(s) > vrijednost(a) ? s : a)) : najtezaSerija(usporedive);
    return { treninzi, radne, po1RM, sPomoci, najbolja };
  }, [v, p, pr.kilaza]);

  if (!v || !podaci) return <Navigate to="/povijest" replace />;
  const { treninzi, radne, po1RM, sPomoci, najbolja } = podaci;
  const tocke = treninzi.filter((t) => t.vrijednost > 0).map((t) => (uMinutama(v) ? { ...t, vrijednost: Math.round(t.vrijednost / 6) / 10 } : t));
  const vrh = tocke.length ? Math.max(...tocke.map((t) => t.vrijednost)) : null;
  const kat = v.kategorija !== 'ostalo' ? pr.kategorije[v.kategorija as RangKategorija] : undefined;
  const ovaJeNajbolja = kat?.vjezbaId === v.id;
  const fali = kat && ovaJeNajbolja ? kolikoFali(kat, v, p.profil, pr.kilaza) : null;
  const iskljucena = p.profil.iskljuceneVjezbe.includes(v.id);
  // How far and how fast, for sports written down by distance.
  const saDaljinom = radne.filter((s) => s.metara), saTempom = saDaljinom.filter((s) => s.sekunde);
  const najdalja = saDaljinom.length ? saDaljinom.reduce((a, s) => (s.metara! > a.metara! ? s : a)) : null;
  const najbrza = saTempom.length ? saTempom.reduce((a, s) => (s.metara! / s.sekunde! > a.metara! / a.sekunde! ? s : a)) : null;
  const naslovGrafa = sPomoci ? prevedi('Strength: % of bodyweight (100% is one rep without assistance)') : uMinutama(v) ? prevedi('Longest session per workout (minutes)') : v.tip === 'vrijeme' ? prevedi('Longest hold per workout') : v.tip === 'ponavljanja' ? prevedi('Most reps per workout') : po1RM ? prevedi('Estimated 1RM per workout') : prevedi('Heaviest weight per workout');

  // Before the first set there is only the guide.
  const dio = (radne.length > 0 && DIJELOVI.find(([d]) => d === upit.get('dio'))?.[0]) || 'kako';

  const kako = (
    <>
      <MisiciVjezbe v={v} />

      <KakoSeRadi v={v} />
    </>
  );

  return (
    <main className="ekran">
      <div className="stup" style={{ gap: 4 }}>
        <div className="red zaglavlje"><Natrag /><h1><ImeVjezbe v={v} /></h1></div>
        <span className="sporedno">{NAZIV_MISICA[misicVjezbe(v)]} · {imeIOprema(v)[1] ?? OPREMA_NAZIVI[v.oprema]}{v.standard ? '' : prevedi(' · doesn\'t count for rank')}</span>
      </div>

      {radne.length > 0 && (
        <div className="segmenti" role="tablist" aria-label={prevedi('Exercise')}>
          {DIJELOVI.map(([d, naziv]) => (
            <button key={d} type="button" role="tab" aria-selected={dio === d} onClick={() => setUpit(d === 'kako' ? {} : { dio: d }, { replace: true })}>{naziv}</button>
          ))}
        </div>
      )}
      {dio === 'kako' && kako}

      {dio === 'povijest' && (
        <>
          {[...treninzi].reverse().slice(0, koliko).map((t) => {
            const rekordne = rekordneSerije(t.tid, radne, p.vjezbe, pr.kilaza);
            return (
              <section key={t.tid} className="kartica vjezba-dan">
                <Link to={`/povijest/${t.tid}`} className="red razmak">
                  <h2>{formatDatum(t.datum, true)}{t.datum.getFullYear() !== new Date().getFullYear() ? ` ${t.datum.getFullYear()}` : ''}</h2>
                  <span className="red sporedno"><span>{p.treninzi.find((x) => x.id === t.tid)?.danNaziv}</span><Ikona ime="strelica" velicina={18} /></span>
                </Link>
                <ol>
                  {t.ss.map((s, i) => (
                    <li key={s.id} className="tablicni">
                      <span className="sporedno">{i + 1}</span>
                      <span className={rekordne.has(s.id!) ? 'zlatna' : undefined}>{opisSerije(s, v)}</span>
                      {rekordne.has(s.id!) && <span className="pr-pecat">PR</span>}
                      {iznimkaNapora(s) && <span className="sporedno mali">{iznimkaNapora(s)}</span>}
                    </li>
                  ))}
                </ol>
                {t.ss.some((s) => s.drugaSprava) && <span className="sporedno mali">{DRUGA_SPRAVA}</span>}
              </section>
            );
          })}
          {treninzi.length > koliko && <button type="button" className="gumb" onClick={() => setKoliko(koliko + PO_STRANICI)}>{prevedi('Show more')}</button>}
        </>
      )}

      {dio === 'rekordi' && (
        <>
          <dl className="mreza2 vjezba-brojke">
            {najdalja ? (
              <>
                <div><dt className="sporedno mali">{prevedi('Farthest')}</dt><dd>{opisDaljine(najdalja.metara!, v)}</dd></div>
                {najbrza && <div><dt className="sporedno mali">{/km\/h|mph/.test(tempo(najbrza, v)!) ? prevedi('Best speed') : prevedi('Best pace')}</dt><dd>{tempo(najbrza, v)}</dd></div>}
                {vrh !== null && <div><dt className="sporedno mali">{prevedi('Longest')}</dt><dd>{br(vrh)} min</dd></div>}
              </>
            ) : najbolja && <div><dt className="sporedno mali">{prevedi('Best set')}</dt><dd>{opisSerije(najbolja, v)}</dd></div>}
            <div><dt className="sporedno mali">{prevedi('Total working sets')}</dt><dd>{radne.length}</dd></div>
          </dl>

          {(vrh !== null || !najdalja) && <section className="kartica">
            <span className="sporedno mali">{naslovGrafa}</span>
            <span className="broj velik">{vrh === null ? prevedi('No results yet') : uMinutama(v) ? `${br(vrh)} min` : sPomoci ? `${Math.round(vrh)}%` : po1RM ? najboljeTekst(vrh, v) : tezina(vrh, v)}</span>
            {tocke.length > 1 && <Graf tocke={v.tip === 'kg' ? tocke.map((t) => ({ ...t, vrijednost: izKg(t.vrijednost, jedinicaZa(v)) })) : tocke} jedinica={sPomoci ? '%' : v.tip === 'kg' ? jedinicaZa(v) : uMinutama(v) ? 'min' : v.tip === 'vrijeme' ? 's' : ''} oznaka={v.naziv} />}
          </section>}

          {v.tip === 'kg' && (() => {
            const rekordi = rekordiPoPonavljanjima(serijeGotovih(p).filter((s) => s.vjezbaId === v.id));
            if (!rekordi.length) return null;
            return (
              <section className="kartica" style={{ gap: 8 }}>
                <h2>{prevedi('Best weight by reps')}</h2>
                <table className="serije">
                  <thead><tr><th style={{ paddingRight: 12 }}>{prevedi('Reps')}</th><th>{prevedi('Best')}</th><th>{prevedi('Date')}</th></tr></thead>
                  <tbody>
                    {poSerijama(rekordi).map((r) => (
                      <tr key={r.od}>
                        <td>{r.od === r.do ? r.od : `${r.od}–${r.do}`}</td>
                        <td style={{ fontWeight: 600 }}>{tezina(r.kg, v)}</td>
                        <td className="sporedno">{formatDatum(new Date(r.datum))}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
            );
          })()}
        </>
      )}

      {(dio === 'rekordi' || !radne.length) && kat && (
        <section className="kartica red" style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <RankIcon rang={kat.info.rang} size={48} stupanj={kat.info.stupanj} />
          <div className="stup" style={{ gap: 4 }}>
            <span className="sporedno mali">{KATEGORIJE_NAZIVI[kat.kategorija]}{ovaJeNajbolja ? '' : prevedi(', rank comes from {0}', p.vjezbe.get(kat.vjezbaId)?.naziv)}</span>
            <span className="broj" style={{ fontSize: '1.25rem', color: BOJA_RANGA[kat.info.rang] }}>{kat.info.naziv}</span>
            {fali && <span className="sporedno mali">{prevedi('Next: {0}. {1}', fali.cilj, fali.tekst)}</span>}
          </div>
        </section>
      )}

      {dio === 'kako' && !v.vlastita && (
        <button type="button" className="gumb" onClick={() => void (iskljucena ? vratiVjezbu : iskljuciVjezbu)(v.id)}>
          {iskljucena ? prevedi('Bring back to my plans') : prevedi('I don\'t want this exercise')}
        </button>
      )}
      {dio === 'kako' && !iskljucena && !v.vlastita && <p className="sporedno mali">{prevedi('Swaps it for another one from the same group, for good.')}</p>}
    </main>
  );
}
