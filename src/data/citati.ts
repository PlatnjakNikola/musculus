import { prevedi } from '../lib/jezik';

/**
 * Quote of the day: a hundred real lines from philosophers and writers, old enough to be public domain, each with its
 * author and the work it comes from, checked one by one. Most have a short line that says the same thing in gym terms;
 * some are better left alone. The order mixes the eras, so the same author never comes two days running.
 */
export interface Citat {
  tekst: string;
  autor: string;
  /** Where it comes from. */
  izvor: string;
  /** The same idea in plain gym language. */
  prijevod?: string;
}

export const CITATI: Citat[] = [
  { tekst: prevedi('It is not that we have a short time to live, but that we waste a lot of it.'), autor: 'Seneca', izvor: prevedi('On the Shortness of Life'), prijevod: prevedi('Put the phone down between sets.') },
  { tekst: prevedi('For the things we have to learn before we can do them, we learn by doing them.'), autor: 'Aristotle', izvor: prevedi('Nicomachean Ethics'), prijevod: prevedi('Nobody ever read their way to a good squat.') },
  { tekst: prevedi('When I dance, I dance; when I sleep, I sleep.'), autor: 'Montaigne', izvor: prevedi('Essays'), prijevod: prevedi('When you squat, squat.') },
  { tekst: prevedi('If a thing is worth doing, it is worth doing badly.'), autor: 'G. K. Chesterton', izvor: prevedi("What's Wrong with the World"), prijevod: prevedi('Clumsy first push-ups count.') },
  { tekst: prevedi('We suffer more often in imagination than in reality.'), autor: 'Seneca', izvor: prevedi('Letters to Lucilius') },
  { tekst: prevedi('Without music, life would be a mistake.'), autor: 'Friedrich Nietzsche', izvor: prevedi('Twilight of the Idols'), prijevod: prevedi('Forgot your headphones? Brave session ahead.') },
  { tekst: prevedi('While we are postponing, life speeds by.'), autor: 'Seneca', izvor: prevedi('Letters to Lucilius'), prijevod: prevedi('"From Monday" was three Mondays ago.') },
  { tekst: prevedi('There is more reason in your body than in your best wisdom.'), autor: 'Friedrich Nietzsche', izvor: prevedi('Thus Spoke Zarathustra'), prijevod: prevedi('Your knees know things. Listen to them.') },
  { tekst: prevedi('You need a change of soul rather than a change of climate.'), autor: 'Seneca', izvor: prevedi('Letters to Lucilius'), prijevod: prevedi("A new gym won't fix skipping the old one.") },
  { tekst: prevedi('The essential thing in heaven and earth is that there should be long obedience in the same direction.'), autor: 'Friedrich Nietzsche', izvor: prevedi('Beyond Good and Evil') },
  { tekst: prevedi('In the morning, when you rise unwillingly, let this thought be present: I am rising to the work of a human being.'), autor: 'Marcus Aurelius', izvor: prevedi('Meditations'), prijevod: prevedi('A Roman emperor wanted to hit snooze too. He got up anyway.') },
  { tekst: prevedi('When a man does not know what harbour he is making for, no wind is the right wind.'), autor: 'Seneca', izvor: prevedi('Letters to Lucilius') },
  { tekst: prevedi('What stands in the way becomes the way.'), autor: 'Marcus Aurelius', izvor: prevedi('Meditations') },
  { tekst: prevedi('Philosophy calls for plain living, but not for penance.'), autor: 'Seneca', izvor: prevedi('Letters to Lucilius'), prijevod: prevedi('Eat sensibly. Nobody said eat sadly.') },
  { tekst: prevedi('First say to yourself what you would be; and then do what you have to do.'), autor: 'Epictetus', izvor: prevedi('Discourses') },
  { tekst: prevedi('Bodily exercise, when compulsory, does no harm to the body; but knowledge which is acquired under compulsion obtains no hold on the mind.'), autor: 'Plato', izvor: prevedi('Republic'), prijevod: prevedi('Grumpy workouts still count.') },
  { tekst: prevedi('Houses are built to live in, and not to look on.'), autor: 'Francis Bacon', izvor: prevedi('Essays'), prijevod: prevedi('Same with muscles. Carry the shopping with them.') },
  { tekst: prevedi('It is a disgrace to grow old without ever seeing the strength and beauty your body is capable of.'), autor: 'Socrates', izvor: prevedi('as told by Xenophon, Memorabilia'), prijevod: prevedi('The original gym bro had a beard and no gym.') },
  { tekst: prevedi('The true creator is necessity, who is the mother of our invention.'), autor: 'Plato', izvor: prevedi('Republic'), prijevod: prevedi('Bench taken? Floor press.') },
  { tekst: prevedi('One swallow does not make a summer, nor does one day.'), autor: 'Aristotle', izvor: prevedi('Nicomachean Ethics'), prijevod: prevedi("And one workout doesn't make abs. Fifty start to.") },
  { tekst: prevedi('We are what we repeatedly do. Excellence, then, is not an act, but a habit.'), autor: 'Will Durant', izvor: prevedi('summing up Aristotle in The Story of Philosophy') },
  { tekst: prevedi('The mathematician, or anyone else whose thoughts are much absorbed in some intellectual pursuit, must allow his body also to have due exercise.'), autor: 'Plato', izvor: prevedi('Timaeus'), prijevod: prevedi('Desk job? Plato wrote this one for you.') },
  { tekst: prevedi('A journey of a thousand miles begins with a single step.'), autor: 'Lao Tzu', izvor: prevedi('Tao Te Ching'), prijevod: prevedi('Or a single rep. Less walking.') },
  { tekst: prevedi('Confine thyself to the present.'), autor: 'Marcus Aurelius', izvor: prevedi('Meditations'), prijevod: prevedi('This set.') },
  { tekst: prevedi('No man ever steps in the same river twice.'), autor: 'Heraclitus', izvor: prevedi('as quoted by Plato'), prijevod: prevedi('Nobody does the same set twice either.') },
  { tekst: prevedi('Perfect valour is to do without witnesses what one would do before all the world.'), autor: 'La Rochefoucauld', izvor: prevedi('Maxims'), prijevod: prevedi('Full range of motion, even when nobody is watching.') },
  { tekst: prevedi('What does not kill me makes me stronger.'), autor: 'Friedrich Nietzsche', izvor: prevedi('Twilight of the Idols'), prijevod: prevedi('Within reason.') },
  { tekst: prevedi('The first wealth is health.'), autor: 'Ralph Waldo Emerson', izvor: prevedi('The Conduct of Life') },
  { tekst: prevedi('All truly great thoughts are conceived while walking.'), autor: 'Friedrich Nietzsche', izvor: prevedi('Twilight of the Idols'), prijevod: prevedi('The incline walk is basically philosophy.') },
  { tekst: prevedi('Be like the promontory against which the waves continually break, but it stands firm and tames the fury of the water around it.'), autor: 'Marcus Aurelius', izvor: prevedi('Meditations'), prijevod: prevedi('Today we plank.') },
  { tekst: prevedi('Sit as little as possible; trust no thought that was not born outdoors, while moving freely.'), autor: 'Friedrich Nietzsche', izvor: prevedi('Ecce Homo'), prijevod: prevedi('Nietzsche would have fought your office chair. And won.') },
  { tekst: prevedi('The way up and the way down are one and the same.'), autor: 'Heraclitus', izvor: prevedi('Fragments') },
  { tekst: prevedi('Our life is frittered away by detail. Simplify, simplify.'), autor: 'Henry David Thoreau', izvor: prevedi('Walden') },
  { tekst: prevedi('I think, therefore I am.'), autor: 'René Descartes', izvor: prevedi('Discourse on the Method'), prijevod: prevedi('I lift, therefore I am sore.') },
  { tekst: prevedi('Hypocrisy is the homage that vice pays to virtue.'), autor: 'La Rochefoucauld', izvor: prevedi('Maxims'), prijevod: prevedi('Buying gym clothes: the homage the sofa pays to the squat rack.') },
  { tekst: prevedi("All of humanity's problems stem from man's inability to sit quietly in a room alone."), autor: 'Blaise Pascal', izvor: prevedi('Pensées'), prijevod: prevedi('The rest timer says 2:30. Sit. Quietly.') },
  { tekst: prevedi('It is sickness that makes health pleasant; hunger, plenty; weariness, rest.'), autor: 'Heraclitus', izvor: prevedi('Fragments'), prijevod: prevedi('After leg day, the sofa feels like a five-star hotel.') },
  { tekst: prevedi('I have made this longer than usual because I have not had time to make it shorter.'), autor: 'Blaise Pascal', izvor: prevedi('Provincial Letters'), prijevod: prevedi('Same reason the workout took 90 minutes.') },
  { tekst: prevedi('The hidden harmony is better than the obvious.'), autor: 'Heraclitus', izvor: prevedi('Fragments'), prijevod: prevedi('The core does the real work. Nobody claps for it.') },
  { tekst: prevedi('I say, beware of all enterprises that require new clothes.'), autor: 'Henry David Thoreau', izvor: prevedi('Walden'), prijevod: prevedi('No new leggings needed.') },
  { tekst: prevedi('Well done is better than well said.'), autor: 'Benjamin Franklin', izvor: prevedi("Poor Richard's Almanack"), prijevod: prevedi('Less talking between sets.') },
  { tekst: prevedi('A cucumber is bitter? Throw it away. There are briars in the road? Turn aside from them. That is enough.'), autor: 'Marcus Aurelius', izvor: prevedi('Meditations'), prijevod: prevedi('Machine taken? Grab dumbbells.') },
  { tekst: prevedi('Even those who sleep are workers and collaborators in what goes on in the world.'), autor: 'Heraclitus', izvor: prevedi('as quoted by Marcus Aurelius, Meditations'), prijevod: prevedi('Sleep is training. Officially.') },
  { tekst: prevedi('Things do not change; we change.'), autor: 'Henry David Thoreau', izvor: prevedi('Walden'), prijevod: prevedi('The dumbbells weigh the same.') },
  { tekst: prevedi('Nothing great is produced suddenly, since not even the grape or the fig is.'), autor: 'Epictetus', izvor: prevedi('Discourses'), prijevod: prevedi('Abs are like figs. They need a whole season.') },
  { tekst: prevedi("The only way to keep your health is to eat what you don't want, drink what you don't like, and do what you'd druther not."), autor: 'Mark Twain', izvor: prevedi('Following the Equator'), prijevod: prevedi('Twain clearly had a coach.') },
  { tekst: prevedi('Men are disturbed not by the things which happen, but by the opinions about the things.'), autor: 'Epictetus', izvor: prevedi('Enchiridion'), prijevod: prevedi("The bar isn't mean. It's just heavy.") },
  { tekst: prevedi('Stand out of my light.'), autor: 'Diogenes of Sinope', izvor: prevedi('to Alexander, as told by Diogenes Laertius'), prijevod: prevedi('Also works on people parked in front of the dumbbells.') },
  { tekst: prevedi('The credit belongs to the man who is actually in the arena, whose face is marred by dust and sweat and blood.'), autor: 'Theodore Roosevelt', izvor: prevedi('Citizenship in a Republic') },
  { tekst: prevedi('Courage is resistance to fear, mastery of fear, not absence of fear.'), autor: 'Mark Twain', izvor: prevedi("Pudd'nhead Wilson") },
  { tekst: prevedi('Of things some are in our power, and others are not.'), autor: 'Epictetus', izvor: prevedi('Enchiridion') },
  { tekst: prevedi('Training is everything. The peach was once a bitter almond; cauliflower is nothing but cabbage with a college education.'), autor: 'Mark Twain', izvor: prevedi("Pudd'nhead Wilson"), prijevod: prevedi("You're the cabbage. This is college.") },
  { tekst: prevedi('To get back my youth I would do anything in the world, except take exercise, get up early, or be respectable.'), autor: 'Oscar Wilde', izvor: prevedi('The Picture of Dorian Gray'), prijevod: prevedi('Lord Henry would have deleted this app.') },
  { tekst: prevedi('It is hard to fail, but it is worse never to have tried to succeed.'), autor: 'Theodore Roosevelt', izvor: prevedi('The Strenuous Life') },
  { tekst: prevedi('I can resist everything except temptation.'), autor: 'Oscar Wilde', izvor: prevedi("Lady Windermere's Fan"), prijevod: prevedi('Which is why the biscuits stay at the shop.') },
  { tekst: prevedi('Few things are harder to put up with than the annoyance of a good example.'), autor: 'Mark Twain', izvor: prevedi("Pudd'nhead Wilson"), prijevod: prevedi('The 6 a.m. regulars. We see you. We are working on it.') },
  { tekst: prevedi('He who has begun has half done.'), autor: 'Horace', izvor: prevedi('Epistles'), prijevod: prevedi("Shoes on? That's half.") },
  { tekst: prevedi('Always do right. This will gratify some people and astonish the rest.'), autor: 'Mark Twain', izvor: prevedi("note to the Young People's Society, 1901"), prijevod: prevedi('Re-rack your weights. Astonish the room.') },
  { tekst: prevedi('The best is the enemy of the good.'), autor: 'Voltaire', izvor: prevedi('La Bégueule') },
  { tekst: prevedi('No one has yet determined what the body can do.'), autor: 'Baruch Spinoza', izvor: prevedi('Ethics') },
  { tekst: prevedi('We are all in the gutter, but some of us are looking at the stars.'), autor: 'Oscar Wilde', izvor: prevedi("Lady Windermere's Fan"), prijevod: prevedi('Lying on the floor after leg day. Stars included.') },
  { tekst: prevedi('If you accomplish something good with hard work, the labour passes quickly, but the good endures.'), autor: 'Musonius Rufus', izvor: prevedi('as quoted by Aulus Gellius') },
  { tekst: prevedi('Slow and steady wins the race.'), autor: 'Aesop', izvor: prevedi('The Tortoise and the Hare'), prijevod: prevedi('The tortoise never skipped leg day.') },
  { tekst: prevedi('I can believe anything, provided that it is quite incredible.'), autor: 'Oscar Wilde', izvor: prevedi('The Picture of Dorian Gray'), prijevod: prevedi('Like a six-pack in seven days.') },
  { tekst: prevedi('Dripping water hollows out a stone.'), autor: 'Ovid', izvor: prevedi('Letters from Pontus') },
  { tekst: prevedi('Life is short, the art long, opportunity fleeting, experience treacherous, judgment difficult.'), autor: 'Hippocrates', izvor: prevedi('Aphorisms'), prijevod: prevedi('And your rest timer just ran out.') },
  { tekst: prevedi('Man is a creature that can get accustomed to anything, and I think that is the best definition of him.'), autor: 'Fyodor Dostoevsky', izvor: prevedi('The House of the Dead'), prijevod: prevedi('Even burpees. Give it three weeks.') },
  { tekst: prevedi('Seize the day, and trust as little as possible in tomorrow.'), autor: 'Horace', izvor: prevedi('Odes'), prijevod: prevedi('Carpe diem. Carpe dumbbell.') },
  { tekst: prevedi("Above all, don't lie to yourself."), autor: 'Fyodor Dostoevsky', izvor: prevedi('The Brothers Karamazov'), prijevod: prevedi('That was eight reps. The log knows.') },
  { tekst: prevedi('Life is like riding a bicycle. To keep your balance you must keep moving.'), autor: 'Albert Einstein', izvor: prevedi('letter to his son Eduard'), prijevod: prevedi('Einstein, cardio enjoyer.') },
  { tekst: prevedi('The mountains will go into labour, and a ridiculous mouse will be born.'), autor: 'Horace', izvor: prevedi('Ars Poetica'), prijevod: prevedi('Musculus means little mouse. We took this personally.') },
  { tekst: prevedi('The strongest of all warriors are these two: Time and Patience.'), autor: 'Leo Tolstoy', izvor: prevedi('War and Peace'), prijevod: prevedi('The only two supplements that always work.') },
  { tekst: prevedi('It is easy to despise what you cannot get.'), autor: 'Aesop', izvor: prevedi('The Fox and the Grapes'), prijevod: prevedi('"Pull-ups are overrated," said everyone before their first one.') },
  { tekst: prevedi('Blessings on him who invented sleep, the cloak that covers all human thoughts.'), autor: 'Miguel de Cervantes', izvor: prevedi('Don Quixote') },
  { tekst: prevedi('It was the best of times, it was the worst of times.'), autor: 'Charles Dickens', izvor: prevedi('A Tale of Two Cities'), prijevod: prevedi('Leg day, basically.') },
  { tekst: prevedi('I see the better way and approve it; I follow the worse.'), autor: 'Ovid', izvor: prevedi('Metamorphoses'), prijevod: prevedi('Knows the plan by heart. Hits snooze anyway.') },
  { tekst: prevedi('Please, sir, I want some more.'), autor: 'Charles Dickens', izvor: prevedi('Oliver Twist'), prijevod: prevedi('Every lifter, two days into a deload week.') },
  { tekst: prevedi('We know what we are, but know not what we may be.'), autor: 'Shakespeare', izvor: prevedi('Hamlet') },
  { tekst: prevedi('You should pray for a sound mind in a sound body.'), autor: 'Juvenal', izvor: prevedi('Satires'), prijevod: prevedi('Juvenal, the original wellness account.') },
  { tekst: prevedi('The fault, dear Brutus, is not in our stars, but in ourselves.'), autor: 'Shakespeare', izvor: prevedi('Julius Caesar'), prijevod: prevedi('The stars never skipped a Thursday.') },
  { tekst: prevedi('But who will guard the guards themselves?'), autor: 'Juvenal', izvor: prevedi('Satires'), prijevod: prevedi('And who spots the spotter?') },
  { tekst: prevedi('Make haste slowly.'), autor: 'Erasmus', izvor: prevedi('Adagia') },
  { tekst: prevedi('Perhaps one day it will be a pleasure to remember even these things.'), autor: 'Virgil', izvor: prevedi('Aeneid') },
  { tekst: prevedi('He calls a fig a fig, and a spade a spade.'), autor: 'Erasmus', izvor: prevedi('Adagia'), prijevod: prevedi('A half rep is a half rep.') },
  { tekst: prevedi('Man only plays when he is in the full sense of the word a human being, and he is only fully a human being when he plays.'), autor: 'Friedrich Schiller', izvor: prevedi('On the Aesthetic Education of Man') },
  { tekst: prevedi("One must never place a loaded rifle on the stage if it isn't going to go off."), autor: 'Anton Chekhov', izvor: prevedi('letter to Lazarev-Gruzinsky, 1889'), prijevod: prevedi('If you bought the kettlebell, it has to be swung.') },
  { tekst: prevedi('Do not interfere with an army that is returning home.'), autor: 'Sun Tzu', izvor: prevedi('The Art of War'), prijevod: prevedi('Never stand between a lifter and post-workout food.') },
  { tekst: prevedi('The descent to Avernus is easy; but to retrace your steps and come out to the upper air, that is the task, that is the toil.'), autor: 'Virgil', izvor: prevedi('Aeneid'), prijevod: prevedi('Going down is easy. Standing back up is the actual squat.') },
  { tekst: prevedi('I like work: it fascinates me. I can sit and look at it for hours.'), autor: 'Jerome K. Jerome', izvor: prevedi('Three Men in a Boat'), prijevod: prevedi('Watching other people lift is not a workout.') },
  { tekst: prevedi('I fear the Greeks, even when they bring gifts.'), autor: 'Virgil', izvor: prevedi('Aeneid'), prijevod: prevedi('Beware of strangers offering free pre-workout.') },
  { tekst: prevedi('A man of Sung, grieved that his corn grew so slowly, pulled at it to help it along. His son ran to look, and the corn was all withered.'), autor: 'Mencius', izvor: prevedi('Book of Mencius') },
  { tekst: prevedi('If one man conquer in battle a thousand times thousand men, and if another conquer himself, he is the greatest of conquerors.'), autor: 'The Buddha', izvor: prevedi('Dhammapada') },
  { tekst: prevedi('It is a hard task, fellow citizens, to argue with the belly, since it has no ears.'), autor: 'Cato the Elder', izvor: prevedi('as quoted by Plutarch, Life of Cato'), prijevod: prevedi('No point arguing with hunger.') },
  { tekst: prevedi('You yourself must make the effort. The Buddhas only show the way.'), autor: 'The Buddha', izvor: prevedi('Dhammapada'), prijevod: prevedi("The app can't lift for you. Sorry.") },
  { tekst: prevedi('Begin at the beginning, and go on till you come to the end: then stop.'), autor: 'Lewis Carroll', izvor: prevedi("Alice's Adventures in Wonderland"), prijevod: prevedi('The whole secret of a good set.') },
  { tekst: prevedi('He said that in all his life he had repented of three things only, and one was paying ship fare to a place he could have walked to.'), autor: 'Cato the Elder', izvor: prevedi('as told by Plutarch, Life of Cato'), prijevod: prevedi('Cato would have taken the stairs.') },
  { tekst: prevedi('It takes all the running you can do, to keep in the same place.'), autor: 'Lewis Carroll', izvor: prevedi('Through the Looking-Glass'), prijevod: prevedi('The treadmill, explained.') },
  { tekst: prevedi('The Way is in training.'), autor: 'Miyamoto Musashi', izvor: prevedi('The Book of Five Rings'), prijevod: prevedi("That's it. That's the whole app.") },
  { tekst: prevedi("Why, sometimes I've believed as many as six impossible things before breakfast."), autor: 'Lewis Carroll', izvor: prevedi('Through the Looking-Glass'), prijevod: prevedi("Like 'I'll definitely go after work'.") },
  { tekst: prevedi('Make your everyday stance your combat stance, and your combat stance your everyday stance.'), autor: 'Miyamoto Musashi', izvor: prevedi('The Book of Five Rings'), prijevod: prevedi('Brace for the laundry basket like it is a deadlift.') }
];

/** Each day has its own quote, the same all day (local time); after a hundred days they come around again. */
export function citatDana(datum = new Date()): Citat {
  const dan = Math.round(Date.UTC(datum.getFullYear(), datum.getMonth(), datum.getDate()) / 864e5);
  return CITATI[dan % CITATI.length];
}
