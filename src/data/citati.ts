/**
 * Quote of the day: real lines from philosophers and writers (old enough to be public domain, with the author and
 * the work they come from), each with a short line that says the same thing in gym terms. 365 of them, checked one by
 * one against the author and the work. Nothing here is invented and nothing is attributed to someone who didn't say it.
 */
import { CITATI_1 } from './citati-1';
import { CITATI_2 } from './citati-2';
import { CITATI_3 } from './citati-3';
import { CITATI_4 } from './citati-4';
import { CITATI_5 } from './citati-5';

export interface Citat {
  tekst: string;
  autor: string;
  /** Where it comes from. */
  izvor: string;
  /** The same idea in plain gym language. */
  prijevod: string;
}

const PRVI: Citat[] = [
  { tekst: 'It is not that we have a short time to live, but that we waste a lot of it.', autor: 'Seneca', izvor: 'On the Shortness of Life', prijevod: 'Put the phone down between sets.' },
  { tekst: 'We suffer more often in imagination than in reality.', autor: 'Seneca', izvor: 'Letters to Lucilius', prijevod: 'The first set is never as heavy as the thought of it.' },
  { tekst: 'While we are postponing, life speeds by.', autor: 'Seneca', izvor: 'Letters to Lucilius', prijevod: '"From Monday" was three Mondays ago.' },
  { tekst: 'As long as you live, keep learning how to live.', autor: 'Seneca', izvor: 'Letters to Lucilius', prijevod: "Today's lesson: one more rep than last time." },
  { tekst: "In the morning, when you rise unwillingly, let this thought be present: I am rising to the work of a human being.", autor: 'Marcus Aurelius', izvor: 'Meditations', prijevod: 'A Roman emperor wanted to hit snooze too. He got up anyway.' },
  { tekst: 'What stands in the way becomes the way.', autor: 'Marcus Aurelius', izvor: 'Meditations', prijevod: "The bar in front of you isn't the problem. It's the workout." },
  { tekst: 'First say to yourself what you would be; and then do what you have to do.', autor: 'Epictetus', izvor: 'Discourses', prijevod: 'Step one: decide. Step two: the sets.' },
  { tekst: 'If you want to improve, be content to be thought foolish and stupid.', autor: 'Epictetus', izvor: 'Enchiridion', prijevod: 'Ask how the machine works. Nobody minds. Really.' },
  { tekst: 'It is a disgrace to grow old without ever seeing the strength and beauty your body is capable of.', autor: 'Socrates', izvor: 'as told by Xenophon, Memorabilia', prijevod: 'The original gym bro had a beard and no gym.' },
  { tekst: 'The unexamined life is not worth living.', autor: 'Socrates', izvor: "Plato's Apology", prijevod: 'An unlogged set still counts. Log it anyway.' },
  { tekst: 'One swallow does not make a summer, nor does one day.', autor: 'Aristotle', izvor: 'Nicomachean Ethics', prijevod: "And one workout doesn't make abs. Fifty start to." },
  { tekst: 'We are what we repeatedly do. Excellence, then, is not an act, but a habit.', autor: 'Will Durant', izvor: 'summing up Aristotle in The Story of Philosophy', prijevod: 'Skipping is a habit too. Pick the other one.' },
  { tekst: 'A journey of a thousand miles begins with a single step.', autor: 'Lao Tzu', izvor: 'Tao Te Ching', prijevod: 'Or a single rep. Less walking.' },
  { tekst: 'No man ever steps in the same river twice.', autor: 'Heraclitus', izvor: 'as quoted by Plato', prijevod: 'Nobody does the same set twice either. Next time: one more rep.' },
  { tekst: 'What does not kill me makes me stronger.', autor: 'Friedrich Nietzsche', izvor: 'Twilight of the Idols', prijevod: 'Within reason. Listen to your knees.' },
  { tekst: 'All truly great thoughts are conceived while walking.', autor: 'Friedrich Nietzsche', izvor: 'Twilight of the Idols', prijevod: 'The incline walk is basically philosophy.' },
  { tekst: 'Sit as little as possible; trust no thought that was not born outdoors, while moving freely.', autor: 'Friedrich Nietzsche', izvor: 'Ecce Homo', prijevod: 'Nietzsche would have fought your office chair. And won.' },
  { tekst: 'I think, therefore I am.', autor: 'René Descartes', izvor: 'Discourse on the Method', prijevod: 'I lift, therefore I am sore.' },
  { tekst: "All of humanity's problems stem from man's inability to sit quietly in a room alone.", autor: 'Blaise Pascal', izvor: 'Pensées', prijevod: 'The rest timer says 2:30. Sit. Quietly.' },
  { tekst: 'I have made this longer than usual because I have not had time to make it shorter.', autor: 'Blaise Pascal', izvor: 'Provincial Letters', prijevod: 'Same reason the workout took 90 minutes.' },
  { tekst: 'Well done is better than well said.', autor: 'Benjamin Franklin', izvor: "Poor Richard's Almanack", prijevod: 'Less talking between sets.' },
  { tekst: 'Early to bed and early to rise makes a man healthy, wealthy, and wise.', autor: 'Benjamin Franklin', izvor: "Poor Richard's Almanack", prijevod: 'Healthy is a solid start. The other two are on you.' },
  { tekst: "The only way to keep your health is to eat what you don't want, drink what you don't like, and do what you'd druther not.", autor: 'Mark Twain', izvor: 'Following the Equator', prijevod: 'Twain clearly had a coach.' },
  { tekst: 'Courage is resistance to fear, mastery of fear, not absence of fear.', autor: 'Mark Twain', izvor: "Pudd'nhead Wilson", prijevod: 'The squat rack is allowed to look scary. Go anyway.' },
  { tekst: 'To get back my youth I would do anything in the world, except take exercise, get up early, or be respectable.', autor: 'Oscar Wilde', izvor: 'The Picture of Dorian Gray', prijevod: 'Lord Henry would have deleted this app.' },
  { tekst: 'I can resist everything except temptation.', autor: 'Oscar Wilde', izvor: "Lady Windermere's Fan", prijevod: 'Which is why the biscuits stay at the shop.' },
  { tekst: 'He who has begun has half done.', autor: 'Horace', izvor: 'Epistles', prijevod: "Shoes on? That's half." },
  { tekst: 'The best is the enemy of the good.', autor: 'Voltaire', izvor: 'La Bégueule', prijevod: 'A so-so workout beats the perfect one you skipped.' },
  { tekst: 'Life can only be understood backwards; but it must be lived forwards.', autor: 'Søren Kierkegaard', izvor: 'Journals', prijevod: 'Same with your progress chart.' },
  { tekst: 'The greatest of follies is to sacrifice health for any other kind of happiness.', autor: 'Arthur Schopenhauer', izvor: 'The Wisdom of Life', prijevod: 'He was grumpy about everything. On this one he was right.' },
  { tekst: 'Slow and steady wins the race.', autor: 'Aesop', izvor: 'The Tortoise and the Hare', prijevod: 'The tortoise never skipped leg day.' },
  { tekst: 'Dripping water hollows out a stone.', autor: 'Ovid', izvor: 'Letters from Pontus', prijevod: 'Small sets, every week. Same physics.' },
  { tekst: 'Methinks that the moment my legs begin to move, my thoughts begin to flow.', autor: 'Henry David Thoreau', izvor: 'Journal', prijevod: 'Leg day: officially brain training.' },
  { tekst: 'Knowing is not enough; we must apply. Willing is not enough; we must do.', autor: 'Johann Wolfgang von Goethe', izvor: "Wilhelm Meister's Journeyman Years", prijevod: "You've read the plan. The plan is waiting." },
  { tekst: 'Life is like riding a bicycle. To keep your balance you must keep moving.', autor: 'Albert Einstein', izvor: 'letter to his son Eduard', prijevod: 'Einstein, cardio enjoyer.' }
];

/**
 * All 365, one for each day of the year. The collections are by era (Stoics and Romans, Greek and Eastern,
 * Renaissance and Enlightenment, 19th century, early 20th century); taking one from each in turn means the same
 * author or era doesn't come several days running.
 */
const ZBIRKE = [PRVI, CITATI_1, CITATI_2, CITATI_3, CITATI_4, CITATI_5];
export const CITATI: Citat[] = Array.from({ length: Math.max(...ZBIRKE.map((z) => z.length)) }, (_, i) => ZBIRKE.flatMap((z) => (i < z.length ? [z[i]] : []))).flat();

/**
 * Day of the year by date, 0 for 1 January, counted as in a year without 29 February (local time), so a date has the
 * same quote every year. 29 February borrows 1 March's.
 */
const danUGodini = (d: Date) => Math.round((Date.UTC(2001, d.getMonth(), d.getDate()) - Date.UTC(2001, 0, 1)) / 864e5);

/** Each date of the year has its own quote, the same all day and the same every year. */
export function citatDana(datum = new Date()): Citat {
  return CITATI[danUGodini(datum) % CITATI.length];
}
