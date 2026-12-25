import type { ReactNode } from 'react';

/** Letters along the plate's band, struck like the badges: a dark edge, a light one and the face on top. */
function Reljef({ children }: { children: ReactNode }) {
  return (
    <>
      <g fill="var(--u-tamno)" transform="translate(1 1.2)">{children}</g>
      <g fill="var(--u-svijetlo)" transform="translate(-.7 -.8)">{children}</g>
      <g fill="var(--u-slova)">{children}</g>
    </>
  );
}

/** A 20 kg plate cut off by the corner of today's card. The weight stands on its left, the one part no text covers. */
export function UtegUKutu() {
  return (
    <svg className="uteg-u-kutu" viewBox="-101 -101 202 202" aria-hidden="true">
      <circle r="100" fill="var(--u-rub)" />
      <circle r="99.2" fill="none" stroke="var(--u-svijetlo)" strokeWidth="1.4" />
      <circle r="88" fill="var(--u-polje)" stroke="var(--u-tamno)" strokeWidth="2" />
      <circle r="52" fill="var(--u-rub)" stroke="var(--u-svijetlo)" strokeWidth="1.2" />
      <circle r="47" fill="var(--u-polje)" stroke="var(--u-tamno)" strokeWidth="1.6" />
      <circle r="27" fill="var(--u-celik)" stroke="var(--u-svijetlo)" strokeWidth="1.4" />
      <circle r="20" fill="none" stroke="var(--u-tamno)" strokeWidth="1.4" />
      <circle r="13" fill="var(--u-rupa)" stroke="var(--u-tamno)" strokeWidth="2" />
      <path id="uteg-luk" d="M0 61 A61 61 0 0 1 0 -61" fill="none" />
      <g fontFamily="Anton, Impact, sans-serif" fontSize="23" letterSpacing="1.5" textAnchor="middle">
        <Reljef><text><textPath href="#uteg-luk" startOffset="50%">20 KG</textPath></text></Reljef>
      </g>
    </svg>
  );
}
