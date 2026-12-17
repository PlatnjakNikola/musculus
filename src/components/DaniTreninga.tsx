import { useState } from 'react';
import { azurirajProfil } from '../akcije';
import { mn } from '../lib/format';
import { predlozeniDani } from '../lib/raspored';
import { DANI_KRATKO } from '../lib/vrijeme';

/** Seven day chips, Monday first. */
function CipoviDana({ dani, onChange }: { dani: number[]; onChange: (dani: number[]) => void }) {
  return (
    <div className="dani-odabir" role="group" aria-label="Training days">
      {DANI_KRATKO.map((d, i) => (
        <button key={d} type="button" className="cip" aria-pressed={dani.includes(i)}
          onClick={() => onChange(dani.includes(i) ? dani.filter((x) => x !== i) : [...dani, i].sort((a, b) => a - b))}>{d}</button>
      ))}
    </div>
  );
}

const napomena = (broj: number, daniTjedno: number) =>
  broj === 0 ? 'No fixed days: every day shows the next workout.'
    : broj === daniTjedno ? 'The other days are rest days, with mobility or a walk if you feel like it.'
      : `Your plan has ${mn(daniTjedno, 'workout')} a week; they simply rotate through the ${mn(broj, 'day')} you picked.`;

/** Settings: training days, saved as you tap. */
export function PostavkeDana({ daniTreninga, daniTjedno }: { daniTreninga: number[] | undefined; daniTjedno: number }) {
  const dani = daniTreninga ?? [];
  return (
    <>
      <CipoviDana dani={dani} onChange={(novi) => void azurirajProfil({ daniTreninga: novi })} />
      <span className="sporedno mali">{napomena(dani.length, daniTjedno)}</span>
    </>
  );
}

/** Asked once on Today: which days are for training, so the rest show as rest days. */
export function PitanjeDana({ daniTjedno }: { daniTjedno: number }) {
  const [dani, setDani] = useState(() => predlozeniDani(daniTjedno));
  const [sprema, setSprema] = useState(false);
  const spremi = async (novi: number[]) => {
    setSprema(true);
    await azurirajProfil({ daniTreninga: novi });
  };
  return (
    <section className="kartica uska" style={{ gap: 10 }}>
      <span className="stup" style={{ gap: 2 }}>
        <strong>Which days do you train?</strong>
        <span className="sporedno mali">The other days become rest days on Today, with mobility or a walk to pick from.</span>
      </span>
      <CipoviDana dani={dani} onChange={setDani} />
      <span className="sporedno mali">{napomena(dani.length, daniTjedno)}</span>
      <div className="red" style={{ gap: 8 }}>
        <button type="button" className="gumb glavni" style={{ flex: 1 }} disabled={sprema} onClick={() => void spremi(dani)}>Save days</button>
        <button type="button" className="gumb" style={{ flex: 1 }} disabled={sprema} onClick={() => void spremi([])}>Any day</button>
      </div>
    </section>
  );
}
