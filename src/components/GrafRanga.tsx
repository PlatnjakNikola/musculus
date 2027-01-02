import { useMemo } from 'react';
import { KATEGORIJE_NAZIVI } from '../data/vjezbe';
import { useStanje } from '../kontekst';
import { RANG_KATEGORIJE } from '../lib/analiza';
import { rangIzBodova } from '../lib/rang';
import { povijestRanga } from '../lib/rangCilj';
import { serijeGotovih } from '../stanje';
import { ISPUNA_RANGA } from './RankIcon';
import { lokala } from '../lib/jezik';
import { prevedi } from '../lib/jezik';
import { mn } from '../lib/format';

interface Tocka { datum: Date; b: number }

/** How far a rank moved: whole steps once there is one, a share of the next step until then. */
export function pomak(od: number, sada: number): { kratko: string; recenica: string; smjer: -1 | 0 | 1 } {
  const d = sada - od, k = Math.abs(d);
  if (k < 0.01) return { kratko: 'same', recenica: prevedi('the same'), smjer: 0 };
  const smjer = d > 0 ? 1 : -1;
  const n = Math.floor(k + 1e-9);
  const koliko = n ? mn(n, 'step') : `${Math.max(1, Math.round(k * 100))}%`;
  return { kratko: `${d > 0 ? '+' : '−'}${koliko}`, recenica: `${d > 0 ? prevedi('up') : prevedi('down')} ${koliko}${n ? '' : prevedi(' of a step')}`, smjer };
}

/** Where every rank has been, the overall one and each group under it, each line close up in its rank's own colour. */
export function GrafRanga() {
  const { p } = useStanje();
  const povijest = useMemo(() => povijestRanga(serijeGotovih(p), p.vjezbe, p.profil, p.mjerenja), [p]);
  const crte = (['ukupno', ...RANG_KATEGORIJE] as const).map((k) => ({
    k, naziv: k === 'ukupno' ? prevedi('Overall') : KATEGORIJE_NAZIVI[k],
    tocke: povijest.flatMap((t): Tocka[] => { const b = k === 'ukupno' ? t.ukupno : t.kategorije[k]; return b === null || b === undefined ? [] : [{ datum: t.datum, b }]; })
  }));
  // One point is no line yet: until a week or two of training there is nothing to show.
  const duge = crte.filter((c) => c.tocke.length > 1);
  if (!duge.length) return null;
  const pocetak = new Date(Math.min(...duge.map((c) => c.tocke[0].datum.getTime())));
  const od = pocetak.toLocaleDateString(lokala, { month: 'long', ...(pocetak.getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' }) });
  return (
    <section className="kartica" style={{ gap: 4 }}>
      <div className="red razmak"><h2>{prevedi('Rank over time')}</h2><span className="sporedno">{prevedi('since {0}', od)}</span></div>
      <ul className="popis">
        {duge.map(({ k, naziv, tocke }) => {
          const sada = rangIzBodova(tocke.at(-1)!.b);
          const { kratko, recenica, smjer } = pomak(tocke[0].b, tocke.at(-1)!.b);
          return (
            <li key={k} className="put-ranga">
              <span>{naziv}</span>
              <Crta tocke={tocke} boja={ISPUNA_RANGA[sada.rang]} opis={prevedi('{0}: {1}, {2} since {3}', naziv, sada.naziv, recenica, tocke[0].datum.toLocaleDateString(lokala, { month: 'long' }))} />
              <span aria-hidden="true" className={smjer > 0 ? 'gore' : smjer < 0 ? 'dolje' : undefined}>{kratko}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

const W = 120, H = 26;

function Crta({ tocke, boja, opis }: { tocke: Tocka[]; boja: string; opis: string }) {
  const [dno, vrh] = [Math.min(...tocke.map((t) => t.b)), Math.max(...tocke.map((t) => t.b))];
  // Small moves are not blown up: the line needs at least a quarter of a step to fill its height.
  const raspon = Math.max(vrh - dno, 0.25), sredina = (vrh + dno) / 2;
  const [t0, t1] = [tocke[0].datum.getTime(), tocke.at(-1)!.datum.getTime()];
  const x = (d: Date) => 3 + ((d.getTime() - t0) / Math.max(1, t1 - t0)) * (W - 8);
  const y = (b: number) => H / 2 - ((b - sredina) / raspon) * (H - 8);
  const zadnja = tocke.at(-1)!;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={opis}>
      <path d={tocke.map((t, i) => `${i ? 'L' : 'M'}${x(t.datum).toFixed(1)} ${y(t.b).toFixed(1)}`).join(' ')} fill="none" stroke={boja} strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={x(zadnja.datum)} cy={y(zadnja.b)} r="3.6" fill={boja} />
    </svg>
  );
}
