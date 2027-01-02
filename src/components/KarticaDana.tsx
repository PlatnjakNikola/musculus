import type { CSSProperties, ReactNode } from 'react';
import { NAZIV_MISICA } from '../data/vjezbe';
import type { MisiciDana } from '../lib/danas';
import type { Misic } from '../types';
import { LikTijela } from './TijeloKarta';
import { UtegUKutu } from './UtegUKutu';
import { malim, prevedi } from '../lib/jezik';

/** The size a day's name gets: "Push" as large as it goes, a long one in two or three smaller lines. */
const velicinaImena = (naziv: string) => {
  const najdulja = Math.max(...naziv.split(/\s+/).map((r) => r.length));
  return naziv.length <= 7 ? 56 : naziv.length <= 12 && najdulja <= 9 ? 44 : naziv.length <= 24 && najdulja <= 12 ? 34 : 27;
};

/** Today's workout on one card: its name, what it is in a line or two, and the one button. */
export function KarticaDana({ naziv, tekst, ispod, children }: {
  naziv: string;
  /** The line that matters: the muscles, how far it is, or how long it took. */
  tekst?: ReactNode;
  ispod?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="dan-kartica">
      <UtegUKutu />
      <div className="dan-tekst">
        <h2 className="dan-ime" style={{ '--ime': `${velicinaImena(naziv) / 16}rem` } as CSSProperties}>{naziv}</h2>
        {tekst && <strong>{tekst}</strong>}
        {ispod}
      </div>
      {children}
    </section>
  );
}

/** One dash an exercise, lit from the left as they are done. */
export function CrticeVjezbi({ od, gotovo }: { od: number; gotovo: number }) {
  return <span className="dan-crtice" aria-hidden="true">{Array.from({ length: od }, (_, i) => <i key={i} className={i < gotovo ? 'da' : undefined} />)}</span>;
}

/** Main muscles strong, helping ones quieter, the rest of the body plain. */
const bojaDana = (m: Pick<MisiciDana, 'glavni' | 'pomocni'>) => (x: Misic) =>
  (m.glavni.has(x) ? 'var(--misic)' : m.pomocni.has(x) ? 'var(--misic2)' : 'var(--tijelo)');

/** The whole body from both sides with today's muscles lit, the same picture every day: only what glows changes. */
export function LikoviDana({ m }: { m: MisiciDana }) {
  const imena = [...m.glavni].map((x) => malim(NAZIV_MISICA[x]));
  if (!imena.length) return null;
  return (
    <span className="dan-likovi" role="img" aria-label={prevedi('Works {0}', imena.length > 1 ? prevedi('{0} and {1}', imena.slice(0, -1).join(', '), imena.at(-1)) : imena[0])}>
      <LikTijela pogled="prednji" boja={bojaDana(m)} />
      <LikTijela pogled="straznji" boja={bojaDana(m)} />
    </span>
  );
}
