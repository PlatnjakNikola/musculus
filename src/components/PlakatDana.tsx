import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { NAZIV_MISICA } from '../data/vjezbe';
import type { MisiciDana } from '../lib/danas';
import { redoviNaziva } from '../lib/plakat';
import type { Misic } from '../types';
import { LikTijela } from './TijeloKarta';

/** Main muscles strong, helping ones quieter, the rest of the body plain. */
export const bojaDana = (m: Pick<MisiciDana, 'glavni' | 'pomocni'>) => (x: Misic) =>
  (m.glavni.has(x) ? 'var(--misic)' : m.pomocni.has(x) ? 'var(--misic2)' : 'var(--tijelo)');

/** "Works chest, side delts and biceps": the same as the colours, for whoever can't see them. */
const uRijecima = (m: MisiciDana) => {
  const imena = [...m.glavni].map((x) => NAZIV_MISICA[x].toLowerCase());
  return imena.length ? `Works ${imena.length > 1 ? `${imena.slice(0, -1).join(', ')} and ${imena.at(-1)}` : imena[0]}. ` : '';
};

/** Half of the turn: the old side goes in it, the new one comes in the other half. */
const POLA_OKRETA = 200;

/**
 * The body with today's muscles. One large figure on the side with more of the work, two smaller ones when it's split. It
 * never turns by itself: only when another day is picked whose work is on the other side.
 */
function LikDana({ m, onDodir }: { m: MisiciDana; onDodir?: () => void }) {
  const prije = useRef(m);
  const [odlazi, setOdlazi] = useState<MisiciDana | null>(null);
  const [okrenut, setOkrenut] = useState(false);
  useLayoutEffect(() => {
    const p = prije.current;
    prije.current = m;
    if (p.obje || m.obje || p.strana === m.strana || window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setOdlazi(null); setOkrenut(false); return; }
    setOdlazi(p);
    setOkrenut(true);
    const t = window.setTimeout(() => setOdlazi(null), POLA_OKRETA);
    return () => window.clearTimeout(t);
  }, [m.strana, m.obje]);
  useLayoutEffect(() => { prije.current = m; });

  const sad = odlazi ?? m;
  const boja = bojaDana(sad);
  const slika = sad.obje
    ? <><LikTijela pogled="prednji" boja={boja} /><LikTijela pogled="straznji" boja={boja} /></>
    : <LikTijela pogled={sad.strana} boja={boja} />;
  const klasa = `plakat-lik${sad.obje ? ' par' : ''}${odlazi ? ' odlazi' : okrenut ? ' dolazi' : ''}`;
  const stil = { '--pola': `${POLA_OKRETA}ms` } as CSSProperties;
  return onDodir
    ? <button type="button" className={klasa} style={stil} onClick={onDodir} aria-label={`${uRijecima(m)}See the whole workout`}>{slika}</button>
    : <div className={klasa} style={stil} role="img" aria-label={uRijecima(m) || 'Body'}>{slika}</div>;
}

export interface RedPlakata {
  kljuc: string;
  naziv: string;
  /** The line under the name: sets and reps, or how far it is. */
  ispod?: ReactNode;
  desno?: ReactNode;
}

/** How many exercises stand on the poster; the others wait behind a tap. */
const NA_PLAKATU = 3;

/**
 * Today's workout as a poster: its name as large as it fits, what's in it on the left, the body it works on the right, and
 * whatever follows (the one button) along the bottom.
 */
export function PlakatDana({ naziv, misici, info, redovi, jos, onVise, cilj, children }: {
  naziv: string;
  misici: MisiciDana;
  info: ReactNode;
  redovi: RedPlakata[];
  /** Said after "+ 4 more". */
  jos?: string;
  /** Opens the whole workout, from the figure and from "+ 4 more". */
  onVise?: () => void;
  /** The aim of the day, under the button: with it there's less height for the name. */
  cilj?: ReactNode;
  children: ReactNode;
}) {
  const { redovi: ime, em } = redoviNaziva(naziv, cilj ? 150 : undefined);
  const prvi = redovi.slice(0, NA_PLAKATU);
  const ostalo = redovi.length - NA_PLAKATU;
  const visak = ostalo > 0 ? `+ ${ostalo} more${jos ? `, ${jos}` : ''}` : jos ? jos[0].toUpperCase() + jos.slice(1) : null;
  return (
    <section className={`plakat redova-${Math.min(3, ime.length)}`} aria-label={naziv}>
      <div className="plakat-gore">
        <LikDana m={misici} onDodir={onVise} />
        <h2 className={`plakat-ime${misici.obje ? ' uz-par' : ''}`} style={{ '--em': em, '--redova': ime.length } as CSSProperties}>
          {ime.map((r, i) => <span key={i}>{r}{i < ime.length - 1 && !r.endsWith('/') ? ' ' : ''}</span>)}
        </h2>
        {info}
        <div className="plakat-popis">
          <ul aria-label="Exercises" style={{ '--n': prvi.length } as CSSProperties}>
            {prvi.map((r) => (
              <li key={r.kljuc} className={r.ispod ? 'dva-reda' : undefined}>
                <strong>{r.naziv}</strong>
                {r.ispod && <span className="sporedno plakat-ispod">{r.ispod}</span>}
                {r.desno && <span className="plakat-desno">{r.desno}</span>}
              </li>
            ))}
          </ul>
          {visak && (onVise ? <button type="button" className="plakat-jos" onClick={onVise}>{visak}</button> : <span className="plakat-jos">{visak}</span>)}
        </div>
      </div>
      {children}
      {cilj}
    </section>
  );
}
