import type { Misic, Serija, Trening, Vjezba } from '../types';
import { rekordiUTreningu } from './analiza';
import { serijePoMisicu } from './volumen';
import { praviTreninzi } from '../stanje';
import { dodajDane, kljucTjedna, nizTjedana, pocetakTjedna } from './vrijeme';
export { pocetakTjedna };

export interface TjedniIzvjestaj {
  /** Monday 00:00 of the week. */
  od: Date;
  treninga: number;
  minuta: number;
  /** Kilos moved: weight times reps over working sets; dumbbells count both hands. */
  tonaza: number;
  rekorda: number;
  niz: number;
  xp: number;
  /** Muscles trained, most sets first. */
  misici: [Misic, number][];
}

/** The week the report on Today is about: this one on Sunday, the last one on Monday, none on other days. */
export function tjedanIzvjestaja(danas: Date): Date | null {
  return danas.getDay() === 0 ? pocetakTjedna(danas) : danas.getDay() === 1 ? dodajDane(pocetakTjedna(danas), -7) : null;
}

/** The week's summary: workouts (counted as everywhere else, see `praviTreninzi`), time, tonnage, records, streak. */
export function tjedniIzvjestaj(
  od: Date,
  treninzi: Trening[],
  serije: Serija[],
  vjezbe: Map<string, Vjezba>,
  xp: { datum: string; xp: number }[],
  kilaza: number | null,
  tjedniOdmora: string[] = []
): TjedniIzvjestaj {
  const kljuc = kljucTjedna(od);
  const doDatuma = new Date(od.getTime() + 7 * 864e5);
  const ovi = treninzi.filter((t) => t.zavrseno && kljucTjedna(new Date(t.datum)) === kljuc);
  const pravi = praviTreninzi({ treninzi, serije });
  const id = new Set(ovi.map((t) => t.id));
  const ove = serije.filter((s) => id.has(s.treningId) && !s.zagrijavanje);
  const tonaza = ove.reduce((a, s) => {
    const v = vjezbe.get(s.vjezbaId);
    if (!v || v.tip !== 'kg' || !s.kg || !s.ponavljanja) return a;
    return a + s.kg * s.ponavljanja * (v.poRuci ? 2 : 1);
  }, 0);
  const rekorda = ovi.reduce((a, t) => a + rekordiUTreningu(t.id!, serije, vjezbe, kilaza).length, 0);
  const sviDo = pravi.filter((t) => new Date(t.datum) < doDatuma).map((t) => new Date(t.datum));
  const zadnjiDan = new Date(doDatuma.getTime() - 1);
  const misici = Object.entries(serijePoMisicu(ove, vjezbe, od)) as [Misic, number][];
  return {
    od,
    treninga: ovi.filter((t) => pravi.includes(t)).length,
    minuta: Math.round(ovi.reduce((a, t) => a + (new Date(t.zavrseno!).getTime() - new Date(t.datum).getTime()) / 60000, 0)),
    tonaza: Math.round(tonaza),
    rekorda,
    niz: nizTjedana(sviDo, zadnjiDan, tjedniOdmora).tjedana,
    xp: xp.filter((x) => kljucTjedna(new Date(x.datum)) === kljuc).reduce((a, x) => a + x.xp, 0),
    misici: misici.sort((a, b) => b[1] - a[1])
  };
}
