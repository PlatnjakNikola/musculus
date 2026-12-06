import type { Znacka } from '../lib/znacke';
import { Ikona, type ImeIkone } from './Ikona';

const MAPA: Record<string, ImeIkone> = {
  zastava: 'zastava', plamen: 'plamen', sipka: 'sipka', metar: 'metar', termometar: 'termometar',
  stoperica: 'stoperica', trcanje: 'trcanje', zgib: 'zgib', hibrid: 'hibrid'
};

export function ZnackaIkona({ z, velicina = 24 }: { z: Znacka; velicina?: number }) {
  if (z.ikona === 'broj') return <span aria-hidden="true">{z.tekstIkone}</span>;
  return <Ikona ime={MAPA[z.ikona] ?? 'zvijezda'} velicina={velicina} debljina={2} />;
}
