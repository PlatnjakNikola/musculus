import { useState } from 'react';
import { azurirajProfil } from '../akcije';
import { useStanje } from '../kontekst';
import { mn } from '../lib/format';
import { daniPlana } from '../lib/programi';
import { predlozeniDani } from '../lib/raspored';
import { DANI_KRATKO } from '../lib/vrijeme';

export const DANI_DUGO = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/**
 * The week: seven day chips (Monday first), then what each day holds. With as many days as the plan has workouts,
 * every workout gets its own weekday; the rest are rest days. Some programs take turns instead: `tjedno` is how many
 * days a week theirs asks for. `popis: false` where the workouts are listed on the same screen, each with its day.
 */
export function TjedanTreninga({ dani, nazivi, tjedno = nazivi.length, popis = true, onChange }: { dani: number[]; nazivi: string[]; tjedno?: number; popis?: boolean; onChange: (dani: number[]) => void }) {
  const stalni = dani.length > 0 && dani.length === nazivi.length;
  const naSmjenu = tjedno > nazivi.length;
  return (
    <div className="stup" style={{ gap: 12 }}>
      <div className="dani-odabir" role="group" aria-label="Training days">
        {DANI_KRATKO.map((d, i) => (
          <button key={d} type="button" className="cip" aria-pressed={dani.includes(i)} aria-label={DANI_DUGO[i]}
            onClick={() => onChange(dani.includes(i) ? dani.filter((x) => x !== i) : [...dani, i].sort((a, b) => a - b))}>{d}</button>
        ))}
      </div>
      {popis && dani.length > 0 && (
        <ul className="tjedan-pregled" aria-label="Your week">
          {DANI_DUGO.map((d, i) => {
            const k = dani.indexOf(i);
            return (
              <li key={d} className={k >= 0 ? 'tp-trening' : 'tp-odmor'}>
                <span>{d}</span>
                <span>{k < 0 ? 'Rest' : stalni ? nazivi[k] : 'Next workout in order'}</span>
              </li>
            );
          })}
        </ul>
      )}
      <span className="sporedno mali">
        {dani.length === 0
          ? 'No fixed days: Today always shows the next workout in order.'
          : naSmjenu && dani.length !== tjedno
            ? `This program is done ${tjedno} days a week${nazivi.length > 1 ? `, its ${nazivi.length} workouts taking turns` : ''}. You have ${mn(dani.length, 'day')} picked.`
            : stalni || naSmjenu
              ? 'Rest days need nothing at all. If you feel like moving, Today offers 12 minutes of mobility or an easy walk.'
              : `Your plan has ${mn(nazivi.length, 'workout')}. Pick ${mn(nazivi.length, 'day')} to give each its own day; with ${dani.length} they rotate in order.`}
      </span>
    </div>
  );
}

/** Settings: training days, saved as you tap. */
export function PostavkeDana() {
  const { p } = useStanje();
  return <TjedanTreninga dani={p.profil.daniTreninga ?? []} nazivi={p.plan?.dani.map((d) => d.naziv) ?? []} tjedno={p.plan && daniPlana(p.plan)} onChange={(novi) => void azurirajProfil({ daniTreninga: novi })} />;
}

/** Asked once on Today: which days are for training, so each workout gets its day and the rest show as rest days. */
export function PitanjeDana() {
  const { p } = useStanje();
  const nazivi = p.plan?.dani.map((d) => d.naziv) ?? [];
  const tjedno = (p.plan && daniPlana(p.plan)) || p.profil.daniTjedno;
  const [dani, setDani] = useState(() => predlozeniDani(tjedno));
  const [sprema, setSprema] = useState(false);
  const spremi = async (novi: number[]) => {
    setSprema(true);
    await azurirajProfil({ daniTreninga: novi });
  };
  return (
    <section className="kartica uska" style={{ gap: 12 }}>
      <span className="stup" style={{ gap: 4 }}>
        <strong>Which days do you train?</strong>
        <span className="sporedno mali">Each workout gets its own day, and the others become rest days.</span>
      </span>
      <TjedanTreninga dani={dani} nazivi={nazivi} tjedno={tjedno} onChange={setDani} />
      <div className="red" style={{ gap: 8 }}>
        <button type="button" className="gumb glavni" style={{ flex: 1 }} disabled={sprema} onClick={() => void spremi(dani)}>Save days</button>
        <button type="button" className="gumb" style={{ flex: 1 }} disabled={sprema} onClick={() => void spremi([])}>Any day</button>
      </div>
    </section>
  );
}
