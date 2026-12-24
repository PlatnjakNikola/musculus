import type { Pokret } from '../../lib/pokret/tipovi';
import { popuni } from '../../lib/pokret/zglobovi';
import { DIZANJA } from './dizanja';
import { GORE } from './gore';
import { ISTEZANJE } from './istezanje';
import { NOGE } from './noge';
import { TRUP } from './trup';

export { SPRIJEDA } from './sprijeda';
/** Every movement seen from the side, by exercise. */
export const POKRETI: Record<string, Pokret> = Object.fromEntries(
  Object.entries({ ...NOGE, ...GORE, ...TRUP, ...DIZANJA, ...ISTEZANJE }).map(([k, p]) => [k, popuni(p)])
);
