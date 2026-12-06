import { useState } from 'react';
import { BOJA_RANGA, RankIcon } from '../components/RankIcon';
import { useStanje } from '../kontekst';
import { dotsBodovi, najboljiStandardi, PROZOR_DANA } from '../lib/analiza';
import { dodajDane, kljucTjedna, pocetakTjedna } from '../lib/vrijeme';

const LIGE = [
  ['Mouse', 'var(--bronze)'], ['Rabbit', 'var(--silver)'], ['Fox', 'var(--gold)'],
  ['Wolf', 'var(--platinum)'], ['Bear', 'var(--emerald)'], ['Gorilla', 'var(--diamond)']
] as const;

export function Liga() {
  const { p, pr } = useStanje();
  const [kartica, setKartica] = useState<'tjedna' | 'dots'>('tjedna');

  const sada = new Date();
  const pocetak = pocetakTjedna(sada);
  const tjedni = Array.from({ length: 8 }, (_, i) => {
    const od = dodajDane(pocetak, -7 * (7 - i));
    const k = kljucTjedna(od);
    const xp = p.xp.filter((x) => kljucTjedna(new Date(x.datum)) === k).reduce((a, x) => a + x.xp, 0);
    return { od, xp, ovaj: i === 7 };
  });
  const max = Math.max(150, ...tjedni.map((t) => t.xp));
  const preostaloDana = 7 - Math.floor((sada.getTime() - pocetak.getTime()) / 864e5);
  const najbolji = Math.max(...tjedni.slice(0, 7).map((t) => t.xp));
  const dots = dotsBodovi(najboljiStandardi(p.serije, p.vjezbe, new Date(Date.now() - PROZOR_DANA * 864e5)), pr.kilaza, p.profil.spol);

  return (
    <main className="ekran">
      <h1>Liga</h1>
      <div className="segmenti" role="tablist" aria-label="Vrsta lige">
        <button type="button" role="tab" aria-selected={kartica === 'tjedna'} onClick={() => setKartica('tjedna')}>Tjedna liga</button>
        <button type="button" role="tab" aria-selected={kartica === 'dots'} onClick={() => setKartica('dots')}>Snaga (DOTS)</button>
      </div>

      {kartica === 'tjedna' && (
        <>
          <section className="kartica">
            <div className="red razmak">
              <span className="sporedno mali">Ovaj tjedan</span>
              <span className="sporedno mali">{preostaloDana === 1 ? 'Zadnji dan' : `Još ${preostaloDana} dana`}</span>
            </div>
            <span className="broj" style={{ fontSize: 36, color: 'var(--reward)' }}>{pr.xpOvajTjedan} XP</span>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(8, minmax(0, 1fr))', gap: 6, alignItems: 'end', height: 96 }} role="img" aria-label={`XP zadnjih 8 tjedana: ${tjedni.map((t) => t.xp).join(', ')}`}>
              {tjedni.map((t, i) => (
                <div key={i} className="stup" style={{ gap: 4, alignItems: 'center', justifyContent: 'flex-end', height: '100%' }}>
                  <span style={{ width: '100%', maxWidth: 28, height: `${Math.max(4, (t.xp / max) * 76)}px`, borderRadius: 6, background: t.ovaj ? 'var(--reward)' : 'var(--primary)', opacity: t.ovaj ? 1 : 0.35 + (i / 7) * 0.4 }} />
                  <span className="sporedno" style={{ fontSize: 10 }}>{t.od.getDate()}.{t.od.getMonth() + 1}.</span>
                </div>
              ))}
            </div>
            <span className="sporedno mali">{najbolji > 0 ? `Najbolji tjedan zadnja 2 mjeseca: ${najbolji} XP.` : 'Svaki trening, zagrijavanje, trup blok i rekord donose XP.'}</span>
          </section>

          <section className="kartica">
            <h2 style={{ fontSize: 18 }}>Kako radi liga</h2>
            <ol className="stup" style={{ listStyle: 'none', margin: 0, padding: 0, gap: 8 }}>
              {LIGE.map(([n, boja], i) => (
                <li key={n} className="red" style={{ gap: 10 }}>
                  <span style={{ width: 12, height: 12, borderRadius: '50%', background: boja }} />
                  <span style={{ fontWeight: i === 0 ? 700 : 500 }}>{n}</span>
                  {i === 0 && <span className="sporedno mali">svi kreću ovdje</span>}
                </li>
              ))}
            </ol>
            <p className="sporedno" style={{ fontSize: 14 }}>Svaki tjedan te spoji s oko 20 ljudi sličnog ritma. Prvih 5 po XP-u ide ligu gore, zadnjih 5 dolje. XP ima dnevni maksimum, pa pobjeđuje redovitost, a ne tko više sati provede u teretani.</p>
            <span className="oznaka plava">Stiže s korisničkim računima</span>
          </section>
        </>
      )}

      {kartica === 'dots' && (
        <>
          <section className="kartica red" style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
            {pr.ukupno && <RankIcon rang={pr.ukupno.rang} size={52} />}
            <div className="stup" style={{ gap: 4 }}>
              <span className="sporedno mali">Tvoji DOTS bodovi</span>
              <span className="broj" style={{ fontSize: 32 }}>{dots ? Math.round(dots) : '–'}</span>
              {pr.ukupno && <span style={{ fontWeight: 600, color: BOJA_RANGA[pr.ukupno.rang] }}>{pr.ukupno.naziv}</span>}
            </div>
          </section>
          <p className="sporedno" style={{ fontSize: 14 }}>
            DOTS je zbroj procijenjenog 1RM u benchu, čučnju i mrtvom, izjednačen za tjelesnu kilažu. Tako se lakši i teži ljudi mogu pošteno usporediti. Muškarci i žene se rangiraju odvojeno, a tvoja kilaža se nikome ne prikazuje.
          </p>
          {!dots && <p className="sporedno" style={{ fontSize: 14 }}>Za DOTS trebaš kilažu i barem jednu od tri vježbe (ili varijantu) u zadnjih 12 tjedana.</p>}
          {dots && (
            <section className="kartica">
              <span className="sporedno mali">Grubo, gdje si</span>
              <span style={{ fontSize: 15 }}>{dots < 200 ? 'Početak. Većina rekreativaca je između 200 i 300.' : dots < 300 ? 'Tipičan rekreativac koji redovito trenira.' : dots < 400 ? 'Jako dobro, iznad većine u teretani.' : 'Natjecateljska razina.'}</span>
            </section>
          )}
          <span className="oznaka plava">Ljestvica prijatelja i grada stiže s računima</span>
        </>
      )}
    </main>
  );
}
