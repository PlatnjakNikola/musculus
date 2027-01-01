import type { ReactNode } from 'react';

/** A row of choices as chips: one picked, or several when given a list. */
/** With a unit all of them share one row, equally wide: the unit is in the title above, and read out with each. */
export function Cipovi<T extends string | number>({ opcije, vrijednost, onChange, oznaka, jedinica }: { opcije: [T, string][]; vrijednost: T | T[]; onChange: (v: T) => void; oznaka: string; jedinica?: string }) {
  return (
    <div className={`cipovi${jedinica ? ' jednaki' : ''}`} role="group" aria-label={oznaka}>
      {opcije.map(([v, n]) => (
        <button key={String(v)} type="button" className="cip" aria-label={jedinica && `${n} ${jedinica}`} aria-pressed={Array.isArray(vrijednost) ? vrijednost.includes(v) : vrijednost === v} onClick={() => onChange(v)}>{n}</button>
      ))}
    </div>
  );
}

/** One on/off setting with a line on what it does. */
export function Prekidac({ naziv, opis, vrijednost, onChange, onemogucen }: { naziv: string; opis?: ReactNode; vrijednost: boolean; onChange: (da: boolean) => void; onemogucen?: boolean }) {
  return (
    <label className="prekidac-red">
      <span className="stup" style={{ gap: 4 }}><span>{naziv}</span>{opis && <span className="sporedno mali">{opis}</span>}</span>
      <input type="checkbox" role="switch" className="prekidac" checked={vrijednost} disabled={onemogucen} onChange={(e) => onChange(e.target.checked)} />
    </label>
  );
}

export const Poruka = ({ tekst }: { tekst: string | null }) => (tekst ? <p role="status" style={{ fontSize: '.875rem' }}>{tekst}</p> : null);
