/** Small line chart: one series over time, one point per day (its highest value), labelled at the best and the last point. */
export function Graf({ tocke: sve, jedinica, oznaka }: { tocke: { datum: Date; vrijednost: number }[]; jedinica: string; oznaka: string }) {
  const poDanu = new Map<string, { datum: Date; vrijednost: number }>();
  for (const t of [...sve].sort((a, b) => a.datum.getTime() - b.datum.getTime())) {
    const dan = t.datum.toDateString();
    if (!poDanu.has(dan) || t.vrijednost > poDanu.get(dan)!.vrijednost) poDanu.set(dan, t);
  }
  const tocke = [...poDanu.values()];
  if (tocke.length === 0) return null;
  const W = 320, H = 140, P = 12;
  const min = Math.min(...tocke.map((t) => t.vrijednost));
  const max = Math.max(...tocke.map((t) => t.vrijednost));
  const t0 = tocke[0].datum.getTime();
  const t1 = tocke[tocke.length - 1].datum.getTime();
  const x = (d: Date) => (t1 === t0 ? W / 2 : P + ((d.getTime() - t0) / (t1 - t0)) * (W - 2 * P));
  const y = (v: number) => (max === min ? H / 2 : H - P - ((v - min) / (max - min)) * (H - 2 * P - 14));
  const put = tocke.map((t, i) => `${i ? 'L' : 'M'}${x(t.datum).toFixed(1)} ${y(t.vrijednost).toFixed(1)}`).join(' ');
  const fmt = (v: number) => `${Math.round(v * 2) / 2}${jedinica === '%' ? '' : ' '}${jedinica}`;
  const zadnja = tocke[tocke.length - 1];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={`${oznaka}: from ${fmt(tocke[0].vrijednost)} to ${fmt(zadnja.vrijednost)}, highest ${fmt(max)}`} style={{ color: 'var(--primary)', display: 'block' }}>
      <line x1={P} x2={W - P} y1={y(max)} y2={y(max)} stroke="var(--border)" strokeDasharray="3 4" />
      <path d={put} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" />
      {tocke.map((t, i) => <circle key={i} cx={x(t.datum)} cy={y(t.vrijednost)} r={tocke.length > 20 ? 1.8 : 3} fill="currentColor" />)}
      <text x={P} y={y(max) - 6} fontSize="11" fill="var(--text2)">{fmt(max)}</text>
      <text x={W - P} y={Math.min(H - 2, y(zadnja.vrijednost) + 16)} fontSize="11" textAnchor="end" fill="var(--text)" fontWeight="600">{fmt(zadnja.vrijednost)}</text>
    </svg>
  );
}
