import { imeIOprema } from '../lib/format';
import type { Vjezba } from '../types';
import { SlicicaVjezbe } from './SlicicaVjezbe';

/** An exercise of the running workout while another one is open: what to lift or what was done, and a dot for every set. One tap opens it. */
export function RedVjezbe({ v, naziv, opis, oznaka, gotovih, ukupno, rekord, preskocena, onOtvori }: {
  v?: Vjezba; naziv: string; opis: string;
  /** Its place in a superset: A1. */
  oznaka?: string | null;
  gotovih: number; ukupno: number; rekord: boolean; preskocena: boolean;
  onOtvori: (red: HTMLElement) => void;
}) {
  const gotova = preskocena || gotovih >= ukupno;
  // The equipment goes to the small line: long names stay in one row.
  const [ime, oprema] = v ? imeIOprema(v) : [naziv, null];
  return (
    <button type="button" className={`vj-red${gotova ? ' gotova' : ''}`} onClick={(e) => onOtvori(e.currentTarget)}
      aria-label={`${oznaka ? `${oznaka} ` : ''}${naziv}, ${preskocena ? 'skipped' : `${gotovih} of ${ukupno} sets done`}`}>
      {v ? <SlicicaVjezbe v={v} /> : <span className="vj-ikona" />}
      <span className="vj-ime">
        <strong>{ime}{oznaka && <>{'\u00A0'}<span className="ss-znak">{oznaka}</span></>}</strong>
        <span className="sporedno">{preskocena ? 'Skipped' : [oprema, opis].filter(Boolean).join(' · ')}</span>
      </span>
      {rekord && <span className="pr-pecat" aria-hidden="true">PR</span>}
      {ukupno > 6 ? <span className="sporedno tablicni">{gotovih}/{ukupno}</span>
        : <span className="tocke" aria-hidden="true">{Array.from({ length: ukupno }, (_, i) => <i key={i} className={i < gotovih ? 'da' : undefined} />)}</span>}
    </button>
  );
}
