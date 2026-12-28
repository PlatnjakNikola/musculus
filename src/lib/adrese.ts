/**
 * Every address of the app, with the title of its tab and a line about it for a search or a preview. The server answers
 * exactly these (vercel.json) and anything else with its own "not found" page; both are checked in adrese.test.ts.
 */
export const ADRESE: Record<string, [naslov: string, opis: string]> = {
  '/': ['Musculus', 'Your next workout with the weights to lift, the muscles it trains and what is one set away.'],
  '/trening': ['Workout', 'Log sets, rest and warm-ups on one list, in any order.'],
  '/kraj/:id': ['Workout done', 'What the workout brought: records, points and ranks.'],
  '/napredak': ['Progress', 'How strong every muscle is, how much you train it, and how your body changes.'],
  '/povijest': ['History', 'Every workout by month, with its records.'],
  '/povijest/novi': ['Add a past workout', 'Write down a workout you did without the app.'],
  '/povijest/:id': ['Workout', 'One workout with every set of it.'],
  '/povijest/:id/uredi': ['Edit workout', 'Fix a weight, a rep or a set that was typed wrong.'],
  '/vjezbe': ['All exercises', 'Over 800 exercises by muscle and equipment, each with how to do it.'],
  '/vjezba/:id': ['Exercise', 'How to do it, what it trains, and your own sets and records.'],
  '/liga': ['League', 'Eight leagues, from Mouse to Dragon, climbed by training.'],
  '/liga/:id': ['Friend league', 'A league of your own with weekly duels.'],
  '/profil': ['Profile', 'Badges, exercises, history and settings.'],
  '/postavke': ['Settings', 'Your plan of the week, notifications, account and data.'],
  '/postavke/:dio': ['Settings', 'Your plan of the week, notifications, account and data.'],
  '/plan': ['Your plan', 'Days, exercises, sets and reps of your plan.'],
  '/programi': ['Change plan', 'Ready plans for strength and muscle, and the ones you had.'],
  '/uvoz': ['Bring in a plan', 'Paste a plan or bring your history from another app.'],
  // An invitation to a friend league; the app turns it into /liga at once (lib/pozivnica.ts).
  '/pridruzi/:kod': ['League invitation', 'A friend invited you to their league.']
};

const kao = (obrazac: string) => new RegExp(`^${obrazac.replace(/:\w+/g, '[^/]+')}/?$`);
// The exact ones first, so /povijest/novi isn't taken for a workout called "novi".
const OBRASCI = Object.keys(ADRESE).sort((a, b) => a.split(':').length - b.split(':').length).map((o) => [o, kao(o)] as const);

/** Which of the app's addresses a path is, with its numbers and names left out: "/vjezba/bench" is "/vjezba/:id". */
export const obrazacAdrese = (put: string): string | null => OBRASCI.find(([, r]) => r.test(put))?.[0] ?? null;

/** What the tab, the phone's list of apps and a bookmark call a screen. */
export function naslovStranice(put: string, imeVjezbe?: string): { naslov: string; opis: string } {
  const o = obrazacAdrese(put);
  if (!o) return { naslov: 'Page not found · Musculus', opis: 'There is nothing at this address.' };
  const [naziv, opis] = ADRESE[o];
  if (o === '/') return { naslov: naziv, opis };
  if (o === '/vjezba/:id' && imeVjezbe) return { naslov: `${imeVjezbe} · Musculus`, opis: `${imeVjezbe}: how to do it, what it trains, and your own sets and records.` };
  return { naslov: `${naziv} · Musculus`, opis };
}
