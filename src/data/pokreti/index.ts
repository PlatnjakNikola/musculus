import type { Pokret } from '../../lib/pokret/tipovi';
import { popuni } from '../../lib/pokret/zglobovi';
import { DIZANJA } from './dizanja';
import { GORE } from './gore';
import { ISTEZANJE } from './istezanje';
import { KABELI } from './kabeli';
import { NOGE } from './noge';
import { SMITH } from './smith';
import { TRAKE } from './trake';
import { TRUP } from './trup';

export { SPRIJEDA } from './sprijeda';
/** Every movement seen from the side, by exercise. */
export const POKRETI: Record<string, Pokret> = Object.fromEntries(
  Object.entries({ ...NOGE, ...GORE, ...TRUP, ...DIZANJA, ...ISTEZANJE, ...SMITH, ...TRAKE, ...KABELI }).map(([k, p]) => [k, popuni(p)])
);
