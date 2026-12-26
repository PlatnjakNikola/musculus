/** Widths of Anton's capitals in thousandths of the letter size, so a name can be fitted before the font has even loaded. */
const SIRINE: Record<string, number> = Object.fromEntries([
  ['ABDGHNOPQRUVXČĆĐ', 485], ['CKSŠY', 465], ['EFLTZŽ', 405], ['J', 466], ['I', 227], ['M', 746], ['W', 712],
  ['0123456789', 494], [' .,:!·’\'', 236], ['-–()', 311], ['/+', 405], ['&?#', 530], ['%', 1057]
].flatMap(([znakovi, s]) => [...(znakovi as string)].map((z) => [z, s as number])));

/** How wide a line of capitals is, in letter sizes. Letters outside the table count as wide ones. */
export const sirinaRetka = (tekst: string) => [...tekst.toUpperCase()].reduce((z, x) => z + (SIRINE[x] ?? 500), 0) / 1000;

/** What a name is fitted into, in pixels: how wide it may be, its largest letters, and the height of a line in letter sizes. */
const OKVIR = { sirina: 220, najvise: 118, red: 0.98 };

/**
 * A workout's name broken into the lines that let its letters be the largest: "Lower and core B" stands in three, "Upper"
 * in one. `visina` is about how much height there is. `em` is the widest line in letter sizes; the size itself is worked out in CSS, from the space on the screen.
 */
export function redoviNaziva(naziv: string, visina = 210): { redovi: string[]; em: number } {
  // A long pair like "Anterior/Posterior" may break after its slash.
  const rijeci = naziv.trim().split(/\s+|(?<=\/)(?=\S)/).filter(Boolean);
  if (!rijeci.length) return { redovi: [], em: 1 };
  let najbolje: { redovi: string[]; em: number; velicina: number } | null = null;
  for (let n = 1; n <= Math.min(4, rijeci.length); n++) {
    const redovi = prelomi(rijeci, n);
    const em = Math.max(...redovi.map(sirinaRetka));
    const velicina = Math.min(OKVIR.najvise, OKVIR.sirina / em, visina / (n * OKVIR.red));
    // Another line takes room from the exercises under it, so it has to bring much larger letters.
    if (!najbolje || velicina > najbolje.velicina * 1.35) najbolje = { redovi, em, velicina };
  }
  return { redovi: najbolje!.redovi, em: najbolje!.em };
}

/** A line that ends in one of these reads as cut off. */
const VEZNIK = /(^|\s)(and|&|\+|i|-|–)$/i;
/** Words back into a line, without a space after a slash that had none. */
const spoji = (r: string[]) => r.join(' ').replace(/(\S)\/ /g, '$1/');
const cijena = (redak: string) => sirinaRetka(redak) * (VEZNIK.test(redak) ? 1.1 : 1);

/** Words into n lines so that the widest line is as narrow as it can be. */
function prelomi(rijeci: string[], n: number): string[] {
  if (n === 1) return [spoji(rijeci)];
  let najbolje: string[] = [];
  let najuze = Infinity;
  for (let k = 1; k <= rijeci.length - n + 1; k++) {
    const redovi = [spoji(rijeci.slice(0, k)), ...prelomi(rijeci.slice(k), n - 1)];
    const sirina = Math.max(...redovi.map(cijena));
    if (sirina < najuze) { najuze = sirina; najbolje = redovi; }
  }
  return najbolje;
}
