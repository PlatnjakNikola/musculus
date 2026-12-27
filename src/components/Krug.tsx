import { Ikona } from './Ikona';

/** The circle something is ticked off with: the same size for a set, a warm-up set and a step of the warm-up. Skipped, it no longer waits for a tick. */
export function Krug({ gotov = false, puls = false, zag = false, preskocen = false }: { gotov?: boolean; puls?: boolean; zag?: boolean; preskocen?: boolean }) {
  return <span className={`krug${gotov ? ' gotov' : ''}${puls ? ' puls' : ''}${zag ? ' zag' : ''}${preskocen ? ' preskocen' : ''}`}>{gotov && <Ikona ime="kvacica" velicina={16} debljina={2.6} />}</span>;
}
