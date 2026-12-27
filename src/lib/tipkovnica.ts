/** What a box holds, for the number pad: how long it can get, and if it takes decimals. */
export interface Polje { najvise: number; decimale: boolean }

/** The text in a box after one key. A box just opened starts over with the first digit, so nothing has to be deleted first. */
export function utipkaj(tekst: string, tipka: string, polje: Polje, svjeze = false): string {
  if (tipka === 'brisi') return svjeze ? '' : tekst.slice(0, -1);
  const prije = svjeze || tekst === '0' ? '' : tekst;
  if (tipka === '.') {
    if (!polje.decimale || prije.includes('.')) return tekst;
    return prije ? `${prije}.` : '0.';
  }
  return prije.length < polje.najvise ? prije + tipka : prije;
}
