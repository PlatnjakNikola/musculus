import type { Ocjena, PlanVjezba, Vjezba } from '../types';

export interface ZadnjaSerija {
  kg?: number;
  ponavljanja?: number;
  sekunde?: number;
  pomoc?: number;
  ocjena?: Ocjena;
}

export interface Prijedlog {
  kg?: number;
  ponavljanja?: number;
  sekunde?: number;
  pomoc?: number;
  poruka: string;
}

const kile = (n: number) => String(n);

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
    if (v.misic === 'kardio') {
      if (!najbolje) return { sekunde: 20 * 60, poruka: 'First time: go at a pace you could keep talking at, and log how long you went.' };
      return { sekunde: najbolje, poruka: `Last time ${Math.round(najbolje / 60)} min.` };
    }
    if (v.istezanje) return { sekunde: najbolje || 30, poruka: 'Ease into it and breathe out slowly. No bouncing, and stop before it hurts.' };
    if (!najbolje) return { sekunde: 30, poruka: 'First time: hold as long as you can with clean form.' };
    return { sekunde: najbolje + 5, poruka: `Last time ${najbolje} s. Goal: 5 s more.` };
  }

  // With help: same reps scheme as weights, but the help goes down. At 2.5 kg or less the next step is a strict rep.
  const sPomoci = zadnje.filter((s) => (s.pomoc ?? 0) > 0 && (s.ponavljanja ?? 0) > 0);
  if (v.tip === 'ponavljanja' && v.pomoc && sPomoci.length) {
    const pomoc = Math.min(...sPomoci.map((s) => s.pomoc!));
    const naPomoci = sPomoci.filter((s) => s.pomoc === pomoc);
    const prva = naPomoci[0].ponavljanja!;
    if (naPomoci.some((s) => s.ocjena === 'tesko')) {
      return { pomoc, ponavljanja: Math.max(pv.repMin, Math.min(pv.repMax, prva)), poruka: 'Last time felt hard. Same assistance, focus on form.' };
    }
    if (naPomoci.length >= pv.serije && naPomoci.every((s) => s.ponavljanja! >= pv.repMax)) {
      if (pomoc <= 2.5) return { ponavljanja: 1, poruka: `Last time every set hit ${pv.repMax} with ${kile(pomoc)} kg of assistance. Try it without assistance.` };
      return { pomoc: pomoc - 2.5, ponavljanja: pv.repMin, poruka: `Last time every set hit ${pv.repMax}: assistance −2.5 kg.` };
    }
    return { pomoc, ponavljanja: Math.min(pv.repMax, prva + 1), poruka: 'Same assistance, aim for one more rep.' };
  }

  if (v.tip === 'ponavljanja') {
    const najbolje = Math.max(0, ...zadnje.map((s) => s.ponavljanja ?? 0));
    if (!najbolje) {
      return { ponavljanja: pv.repMin, poruka: v.pomoc ? `First time: if ${pv.repMin} clean reps don't happen without help, enter how many kilos the band or machine takes off.` : 'First time: do as many clean reps as you can.' };
    }
    return { ponavljanja: najbolje + 1, poruka: `Best last time: ${najbolje}. Goal: one more.` };
  }

  const radne = zadnje.filter((s) => (s.kg ?? 0) > 0 && (s.ponavljanja ?? 0) > 0);
  if (radne.length === 0) {
    return { ponavljanja: pv.repMin, poruka: `First time: pick a weight you can lift for ${pv.repMin}–${pv.repMax} clean reps.` };
  }

  // Only the sets at the top weight decide; lighter back-off sets say nothing about it.
  const kg = Math.max(...radne.map((s) => s.kg!));
  const naKg = radne.filter((s) => s.kg === kg);
  const prvaSerija = naKg[0].ponavljanja!;
  if (naKg.some((s) => s.ocjena === 'tesko')) {
    return { kg, ponavljanja: Math.max(pv.repMin, Math.min(pv.repMax, prvaSerija)), poruka: 'Last time felt hard. Same weight, focus on form.' };
  }
  const sveDoVrha = naKg.length >= pv.serije && naKg.every((s) => s.ponavljanja! >= pv.repMax);
  const lako = naKg.filter((s) => s.ocjena === 'lako').length >= 2 && naKg.every((s) => s.ponavljanja! >= pv.repMin);
  if (sveDoVrha || lako) {
    const k = korak(v);
    const razlog = sveDoVrha ? `every set hit ${pv.repMax}` : 'the sets felt easy';
    return { kg: kg + k, ponavljanja: pv.repMin, poruka: `Last time ${razlog}: +${kile(k)} kg.` };
  }
  return { kg, ponavljanja: Math.min(pv.repMax, prvaSerija + 1), poruka: 'Same weight, aim for one more rep.' };
}
