import { br, parseBroj } from './format';

/** What a box holds, for the number pad: how long it can get, if it takes decimals, and how far − and + go. */
export interface Polje { najvise: number; decimale: boolean; korak: number }

/** The text in a box after one key. A box just opened starts over with the first digit, so nothing has to be deleted first. */
export function utipkaj(tekst: string, tipka: string, polje: Pick<Polje, 'najvise' | 'decimale'>, svjeze = false): string {
  if (tipka === 'brisi') return svjeze ? '' : tekst.slice(0, -1);
  const prije = svjeze || tekst === '0' ? '' : tekst;
  if (tipka === '.') {
    if (!polje.decimale || prije.includes('.')) return tekst;
    return prije ? `${prije}.` : '0.';
  }
  return prije.length < polje.najvise ? prije + tipka : prije;
}

/** One step more or less, from what is typed or else from the grey suggestion; never under zero. */
export function pomakni(tekst: string, sivo: string, korak: number): string {
  const n = parseBroj(tekst) ?? parseBroj(sivo) ?? 0;
  return br(Math.max(0, n + korak), 2);
}
