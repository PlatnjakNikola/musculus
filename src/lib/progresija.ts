import type { Ocjena, PlanVjezba, Vjezba } from '../types';

export interface ZadnjaSerija {
  kg?: number;
  ponavljanja?: number;
  sekunde?: number;
  ocjena?: Ocjena;
}

export interface Prijedlog {
  kg?: number;
  ponavljanja?: number;
  sekunde?: number;
  poruka: string;
}

export function korak(v: Vjezba): number {
  if (v.poRuci) return 2;
  return v.donjiDio ? 5 : 2.5;
}

/**
 * Double progression with a quick effort rating:
 * when every working set reached the top of the range, or two sets felt easy,
 * the weight goes up; when it felt hard and reps dropped, the weight stays.
 */
export function prijedlog(v: Vjezba, pv: PlanVjezba, zadnje: ZadnjaSerija[]): Prijedlog {
  if (v.tip === 'vrijeme') {
    const najbolje = Math.max(0, ...zadnje.map((s) => s.sekunde ?? 0));
    if (!najbolje) return { sekunde: 30, poruka: 'Prvi put: drži koliko možeš uz čistu formu.' };
    return { sekunde: najbolje + 5, poruka: `Prošli put ${najbolje} s. Cilj: 5 s više.` };
  }

  if (v.tip === 'ponavljanja') {
    const najbolje = Math.max(0, ...zadnje.map((s) => s.ponavljanja ?? 0));
    if (!najbolje) return { ponavljanja: pv.repMin, poruka: 'Prvi put: napravi koliko možeš čisto.' };
    return { ponavljanja: najbolje + 1, poruka: `Prošli put najviše ${najbolje}. Cilj: jedno više.` };
  }

  const radne = zadnje.filter((s) => (s.kg ?? 0) > 0 && (s.ponavljanja ?? 0) > 0);
  if (radne.length === 0) {
    return { ponavljanja: pv.repMin, poruka: `Prvi put: odaberi kilažu s kojom možeš ${pv.repMin}–${pv.repMax} ponavljanja čisto.` };
  }

  // Only the sets at the top weight decide; lighter back-off sets say nothing about it.
  const kg = Math.max(...radne.map((s) => s.kg!));
  const naKg = radne.filter((s) => s.kg === kg);
  const prvaSerija = naKg[0].ponavljanja!;
  if (naKg.some((s) => s.ocjena === 'tesko')) {
    return { kg, ponavljanja: Math.max(pv.repMin, Math.min(pv.repMax, prvaSerija)), poruka: 'Prošli put je bilo teško. Ista kilaža, fokus na formu.' };
  }
  const sveDoVrha = naKg.length >= pv.serije && naKg.every((s) => s.ponavljanja! >= pv.repMax);
  const lako = naKg.filter((s) => s.ocjena === 'lako').length >= 2 && naKg.every((s) => s.ponavljanja! >= pv.repMin);
  if (sveDoVrha || lako) {
    const k = korak(v);
    const razlog = sveDoVrha ? `sve serije do ${pv.repMax}` : 'serije su bile lake';
    return { kg: kg + k, ponavljanja: pv.repMin, poruka: `Prošli put ${razlog}: +${String(k).replace('.', ',')} kg.` };
  }
  return { kg, ponavljanja: Math.min(pv.repMax, prvaSerija + 1), poruka: 'Ista kilaža, cilj jedno ponavljanje više.' };
}
