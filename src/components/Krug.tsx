import { Ikona } from './Ikona';

/** The circle something is ticked off with: the same size for a set, a warm-up set and a step of the warm-up. */
export function Krug({ gotov = false, puls = false, zag = false }: { gotov?: boolean; puls?: boolean; zag?: boolean }) {
  return <span className={`krug${gotov ? ' gotov' : ''}${puls ? ' puls' : ''}${zag ? ' zag' : ''}`}>{gotov && <Ikona ime="kvacica" velicina={16} debljina={2.6} />}</span>;
}
