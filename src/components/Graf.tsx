import { kratkiDatum } from '../lib/vrijeme';
import { br } from '../lib/format';
import { prevedi } from '../lib/jezik';

/** Small line chart: one series over time, one point per day (its highest value), labelled where it starts, where it is now, and at its best when that is neither, with the dates under it. */
export function Graf({ tocke: sve, jedinica, oznaka }: { tocke: { datum: Date; vrijednost: number }[]; jedinica: string; oznaka: string }) {
  const poDanu = new Map<string, { datum: Date; vrijednost: number }>();
  for (const t of [...sve].sort((a, b) => a.datum.getTime() - b.datum.getTime())) {
    const dan = t.datum.toDateString();
    if (!poDanu.has(dan) || t.vrijednost > poDanu.get(dan)!.vrijednost) poDanu.set(dan, t);
  }
  const tocke = [...poDanu.values()];
  if (tocke.length === 0) return null;
  // Room above and below the line for the numbers.
  const W = 320, H = 150, P = 12, G = 24, D = 24, DATUMI = 20;
  const min = Math.min(...tocke.map((t) => t.vrijednost));
  const max = Math.max(...tocke.map((t) => t.vrijednost));
  const t0 = tocke[0].datum.getTime();
  const t1 = tocke[tocke.length - 1].datum.getTime();
  const x = (d: Date) => (t1 === t0 ? W / 2 : P + ((d.getTime() - t0) / (t1 - t0)) * (W - 2 * P));
  const y = (v: number) => (max === min ? H / 2 : H - D - ((v - min) / (max - min)) * (H - G - D));
  const put = tocke.map((t, i) => `${i ? 'L' : 'M'}${x(t.datum).toFixed(1)} ${y(t.vrijednost).toFixed(1)}`).join(' ');
  const fmt = (v: number) => `${br(Math.round(v * 2) / 2)}${jedinica === '%' ? '' : ' '}${jedinica}`;
  const [prva, zadnja] = [tocke[0], tocke[tocke.length - 1]];
  const vrh = tocke.find((t) => t.vrijednost === max)!;
  // One more date in the middle, from a point that stands there.
  const sredina = tocke.find((t) => x(t.datum) > 125 && x(t.datum) < W - 125);
  // Each number goes to the side of its point where the line isn't.
  const kraj = (t: typeof prva, susjed: typeof prva | undefined) => y(t.vrijednost) + (susjed && susjed.vrijednost > t.vrijednost ? 18 : -9);
  return (
    <svg viewBox={`0 0 ${W} ${H + DATUMI}`} width="100%" role="img" aria-label={prevedi('{0}: from {1} to {2}, highest {3}', oznaka, fmt(tocke[0].vrijednost), fmt(zadnja.vrijednost), fmt(max))} style={{ color: 'var(--text)', display: 'block' }}>
      <line x1={P} x2={W - P} y1={y(max)} y2={y(max)} stroke="var(--border)" strokeDasharray="3 4" />
      <path d={put} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" />
      {tocke.map((t, i) => <circle key={i} cx={x(t.datum)} cy={y(t.vrijednost)} r={tocke.length > 20 ? 1.8 : 3} fill="currentColor" />)}
      {tocke.length > 1 && <text x={x(prva.datum) - 4} y={kraj(prva, tocke[1])} fontSize="12" fill="var(--text2)">{fmt(prva.vrijednost)}</text>}
      {vrh !== prva && max > zadnja.vrijednost && x(vrh.datum) > 80 && x(vrh.datum) < W - 80 && <text x={x(vrh.datum)} y={y(max) - 9} fontSize="12" textAnchor="middle" fill="var(--text2)">{fmt(max)}</text>}
      <text x={x(zadnja.datum) + (tocke.length > 1 ? 4 : 0)} y={kraj(zadnja, tocke[tocke.length - 2])} fontSize="14" textAnchor={tocke.length > 1 ? 'end' : 'middle'} fill="var(--text)" fontWeight="700">{fmt(zadnja.vrijednost)}</text>
      <line x1={0} x2={W} y1={H - 2} y2={H - 2} stroke="var(--border)" />
      <text x={tocke.length > 1 ? P - 4 : W / 2} y={H + 15} fontSize="12" textAnchor={tocke.length > 1 ? 'start' : 'middle'} fill="var(--text2)">{kratkiDatum(prva.datum)}</text>
      {sredina && <text x={x(sredina.datum)} y={H + 15} fontSize="12" textAnchor="middle" fill="var(--text2)">{kratkiDatum(sredina.datum)}</text>}
      {tocke.length > 1 && <text x={W - P + 4} y={H + 15} fontSize="12" textAnchor="end" fill="var(--text2)">{kratkiDatum(zadnja.datum)}</text>}
    </svg>
  );
}
