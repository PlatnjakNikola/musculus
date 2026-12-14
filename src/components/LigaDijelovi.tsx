import { useStanje } from '../kontekst';
import { dodajDane, kljucTjedna, kratkiDatum, pocetakTjedna } from '../lib/vrijeme';
import { BOJA_RANGA, RankIcon } from './RankIcon';

/** The six leagues, lowest first. The same names the server counts with (liga 0 to 5). */
export const LIGE = [
  ['Mouse', 'var(--bronze)'], ['Rabbit', 'var(--silver)'], ['Fox', 'var(--gold)'],
  ['Wolf', 'var(--platinum)'], ['Bear', 'var(--emerald)'], ['Gorilla', 'var(--diamond)']
] as const;

export function preostaloDana(sada = new Date()): number {
  return 7 - Math.floor((sada.getTime() - pocetakTjedna(sada).getTime()) / 864e5);
}

export const tekstDana = (n: number) => (n === 1 ? 'Last day' : `${n} days left`);

/** Your XP over the last 8 weeks, from this phone. */
export function TjedniXp({ naslov = 'This week', bezBroja = false }: { naslov?: string; bezBroja?: boolean }) {
  const { p, pr } = useStanje();
  const sada = new Date();
  const pocetak = pocetakTjedna(sada);
  const tjedni = Array.from({ length: 8 }, (_, i) => {
    const od = dodajDane(pocetak, -7 * (7 - i));
    const k = kljucTjedna(od);
    return { od, xp: p.xp.filter((x) => kljucTjedna(new Date(x.datum)) === k).reduce((a, x) => a + x.xp, 0), ovaj: i === 7 };
  });
  const max = Math.max(150, ...tjedni.map((t) => t.xp));
  const najbolji = Math.max(...tjedni.slice(0, 7).map((t) => t.xp));
  return (
    <section className="kartica">
      <div className="red razmak">
        <span className="sporedno mali">{naslov}</span>
        {!bezBroja && <span className="sporedno mali">{tekstDana(preostaloDana(sada))}</span>}
      </div>
      {!bezBroja && <span className="broj" style={{ fontSize: 36, color: 'var(--reward)' }}>{pr.xpOvajTjedan} XP</span>}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(8, minmax(0, 1fr))', gap: 6, alignItems: 'end', height: 96 }} role="img" aria-label={`XP over the last 8 weeks: ${tjedni.map((t) => t.xp).join(', ')}`}>
        {tjedni.map((t, i) => (
          <div key={i} className="stup" style={{ gap: 4, alignItems: 'center', justifyContent: 'flex-end', height: '100%' }}>
            <span style={{ width: '100%', maxWidth: 28, height: `${Math.max(4, (t.xp / max) * 76)}px`, borderRadius: 6, background: t.ovaj ? 'var(--reward)' : 'var(--primary)', opacity: t.ovaj ? 1 : 0.35 + (i / 7) * 0.4 }} />
            <span className="sporedno" style={{ fontSize: 10 }}>{kratkiDatum(t.od)}</span>
          </div>
        ))}
      </div>
      <span className="sporedno mali">{najbolji > 0 ? `Best week in the last 2 months: ${najbolji} XP.` : 'Every workout, warm-up, core block and PR earns XP.'}</span>
    </section>
  );
}

export function OpisLige({ moja }: { moja?: number }) {
  return (
    <section className="kartica">
      <h2 style={{ fontSize: 18 }}>How the league works</h2>
      <ol className="stup" style={{ listStyle: 'none', margin: 0, padding: 0, gap: 8 }}>
        {LIGE.map(([n, boja], i) => (
          <li key={n} className="red" style={{ gap: 10 }}>
            <span style={{ width: 12, height: 12, borderRadius: '50%', background: boja }} />
            <span style={{ fontWeight: i === (moja ?? 0) ? 700 : 500 }}>{n}</span>
            {moja === undefined ? i === 0 && <span className="sporedno mali">everyone starts here</span> : i === moja && <span className="sporedno mali">you're here</span>}
          </li>
        ))}
      </ol>
      <p className="sporedno" style={{ fontSize: 14 }}>Each week, Monday to Sunday, you're in a group of up to 20 people from your league. The top 5 by XP move up a league and the bottom 5 move down; in a smaller group, a quarter. XP has a daily max, so turning up wins, not whoever spends the most hours in the gym.</p>
    </section>
  );
}

/** Your DOTS score, from this phone, then what DOTS is (after the ladder, when signed in). */
export function MojDots({ objasnjenje = true }: { objasnjenje?: boolean }) {
  const { pr } = useStanje();
  const dots = pr.dots;
  return (
    <>
      <section className="kartica red" style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
        {pr.ukupno && <RankIcon rang={pr.ukupno.rang} size={52} />}
        <div className="stup" style={{ gap: 4 }}>
          <span className="sporedno mali">Your DOTS score</span>
          <span className="broj" style={{ fontSize: 32 }}>{dots ? Math.round(dots) : '–'}</span>
          {pr.ukupno && <span style={{ fontWeight: 600, color: BOJA_RANGA[pr.ukupno.rang] }}>{pr.ukupno.naziv}</span>}
        </div>
      </section>
      {objasnjenje && <DotsObjasnjenje />}
    </>
  );
}

export function DotsObjasnjenje() {
  const { pr } = useStanje();
  return (
    <>
      <p className="sporedno" style={{ fontSize: 14 }}>
        DOTS is your estimated 1RM in the bench, squat and deadlift added up and adjusted for bodyweight and sex, so everyone can be compared fairly on one ladder. Your bodyweight is never shown to anyone.
      </p>
      {!pr.dots && <p className="sporedno" style={{ fontSize: 14 }}>For DOTS you need your bodyweight and a result in all three lifts (bench, squat and deadlift, or their variations) in the last 12 weeks.</p>}
    </>
  );
}
