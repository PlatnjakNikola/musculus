import type { CSSProperties } from 'react';

/** A workout's score as a ring that fills up to it, the number in the middle. */
export function OcjenaKrug({ bodovi, velicina = 76 }: { bodovi: number; velicina?: number }) {
  const r = 30;
  const opseg = 2 * Math.PI * r;
  const boja = bodovi >= 90 ? 'var(--reward)' : bodovi >= 62 ? 'var(--primary)' : 'var(--text2)';
  return (
    <svg width={velicina} height={velicina} viewBox="0 0 76 76" role="img" aria-label={`Score ${bodovi} of 100`} style={{ flex: 'none' }}>
      <circle cx="38" cy="38" r={r} fill="none" stroke="var(--track)" strokeWidth="7" />
      <circle className="ocjena-luk" cx="38" cy="38" r={r} fill="none" stroke={boja} strokeWidth="7" strokeLinecap="round"
        strokeDasharray={`${(opseg * bodovi) / 100} ${opseg}`} transform="rotate(-90 38 38)" style={{ '--opseg': opseg } as CSSProperties} />
      <text x="38" y="39" textAnchor="middle" dominantBaseline="middle" fontFamily="'Space Grotesk', sans-serif" fontWeight="700" fontSize="22" fill="var(--text)">{bodovi}</text>
    </svg>
  );
}
