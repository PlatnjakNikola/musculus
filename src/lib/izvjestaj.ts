import type { Misic, Serija, Trening, Vjezba } from '../types';
import { rekordiUTreningu } from './analiza';
import { serijePoMisicu } from './volumen';
import { kljucTjedna, nizTjedana } from './vrijeme';
export { pocetakTjedna } from './vrijeme';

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

/** The week's summary: workouts (the short home core session doesn't count as one), time, tonnage, records, streak. */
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
  const glavni = ovi.filter((t) => t.vrsta !== 'trup');
  const id = new Set(ovi.map((t) => t.id));
  const ove = serije.filter((s) => id.has(s.treningId) && !s.zagrijavanje);
  const tonaza = ove.reduce((a, s) => {
    const v = vjezbe.get(s.vjezbaId);
    if (!v || v.tip !== 'kg' || !s.kg || !s.ponavljanja) return a;
    return a + s.kg * s.ponavljanja * (v.poRuci ? 2 : 1);
  }, 0);
  const rekorda = ovi.reduce((a, t) => a + rekordiUTreningu(t.id!, serije, vjezbe, kilaza).length, 0);
  const sviDo = treninzi.filter((t) => t.vrsta !== 'trup' && new Date(t.datum) < doDatuma).map((t) => new Date(t.datum));
  const zadnjiDan = new Date(doDatuma.getTime() - 1);
  const misici = Object.entries(serijePoMisicu(ove, vjezbe, od)) as [Misic, number][];
  return {
    od,
    treninga: glavni.length,
    minuta: Math.round(ovi.reduce((a, t) => a + (new Date(t.zavrseno!).getTime() - new Date(t.datum).getTime()) / 60000, 0)),
    tonaza: Math.round(tonaza),
    rekorda,
    niz: nizTjedana(sviDo, zadnjiDan, tjedniOdmora).tjedana,
    xp: xp.filter((x) => kljucTjedna(new Date(x.datum)) === kljuc).reduce((a, x) => a + x.xp, 0),
    misici: misici.sort((a, b) => b[1] - a[1])
  };
}
