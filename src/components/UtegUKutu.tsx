import { prevedi } from '../lib/jezik';

/** A 20 kg plate cut off by the corner of today's card: hardly there, and the weight on it even less. */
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
      <text fontWeight="800" fontSize="19" letterSpacing="1.5" textAnchor="middle" fill="var(--u-slova)"><textPath href="#uteg-luk" startOffset="50%">{prevedi('20 KG')}</textPath></text>
    </svg>
  );
}
