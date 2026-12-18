import { useStanje } from '../kontekst';
import { BOJA_RANGA, RankIcon } from './RankIcon';

/** The eight leagues, lowest first. The same numbers the server counts with (liga 0 to 7). */
export const LIGE = [
  ['Mouse', 'var(--bronze)'], ['Snake', 'var(--silver)'], ['Wolf', 'var(--gold)'],
  ['Eagle', 'var(--platinum)'], ['Bear', 'var(--diamond)'], ['Gorilla', 'var(--master)'],
  ['Lion', 'var(--legend)'], ['Dragon', 'var(--mythic)']
] as const;

/** Your DOTS score, from this phone, then what DOTS is (after the ladder, when signed in). */
export function MojDots({ objasnjenje = true }: { objasnjenje?: boolean }) {
  const { pr } = useStanje();
  const dots = pr.dots;
  return (
    <>
      <section className="kartica red" style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
        {pr.ukupno && <RankIcon rang={pr.ukupno.rang} size={56} stupanj={pr.ukupno.stupanj} />}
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
