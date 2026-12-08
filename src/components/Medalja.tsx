import type { CSSProperties } from 'react';
import { razinaZnacke, type Znacka } from '../lib/znacke';
import { ZnackaIkona } from './ZnackaIkona';

/**
 * A badge as a struck medal: a metal rim in the badge's rarity, a darker face and the icon embossed on it.
 * Locked medals are grey, and a ring around them fills with the progress towards unlocking.
 */
export function Medalja({ z, velicina = 56, zakljucana = false, napredak, sjaj = false }: {
  z: Znacka; velicina?: number; zakljucana?: boolean; napredak?: number; sjaj?: boolean;
}) {
  const razina = zakljucana ? 'zakljucana' : razinaZnacke(z.id);
  const stil = { width: velicina, height: velicina, '--vel': `${velicina}px` } as CSSProperties;
  return (
    <span className={`medalja ${razina}${sjaj ? ' sjaj' : ''}`} style={stil} aria-hidden="true">
      {zakljucana && napredak !== undefined && napredak > 0 && (
        <span className="medalja-napredak" style={{ '--p': `${Math.min(1, napredak) * 360}deg` } as CSSProperties} />
      )}
      <span className="medalja-lice">
        <ZnackaIkona z={z} velicina={Math.round(velicina * 0.46)} />
      </span>
    </span>
  );
}
