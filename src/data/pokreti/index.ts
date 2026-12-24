import type { Pokret } from '../../lib/pokret/tipovi';
import { DIZANJA } from './dizanja';
import { GORE } from './gore';
import { ISTEZANJE } from './istezanje';
import { KABELI } from './kabeli';
import { NOGE } from './noge';
import { SMITH } from './smith';
import { TRAKE } from './trake';
import { TRUP } from './trup';

export { SPRIJEDA } from './sprijeda';
/** Every exercise seen from the side. */
export const POKRETI: Record<string, Pokret> = { ...NOGE, ...GORE, ...TRUP, ...DIZANJA, ...ISTEZANJE, ...SMITH, ...TRAKE, ...KABELI };
