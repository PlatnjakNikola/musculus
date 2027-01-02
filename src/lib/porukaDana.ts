import { mn } from './format';
import { prevedi } from './jezik';

/**
 * The one line that greets on Today. It answers what really happened (a missed day, a new PR, the last workout of the week)
 * and otherwise picks one for the date, so it stays the same all day and changes by the next.
 */
export type StanjeDana = 'trening' | 'uTijeku' | 'gotovo' | 'odmor' | 'oporavak';

const TRENING = [
  prevedi('You showed up. That was the hard part.'), prevedi('One set. Then decide.'), prevedi('The couch will still be there after.'), prevedi('You came back. That is the whole trick.'),
  prevedi('No perfect day is coming. This one will do.'), prevedi('Tired is fine. Tired people lift too.'), prevedi('Nobody regrets the one they did.'), prevedi('You opened the app. Halfway there.'),
  prevedi('The first rep is the heaviest. It gets lighter.'), prevedi('You said tomorrow yesterday.'), prevedi('Strong people started exactly like this.'), prevedi('Start slow. Just start.'),
  prevedi('Shoes on. The rest follows.'), prevedi('Same bar as last time. Stronger you.')
];
const U_TIJEKU = [prevedi('Still going. Good.'), prevedi('You are past the hard part.'), prevedi('Water. Breathe. Next set.')];
const GOTOVO = [prevedi('Done. Now go eat.'), prevedi('That one counts forever.'), prevedi('You could have skipped. You did not.'), prevedi('Done. Nobody can take this one back.')];
const ODMOR = [prevedi('Rest day. Doing nothing is the plan.'), prevedi('Rest day. Muscles grow while you sit.'), prevedi('Rest day. You earned the couch.'), prevedi('Rest day. The bar will miss you.')];
const OPORAVAK = [prevedi('Recovery day. The plan waits for you.'), prevedi('Recovery day. Easy is allowed.')];

export interface UlazPoruke {
  stanje: StanjeDana;
  danas: Date;
  /** Workouts that count, ever and this week, and how many the week asks for. */
  ukupno: number;
  ovajTjedan: number;
  tjedno: number;
  /** Whole days since the last workout; nothing before the first one. */
  danaOdZadnjeg?: number;
  /** The planned day this week that went by without a workout, when none was done since. */
  propusten?: string;
  /** Today's finished workout brought a personal record. */
  rekord?: boolean;
}

/** After this many days away the greeting is about coming back, not about the day that was missed. */
export const DANA_ZA_POVRATAK = 10;

export function porukaDana(u: UlazPoruke): string {
  const dan = Math.floor(new Date(u.danas.getFullYear(), u.danas.getMonth(), u.danas.getDate(), 12).getTime() / 864e5);
  const danasnja = (popis: string[]) => popis[dan % popis.length];
  const cijeli = u.tjedno > 1 && u.ovajTjedan >= u.tjedno;
  switch (u.stanje) {
    case 'uTijeku': return danasnja(U_TIJEKU);
    case 'gotovo':
      if (u.rekord) return prevedi('That was a PR. Now go eat.');
      return cijeli && u.ovajTjedan === u.tjedno ? prevedi('All {0} done. The week is yours.', u.tjedno) : danasnja(GOTOVO);
    case 'oporavak': return danasnja(OPORAVAK);
    case 'odmor': return cijeli ? prevedi('Rest day. The week is already yours.') : danasnja(ODMOR);
    case 'trening':
      if (!u.ukupno) return prevedi('First one. Everybody starts here.');
      if ((u.danaOdZadnjeg ?? 0) >= DANA_ZA_POVRATAK) return prevedi('Look who is back. Good.');
      if (cijeli) return prevedi('The week is already yours. This one is extra.');
      if (u.tjedno > 1 && u.ovajTjedan === u.tjedno - 1) return prevedi('One more and the week is yours.');
      return u.propusten ? prevedi('{0} is gone. Today is not.', u.propusten) : danasnja(TRENING);
  }
}

/** The line under the week's circles. It counts down only while the whole week can still be done. */
export function tjedanRijecima(ovajTjedan: number, tjedno: number, moguce: boolean): [string, string] {
  if (ovajTjedan >= tjedno) return tjedno === 1 ? [prevedi('Done'), prevedi(' for this week')] : [prevedi('All {0}', tjedno), prevedi(' done this week')];
  return ovajTjedan === 0 && moguce ? [mn(tjedno, 'workout'), prevedi(' to go this week')] : [prevedi('{0} of {1}', ovajTjedan, tjedno), prevedi(' done this week')];
}
