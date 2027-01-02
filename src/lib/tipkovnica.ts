import { decimale } from './jezik';

/** What a box holds, for the number pad: how long it can get, and if it takes decimals. */
export interface Polje { najvise: number; decimale: boolean }

/** The text in a box after one key. A box just opened starts over with the first digit, so nothing has to be deleted first. */
export function utipkaj(tekst: string, tipka: string, polje: Polje, svjeze = false): string {
  if (tipka === 'brisi') return svjeze ? '' : tekst.slice(0, -1);
  const prije = svjeze || tekst === '0' ? '' : tekst;
  if (tipka === '.') {
    const znak = decimale('.');
    if (!polje.decimale || prije.includes(znak)) return tekst;
    return `${prije || '0'}${znak}`;
  }
  return prije.length < polje.najvise ? prije + tipka : prije;
}
