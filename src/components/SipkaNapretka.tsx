import type { CSSProperties } from 'react';

/** Width and height of each plate, from the collar out: eight questions, eight plates. */
const PLOCE = [[10, 42], [10, 42], [9, 36], [8, 30], [7, 24], [6, 20], [5, 16], [4, 13]];

/** The way through the first questions as a bar being loaded: every one puts a plate on each end. `puna`: all of them, over the width of the screen. */
export function SipkaNapretka({ n = PLOCE.length, puna }: { n?: number; puna?: boolean }) {
  let x = 62;
  const ploce = PLOCE.slice(0, n).map(([w, h]) => { const p = { x, w, h }; x += w + 1.5; return p; });
  return (
    <svg className={`sipka-napretka${puna ? ' puna' : ''}`} viewBox="-140 -22 280 44" aria-hidden="true">
      <rect className="celik" x="-139" y="-2.4" width="278" height="4.8" rx="2.4" />
      {[1, -1].map((s) => (
        <g key={s} transform={`scale(${s} 1)`}>
          <rect className="celik" x="56" y="-7" width="4.5" height="14" rx="1.4" />
          {ploce.map((p, i) => <rect key={i} className={!puna && i === n - 1 ? 'nova' : undefined} style={{ '--i': i } as CSSProperties} x={p.x} y={-p.h / 2} width={p.w} height={p.h} rx="2" />)}
        </g>
      ))}
    </svg>
  );
}
