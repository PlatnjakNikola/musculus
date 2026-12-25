import type { CiljUTreningu } from '../lib/rangCilj';
import type { RangInfo } from '../lib/rang';
import { BOJA_RANGA, RankIcon, SJAJ_RANGA } from './RankIcon';

/**
 * The rank in the middle of a workout: what the next step takes on this exercise ("62 × 5 for Beginner I"), lit while a
 * set that brings it is typed in, and the step itself once it's done. Where nothing is in reach, just where you stand.
 */
export function CiljCip({ skupina, sada, cilj, opis, upisano }: {
  skupina: string; sada: RangInfo; cilj: CiljUTreningu | null; opis: string | null;
  /** The step the typed set brings. */
  upisano: RangInfo | null;
}) {
  const s = cilj?.sljedeci;
  const novi = cilj?.dosegnuto;
  if (upisano) {
    return (
      <span className="cilj-cip pali" role="status" style={{ '--sjaj': SJAJ_RANGA[upisano.rang] } as React.CSSProperties}>
        <RankIcon rang={upisano.rang} size={22} />This set = {upisano.naziv}
      </span>
    );
  }
  if (novi) {
    return (
      <span className="cilj-cip dosegnut" role="status" style={{ '--sjaj': SJAJ_RANGA[novi.rang] } as React.CSSProperties}>
        <RankIcon rang={novi.rang} size={22} />{novi.naziv} reached
      </span>
    );
  }
  if (s && opis) {
    return (
      <span className="cilj-cip" aria-label={`Goal: ${opis} for ${s.info.naziv}`}>
        <RankIcon rang={s.info.rang} size={20} /><strong>{opis}</strong> for <span style={{ color: `color-mix(in srgb, ${BOJA_RANGA[s.info.rang]} 88%, var(--text))` }}>{s.info.naziv}</span>
      </span>
    );
  }
  return <span className="cilj-cip" style={{ color: `color-mix(in srgb, ${BOJA_RANGA[sada.rang]} 88%, var(--text))` }}><RankIcon rang={sada.rang} size={20} />{skupina} · {sada.naziv}</span>;
}
