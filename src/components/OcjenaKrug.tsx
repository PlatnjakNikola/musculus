import type { CSSProperties } from 'react';
import { prevedi } from '../lib/jezik';

/**
 * A workout's score as a ring that fills up to it, the number in the middle. The number is HTML over the ring, not SVG
 * text: iPhone Safari placed SVG text off centre.
 */
export function OcjenaKrug({ bodovi, velicina = 76 }: { bodovi: number; velicina?: number }) {
  const r = 30;
  const opseg = 2 * Math.PI * r;
  const boja = bodovi >= 90 ? 'var(--reward)' : bodovi >= 62 ? 'var(--text)' : 'var(--text2)';
  return (
    <div className="ocjena-krug" role="img" aria-label={prevedi('Score {0} of 100', bodovi)} style={{ width: velicina, height: velicina, fontSize: (velicina * 22) / 76 }}>
      <svg width={velicina} height={velicina} viewBox="0 0 76 76" aria-hidden="true">
        <circle cx="38" cy="38" r={r} fill="none" stroke="var(--track)" strokeWidth="7" />
        <circle className="ocjena-luk" cx="38" cy="38" r={r} fill="none" stroke={boja} strokeWidth="7" strokeLinecap="round"
          strokeDasharray={`${(opseg * bodovi) / 100} ${opseg}`} transform="rotate(-90 38 38)" style={{ '--opseg': opseg } as CSSProperties} />
      </svg>
      <span aria-hidden="true">{bodovi}</span>
    </div>
  );
}
