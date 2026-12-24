import { izracunajPregled, praviTreninzi, ucitajPodatke, type Podaci, type Pregled } from '../stanje';
import { tjedniPlana } from './dvoboj';
import { postaviJavno, postaviLjestvicu, postaviTjedne } from './racun';
import { bodoviZa } from './rangLiga';

/** What the league may get from this phone: rank and DOTS, the place on the ladder, and the last two weeks against the plan. */
export function pripremiZaLigu(p: Podaci, pregled: Pregled): void {
  postaviTjedne(tjedniPlana(praviTreninzi(p), p.profil, pregled.odmor, new Date()));
  postaviJavno({ rang: pregled.ukupno?.naziv ?? null, dots: pregled.dots === null ? null : Math.round(pregled.dots * 10) / 10 });
  const r = pregled.rangLige;
  postaviLjestvicu({
    sezona: r.sezona.broj, liga: r.liga, divizija: r.divizija, xp: r.xp, najbolji_bodovi: bodoviZa(r.najbolje.liga, r.najbolje.divizija, 0),
    boss: r.boss && { potrebno: r.boss.potrebno, pr: r.boss.pr.length, treninga: r.boss.treninga }
  });
}

/** The same straight from the database: right after another phone's workouts came in, the screen is still a moment behind. */
export async function pripremiIzBaze(): Promise<void> {
  const p = await ucitajPodatke();
  if (p) pripremiZaLigu(p, izracunajPregled(p));
}
