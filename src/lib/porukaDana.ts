import { mn } from './format';

/**
 * The one line that greets on Today. It answers what really happened (a missed day, a new PR, the last workout of the week)
 * and otherwise picks one for the date, so it stays the same all day and changes by the next.
 */
export type StanjeDana = 'trening' | 'uTijeku' | 'gotovo' | 'odmor' | 'oporavak';

const TRENING = [
  'You showed up. That was the hard part.', 'One set. Then decide.', 'The couch will still be there after.', 'You came back. That is the whole trick.',
  'No perfect day is coming. This one will do.', 'Tired is fine. Tired people lift too.', 'Nobody regrets the one they did.', 'You opened the app. Halfway there.',
  'The first rep is the heaviest. It gets lighter.', 'You said tomorrow yesterday.', 'Strong people started exactly like this.', 'Start slow. Just start.',
  'Shoes on. The rest follows.', 'Same bar as last time. Stronger you.'
];
const U_TIJEKU = ['Still going. Good.', 'You are past the hard part.', 'Water. Breathe. Next set.'];
const GOTOVO = ['Done. Now go eat.', 'That one counts forever.', 'You could have skipped. You did not.', 'Done. Nobody can take this one back.'];
const ODMOR = ['Rest day. Doing nothing is the plan.', 'Rest day. Muscles grow while you sit.', 'Rest day. You earned the couch.', 'Rest day. The bar will miss you.'];
const OPORAVAK = ['Recovery day. The plan waits for you.', 'Recovery day. Easy is allowed.'];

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
      if (u.rekord) return 'That was a PR. Now go eat.';
      return cijeli && u.ovajTjedan === u.tjedno ? `All ${u.tjedno} done. The week is yours.` : danasnja(GOTOVO);
    case 'oporavak': return danasnja(OPORAVAK);
    case 'odmor': return cijeli ? 'Rest day. The week is already yours.' : danasnja(ODMOR);
    case 'trening':
      if (!u.ukupno) return 'First one. Everybody starts here.';
      if ((u.danaOdZadnjeg ?? 0) >= DANA_ZA_POVRATAK) return 'Look who is back. Good.';
      if (cijeli) return 'The week is already yours. This one is extra.';
      if (u.tjedno > 1 && u.ovajTjedan === u.tjedno - 1) return 'One more and the week is yours.';
      return u.propusten ? `${u.propusten} is gone. Today is not.` : danasnja(TRENING);
  }
}

/** The line under the week's circles. It counts down only while the whole week can still be done. */
export function tjedanRijecima(ovajTjedan: number, tjedno: number, moguce: boolean): [string, string] {
  if (ovajTjedan >= tjedno) return tjedno === 1 ? ['Done', ' for this week'] : [`All ${tjedno}`, ' done this week'];
  return ovajTjedan === 0 && moguce ? [mn(tjedno, 'workout'), ' to go this week'] : [`${ovajTjedan} of ${tjedno}`, ' done this week'];
}
