import { createElement, Fragment, type ReactNode } from 'react';
import { prevedi } from './jezik';

/**
 * A sentence with a link, bold words or an icon in it, translated as one: `{0}` is put in as it is, and `<0>words</0>` go
 * through the function at that place. Another language may put them in another order.
 */
export function prevediRedak(tekst: string, ...umetci: (ReactNode | ((rijeci: string) => ReactNode))[]): ReactNode {
  const s = prevedi(tekst), dijelovi: ReactNode[] = [];
  let do_ = 0;
  for (const m of s.matchAll(/<(\d+)>(.*?)<\/\1>|\{(\d+)\}/g)) {
    dijelovi.push(s.slice(do_, m.index));
    const u = umetci[+(m[1] ?? m[3])];
    dijelovi.push(typeof u === 'function' ? u(m[2] ?? '') : u);
    do_ = m.index + m[0].length;
  }
  dijelovi.push(s.slice(do_));
  return createElement(Fragment, null, ...dijelovi);
}
